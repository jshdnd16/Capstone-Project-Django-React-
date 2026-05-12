# analytics/views.py

from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Sum, Count, Avg, F, Q, DecimalField, ExpressionWrapper
from django.utils import timezone
from accounts.permissions import AnyRole
import datetime


def get_month_range(months_back=0):
    """Returns (start_date, end_date) for a month relative to today."""
    today = timezone.localdate()
    first = today.replace(day=1)
    target = (first - datetime.timedelta(days=months_back * 28)).replace(day=1)
    if target.month == 12:
        last = target.replace(day=31)
    else:
        last = target.replace(month=target.month + 1, day=1) - datetime.timedelta(days=1)
    return target, last


# ─────────────────────────────────────────────────────────
# DASHBOARD STATS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def dashboard_stats(request):
    """
    GET /api/analytics/dashboard/
    Returns stat cards for the dashboard.
    Each role sees different stats.
    """
    from sales.models import Order
    from inventory.models import Inventory
    from delivery.models import Delivery
    from procurement.models import ProcurementOrder
    from architecture.models import Project, MaterialRequest
    from materials.models import Material

    role  = request.user.get_role_name()
    today = timezone.localdate()
    now   = timezone.now()
    month_start = today.replace(day=1)

    stats = {}

    # ── Sales stats (Admin + Sales) ───────────────────────
    if role in ['Admin', 'Sales']:
        base_orders = Order.objects.all()
        if role == 'Sales':
            base_orders = base_orders.filter(created_by=request.user)

        stats['pending_orders']   = base_orders.filter(status='Pending').count()
        stats['today_orders']     = base_orders.filter(order_date__date=today).count()
        stats['unpaid_count']     = base_orders.filter(
            payment_status='Unpaid'
        ).exclude(status='Cancelled').count()
        stats['month_revenue']    = float(
            base_orders.filter(
                status='Completed',
                order_date__date__gte=month_start
            ).aggregate(t=Sum('total_amount'))['t'] or 0
        )
        # Month-over-month revenue change
        last_month_start = (month_start - datetime.timedelta(days=1)).replace(day=1)
        last_month_end   = month_start - datetime.timedelta(days=1)
        last_month_rev   = float(
            base_orders.filter(
                status='Completed',
                order_date__date__gte=last_month_start,
                order_date__date__lte=last_month_end,
            ).aggregate(t=Sum('total_amount'))['t'] or 0
        )
        if last_month_rev > 0:
            stats['revenue_change_pct'] = round(
                ((stats['month_revenue'] - last_month_rev) / last_month_rev) * 100, 1
            )
        else:
            stats['revenue_change_pct'] = None

    # ── Inventory stats (Admin + Warehouse + Sales + Architect) ──
    if role in ['Admin', 'Warehouse', 'Sales', 'Architect']:
        all_inv = Inventory.objects.filter(material__is_active=True)
        stats['out_of_stock_count'] = all_inv.filter(quantity__lte=0).count()
        stats['low_stock_count']    = all_inv.filter(
            quantity__gt=0,
            quantity__lte=F('material__reorder_level')
        ).count()
        stats['total_stock_value']  = float(
            sum(i.stock_value for i in all_inv.select_related('material'))
        )

    # ── Delivery stats (Admin + Sales + Driver) ───────────
    if role in ['Admin', 'Sales', 'Driver', 'Warehouse']:
        base_del = Delivery.objects.all()
        if role == 'Driver':
            base_del = base_del.filter(driver=request.user)

        stats['todays_deliveries']    = base_del.filter(
            schedule_date=today,
            status__in=['Scheduled', 'Out for Delivery']
        ).count()
        stats['deliveries_received']  = base_del.filter(
            status='Received',
            delivered_at__date=today
        ).count()

    # ── Architecture stats (Admin + Architect) ────────────
    if role in ['Admin', 'Architect']:
        stats['active_projects']   = Project.objects.filter(status='Active').count()
        stats['pending_requests']  = MaterialRequest.objects.filter(status='Pending').count()

    # ── Procurement stats (Admin + Warehouse) ─────────────
    if role in ['Admin', 'Warehouse']:
        stats['active_procurement'] = ProcurementOrder.objects.filter(
            status__in=['Draft', 'Submitted', 'Confirmed', 'Shipped']
        ).count()
        stats['pending_receipt']   = ProcurementOrder.objects.filter(
            status='Shipped'
        ).count()

    return Response(stats)


