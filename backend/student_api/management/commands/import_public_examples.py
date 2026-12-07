from django.core.management.base import BaseCommand
from django.db import transaction
from student_api.models import Category, Property


class Command(BaseCommand):
    help = 'Add labelled public-source PG examples for review; do not infer availability or exact map location.'

    @transaction.atomic
    def handle(self, *args, **options):
        category, _ = Category.objects.get_or_create(name='PG', defaults={'icon': 'people-outline'})
        examples = [
            ('Yash Gust House & PG Hostel', 'Moti Vihar, Sheopur, Jagatpura, Jaipur', '7500', '3000', 'triple', 'https://lscsmartliving.com/pg/jaipur/yash-gust-house-pg-hostel-8da5ed5c'),
            ('Heritage Girls PG', 'Jagatpura, Jaipur', '10000', '10000', 'double', 'https://lscsmartliving.com/pg/jaipur/heritage-girls-pg-14807662'),
            ('Pallavs PG For Girls', 'Jagatpura, Jaipur', '8500', '0', 'shared', 'https://lscsmartliving.com/pg/jaipur/pallavs-pg-for-girls-9aa85c41'),
            ('Shree Sanwariya Boys Hostel', 'Aditya Nagar, Indore', '6500', '13000', 'double', 'https://kyasti.com/pg/indore/indore/shree-sanwariya-boys-hostel-indore-indore'),
            ('K K Boys Hostel', 'Bhawarkuan, Indore', '2500', '0', 'shared', 'https://nestus.in/hostels/indore'),
            ('New Vijayshree Boys Hostel', 'Vishnu Puri, Indore', '5000', '0', 'shared', 'https://nestus.in/hostels/indore'),
        ]
        count = 0
        for title, location, price, deposit, sharing, url in examples:
            _, created = Property.objects.get_or_create(
                title='PUBLIC SOURCE - ' + title,
                defaults={
                    'owner': None, 'category': category, 'location': location, 'price': price,
                    'deposit': deposit, 'sharing': sharing, 'is_available': False,
                    'moderation_status': 'approved', 'source_url': url,
                    'image_url': '', 'description': (
                        'Public-source example checked on 7 December 2026. Rent is the starting amount '
                        'listed by the source and may change. Current availability, owner identity, '
                        'deposit and property details have not been independently confirmed. '
                        'Open the original listing and confirm with the provider before visiting or paying. '
                        'No exact map marker is shown because coordinates are not verified.'
                    ),
                    'rules': 'Public-source example. Confirm the current terms with the provider.',
                },
            )
            count += created
        self.stdout.write(self.style.SUCCESS(f'Added {count} public-source examples; {len(examples) - count} already existed.'))
