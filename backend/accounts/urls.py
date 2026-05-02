# accounts/urls.py

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [

    # ── Authentication ──────────────────────────────────
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/', views.me_view, name='me'),

    # ── Users (Admin only) ──────────────────────────────
    path('users/', views.UserListCreateView.as_view(), name='user-list-create'),
    path('users/<int:pk>/', views.UserDetailView.as_view(), name='user-detail'),
    path('users/<int:pk>/toggle/', views.toggle_user_status_view, name='user-toggle'),
    path('users/<int:pk>/change-password/', views.change_user_password_view, name='user-change-password'),

    # ── Roles ───────────────────────────────────────────
    path('roles/', views.RoleListView.as_view(), name='role-list'),

    # ── Audit Log (Admin only) ──────────────────────────
    path('audit-log/', views.AuditLogView.as_view(), name='audit-log'),

    # ── Notifications ───────────────────────────────────
    path('notifications/', views.NotificationListView.as_view(), name='notifications'),
    path('notifications/unread-count/', views.unread_notification_count_view, name='unread-count'),
    path('notifications/read-all/', views.mark_all_notifications_read_view, name='read-all'),
    path('notifications/<int:pk>/read/', views.mark_notification_read_view, name='notif-read'),
    path('users/<int:pk>/delete/', views.delete_user_view, name='user-delete'),
]