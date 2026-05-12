# inventory/views.py

from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Q, F, Sum

from accounts.permissions import IsAdminOrWarehouse, IsAdminSalesOrWarehouse, AnyRole
from accounts.views import log_action
from materials.models import Material

from .models import Inventory, InventoryTransaction
from .serializers import (
    InventorySerializer, InventoryTransactionSerializer,
    StockInSerializer, StockOutSerializer, StockAdjustmentSerializer
)
from .utils import apply_stock_in, apply_stock_out, apply_adjustment, get_or_create_inventory


# ─────────────────────────────────────────────────────────
# STOCK OVERVIEW
# ─────────────────────────────────────────────────────────

class StockOverviewView(generics.ListAPIView):
    serializer_class = InventorySerializer
    permission_classes = [AnyRole]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def get_queryset(self):
        qs = Inventory.objects.select_related(
            'material', 'material__category', 'material__supplier'
        ).filter(material__is_active=True)

        search = self.request.GET.get('search', '').strip()
        category = self.request.GET.get('category')
        stock_status = self.request.GET.get('status')
        inv_type = self.request.GET.get('type')

        if search:
            qs = qs.filter(
                Q(material__name__icontains=search) |
                Q(material__sku__icontains=search)
            )
        if category:
            qs = qs.filter(material__category_id=category)
        if inv_type == 'sales':
            qs = qs.filter(material__is_sales_inventory=True)
        elif inv_type == 'external':
            qs = qs.filter(material__is_sales_inventory=False)
        if stock_status == 'out':
            qs = qs.filter(quantity__lte=0)
        elif stock_status == 'low':
            # qs = qs.filter(Q(quantity__gt=0) & Q(quantity__lte=F('material__reorder_level')) & Q(material__reorder_level__isnull=False))
            qs = qs.filter(Q(quantity__gt=0) & Q(quantity__lt=F('material__reorder_level')) & Q(material__reorder_level__isnull=False))
        elif stock_status == 'ok':
            # qs = qs.filter(quantity__gt=F('material__reorder_level'))
            qs = qs.filter(quantity__gte=F('material__reorder_level'))

        return qs

    def list(self, request, *args, **kwargs):
        """Override to include summary stats in the response."""
        response = super().list(request, *args, **kwargs)

        all_inv = Inventory.objects.filter(material__is_active=True)
        materials_with_inv = set(all_inv.values_list('material_id', flat=True))
        untracked = Material.objects.filter(
            is_active=True
        ).exclude(id__in=materials_with_inv).count()

        response.data['summary'] = {
            'total_materials': Material.objects.filter(is_active=True).count(),
            'out_of_stock': all_inv.filter(quantity__lte=0).count() + untracked,
            # 'low_stock': all_inv.filter(
            #     Q(quantity__gt=0) & Q(quantity__lte=F('material__reorder_level')) & Q(material__reorder_level__isnull=False)
            # ).count(),
            'low_stock': all_inv.filter(
                Q(quantity__gt=0) & Q(quantity__lt=F('material__reorder_level')) & Q(material__reorder_level__isnull=False)  # lt not lte
            ).count(),
            'untracked': untracked,
            'total_stock_value': float(
                sum(inv.stock_value for inv in all_inv)
            ),
        }
        return response


class MaterialStockDetailView(generics.RetrieveAPIView):
    """
    GET /api/inventory/{material_id}/
    Full stock detail for one material + transaction history.
    """
    serializer_class = InventorySerializer
    permission_classes = [AnyRole]

    def get_object(self):
        material_id = self.kwargs['material_id']
        material = Material.objects.get(pk=material_id, is_active=True)
        return get_or_create_inventory(material)

    def retrieve(self, request, *args, **kwargs):
        inv = self.get_object()
        serializer = self.get_serializer(inv)

        # Include transaction history
        transactions = InventoryTransaction.objects.filter(
            material=inv.material
        ).select_related('user').order_by('-transaction_date')[:50]

        txn_serializer = InventoryTransactionSerializer(transactions, many=True)

        # Totals
        total_in = transactions.filter(transaction_type='IN').aggregate(
            t=Sum('quantity'))['t'] or 0
        total_out = transactions.filter(transaction_type='OUT').aggregate(
            t=Sum('quantity'))['t'] or 0

        return Response({
            **serializer.data,
            'transactions': txn_serializer.data,
            'total_in': total_in,
            'total_out': total_out,
        })


# ─────────────────────────────────────────────────────────
# TRANSACTION HISTORY
# ─────────────────────────────────────────────────────────

