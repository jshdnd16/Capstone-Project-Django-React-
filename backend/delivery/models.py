# delivery/models.py

from django.db import models
from django.conf import settings
import math


class Delivery(models.Model):
    """
    One physical delivery trip.

    Can be linked to:
    - A Sales Order (hardware store delivery)
    - An Architecture Material Request (project site delivery)

    Location tracking:
    - Driver's browser sends GPS coords every 30 seconds
    - Server checks if truck is within 500m of destination
    - If yes → has_arrived = True, status auto-updates to 'Arrived'
    """

    STATUS_CHOICES = [
        ('Scheduled',        'Scheduled'),
        ('Out for Delivery',  'Out for Delivery'),
        ('Arrived',          'Arrived'),
        ('Received',         'Received'),
        ('Cancelled',        'Cancelled'),
    ]

    STATUS_TRANSITIONS = {
        'Scheduled':       ['Out for Delivery', 'Cancelled'],
        'Out for Delivery': ['Arrived',  'Cancelled'],
        'Arrived':         ['Received', 'Cancelled'],
        'Received':        [],
        'Cancelled':       [],
    }

    DELIVERY_TEAM_CHOICES = [
        ('Mitra',       'Mitra Team'),
        ('Manufacturer', 'Manufacturer Delivery'),
        ('Third-party',  'Third-party Courier'),
    ]

    DELIVERY_TYPE_CHOICES = [
        ('Sales Order',          'Sales Order'),
        ('Architecture Request', 'Architecture Request'),
        ('General',              'General Delivery'),
    ]

    # ── Source document ───────────────────────────────────
    delivery_type = models.CharField(
        max_length=25, choices=DELIVERY_TYPE_CHOICES, default='Sales Order'
    )
    order = models.ForeignKey(
        'sales.Order',
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deliveries',
        help_text='Linked sales order (if type is Sales Order)'
    )
    material_request = models.ForeignKey(
        'architecture.MaterialRequest',
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deliveries',
        help_text='Linked material request (if type is Architecture Request)'
    )

    # ── Driver & Vehicle ──────────────────────────────────
    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deliveries_as_driver'
    )
    driver_name    = models.CharField(max_length=150)
    delivery_team  = models.CharField(
        max_length=20, choices=DELIVERY_TEAM_CHOICES, default='Mitra'
    )
    vehicle_plate  = models.CharField(max_length=20, blank=True)

    # ── Schedule ──────────────────────────────────────────
    schedule_date  = models.DateField()
    start_location = models.CharField(max_length=300, default='Mitra Warehouse, Quezon Province')
    end_location   = models.CharField(max_length=300)
    route_notes    = models.TextField(blank=True)

    # ── Destination GPS ───────────────────────────────────
    destination_latitude  = models.FloatField(null=True, blank=True)
    destination_longitude = models.FloatField(null=True, blank=True)

    # ── Live Driver Location ──────────────────────────────
    current_latitude  = models.FloatField(null=True, blank=True)
    current_longitude = models.FloatField(null=True, blank=True)
    location_updated_at = models.DateTimeField(null=True, blank=True)
    has_arrived = models.BooleanField(
        default=False,
        help_text='True when truck is within 500m of destination'
    )

    # ── Delay Flags ───────────────────────────────────────
    weather_delay           = models.BooleanField(default=False)
    driver_unavailable_delay = models.BooleanField(default=False)
    closed_store_delay      = models.BooleanField(default=False)
    delay_remarks           = models.TextField(blank=True)

    # ── Completion ────────────────────────────────────────
    status       = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default='Scheduled'
    )
    delivered_at = models.DateTimeField(null=True, blank=True)
    received_by  = models.CharField(max_length=150, blank=True)
    dr_number    = models.CharField(max_length=50, blank=True)
    notes        = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deliveries_created'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'DEL-{self.pk:04d} → {self.end_location}'

    @property
    def delivery_number(self):
        return f'DEL-{self.pk:04d}'

    def get_next_statuses(self):
        return self.STATUS_TRANSITIONS.get(self.status, [])

    @property
    def is_delayed(self):
        return (
            self.weather_delay or
            self.driver_unavailable_delay or
            self.closed_store_delay
        )

    def calculate_distance(self, lat2, lon2):
        """
        Haversine formula — straight-line distance in meters.
        Used to auto-detect arrival (truck within 500m of destination).
        """
        if not self.destination_latitude or not self.destination_longitude:
            return None

        R    = 6_371_000  # Earth radius in meters
        lat1 = float(self.destination_latitude)
        lon1 = float(self.destination_longitude)
        lat2 = float(lat2)
        lon2 = float(lon2)

        phi1  = math.radians(lat1)
        phi2  = math.radians(lat2)
        dphi  = math.radians(lat2 - lat1)
        dlam  = math.radians(lon2 - lon1)

        a = (math.sin(dphi / 2) ** 2 +
             math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2)
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

        return round(R * c)

    class Meta:
        ordering = ['-schedule_date', '-created_at']


class DeliveryStatusLog(models.Model):
    """Append-only log of every status change. Never deleted."""
    delivery   = models.ForeignKey(
        Delivery, on_delete=models.CASCADE, related_name='status_logs'
    )
    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL, null=True
    )
    notes      = models.TextField(blank=True)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['changed_at']