# inventory/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Stock overview + detail
    path('inventory/', views.StockOverviewView.as_view(), name='stock-overview'),
    path('inventory/<int:material_id>/', views.MaterialStockDetailView.as_view(), name='stock-detail'),
    path('inventory/transactions/', views.TransactionHistoryView.as_view(), name='transaction-history'),

    # Stock actions
    path('inventory/stock-in/', views.stock_in_view, name='stock-in'),
    path('inventory/stock-out/', views.stock_out_view, name='stock-out'),
    path('inventory/adjustment/', views.stock_adjustment_view, name='stock-adjustment'),
]