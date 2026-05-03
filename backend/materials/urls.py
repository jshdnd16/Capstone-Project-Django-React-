# materials/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Categories
    path('categories/', views.CategoryListCreateView.as_view(), name='category-list'),
    path('categories/<int:pk>/', views.CategoryDetailView.as_view(), name='category-detail'),

    # Suppliers
    path('suppliers/', views.SupplierListCreateView.as_view(), name='supplier-list'),
    path('suppliers/<int:pk>/', views.SupplierDetailView.as_view(), name='supplier-detail'),
    path('suppliers/<int:pk>/toggle/', views.supplier_toggle_status, name='supplier-toggle'),

    # Materials
    path('materials/', views.MaterialListCreateView.as_view(), name='material-list'),
    path('materials/<int:pk>/', views.MaterialDetailView.as_view(), name='material-detail'),

    path('units/',          views.UnitListCreateView.as_view(), name='unit-list'),
path('units/<int:pk>/', views.UnitDetailView.as_view(),     name='unit-detail'),
]