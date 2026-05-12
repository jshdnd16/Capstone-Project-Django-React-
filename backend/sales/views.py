# sales/views.py

from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db import transaction as db_transaction
from django.db.models import Q, Sum, Count

from accounts.permissions import IsAdminOrSales, AnyRole, IsAdmin
from accounts.views import log_action
from inventory.utils import apply_stock_out
from materials.models import Material

from .models import Client, Order, OrderItem
from .serializers import (
    ClientSerializer, ClientCreateUpdateSerializer,
    OrderSerializer, OrderListSerializer, OrderCreateSerializer,
    OrderItemSerializer, OrderItemWriteSerializer,
)


# ─────────────────────────────────────────────────────────
# CLIENT VIEWS
# ─────────────────────────────────────────────────────────

class ClientListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/clients/   → list (Sales, Warehouse, Admin)
    POST /api/clients/   → create (Sales, Admin)
    """

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrSales()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ClientCreateUpdateSerializer
        return ClientSerializer

    def get_queryset(self):
        qs     = Client.objects.all()
        search = self.request.GET.get('search', '').strip()
        ctype  = self.request.GET.get('type')
        zone   = self.request.GET.get('zone')
        active = self.request.GET.get('active', 'true')

        if active == 'false':
            qs = qs.filter(is_active=False)
        elif active == 'all':
            pass
        else:
            qs = qs.filter(is_active=True)

        if search:
            qs = qs.filter(
                Q(client_name__icontains=search) |
                Q(contact_person__icontains=search) |
                Q(phone__icontains=search)
            )
        if ctype:
            qs = qs.filter(client_type=ctype)
        if zone:
            qs = qs.filter(delivery_zone=zone)
        return qs

    def perform_create(self, serializer):
        client = serializer.save()
        log_action(
            user=self.request.user, action_type='OTHER',
            table='sales_client', record_id=client.pk,
            description=f'Added client: {client.client_name}',
            request=self.request
        )


class ClientDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Client.objects.all()

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrSales()]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ClientCreateUpdateSerializer
        return ClientSerializer

    def destroy(self, request, *args, **kwargs):
        client = self.get_object()
        if client.orders.exists():
            return Response(
                {'error': f'Cannot delete "{client.client_name}" — order history exists. '
                          'Deactivate this client instead.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        name = client.client_name
        client.delete()
        log_action(user=request.user, action_type='DELETE',
                   table='sales_client', description=f'Deleted client: {name}',
                   request=request)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def perform_update(self, serializer):
        client = serializer.save()
        log_action(user=self.request.user, action_type='OTHER',
                   table='sales_client', record_id=client.pk,
                   description=f'Updated client: {client.client_name}',
                   request=self.request)


@api_view(['POST'])
def toggle_client_status(request, pk):
    """POST /api/clients/{id}/toggle/"""
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)
    try:
        client = Client.objects.get(pk=pk)
    except Client.DoesNotExist:
        return Response({'error': 'Client not found.'}, status=404)

    client.is_active = not client.is_active
    client.save()
    state = 'activated' if client.is_active else 'deactivated'
    log_action(user=request.user, action_type='OTHER',
               table='sales_client', record_id=client.pk,
               description=f'Client {state}: {client.client_name}',
               request=request)
    return Response({'is_active': client.is_active, 'state': state})


# ─────────────────────────────────────────────────────────
# ORDER VIEWS
# ─────────────────────────────────────────────────────────

class OrderListView(generics.ListAPIView):
    """
    GET /api/orders/
    Sales see only their own; Admin/Warehouse see all.
    Filters: ?status=&payment=&search=&type=
    """
    serializer_class   = OrderListSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs   = Order.objects.select_related('client', 'created_by').annotate(
            item_count=Count('items')
        ).order_by('-order_date')

        role = self.request.user.get_role_name()
        if role == 'Sales':
            qs = qs.filter(created_by=self.request.user)

        status_f  = self.request.GET.get('status')
        payment_f = self.request.GET.get('payment')
        type_f    = self.request.GET.get('type')
        search    = self.request.GET.get('search', '').strip()

        if status_f:
            qs = qs.filter(status=status_f)
        if payment_f:
            qs = qs.filter(payment_status=payment_f)
        if type_f:
            qs = qs.filter(order_type=type_f)
        if search:
            qs = qs.filter(
                Q(client__client_name__icontains=search) |
                Q(pk__icontains=search)
            )
        return qs

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)

        # Base queryset for counts (respects role filter)
        base = Order.objects.all()
        if request.user.get_role_name() == 'Sales':
            base = base.filter(created_by=request.user)

        resp.data['counts'] = {
            'all':       base.count(),
            'pending':   base.filter(status='Pending').count(),
            'confirmed': base.filter(status='Confirmed').count(),
            'preparing': base.filter(status='Preparing').count(),
            'delivery':  base.filter(status='Out for Delivery').count(),
            'completed': base.filter(status='Completed').count(),
            'cancelled': base.filter(status='Cancelled').count(),
        }
        return resp


class OrderDetailView(generics.RetrieveAPIView):
    """GET /api/orders/{id}/"""
    queryset           = Order.objects.select_related('client', 'created_by').prefetch_related('items__material')
    serializer_class   = OrderSerializer
    permission_classes = [AnyRole]


@api_view(['POST'])
@db_transaction.atomic
def order_create(request):
    """
    POST /api/orders/
    Creates an order with line items in one request.
    """
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Sales or Admin role required.'}, status=403)

    serializer = OrderCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    order = serializer.save(created_by=request.user)

    log_action(
        user=request.user, action_type='CREATE_ORDER',
        table='sales_order', record_id=order.pk,
        description=(
            f'Created Order #{order.pk} for {order.client.client_name}. '
            f'Items: {order.items.count()}. Total: ₱{order.total_amount}.'
        ),
        request=request
    )

    return Response(OrderSerializer(order, context={'request': request}).data,
                    status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
def order_update_items(request, pk):
    """
    PATCH /api/orders/{id}/items/
    Replace all items on a Pending order.
    Body: { "items": [{material, quantity, price_at_sale}, ...] }
    """
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order = Order.objects.get(pk=pk)
    if not order.can_edit_items():
        return Response(
            {'error': f'Cannot edit items — order is "{order.status}". Only Pending orders can be changed.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    items_data = request.data.get('items', [])
    if not items_data:
        return Response({'error': 'At least one item is required.'}, status=400)

    with db_transaction.atomic():
        order.items.all().delete()
        for item in items_data:
            mat = Material.objects.get(pk=item['material'])
            OrderItem.objects.create(
                order=order,
                material=mat,
                quantity=item['quantity'],
                price_at_sale=item.get('price_at_sale') or mat.selling_price,
            )
        order.recalculate_total()

    log_action(user=request.user, action_type='UPDATE_ORDER',
               table='sales_order', record_id=order.pk,
               description=f'Updated items on Order #{order.pk}. New total: ₱{order.total_amount}.',
               request=request)

    return Response(OrderSerializer(order, context={'request': request}).data)


@api_view(['POST'])
@db_transaction.atomic
def order_update_status(request, pk):
    """
    POST /api/orders/{id}/status/
    Body: { "new_status": "Confirmed" }

    KEY RULE: Stock is deducted when moving to "Preparing".
    """
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order      = Order.objects.select_related('client').prefetch_related('items__material').get(pk=pk)
    new_status = request.data.get('new_status', '').strip()
    allowed    = order.get_next_statuses()

    if new_status not in allowed:
        return Response(
            {'error': f'Cannot move Order #{order.pk} from "{order.status}" to "{new_status}".'},
            status=status.HTTP_400_BAD_REQUEST
        )

    old_status = order.status

    # ── Stock deduction when moving to Preparing ──────────
    if new_status == 'Preparing' and not order.stock_deducted:
        errors = []
        for item in order.items.select_related('material'):
            try:
                apply_stock_out(
                    material=item.material,
                    quantity=item.quantity,
                    user=request.user,
                    reference_type='SALES_ORDER',
                    reference_id=order.pk,
                    remarks=(
                        f'Order #{order.pk} — {order.client.client_name}. '
                        f'Deducted {item.quantity} {item.material.unit}.'
                    ),
                )
            except ValueError as e:
                errors.append(str(e))

        if errors:
            return Response(
                {'error': 'Insufficient stock for some items: ' + ' | '.join(errors)},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.stock_deducted = True

    order.status = new_status
    order.save()

    log_action(
        user=request.user, action_type='UPDATE_ORDER',
        table='sales_order', record_id=order.pk,
        description=(
            f'Order #{order.pk} status: {old_status} → {new_status}. '
            f'Client: {order.client.client_name}.'
            + (' (Stock deducted.)' if new_status == 'Preparing' else '')
        ),
        request=request
    )

    return Response(OrderSerializer(order, context={'request': request}).data)


@api_view(['PATCH'])
def order_update_payment(request, pk):
    """PATCH /api/orders/{id}/payment/ — Body: { "payment_status": "Paid" }"""
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order          = Order.objects.get(pk=pk)
    new_payment    = request.data.get('payment_status')
    valid_statuses = ['Unpaid', 'Partial', 'Paid']

    if new_payment not in valid_statuses:
        return Response({'error': f'Invalid payment status. Choose from: {valid_statuses}'}, status=400)

    old = order.payment_status
    order.payment_status = new_payment
    order.save(update_fields=['payment_status'])

    log_action(user=request.user, action_type='UPDATE_ORDER',
               table='sales_order', record_id=order.pk,
               description=f'Order #{order.pk} payment: {old} → {new_payment}.',
               request=request)

    return Response({'payment_status': order.payment_status})


@api_view(['PATCH'])
def order_update_notes(request, pk):
    """PATCH /api/orders/{id}/notes/ — Body: { "notes": "..." }"""
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order       = Order.objects.get(pk=pk)
    order.notes = request.data.get('notes', '')
    order.save(update_fields=['notes'])
    return Response({'notes': order.notes})


# @api_view(['POST'])
# def order_cancel(request, pk):
#     """POST /api/orders/{id}/cancel/"""
#     if not IsAdminOrSales().has_permission(request, None):
#         return Response({'error': 'Permission denied.'}, status=403)

#     order = Order.objects.select_related('client').get(pk=pk)
#     if order.status in ('Completed', 'Cancelled'):
#         return Response({'error': f'Order is already {order.status}.'}, status=400)

#     order.status = 'Cancelled'
#     order.save(update_fields=['status'])

#     msg = f'Order #{order.pk} cancelled.'
#     if order.stock_deducted:
#         msg += ' Note: Stock was already deducted — create a Stock In adjustment to restore inventory.'

#     log_action(user=request.user, action_type='UPDATE_ORDER',
#                table='sales_order', record_id=order.pk,
#                description=f'Cancelled Order #{order.pk} for {order.client.client_name}.',
#                request=request)

#     return Response({'message': msg, 'stock_was_deducted': order.stock_deducted})

@api_view(['POST'])
@db_transaction.atomic
def order_cancel(request, pk):
    """
    POST /api/orders/{id}/cancel/
    Cancels order. If stock was already deducted (order was in Preparing+),
    automatically restores all item quantities back to inventory.
    """
    if not IsAdminOrSales().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    try:
        order = Order.objects.select_related('client').prefetch_related(
            'items__material'
        ).get(pk=pk)
    except Order.DoesNotExist:
        return Response({'error': 'Order not found.'}, status=404)

    if order.status in ('Completed', 'Cancelled'):
        return Response({'error': f'Order is already {order.status}.'}, status=400)

    stock_restored  = False
    restored_items  = []

    # Restore stock if it was deducted when order moved to Preparing
    if order.stock_deducted:
        from inventory.utils import apply_stock_in
        restore_errors = []

        for item in order.items.select_related('material'):
            try:
                apply_stock_in(
                    material=item.material,
                    quantity=item.quantity,
                    user=request.user,
                    reference_type='ORDER_CANCEL',
                    reference_id=order.pk,
                    remarks=(
                        f'Stock restored — Order #{order.pk} cancelled. '
                        f'Client: {order.client.client_name}.'
                    ),
                )
                restored_items.append(
                    f'{item.quantity} {item.material.unit} of {item.material.name}'
                )
            except Exception as e:
                restore_errors.append(str(e))

        if not restore_errors:
            order.stock_deducted = False
            stock_restored = True

    order.status = 'Cancelled'
    order.save()

    log_action(
        user=request.user, action_type='UPDATE_ORDER',
        table='sales_order', record_id=order.pk,
        description=(
            f'Cancelled Order #{order.pk} for {order.client.client_name}.'
            + (f' Stock restored: {"; ".join(restored_items)}.' if stock_restored else '')
        ),
        request=request
    )

    return Response({
        'message': f'Order #{order.pk} cancelled.'
            + (' Stock has been restored to inventory.' if stock_restored else ''),
        'stock_restored': stock_restored,
        'restored_items': restored_items,
    })


@api_view(['GET'])
def order_stats(request):
    """
    GET /api/orders/stats/
    Summary stats for the dashboard / reports.
    """
    from django.utils import timezone
    import datetime

    now   = timezone.now()
    today = now.date()

    base = Order.objects.all()
    if request.user.get_role_name() == 'Sales':
        base = base.filter(created_by=request.user)

    month_start = today.replace(day=1)

    return Response({
        'pending_count':  base.filter(status='Pending').count(),
        'month_revenue':  float(
            base.filter(status='Completed', order_date__date__gte=month_start)
                .aggregate(t=Sum('total_amount'))['t'] or 0
        ),
        'unpaid_count':   base.filter(payment_status='Unpaid').exclude(status='Cancelled').count(),
        'today_orders':   base.filter(order_date__date=today).count(),
    })