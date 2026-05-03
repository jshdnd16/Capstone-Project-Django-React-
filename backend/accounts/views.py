# accounts/views.py

from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.db.models import Q
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .models import User, Role, TransactionLog, Notification
from .serializers import (
    UserSerializer, UserCreateSerializer, UserUpdateSerializer,
    RoleSerializer, LoginSerializer, ChangePasswordSerializer,
    TransactionLogSerializer, NotificationSerializer
)
from .permissions import IsAdmin


# ─────────────────────────────────────────────────────────
# HELPER: Log action (call this everywhere something happens)
# ─────────────────────────────────────────────────────────

def log_action(user, action_type, table='', record_id=None, description='', request=None):
    """
    Create an audit log entry.
    Call this every time something important happens.

    Example:
        log_action(
            user=request.user,
            action_type='CREATE_ORDER',
            table='sales_order',
            record_id=order.pk,
            description=f'Created order #{order.pk} for {client.name}',
            request=request
        )
    """
    ip = None
    if request:
        forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
        ip = forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR')

    TransactionLog.objects.create(
        user=user,
        action_type=action_type,
        table_affected=table,
        record_id=record_id,
        description=description,
        ip_address=ip
    )


# ─────────────────────────────────────────────────────────
# AUTHENTICATION VIEWS
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def login_view(request):
    """
    POST /api/auth/login/
    Body: { "username": "admin", "password": "Admin@Mitra2024" }

    Returns:
    {
        "access": "<jwt_token>",
        "refresh": "<refresh_token>",
        "user": { id, username, fullname, role_name, ... }
    }

    The 'access' token must be included in every subsequent API call.
    Header: Authorization: Bearer <access_token>
    """
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user = serializer.validated_data['user']
    refresh = RefreshToken.for_user(user)

    log_action(
        user=user,
        action_type='LOGIN',
        description=f'{user.fullname} ({user.username}) logged in',
        request=request
    )

    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': UserSerializer(user).data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def logout_view(request):
    """
    POST /api/auth/logout/
    Body: { "refresh": "<refresh_token>" }

    Blacklists the refresh token so it can't be used again.
    The access token will expire naturally after 8 hours.
    """
    try:
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response(
                {'error': 'Refresh token is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        token = RefreshToken(refresh_token)
        token.blacklist()

        log_action(
            user=request.user,
            action_type='LOGOUT',
            description=f'{request.user.fullname} logged out',
            request=request
        )

        return Response(
            {'message': 'Logged out successfully.'},
            status=status.HTTP_200_OK
        )
    except Exception as e:
        return Response(
            {'error': 'Invalid or already blacklisted token.'},
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
def me_view(request):
    """
    GET /api/auth/me/
    Returns the currently logged-in user's full details.
    React calls this on startup to restore the user session.
    """
    return Response(UserSerializer(request.user).data)


# ─────────────────────────────────────────────────────────
# USER MANAGEMENT VIEWS (Admin only)
# ─────────────────────────────────────────────────────────

class UserListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/auth/users/   → List all users (Admin only)
    POST /api/auth/users/   → Create new user with optional profile photo
    """
    permission_classes = [IsAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = User.objects.select_related('role').order_by('fullname')
        department = self.request.GET.get('department')
        status_filter = self.request.GET.get('status')
        search = self.request.GET.get('search', '').strip()
        if department:
            qs = qs.filter(department=department)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            from django.db.models import Q
            qs = qs.filter(
                Q(fullname__icontains=search) |
                Q(username__icontains=search) |
                Q(email__icontains=search)
            )
        return qs

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return UserCreateSerializer
        return UserSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def perform_create(self, serializer):
        user = serializer.save(created_by=self.request.user)
        log_action(
            user=self.request.user,
            action_type='CREATE_USER',
            table='accounts_user',
            record_id=user.pk,
            description=f'Admin {self.request.user.fullname} created account for {user.fullname} ({user.username})',
            request=self.request
        )


class UserDetailView(generics.RetrieveUpdateAPIView):
    queryset = User.objects.select_related('role').all()
    permission_classes = [IsAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return UserUpdateSerializer
        return UserSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def perform_update(self, serializer):
        user = serializer.save()
        log_action(
            user=self.request.user,
            action_type='OTHER',
            table='accounts_user',
            record_id=user.pk,
            description=f'Admin {self.request.user.fullname} updated account for {user.fullname}',
            request=self.request
        )

@api_view(['POST'])
@permission_classes([IsAdmin])
def toggle_user_status_view(request, pk):
    """
    POST /api/auth/users/{id}/toggle/
    Toggles user between Active and Inactive (soft delete).
    Admin cannot deactivate themselves.
    """
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    if user == request.user:
        return Response(
            {'error': 'You cannot deactivate your own account.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    old_status = user.status
    user.status = 'Inactive' if user.status == 'Active' else 'Active'
    user.save()

    action_msg = f'{"Deactivated" if user.status == "Inactive" else "Activated"} account for {user.fullname}'

    log_action(
        user=request.user,
        action_type='OTHER',
        table='accounts_user',
        record_id=user.pk,
        description=action_msg,
        request=request
    )

    return Response({
        'message': action_msg,
        'new_status': user.status
    })


@api_view(['POST'])
@permission_classes([IsAdmin])
def change_user_password_view(request, pk):
    """
    POST /api/auth/users/{id}/change-password/
    Admin can reset any user's password.
    """
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    serializer = ChangePasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user.set_password(serializer.validated_data['new_password'])
    user.save()

    log_action(
        user=request.user,
        action_type='OTHER',
        table='accounts_user',
        record_id=user.pk,
        description=f'Admin {request.user.fullname} changed password for {user.fullname}',
        request=request
    )

    return Response({'message': f'Password changed for {user.fullname}.'})


# ─────────────────────────────────────────────────────────
# ROLES VIEW
# ─────────────────────────────────────────────────────────

class RoleListView(generics.ListAPIView):
    """
    GET /api/auth/roles/
    Returns all roles. Used in dropdowns when creating users.
    Any authenticated user can view roles.
    """
    queryset = Role.objects.all()
    serializer_class = RoleSerializer


# ─────────────────────────────────────────────────────────
# AUDIT LOG VIEW
# ─────────────────────────────────────────────────────────

class AuditLogView(generics.ListAPIView):
    """
    GET /api/auth/audit-log/
    Returns the audit log. Admin only.
    Supports filter: ?action=LOGIN&user=2
    """
    serializer_class = TransactionLogSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        qs = TransactionLog.objects.select_related('user').order_by('-created_at')[:300]
        return qs


# ─────────────────────────────────────────────────────────
# NOTIFICATIONS
# ─────────────────────────────────────────────────────────

class NotificationListView(generics.ListAPIView):
    """
    GET /api/auth/notifications/
    Returns the current user's notifications.
    """
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(
            recipient=self.request.user
        ).order_by('-created_at')[:50]


@api_view(['PATCH'])
def mark_notification_read_view(request, pk):
    """
    PATCH /api/auth/notifications/{id}/read/
    Mark a single notification as read.
    """
    try:
        notif = Notification.objects.get(pk=pk, recipient=request.user)
        notif.is_read = True
        notif.save()
        return Response({'message': 'Marked as read.'})
    except Notification.DoesNotExist:
        return Response({'error': 'Notification not found.'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
def mark_all_notifications_read_view(request):
    """
    POST /api/auth/notifications/read-all/
    Mark all of the current user's notifications as read.
    """
    Notification.objects.filter(
        recipient=request.user,
        is_read=False
    ).update(is_read=True)

    return Response({'message': 'All notifications marked as read.'})


@api_view(['GET'])
def unread_notification_count_view(request):
    """
    GET /api/auth/notifications/unread-count/
    Returns just the count of unread notifications.
    React polls this every minute to show the badge count.
    """
    count = Notification.objects.filter(
        recipient=request.user,
        is_read=False
    ).count()

    return Response({'unread_count': count})

@api_view(['POST'])
@permission_classes([IsAdmin])
def delete_user_view(request, pk):
    """
    POST /api/auth/users/{id}/delete/
    Body: { "admin_password": "..." }
    
    Requires Admin to confirm with their own password.
    Cannot delete yourself.
    """
    try:
        target_user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    if target_user == request.user:
        return Response(
            {'error': 'You cannot delete your own account.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    admin_password = request.data.get('admin_password', '')
    if not admin_password:
        return Response(
            {'error': 'Admin password is required to delete a user.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Verify the admin's own password
    if not request.user.check_password(admin_password):
        return Response(
            {'error': 'Incorrect admin password.'},
            status=status.HTTP_403_FORBIDDEN
        )

    name = target_user.fullname
    username = target_user.username
    target_user.delete()

    log_action(
        user=request.user,
        action_type='DELETE',
        table='accounts_user',
        description=f'Admin {request.user.fullname} permanently deleted user: {name} (@{username})',
        request=request
    )

    return Response({'message': f'User "{name}" has been permanently deleted.'})