# ─────────────────────────────────────────────────────────
# SALES CHARTS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def sales_revenue_chart(request):
    """
    GET /api/analytics/sales/revenue/?months=6
    Monthly revenue + order count for line chart.
    """
    from sales.models import Order

    months = int(request.GET.get('months', 6))
    role   = request.user.get_role_name()

    base = Order.objects.filter(status='Completed')
    if role == 'Sales':
        base = base.filter(created_by=request.user)

    labels     = []
    revenues   = []
    order_counts = []
    today = timezone.localdate()

    for i in range(months - 1, -1, -1):
        target = (today.replace(day=1) - datetime.timedelta(days=i * 28)).replace(day=1)
        qs = base.filter(
            order_date__year=target.year,
            order_date__month=target.month,
        )
        revenues.append(float(qs.aggregate(t=Sum('total_amount'))['t'] or 0))
        order_counts.append(qs.count())
        labels.append(target.strftime('%b %Y'))

    return Response({
        'labels':       labels,
        'revenue':      revenues,
        'order_count':  order_counts,
    })


@api_view(['GET'])
def sales_by_client_chart(request):
    """
    GET /api/analytics/sales/by-client/?limit=8
    Top clients by total revenue (bar chart).
    """
    from sales.models import Order

    limit = int(request.GET.get('limit', 8))
    qs = Order.objects.filter(
        status='Completed'
    ).values(
        client_name=F('client__client_name')
    ).annotate(
        total=Sum('total_amount'),
        count=Count('id'),
    ).order_by('-total')[:limit]

    return Response({
        'labels':   [r['client_name'] for r in qs],
        'revenue':  [float(r['total']) for r in qs],
        'orders':   [r['count']        for r in qs],
    })


@api_view(['GET'])
def sales_by_status_chart(request):
    """
    GET /api/analytics/sales/by-status/
    Counts per status for donut chart.
    """
    from sales.models import Order

    STATUS_COLORS = {
        'Pending':          '#3b82f6',
        'Confirmed':        '#6366f1',
        'Preparing':        '#f59e0b',
        'Out for Delivery': '#8b5cf6',
        'Completed':        '#22c55e',
        'Cancelled':        '#ef4444',
    }
    qs = Order.objects.values('status').annotate(count=Count('id'))
    return Response({
        'labels': [r['status'] for r in qs],
        'counts': [r['count']  for r in qs],
        'colors': [STATUS_COLORS.get(r['status'], '#9ca3af') for r in qs],
    })


@api_view(['GET'])
def payment_status_chart(request):
    """GET /api/analytics/sales/payment-status/ — Unpaid vs Partial vs Paid."""
    from sales.models import Order

    qs = Order.objects.exclude(status='Cancelled').values(
        'payment_status'
    ).annotate(
        count=Count('id'),
        total=Sum('total_amount'),
    )
    return Response({
        'labels': [r['payment_status'] for r in qs],
        'counts': [r['count']          for r in qs],
        'totals': [float(r['total'])    for r in qs],
        'colors': {'Paid': '#22c55e', 'Partial': '#f59e0b', 'Unpaid': '#ef4444'},
    })


# ─────────────────────────────────────────────────────────
# INVENTORY CHARTS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def inventory_value_chart(request):
    """
    GET /api/analytics/inventory/value/?limit=10
    Top materials by stock value (horizontal bar).
    """
    from inventory.models import Inventory

    limit = int(request.GET.get('limit', 10))
    inv_list = (
        Inventory.objects
        .select_related('material')
        .filter(material__is_active=True, quantity__gt=0)
        .annotate(
            stock_val=ExpressionWrapper(
                F('quantity') * F('material__current_cost'),
                output_field=DecimalField()
            )
        )
        .order_by('-stock_val')[:limit]
    )

    return Response({
        'labels':     [i.material.name      for i in inv_list],
        'quantities': [i.quantity            for i in inv_list],
        'values':     [float(i.stock_val)    for i in inv_list],
    })


