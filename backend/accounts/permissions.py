# accounts/permissions.py
# Custom permission classes for DRF.
# These run before every API view to decide if the request is allowed.
#
# Usage in a view:
#   class MyView(generics.ListAPIView):
#       permission_classes = [IsAdmin]

from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Only Admin role (or superuser) can access."""
    message = 'Access denied. Admin role required.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return (
            request.user.is_superuser or
            request.user.get_role_name() == 'Admin'
        )


class IsAdminOrSales(BasePermission):
    """Admin or Sales role can access."""
    message = 'Access denied. Admin or Sales role required.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = request.user.get_role_name()
        return request.user.is_superuser or role in ['Admin', 'Sales']


class IsAdminOrWarehouse(BasePermission):
    """Admin or Warehouse role can access."""
    message = 'Access denied. Admin or Warehouse role required.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = request.user.get_role_name()
        return request.user.is_superuser or role in ['Admin', 'Warehouse']


class IsAdminOrArchitect(BasePermission):
    """Admin or Architect role can access."""
    message = 'Access denied. Admin or Architect role required.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = request.user.get_role_name()
        return request.user.is_superuser or role in ['Admin', 'Architect']


class IsAdminOrDriver(BasePermission):
    """Admin or Driver role can access."""
    message = 'Access denied. Admin or Driver role required.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = request.user.get_role_name()
        return request.user.is_superuser or role in ['Admin', 'Driver']


class IsAdminSalesOrWarehouse(BasePermission):
    """Admin, Sales, or Warehouse can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = request.user.get_role_name()
        return request.user.is_superuser or role in ['Admin', 'Sales', 'Warehouse']


class AnyRole(BasePermission):
    """Any authenticated user regardless of role can access."""

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated