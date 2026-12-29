import io
from datetime import timedelta
from PIL import Image
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase
from .models import Category, Property, OwnerProfile, StudentProfile, UploadedPhoto, VisitRequest, VisitSlot, ListingReport


class FeatureTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='owner_feature', password='owner-test-password')
        OwnerProfile.objects.create(user=self.owner, phone='9001112233', display_name='Owner')
        self.owner_token = Token.objects.create(user=self.owner)
        self.other_owner = User.objects.create_user(username='other_owner')
        OwnerProfile.objects.create(user=self.other_owner, phone='9001112244', display_name='Other Owner')
        self.other_owner_token = Token.objects.create(user=self.other_owner)
        self.student = User.objects.create_user(username='student_feature', password='student-test-password')
        StudentProfile.objects.create(user=self.student, name='Student', email='student@example.test')
        self.student_token = Token.objects.create(user=self.student)
        self.other = User.objects.create_user(username='student_other')
        StudentProfile.objects.create(user=self.other, name='Other', email='other@example.test')
        self.other_token = Token.objects.create(user=self.other)
        self.category = Category.objects.create(name='Room', icon='home')
        self.room = Property.objects.create(owner=self.owner, title='Room for visits', price=5000, location='Jaipur', category=self.category, description='A room', moderation_status='approved', latitude='26.912400', longitude='75.787300', furnished=True, meals_included=True, sharing='double', college_name='Demo College', college_distance_km='1.50')

    def auth(self, token):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token.key)

    def test_student_signup_login_private_profile_and_token_logout(self):
        self.assertEqual(self.client.get('/api/profile/').status_code, 401)
        registration = self.client.post('/api/student/register/', {'name': 'New student', 'email': 'new@example.test', 'password': 'Student-test-pass!27'})
        self.assertEqual(registration.status_code, 201, registration.data)
        duplicate = self.client.post('/api/student/register/', {'name': 'New', 'email': 'NEW@example.test', 'password': 'Student-test-pass!27'})
        self.assertEqual(duplicate.status_code, 400)
        self.auth(self.student_token)
        profile = self.client.put('/api/student/profile/', {'name': 'Private Name', 'phone': '9001234567', 'bio': 'Private bio'}, format='json')
        self.assertEqual(profile.status_code, 200, profile.data)
        self.assertEqual(self.client.put('/api/profile/', {'phone': 'bad'}, format='json').status_code, 400)
        self.auth(self.other_token)
        self.assertEqual(self.client.get('/api/profile/').data['name'], 'Other')
        self.auth(self.owner_token)
        self.assertEqual(self.client.get('/api/student/profile/').status_code, 403)
        self.auth(self.student_token)
        self.assertEqual(self.client.post('/api/student/logout/').status_code, 200)
        self.assertEqual(self.client.get('/api/profile/').status_code, 401)
        self.client.credentials()
        login = self.client.post('/api/student/login/', {'email': 'STUDENT@example.test', 'password': 'student-test-password'})
        self.assertEqual(login.status_code, 200, login.data)

    def test_wishlist_is_account_scoped_and_idempotent(self):
        self.auth(self.student_token)
        for _ in range(2):
            response = self.client.post('/api/saved-properties/', {'property_id': self.room.id}, format='json')
            self.assertEqual(response.status_code, 201, response.data)
        records = self.client.get('/api/saved-properties/').data
        self.assertEqual(len(records), 1)
        self.auth(self.other_token)
        self.assertEqual(self.client.get('/api/saved-properties/').data, [])
        self.assertEqual(self.client.delete(f"/api/saved-properties/{records[0]['id']}/").status_code, 404)

    def test_visits_private_owner_acceptance_student_cancellation(self):
        self.auth(self.student_token)
        slot = VisitSlot.objects.create(property=self.room, scheduled_at=timezone.now() + timedelta(days=2))
        payload = {'property': self.room.id, 'slot_id': slot.id, 'message': 'After college'}
        response = self.client.post('/api/student/visits/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        pk = response.data['id']
        self.assertEqual(self.client.post('/api/student/visits/', payload, format='json').status_code, 400)
        self.auth(self.other_token)
        self.assertEqual(self.client.get('/api/student/visits/').data, [])
        self.assertEqual(self.client.patch(f'/api/student/visits/{pk}/', {'status': 'cancelled'}, format='json').status_code, 404)
        self.auth(self.other_owner_token)
        self.assertEqual(self.client.get('/api/owner/visits/').data, [])
        self.assertEqual(self.client.patch(f'/api/owner/visits/{pk}/', {'status': 'accepted'}, format='json').status_code, 404)
        self.auth(self.owner_token)
        accepted = self.client.patch(f'/api/owner/visits/{pk}/', {'status': 'accepted', 'owner_reply': 'Welcome'}, format='json')
        self.assertEqual(accepted.status_code, 200, accepted.data)
        self.auth(self.student_token)
        visit = self.client.get('/api/student/visits/').data[0]
        self.assertEqual(visit['status'], 'accepted')
        self.assertEqual(visit['owner_reply'], 'Welcome')
        self.assertEqual(self.client.patch(f'/api/student/visits/{pk}/', {'status': 'accepted'}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/student/visits/{pk}/', {'status': 'cancelled'}, format='json').status_code, 200)
        self.assertEqual(VisitRequest.objects.get(pk=pk).status, 'cancelled')

    def test_visit_rejects_past_date_and_unavailable_rooms(self):
        self.auth(self.student_token)
        past_slot = VisitSlot.objects.create(property=self.room, scheduled_at=timezone.now() - timedelta(days=1))
        payload = {'property': self.room.id, 'slot_id': past_slot.id}
        self.assertEqual(self.client.post('/api/student/visits/', payload, format='json').status_code, 400)
        self.room.is_available = False; self.room.save()
        future_slot = VisitSlot.objects.create(property=self.room, scheduled_at=timezone.now() + timedelta(days=1))
        payload['slot_id'] = future_slot.id
        self.assertEqual(self.client.post('/api/student/visits/', payload, format='json').status_code, 400)

    def test_owner_photo_upload_checks_image_and_persists_jpeg(self):
        self.auth(self.student_token)
        self.assertEqual(self.client.post('/api/owner/photos/', {}, format='multipart').status_code, 403)
        self.auth(self.owner_token)
        bad = SimpleUploadedFile('bad.jpg', b'<html>not an image</html>', content_type='image/jpeg')
        self.assertEqual(self.client.post('/api/owner/photos/', {'photo': bad}, format='multipart').status_code, 400)
        buffer = io.BytesIO(); Image.new('RGB', (80, 60), color='blue').save(buffer, format='PNG')
        photo = SimpleUploadedFile('room.png', buffer.getvalue(), content_type='image/png')
        uploaded = self.client.post('/api/owner/photos/', {'photo': photo}, format='multipart')
        self.assertEqual(uploaded.status_code, 201, uploaded.data)
        self.assertEqual(UploadedPhoto.objects.count(), 1)
        self.client.credentials()
        path = uploaded.data['image_url'].split('testserver')[1]
        response = self.client.get(path)
        self.assertEqual(response['Content-Type'], 'image/jpeg')
        self.assertEqual(Image.open(io.BytesIO(response.content)).format, 'JPEG')

    def test_moderation_gate_and_verification_cannot_be_self_approved(self):
        self.auth(self.owner_token)
        response = self.client.post('/api/owner/properties/', {'title': 'Pending', 'price': 6000, 'location': 'Jaipur', 'category': self.category.id, 'description': 'New listing'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        pk = response.data['id']
        self.assertEqual(response.data['moderation_status'], 'pending')
        self.assertEqual(self.client.get(f'/api/properties/{pk}/').status_code, 404)
        Property.objects.filter(pk=pk).update(moderation_status='approved')
        self.assertEqual(self.client.get(f'/api/properties/{pk}/').status_code, 200)
        self.client.patch(f'/api/owner/properties/{pk}/', {'title': 'Edited', 'moderation_status': 'approved'}, format='json')
        self.assertEqual(self.client.get(f'/api/properties/{pk}/').status_code, 404)
        response = self.client.post('/api/owner/verification/', {'business_name': 'Test Owner', 'business_address': 'Complete property address, Jaipur', 'verification_status': 'approved'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['verification_status'], 'pending')
        self.assertFalse(self.client.get(f'/api/properties/{self.room.pk}/').data['owner_verified'])
        OwnerProfile.objects.filter(user=self.owner).update(verification_status='approved')
        self.assertTrue(self.client.get(f'/api/properties/{self.room.pk}/').data['owner_verified'])

    def test_reports_private_and_duplicate_open_reports_rejected(self):
        self.auth(self.student_token)
        payload = {'property': self.room.pk, 'reason': 'photos', 'details': 'Photo appears incorrect.'}
        response = self.client.post('/api/student/reports/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.client.post('/api/student/reports/', payload, format='json').status_code, 400)
        self.auth(self.other_token)
        self.assertEqual(self.client.get('/api/student/reports/').data, [])
        self.auth(self.owner_token)
        self.assertEqual(self.client.get('/api/student/reports/').status_code, 403)
        self.assertEqual(ListingReport.objects.count(), 1)

    def test_advanced_filters_and_geographic_radius(self):
        response = self.client.get('/api/properties/?furnished=true&meals_included=true&sharing=double&college=Demo&max_college_distance=2&max_price=6000')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(self.client.get('/api/properties/?max_college_distance=1').data, [])
        near = self.client.get('/api/properties/?latitude=26.9124&longitude=75.7873&radius_km=5&ordering=distance_km')
        self.assertEqual(near.status_code, 200, near.data)
        self.assertEqual(len(near.data), 1)
        self.assertLess(near.data[0]['distance_km'], 0.1)
        self.assertEqual(self.client.get('/api/properties/?latitude=0&longitude=0&radius_km=5').data, [])
        for query in ['latitude=NaN&longitude=0', 'furnished=yes', 'sharing=bad', 'max_college_distance=NaN', 'latitude=1']:
            self.assertEqual(self.client.get('/api/properties/?' + query).status_code, 400)
