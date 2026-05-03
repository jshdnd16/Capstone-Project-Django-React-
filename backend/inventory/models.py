# inventory/models.py

from django.db import models
from django.conf import settings
from materials.models import Material


class Inventory(models.Model):
    """
    ONE row per material — the current stock balance.

    Updated every time stock moves (IN, OUT, or ADJUSTMENT).
    Full movement history lives in InventoryTransaction.
    """
    material = models.OneToOneField(
        Material,
        on_delete=models.CASCADE,
        related_name='inventory'
    )
    quantity = models.IntegerField(
        default=0,
        help_text='Current quantity on hand'
    )
    warehouse_location = models.CharField(
        max_length=100,
        default='Main Warehouse',
        blank=True
    )
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.material.name} — {self.quantity} {self.material.unit}"

    @property
    def is_low_stock(self):
        return 0 < self.quantity <= self.material.reorder_level

    @property
    def is_out_of_stock(self):
        return self.quantity <= 0

    @property
    def stock_value(self):
        return float(self.quantity * self.material.current_cost)

    @property
    def status(self):
        if self.is_out_of_stock:
            return 'out_of_stock'
        if self.is_low_stock:
            return 'low_stock'
        return 'in_stock'

    class Meta:
        ordering = ['material__name']
        verbose_name_plural = 'Inventory'


class InventoryTransaction(models.Model):
    """
    Permanent, append-only record of every stock movement.
    Deleted when the parent material is deleted (CASCADE).
    """
    TRANSACTION_TYPE_CHOICES = [
        ('IN', 'Stock In'),
        ('OUT', 'Stock Out'),
        ('ADJUSTMENT', 'Adjustment'),
    ]

    REFERENCE_TYPE_CHOICES = [
        ('SALES_ORDER',   'Sales Order'),
        ('ARCH_REQUEST',  'Architecture Request'),
        ('PROCUREMENT',   'Procurement Order'),
        ('ADJUSTMENT',    'Manual Adjustment'),
        ('INITIAL',       'Initial Stock'),
        ('RETURN',        'Return / Reversal'),
        ('MANUAL',        'Manual Entry'),
        ('ORDER_CANCEL', 'Order Cancellation Restore'),
        ('MATERIAL_REQUEST', 'Architecture Material Request'),
    ]

    material = models.ForeignKey(
        Material,
        on_delete=models.CASCADE,   # changed from PROTECT → CASCADE
        related_name='transactions'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='inventory_transactions'
    )
    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPE_CHOICES
    )
    quantity = models.IntegerField(
        help_text='Always positive — direction determined by transaction_type'
    )
    quantity_before = models.IntegerField()
    quantity_after = models.IntegerField()
    reference_type = models.CharField(
        max_length=30,
        choices=REFERENCE_TYPE_CHOICES,
        default='MANUAL'
    )
    reference_id = models.IntegerField(null=True, blank=True)
    remarks = models.TextField(blank=True)
    transaction_date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        direction = '+' if self.transaction_type == 'IN' else '-'
        return (
            f"[{self.transaction_date:%Y-%m-%d}] "
            f"{self.transaction_type} {direction}{self.quantity} "
            f"{self.material.unit} of {self.material.name}"
        )

    class Meta:
        ordering = ['-transaction_date']
        verbose_name = 'Inventory Transaction'
        verbose_name_plural = 'Inventory Transactions'