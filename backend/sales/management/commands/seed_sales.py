from django.core.management.base import BaseCommand
from sales.models import Client


class Command(BaseCommand):
    help = 'Seeds sample clients'

    def handle(self, *args, **options):
        clients = [
            {'client_name': 'Buildrite Hardware Tiaong', 'contact_person': 'Ramon Villanueva',
             'phone': '0917-234-5678', 'address': 'National Highway, Tiaong, Quezon',
             'client_type': 'Hardware Store', 'delivery_zone': 'Central Quezon'},
            {'client_name': 'Sariaya General Hardware', 'contact_person': 'Ligaya Santos',
             'phone': '0918-345-6789', 'address': 'Maharlika Highway, Sariaya, Quezon',
             'client_type': 'Hardware Store', 'delivery_zone': 'Central Quezon'},
            {'client_name': 'Lucky Builders Supply Lucena', 'contact_person': 'Edgar Reyes',
             'phone': '0919-456-7890', 'address': 'Quezon Ave., Lucena City',
             'client_type': 'Hardware Store', 'delivery_zone': 'Lucena City'},
            {'client_name': 'NB Construction', 'contact_person': 'Noel Bautista',
             'phone': '0920-567-8901', 'address': 'Candelaria, Quezon',
             'client_type': 'Contractor', 'delivery_zone': 'North Quezon'},
            {'client_name': 'Walk-in Customer', 'contact_person': '',
             'phone': 'N/A', 'address': 'Mitra Planners Office',
             'client_type': 'Walk-in', 'delivery_zone': 'Pick-up'},
        ]
        for data in clients:
            c, created = Client.objects.get_or_create(
                client_name=data['client_name'], defaults=data
            )
            self.stdout.write(f'  {"✓" if created else "•"} {c.client_name}')
        self.stdout.write('✅ Clients seeded.')