# procurement/views.py

from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db import transaction as db_transaction
from django.db.models import Q, Sum
from django.utils import timezone

from accounts.permissions import IsAdminOrWarehouse, AnyRole
from accounts.views import log_action
from inventory.utils import apply_stock_in

from .models import ProcurementOrder, ProcurementItem
from .serializers import (
    ProcurementListSerializer, ProcurementDetailSerializer,
    ProcurementCreateSerializer, ProcurementItemWriteSerializer,
)


# ─────────────────────────────────────────────────────────
# LIST + CREATE
# ─────────────────────────────────────────────────────────

class ProcurementListView(generics.ListAPIView):
    """
    GET /api/procurement/
    Any authenticated user can view; filters by status, supplier, search.
    """
    serializer_class   = ProcurementListSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs = ProcurementOrder.objects.select_related(
            'supplier', 'ordered_by', 'approved_by'
        ).prefetch_related('items')

        status_f   = self.request.GET.get('status')
        supplier_f = self.request.GET.get('supplier')
        search     = self.request.GET.get('search', '').strip()

        if status_f:
            qs = qs.filter(status=status_f)
        if supplier_f:
            qs = qs.filter(supplier_id=supplier_f)
        if search:
            qs = qs.filter(
                Q(supplier__company_name__icontains=search) |
                Q(dr_number__icontains=search)
            )
        return qs

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        base = ProcurementOrder.objects.all()
        resp.data['counts'] = {
            'all':       base.count(),
            'draft':     base.filter(status='Draft').count(),
            'submitted': base.filter(status='Submitted').count(),
            'confirmed': base.filter(status='Confirmed').count(),
            'shipped':   base.filter(status='Shipped').count(),
            'received':  base.filter(status='Received').count(),
            'cancelled': base.filter(status='Cancelled').count(),
        }
        return resp


@api_view(['POST'])
@db_transaction.atomic
def procurement_create(request):
    """
    POST /api/procurement/create/
    Warehouse or Admin creates a new procurement order (Draft).
    """
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Warehouse or Admin role required.'}, status=403)

    serializer = ProcurementCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    order = serializer.save(ordered_by=request.user)

    log_action(
        user=request.user, action_type='CREATE_PROCUREMENT',
        table='procurement_procurementorder', record_id=order.pk,
        description=(
            f'Created {order.po_number} for {order.supplier.company_name}. '
            f'{order.items.count()} items. Total: ₱{order.total_amount}.'
        ),
        request=request
    )

    return Response(
        ProcurementDetailSerializer(order, context={'request': request}).data,
        status=status.HTTP_201_CREATED
    )


# ─────────────────────────────────────────────────────────
# DETAIL
# ─────────────────────────────────────────────────────────

class ProcurementDetailView(generics.RetrieveAPIView):
    """GET /api/procurement/{id}/"""
    queryset = ProcurementOrder.objects.prefetch_related(
        'items__material__inventory'
    ).select_related('supplier', 'ordered_by', 'approved_by')
    serializer_class   = ProcurementDetailSerializer
    permission_classes = [AnyRole]


# ─────────────────────────────────────────────────────────
# UPDATE ITEMS (Draft only)
# ─────────────────────────────────────────────────────────

