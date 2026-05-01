# accounts/models.py

from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.Model):
    """
    Job title with attached permissions.
    Permissions stored as JSON so we never need to add new columns.
    
    Example:
    Role "Sales" → permissions: {
        "can_create_orders": True,
        "can_view_inventory": True,
        "can_approve_orders": False
    }
    """

    ROLE_CHOICES = [
        ('Admin', 'Admin'),
        ('Sales', 'Sales'),
        ('Architect', 'Architect'),
        ('Warehouse', 'Warehouse'),
        ('Driver', 'Driver'),
    ]

    role_name = models.CharField(
        max_length=50,
        unique=True,
        choices=ROLE_CHOICES
    )
    permissions = models.JSONField(
        default=dict,
        blank=True,
        help_text='e.g. {"can_approve_orders": true}'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.role_name

    class Meta:
        ordering = ['role_name']
        verbose_name = 'Role'
        verbose_name_plural = 'Roles'


class User(AbstractUser):
    """
    Custom user model extending Django's AbstractUser.

    Why AbstractUser?
    Django already handles:
    - password hashing (bcrypt)
    - login sessions
    - the admin panel
    - groups and basic permissions

    We add on top:
    - fullname (display name)
    - role (our custom role system)
    - department
    - status (Active/Inactive = soft account disable)
    - created_by (who made this account)
    - profile_photo

    IMPORTANT: AUTH_USER_MODEL in settings.py points here.
    No self-registration — Admin creates all accounts.
    """

    DEPARTMENT_CHOICES = [
        ('Sales', 'Sales'),
        ('Architecture', 'Architecture'),
        ('Warehouse', 'Warehouse'),
        ('Logistics', 'Logistics'),
        ('Management', 'Management'),
    ]

    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
    ]

    fullname = models.CharField(max_length=150)

    role = models.ForeignKey(
        'Role',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='users',
        help_text='Role assigned by Admin'
    )

    department = models.CharField(
        max_length=50,
        choices=DEPARTMENT_CHOICES,
        default='Sales'
    )

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='Active'
    )

    # Track who created this account for accountability
    created_by = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_users',
        help_text='Admin who created this account'
    )

    profile_photo = models.ImageField(
        upload_to='profiles/',
        null=True,
        blank=True
    )

    def __str__(self):
        return f"{self.fullname} ({self.username})"

    def get_role_name(self):
        """Safely return role name — 'No Role' if unassigned."""
        return self.role.role_name if self.role else 'No Role'

    def has_system_permission(self, permission_key):
        """
        Check if this user's role has a specific permission.

        Usage:
            user.has_system_permission('can_approve_orders')
        Returns:
            True or False

        Superusers always return True (bypass all checks).
        """
        if self.is_superuser:
            return True
        if not self.role:
            return False
        return self.role.permissions.get(permission_key, False)

    class Meta:
        verbose_name = 'User'
        verbose_name_plural = 'Users'


class TransactionLog(models.Model):
    """
    Security audit trail — records every important action.

    Answers: who did what, when, and from which IP address?

    Examples of what gets logged:
    - "juan logged in from 192.168.1.1"
    - "maria created Order #42 for Buildrite Hardware"
    - "admin deactivated account pedro"

    These records are NEVER deleted.
    """

    ACTION_CHOICES = [
        ('LOGIN', 'User Login'),
        ('LOGOUT', 'User Logout'),
        ('CREATE_USER', 'Created User Account'),
        ('CREATE_ORDER', 'Created Sales Order'),
        ('UPDATE_ORDER', 'Updated Sales Order'),
        ('CREATE_MATERIAL_REQUEST', 'Created Material Request'),
        ('UPDATE_INVENTORY', 'Updated Inventory'),
        ('CREATE_PROCUREMENT', 'Created Procurement Order'),
        ('UPDATE_DELIVERY', 'Updated Delivery Status'),
        ('CREATE_PROJECT', 'Created Project'),
        ('APPROVE', 'Approved Record'),
        ('DELETE', 'Deleted Record'),
        ('OTHER', 'Other Action'),
    ]

    user = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='transaction_logs'
    )
    action_type = models.CharField(max_length=50, choices=ACTION_CHOICES)
    table_affected = models.CharField(
        max_length=100,
        blank=True,
        help_text='e.g. orders, inventory, accounts_user'
    )
    record_id = models.IntegerField(
        null=True,
        blank=True,
        help_text='Primary key of the affected row'
    )
    description = models.TextField(
        blank=True,
        help_text='Human-readable description of what happened'
    )
    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True,
        help_text='IP address of the user at time of action'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"[{self.created_at:%Y-%m-%d %H:%M}] {self.action_type} by {self.user}"

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Transaction Log'
        verbose_name_plural = 'Transaction Logs'


class Notification(models.Model):
    """
    In-app notifications shown to users.

    Examples:
    - "Your material request MR#12 was approved."
    - "Delivery #5 has arrived at Buildrite Hardware."
    - "Stock for Buildrite Waterproofing is running low."
    """

    TYPE_CHOICES = [
        ('info', 'Info'),
        ('success', 'Success'),
        ('warning', 'Warning'),
        ('error', 'Error'),
    ]

    recipient = models.ForeignKey(
        'User',
        on_delete=models.CASCADE,
        related_name='notifications'
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=10,
        choices=TYPE_CHOICES,
        default='info'
    )
    is_read = models.BooleanField(default=False)
    link_url = models.CharField(
        max_length=300,
        blank=True,
        help_text='Frontend URL to navigate to when clicked'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"[{self.notification_type}] {self.title} → {self.recipient.username}"

    class Meta:
        ordering = ['-created_at']