# accounts/admin.py

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import Role, User, TransactionLog, Notification


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ['role_name', 'created_at']
    search_fields = ['role_name']


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'fullname', 'role', 'department', 'status', 'date_joined']
    list_filter = ['role', 'department', 'status']
    search_fields = ['username', 'fullname', 'email']

    # Add our custom fields to the admin edit form
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Mitra Info', {
            'fields': ('fullname', 'role', 'department', 'status', 'created_by', 'profile_photo')
        }),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Mitra Info', {
            'fields': ('fullname', 'email', 'role', 'department')
        }),
    )


@admin.register(TransactionLog)
class TransactionLogAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'user', 'action_type', 'table_affected', 'record_id', 'ip_address']
    list_filter = ['action_type']
    search_fields = ['user__username', 'description']
    readonly_fields = ['user', 'action_type', 'table_affected', 'record_id',
                       'description', 'ip_address', 'created_at']

    # Nobody should add or delete audit logs
    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ['recipient', 'title', 'notification_type', 'is_read', 'created_at']
    list_filter = ['notification_type', 'is_read']