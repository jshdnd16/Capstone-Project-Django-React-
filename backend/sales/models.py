# sales/models.py

from django.core.validators import MinValueValidator
from django.db import models
from django.conf import settings
from materials.models import Material


class Client(models.Model):
    CLIENT_TYPE_CHOICES = [
        ('Hardware Store', 'Hardware Store'),
        ('Walk-in',        'Walk-in Customer'),
        ('Contractor',     'Contractor'),
    ]
    DELIVERY_ZONE_CHOICES = [
        ('North Quezon',   'North Quezon'),
        ('Central Quezon', 'Central Quezon'),
        ('South Quezon',   'South Quezon'),
        ('Lucena City',    'Lucena City'),
        ('Pick-up',        'Pick-up / No Delivery'),
    ]

    client_name    = models.CharField(max_length=200)
    contact_person = models.CharField(max_length=150, blank=True)
    phone          = models.CharField(max_length=20)
    address        = models.TextField(blank=True)
    # GPS coords for map-based delivery tracking (used in Phase 6)
    latitude       = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude      = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    client_type    = models.CharField(max_length=20, choices=CLIENT_TYPE_CHOICES, default='Hardware Store')
    delivery_zone  = models.CharField(max_length=30, choices=DELIVERY_ZONE_CHOICES, default='Pick-up')
    notes          = models.TextField(blank=True)
    is_active      = models.BooleanField(default=True)
    created_at     = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.client_name

    @property
    def total_orders(self):
        return self.orders.count()

    @property
    def total_revenue(self):
        from django.db.models import Sum
        result = self.orders.filter(status='Completed').aggregate(total=Sum('total_amount'))
        return float(result['total'] or 0)

    class Meta:
        ordering = ['client_name']


class Order(models.Model):
    STATUS_CHOICES = [
        ('Pending',          'Pending'),
        ('Confirmed',        'Confirmed'),
        ('Preparing',        'Preparing'),
        ('Out for Delivery', 'Out for Delivery'),
        ('Completed',        'Completed'),
        ('Cancelled',        'Cancelled'),
    ]
    STATUS_TRANSITIONS = {
        'Pending':          ['Confirmed', 'Cancelled'],
        'Confirmed':        ['Preparing', 'Cancelled'],
        'Preparing':        ['Out for Delivery', 'Cancelled'],
        'Out for Delivery': ['Completed'],
        'Completed':        [],
        'Cancelled':        [],
    }
    PAYMENT_STATUS_CHOICES = [
        ('Unpaid',  'Unpaid'),
        ('Partial', 'Partial'),
        ('Paid',    'Paid'),
    ]
    ORDER_TYPE_CHOICES = [
        ('Regular',  'Regular'),
        ('Preorder', 'Pre-order'),
        ('Bulk',     'Bulk Order'),
    ]

    client         = models.ForeignKey(Client, on_delete=models.PROTECT, related_name='orders')
    created_by     = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='created_orders'
    )
    order_date     = models.DateTimeField(auto_now_add=True)
    total_amount   = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status         = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    payment_status = models.CharField(max_length=10, choices=PAYMENT_STATUS_CHOICES, default='Unpaid')
    order_type     = models.CharField(max_length=10, choices=ORDER_TYPE_CHOICES, default='Regular')
    stock_deducted = models.BooleanField(default=False)
    notes          = models.TextField(blank=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order #{self.pk} — {self.client.client_name}"

    def recalculate_total(self):
        from django.db.models import Sum
        result = self.items.aggregate(total=Sum('subtotal'))
        self.total_amount = result['total'] or 0
        self.save(update_fields=['total_amount'])

    def get_next_statuses(self):
        return self.STATUS_TRANSITIONS.get(self.status, [])

    def can_edit_items(self):
        return self.status == 'Pending'

    class Meta:
        ordering = ['-order_date']


class OrderItem(models.Model):
    order         = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    material      = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='order_items')
    quantity      = models.IntegerField(validators=[MinValueValidator(1)])
    price_at_sale = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal      = models.DecimalField(max_digits=12, decimal_places=2)

    def save(self, *args, **kwargs):
        self.subtotal = self.quantity * self.price_at_sale
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.quantity}× {self.material.name}"

    class Meta:
        verbose_name = 'Order Item'