@api_view(['GET'])
def stock_status_summary(request):
    """
    GET /api/analytics/inventory/status/
    Out/Low/OK stock counts for pie chart.
    """
    from inventory.models import Inventory

    all_inv = Inventory.objects.filter(material__is_active=True)
    out  = all_inv.filter(quantity__lte=0).count()
    low  = all_inv.filter(quantity__gt=0, quantity__lte=F('material__reorder_level')).count()
    ok   = all_inv.filter(quantity__gt=F('material__reorder_level')).count()

    return Response({
        'labels': ['Out of Stock', 'Low Stock', 'In Stock'],
        'counts': [out, low, ok],
        'colors': ['#ef4444', '#f59e0b', '#22c55e'],
    })


@api_view(['GET'])
def category_stock_chart(request):
    """
    GET /api/analytics/inventory/by-category/
    Stock value grouped by category.
    """
    from inventory.models import Inventory

    qs = (
        Inventory.objects
        .filter(material__is_active=True)
        .values(cat=F('material__category__category_name'))
        .annotate(
            total_qty=Sum('quantity'),
            total_value=Sum(
                ExpressionWrapper(
                    F('quantity') * F('material__current_cost'),
                    output_field=DecimalField()
                )
            )
        )
        .order_by('-total_value')
    )

    return Response({
        'labels':  [r['cat'] or 'Uncategorized' for r in qs],
        'qty':     [r['total_qty']               for r in qs],
        'values':  [float(r['total_value'] or 0) for r in qs],
    })


# ─────────────────────────────────────────────────────────
# DELIVERY CHARTS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def delivery_performance_chart(request):
    """
    GET /api/analytics/delivery/performance/
    On-time vs delayed vs pending for last 30 days.
    """
    from delivery.models import Delivery

    since = timezone.localdate() - datetime.timedelta(days=30)
    all_d = Delivery.objects.filter(schedule_date__gte=since)

    on_time = all_d.filter(
        status='Received',
        weather_delay=False,
        driver_unavailable_delay=False,
        closed_store_delay=False,
    ).count()

    delayed = all_d.filter(
        Q(weather_delay=True) |
        Q(driver_unavailable_delay=True) |
        Q(closed_store_delay=True)
    ).count()

    pending  = all_d.filter(status__in=['Scheduled', 'Out for Delivery']).count()
    cancelled = all_d.filter(status='Cancelled').count()

    return Response({
        'labels': ['On Time', 'Delayed', 'In Progress', 'Cancelled'],
        'counts': [on_time, delayed, pending, cancelled],
        'colors': ['#22c55e', '#ef4444', '#3b82f6', '#9ca3af'],
    })


@api_view(['GET'])
def delivery_monthly_chart(request):
    """
    GET /api/analytics/delivery/monthly/?months=6
    Deliveries completed per month.
    """
    from delivery.models import Delivery

    months = int(request.GET.get('months', 6))
    today  = timezone.localdate()
    labels = []
    counts = []

    for i in range(months - 1, -1, -1):
        target = (today.replace(day=1) - datetime.timedelta(days=i * 28)).replace(day=1)
        c = Delivery.objects.filter(
            status='Received',
            delivered_at__year=target.year,
            delivered_at__month=target.month,
        ).count()
        labels.append(target.strftime('%b %Y'))
        counts.append(c)

    return Response({'labels': labels, 'counts': counts})


