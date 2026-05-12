# delivery/views.py

from decimal import Decimal, InvalidOperation

from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Q
from django.utils import timezone

from accounts.permissions import AnyRole, IsAdminOrSales
from accounts.views import log_action
from accounts.models import Notification, User

from .models import (
    Delivery, DeliveryStatusLog,
)
from .serializers import (
    DeliveryListSerializer, DeliveryDetailSerializer,
    DeliveryCreateSerializer,
)


def is_driver_or_admin(user):
    return user.get_role_name() in ('Admin', 'Driver', 'Sales', 'Warehouse')


# ─────────────────────────────────────────────────────────
# LIST + CREATE
# ─────────────────────────────────────────────────────────

class DeliveryListView(generics.ListAPIView):
    """
    GET /api/deliveries/
    Drivers see only their own deliveries.
    Sales/Admin/Warehouse see all.
    """
    serializer_class   = DeliveryListSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs = Delivery.objects.select_related(
            'driver', 'order__client', 'material_request__project'
        ).order_by('-schedule_date', '-created_at')

        role = self.request.user.get_role_name()
        if role == 'Driver':
            qs = qs.filter(driver=self.request.user)

        status_f = self.request.GET.get('status')
        date_f   = self.request.GET.get('date')
        search   = self.request.GET.get('search', '').strip()
        team_f   = self.request.GET.get('team')

        if status_f:
            qs = qs.filter(status=status_f)
        if date_f:
            qs = qs.filter(schedule_date=date_f)
        if team_f:
            qs = qs.filter(delivery_team=team_f)
        if search:
            qs = qs.filter(
                Q(driver_name__icontains=search) |
                Q(end_location__icontains=search) |
                Q(dr_number__icontains=search)
            )
        return qs

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        base = Delivery.objects.all()
        if request.user.get_role_name() == 'Driver':
            base = base.filter(driver=request.user)
        resp.data['counts'] = {
            'all':              base.count(),
            'scheduled':        base.filter(status='Scheduled').count(),
            'out_for_delivery': base.filter(status='Out for Delivery').count(),
            'arrived':          base.filter(status='Arrived').count(),
            'received':         base.filter(status='Received').count(),
            'cancelled':        base.filter(status='Cancelled').count(),
        }
        return resp


@api_view(['POST'])
def delivery_create(request):
    """
    POST /api/deliveries/create/
    Sales or Admin schedules a new delivery.
    """
    if not IsAdminOrSales().has_permission(request, None):
        if request.user.get_role_name() not in ('Admin', 'Sales', 'Warehouse'):
            return Response({'error': 'Permission denied.'}, status=403)

    serializer = DeliveryCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    delivery = serializer.save(created_by=request.user)

    # Auto-fill driver_name from driver FK if not manually set
    if delivery.driver and not delivery.driver_name:
        delivery.driver_name = delivery.driver.fullname
        delivery.save(update_fields=['driver_name'])

    DeliveryStatusLog.objects.create(
        delivery=delivery,
        old_status='',
        new_status='Scheduled',
        changed_by=request.user,
        notes='Delivery scheduled.',
    )

    log_action(
        user=request.user, action_type='UPDATE_DELIVERY',
        table='delivery_delivery', record_id=delivery.pk,
        description=(
            f'Scheduled {delivery.delivery_number} → {delivery.end_location}. '
            f'Driver: {delivery.driver_name}. Date: {delivery.schedule_date}.'
        ),
        request=request
    )

    return Response(
        DeliveryDetailSerializer(delivery, context={'request': request}).data,
        status=status.HTTP_201_CREATED
    )


# ─────────────────────────────────────────────────────────
# DETAIL
# ─────────────────────────────────────────────────────────

class DeliveryDetailView(generics.RetrieveAPIView):
    """GET /api/deliveries/{id}/"""
    queryset = Delivery.objects.select_related(
        'driver', 'created_by',
        'order__client', 'material_request__project'
    ).prefetch_related('status_logs__changed_by')
    serializer_class   = DeliveryDetailSerializer
    permission_classes = [AnyRole]


