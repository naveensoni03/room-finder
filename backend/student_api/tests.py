from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from student_api.models import Category, Amenity, OwnerProfile, Property, SavedProperty


class OwnerLogoutTests(APITestCase):
    def test_logout_revokes_owner_token(self):
        registration = self.client.post(
            '/api/owner/register/',
            {
                'name': 'Logout Test Owner',
                'phone': '9876543210',
                'password': 'test-password-123',
            },
            format='json',
        )

        self.assertEqual(registration.status_code, status.HTTP_201_CREATED)
        token = registration.data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        self.assertEqual(
            self.client.get('/api/owner/me/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get('/api/owner/properties/').status_code,
            status.HTTP_200_OK,
        )

        logout = self.client.post('/api/owner/logout/')
        self.assertEqual(logout.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.get('/api/owner/me/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get('/api/owner/properties/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )


class ListingJourneyTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Room', icon='home-outline')
        self.amenity = Amenity.objects.create(name='Wi-Fi', icon='wifi-outline')
        self.owner = User.objects.create_user(username='owner_9000000001', password='test-password-123')
        OwnerProfile.objects.create(user=self.owner, phone='9000000001', display_name='Test Owner')
        self.other = User.objects.create_user(username='owner_9000000002', password='test-password-456')
        OwnerProfile.objects.create(user=self.other, phone='9000000002', display_name='Other Owner')
        self.token = Token.objects.create(user=self.owner)
        self.other_token = Token.objects.create(user=self.other)
        self.payload = {
            'title': 'DEMO ONLY - journey room', 'location': 'Demo Jaipur',
            'price': '6500.00', 'deposit': '6500.00', 'category': self.category.id,
            'description': 'Fictional test listing.', 'is_available': True,
            'image_url': 'https://example.com/cover.jpg',
            'amenity_ids': [self.amenity.id],
            'photo_urls': ['https://example.com/bed.jpg', 'https://example.com/desk.jpg'],
        }

    def sign_in(self, token=None):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {(token or self.token).key}')

    def test_owner_publish_edit_gallery_availability_delete_visible_to_student(self):
        self.sign_in()
        response = self.client.post('/api/owner/properties/', self.payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        pk = response.data['id']
        Property.objects.filter(pk=pk).update(moderation_status='approved')
        self.assertEqual(response.data['owner'], self.owner.id)
        self.assertEqual(len(response.data['photos']), 2)
        response = self.client.patch(f'/api/owner/properties/{pk}/', {
            'price': '5600.00', 'is_available': False,
            'photo_urls': ['https://example.com/new-photo.jpg'],
        }, format='json')
        self.assertEqual(response.status_code, 200)
        Property.objects.filter(pk=pk).update(moderation_status='approved')
        self.client.credentials()
        detail = self.client.get(f'/api/properties/{pk}/')
        self.assertEqual(detail.data['price'], '5600.00')
        self.assertEqual(len(detail.data['photos']), 1)
        self.assertFalse(detail.data['is_available'])
        self.assertEqual(self.client.get('/api/properties/?available=true').data, [])
        self.assertEqual(len(self.client.get('/api/properties/?search=Jaipur').data), 1)
        self.sign_in()
        self.assertEqual(self.client.delete(f'/api/owner/properties/{pk}/').status_code, 204)
        self.assertEqual(self.client.get(f'/api/properties/{pk}/').status_code, 404)

    def test_owner_isolation_and_public_writes_denied(self):
        self.sign_in()
        pk = self.client.post('/api/owner/properties/', self.payload, format='json').data['id']
        self.sign_in(self.other_token)
        self.assertEqual(self.client.get('/api/owner/properties/').data, [])
        self.assertEqual(self.client.patch(f'/api/owner/properties/{pk}/', {'price': '1.00'}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/owner/properties/{pk}/').status_code, 404)
        self.client.credentials()
        self.assertEqual(self.client.get('/api/owner/me/').status_code, 401)
        self.assertEqual(self.client.post('/api/properties/', self.payload, format='json').status_code, 405)
        self.assertEqual(self.client.post('/api/categories/', {'name': 'Bad'}, format='json').status_code, 405)

    def test_bad_rent_deposit_and_gallery_are_rejected(self):
        self.sign_in()
        for override in [{'price': '0'}, {'deposit': '-1'}, {'photo_urls': ['bad-link']},
                         {'photo_urls': ['https://example.com/a.jpg'] * 6}]:
            response = self.client.post('/api/owner/properties/', {**self.payload, **override}, format='json')
            self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(Property.objects.count(), 0)

    def test_saved_records_are_private(self):
        room = Property.objects.create(title='Test', price=1, location='Demo', category=self.category, description='Demo')
        saved = SavedProperty.objects.create(student=self.owner, property=room)
        self.assertEqual(self.client.get('/api/saved-properties/').status_code, 401)
        self.sign_in(self.other_token)
        self.assertEqual(self.client.get('/api/saved-properties/').data, [])
        self.assertEqual(self.client.delete(f'/api/saved-properties/{saved.pk}/').status_code, 404)
        self.assertTrue(SavedProperty.objects.filter(pk=saved.pk).exists())

    def test_invalid_public_filters(self):
        for query in ['min_price=NaN', 'max_price=-1', 'category=wrong', 'available=yes', 'ordering=title']:
            self.assertEqual(self.client.get('/api/properties/?' + query).status_code, 400)
