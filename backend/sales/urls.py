# sales/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Clients
    path('clients/',                    views.ClientListCreateView.as_view(), name='client-list'),
    path('clients/<int:pk>/',           views.ClientDetailView.as_view(),     name='client-detail'),
    path('clients/<int:pk>/toggle/',    views.toggle_client_status,           name='client-toggle'),

    # Orders
    path('orders/',                     views.OrderListView.as_view(),     name='order-list'),
    path('orders/stats/',               views.order_stats,                 name='order-stats'),
    path('orders/create/',              views.order_create,                name='order-create'),
    path('orders/<int:pk>/',            views.OrderDetailView.as_view(),   name='order-detail'),
    path('orders/<int:pk>/items/',      views.order_update_items,          name='order-items'),
    path('orders/<int:pk>/status/',     views.order_update_status,         name='order-status'),
    path('orders/<int:pk>/payment/',    views.order_update_payment,        name='order-payment'),
    path('orders/<int:pk>/notes/',      views.order_update_notes,          name='order-notes'),
    path('orders/<int:pk>/cancel/',     views.order_cancel,                name='order-cancel'),
]