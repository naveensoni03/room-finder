import uuid
import razorpay
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.conf import settings
from rest_framework import status
from rest_framework.authentication import TokenAuthentication
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from .features import IsStudent
from .models import CommissionDeal, CommissionPayment, OwnerCommissionAgreement, OwnerProfile, ContactPurchase, ContactUnlock, ContactWallet, Property

CONTACT_PACKAGE_RUPEES = 50
CONTACT_PACKAGE_CREDITS = 5


class ContactPaymentThrottle(UserRateThrottle):
    scope = None
    rate = '10/hour'


def payment_client():
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return None
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


@api_view(['GET'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated, IsStudent])
def contact_wallet(request):
    wallet, _ = ContactWallet.objects.get_or_create(user=request.user)
    return Response({'credits': wallet.credits, 'package_credits': CONTACT_PACKAGE_CREDITS, 'package_price_rupees': CONTACT_PACKAGE_RUPEES, 'purchase_enabled': payment_client() is not None})


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated, IsStudent])
@throttle_classes([ContactPaymentThrottle])
def create_contact_order(request):
    client = payment_client()
    if client is None:
        return Response({'error': 'Payment setup is incomplete. No charge was made.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    try:
        order = client.order.create({
            'amount': CONTACT_PACKAGE_RUPEES * 100,
            'currency': 'INR',
            'receipt': f'contacts-{request.user.pk}-{uuid.uuid4().hex[:20]}',
            'notes': {'student_user_id': str(request.user.pk), 'contact_credits': str(CONTACT_PACKAGE_CREDITS)},
        })
        ContactPurchase.objects.create(
            user=request.user,
            razorpay_order_id=order['id'],
            amount_paise=CONTACT_PACKAGE_RUPEES * 100,
            credits=CONTACT_PACKAGE_CREDITS,
        )
        return Response({
            'order_id': order['id'], 'amount': CONTACT_PACKAGE_RUPEES * 100,
            'currency': 'INR', 'key_id': settings.RAZORPAY_KEY_ID,
            'credits': CONTACT_PACKAGE_CREDITS,
        }, status=status.HTTP_201_CREATED)
    except Exception:
        return Response({'error': 'Could not start payment. Please try again later; no contact credits were added.'}, status=status.HTTP_502_BAD_GATEWAY)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated, IsStudent])
