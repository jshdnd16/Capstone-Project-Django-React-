# sales/serializers.py

from rest_framework import serializers
from .models import Client, Order, OrderItem
from materials.serializers import MaterialListSerializer


class ClientSerializer(serializers.ModelSerializer):
    total_orders  = serializers.IntegerField(read_only=True)
    total_revenue = serializers.FloatField(read_only=True)

    class Meta:
        model  = Client
        fields = [
            'id', 'client_name', 'contact_person', 'phone',
            'address', 'latitude', 'longitude',
            'client_type', 'delivery_zone', 'notes',
            'is_active', 'created_at',
            'total_orders', 'total_revenue',
        ]
        read_only_fields = ['created_at']


class ClientCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Client
        fields = [
            'client_name', 'contact_person', 'phone',
            'address', 'latitude', 'longitude',
            'client_type', 'delivery_zone', 'notes', 'is_active',
        ]


class OrderItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    material_sku  = serializers.CharField(source='material.sku', read_only=True)
    category_name = serializers.CharField(source='material.category.category_name', read_only=True)

    class Meta:
        model  = OrderItem
        fields = [
            'id', 'material', 'material_name', 'material_unit',
            'material_sku', 'category_name',
            'quantity', 'price_at_sale', 'subtotal',
        ]
        read_only_fields = ['subtotal']


class OrderItemWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = OrderItem
        fields = ['material', 'quantity', 'price_at_sale']

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError('Quantity must be at least 1.')
        return value

    def validate_price_at_sale(self, value):
        if value <= 0:
            raise serializers.ValidationError('Price must be greater than 0.')
        return value


class OrderSerializer(serializers.ModelSerializer):
    """Full order — used in detail view."""
    client_name      = serializers.CharField(source='client.client_name', read_only=True)
    client_phone     = serializers.CharField(source='client.phone', read_only=True)
    client_address   = serializers.CharField(source='client.address', read_only=True)
    client_zone      = serializers.CharField(source='client.delivery_zone', read_only=True)
    created_by_name  = serializers.CharField(source='created_by.fullname', read_only=True)
    next_statuses    = serializers.ListField(source='get_next_statuses', read_only=True)
    can_edit_items   = serializers.BooleanField(read_only=True)
    items            = OrderItemSerializer(many=True, read_only=True)
    item_count       = serializers.IntegerField(source='items.count', read_only=True)

    class Meta:
        model  = Order
        fields = [
            'id', 'client', 'client_name', 'client_phone',
            'client_address', 'client_zone',
            'created_by', 'created_by_name',
            'order_date', 'total_amount',
            'status', 'payment_status', 'order_type',
            'stock_deducted', 'notes',
            'next_statuses', 'can_edit_items',
            'items', 'item_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['order_date', 'created_at', 'updated_at',
                            'stock_deducted', 'total_amount']


class OrderListSerializer(serializers.ModelSerializer):
    """Lighter version for list views."""
    client_name  = serializers.CharField(source='client.client_name', read_only=True)
    client_zone  = serializers.CharField(source='client.delivery_zone', read_only=True)
    created_by_name = serializers.CharField(source='created_by.fullname', read_only=True)
    item_count   = serializers.IntegerField(source='items.count', read_only=True)

    class Meta:
        model  = Order
        fields = [
            'id', 'client', 'client_name', 'client_zone',
            'created_by', 'created_by_name',
            'order_date', 'total_amount',
            'status', 'payment_status', 'order_type',
            'item_count', 'stock_deducted',
        ]


class OrderCreateSerializer(serializers.ModelSerializer):
    items = OrderItemWriteSerializer(many=True)

    class Meta:
        model  = Order
        fields = ['client', 'order_type', 'payment_status', 'notes', 'items']

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError('At least one item is required.')
        # Check for duplicate materials
        material_ids = [item['material'].id for item in value]
        if len(material_ids) != len(set(material_ids)):
            raise serializers.ValidationError('Duplicate materials are not allowed.')
        return value

    def create(self, validated_data):
        items_data   = validated_data.pop('items')
        order        = Order.objects.create(**validated_data)
        for item_data in items_data:
            # Auto-fill price from material if not provided
            material = item_data['material']
            price    = item_data.get('price_at_sale') or material.selling_price
            OrderItem.objects.create(
                order=order,
                material=material,
                quantity=item_data['quantity'],
                price_at_sale=price,
            )
        order.recalculate_total()
        return order