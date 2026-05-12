# architecture/views.py

from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db import transaction as db_transaction
from django.db.models import Q
from django.utils import timezone

from accounts.permissions import AnyRole, IsAdmin
from accounts.views import log_action
from inventory.utils import apply_stock_out

from .models import Project, BOQItem, MaterialRequest, MaterialRequestItem
from .serializers import (
    ProjectSerializer, ProjectListSerializer, ProjectCreateUpdateSerializer,
    BOQItemSerializer, BOQItemWriteSerializer,
    MaterialRequestSerializer, MaterialRequestCreateSerializer,
)


def is_architect_or_admin(user):
    role = user.get_role_name()
    return role in ('Admin', 'Architect')

def is_warehouse_or_admin(user):
    role = user.get_role_name()
    return role in ('Admin', 'Warehouse')


# ─────────────────────────────────────────────────────────
# PROJECT VIEWS
# ─────────────────────────────────────────────────────────

class ProjectListCreateView(generics.ListCreateAPIView):
    permission_classes = [AnyRole]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProjectCreateUpdateSerializer
        return ProjectListSerializer

    def get_queryset(self):
        qs      = Project.objects.select_related('created_by').prefetch_related('boq_items', 'material_requests')
        search  = self.request.GET.get('search', '').strip()
        status_ = self.request.GET.get('status')
        ptype   = self.request.GET.get('type')

        if search:
            qs = qs.filter(
                Q(project_name__icontains=search) |
                Q(project_code__icontains=search) |
                Q(client_name__icontains=search)
            )
        if status_:
            qs = qs.filter(status=status_)
        if ptype:
            qs = qs.filter(project_type=ptype)
        return qs

    def create(self, request, *args, **kwargs):
        if not is_architect_or_admin(request.user):
            return Response({'error': 'Architect or Admin role required.'}, status=403)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project = serializer.save(created_by=request.user)
        log_action(user=request.user, action_type='OTHER',
                   table='architecture_project', record_id=project.pk,
                   description=f'Created project: {project.project_name} ({project.project_code})',
                   request=request)
        return Response(
            ProjectSerializer(project, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Project.objects.prefetch_related('boq_items__material', 'material_requests')
    permission_classes = [AnyRole]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ProjectCreateUpdateSerializer
        return ProjectSerializer

    def update(self, request, *args, **kwargs):
        if not is_architect_or_admin(request.user):
            return Response({'error': 'Architect or Admin role required.'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not is_architect_or_admin(request.user):
            return Response({'error': 'Permission denied.'}, status=403)
        project = self.get_object()
        if project.material_requests.exists():
            return Response(
                {'error': f'Cannot delete project with existing material requests. Archive it instead.'},
                status=400
            )
        name = project.project_name
        project.delete()
        log_action(user=request.user, action_type='DELETE',
                   table='architecture_project',
                   description=f'Deleted project: {name}',
                   request=request)
        return Response(status=204)


# ─────────────────────────────────────────────────────────
# BOQ VIEWS
# ─────────────────────────────────────────────────────────

class BOQListCreateView(generics.ListCreateAPIView):
    permission_classes = [AnyRole]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return BOQItemWriteSerializer
        return BOQItemSerializer

    def get_queryset(self):
        qs = BOQItem.objects.filter(
            project=self.kwargs['project_pk']
        ).select_related('material', 'material__inventory')
        phase = self.request.GET.get('phase')
        if phase:
            qs = qs.filter(phase=phase)
        return qs

    def perform_create(self, serializer):
        if not is_architect_or_admin(self.request.user):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Architect or Admin required.')
        project = Project.objects.get(pk=self.kwargs['project_pk'])
        item    = serializer.save(project=project)
        log_action(user=self.request.user, action_type='OTHER',
                   table='architecture_boqitem', record_id=item.pk,
                   description=f'Added BOQ item: {item.material.name} to {project.project_code}',
                   request=self.request)


class BOQItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = BOQItem.objects.select_related('material')
    permission_classes = [AnyRole]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return BOQItemWriteSerializer
        return BOQItemSerializer

    def update(self, request, *args, **kwargs):
        if not is_architect_or_admin(request.user):
            return Response({'error': 'Permission denied.'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not is_architect_or_admin(request.user):
            return Response({'error': 'Permission denied.'}, status=403)
        return super().destroy(request, *args, **kwargs)


@api_view(['POST'])
def boq_bulk_import(request, project_pk):
    """
    POST /api/projects/{id}/boq/bulk/
    Body: { "items": [{material, phase, quantity_needed, unit_cost, notes}] }
    Import multiple BOQ rows at once.
    """
    if not is_architect_or_admin(request.user):
        return Response({'error': 'Permission denied.'}, status=403)

    project    = Project.objects.get(pk=project_pk)
    items_data = request.data.get('items', [])
    if not items_data:
        return Response({'error': 'No items provided.'}, status=400)

    created = 0
    errors  = []

    with db_transaction.atomic():
        for i, item in enumerate(items_data):
            s = BOQItemWriteSerializer(data=item)
            if s.is_valid():
                s.save(project=project)
                created += 1
            else:
                errors.append({'row': i + 1, 'errors': s.errors})

    log_action(user=request.user, action_type='OTHER',
               table='architecture_boqitem',
               description=f'Bulk imported {created} BOQ items to {project.project_code}.',
               request=request)

    return Response({'created': created, 'errors': errors})


@api_view(['GET'])
def boq_summary(request, project_pk):
    """
    GET /api/projects/{id}/boq/summary/
    Returns BOQ grouped by phase with totals.
    """
    project = Project.objects.get(pk=project_pk)
    items   = BOQItem.objects.filter(project=project).select_related('material', 'material__inventory')

    phases  = {}
    for item in items:
        ph = item.phase
        if ph not in phases:
            phases[ph] = {'phase': ph, 'items': [], 'phase_total': 0}
        phases[ph]['items'].append({
            'id':             item.id,
            'material_name':  item.material.name,
            'material_unit':  item.material.unit,
            'sku':            item.material.sku,
            'current_stock':  getattr(getattr(item.material, 'inventory', None), 'current_stock', 0),
            'quantity_needed': float(item.quantity_needed),
            'unit_cost':      float(item.unit_cost),
            'estimated_cost': float(item.estimated_cost),
            'notes':          item.notes,
        })
        phases[ph]['phase_total'] += float(item.estimated_cost)

    return Response({
        'project_code':  project.project_code,
        'project_name':  project.project_name,
        'phases':        list(phases.values()),
        'grand_total':   sum(p['phase_total'] for p in phases.values()),
        'budget':        float(project.budget) if project.budget else None,
    })


# ─────────────────────────────────────────────────────────
# MATERIAL REQUEST VIEWS
# ─────────────────────────────────────────────────────────

class MaterialRequestListView(generics.ListAPIView):
    serializer_class   = MaterialRequestSerializer
    permission_classes = [AnyRole]

    def get_queryset(self):
        qs   = MaterialRequest.objects.select_related(
            'project', 'requested_by', 'approved_by'
        ).prefetch_related('items__material')

        role = self.request.user.get_role_name()
        # Architects see only their own requests
        if role == 'Architect':
            qs = qs.filter(requested_by=self.request.user)

        status_  = self.request.GET.get('status')
        project_ = self.request.GET.get('project')
        urgency_ = self.request.GET.get('urgency')

        if status_:
            qs = qs.filter(status=status_)
        if project_:
            qs = qs.filter(project=project_)
        if urgency_:
            qs = qs.filter(urgency=urgency_)
        return qs


@api_view(['POST'])
def material_request_create(request):
    """POST /api/material-requests/ — Architect creates a new request."""
    role = request.user.get_role_name()
    if role not in ('Architect', 'Admin'):
        return Response({'error': 'Architect or Admin role required.'}, status=403)

    serializer = MaterialRequestCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    req = serializer.save(requested_by=request.user)

    log_action(user=request.user, action_type='OTHER',
               table='architecture_materialrequest', record_id=req.pk,
               description=(
                   f'Material request #{req.pk} created for '
                   f'{req.project.project_code} — {req.items.count()} items. '
                   f'Urgency: {req.urgency}.'
               ),
               request=request)

    return Response(
        MaterialRequestSerializer(req, context={'request': request}).data,
        status=201
    )


@api_view(['GET'])
def material_request_detail(request, pk):
    """GET /api/material-requests/{id}/"""
    try:
        req = MaterialRequest.objects.select_related(
            'project', 'requested_by', 'approved_by'
        ).prefetch_related('items__material__inventory').get(pk=pk)
    except MaterialRequest.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)
    return Response(MaterialRequestSerializer(req, context={'request': request}).data)


@api_view(['POST'])
def material_request_approve(request, pk):
    """
    POST /api/material-requests/{id}/approve/
    Admin or Warehouse approves/rejects.
    Body: { "action": "approve"|"reject", "admin_notes": "..." }
    """
    if not is_warehouse_or_admin(request.user):
        return Response({'error': 'Admin or Warehouse role required.'}, status=403)

    try:
        req = MaterialRequest.objects.select_related('project').get(pk=pk)
    except MaterialRequest.DoesNotExist:
        return Response({'error': 'Request not found.'}, status=404)

    if req.status != 'Pending':
        return Response({'error': f'Request is already "{req.status}".'}, status=400)

    action = request.data.get('action', '').lower()
    if action not in ('approve', 'reject'):
        return Response({'error': 'Action must be "approve" or "reject".'}, status=400)

    req.admin_notes  = request.data.get('admin_notes', '')
    req.approved_by  = request.user
    req.approved_date = timezone.now()
    req.status       = 'Approved' if action == 'approve' else 'Rejected'
    req.save()

    log_action(user=request.user, action_type='OTHER',
               table='architecture_materialrequest', record_id=req.pk,
               description=(
                   f'Material request #{req.pk} ({req.project.project_code}) '
                   f'{req.status} by {request.user.fullname}.'
               ),
               request=request)

    return Response(MaterialRequestSerializer(req, context={'request': request}).data)


@api_view(['POST'])
@db_transaction.atomic
def material_request_issue(request, pk):
    """
    POST /api/material-requests/{id}/issue/
    Warehouse confirms materials physically issued — deducts stock.
    """
    if not is_warehouse_or_admin(request.user):
        return Response({'error': 'Warehouse or Admin role required.'}, status=403)

    try:
        req = MaterialRequest.objects.prefetch_related(
            'items__material'
        ).select_related('project').get(pk=pk)
    except MaterialRequest.DoesNotExist:
        return Response({'error': 'Request not found.'}, status=404)

    if req.status != 'Approved':
        return Response({'error': f'Request must be Approved before issuing. Current: {req.status}.'}, status=400)

    # Deduct stock for each item
    errors = []
    for item in req.items.all():
        try:
            apply_stock_out(
                material=item.material,
                quantity=float(item.quantity_needed),
                user=request.user,
                reference_type='MATERIAL_REQUEST',
                reference_id=req.pk,
                remarks=(
                    f'Issued to {req.project.project_code} — '
                    f'{req.project.project_name}. Request #{req.pk}.'
                ),
            )
        except ValueError as e:
            errors.append(str(e))

    if errors:
        return Response(
            {'error': 'Insufficient stock: ' + ' | '.join(errors)},
            status=400
        )

    req.status      = 'Issued'
    req.issued_date = timezone.now()
    req.save()

    log_action(user=request.user, action_type='OTHER',
               table='architecture_materialrequest', record_id=req.pk,
               description=(
                   f'Materials issued for request #{req.pk} '
                   f'({req.project.project_code}). Stock deducted.'
               ),
               request=request)

    return Response(MaterialRequestSerializer(req, context={'request': request}).data)


@api_view(['POST'])
def material_request_cancel(request, pk):
    """POST /api/material-requests/{id}/cancel/"""
    try:
        req = MaterialRequest.objects.get(pk=pk)
    except MaterialRequest.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)

    role = request.user.get_role_name()
    is_owner = req.requested_by == request.user

    if not is_owner and role not in ('Admin', 'Warehouse'):
        return Response({'error': 'Permission denied.'}, status=403)

    if req.status in ('Issued', 'Cancelled'):
        return Response({'error': f'Cannot cancel a {req.status} request.'}, status=400)

    req.status = 'Cancelled'
    req.save(update_fields=['status'])

    log_action(user=request.user, action_type='OTHER',
               table='architecture_materialrequest', record_id=req.pk,
               description=f'Material request #{req.pk} cancelled.',
               request=request)

    return Response({'status': 'Cancelled'})