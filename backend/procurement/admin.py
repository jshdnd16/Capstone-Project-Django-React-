# procurement/admin.py

from django.contrib import admin
from .models import ProcurementOrder, ProcurementItem


class ProcurementItemInline(admin.TabularInline):
    model   = ProcurementItem
    extra   = 0
    fields  = ['material', 'ordered_qty', 'received_qty', 'unit_cost', 'subtotal']
    readonly_fields = ['subtotal']


@admin.register(ProcurementOrder)
class ProcurementOrderAdmin(admin.ModelAdmin):
    list_display  = ['po_number', 'supplier', 'ordered_by', 'status',
                     'order_method', 'total_amount', 'order_date']
    list_filter   = ['status', 'order_method', 'supplier']
    search_fields = ['dr_number', 'supplier__company_name']
    inlines       = [ProcurementItemInline]
    readonly_fields = ['order_date', 'created_at', 'updated_at', 'stock_received']


@admin.register(ProcurementItem)
class ProcurementItemAdmin(admin.ModelAdmin):
    list_display  = ['order', 'material', 'ordered_qty', 'received_qty', 'unit_cost', 'subtotal']
    readonly_fields = ['subtotal']