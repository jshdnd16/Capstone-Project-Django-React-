# procurement/serializers.py

from rest_framework import serializers
from .models import ProcurementOrder, ProcurementItem
from materials.models import Material


class ProcurementItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    material_sku  = serializers.CharField(source='material.sku',  read_only=True)
    current_stock = serializers.SerializerMethodField()
    variance      = serializers.IntegerField(read_only=True)
    is_short_delivered = serializers.BooleanField(read_only=True)

    class Meta:
        model  = ProcurementItem
        fields = [
            'id', 'material', 'material_name', 'material_unit',
            'material_sku', 'current_stock',
            'ordered_qty', 'received_qty', 'unit_cost', 'subtotal',
            'variance', 'is_short_delivered',
        ]
        read_only_fields = ['subtotal']

    def get_current_stock(self, obj):
        try:
            return obj.material.inventory.quantity
        except Exception:
            return 0


class ProcurementItemWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ProcurementItem
        fields = ['material', 'ordered_qty', 'unit_cost']

    def validate_ordered_qty(self, value):
        if value < 1:
            raise serializers.ValidationError('Ordered quantity must be at least 1.')
        return value

    def validate_unit_cost(self, value):
        if value <= 0:
            raise serializers.ValidationError('Unit cost must be greater than 0.')
        return value


class ProcurementListSerializer(serializers.ModelSerializer):
    """Lightweight — used in list view."""
    supplier_name    = serializers.CharField(source='supplier.company_name', read_only=True)
    ordered_by_name  = serializers.CharField(source='ordered_by.fullname',   read_only=True)
    po_number        = serializers.CharField(read_only=True)
    item_count       = serializers.IntegerField(source='items.count', read_only=True)
    next_statuses    = serializers.ListField(source='get_next_statuses', read_only=True)

    class Meta:
        model  = ProcurementOrder
        fields = [
            'id', 'po_number', 'supplier', 'supplier_name',
            'ordered_by', 'ordered_by_name',
            'order_date', 'expected_delivery_date',
            'status', 'order_method',
            'total_amount', 'item_count',
            'dr_number', 'stock_received', 'next_statuses',
        ]


class ProcurementDetailSerializer(serializers.ModelSerializer):
    """Full detail — includes items."""
    supplier_name     = serializers.CharField(source='supplier.company_name', read_only=True)
    supplier_phone    = serializers.CharField(source='supplier.phone',        read_only=True)
    supplier_email    = serializers.CharField(source='supplier.email',        read_only=True)
    ordered_by_name   = serializers.CharField(source='ordered_by.fullname',   read_only=True)
    approved_by_name  = serializers.CharField(source='approved_by.fullname',  read_only=True)
    po_number         = serializers.CharField(read_only=True)
    is_editable       = serializers.BooleanField(read_only=True)
    next_statuses     = serializers.ListField(source='get_next_statuses', read_only=True)
    items             = ProcurementItemSerializer(many=True, read_only=True)

    class Meta:
        model  = ProcurementOrder
        fields = [
            'id', 'po_number',
            'supplier', 'supplier_name', 'supplier_phone', 'supplier_email',
            'ordered_by', 'ordered_by_name',
            'approved_by', 'approved_by_name',
            'order_date', 'expected_delivery_date', 'actual_delivery_date',
            'status', 'order_method',
            'total_amount', 'dr_number',
            'stock_received', 'notes',
            'is_editable', 'next_statuses',
            'items',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['order_date', 'created_at', 'updated_at', 'stock_received']


class ProcurementCreateSerializer(serializers.ModelSerializer):
    items = ProcurementItemWriteSerializer(many=True)

    class Meta:
        model  = ProcurementOrder
        fields = [
            'supplier', 'order_method',
            'expected_delivery_date', 'notes', 'items',
        ]

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError('At least one item is required.')
        material_ids = [i['material'].id for i in value]
        if len(material_ids) != len(set(material_ids)):
            raise serializers.ValidationError('Duplicate materials are not allowed.')
        return value

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        order      = ProcurementOrder.objects.create(**validated_data)
        for item in items_data:
            ProcurementItem.objects.create(
                order=order,
                material=item['material'],
                ordered_qty=item['ordered_qty'],
                unit_cost=item['unit_cost'],
            )
        order.recalculate_total()
        return order