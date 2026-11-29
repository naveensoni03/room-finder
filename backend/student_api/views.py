import razorpay
from django.conf import settings
from rest_framework import viewsets, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Q
from decimal import Decimal, InvalidOperation
from rest_framework.exceptions import ValidationError
from .models import Category, Amenity, Property, SavedProperty
from .serializers import CategorySerializer, AmenitySerializer, PropertySerializer, SavedPropertySerializer
from .models import UserProfile
from .serializers import UserProfileSerializer

# --- TUMHARE EXISTING VIEWSETS ---

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

class AmenityViewSet(viewsets.ModelViewSet):
    queryset = Amenity.objects.all()
    serializer_class = AmenitySerializer

class PropertyViewSet(viewsets.ModelViewSet):
    queryset = Property.objects.select_related('category').prefetch_related('amenities').all()
    serializer_class = PropertySerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params
        query = params.get('search', '').strip()
        if query:
            queryset = queryset.filter(Q(title__icontains=query) | Q(location__icontains=query) | Q(description__icontains=query))
        for parameter, lookup in [('min_price', 'price__gte'), ('max_price', 'price__lte')]:
            value = params.get(parameter)
            if value is not None:
                try:
                    amount = Decimal(value)
                    if not amount.is_finite() or amount < 0:
                        raise InvalidOperation
                except InvalidOperation:
                    raise ValidationError({parameter: 'Enter a non-negative price.'})
                queryset = queryset.filter(**{lookup: amount})
        category = params.get('category')
        if category:
            if not category.isdecimal():
                raise ValidationError({'category': 'Enter a category ID.'})
            queryset = queryset.filter(category_id=category)
        available = params.get('available')
        if available is not None:
            if available not in ('true', 'false'):
                raise ValidationError({'available': 'Use true or false.'})
            queryset = queryset.filter(is_available=available == 'true')
        ordering = params.get('ordering', '-created_at')
        if ordering not in ('price', '-price', '-rating', '-created_at'):
            raise ValidationError({'ordering': 'Unsupported sorting option.'})
        return queryset.order_by(ordering, 'id')

class SavedPropertyViewSet(viewsets.ModelViewSet):
    queryset = SavedProperty.objects.all()
    serializer_class = SavedPropertySerializer

# --- NAYA: RAZORPAY PAYMENT ENGINE ---

# Razorpay Client Setup
client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))

@api_view(['POST'])
def create_payment_order(request):
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return Response({'success': False, 'error': 'Online payments are not configured yet.'}, status=503)
    try:
        amount = int(request.data.get('amount', 29))
        if amount not in (29, 69):
            return Response({'success': False, 'error': 'Invalid contact plan.'}, status=400)
        # Razorpay amount paise (paise) mein leta hai, isliye amount * 100
        order_amount = amount * 100 
        
        razorpay_order = client.order.create(dict(
            amount=order_amount,
            currency='INR',
            payment_capture='1' # Automatic capture
        ))
        
        return Response({
            'success': True,
            'order_id': razorpay_order['id'],
            'amount': amount
        })
    except Exception as e:
        return Response({'success': False, 'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def verify_payment_and_unlock(request):
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return Response({'success': False, 'error': 'Online payments are not configured yet.'}, status=503)
    try:
        # Frontend se payment success hone par ye details aayengi
        razorpay_payment_id = request.data.get('razorpay_payment_id')
        razorpay_order_id = request.data.get('razorpay_order_id')
        razorpay_signature = request.data.get('razorpay_signature')
        property_id = request.data.get('property_id')

        # Asli payment verify karo
        params_dict = {
            'razorpay_order_id': razorpay_order_id,
            'razorpay_payment_id': razorpay_payment_id,
            'razorpay_signature': razorpay_signature
        }
        
        client.utility.verify_payment_signature(params_dict)

        # Database se Owner ka real number nikalo
        property_obj = Property.objects.get(id=property_id)
        
        # Agar tumhare model mein owner_contact field hai, toh wo fetch hoga, warna default
        owner_contact = getattr(property_obj, 'owner_contact', '+91 9876543210') 

        return Response({
            'success': True,
            'message': 'Payment successful! Contact Unlocked.',
            'unlocked_contact': owner_contact
        })

    except Exception as e:
        return Response({'success': False, 'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)






@api_view(['GET', 'PUT'])
def user_profile_view(request):
    # get_or_create automatically profile bana dega agar exist nahi karti
    profile, created = UserProfile.objects.get_or_create(
        id=1, 
        defaults={'name': 'Naveen Soni', 'email': 'softwareengineer@example.com'}
    )

    if request.method == 'GET':
        serializer = UserProfileSerializer(profile)
        return Response(serializer.data)

    elif request.method == 'PUT':
        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response({'success': True, 'data': serializer.data})
        return Response({'success': False, 'errors': serializer.errors}, status=400)
