import io
import uuid

from PIL import Image, UnidentifiedImageError
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle

from .models import StudentProfile, UploadedPhoto, Property, VisitRequest, ListingReport
from .views import IsOwner


class IsStudent(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and StudentProfile.objects.filter(user=request.user).exists())


class StudentAuthThrottle(AnonRateThrottle):
    scope = 'student_auth'
    rate = '20/minute'


class WriteThrottle(UserRateThrottle):
    scope = 'feature_writes'
    rate = '60/hour'

    def allow_request(self, request, view):
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return True
        return super().allow_request(request, view)


class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentProfile
        fields = ('name', 'email', 'phone', 'bio')
        read_only_fields = ('email',)

    def validate_phone(self, value):
        if value and (not value.isdecimal() or len(value) != 10):
            raise serializers.ValidationError('Use a 10-digit mobile number or leave blank.')
        return value


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([StudentAuthThrottle])
def student_register(request):
    email = str(request.data.get('email', '')).strip().lower()
    name = str(request.data.get('name', '')).strip()
    password = str(request.data.get('password', ''))
    try:
        validate_email(email)
        validate_password(password)
        if len(password) > 128:
            raise DjangoValidationError('Password must be no more than 128 characters.')
        if not name or len(name) > 100:
            raise DjangoValidationError('Enter a name of 1–100 characters.')
    except DjangoValidationError as error:
        return Response({'error': ' '.join(error.messages)}, status=400)
    try:
        with transaction.atomic():
            user = User.objects.create_user(username='student_' + uuid.uuid4().hex, email=email, password=password, first_name=name)
            profile = StudentProfile.objects.create(user=user, email=email, name=name)
            token = Token.objects.create(user=user)
    except IntegrityError:
        return Response({'error': 'This email already has an account.'}, status=400)
    return Response({'token': token.key, **StudentSerializer(profile).data}, status=201)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([StudentAuthThrottle])
def student_login(request):
    profile = StudentProfile.objects.filter(email=str(request.data.get('email', '')).strip().lower()).select_related('user').first()
    user = authenticate(username=profile.user.username, password=request.data.get('password', '')) if profile else None
    if not user:
        return Response({'error': 'Email or password is incorrect.'}, status=400)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, **StudentSerializer(profile).data})


@api_view(['GET', 'PUT'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsStudent])
def student_profile(request):
    profile = request.user.student_profile
    if request.method == 'GET':
        return Response(StudentSerializer(profile).data)
    serializer = StudentSerializer(profile, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response({'success': True, 'data': serializer.data})


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsStudent])
def student_logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response({'success': True})


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsOwner])
@throttle_classes([WriteThrottle])
def upload_photo(request):
    photo = request.FILES.get('photo')
    if not photo or photo.size > 5 * 1024 * 1024:
        raise ValidationError({'photo': 'Choose an image no larger than 5 MB.'})
    # A bounded database-backed store survives free Render instance restarts.
    if UploadedPhoto.objects.filter(owner=request.user).count() >= 40:
        raise ValidationError({'photo': 'Photo limit reached (40). Contact support to clear unused uploads.'})
    try:
        with Image.open(photo) as image:
            if image.format not in ('JPEG', 'PNG', 'WEBP') or image.width * image.height > 24_000_000:
                raise ValueError
            image.thumbnail((1600, 1600))
            output = io.BytesIO()
            image.convert('RGB').save(output, format='JPEG', quality=80)
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise ValidationError({'photo': 'Choose a valid JPEG, PNG or WebP image (up to 24 megapixels).'})
    content = output.getvalue()
    if len(content) > 2 * 1024 * 1024:
        raise ValidationError({'photo': 'Image is too large after compression.'})
    stored = UploadedPhoto.objects.create(owner=request.user, content=content)
    url = request.build_absolute_uri(f'/api/photos/{stored.pk}/')
    return Response({'image_url': url}, status=201)


@api_view(['GET'])
@permission_classes([AllowAny])
def photo_content(request, photo_id):
    photo = get_object_or_404(UploadedPhoto, pk=photo_id)
    response = HttpResponse(bytes(photo.content), content_type='image/jpeg')
    response['Cache-Control'] = 'public, max-age=86400, immutable'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


class VisitSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source='property.title', read_only=True)
    student_name = serializers.CharField(source='student.student_profile.name', read_only=True)
    student_phone = serializers.CharField(source='student.student_profile.phone', read_only=True)
    student_email = serializers.CharField(source='student.student_profile.email', read_only=True)
    property = serializers.PrimaryKeyRelatedField(queryset=Property.objects.filter(moderation_status='approved', is_available=True, owner__isnull=False))

    class Meta:
        model = VisitRequest
        fields = ('id', 'property', 'property_title', 'scheduled_at', 'message', 'status', 'owner_reply', 'student_name', 'student_phone', 'student_email', 'created_at')
        read_only_fields = ('status', 'owner_reply', 'created_at')

    def validate_scheduled_at(self, value):
        if value <= timezone.now() or value > timezone.now() + timezone.timedelta(days=90):
            raise serializers.ValidationError('Choose a future visit within 90 days.')
        return value


class StudentVisits(viewsets.ModelViewSet):
    serializer_class = VisitSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsStudent]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']
    throttle_classes = [WriteThrottle]

    def get_queryset(self):
        return VisitRequest.objects.filter(student=self.request.user).select_related('property', 'student__student_profile').order_by('-created_at')

    def perform_create(self, serializer):
        property_obj = serializer.validated_data['property']
        if VisitRequest.objects.filter(student=self.request.user, property=property_obj, status__in=['requested', 'accepted'], scheduled_at__gte=timezone.now()).exists():
            raise ValidationError('You already have an active visit request for this room.')
        serializer.save(student=self.request.user)

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        visit = get_object_or_404(self.get_queryset().select_for_update(of=('self',)), pk=kwargs['pk'])
        if set(request.data) != {'status'} or request.data['status'] != 'cancelled' or visit.status not in ('requested', 'accepted'):
            raise ValidationError('Only an active request can be cancelled.')
        visit.status = 'cancelled'
        visit.save(update_fields=['status'])
        return Response(self.get_serializer(visit).data)


class OwnerVisits(viewsets.ReadOnlyModelViewSet):
    serializer_class = VisitSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsOwner]
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):
        return VisitRequest.objects.filter(property__owner=self.request.user).select_related('property', 'student__student_profile').order_by('-created_at')

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        visit = get_object_or_404(self.get_queryset().select_for_update(of=('self',)), pk=kwargs['pk'])
        status = request.data.get('status')
        reply = str(request.data.get('owner_reply', '')).strip()
        if status not in ('accepted', 'rejected') or visit.status != 'requested' or len(reply) > 500 or visit.scheduled_at <= timezone.now():
            raise ValidationError('Choose accept/reject for a future pending visit; reply must be under 500 characters.')
        visit.status = status
        visit.owner_reply = reply
        visit.save(update_fields=['status', 'owner_reply'])
        return Response(self.get_serializer(visit).data)


class ReportSerializer(serializers.ModelSerializer):
    property = serializers.PrimaryKeyRelatedField(queryset=Property.objects.filter(moderation_status='approved'))

    class Meta:
        model = ListingReport
        fields = ('id', 'property', 'reason', 'details', 'status', 'created_at')
        read_only_fields = ('status', 'created_at')


class StudentReports(viewsets.ModelViewSet):
    serializer_class = ReportSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsStudent]
    throttle_classes = [WriteThrottle]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return ListingReport.objects.filter(reporter=self.request.user).order_by('-created_at')

    def perform_create(self, serializer):
        if ListingReport.objects.filter(reporter=self.request.user, property=serializer.validated_data['property'], status='open').exists():
            raise ValidationError('Your report for this listing is already under review.')
        serializer.save(reporter=self.request.user)


@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsOwner])
def owner_verification(request):
    profile = request.user.owner_profile
    if request.method == 'POST':
        name = str(request.data.get('business_name', '')).strip()
        address = str(request.data.get('business_address', '')).strip()
        if not name or len(name) > 160 or len(address) < 10 or len(address) > 1000:
            raise ValidationError('Enter a business/owner name and complete property address (10–1000 characters).')
        profile.business_name = name
        profile.business_address = address
        profile.verification_status = 'pending'
        profile.verification_note = ''
        profile.save(update_fields=['business_name', 'business_address', 'verification_status', 'verification_note'])
    return Response({key: getattr(profile, key) for key in ('business_name', 'business_address', 'verification_status', 'verification_note')})
