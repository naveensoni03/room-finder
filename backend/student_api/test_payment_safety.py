from django.test import override_settings
from rest_framework.test import APITestCase


@override_settings(RAZORPAY_KEY_ID='test_key', RAZORPAY_KEY_SECRET='test_secret')
class LegacyPaymentsDisabledTests(APITestCase):
    def test_legacy_order_cannot_create_a_charge_even_with_keys(self):
        response = self.client.post('/api/create-order/', {'amount': 29}, format='json')
        self.assertEqual(response.status_code, 503)
        self.assertFalse(response.data['success'])

    def test_legacy_verify_never_returns_an_unverified_contact(self):
        response = self.client.post('/api/verify-payment/', {
            'razorpay_order_id': 'order_test', 'razorpay_payment_id': 'pay_test',
            'razorpay_signature': 'invalid', 'property_id': 1,
        }, format='json')
        self.assertEqual(response.status_code, 503)
        self.assertNotIn('unlocked_contact', response.data)
