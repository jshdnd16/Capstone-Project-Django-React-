# procurement/urls.py

from django.urls import path
from . import views

urlpatterns = [
    path('procurement/',                          views.ProcurementListView.as_view(),   name='po-list'),
    path('procurement/stats/',                    views.procurement_stats,               name='po-stats'),
    path('procurement/create/',                   views.procurement_create,              name='po-create'),
    path('procurement/<int:pk>/',                 views.ProcurementDetailView.as_view(), name='po-detail'),
    path('procurement/<int:pk>/items/',           views.procurement_update_items,        name='po-items'),
    path('procurement/<int:pk>/status/',          views.procurement_update_status,       name='po-status'),
    path('procurement/<int:pk>/received-qty/',    views.procurement_update_received_qty, name='po-received-qty'),
    path('procurement/<int:pk>/details/',         views.procurement_update_details,      name='po-details'),
    path('procurement/<int:pk>/cancel/',          views.procurement_cancel,              name='po-cancel'),
]