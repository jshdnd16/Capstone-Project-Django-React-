# procurement/management/commands/seed_procurement.py

from django.core.management.base import BaseCommand
from procurement.models import ProcurementOrder, ProcurementItem
from materials.models import Supplier, Material
from accounts.models import User


class Command(BaseCommand):
    help = 'Seeds sample procurement orders'

    def handle(self, *args, **options):
        admin   = User.objects.filter(username='admin').first()
        magna   = Supplier.objects.filter(is_primary=True).first()

        if not magna:
            self.stdout.write('  ✗ No primary supplier found. Run seed_materials first.')
            return

        materials = Material.objects.filter(is_active=True)[:4]
        if not materials:
            self.stdout.write('  ✗ No materials found. Run seed_materials first.')
            return

        # Draft order
        order, created = ProcurementOrder.objects.get_or_create(
            supplier=magna,
            ordered_by=admin,
            status='Draft',
            defaults={
                'order_method': 'Email',
                'notes': 'Monthly restock — Buildrite line',
                'expected_delivery_date': None,
            }
        )

        if created:
            for mat in materials:
                ProcurementItem.objects.create(
                    order=order,
                    material=mat,
                    ordered_qty=50,
                    unit_cost=float(mat.current_cost),
                )
            order.recalculate_total()
            self.stdout.write(f'  ✓ Created draft PO: {order.po_number}')
        else:
            self.stdout.write(f'  • Draft PO already exists: {order.po_number}')

        self.stdout.write('✅ Procurement seeded.')