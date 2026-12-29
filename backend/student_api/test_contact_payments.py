from decimal import Decimal
from unittest.mock import Mock, patch
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import Category, ContactPurchase, ContactUnlock, ContactWallet, OwnerProfile, Property


@override_settings(RAZORPAY_KEY_ID='rzp_test_key', RAZORPAY_KEY_SECRET='rzp_test_secret')
class ContactPaymentTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user('contact_student', password='test-password')
        from .models import StudentProfile
        StudentProfile.objects.create(user=self.student, email='contact-student@example.test', name='Student')
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + Token.objects.create(user=self.student).key)

    @patch('student_api.payments.payment_client')
    def test_order_is_fixed_at_fifty_rupees_and_five_credits(self, payment_client):
        provider = Mock()
        provider.order.create.return_value = {'id': 'order_contact_1'}
        payment_client.return_value = provider
        response = self.client.post('/api/student/contact-purchases/create-order/', {'amount': 1}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['amount'], 5000)
        self.assertEqual(response.data['credits'], 5)
        purchase = ContactPurchase.objects.get(razorpay_order_id='order_contact_1')
        self.assertEqual((purchase.amount_paise, purchase.credits), (5000, 5))

    @patch('student_api.payments.payment_client')
    def test_verified_captured_payment_grants_five_credits_once(self, payment_client):
        purchase = ContactPurchase.objects.create(user=self.student, razorpay_order_id='order_contact_2')
        provider = Mock()
        provider.payment.fetch.return_value = {'order_id': purchase.razorpay_order_id, 'amount': 5000, 'status': 'captured'}
        payment_client.return_value = provider
        payload = {'razorpay_order_id': purchase.razorpay_order_id, 'razorpay_payment_id': 'pay_contact_2', 'razorpay_signature': 'valid'}
        first = self.client.post('/api/student/contact-purchases/verify/', payload, format='json')
        second = self.client.post('/api/student/contact-purchases/verify/', payload, format='json')
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(ContactWallet.objects.get(user=self.student).credits, 5)
        provider.utility.verify_payment_signature.assert_called()

    def test_other_student_cannot_verify_an_order(self):
        other = User.objects.create_user('other_student', password='test-password')
        from .models import StudentProfile
        StudentProfile.objects.create(user=other, email='other-contact@example.test', name='Other')
        purchase = ContactPurchase.objects.create(user=self.student, razorpay_order_id='order_private')
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + Token.objects.create(user=other).key)
        response = self.client.post('/api/student/contact-purchases/verify/', {
            'razorpay_order_id': purchase.razorpay_order_id,
            'razorpay_payment_id': 'pay_private', 'razorpay_signature': 'valid',
        }, format='json')
        self.assertEqual(response.status_code, 404)

    def test_owner_contact_consumes_credit_only_once(self):
        owner = User.objects.create_user('contact_owner', password='test-password')
        OwnerProfile.objects.create(user=owner, phone='9876543210', display_name='Owner')
        category = Category.objects.create(name='PG', icon='home')
        property_obj = Property.objects.create(
            owner=owner, title='Direct PG', location='Jaipur', price=Decimal('8000'),
            category=category, description='Room', moderation_status='approved', is_available=True,
        )
        ContactWallet.objects.create(user=self.student, credits=2)
        first = self.client.post(f'/api/student/contacts/{property_obj.pk}/unlock/', {}, format='json')
        second = self.client.post(f'/api/student/contacts/{property_obj.pk}/unlock/', {}, format='json')
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data['contact'], '9876543210')
        self.assertEqual(second.data['already_unlocked'], True)
        self.assertEqual(ContactWallet.objects.get(user=self.student).credits, 1)
        self.assertEqual(ContactUnlock.objects.filter(user=self.student, property=property_obj).count(), 1)

    def test_public_source_listing_does_not_reveal_contact(self):
        owner = User.objects.create_user('source_owner', password='test-password')
        OwnerProfile.objects.create(user=owner, phone='9876543211', display_name='Owner')
        category = Category.objects.create(name='Hostel', icon='home')
        property_obj = Property.objects.create(
            owner=owner, title='Source listing', location='Indore', price=Decimal('5000'),
            category=category, description='Room', moderation_status='approved', is_available=True,
            source_url='https://example.test/listing',
        )
        ContactWallet.objects.create(user=self.student, credits=2)
        response = self.client.post(f'/api/student/contacts/{property_obj.pk}/unlock/', {}, format='json')
        self.assertEqual(response.status_code, 404)
        self.assertEqual(ContactWallet.objects.get(user=self.student).credits, 2)

    def test_listing_without_owner_does_not_offer_contact_unlock(self):
        category = Category.objects.create(name='Demo', icon='home')
        property_obj = Property.objects.create(
            title='Ownerless demo', location='Jaipur', price=Decimal('5000'),
            category=category, description='Fictional room',
            moderation_status='approved', is_available=True,
        )
        ContactWallet.objects.create(user=self.student, credits=2)

        response = self.client.post(f'/api/student/contacts/{property_obj.pk}/unlock/', {}, format='json')

        self.assertEqual(response.status_code, 404)
        self.assertEqual(ContactWallet.objects.get(user=self.student).credits, 2)

    def test_owner_without_profile_returns_not_found_instead_of_server_error(self):
        owner = User.objects.create_user('profileless_owner', password='test-password')
        category = Category.objects.create(name='PG', icon='home')
        property_obj = Property.objects.create(
            owner=owner, title='Profileless listing', location='Jaipur', price=Decimal('6000'),
            category=category, description='Room', moderation_status='approved', is_available=True,
        )
        ContactWallet.objects.create(user=self.student, credits=2)

        response = self.client.post(f'/api/student/contacts/{property_obj.pk}/unlock/', {}, format='json')

        self.assertEqual(response.status_code, 404)
        self.assertEqual(ContactWallet.objects.get(user=self.student).credits, 2)
