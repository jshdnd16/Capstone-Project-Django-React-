# accounts/serializers.py — full replacement

from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import User, Role, TransactionLog, Notification


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'role_name', 'permissions', 'created_at']
        read_only_fields = ['created_at']


class UserSerializer(serializers.ModelSerializer):
    """Read serializer — used in GET responses."""
    role_name = serializers.CharField(source='role.role_name', read_only=True)
    role_permissions = serializers.JSONField(source='role.permissions', read_only=True)
    profile_photo_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'fullname', 'email',
            'role', 'role_name', 'role_permissions',
            'department', 'status',
            'profile_photo', 'profile_photo_url',
            'is_superuser', 'date_joined'
        ]
        read_only_fields = ['date_joined', 'is_superuser']

    def get_profile_photo_url(self, obj):
        if obj.profile_photo:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.profile_photo.url)
            return obj.profile_photo.url
        return None


class UserCreateSerializer(serializers.ModelSerializer):
    """Used when Admin creates a new user."""
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        error_messages={'min_length': 'Password must be at least 8 characters.'}
    )
    confirm_password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = [
            'username', 'password', 'confirm_password',
            'fullname', 'email', 'role', 'department',
            'status', 'profile_photo'
        ]

    def validate_username(self, value):
        return value.strip().lower()

    def validate(self, data):
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError(
                {'confirm_password': 'Passwords do not match.'}
            )
        return data

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    """Used when Admin updates an existing user. No password field."""
    class Meta:
        model = User
        fields = ['fullname', 'email', 'role', 'department', 'status', 'profile_photo']


class ChangePasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(min_length=8, write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        if data['new_password'] != data['confirm_password']:
            raise serializers.ValidationError(
                {'confirm_password': 'Passwords do not match.'}
            )
        return data


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(
            username=data['username'].strip().lower(),
            password=data['password']
        )
        if not user:
            raise serializers.ValidationError('Invalid username or password.')
        if user.status == 'Inactive':
            raise serializers.ValidationError(
                'Your account has been deactivated. Contact your administrator.'
            )
        data['user'] = user
        return data


class TransactionLogSerializer(serializers.ModelSerializer):
    user_fullname = serializers.CharField(source='user.fullname', read_only=True)
    user_role = serializers.CharField(source='user.get_role_name', read_only=True)

    class Meta:
        model = TransactionLog
        fields = [
            'id', 'user', 'user_fullname', 'user_role',
            'action_type', 'table_affected', 'record_id',
            'description', 'ip_address', 'created_at'
        ]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            'id', 'title', 'message', 'notification_type',
            'is_read', 'link_url', 'created_at'
        ]