# delivery/admin.py

from django.contrib import admin
from .models import Delivery, DeliveryStatusLog


class StatusLogInline(admin.TabularInline):
    model          = DeliveryStatusLog
    extra          = 0
    readonly_fields = ['old_status', 'new_status', 'changed_by', 'notes', 'changed_at']
    can_delete     = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display  = ['delivery_number', 'driver_name', 'schedule_date',
                     'end_location', 'status', 'delivery_team', 'has_arrived']
    list_filter   = ['status', 'delivery_team', 'schedule_date', 'has_arrived']
    search_fields = ['driver_name', 'end_location', 'dr_number']
    readonly_fields = ['created_at', 'updated_at', 'has_arrived',
                       'current_latitude', 'current_longitude',
                       'location_updated_at', 'delivered_at']
    inlines       = [StatusLogInline]


@admin.register(DeliveryStatusLog)
class DeliveryStatusLogAdmin(admin.ModelAdmin):
    list_display  = ['delivery', 'old_status', 'new_status', 'changed_by', 'changed_at']
    readonly_fields = ['delivery', 'old_status', 'new_status', 'changed_by', 'notes', 'changed_at']

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False