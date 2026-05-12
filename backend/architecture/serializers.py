# architecture/serializers.py

from rest_framework import serializers
from .models import Project, BOQItem, MaterialRequest, MaterialRequestItem
from materials.models import Material


class BOQItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    material_sku  = serializers.CharField(source='material.sku',  read_only=True)
    current_stock = serializers.FloatField(
        source='material.inventory.current_stock', read_only=True, default=0
    )

    class Meta:
        model  = BOQItem
        fields = [
            'id', 'project', 'material', 'material_name',
            'material_unit', 'material_sku', 'current_stock',
            'phase', 'quantity_needed', 'unit_cost',
            'estimated_cost', 'notes', 'created_at',
        ]
        read_only_fields = ['estimated_cost', 'created_at']


class BOQItemWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = BOQItem
        fields = ['material', 'phase', 'quantity_needed', 'unit_cost', 'notes']

    def validate_quantity_needed(self, value):
        if value <= 0:
            raise serializers.ValidationError('Quantity must be greater than 0.')
        return value

    def validate_unit_cost(self, value):
        if value < 0:
            raise serializers.ValidationError('Unit cost cannot be negative.')
        return value


class ProjectListSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.fullname', read_only=True)
    boq_total       = serializers.FloatField(read_only=True)
    pending_requests = serializers.IntegerField(read_only=True)
    boq_count       = serializers.IntegerField(source='boq_items.count', read_only=True)

    class Meta:
        model  = Project
        fields = [
            'id', 'project_code', 'project_name', 'project_type',
            'client_name', 'status', 'start_date', 'target_end_date',
            'budget', 'boq_total', 'pending_requests', 'boq_count',
            'created_by_name', 'created_at',
        ]


class ProjectSerializer(serializers.ModelSerializer):
    created_by_name  = serializers.CharField(source='created_by.fullname', read_only=True)
    boq_total        = serializers.FloatField(read_only=True)
    pending_requests = serializers.IntegerField(read_only=True)
    boq_items        = BOQItemSerializer(many=True, read_only=True)

    class Meta:
        model  = Project
        fields = [
            'id', 'project_code', 'project_name', 'project_type',
            'client_name', 'location', 'latitude', 'longitude',
            'status', 'start_date', 'target_end_date', 'actual_end_date',
            'budget', 'description',
            'boq_total', 'pending_requests',
            'boq_items',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['project_code', 'created_at', 'updated_at']


class ProjectCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = [
            'project_name', 'project_type', 'client_name',
            'location', 'latitude', 'longitude',
            'status', 'start_date', 'target_end_date',
            'actual_end_date', 'budget', 'description',
        ]


class MaterialRequestItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    current_stock = serializers.FloatField(
        source='material.inventory.current_stock', read_only=True, default=0
    )

    class Meta:
        model  = MaterialRequestItem
        fields = [
            'id', 'material', 'material_name',
            'material_unit', 'current_stock',
            'quantity_needed', 'notes',
        ]


class MaterialRequestItemWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model  = MaterialRequestItem
        fields = ['material', 'quantity_needed', 'notes']

    def validate_quantity_needed(self, value):
        if value <= 0:
            raise serializers.ValidationError('Quantity must be greater than 0.')
        return value


class MaterialRequestSerializer(serializers.ModelSerializer):
    project_name      = serializers.CharField(source='project.project_name', read_only=True)
    project_code      = serializers.CharField(source='project.project_code', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.fullname', read_only=True)
    approved_by_name  = serializers.CharField(source='approved_by.fullname', read_only=True)
    items             = MaterialRequestItemSerializer(many=True, read_only=True)

    class Meta:
        model  = MaterialRequest
        fields = [
            'id', 'project', 'project_name', 'project_code',
            'requested_by', 'requested_by_name',
            'approved_by', 'approved_by_name',
            'status', 'urgency', 'purpose', 'admin_notes',
            'requested_date', 'approved_date', 'issued_date',
            'items', 'total_items',
        ]
        read_only_fields = [
            'requested_date', 'approved_date', 'issued_date',
            'approved_by',
        ]


class MaterialRequestCreateSerializer(serializers.ModelSerializer):
    items = MaterialRequestItemWriteSerializer(many=True)

    class Meta:
        model  = MaterialRequest
        fields = ['project', 'urgency', 'purpose', 'items']

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError('At least one material is required.')
        ids = [item['material'].id for item in value]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('Duplicate materials are not allowed.')
        return value

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        request    = MaterialRequest.objects.create(**validated_data)
        for item in items_data:
            MaterialRequestItem.objects.create(request=request, **item)
        return request