class TransactionHistoryView(generics.ListAPIView):
    """
    GET /api/inventory/transactions/
    Full transaction log with filters.
    ?type=IN|OUT|ADJUSTMENT
    ?material=1
    ?search=text
    """
    serializer_class = InventoryTransactionSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs = InventoryTransaction.objects.select_related(
            'material', 'material__category', 'user'
        ).order_by('-transaction_date')

        type_filter = self.request.GET.get('type')
        material_id = self.request.GET.get('material')
        search = self.request.GET.get('search', '').strip()

        if type_filter:
            qs = qs.filter(transaction_type=type_filter)
        if material_id:
            qs = qs.filter(material_id=material_id)
        if search:
            qs = qs.filter(
                Q(material__name__icontains=search) |
                Q(remarks__icontains=search)
            )

        return qs[:300]


# ─────────────────────────────────────────────────────────
# STOCK ACTIONS
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
def stock_in_view(request):
    """
    POST /api/inventory/stock-in/
    Record incoming stock.
    """
    if not IsAdminSalesOrWarehouse().has_permission(request, None):
        return Response({'error': 'Admin, Sales, or Warehouse role required.'}, status=403)

    serializer = StockInSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data
    material = data['material']

    inv = apply_stock_in(
        material=material,
        quantity=data['quantity'],
        user=request.user,
        reference_type=data['reference_type'],
        reference_id=data.get('reference_id'),
        remarks=data.get('remarks', ''),
    )

    log_action(
        user=request.user,
        action_type='UPDATE_INVENTORY',
        table='inventory',
        record_id=inv.pk,
        description=(
            f'STOCK IN: +{data["quantity"]} {material.unit} of "{material.name}". '
            f'New balance: {inv.quantity} {material.unit}.'
        ),
        request=request
    )

    return Response({
        'message': (
            f'Stock In recorded: +{data["quantity"]} {material.unit} of {material.name}. '
            f'New balance: {inv.quantity} {material.unit}.'
        ),
        'new_quantity': inv.quantity,
        'material_name': material.name,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def stock_out_view(request):
    """
    POST /api/inventory/stock-out/
    Record outgoing stock.
    """
    if not IsAdminSalesOrWarehouse().has_permission(request, None):
        return Response({'error': 'Admin, Sales, or Warehouse role required.'}, status=403)

    serializer = StockOutSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data
    material = data['material']

    try:
        inv = apply_stock_out(
            material=material,
            quantity=data['quantity'],
            user=request.user,
            reference_type=data['reference_type'],
            reference_id=data.get('reference_id'),
            remarks=data.get('remarks', ''),
        )
    except ValueError as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    log_action(
        user=request.user,
        action_type='UPDATE_INVENTORY',
        table='inventory',
        record_id=inv.pk,
        description=(
            f'STOCK OUT: -{data["quantity"]} {material.unit} of "{material.name}". '
            f'Remaining: {inv.quantity} {material.unit}.'
        ),
        request=request
    )

    return Response({
        'message': (
            f'Stock Out recorded: -{data["quantity"]} {material.unit} of {material.name}. '
            f'Remaining: {inv.quantity} {material.unit}.'
        ),
        'new_quantity': inv.quantity,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def stock_adjustment_view(request):
    """
    POST /api/inventory/adjustment/
    Manual stock correction after physical recount.
    User enters the CORRECT quantity; system calculates the delta.
    """
    if not IsAdminSalesOrWarehouse().has_permission(request, None):
        return Response({'error': 'Admin, Sales, or Warehouse role required.'}, status=403)

    serializer = StockAdjustmentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data
    material = data['material']

    inv, delta = apply_adjustment(
        material=material,
        new_quantity=data['new_quantity'],
        user=request.user,
        reason=data['reason'],
        remarks=data.get('remarks', ''),
    )

    if delta > 0:
        delta_str = f'+{delta} (higher than recorded)'
    elif delta < 0:
        delta_str = f'{delta} (lower than recorded)'
    else:
        delta_str = 'no change'

    log_action(
        user=request.user,
        action_type='UPDATE_INVENTORY',
        table='inventory',
        record_id=inv.pk,
        description=(
            f'ADJUSTMENT: "{material.name}" adjusted by {delta_str}. '
            f'New balance: {data["new_quantity"]} {material.unit}. '
            f'Reason: {data["reason"]}.'
        ),
        request=request
    )

    return Response({
        'message': (
            f'Adjustment saved. "{material.name}" set to '
            f'{data["new_quantity"]} {material.unit} (change: '
            f'{"+" if delta >= 0 else ""}{delta}).'
        ),
        'new_quantity': inv.quantity,
        'delta': delta,
    }, status=status.HTTP_201_CREATED)