# delivery/urls.py

from django.urls import path
from . import views

urlpatterns = [
    path('deliveries/',                          views.DeliveryListView.as_view(),   name='delivery-list'),
    path('deliveries/create/',                   views.delivery_create,              name='delivery-create'),
    path('deliveries/driver-dashboard/',         views.driver_dashboard,             name='driver-dashboard'),
    path('deliveries/<int:pk>/',                 views.DeliveryDetailView.as_view(), name='delivery-detail'),
    path('deliveries/<int:pk>/status/',          views.delivery_update_status,       name='delivery-status'),
    path('deliveries/<int:pk>/details/',         views.delivery_update_details,      name='delivery-details'),
    path('deliveries/<int:pk>/location/',        views.update_driver_location,       name='delivery-location-update'),
    path('deliveries/<int:pk>/location/get/',    views.get_delivery_location,        name='delivery-location-get'),
    path('deliveries/<int:pk>/cancel/',          views.delivery_cancel,              name='delivery-cancel'),
]