# ─────────────────────────────────────────────────────────
# STATUS UPDATE
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
def delivery_update_status(request, pk):
    """
    POST /api/deliveries/{id}/status/
    Body: { "new_status": "Out for Delivery", "notes": "..." }
    """
    try:
        delivery = Delivery.objects.select_related(
            'order__created_by', 'material_request__requested_by'
        ).get(pk=pk)
    except Delivery.DoesNotExist:
        return Response({'error': 'Delivery not found.'}, status=404)

    # Drivers can update their own; Admin/Sales/Warehouse can update all
    role = request.user.get_role_name()
    is_own_driver = (delivery.driver == request.user and role == 'Driver')
    if not is_own_driver and role not in ('Admin', 'Sales', 'Warehouse'):
        return Response({'error': 'Permission denied.'}, status=403)

    new_status = request.data.get('new_status', '').strip()
    allowed    = delivery.get_next_statuses()

    if new_status not in allowed:
        return Response(
            {'error': f'Cannot move {delivery.delivery_number} from "{delivery.status}" to "{new_status}".'},
            status=400
        )

    old_status = delivery.status

    # Mark delivered_at when Received
    if new_status == 'Received':
        delivery.delivered_at = timezone.now()
        delivery.received_by  = request.data.get('received_by', '')
        delivery.dr_number    = request.data.get('dr_number', delivery.dr_number)

    delivery.status = new_status
    delivery.save()

    DeliveryStatusLog.objects.create(
        delivery=delivery,
        old_status=old_status,
        new_status=new_status,
        changed_by=request.user,
        notes=request.data.get('notes', ''),
    )

    # Notify the sales person or architect when delivery is received
    if new_status == 'Received':
        notify_user = None
        if delivery.order and delivery.order.created_by:
            notify_user = delivery.order.created_by
        elif delivery.material_request and delivery.material_request.requested_by:
            notify_user = delivery.material_request.requested_by

        if notify_user:
            Notification.objects.create(
                recipient=notify_user,
                title='Delivery Completed',
                message=(
                    f'{delivery.delivery_number} has been received at '
                    f'{delivery.end_location}. DR#: {delivery.dr_number or "N/A"}.'
                ),
                notification_type='success',
                link_url=f'/deliveries/{delivery.pk}',
            )

    log_action(
        user=request.user, action_type='UPDATE_DELIVERY',
        table='delivery_delivery', record_id=delivery.pk,
        description=f'{delivery.delivery_number} status: {old_status} → {new_status}.',
        request=request
    )

    return Response(DeliveryDetailSerializer(delivery, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# UPDATE DETAILS
# ─────────────────────────────────────────────────────────

@api_view(['PATCH'])
def delivery_update_details(request, pk):
    """
    PATCH /api/deliveries/{id}/details/
    Update notes, DR number, delay flags, received_by.
    """
    try:
        delivery = Delivery.objects.get(pk=pk)
    except Delivery.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    role = request.user.get_role_name()
    is_own = delivery.driver == request.user
    if not is_own and role not in ('Admin', 'Sales', 'Warehouse'):
        return Response({'error': 'Permission denied.'}, status=403)

    fields = [
        'notes', 'dr_number', 'received_by',
        'route_notes', 'vehicle_plate',
        'weather_delay', 'driver_unavailable_delay',
        'closed_store_delay', 'delay_remarks',
    ]
    for f in fields:
        if f in request.data:
            setattr(delivery, f, request.data[f])
    delivery.save()

    return Response(DeliveryDetailSerializer(delivery, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# LIVE LOCATION TRACKING
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
def update_driver_location(request, pk):
    """
    POST /api/deliveries/{id}/location/
    Called by the driver's mobile browser every 30 seconds.
    Body: { "latitude": 13.9756, "longitude": 121.5604 }

    How live tracking works:
    1. Driver opens delivery page on phone
    2. Browser asks for GPS permission
    3. JS sends coordinates here every 30 seconds
    4. We run Haversine to check if truck is < 500m from destination
    5. If yes → has_arrived = True, status → 'Arrived', notification sent
    """
    try:
        delivery = Delivery.objects.select_related(
            'order__created_by', 'driver'
        ).get(pk=pk)
    except Delivery.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    # Only the assigned driver OR admin can update location
    role = request.user.get_role_name()
    if delivery.driver != request.user and role not in ('Admin',):
        return Response({'error': 'Not the assigned driver.'}, status=403)

    lat = request.data.get('latitude')
    lon = request.data.get('longitude')

    if lat is None or lon is None:
        return Response({'error': 'latitude and longitude required.'}, status=400)

    def valid_coordinate(value):
        try:
            Decimal(str(value))
        except (InvalidOperation, TypeError, ValueError):
            return False
        return True

    if not valid_coordinate(lat) or not valid_coordinate(lon):
        return Response(
            {'error': 'latitude and longitude must be valid numbers.'},
            status=400
        )

    delivery.current_latitude   = lat
    delivery.current_longitude  = lon
    delivery.location_updated_at = timezone.now()

    arrived = False

    # ── Haversine arrival detection ────────────────────────
    distance = delivery.calculate_distance(lat, lon)

    if (distance is not None and
            distance <= 500 and
            not delivery.has_arrived and
            delivery.status == 'Out for Delivery'):

        delivery.has_arrived = True
        delivery.status      = 'Arrived'
        arrived              = True

        DeliveryStatusLog.objects.create(
            delivery=delivery,
            old_status='Out for Delivery',
            new_status='Arrived',
            changed_by=request.user,
            notes='Auto-detected arrival via GPS (within 500m of destination).',
        )

        # Notify the sales person / architect
        notify_user = None
        if delivery.order and delivery.order.created_by:
            notify_user = delivery.order.created_by
        if notify_user:
            Notification.objects.create(
                recipient=notify_user,
                title='🚚 Delivery Arrived!',
                message=(
                    f'{delivery.delivery_number} has arrived at {delivery.end_location}. '
                    f'Driver: {delivery.driver_name}.'
                ),
                notification_type='success',
                link_url=f'/deliveries/{delivery.pk}',
            )

    delivery.save()

    return Response({
        'status':           delivery.status,
        'has_arrived':      delivery.has_arrived,
        'arrived_now':      arrived,
        'distance_meters':  distance,
        'location_updated': delivery.location_updated_at,
    })


@api_view(['GET'])
def get_delivery_location(request, pk):
    """
    GET /api/deliveries/{id}/location/
    Polled by the office map view every 30 seconds.
    Returns current driver position + destination.
    """
    try:
        delivery = Delivery.objects.select_related('driver').get(pk=pk)
    except Delivery.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    if not AnyRole().has_permission(request, None):
        return Response({'error': 'Unauthorized.'}, status=401)

    return Response({
        'delivery_id':    delivery.pk,
        'delivery_number': delivery.delivery_number,
        'driver_name':    delivery.driver_name,
        'status':         delivery.status,
        'has_arrived':    delivery.has_arrived,
        'current_position': {
            'latitude':   float(delivery.current_latitude)  if delivery.current_latitude  else None,
            'longitude':  float(delivery.current_longitude) if delivery.current_longitude else None,
            'updated_at': delivery.location_updated_at,
        },
        'destination': {
            'latitude':  float(delivery.destination_latitude)  if delivery.destination_latitude  else None,
            'longitude': float(delivery.destination_longitude) if delivery.destination_longitude else None,
            'address':   delivery.end_location,
        },
    })


# ─────────────────────────────────────────────────────────
# CANCEL
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
def delivery_cancel(request, pk):
    """POST /api/deliveries/{id}/cancel/"""
    try:
        delivery = Delivery.objects.get(pk=pk)
    except Delivery.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    role = request.user.get_role_name()
    if role not in ('Admin', 'Sales', 'Warehouse'):
        return Response({'error': 'Permission denied.'}, status=403)

    if delivery.status in ('Received', 'Cancelled'):
        return Response({'error': f'Cannot cancel a {delivery.status} delivery.'}, status=400)

    old = delivery.status
    delivery.status = 'Cancelled'
    delivery.save(update_fields=['status'])

    DeliveryStatusLog.objects.create(
        delivery=delivery,
        old_status=old,
        new_status='Cancelled',
        changed_by=request.user,
        notes=request.data.get('reason', ''),
    )

    log_action(
        user=request.user, action_type='UPDATE_DELIVERY',
        table='delivery_delivery', record_id=delivery.pk,
        description=f'Cancelled {delivery.delivery_number}.',
        request=request
    )

    return Response({'message': f'{delivery.delivery_number} cancelled.'})


# ─────────────────────────────────────────────────────────
# TODAY'S DELIVERIES (Driver Dashboard)
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def driver_dashboard(request):
    """
    GET /api/deliveries/driver-dashboard/
    Returns today's and upcoming deliveries for the logged-in driver.
    """
    if request.user.get_role_name() not in ('Driver', 'Admin'):
        return Response({'error': 'Driver role required.'}, status=403)

    today = timezone.localdate()
    base  = Delivery.objects.filter(driver=request.user)

    today_deliveries = base.filter(
        schedule_date=today
    ).exclude(status='Cancelled').order_by('status')

    upcoming = base.filter(
        schedule_date__gt=today, status='Scheduled'
    ).order_by('schedule_date')[:5]

    return Response({
        'today':    DeliveryListSerializer(today_deliveries, many=True).data,
        'upcoming': DeliveryListSerializer(upcoming, many=True).data,
        'stats': {
            'scheduled':        today_deliveries.filter(status='Scheduled').count(),
            'out_for_delivery': today_deliveries.filter(status='Out for Delivery').count(),
            'arrived':          today_deliveries.filter(status='Arrived').count(),
            'received':         today_deliveries.filter(status='Received').count(),
        },
    })