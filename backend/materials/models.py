# materials/models.py

from django.db import models


class Category(models.Model):
    """
    Groups materials by type.
    Examples: Construction Chemicals, Paints & Coatings, Steel & Metal
    """
    category_name = models.CharField(
        max_length=100,
        unique=True,
        help_text='e.g. Construction Chemicals, Paints & Coatings'
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.category_name

    @property
    def material_count(self):
        return self.materials.filter(is_active=True).count()

    class Meta:
        ordering = ['category_name']
        verbose_name_plural = 'Categories'


class Supplier(models.Model):
    """
    Companies that supply materials.

    Two types:
    - Manufacturer (Magna Prime): Makes Buildrite & Sinclair products
    - External: Other suppliers used by Architecture department
    """
    SUPPLIER_TYPE_CHOICES = [
        ('Manufacturer', 'Manufacturer'),
        ('External', 'External'),
    ]
    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
    ]

    company_name = models.CharField(max_length=200)
    contact_person = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    supplier_type = models.CharField(
        max_length=20,
        choices=SUPPLIER_TYPE_CHOICES,
        default='External'
    )
    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='Active'
    )
    is_primary = models.BooleanField(
        default=False,
        help_text='True for Magna Prime — the main manufacturer'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.company_name

    class Meta:
        ordering = ['-is_primary', 'company_name']


class Material(models.Model):
    """
    Individual products in the Mitra catalog.

    Two inventory types:
    - Sales Inventory (is_sales_inventory=True):
        Buildrite / Sinclair products stocked in warehouse
    - External (is_sales_inventory=False):
        Architecture-specific, sourced from outside

    Soft-deleted (is_active=False) instead of hard-deleted
    because past orders reference materials.
    """
    UNIT_CHOICES = [
        ('bag', 'Bag'),
        ('pcs', 'Pieces'),
        ('liters', 'Liters'),
        ('kg', 'Kilograms'),
        ('gallons', 'Gallons'),
        ('rolls', 'Rolls'),
        ('boxes', 'Boxes'),
        ('sets', 'Sets'),
        ('drums', 'Drums'),
        ('tubes', 'Tubes'),
        ('sheets', 'Sheets'),
        ('lengths', 'Lengths'),
    ]

    sku = models.CharField(
        max_length=50,
        unique=False,
        null=True,
        blank=True,
        help_text='Optional: product code or barcode'
    )
    name = models.CharField(
        max_length=200,
        help_text='e.g. Buildrite Waterproofing 20kg, Sinclair Permacoat 4L White'
    )
    description = models.TextField(blank=True)
    image = models.ImageField(
        upload_to='products/',
        null=True,
        blank=True
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name='materials'
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.PROTECT,
        related_name='materials'
    )

    unit = models.CharField(max_length=20, choices=UNIT_CHOICES)

    # Pricing — snapshot at time of order preserves history
    current_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text='Buying price from Magna Prime or supplier'
    )
    selling_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text='Price charged to hardware stores or clients'
    )

    is_sales_inventory = models.BooleanField(
        default=True,
        help_text='Check if stocked in the Sales warehouse'
    )
    reorder_level = models.IntegerField(
        default=10,
        help_text='Show low-stock alert when stock falls below this number'
    )
    is_active = models.BooleanField(
        default=True,
        help_text='Uncheck to hide without deleting historical records'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

    @property
    def margin_percentage(self):
        """Profit margin: ((price - cost) / cost) * 100"""
        if self.current_cost and self.current_cost > 0:
            return round(
                float(
                    (self.selling_price - self.current_cost) / self.current_cost * 100
                ), 1
            )
        return 0

    @property
    def profit_per_unit(self):
        return float(self.selling_price - self.current_cost)

    class Meta:
        ordering = ['name']

class UnitOfMeasure(models.Model):
    """
    Custom units of measure that can be added by Admin.
    The Material model's unit field draws from both built-in
    choices AND these custom entries.
    """
    name         = models.CharField(max_length=30, unique=True)
    abbreviation = models.CharField(max_length=10, blank=True)
    is_active    = models.BooleanField(default=True)
    created_at   = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['name']