@api_view(['PATCH'])
@db_transaction.atomic
def procurement_update_items(request, pk):
    """
    PATCH /api/procurement/{id}/items/
    Replace all items on a Draft order.
    Body: { "items": [{material, ordered_qty, unit_cost}] }
    """
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order = ProcurementOrder.objects.get(pk=pk)
    if not order.is_editable:
        return Response(
            {'error': f'Cannot edit items — order is "{order.status}". Only Draft orders can be changed.'},
            status=400
        )

    items_data = request.data.get('items', [])
    if not items_data:
        return Response({'error': 'At least one item is required.'}, status=400)

    order.items.all().delete()
    for item in items_data:
        s = ProcurementItemWriteSerializer(data=item)
        s.is_valid(raise_exception=True)
        ProcurementItem.objects.create(
            order=order,
            material=s.validated_data['material'],
            ordered_qty=s.validated_data['ordered_qty'],
            unit_cost=s.validated_data['unit_cost'],
        )
    order.recalculate_total()

    log_action(
        user=request.user, action_type='CREATE_PROCUREMENT',
        table='procurement_procurementorder', record_id=order.pk,
        description=f'Updated items on {order.po_number}. New total: ₱{order.total_amount}.',
        request=request
    )
    return Response(ProcurementDetailSerializer(order, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# STATUS TRANSITIONS
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@db_transaction.atomic
def procurement_update_status(request, pk):
    """
    POST /api/procurement/{id}/status/
    Body: { "new_status": "Submitted" }

    KEY RULE: Moving to 'Received' automatically adds stock
    for every item using the received_qty (or ordered_qty if not set).
    """
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    try:
        order = ProcurementOrder.objects.prefetch_related(
            'items__material'
        ).select_related('supplier').get(pk=pk)
    except ProcurementOrder.DoesNotExist:
        return Response({'error': 'Order not found.'}, status=404)

    new_status = request.data.get('new_status', '').strip()
    allowed    = order.get_next_statuses()

    if new_status not in allowed:
        return Response(
            {'error': f'Cannot move {order.po_number} from "{order.status}" to "{new_status}".'},
            status=400
        )

    old_status = order.status

    # ── Stock addition when order is Received ─────────────
    if new_status == 'Received' and not order.stock_received:
        errors   = []
        received = []

        for item in order.items.select_related('material'):
            # Use received_qty if set, otherwise fall back to ordered_qty
            qty = item.received_qty if item.received_qty > 0 else item.ordered_qty
            try:
                apply_stock_in(
                    material=item.material,
                    quantity=qty,
                    user=request.user,
                    reference_type='PROCUREMENT',
                    reference_id=order.pk,
                    remarks=(
                        f'{order.po_number} from {order.supplier.company_name}. '
                        f'DR#: {order.dr_number or "N/A"}. '
                        f'Received {qty} {item.material.unit}.'
                    ),
                )
                received.append(f'{qty} {item.material.unit} of {item.material.name}')
            except Exception as e:
                errors.append(str(e))

        if errors:
            return Response(
                {'error': 'Stock-in failed for some items: ' + ' | '.join(errors)},
                status=400
            )

        order.stock_received       = True
        order.actual_delivery_date = timezone.localdate()

    # ── Capture approver when Confirming ─────────────────
    if new_status == 'Confirmed':
        order.approved_by = request.user

    order.status = new_status
    order.save()

    log_action(
        user=request.user, action_type='CREATE_PROCUREMENT',
        table='procurement_procurementorder', record_id=order.pk,
        description=(
            f'{order.po_number} status: {old_status} → {new_status}.'
            + (' (Stock added to inventory.)' if new_status == 'Received' else '')
        ),
        request=request
    )

    return Response(ProcurementDetailSerializer(order, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# UPDATE RECEIVED QUANTITIES (Shipped → before Received)
# ─────────────────────────────────────────────────────────

@api_view(['PATCH'])
def procurement_update_received_qty(request, pk):
    """
    PATCH /api/procurement/{id}/received-qty/
    Update actual received quantities before marking as Received.
    Body: { "items": [{ "id": 1, "received_qty": 45 }] }
    """
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order = ProcurementOrder.objects.get(pk=pk)
    if order.status not in ('Shipped', 'Confirmed'):
        return Response(
            {'error': 'Can only update received quantities on Shipped or Confirmed orders.'},
            status=400
        )

    for item_data in request.data.get('items', []):
        try:
            item = ProcurementItem.objects.get(pk=item_data['id'], order=order)
            item.received_qty = item_data['received_qty']
            item.save()
        except ProcurementItem.DoesNotExist:
            continue

    return Response(ProcurementDetailSerializer(order, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# UPDATE NOTES + DR NUMBER
# ─────────────────────────────────────────────────────────

@api_view(['PATCH'])
def procurement_update_details(request, pk):
    """
    PATCH /api/procurement/{id}/details/
    Update notes and DR number.
    Body: { "notes": "...", "dr_number": "..." }
    """
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order = ProcurementOrder.objects.get(pk=pk)
    if 'notes' in request.data:
        order.notes = request.data['notes']
    if 'dr_number' in request.data:
        order.dr_number = request.data['dr_number']
    if 'expected_delivery_date' in request.data:
        order.expected_delivery_date = request.data['expected_delivery_date'] or None
    order.save()

    return Response(ProcurementDetailSerializer(order, context={'request': request}).data)


# ─────────────────────────────────────────────────────────
# CANCEL
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
def procurement_cancel(request, pk):
    """POST /api/procurement/{id}/cancel/"""
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)

    order = ProcurementOrder.objects.select_related('supplier').get(pk=pk)
    if order.status in ('Received', 'Cancelled'):
        return Response({'error': f'Cannot cancel a {order.status} order.'}, status=400)

    order.status = 'Cancelled'
    order.save(update_fields=['status'])

    log_action(
        user=request.user, action_type='CREATE_PROCUREMENT',
        table='procurement_procurementorder', record_id=order.pk,
        description=f'Cancelled {order.po_number} from {order.supplier.company_name}.',
        request=request
    )
    return Response({'message': f'{order.po_number} cancelled.'})


# ─────────────────────────────────────────────────────────
# STATS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def procurement_stats(request):
    """GET /api/procurement/stats/ — Summary for dashboard."""
    base = ProcurementOrder.objects.all()
    return Response({
        'active_orders': base.filter(
            status__in=['Draft', 'Submitted', 'Confirmed', 'Shipped']
        ).count(),
        'pending_receipt': base.filter(status='Shipped').count(),
        'total_this_month': float(
            base.filter(
                status='Received',
                order_date__month=timezone.now().month,
                order_date__year=timezone.now().year,
            ).aggregate(t=Sum('total_amount'))['t'] or 0
        ),
        'draft_count': base.filter(status='Draft').count(),
    })