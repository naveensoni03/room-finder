from decimal import Decimal
from unittest.mock import Mock, patch
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase
from .models import Category, CommissionDeal, CommissionPayment, ContactUnlock, OwnerCommissionAgreement, OwnerProfile, Property, StudentProfile


@override_settings(RAZORPAY_KEY_ID='rzp_test_key', RAZORPAY_KEY_SECRET='rzp_test_secret')
class OwnerCommissionTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user('deal_student', password='test-password')
        StudentProfile.objects.create(user=self.student, email='deal-student@example.test', name='Student')
        self.owner = User.objects.create_user('deal_owner', password='test-password')
        OwnerProfile.objects.create(user=self.owner, phone='9876543222', display_name='Owner')
        self.category = Category.objects.create(name='PG', icon='home')
        self.room = Property.objects.create(owner=self.owner, title='Deal PG', location='Jaipur', price=Decimal('9000'), category=self.category, description='Room', moderation_status='approved')
        ContactUnlock.objects.create(user=self.student, property=self.room)
        OwnerCommissionAgreement.objects.create(user=self.owner)

    def owner_auth(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + Token.objects.create(user=self.owner).key)

    def student_auth(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + Token.objects.create(user=self.student).key)

    def test_only_first_student_deal_is_commissionable(self):
        self.student_auth()
        response = self.client.post('/api/student/deals/report/', {'property_id': self.room.pk, 'first_month_rent': '10000'}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['commission_amount'], '2000.00')
        other = Property.objects.create(owner=self.owner, title='Another PG', location='Jaipur', price=7000, category=self.category, description='Another', moderation_status='approved')
        ContactUnlock.objects.create(user=self.student, property=other)
        repeated = self.client.post('/api/student/deals/report/', {'property_id': other.pk, 'first_month_rent': '7000'}, format='json')
        self.assertEqual(repeated.status_code, 409)
        self.assertEqual(CommissionDeal.objects.filter(student=self.student).count(), 1)

    @patch('student_api.payments.payment_client')
    def test_owner_confirms_and_pays_agreed_first_month_commission(self, payment_client):
        deal = CommissionDeal.objects.create(owner=self.owner, student=self.student, property=self.room, first_month_rent=Decimal('10000'), commission_amount=Decimal('2000'))
        self.owner_auth()
        confirm = self.client.post(f'/api/owner/commission-deals/{deal.pk}/confirm/', {}, format='json')
        self.assertEqual(confirm.status_code, 200)
        provider = Mock()
        provider.order.create.return_value = {'id': 'order_commission'}
        provider.payment.fetch.return_value = {'order_id': 'order_commission', 'amount': 200000, 'status': 'captured'}
        payment_client.return_value = provider
        order = self.client.post(f'/api/owner/commission-deals/{deal.pk}/create-order/', {}, format='json')
        self.assertEqual(order.status_code, 201)
        self.assertEqual(order.data['amount'], 200000)
        verify = self.client.post(f'/api/owner/commission-deals/{deal.pk}/verify/', {'razorpay_order_id': 'order_commission', 'razorpay_payment_id': 'pay_commission', 'razorpay_signature': 'valid'}, format='json')
        self.assertEqual(verify.status_code, 200)
        deal.refresh_from_db()
        self.assertEqual(deal.status, 'paid')
        self.assertEqual(CommissionPayment.objects.get(deal=deal).status, 'paid')
