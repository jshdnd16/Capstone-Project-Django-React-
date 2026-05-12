# architecture/admin.py

from django.contrib import admin
from .models import Project, BOQItem, MaterialRequest, MaterialRequestItem


class BOQItemInline(admin.TabularInline):
    model  = BOQItem
    extra  = 0
    fields = ['material', 'phase', 'quantity_needed', 'unit_cost', 'estimated_cost']
    readonly_fields = ['estimated_cost']


class MaterialRequestItemInline(admin.TabularInline):
    model  = MaterialRequestItem
    extra  = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display  = ['project_code', 'project_name', 'client_name', 'status', 'project_type', 'created_by']
    list_filter   = ['status', 'project_type']
    search_fields = ['project_name', 'project_code', 'client_name']
    inlines       = [BOQItemInline]
    readonly_fields = ['project_code', 'created_at', 'updated_at']


@admin.register(MaterialRequest)
class MaterialRequestAdmin(admin.ModelAdmin):
    list_display  = ['pk', 'project', 'requested_by', 'status', 'urgency', 'requested_date']
    list_filter   = ['status', 'urgency']
    inlines       = [MaterialRequestItemInline]
    readonly_fields = ['requested_date', 'approved_date', 'issued_date']