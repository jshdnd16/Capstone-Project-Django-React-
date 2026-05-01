# accounts/management/commands/seed_roles.py
# Run with: python manage.py seed_roles
#
# Creates the 5 default roles and the initial Admin account
# so you can immediately log in after setup.

from django.core.management.base import BaseCommand
from accounts.models import Role, User


class Command(BaseCommand):
    help = 'Creates default roles and initial Admin user'

    def handle(self, *args, **options):
        self.stdout.write('=' * 55)
        self.stdout.write('  Seeding Mitra system initial data...')
        self.stdout.write('=' * 55)

        # ── Create 5 roles with permissions ──────────────────

        roles_data = [
            {
                'role_name': 'Admin',
                'permissions': {
                    'can_create_users': True,
                    'can_view_all': True,
                    'can_approve_orders': True,
                    'can_manage_inventory': True,
                    'can_view_reports': True,
                    'can_delete_records': True,
                    'can_approve_material_requests': True,
                    'can_manage_procurement': True,
                    'can_schedule_delivery': True,
                }
            },
            {
                'role_name': 'Sales',
                'permissions': {
                    'can_create_orders': True,
                    'can_view_orders': True,
                    'can_manage_clients': True,
                    'can_view_inventory': True,
                    'can_schedule_delivery': True,
                    'can_view_reports': False,
                    'can_approve_orders': False,
                }
            },
            {
                'role_name': 'Architect',
                'permissions': {
                    'can_create_projects': True,
                    'can_create_boq': True,
                    'can_request_materials': True,
                    'can_view_inventory': True,
                    'can_view_orders': False,
                    'can_approve_orders': False,
                }
            },
            {
                'role_name': 'Warehouse',
                'permissions': {
                    'can_manage_inventory': True,
                    'can_view_inventory': True,
                    'can_create_procurement': True,
                    'can_receive_procurement': True,
                    'can_view_orders': True,
                    'can_approve_orders': False,
                }
            },
            {
                'role_name': 'Driver',
                'permissions': {
                    'can_view_deliveries': True,
                    'can_update_delivery_status': True,
                    'can_update_location': True,
                    'can_view_orders': False,
                    'can_view_inventory': False,
                }
            },
        ]

        self.stdout.write('\n  Roles:')
        for role_data in roles_data:
            role, created = Role.objects.get_or_create(
                role_name=role_data['role_name'],
                defaults={'permissions': role_data['permissions']}
            )
            icon = '✓ Created' if created else '• Already exists'
            self.stdout.write(f'    {icon}: {role.role_name}')

        # ── Create initial Admin account ──────────────────────

        self.stdout.write('\n  Admin Account:')

        if not User.objects.filter(username='admin').exists():
            admin_role = Role.objects.get(role_name='Admin')
            User.objects.create_superuser(
                username='admin',
                password='Admin@Mitra2024',
                fullname='System Administrator',
                email='admin@mitra.com',
                role=admin_role,
                department='Management',
                status='Active',
            )
            self.stdout.write('    ✓ Created admin account')
            self.stdout.write('      Username : admin')
            self.stdout.write('      Password : Admin@Mitra2024')
            self.stdout.write('      ⚠  CHANGE THIS PASSWORD after first login!')
        else:
            self.stdout.write('    • Admin account already exists')

        self.stdout.write('\n' + '=' * 55)
        self.stdout.write('  ✅ Done! Run: python manage.py runserver')
        self.stdout.write('  🔗 Login: http://localhost:8000/api/auth/login/')
        self.stdout.write('=' * 55)