import re
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from django.db.models import Q, Value, FloatField, Count
from django.db.models.functions import ACos, Cos, Sin, Radians, Least, Greatest, Cast
from decimal import Decimal, InvalidOperation
from rest_framework.exceptions import ValidationError
from .models import Category, Amenity, OwnerProfile, Property, SavedProperty
from .serializers import CategorySerializer, AmenitySerializer, OwnerPropertySerializer, PropertySerializer, SavedPropertySerializer
from .models import UserProfile
from .serializers import UserProfileSerializer

# --- TUMHARE EXISTING VIEWSETS ---

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

class AmenityViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Amenity.objects.all()
    serializer_class = AmenitySerializer

class PropertyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Property.objects.select_related('category', 'owner__owner_profile').prefetch_related('amenities', 'photos').filter(moderation_status='approved').annotate(open_reports_count=Count('listingreport', filter=Q(listingreport__status='open')))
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
        for parameter in ('furnished', 'meals_included'):
            value = params.get(parameter)
            if value is not None:
                if value not in ('true', 'false'):
                    raise ValidationError({parameter: 'Use true or false.'})
                queryset = queryset.filter(**{parameter: value == 'true'})
        if params.get('sharing'):
            if params['sharing'] not in ('single', 'double', 'triple', 'shared'):
                raise ValidationError({'sharing': 'Invalid sharing option.'})
            queryset = queryset.filter(sharing=params['sharing'])
        if params.get('college'):
            queryset = queryset.filter(college_name__icontains=params['college'].strip())
        if params.get('max_college_distance'):
            try:
                distance = Decimal(params['max_college_distance'])
                if not distance.is_finite() or distance < 0:
                    raise InvalidOperation
            except InvalidOperation:
                raise ValidationError({'max_college_distance': 'Enter a non-negative distance.'})
            queryset = queryset.filter(college_distance_km__lte=distance)
        has_location = 'latitude' in params or 'longitude' in params
        if has_location:
            try:
                lat, lon = float(params['latitude']), float(params['longitude'])
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    raise ValueError
                radius = float(params.get('radius_km', '25'))
                if not 0 < radius <= 500:
                    raise ValueError
            except (KeyError, ValueError):
                raise ValidationError({'location': 'Provide valid latitude, longitude and radius (0–500 km).'})
            dot = Sin(Radians(Value(lat))) * Sin(Radians(Cast('latitude', FloatField()))) + Cos(Radians(Value(lat))) * Cos(Radians(Cast('latitude', FloatField()))) * Cos(Radians(Cast('longitude', FloatField())) - Radians(Value(lon)))
            queryset = queryset.exclude(latitude=None).exclude(longitude=None).annotate(distance_km=Value(6371.0) * ACos(Least(Value(1.0), Greatest(Value(-1.0), dot)))).filter(distance_km__lte=radius)
        ordering = params.get('ordering', '-created_at')
        if ordering not in ('price', '-price', '-rating', '-created_at', 'distance_km') or (ordering == 'distance_km' and not has_location):
            raise ValidationError({'ordering': 'Unsupported sorting option.'})
        return queryset.order_by(ordering, 'id')

class SavedPropertyViewSet(viewsets.ModelViewSet):
    queryset = SavedProperty.objects.all()
    serializer_class = SavedPropertySerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return SavedProperty.objects.filter(student=self.request.user, property__moderation_status='approved')

    def perform_create(self, serializer):
        property_obj = serializer.validated_data['property']
        SavedProperty.objects.get_or_create(student=self.request.user, property=property_obj)
        serializer.instance = SavedProperty.objects.get(student=self.request.user, property=property_obj)


class OwnerAuthThrottle(AnonRateThrottle):
    rate = '20/minute'
    scope = 'owner_auth'


class IsOwner(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and OwnerProfile.objects.filter(user=request.user).exists())


def normalized_phone(raw_phone):
    digits = re.sub(r'\D', '', str(raw_phone or ''))
    if len(digits) == 12 and digits.startswith('91'):
        digits = digits[2:]
    return digits if re.fullmatch(r'[6-9]\d{9}', digits) else None


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([OwnerAuthThrottle])
def owner_register(request):
    phone = normalized_phone(request.data.get('phone'))
    name = str(request.data.get('name') or '').strip()
    password = str(request.data.get('password') or '')
    if not phone or not name or len(name) > 100 or len(password) < 8:
        return Response({'error': 'Enter a name, valid Indian mobile number and password of at least 8 characters.'}, status=400)
    if OwnerProfile.objects.filter(phone=phone).exists():
        return Response({'error': 'This mobile number already has an owner account.'}, status=400)
    with transaction.atomic():
        user = User.objects.create_user(username=f'owner_{phone}', password=password, first_name=name)
        OwnerProfile.objects.create(user=user, phone=phone, display_name=name)
        token = Token.objects.create(user=user)
    return Response({'token': token.key, 'name': name, 'phone': phone, 'phone_verified': False}, status=201)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([OwnerAuthThrottle])
def owner_login(request):
    phone = normalized_phone(request.data.get('phone'))
    password = str(request.data.get('password') or '')
    user = authenticate(username=f'owner_{phone}', password=password) if phone else None
    if not user or not OwnerProfile.objects.filter(user=user).exists():
        return Response({'error': 'Mobile number or password is incorrect.'}, status=400)
    token, _ = Token.objects.get_or_create(user=user)
    profile = user.owner_profile
    return Response({'token': token.key, 'name': profile.display_name, 'phone': profile.phone, 'phone_verified': profile.is_phone_verified})


@api_view(['GET'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsOwner])
def owner_me(request):
    profile = request.user.owner_profile
    return Response({'name': profile.display_name, 'phone': profile.phone, 'phone_verified': profile.is_phone_verified})


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def owner_logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response({'success': True})


class OwnerPropertyViewSet(viewsets.ModelViewSet):
    serializer_class = OwnerPropertySerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsOwner]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return Property.objects.filter(owner=self.request.user).select_related('category').prefetch_related('amenities', 'photos').annotate(open_reports_count=Count('listingreport', filter=Q(listingreport__status='open'))).order_by('-created_at', '-id')

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user, availability_updated_at=timezone.now())

    def perform_update(self, serializer):
        if set(self.request.data) <= {'is_available'}:
            serializer.save(availability_updated_at=timezone.now())
        else:
            serializer.save(moderation_status='pending', moderation_note='')

# Legacy payment endpoints are disabled until the account-bound checkout is ready.
# The old implementation accepted unbound payments and returned a placeholder phone.
@api_view(['POST'])
def create_payment_order(request):
    return Response({'success': False, 'error': 'Online payments are not available yet.'}, status=503)


@api_view(['POST'])
def verify_payment_and_unlock(request):
    return Response({'success': False, 'error': 'Online payments are not available yet.'}, status=503)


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
