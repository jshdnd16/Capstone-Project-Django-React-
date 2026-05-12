# inventory/serializers.py

from rest_framework import serializers
from .models import Inventory, InventoryTransaction
from materials.serializers import MaterialListSerializer


class InventorySerializer(serializers.ModelSerializer):
    material_name    = serializers.CharField(source='material.name', read_only=True)
    material_sku     = serializers.CharField(source='material.sku', read_only=True)
    material_unit    = serializers.CharField(source='material.unit', read_only=True)
    material_description = serializers.CharField(source='material.description', read_only=True)
    category_name    = serializers.CharField(source='material.category.category_name', read_only=True)
    supplier_name    = serializers.CharField(source='material.supplier.company_name', read_only=True)
    reorder_level    = serializers.IntegerField(source='material.reorder_level', read_only=True)
    selling_price    = serializers.DecimalField(source='material.selling_price', max_digits=10, decimal_places=2, read_only=True)
    current_cost     = serializers.DecimalField(source='material.current_cost', max_digits=10, decimal_places=2, read_only=True)
    is_sales_inventory = serializers.BooleanField(source='material.is_sales_inventory', read_only=True)
    is_low_stock     = serializers.BooleanField(read_only=True)
    is_out_of_stock  = serializers.BooleanField(read_only=True)
    stock_value      = serializers.FloatField(read_only=True)
    status           = serializers.CharField(read_only=True)

    # Add image URL
    image_url        = serializers.SerializerMethodField()

    class Meta:
        model = Inventory
        fields = [
            'id', 'material', 'material_name', 'material_sku',
            'material_unit', 'material_description', 'category_name', 'supplier_name',
            'quantity', 'warehouse_location',
            'reorder_level', 'selling_price', 'current_cost',
            'is_sales_inventory', 'is_low_stock', 'is_out_of_stock',
            'stock_value', 'status', 'last_updated',
            'image_url',
        ]

    def get_image_url(self, obj):
        if obj.material.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.material.image.url)
            return obj.material.image.url
        return None


class InventoryTransactionSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    user_fullname = serializers.CharField(source='user.fullname', read_only=True)

    class Meta:
        model = InventoryTransaction
        fields = [
            'id', 'material', 'material_name', 'material_unit',
            'user', 'user_fullname',
            'transaction_type', 'quantity',
            'quantity_before', 'quantity_after',
            'reference_type', 'reference_id',
            'remarks', 'transaction_date'
        ]


class StockInSerializer(serializers.Serializer):
    """Validates stock-in form data."""
    material = serializers.PrimaryKeyRelatedField(
        queryset=__import__('materials.models', fromlist=['Material']).Material.objects.filter(is_active=True)
    )
    quantity = serializers.IntegerField(min_value=1)
    reference_type = serializers.ChoiceField(
        choices=[
            ('PROCUREMENT', 'Procurement / Delivery from Supplier'),
            ('RETURN', 'Return / Reversal'),
            ('INITIAL', 'Initial Stock Entry'),
            ('MANUAL', 'Other / Manual Entry'),
        ],
        default='MANUAL'
    )
    reference_id = serializers.IntegerField(required=False, allow_null=True)
    remarks = serializers.CharField(required=False, allow_blank=True, default='')


class StockOutSerializer(serializers.Serializer):
    """Validates stock-out form data."""
    material = serializers.PrimaryKeyRelatedField(
        queryset=__import__('materials.models', fromlist=['Material']).Material.objects.filter(is_active=True)
    )
    quantity = serializers.IntegerField(min_value=1)
    reference_type = serializers.ChoiceField(
        choices=[
            ('SALES_ORDER', 'Sales Order'),
            ('ARCH_REQUEST', 'Architecture / Project Request'),
            ('MANUAL', 'Other / Manual Issue'),
        ],
        default='MANUAL'
    )
    reference_id = serializers.IntegerField(required=False, allow_null=True)
    remarks = serializers.CharField(required=False, allow_blank=True, default='')


class StockAdjustmentSerializer(serializers.Serializer):
    """
    Validates adjustment form data.
    User enters the CORRECT quantity — system calculates the difference.
    """
    REASON_CHOICES = [
        ('Physical recount', 'Physical Recount / Stocktake'),
        ('Spoilage / Damage', 'Spoilage or Damaged Goods'),
        ('Data entry correction', 'Data Entry Correction'),
        ('Theft / Loss', 'Theft or Loss'),
        ('Other', 'Other'),
    ]

    material = serializers.PrimaryKeyRelatedField(
        queryset=__import__('materials.models', fromlist=['Material']).Material.objects.filter(is_active=True)
    )
    new_quantity = serializers.IntegerField(min_value=0)
    reason = serializers.ChoiceField(choices=REASON_CHOICES)
    remarks = serializers.CharField(required=False, allow_blank=True, default='')