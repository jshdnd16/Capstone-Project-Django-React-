# delivery/serializers.py

from decimal import Decimal, InvalidOperation

from rest_framework import serializers
from .models import (
    Delivery, DeliveryStatusLog,
)


def validate_coordinate(value):
    if value is None:
        return value
    try:
        dec = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise serializers.ValidationError('Enter a valid coordinate.')

    return value


class DeliveryStatusLogSerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.fullname', read_only=True)

    class Meta:
        model  = DeliveryStatusLog
        fields = ['id', 'old_status', 'new_status',
                  'changed_by', 'changed_by_name', 'notes', 'changed_at']


class DeliveryListSerializer(serializers.ModelSerializer):
    delivery_number  = serializers.CharField(read_only=True)
    driver_name_full = serializers.CharField(source='driver.fullname', read_only=True)
    order_number     = serializers.SerializerMethodField()
    next_statuses    = serializers.ListField(source='get_next_statuses', read_only=True)
    is_delayed       = serializers.BooleanField(read_only=True)

    class Meta:
        model  = Delivery
        fields = [
            'id', 'delivery_number', 'delivery_type',
            'driver', 'driver_name', 'driver_name_full',
            'delivery_team', 'vehicle_plate',
            'schedule_date', 'end_location',
            'status', 'has_arrived', 'is_delayed',
            'order', 'order_number',
            'next_statuses',
            'created_at',
        ]

    def get_order_number(self, obj):
        if obj.order:
            return f'Order #{obj.order.pk}'
        if obj.material_request:
            return f'Request #{obj.material_request.pk}'
        return None


class DeliveryDetailSerializer(serializers.ModelSerializer):
    delivery_number   = serializers.CharField(read_only=True)
    driver_name_full  = serializers.CharField(source='driver.fullname', read_only=True)
    created_by_name   = serializers.CharField(source='created_by.fullname', read_only=True)
    next_statuses     = serializers.ListField(source='get_next_statuses', read_only=True)
    is_delayed        = serializers.BooleanField(read_only=True)
    status_logs       = DeliveryStatusLogSerializer(many=True, read_only=True)

    # Order info
    order_client      = serializers.SerializerMethodField()
    order_total       = serializers.SerializerMethodField()
    request_project   = serializers.SerializerMethodField()

    class Meta:
        model  = Delivery
        fields = [
            'id', 'delivery_number', 'delivery_type',
            'order', 'order_client', 'order_total',
            'material_request', 'request_project',
            'driver', 'driver_name', 'driver_name_full',
            'delivery_team', 'vehicle_plate',
            'schedule_date', 'start_location', 'end_location', 'route_notes',
            'destination_latitude', 'destination_longitude',
            'current_latitude', 'current_longitude', 'location_updated_at',
            'has_arrived',
            'weather_delay', 'driver_unavailable_delay',
            'closed_store_delay', 'delay_remarks',
            'status', 'delivered_at', 'received_by', 'dr_number', 'notes',
            'is_delayed', 'next_statuses', 'status_logs',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'created_at', 'updated_at', 'has_arrived',
            'location_updated_at', 'delivered_at',
        ]

    def get_order_client(self, obj):
        if obj.order:
            return obj.order.client.client_name
        return None

    def get_order_total(self, obj):
        if obj.order:
            return float(obj.order.total_amount)
        return None

    def get_request_project(self, obj):
        if obj.material_request:
            return obj.material_request.project.project_name
        return None


class DeliveryCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Delivery
        fields = [
            'delivery_type', 'order', 'material_request',
            'driver', 'driver_name', 'delivery_team', 'vehicle_plate',
            'schedule_date', 'start_location', 'end_location', 'route_notes',
            'destination_latitude', 'destination_longitude',
            'notes',
        ]

    def validate_destination_latitude(self, value):
        return validate_coordinate(value)

    def validate_destination_longitude(self, value):
        return validate_coordinate(value)

    def validate(self, data):
        dtype = data.get('delivery_type', 'Sales Order')
        if dtype == 'Sales Order' and not data.get('order'):
            raise serializers.ValidationError(
                {'order': 'An order is required for Sales Order delivery type.'}
            )
        if dtype == 'Architecture Request' and not data.get('material_request'):
            raise serializers.ValidationError(
                {'material_request': 'A material request is required for Architecture Request delivery.'}
            )
        return data