# analytics/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Dashboard
    path('analytics/dashboard/',            views.dashboard_stats,           name='dashboard-stats'),

    # Sales
    path('analytics/sales/revenue/',        views.sales_revenue_chart,       name='sales-revenue'),
    path('analytics/sales/by-client/',      views.sales_by_client_chart,     name='sales-by-client'),
    path('analytics/sales/by-status/',      views.sales_by_status_chart,     name='sales-by-status'),
    path('analytics/sales/payment-status/', views.payment_status_chart,      name='payment-status'),

    # Inventory
    path('analytics/inventory/value/',       views.inventory_value_chart,    name='inventory-value'),
    path('analytics/inventory/status/',      views.stock_status_summary,     name='stock-status'),
    path('analytics/inventory/by-category/', views.category_stock_chart,     name='category-stock'),

    # Delivery
    path('analytics/delivery/performance/',  views.delivery_performance_chart, name='delivery-perf'),
    path('analytics/delivery/monthly/',      views.delivery_monthly_chart,     name='delivery-monthly'),

    # Forecasting
    path('analytics/forecast/',              views.demand_forecast,            name='forecast'),
    path('analytics/forecast/all/',          views.forecast_all_materials,     name='forecast-all'),

    # Procurement
    path('analytics/procurement/summary/',   views.procurement_summary,        name='procurement-summary'),
]