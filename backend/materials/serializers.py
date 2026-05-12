# materials/serializers.py

from rest_framework import serializers
from .models import Category, Supplier, Material, UnitOfMeasure


class CategorySerializer(serializers.ModelSerializer):
    material_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ['id', 'category_name', 'description', 'material_count', 'created_at']
        read_only_fields = ['created_at']


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = [
            'id', 'company_name', 'contact_person', 'phone',
            'email', 'address', 'supplier_type', 'status',
            'is_primary', 'created_at'
        ]
        read_only_fields = ['created_at']


class MaterialSerializer(serializers.ModelSerializer):
    """Full material details — used in detail views and card view."""
    category_name = serializers.CharField(source='category.category_name', read_only=True)
    supplier_name = serializers.CharField(source='supplier.company_name', read_only=True)
    margin_percentage = serializers.FloatField(read_only=True)
    profit_per_unit = serializers.FloatField(read_only=True)
    image_url = serializers.SerializerMethodField()
    # Current stock quantity — pulled from inventory
    current_stock = serializers.SerializerMethodField()

    class Meta:
        model = Material
        fields = [
            'id', 'sku', 'name', 'description', 'image', 'image_url',
            'category', 'category_name',
            'supplier', 'supplier_name',
            'unit', 'current_cost', 'selling_price',
            'margin_percentage', 'profit_per_unit',
            'is_sales_inventory', 'reorder_level', 'is_active',
            'current_stock',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None

    def get_current_stock(self, obj):
        try:
            return obj.inventory.quantity
        except Exception:
            return 0


class MaterialListSerializer(serializers.ModelSerializer):
    """Used for list/card views."""
    category_name = serializers.CharField(source='category.category_name', read_only=True)
    supplier_name = serializers.CharField(source='supplier.company_name', read_only=True)
    margin_percentage = serializers.FloatField(read_only=True)
    image_url = serializers.SerializerMethodField()
    current_stock = serializers.SerializerMethodField()
    stock_status = serializers.SerializerMethodField()

    class Meta:
        model = Material
        fields = [
            'id', 'sku', 'name', 'description', 'category', 'category_name',
            'supplier', 'supplier_name', 'unit',
            'current_cost', 'selling_price', 'margin_percentage',
            'is_sales_inventory', 'reorder_level', 'is_active',
            'image_url', 'current_stock', 'stock_status'
        ]

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None

    def get_current_stock(self, obj):
        try:
            return obj.inventory.quantity
        except Exception:
            return 0

    def get_stock_status(self, obj):
        try:
            inv = obj.inventory
            if inv.quantity <= 0:
                return 'out_of_stock'
            if inv.quantity < obj.reorder_level:
                return 'low_stock'
            return 'in_stock'
        except Exception:
            return 'untracked'


class MaterialCreateUpdateSerializer(serializers.ModelSerializer):
    """Used for creating and updating. Includes optional initial_stock."""
    # Write-only field — not stored on Material, used to create initial inventory
    initial_stock = serializers.IntegerField(
        required=False,
        min_value=0,
        write_only=True,
        help_text='Initial stock quantity to add when creating a material'
    )

    class Meta:
        model = Material
        fields = [
            'sku', 'name', 'description', 'image',
            'category', 'supplier', 'unit',
            'current_cost', 'selling_price',
            'is_sales_inventory', 'reorder_level', 'is_active',
            'initial_stock'
        ]

    def validate(self, data):
        cost = data.get('current_cost')
        price = data.get('selling_price')
        if cost and price and price < cost:
            raise serializers.ValidationError({
                'selling_price': f'Selling price (₱{price}) cannot be lower than cost price (₱{cost}).'
            })
        return data

class UnitSerializer(serializers.ModelSerializer):
    class Meta:
        model  = UnitOfMeasure
        fields = ['id', 'name', 'abbreviation', 'is_active', 'created_at']
        read_only_fields = ['created_at']