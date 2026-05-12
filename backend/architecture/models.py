# architecture/models.py

from django.db import models
from django.conf import settings
from materials.models import Material


class Project(models.Model):
    STATUS_CHOICES = [
        ('Planning',     'Planning'),
        ('Active',       'Active'),
        ('On Hold',      'On Hold'),
        ('Completed',    'Completed'),
        ('Cancelled',    'Cancelled'),
    ]
    PROJECT_TYPE_CHOICES = [
        ('Residential',  'Residential'),
        ('Commercial',   'Commercial'),
        ('Government',   'Government'),
        ('Renovation',   'Renovation'),
        ('Other',        'Other'),
    ]

    project_name     = models.CharField(max_length=250)
    project_code     = models.CharField(max_length=30, unique=True, blank=True)
    project_type     = models.CharField(max_length=20, choices=PROJECT_TYPE_CHOICES, default='Residential')
    client_name      = models.CharField(max_length=200)
    location         = models.TextField(blank=True)
    latitude         = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude        = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Planning')
    start_date       = models.DateField(null=True, blank=True)
    target_end_date  = models.DateField(null=True, blank=True)
    actual_end_date  = models.DateField(null=True, blank=True)
    budget           = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    description      = models.TextField(blank=True)
    created_by       = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='created_projects'
    )
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.project_code} — {self.project_name}'

    def save(self, *args, **kwargs):
        # Auto-generate project code: PROJ-0001
        if not self.project_code:
            super().save(*args, **kwargs)
            self.project_code = f'PROJ-{self.pk:04d}'
            Project.objects.filter(pk=self.pk).update(project_code=self.project_code)
        else:
            super().save(*args, **kwargs)

    @property
    def boq_total(self):
        from django.db.models import Sum
        result = self.boq_items.aggregate(total=Sum('estimated_cost'))
        return float(result['total'] or 0)

    @property
    def pending_requests(self):
        return self.material_requests.filter(status='Pending').count()

    class Meta:
        ordering = ['-created_at']


class BOQItem(models.Model):
    """Bill of Quantities — one line per material needed for a project."""
    PHASE_CHOICES = [
        ('Site Preparation', 'Site Preparation'),
        ('Foundation',       'Foundation'),
        ('Structural',       'Structural'),
        ('Masonry',          'Masonry'),
        ('Roofing',          'Roofing'),
        ('Finishing',        'Finishing'),
        ('Electrical',       'Electrical'),
        ('Plumbing',         'Plumbing'),
        ('Other',            'Other'),
    ]

    project          = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='boq_items')
    material         = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='boq_usages')
    phase            = models.CharField(max_length=30, choices=PHASE_CHOICES, default='Other')
    quantity_needed  = models.DecimalField(max_digits=12, decimal_places=2)
    unit_cost        = models.DecimalField(max_digits=10, decimal_places=2)
    estimated_cost   = models.DecimalField(max_digits=14, decimal_places=2)
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        self.estimated_cost = self.quantity_needed * self.unit_cost
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.material.name} × {self.quantity_needed} [{self.project.project_code}]'

    class Meta:
        ordering = ['phase', 'material__name']
        unique_together = ['project', 'material', 'phase']


class MaterialRequest(models.Model):
    """Architect requests materials from the warehouse for a project."""
    STATUS_CHOICES = [
        ('Pending',   'Pending'),
        ('Approved',  'Approved'),
        ('Rejected',  'Rejected'),
        ('Issued',    'Issued'),   # Warehouse has released the items
        ('Cancelled', 'Cancelled'),
    ]
    URGENCY_CHOICES = [
        ('Low',      'Low'),
        ('Normal',   'Normal'),
        ('High',     'High'),
        ('Critical', 'Critical'),
    ]

    project          = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='material_requests')
    requested_by     = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, related_name='material_requests'
    )
    approved_by      = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='approved_requests'
    )
    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    urgency          = models.CharField(max_length=10, choices=URGENCY_CHOICES, default='Normal')
    purpose          = models.TextField(blank=True, help_text='What is this material needed for?')
    admin_notes      = models.TextField(blank=True, help_text='Admin/Warehouse notes on approval or rejection')
    requested_date   = models.DateTimeField(auto_now_add=True)
    approved_date    = models.DateTimeField(null=True, blank=True)
    issued_date      = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f'Request #{self.pk} — {self.project.project_code}'

    @property
    def total_items(self):
        return self.items.count()

    class Meta:
        ordering = ['-requested_date']


class MaterialRequestItem(models.Model):
    request         = models.ForeignKey(MaterialRequest, on_delete=models.CASCADE, related_name='items')
    material        = models.ForeignKey(Material, on_delete=models.PROTECT)
    quantity_needed = models.DecimalField(max_digits=10, decimal_places=2)
    notes           = models.TextField(blank=True)

    def __str__(self):
        return f'{self.material.name} × {self.quantity_needed}'