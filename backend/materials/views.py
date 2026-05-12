# materials/views.py

import os
from rest_framework import generics, status, filters
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Q, ProtectedError

from accounts.permissions import IsAdminOrWarehouse, IsAdminSalesOrWarehouse, AnyRole
from accounts.views import log_action
from .models import Category, Supplier, Material, UnitOfMeasure
from .serializers import (
    CategorySerializer, SupplierSerializer,
    MaterialSerializer, MaterialListSerializer, MaterialCreateUpdateSerializer,
    UnitSerializer
)


def _delete_image_file(image_field):
    """Delete the physical image file from disk if it exists."""
    if image_field and image_field.name:
        try:
            if os.path.isfile(image_field.path):
                os.remove(image_field.path)
        except Exception:
            pass  # Don't crash if file is missing


# ─────────────────────────────────────────────────────────
# CATEGORY VIEWS
# ─────────────────────────────────────────────────────────

class CategoryListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/categories/   → List all categories (any role)
    POST /api/categories/   → Create category (Admin/Warehouse only)
    """
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrWarehouse()]

    def perform_create(self, serializer):
        category = serializer.save()
        log_action(
            user=self.request.user,
            action_type='OTHER',
            table='materials_category',
            record_id=category.pk,
            description=f'Created category: {category.category_name}',
            request=self.request
        )


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/categories/{id}/
    PATCH  /api/categories/{id}/
    DELETE /api/categories/{id}/
    """
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrWarehouse()]

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        if category.materials.filter(is_active=True).exists():
            return Response(
                {
                    'error': f'Cannot delete "{category.category_name}" — '
                             f'{category.material_count} material(s) are assigned to it. '
                             'Reassign or deactivate those materials first.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        category.delete()
        log_action(
            user=request.user,
            action_type='DELETE',
            table='materials_category',
            description=f'Deleted category: {category.category_name}',
            request=request
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─────────────────────────────────────────────────────────
# SUPPLIER VIEWS
# ─────────────────────────────────────────────────────────

class SupplierListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/suppliers/
    POST /api/suppliers/
    Supports filter: ?status=Active&type=Manufacturer
    """
    serializer_class = SupplierSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrWarehouse()]

    def get_queryset(self):
        qs = Supplier.objects.all()
        status_filter = self.request.GET.get('status')
        type_filter = self.request.GET.get('type')
        if status_filter and status_filter.lower() != 'all':
            qs = qs.filter(status=status_filter)
        if type_filter:
            qs = qs.filter(supplier_type=type_filter)
        return qs

    def perform_create(self, serializer):
        supplier = serializer.save()
        log_action(
            user=self.request.user,
            action_type='OTHER',
            table='materials_supplier',
            record_id=supplier.pk,
            description=f'Created supplier: {supplier.company_name}',
            request=self.request
        )


class SupplierDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminOrWarehouse()]

    def destroy(self, request, *args, **kwargs):
        supplier = self.get_object()
        if supplier.materials.exists():
            return Response(
                {'error': f'Cannot delete "{supplier.company_name}" — materials are linked to it.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        name = supplier.company_name
        supplier.delete()
        log_action(
            user=request.user,
            action_type='DELETE',
            table='materials_supplier',
            description=f'Deleted supplier: {name}',
            request=request
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
def supplier_toggle_status(request, pk):
    """POST /api/suppliers/{id}/toggle/ — Toggle Active/Inactive."""
    from accounts.permissions import IsAdminOrWarehouse
    if not IsAdminOrWarehouse().has_permission(request, None):
        return Response({'error': 'Permission denied.'}, status=403)
    try:
        supplier = Supplier.objects.get(pk=pk)
    except Supplier.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    supplier.status = 'Inactive' if supplier.status == 'Active' else 'Active'
    supplier.save()
    log_action(
        user=request.user,
        action_type='OTHER',
        table='materials_supplier',
        record_id=supplier.pk,
        description=f'Toggled supplier status: {supplier.company_name} → {supplier.status}',
        request=request
    )
    return Response({'status': supplier.status})


# ─────────────────────────────────────────────────────────
# MATERIAL VIEWS
# ─────────────────────────────────────────────────────────

class MaterialListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/materials/
    POST /api/materials/

    Query params:
    ?search=buildrite
    ?category=1
    ?type=sales  (sales inventory only)
    ?type=external
    ?active=true (active only) / false (inactive only) / all (both)
    """

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminSalesOrWarehouse()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return MaterialCreateUpdateSerializer
        return MaterialListSerializer

    def get_queryset(self):
        qs = Material.objects.select_related('category', 'supplier')

        # Handle active filter: true (active only), false (inactive only), all (both)
        active = self.request.GET.get('active', 'true').lower()
        if active == 'false':
            qs = qs.filter(is_active=False)
        elif active != 'all':
            qs = qs.filter(is_active=True)

        search = self.request.GET.get('search', '').strip()
        category = self.request.GET.get('category')
        type_filter = self.request.GET.get('type')
        supplier = self.request.GET.get('supplier')

        if search:
            qs = qs.filter(
                Q(name__icontains=search) |
                Q(sku__icontains=search) |
                Q(description__icontains=search)
            )
        if category:
            qs = qs.filter(category_id=category)
        if supplier:
            qs = qs.filter(supplier_id=supplier)
        if type_filter == 'sales':
            qs = qs.filter(is_sales_inventory=True)
        elif type_filter == 'external':
            qs = qs.filter(is_sales_inventory=False)

        return qs

    def perform_create(self, serializer):
        from inventory.models import Inventory
        from inventory.utils import apply_stock_in

        # Pop initial_stock before saving (it's not a model field)
        initial_stock = serializer.validated_data.pop('initial_stock', 0) or 0

        material = serializer.save()

        # ALWAYS create an Inventory row so the material shows in stock levels
        # even if initial_stock is 0 (it will appear in "out of stock" filter)
        if initial_stock > 0:
            # apply_stock_in creates the Inventory row + records the transaction
            apply_stock_in(
                material=material,
                quantity=initial_stock,
                user=self.request.user,
                reference_type='INITIAL',
                remarks='Initial stock entered when adding material to catalog.'
            )
        else:
            # Create an Inventory row with quantity=0 so it shows in stock views
            Inventory.objects.get_or_create(
                material=material,
                defaults={'quantity': 0}
            )

        log_action(
            user=self.request.user,
            action_type='OTHER',
            table='materials_material',
            record_id=material.pk,
            description=(
                f'Added material: {material.name} (SKU: {material.sku or "N/A"})'
                + (f' with initial stock: {initial_stock} {material.unit}' if initial_stock else ' with 0 initial stock.')
            ),
            request=self.request
        )


class MaterialDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/materials/{id}/   → Any authenticated user
    PATCH  /api/materials/{id}/   → Admin/Warehouse/Sales only
    DELETE /api/materials/{id}/   → Hard delete + removes image file from disk
    """
    queryset = Material.objects.select_related('category', 'supplier')

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AnyRole()]
        return [IsAdminSalesOrWarehouse()]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return MaterialCreateUpdateSerializer
        return MaterialSerializer

    def destroy(self, request, *args, **kwargs):
        """
        Hard delete — removes the material from the database entirely.
        Also deletes the product image file from disk if one exists.
        Inventory rows and InventoryTransactions are removed via CASCADE
        (requires on_delete=CASCADE on InventoryTransaction.material).
        """
        material = self.get_object()
        name = material.name

        # Delete the image file from disk before removing the DB record
        _delete_image_file(material.image)

        try:
            material.delete()
        except ProtectedError:
            return Response(
                {
                    'error': (
                        f'Cannot delete "{name}" because it is linked to existing sales, BOQ, or request records. '
                        'Remove those dependencies first, or deactivate the material instead.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        log_action(
            user=request.user,
            action_type='DELETE',
            table='materials_material',
            description=f'Permanently deleted material: {name}',
            request=request
        )
        return Response(
            {'message': f'"{name}" has been permanently deleted.'},
            status=status.HTTP_200_OK
        )

    def perform_update(self, serializer):
        # Pop initial_stock before saving (it's not a model field on PATCH)
        serializer.validated_data.pop('initial_stock', 0)

        material = serializer.save()
        log_action(
            user=self.request.user,
            action_type='OTHER',
            table='materials_material',
            record_id=material.pk,
            description=f'Updated material: {material.name}',
            request=self.request
        )

class UnitListCreateView(generics.ListCreateAPIView):
    serializer_class   = UnitSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs = UnitOfMeasure.objects.all()
        if self.request.method == 'GET':
            active = self.request.GET.get('active', 'true')
            if active != 'all':
                qs = qs.filter(is_active=(active == 'true'))
        return qs

    def perform_create(self, serializer):
        from accounts.permissions import IsAdmin
        if not IsAdmin().has_permission(self.request, self):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Admin required.')
        serializer.save()

class UnitDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = UnitOfMeasure.objects.all()
    serializer_class   = UnitSerializer
    permission_classes = [AnyRole]


# # materials/views.py

# from rest_framework import generics, status, filters
# from rest_framework.decorators import api_view
# from rest_framework.response import Response
# from django.db.models import Q

# from accounts.permissions import IsAdminOrWarehouse, AnyRole
# from accounts.views import log_action
# from .models import Category, Supplier, Material
# from .serializers import (
#     CategorySerializer, SupplierSerializer,
#     MaterialSerializer, MaterialListSerializer, MaterialCreateUpdateSerializer
# )

# # ─────────────────────────────────────────────────────────
# # CATEGORY VIEWS
# # ─────────────────────────────────────────────────────────

# class CategoryListCreateView(generics.ListCreateAPIView):
#     """
#     GET  /api/categories/   → List all categories (any role)
#     POST /api/categories/   → Create category (Admin/Warehouse only)
#     """
#     queryset = Category.objects.all()
#     serializer_class = CategorySerializer

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def perform_create(self, serializer):
#         # Pop initial_stock before saving (it's not a model field)
#         initial_stock = serializer.validated_data.pop('initial_stock', 0)

#         material = serializer.save()

#         # If initial stock was provided, create the inventory entry
#         if initial_stock and initial_stock > 0:
#             from inventory.utils import apply_stock_in
#             apply_stock_in(
#                 material=material,
#                 quantity=initial_stock,
#                 user=self.request.user,
#                 reference_type='INITIAL',
#                 remarks=f'Initial stock entered when adding material to catalog.'
#             )

#         log_action(
#             user=self.request.user,
#             action_type='OTHER',
#             table='materials_material',
#             record_id=material.pk,
#             description=(
#                 f'Added material: {material.name} (SKU: {material.sku or "N/A"})'
#                 + (f' with initial stock: {initial_stock} {material.unit}' if initial_stock else '')
#             ),
#             request=self.request
#         )


# class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
#     """
#     GET    /api/categories/{id}/
#     PATCH  /api/categories/{id}/
#     DELETE /api/categories/{id}/
#     """
#     queryset = Category.objects.all()
#     serializer_class = CategorySerializer

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def destroy(self, request, *args, **kwargs):
#         category = self.get_object()
#         if category.materials.filter(is_active=True).exists():
#             return Response(
#                 {
#                     'error': f'Cannot delete "{category.category_name}" — '
#                              f'{category.material_count} material(s) are assigned to it. '
#                              'Reassign or deactivate those materials first.'
#                 },
#                 status=status.HTTP_400_BAD_REQUEST
#             )
#         category.delete()
#         log_action(
#             user=request.user,
#             action_type='DELETE',
#             table='materials_category',
#             description=f'Deleted category: {category.category_name}',
#             request=request
#         )
#         return Response(status=status.HTTP_204_NO_CONTENT)


# # ─────────────────────────────────────────────────────────
# # SUPPLIER VIEWS
# # ─────────────────────────────────────────────────────────

# class SupplierListCreateView(generics.ListCreateAPIView):
#     """
#     GET  /api/suppliers/
#     POST /api/suppliers/
#     Supports filter: ?status=Active&type=Manufacturer
#     """
#     serializer_class = SupplierSerializer

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def get_queryset(self):
#         qs = Supplier.objects.all()
#         status_filter = self.request.GET.get('status')
#         type_filter = self.request.GET.get('type')
#         if status_filter:
#             qs = qs.filter(status=status_filter)
#         if type_filter:
#             qs = qs.filter(supplier_type=type_filter)
#         return qs

#     def perform_create(self, serializer):
#         supplier = serializer.save()
#         log_action(
#             user=self.request.user,
#             action_type='OTHER',
#             table='materials_supplier',
#             record_id=supplier.pk,
#             description=f'Created supplier: {supplier.company_name}',
#             request=self.request
#         )


# class SupplierDetailView(generics.RetrieveUpdateDestroyAPIView):
#     queryset = Supplier.objects.all()
#     serializer_class = SupplierSerializer

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def destroy(self, request, *args, **kwargs):
#         supplier = self.get_object()
#         if supplier.materials.exists():
#             return Response(
#                 {'error': f'Cannot delete "{supplier.company_name}" — materials are linked to it.'},
#                 status=status.HTTP_400_BAD_REQUEST
#             )
#         name = supplier.company_name
#         supplier.delete()
#         log_action(
#             user=request.user,
#             action_type='DELETE',
#             table='materials_supplier',
#             description=f'Deleted supplier: {name}',
#             request=request
#         )
#         return Response(status=status.HTTP_204_NO_CONTENT)


# @api_view(['POST'])
# def supplier_toggle_status(request, pk):
#     """POST /api/suppliers/{id}/toggle/ — Toggle Active/Inactive."""
#     from accounts.permissions import IsAdminOrWarehouse
#     if not IsAdminOrWarehouse().has_permission(request, None):
#         return Response({'error': 'Permission denied.'}, status=403)
#     try:
#         supplier = Supplier.objects.get(pk=pk)
#     except Supplier.DoesNotExist:
#         return Response({'error': 'Not found.'}, status=404)

#     supplier.status = 'Inactive' if supplier.status == 'Active' else 'Active'
#     supplier.save()
#     log_action(
#         user=request.user,
#         action_type='OTHER',
#         table='materials_supplier',
#         record_id=supplier.pk,
#         description=f'Toggled supplier status: {supplier.company_name} → {supplier.status}',
#         request=request
#     )
#     return Response({'status': supplier.status})


# # ─────────────────────────────────────────────────────────
# # MATERIAL VIEWS
# # ─────────────────────────────────────────────────────────

# class MaterialListCreateView(generics.ListCreateAPIView):
#     """
#     GET  /api/materials/
#     POST /api/materials/

#     Query params:
#     ?search=buildrite
#     ?category=1
#     ?type=sales  (sales inventory only)
#     ?type=external
#     ?active=true (default) / false (show deactivated too — Admin only)
#     """

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def get_serializer_class(self):
#         if self.request.method == 'POST':
#             return MaterialCreateUpdateSerializer
#         return MaterialListSerializer

#     def get_queryset(self):
#         qs = Material.objects.select_related('category', 'supplier')

#         # By default only show active materials
#         show_inactive = self.request.GET.get('active', 'true').lower() == 'false'
#         if not show_inactive:
#             qs = qs.filter(is_active=True)

#         search = self.request.GET.get('search', '').strip()
#         category = self.request.GET.get('category')
#         type_filter = self.request.GET.get('type')
#         supplier = self.request.GET.get('supplier')

#         if search:
#             qs = qs.filter(
#                 Q(name__icontains=search) |
#                 Q(sku__icontains=search) |
#                 Q(description__icontains=search)
#             )
#         if category:
#             qs = qs.filter(category_id=category)
#         if supplier:
#             qs = qs.filter(supplier_id=supplier)
#         if type_filter == 'sales':
#             qs = qs.filter(is_sales_inventory=True)
#         elif type_filter == 'external':
#             qs = qs.filter(is_sales_inventory=False)

#         return qs

#     def perform_create(self, serializer):
#         # Pop initial_stock before saving (it's not a model field)
#         initial_stock = serializer.validated_data.pop('initial_stock', 0)

#         material = serializer.save()

#         # If initial stock was provided, create the inventory entry
#         if initial_stock and initial_stock > 0:
#             from inventory.utils import apply_stock_in
#             apply_stock_in(
#                 material=material,
#                 quantity=initial_stock,
#                 user=self.request.user,
#                 reference_type='INITIAL',
#                 remarks=f'Initial stock entered when adding material to catalog.'
#             )

#         log_action(
#             user=self.request.user,
#             action_type='OTHER',
#             table='materials_material',
#             record_id=material.pk,
#             description=(
#                 f'Added material: {material.name} (SKU: {material.sku or "N/A"})'
#                 + (f' with initial stock: {initial_stock} {material.unit}' if initial_stock else '')
#             ),
#             request=self.request
#         )


# class MaterialDetailView(generics.RetrieveUpdateDestroyAPIView):
#     """
#     GET    /api/materials/{id}/   → Any authenticated user
#     PATCH  /api/materials/{id}/   → Admin/Warehouse only
#     DELETE /api/materials/{id}/   → Soft-deletes (sets is_active=False)
#     """
#     queryset = Material.objects.select_related('category', 'supplier')

#     def get_permissions(self):
#         if self.request.method == 'GET':
#             return [AnyRole()]
#         return [IsAdminOrWarehouse()]

#     def get_serializer_class(self):
#         if self.request.method in ['PUT', 'PATCH']:
#             return MaterialCreateUpdateSerializer
#         return MaterialSerializer  # Full serializer with image_url and current_stock


#     # def destroy(self, request, *args, **kwargs):
#     #     """
#     #     Hard delete — permanently removes the material.
#     #     The confirmation is handled on the frontend.
#     #     """
#     #     material = self.get_object()
#     #     name = material.name
#     #     material.delete()
#     #     log_action(
#     #         user=request.user,
#     #         action_type='DELETE',
#     #         table='materials_material',
#     #         record_id=material.pk,
#     #         description=f'Permanently deleted material: {name}',
#     #         request=request
#     #     )
#     #     return Response(
#     #         {'message': f'"{name}" has been permanently deleted.'},
#     #         status=status.HTTP_200_OK
#     #     )

#     def destroy(self, request, *args, **kwargs):
#         """
#         Hard delete — removes the material and all linked inventory
#         records (Inventory rows + InventoryTransactions) via CASCADE.
#         """
#         material = self.get_object()
#         name = material.name
#         material.delete()
#         log_action(
#             user=request.user,
#             action_type='DELETE',
#             table='materials_material',
#             description=f'Deleted material: {name}',
#             request=request
#         )
#         return Response(
#             {'message': f'"{name}" has been permanently deleted.'},
#             status=status.HTTP_200_OK
#         )


#     def perform_update(self, serializer):
#         # Pop initial_stock before saving (it's not a model field)
#         serializer.validated_data.pop('initial_stock', 0)

#         material = serializer.save()
#         log_action(
#             user=self.request.user,
#             action_type='OTHER',
#             table='materials_material',
#             record_id=material.pk,
#             description=f'Updated material: {material.name}',
#             request=self.request
#         )