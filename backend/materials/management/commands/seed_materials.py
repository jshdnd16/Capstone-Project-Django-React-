# materials/management/commands/seed_materials.py

from django.core.management.base import BaseCommand
from materials.models import Category, Supplier, Material


class Command(BaseCommand):
    help = 'Seeds sample categories, suppliers, and materials'

    def handle(self, *args, **options):
        self.stdout.write('=' * 55)
        self.stdout.write('  Seeding Materials data...')
        self.stdout.write('=' * 55)

        # Categories
        categories = [
            ('Construction Chemicals', 'Buildrite waterproofing, adhesives, grouts, sealants'),
            ('Paints & Coatings', 'Sinclair interior and exterior paints, primers, varnishes'),
            ('Cement & Concrete', 'Portland cement, concrete mix, additives'),
            ('Steel & Metal', 'Rebars, angle bars, G.I. sheets, structural steel'),
            ('Lumber & Wood', 'Lumber, plywood, marine boards, engineered wood'),
            ('Electrical', 'Wires, outlets, conduit pipes, circuit breakers'),
            ('Plumbing', 'PVC pipes, fittings, ball valves, water tanks'),
        ]
        created_cats = {}
        self.stdout.write('\n  Categories:')
        for name, desc in categories:
            cat, created = Category.objects.get_or_create(
                category_name=name, defaults={'description': desc}
            )
            created_cats[name] = cat
            self.stdout.write(f'    {"✓" if created else "•"} {name}')

        # Suppliers
        suppliers_data = [
            {
                'company_name': 'Magna Prime Corporation',
                'contact_person': 'Rico Santos',
                'phone': '0917-111-2222',
                'email': 'orders@magnaprime.com',
                'address': 'Meycauayan, Bulacan',
                'supplier_type': 'Manufacturer',
                'is_primary': True,
            },
            {
                'company_name': 'Quezon Hardware Supply Co.',
                'contact_person': 'Maria Cruz',
                'phone': '0918-333-4444',
                'email': 'info@quezonhardware.com',
                'address': 'Lucena City, Quezon Province',
                'supplier_type': 'External',
                'is_primary': False,
            },
            {
                'company_name': 'Pacific Steel Trading',
                'contact_person': 'Jun Dela Cruz',
                'phone': '0920-555-6666',
                'email': 'pacific@steel.ph',
                'address': 'Calamba, Laguna',
                'supplier_type': 'External',
                'is_primary': False,
            },
        ]
        created_suppliers = {}
        self.stdout.write('\n  Suppliers:')
        for data in suppliers_data:
            sup, created = Supplier.objects.get_or_create(
                company_name=data['company_name'],
                defaults={k: v for k, v in data.items() if k != 'company_name'}
            )
            created_suppliers[data['company_name']] = sup
            self.stdout.write(f'    {"✓" if created else "•"} {sup.company_name}')

        magna = created_suppliers['Magna Prime Corporation']

        # Materials
        materials_data = [
            {
                'sku': 'BW-001',
                'name': 'Buildrite Waterproofing 20kg',
                'category': created_cats['Construction Chemicals'],
                'supplier': magna,
                'unit': 'bag',
                'current_cost': 850.00,
                'selling_price': 1100.00,
                'reorder_level': 20,
            },
            {
                'sku': 'BTA-001',
                'name': 'Buildrite Tile Adhesive 25kg',
                'category': created_cats['Construction Chemicals'],
                'supplier': magna,
                'unit': 'bag',
                'current_cost': 420.00,
                'selling_price': 560.00,
                'reorder_level': 30,
            },
            {
                'sku': 'BG-001',
                'name': 'Buildrite Tile Grout White 5kg',
                'category': created_cats['Construction Chemicals'],
                'supplier': magna,
                'unit': 'bag',
                'current_cost': 185.00,
                'selling_price': 250.00,
                'reorder_level': 50,
            },
            {
                'sku': 'SP-001',
                'name': 'Sinclair Permacoat Latex 4L White',
                'category': created_cats['Paints & Coatings'],
                'supplier': magna,
                'unit': 'gallons',
                'current_cost': 580.00,
                'selling_price': 750.00,
                'reorder_level': 25,
            },
            {
                'sku': 'SP-002',
                'name': 'Sinclair Permacoat Latex 4L Beige',
                'category': created_cats['Paints & Coatings'],
                'supplier': magna,
                'unit': 'gallons',
                'current_cost': 580.00,
                'selling_price': 750.00,
                'reorder_level': 20,
            },
            {
                'sku': 'SE-001',
                'name': 'Sinclair Gloss Enamel 4L White',
                'category': created_cats['Paints & Coatings'],
                'supplier': magna,
                'unit': 'gallons',
                'current_cost': 620.00,
                'selling_price': 820.00,
                'reorder_level': 20,
            },
            {
                'sku': 'SP-PRIMER-001',
                'name': 'Sinclair Primer Coat 4L',
                'category': created_cats['Paints & Coatings'],
                'supplier': magna,
                'unit': 'gallons',
                'current_cost': 480.00,
                'selling_price': 640.00,
                'reorder_level': 15,
            },
        ]

        self.stdout.write('\n  Materials:')
        for data in materials_data:
            mat, created = Material.objects.get_or_create(
                sku=data['sku'],
                defaults={k: v for k, v in data.items() if k != 'sku'}
            )
            self.stdout.write(f'    {"✓" if created else "•"} {mat.name}')

        self.stdout.write('\n' + '=' * 55)
        self.stdout.write(f'  ✅ Done! Categories: {Category.objects.count()}, '
                          f'Suppliers: {Supplier.objects.count()}, '
                          f'Materials: {Material.objects.count()}')
        self.stdout.write('=' * 55)