@throttle_classes([ContactPaymentThrottle])
def verify_contact_payment(request):
    order_id = str(request.data.get('razorpay_order_id', ''))
    payment_id = str(request.data.get('razorpay_payment_id', ''))
    signature = str(request.data.get('razorpay_signature', ''))
    if not all((order_id, payment_id, signature)):
        return Response({'error': 'Payment verification details are incomplete.'}, status=status.HTTP_400_BAD_REQUEST)
    purchase = ContactPurchase.objects.filter(user=request.user, razorpay_order_id=order_id).first()
    if purchase is None:
        return Response({'error': 'Payment order not found for this account.'}, status=status.HTTP_404_NOT_FOUND)
    client = payment_client()
    if client is None:
        return Response({'error': 'Payment setup is incomplete.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    try:
        client.utility.verify_payment_signature({
            'razorpay_order_id': order_id,
            'razorpay_payment_id': payment_id,
            'razorpay_signature': signature,
        })
        provider_payment = client.payment.fetch(payment_id)
        if provider_payment.get('order_id') != order_id or int(provider_payment.get('amount', 0)) != purchase.amount_paise:
            return Response({'error': 'Payment details do not match this order.'}, status=status.HTTP_400_BAD_REQUEST)
        if provider_payment.get('status') == 'authorized':
            client.payment.capture(payment_id, purchase.amount_paise, {'currency': 'INR'})
            provider_payment = client.payment.fetch(payment_id)
        if provider_payment.get('status') != 'captured':
            return Response({'error': 'Payment is not captured yet. Contact credits were not added.'}, status=status.HTTP_409_CONFLICT)
    except Exception:
        return Response({'error': 'Payment could not be verified. Contact credits were not added.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            locked = ContactPurchase.objects.select_for_update().get(pk=purchase.pk, user=request.user)
            if locked.status == 'paid':
                if locked.razorpay_payment_id != payment_id:
                    return Response({'error': 'This order was already completed with another payment.'}, status=status.HTTP_409_CONFLICT)
            elif locked.status != 'pending':
                return Response({'error': 'This order is no longer payable.'}, status=status.HTTP_409_CONFLICT)
            else:
                locked.razorpay_payment_id = payment_id
                locked.status = 'paid'
                locked.paid_at = timezone.now()
                locked.credits_granted = True
                locked.save(update_fields=('razorpay_payment_id', 'status', 'paid_at', 'credits_granted'))
                wallet, _ = ContactWallet.objects.get_or_create(user=request.user)
                wallet = ContactWallet.objects.select_for_update().get(pk=wallet.pk)
                wallet.credits += locked.credits
                wallet.save(update_fields=('credits', 'updated_at'))
            wallet, _ = ContactWallet.objects.get_or_create(user=request.user)
            return Response({'success': True, 'credits_added': locked.credits, 'credits': wallet.credits})
    except (ContactPurchase.DoesNotExist, IntegrityError):
        return Response({'error': 'Payment was received but credit update needs support review.'}, status=status.HTTP_409_CONFLICT)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated, IsStudent])
@throttle_classes([ContactPaymentThrottle])
def unlock_owner_contact(request, property_id):
    try:
        with transaction.atomic():
            property_obj = Property.objects.select_for_update(of=('self',)).select_related('owner__owner_profile').get(
                pk=property_id, moderation_status='approved', is_available=True,
                owner__isnull=False, owner__owner_profile__isnull=False, source_url='',
            )
            owner_profile = property_obj.owner.owner_profile
            if not owner_profile.phone:
                return Response({'error': 'Owner contact is not available for this listing.'}, status=status.HTTP_404_NOT_FOUND)
            existing = ContactUnlock.objects.filter(user=request.user, property=property_obj).first()
            if existing:
                wallet, _ = ContactWallet.objects.get_or_create(user=request.user)
                return Response({'contact': owner_profile.phone, 'credits': wallet.credits, 'already_unlocked': True})
            wallet, _ = ContactWallet.objects.get_or_create(user=request.user)
            wallet = ContactWallet.objects.select_for_update().get(pk=wallet.pk)
            if wallet.credits < 1:
                return Response({'error': 'No contact credits left. Buy the Rs. 50 package for 5 contacts.', 'credits': 0}, status=status.HTTP_402_PAYMENT_REQUIRED)
            wallet.credits -= 1
            wallet.save(update_fields=('credits', 'updated_at'))
            ContactUnlock.objects.create(user=request.user, property=property_obj)
            return Response({'contact': owner_profile.phone, 'credits': wallet.credits, 'already_unlocked': False})
    except Property.DoesNotExist:
        return Response({'error': 'This listing does not have a direct owner contact.'}, status=status.HTTP_404_NOT_FOUND)
    except IntegrityError:
        unlock = ContactUnlock.objects.filter(user=request.user, property_id=property_id).first()
        if unlock:
            profile = unlock.property.owner.owner_profile
            wallet = ContactWallet.objects.filter(user=request.user).first()
            return Response({'contact': profile.phone, 'credits': wallet.credits if wallet else 0, 'already_unlocked': True})
        return Response({'error': 'Could not unlock this contact. Please try again.'}, status=status.HTTP_409_CONFLICT)
import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.conf import settings
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.throttling import UserRateThrottle
from .features import IsStudent

COMMISSION_TERMS_VERSION = '2026-12-v1'


@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def owner_commission_agreement(request):
    if not OwnerProfile.objects.filter(user=request.user).exists():
        return Response({'error': 'Owner account required.'}, status=status.HTTP_403_FORBIDDEN)
    agreement = OwnerCommissionAgreement.objects.filter(user=request.user).first()
    if request.method == 'GET':
        return Response({'accepted': bool(agreement and agreement.version == COMMISSION_TERMS_VERSION), 'version': COMMISSION_TERMS_VERSION})
    if agreement and agreement.version == COMMISSION_TERMS_VERSION:
        return Response({'accepted': True, 'version': agreement.version})
    OwnerCommissionAgreement.objects.update_or_create(user=request.user, defaults={'version': COMMISSION_TERMS_VERSION, 'accepted_at': timezone.now()})
    return Response({'accepted': True, 'version': COMMISSION_TERMS_VERSION}, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated, IsStudent])
@throttle_classes([ContactPaymentThrottle])
def report_first_deal(request):
    try:
        property_id = int(request.data.get('property_id'))
        rent = Decimal(str(request.data.get('first_month_rent', '')))
        if not rent.is_finite() or rent <= 0 or rent > Decimal('10000000'):
            raise InvalidOperation
    except (TypeError, ValueError, InvalidOperation):
        return Response({'error': 'Enter the agreed first-month rent.'}, status=status.HTTP_400_BAD_REQUEST)
    property_obj = Property.objects.filter(pk=property_id, moderation_status='approved', owner__isnull=False, source_url='').select_related('owner').first()
    if property_obj is None:
        return Response({'error': 'Direct owner listing not found.'}, status=status.HTTP_404_NOT_FOUND)
    if not ContactUnlock.objects.filter(user=request.user, property=property_obj).exists():
        return Response({'error': 'Unlock this owner contact before reporting a booking.'}, status=status.HTTP_403_FORBIDDEN)
    if not OwnerCommissionAgreement.objects.filter(user=property_obj.owner, version=COMMISSION_TERMS_VERSION).exists():
        return Response({'error': 'Owner has not accepted the commission terms; no commission is recorded.'}, status=status.HTTP_409_CONFLICT)
    commission = (rent * Decimal('0.20')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    existing_deal = CommissionDeal.objects.filter(student=request.user).first()
    if existing_deal:
        if existing_deal.property_id != property_obj.pk:
            return Response({'error': 'RoomFinder commission applies only to your first reported booking.'}, status=status.HTTP_409_CONFLICT)
        deal, created = existing_deal, False
    else:
        try:
            with transaction.atomic():
                deal = CommissionDeal.objects.create(
                    student=request.user, property=property_obj, owner=property_obj.owner,
                    first_month_rent=rent, commission_amount=commission,
                )
            created = True
        except IntegrityError:
            deal = CommissionDeal.objects.filter(student=request.user).first()
            if deal is None or deal.property_id != property_obj.pk:
                return Response({'error': 'RoomFinder commission applies only to your first reported booking.'}, status=status.HTTP_409_CONFLICT)
            created = False
    return Response({'id': deal.pk, 'status': deal.status, 'first_month_rent': str(deal.first_month_rent), 'commission_amount': str(deal.commission_amount), 'created': created}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['GET'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def owner_commission_deals(request):
    if not OwnerProfile.objects.filter(user=request.user).exists():
        return Response({'error': 'Owner account required.'}, status=status.HTTP_403_FORBIDDEN)
    deals = CommissionDeal.objects.filter(owner=request.user).select_related('property', 'student__student_profile').order_by('-created_at')
    return Response([{'id': deal.pk, 'property_title': deal.property.title, 'student_name': getattr(getattr(deal.student, 'student_profile', None), 'name', 'Student'), 'first_month_rent': str(deal.first_month_rent), 'commission_amount': str(deal.commission_amount), 'status': deal.status} for deal in deals])


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@throttle_classes([ContactPaymentThrottle])
def owner_confirm_commission_deal(request, deal_id):
    if not OwnerProfile.objects.filter(user=request.user).exists():
        return Response({'error': 'Owner account required.'}, status=status.HTTP_403_FORBIDDEN)
    if not OwnerCommissionAgreement.objects.filter(user=request.user, version=COMMISSION_TERMS_VERSION).exists():
        return Response({'error': 'Accept the commission terms first.'}, status=status.HTTP_409_CONFLICT)
    try:
        with transaction.atomic():
            deal = CommissionDeal.objects.select_for_update().get(pk=deal_id, owner=request.user, status='reported')
            deal.status = 'confirmed'
            deal.confirmed_at = timezone.now()
            deal.save(update_fields=('status', 'confirmed_at'))
            return Response({'id': deal.pk, 'status': deal.status, 'commission_amount': str(deal.commission_amount)})
    except CommissionDeal.DoesNotExist:
        return Response({'error': 'Deal not found or already reviewed.'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@throttle_classes([ContactPaymentThrottle])
def create_commission_order(request, deal_id):
    if not OwnerProfile.objects.filter(user=request.user).exists():
        return Response({'error': 'Owner account required.'}, status=status.HTTP_403_FORBIDDEN)
    if not OwnerCommissionAgreement.objects.filter(user=request.user, version=COMMISSION_TERMS_VERSION).exists():
        return Response({'error': 'Accept the commission terms first.'}, status=status.HTTP_409_CONFLICT)
    deal = CommissionDeal.objects.filter(pk=deal_id, owner=request.user, status='confirmed').first()
    if deal is None:
        return Response({'error': 'Only confirmed deals can be paid.'}, status=status.HTTP_409_CONFLICT)
    client = payment_client()
    if client is None:
        return Response({'error': 'Payment setup is incomplete.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    if CommissionPayment.objects.filter(deal=deal, status='paid').exists():
        return Response({'error': 'This commission is already paid.'}, status=status.HTTP_409_CONFLICT)
    amount_paise = int((deal.commission_amount * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    try:
        order = client.order.create({'amount': amount_paise, 'currency': 'INR', 'receipt': f'commission-{deal.pk}-{uuid.uuid4().hex[:16]}', 'notes': {'deal_id': str(deal.pk), 'owner_user_id': str(request.user.pk)}})
        payment, _ = CommissionPayment.objects.update_or_create(deal=deal, defaults={'owner': request.user, 'razorpay_order_id': order['id'], 'amount_paise': amount_paise, 'status': 'pending', 'razorpay_payment_id': None, 'paid_at': None})
        return Response({'order_id': payment.razorpay_order_id, 'amount': amount_paise, 'currency': 'INR', 'key_id': settings.RAZORPAY_KEY_ID}, status=status.HTTP_201_CREATED)
    except Exception:
        return Response({'error': 'Could not start the commission payment.'}, status=status.HTTP_502_BAD_GATEWAY)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@throttle_classes([ContactPaymentThrottle])
def verify_commission_payment(request, deal_id):
    if not OwnerProfile.objects.filter(user=request.user).exists():
        return Response({'error': 'Owner account required.'}, status=status.HTTP_403_FORBIDDEN)
    order_id = str(request.data.get('razorpay_order_id', ''))
    payment_id = str(request.data.get('razorpay_payment_id', ''))
    signature = str(request.data.get('razorpay_signature', ''))
    payment = CommissionPayment.objects.filter(deal_id=deal_id, deal__owner=request.user, razorpay_order_id=order_id, status='pending').select_related('deal').first()
    if payment is None:
        return Response({'error': 'Pending commission order not found.'}, status=status.HTTP_404_NOT_FOUND)
    client = payment_client()
    if client is None:
        return Response({'error': 'Payment setup is incomplete.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    try:
        client.utility.verify_payment_signature({'razorpay_order_id': order_id, 'razorpay_payment_id': payment_id, 'razorpay_signature': signature})
        provider_payment = client.payment.fetch(payment_id)
        if provider_payment.get('order_id') != order_id or int(provider_payment.get('amount', 0)) != payment.amount_paise:
            return Response({'error': 'Payment details do not match.'}, status=status.HTTP_400_BAD_REQUEST)
        if provider_payment.get('status') == 'authorized':
            client.payment.capture(payment_id, payment.amount_paise, {'currency': 'INR'})
            provider_payment = client.payment.fetch(payment_id)
        if provider_payment.get('status') != 'captured':
            return Response({'error': 'Commission payment is not captured yet.'}, status=status.HTTP_409_CONFLICT)
    except Exception:
        return Response({'error': 'Commission payment could not be verified.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        with transaction.atomic():
            locked = CommissionPayment.objects.select_for_update().select_related('deal').get(pk=payment.pk, owner=request.user)
            if locked.status == 'paid':
                return Response({'success': True, 'status': 'paid', 'already_paid': True})
            locked.status = 'paid'
            locked.razorpay_payment_id = payment_id
            locked.paid_at = timezone.now()
            locked.save(update_fields=('status', 'razorpay_payment_id', 'paid_at'))
            deal = CommissionDeal.objects.select_for_update().get(pk=locked.deal_id, owner=request.user)
            deal.status = 'paid'
            deal.paid_at = timezone.now()
            deal.save(update_fields=('status', 'paid_at'))
            return Response({'success': True, 'status': 'paid'})
    except IntegrityError:
        return Response({'error': 'Payment needs support review.'}, status=status.HTTP_409_CONFLICT)