# ─────────────────────────────────────────────────────────
# DEMAND FORECASTING
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def demand_forecast(request):
    """
    GET /api/analytics/forecast/?material_id=1
    3-month moving average demand forecast for one material.
    Returns:
    - 6 months of historical OUT transactions (demand)
    - Predicted demand for next month
    """
    from inventory.models import InventoryTransaction
    from materials.models import Material

    material_id = request.GET.get('material_id')
    if not material_id:
        return Response({'error': 'material_id is required.'}, status=400)

    try:
        material = Material.objects.get(pk=material_id)
    except Material.DoesNotExist:
        return Response({'error': 'Material not found.'}, status=404)

    today = timezone.localdate()
    monthly_demand = []
    labels         = []

    for i in range(5, -1, -1):
        target = (today.replace(day=1) - datetime.timedelta(days=i * 28)).replace(day=1)
        demand = InventoryTransaction.objects.filter(
            material_id=material_id,
            transaction_type='OUT',
            transaction_date__year=target.year,
            transaction_date__month=target.month,
        ).aggregate(t=Sum('quantity'))['t'] or 0

        monthly_demand.append(demand)
        labels.append(target.strftime('%b %Y'))

    # 3-month moving average
    if len(monthly_demand) >= 3:
        predicted = round(sum(monthly_demand[-3:]) / 3)
    else:
        predicted = round(sum(monthly_demand) / max(len(monthly_demand), 1))

    # Next month label
    next_month = (today.replace(day=1) + datetime.timedelta(days=32)).replace(day=1)

    # Current stock
    try:
        current_stock = material.inventory.quantity
    except Exception:
        current_stock = 0

    # Reorder recommendation
    reorder_recommended = current_stock < (predicted * 1.5)

    return Response({
        'material_id':          material.pk,
        'material_name':        material.name,
        'material_unit':        material.unit,
        'current_stock':        current_stock,
        'reorder_level':        material.reorder_level,
        'labels':               labels,
        'historical_demand':    monthly_demand,
        'next_month_label':     next_month.strftime('%b %Y'),
        'predicted_demand':     predicted,
        'reorder_recommended':  reorder_recommended,
        'algorithm':            '3-Month Moving Average',
    })


@api_view(['GET'])
def forecast_all_materials(request):
    """
    GET /api/analytics/forecast/all/
    Forecasted demand for ALL active materials — used in analytics overview table.
    """
    from inventory.models import InventoryTransaction
    from materials.models import Material

    today     = timezone.localdate()
    materials = Material.objects.filter(is_active=True).select_related('inventory', 'category')
    results   = []

    for mat in materials:
        monthly = []
        for i in range(2, -1, -1):  # Last 3 months only (for performance)
            target = (today.replace(day=1) - datetime.timedelta(days=i * 28)).replace(day=1)
            demand = InventoryTransaction.objects.filter(
                material=mat,
                transaction_type='OUT',
                transaction_date__year=target.year,
                transaction_date__month=target.month,
            ).aggregate(t=Sum('quantity'))['t'] or 0
            monthly.append(demand)

        predicted = round(sum(monthly) / 3) if monthly else 0

        try:
            current_stock = mat.inventory.quantity
        except Exception:
            current_stock = 0

        results.append({
            'id':                   mat.pk,
            'name':                 mat.name,
            'unit':                 mat.unit,
            'category':             mat.category.category_name,
            'current_stock':        current_stock,
            'reorder_level':        mat.reorder_level,
            'predicted_demand':     predicted,
            'months_of_stock':      round(current_stock / predicted, 1) if predicted > 0 else None,
            'reorder_recommended':  current_stock < (predicted * 1.5),
        })

    # Sort by urgency (reorder recommended first)
    results.sort(key=lambda x: (not x['reorder_recommended'], x['current_stock']))

    return Response(results)


# ─────────────────────────────────────────────────────────
# PROCUREMENT ANALYTICS
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
def procurement_summary(request):
    """
    GET /api/analytics/procurement/summary/?months=6
    Monthly procurement spend + order count.
    """
    from procurement.models import ProcurementOrder

    months = int(request.GET.get('months', 6))
    today  = timezone.localdate()
    labels = []
    spend  = []
    counts = []

    for i in range(months - 1, -1, -1):
        target = (today.replace(day=1) - datetime.timedelta(days=i * 28)).replace(day=1)
        qs = ProcurementOrder.objects.filter(
            status='Received',
            order_date__year=target.year,
            order_date__month=target.month,
        )
        spend.append(float(qs.aggregate(t=Sum('total_amount'))['t'] or 0))
        counts.append(qs.count())
        labels.append(target.strftime('%b %Y'))

    return Response({'labels': labels, 'spend': spend, 'orders': counts})