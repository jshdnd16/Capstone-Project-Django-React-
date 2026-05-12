# procurement/models.py

from django.db import models
from django.conf import settings
from materials.models import Material, Supplier


class ProcurementOrder(models.Model):
    """
    An order placed to a supplier (usually Magna Prime)
    to restock the warehouse.

    Status flow:
    Draft → Submitted → Confirmed → Shipped → Received → (auto stock-in)

    Stock is added when status moves to 'Received'.
    """
    STATUS_CHOICES = [
        ('Draft',      'Draft'),
        ('Submitted',  'Submitted'),
        ('Confirmed',  'Confirmed'),
        ('Shipped',    'Shipped'),
        ('Received',   'Received'),
        ('Cancelled',  'Cancelled'),
    ]

    STATUS_TRANSITIONS = {
        'Draft':     ['Submitted', 'Cancelled'],
        'Submitted': ['Confirmed', 'Cancelled'],
        'Confirmed': ['Shipped',   'Cancelled'],
        'Shipped':   ['Received',  'Cancelled'],
        'Received':  [],
        'Cancelled': [],
    }

    ORDER_METHOD_CHOICES = [
        ('Email',      'Email'),
        ('Phone',      'Phone Call'),
        ('Website',    'Website / Portal'),
        ('In-person',  'In-person'),
    ]

    supplier              = models.ForeignKey(
        Supplier, on_delete=models.PROTECT,
        related_name='procurement_orders'
    )
    ordered_by            = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='procurement_orders'
    )
    approved_by           = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='approved_procurements'
    )
    order_date            = models.DateTimeField(auto_now_add=True)
    expected_delivery_date = models.DateField(null=True, blank=True)
    actual_delivery_date  = models.DateField(null=True, blank=True)
    total_amount          = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    status                = models.CharField(max_length=15, choices=STATUS_CHOICES, default='Draft')
    order_method          = models.CharField(max_length=15, choices=ORDER_METHOD_CHOICES, default='Email')
    dr_number             = models.CharField(
        max_length=50, blank=True,
        help_text='Delivery Receipt / Invoice number from supplier'
    )
    stock_received        = models.BooleanField(
        default=False,
        help_text='True after stock has been added to inventory on Received'
    )
    notes                 = models.TextField(blank=True)
    created_at            = models.DateTimeField(auto_now_add=True)
    updated_at            = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'PO-{self.pk:04d} — {self.supplier.company_name}'

    def recalculate_total(self):
        from django.db.models import Sum
        result = self.items.aggregate(total=Sum('subtotal'))
        self.total_amount = result['total'] or 0
        self.save(update_fields=['total_amount'])

    def get_next_statuses(self):
        return self.STATUS_TRANSITIONS.get(self.status, [])

    @property
    def po_number(self):
        return f'PO-{self.pk:04d}'

    @property
    def is_editable(self):
        return self.status == 'Draft'

    class Meta:
        ordering = ['-order_date']


class ProcurementItem(models.Model):
    order         = models.ForeignKey(
        ProcurementOrder, on_delete=models.CASCADE,
        related_name='items'
    )
    material      = models.ForeignKey(
        Material, on_delete=models.PROTECT,
        related_name='procurement_items'
    )
    ordered_qty   = models.IntegerField(help_text='Quantity ordered from supplier')
    received_qty  = models.IntegerField(
        default=0,
        help_text='Quantity physically received (can differ from ordered)'
    )
    unit_cost     = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal      = models.DecimalField(max_digits=12, decimal_places=2)

    def save(self, *args, **kwargs):
        self.subtotal = self.ordered_qty * self.unit_cost
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.material.name} × {self.ordered_qty}'

    @property
    def is_short_delivered(self):
        return self.received_qty < self.ordered_qty

    @property
    def variance(self):
        return self.received_qty - self.ordered_qty

    class Meta:
        unique_together = ['order', 'material']