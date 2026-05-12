# architecture/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Projects
    path('projects/',                            views.ProjectListCreateView.as_view(), name='project-list'),
    path('projects/<int:pk>/',                   views.ProjectDetailView.as_view(),     name='project-detail'),

    # BOQ
    path('projects/<int:project_pk>/boq/',       views.BOQListCreateView.as_view(),     name='boq-list'),
    path('projects/<int:project_pk>/boq/summary/', views.boq_summary,                  name='boq-summary'),
    path('projects/<int:project_pk>/boq/bulk/',  views.boq_bulk_import,                name='boq-bulk'),
    path('boq/<int:pk>/',                        views.BOQItemDetailView.as_view(),     name='boq-detail'),

    # Material Requests
    path('material-requests/',                   views.MaterialRequestListView.as_view(), name='mr-list'),
    path('material-requests/create/',            views.material_request_create,           name='mr-create'),
    path('material-requests/<int:pk>/',          views.material_request_detail,           name='mr-detail'),
    path('material-requests/<int:pk>/approve/',  views.material_request_approve,          name='mr-approve'),
    path('material-requests/<int:pk>/issue/',    views.material_request_issue,            name='mr-issue'),
    path('material-requests/<int:pk>/cancel/',   views.material_request_cancel,           name='mr-cancel'),
]