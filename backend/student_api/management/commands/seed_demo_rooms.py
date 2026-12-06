from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from student_api import models
from student_api.models import Amenity, Category, Property


class Command(BaseCommand):
    help = 'Add 24 clearly labelled demo rooms. Repeating the command adds no duplicates.'

    @transaction.atomic
    def handle(self, *args, **options):
        categories = {}
        for name, icon in [('PG', 'people-outline'), ('Flat', 'business-outline'),
                           ('Hostel', 'bed-outline'), ('Room', 'home-outline')]:
            categories[name], _ = Category.objects.get_or_create(
                name=name, defaults={'icon': icon},
            )
        amenities = {}
        for name, icon in [('Wi-Fi', 'wifi-outline'), ('AC', 'snow-outline'),
                           ('Meals', 'restaurant-outline'), ('Laundry', 'shirt-outline'),
                           ('Parking', 'car-outline'), ('Study desk', 'book-outline')]:
            amenities[name], _ = Amenity.objects.get_or_create(
                name=name, defaults={'icon': icon},
            )
        photos = [
            'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80',
        ]
        rooms = [
            ('Student PG', 'PG', 'Mansarovar, Jaipur', 6500, ['Wi-Fi', 'Meals', 'Laundry']),
            ('Single study room', 'Room', 'Malviya Nagar, Jaipur', 4500, ['Wi-Fi', 'Study desk']),
            ('Shared student flat', 'Flat', 'Vaishali Nagar, Jaipur', 9500, ['Wi-Fi', 'AC', 'Parking']),
            ('Budget hostel', 'Hostel', 'Gopalpura, Jaipur', 3500, ['Wi-Fi', 'Meals']),
            ('AC student PG', 'PG', 'Vijay Nagar, Indore', 8000, ['Wi-Fi', 'AC', 'Meals']),
            ('Furnished single room', 'Room', 'Bhawarkuan, Indore', 5500, ['Wi-Fi', 'Study desk', 'Laundry']),
            ('Two bedroom flat', 'Flat', 'Hinjewadi, Pune', 15000, ['Wi-Fi', 'AC', 'Parking']),
            ('Campus hostel', 'Hostel', 'Kothrud, Pune', 5000, ['Wi-Fi', 'Meals', 'Study desk']),
            ('Twin sharing PG', 'PG', 'Mukherjee Nagar, Delhi', 7000, ['Wi-Fi', 'Meals', 'Laundry']),
            ('Quiet study room', 'Room', 'Laxmi Nagar, Delhi', 6000, ['Wi-Fi', 'Study desk']),
            ('Studio flat', 'Flat', 'Indiranagar, Bengaluru', 18000, ['Wi-Fi', 'AC', 'Parking']),
            ('Student hostel', 'Hostel', 'Koramangala, Bengaluru', 7500, ['Wi-Fi', 'Meals', 'Laundry']),
            ('Balcony student room', 'Room', 'Pratap Nagar, Jaipur', 5200, ['Wi-Fi', 'Study desk']),
            ('Garden view PG', 'PG', 'Jagatpura, Jaipur', 6800, ['Wi-Fi', 'Meals']),
            ('Metro side flat', 'Flat', 'Dwarka, Delhi', 12500, ['AC', 'Parking']),
            ('Library hostel', 'Hostel', 'Karol Bagh, Delhi', 5800, ['Wi-Fi', 'Study desk']),
            ('Sunlit studio', 'Flat', 'Baner, Pune', 14000, ['Wi-Fi', 'AC']),
            ('Campus sharing PG', 'PG', 'Wakad, Pune', 7200, ['Meals', 'Laundry']),
            ('Budget study room', 'Room', 'Rau, Indore', 3800, ['Study desk', 'Wi-Fi']),
            ('Central student hostel', 'Hostel', 'Palasia, Indore', 4600, ['Meals', 'Laundry']),
            ('Terrace room', 'Room', 'Whitefield, Bengaluru', 8500, ['Wi-Fi', 'Parking']),
            ('Tech park PG', 'PG', 'Marathahalli, Bengaluru', 9200, ['Wi-Fi', 'AC', 'Meals']),
            ('City student flat', 'Flat', 'Gomti Nagar, Lucknow', 8800, ['Wi-Fi', 'Parking']),
            ('Quiet campus hostel', 'Hostel', 'Aliganj, Lucknow', 4200, ['Meals', 'Study desk']),
        ]
        created_count = 0
        property_fields = {field.name for field in Property._meta.fields}
        centers = {
            'Jaipur': ('26.912400', '75.787300'), 'Delhi': ('28.613900', '77.209000'),
            'Pune': ('18.520400', '73.856700'), 'Indore': ('22.719600', '75.857700'),
            'Bengaluru': ('12.971600', '77.594600'), 'Lucknow': ('26.846700', '80.946200'),
        }
        for index, (name, category, location, price, features) in enumerate(rooms):
            # Only insert missing demo records; preserve existing listings and edits.
            room, created = Property.objects.get_or_create(
                title=f'DEMO ONLY - {name} (not real)',
                defaults={key: value for key, value in {
                    'owner': None,
                    'category': categories[category],
                    'location': f'Demo area: {location}',
                    'price': Decimal(price),
                    'deposit': Decimal(price),
                    'rating': Decimal('0.0'),
                    'reviews_count': 0,
                    'image_url': photos[index % len(photos)],
                    'description': (
                        'Temporary fictional listing for RoomFinder app testing. '
                        'This is not a real rental offer. Rent, location and amenities '
                        'are sample values; photos are illustrative. Do not pay or '
                        'travel based on this listing.'
                    ),
                    'rules': 'Demo only. No booking, payment or owner contact available.',
                    'is_available': True,
                }.items() if key in property_fields},
            )
            if created:
                room.amenities.set([amenities[feature] for feature in features])
                created_count += 1
            if hasattr(models, 'PropertyPhoto') and not room.photos.exists():
                models.PropertyPhoto.objects.bulk_create([
                    models.PropertyPhoto(property=room, image_url=photos[(index + offset + 1) % len(photos)], position=offset)
                    for offset in range(3)
                ])
            if 'latitude' in property_fields and room.latitude is None and not room.college_name:
                city = location.rsplit(', ', 1)[-1]
                lat, lon = centers[city]
                room.latitude = Decimal(lat) + Decimal(index % 4) / Decimal('1000')
                room.longitude = Decimal(lon) + Decimal(index % 3) / Decimal('1000')
                room.college_name = f'DEMO college, {city} (fictional)'
                room.college_distance_km = Decimal(index % 5 + 1)
                room.furnished = index % 2 == 0
                room.meals_included = 'Meals' in features
                room.sharing = ['single', 'double', 'triple', 'shared'][index % 4]
                room.description += ' Demo map markers are illustrative city-area coordinates, not real rental addresses.'
                room.save(update_fields=['latitude', 'longitude', 'college_name', 'college_distance_km', 'furnished', 'meals_included', 'sharing', 'description'])
        self.stdout.write(self.style.SUCCESS(
            f'Created {created_count} demo rooms; {len(rooms) - created_count} already present. '
            'Existing listings and admin credentials were preserved.'
        ))
