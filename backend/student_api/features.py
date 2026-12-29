import io
import uuid

from PIL import Image, UnidentifiedImageError
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q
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

from .models import StudentProfile, UploadedPhoto, Property, VisitRequest, VisitSlot, ListingReport, SavedSearch
from .serializers import SavedSearchSerializer, VisitSlotSerializer, PropertySerializer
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
    slot_id = serializers.PrimaryKeyRelatedField(source='slot', queryset=VisitSlot.objects.filter(is_available=True), write_only=True)
    scheduled_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = VisitRequest
        fields = ('id', 'property', 'property_title', 'slot_id', 'scheduled_at', 'message', 'status', 'owner_reply', 'student_name', 'student_phone', 'student_email', 'created_at')
        read_only_fields = ('status', 'owner_reply', 'created_at')

    def validate(self, attrs):
        slot = attrs.get('slot')
        if not slot or slot.property_id != attrs.get('property').id:
            raise serializers.ValidationError({'slot_id': 'Choose an available visit time for this room.'})
        if slot.scheduled_at <= timezone.now() or slot.scheduled_at > timezone.now() + timezone.timedelta(days=90):
            raise serializers.ValidationError({'slot_id': 'Choose an available visit time within the next 90 days.'})
        attrs['scheduled_at'] = slot.scheduled_at
        return attrs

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
        with transaction.atomic():
            slot = get_object_or_404(VisitSlot.objects.select_for_update(), pk=serializer.validated_data['slot'].pk, property=property_obj, is_available=True)
            if VisitRequest.objects.filter(student=self.request.user, property=property_obj, status__in=['requested', 'accepted'], scheduled_at__gte=timezone.now()).exists():
                raise ValidationError('You already have an active visit request for this room.')
            serializer.save(student=self.request.user, slot=slot, scheduled_at=slot.scheduled_at)
            slot.is_available = False
            slot.save(update_fields=['is_available'])

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        visit = get_object_or_404(self.get_queryset().select_for_update(of=('self',)), pk=kwargs['pk'])
        if set(request.data) != {'status'} or request.data['status'] != 'cancelled' or visit.status not in ('requested', 'accepted'):
            raise ValidationError('Only an active request can be cancelled.')
        visit.status = 'cancelled'
        visit.save(update_fields=['status'])
        if visit.slot_id:
            VisitSlot.objects.filter(pk=visit.slot_id).update(is_available=True)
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
        if status == 'rejected' and visit.slot_id:
            VisitSlot.objects.filter(pk=visit.slot_id).update(is_available=True)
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


class OwnerVisitSlots(viewsets.ModelViewSet):
    serializer_class = VisitSlotSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsOwner]
    throttle_classes = [WriteThrottle]
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        return VisitSlot.objects.filter(property__owner=self.request.user).select_related('property').order_by('scheduled_at')

    def perform_create(self, serializer):
        property_obj = serializer.validated_data['property']
        scheduled_at = serializer.validated_data['scheduled_at']
        if property_obj.owner_id != self.request.user.id or property_obj.moderation_status != 'approved' or not property_obj.is_available:
            raise ValidationError('Choose one of your approved, available listings.')
        if scheduled_at <= timezone.now() or scheduled_at > timezone.now() + timezone.timedelta(days=90):
            raise ValidationError('Choose a future visit time within 90 days.')
        if VisitSlot.objects.filter(property=property_obj, scheduled_at=scheduled_at).exists():
            raise ValidationError('A visit time already exists at that date and time.')
        serializer.save()

    @transaction.atomic
    def perform_destroy(self, instance):
        slot = get_object_or_404(VisitSlot.objects.select_for_update(), pk=instance.pk)
        if not slot.is_available:
            raise ValidationError('A requested visit time cannot be removed. Reject or complete its request first.')
        slot.delete()


@api_view(['GET'])
@permission_classes([AllowAny])
def public_visit_slots(request, property_id):
    if not Property.objects.filter(pk=property_id, moderation_status='approved', is_available=True, owner__isnull=False).exists():
        return Response({'error': 'This room is not available for visits.'}, status=404)
    slots = VisitSlot.objects.filter(property_id=property_id, is_available=True, scheduled_at__gt=timezone.now()).select_related('property')
    return Response(VisitSlotSerializer(slots, many=True).data)


class StudentSavedSearches(viewsets.ModelViewSet):
    serializer_class = SavedSearchSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsStudent]
    throttle_classes = [WriteThrottle]
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        return SavedSearch.objects.filter(student=self.request.user)

    def perform_create(self, serializer):
        if self.get_queryset().count() >= 20:
            raise ValidationError('You can save up to 20 searches.')
        serializer.save(student=self.request.user)


def filtered_saved_search(filters):
    queryset = Property.objects.filter(moderation_status='approved', is_available=True).select_related('category').prefetch_related('amenities', 'photos')
    search = str(filters.get('search', '')).strip()
    location = str(filters.get('location', '')).strip()
    if search:
        queryset = queryset.filter(Q(title__icontains=search) | Q(location__icontains=search) | Q(description__icontains=search))
    if location:
        queryset = queryset.filter(location__icontains=location)
    for key, lookup in (('min_price', 'price__gte'), ('max_price', 'price__lte'), ('max_college_distance', 'college_distance_km__lte')):
        if filters.get(key) not in (None, ''):
            queryset = queryset.filter(**{lookup: filters[key]})
    for key in ('furnished', 'meals_included'):
        if key in filters and isinstance(filters[key], bool):
            queryset = queryset.filter(**{key: filters[key]})
    if filters.get('college'):
        queryset = queryset.filter(college_name__icontains=str(filters['college']).strip())
    if filters.get('sharing'):
        queryset = queryset.filter(sharing=filters['sharing'])
    return queryset


@api_view(['GET'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsStudent])
def student_listing_alerts(request):
    matches = []
    for saved in SavedSearch.objects.filter(student=request.user):
        rooms = filtered_saved_search(saved.filters).filter(created_at__gt=saved.created_at).order_by('-created_at')[:25]
        for room in rooms:
            matches.append({'search_id': saved.id, 'search_name': saved.name, 'room': PropertySerializer(room).data})
    matches.sort(key=lambda item: item['room']['created_at'], reverse=True)
    return Response(matches[:100])


class ListingQuestionThrottle(AnonRateThrottle):
    rate = '30/minute'


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([ListingQuestionThrottle])
def listing_question(request, property_id):
    room = get_object_or_404(Property.objects.select_related('category', 'owner__owner_profile').prefetch_related('amenities', 'photos'), pk=property_id, moderation_status='approved')
    question = str(request.data.get('question', '')).strip()
    if not question or len(question) > 300:
        raise ValidationError({'question': 'Ask a question under 300 characters.'})
    text = question.casefold()
    money = lambda value: f"₹{value:,.0f}"
    if any(word in text for word in ('deposit', 'move-in', 'move in', 'upfront', 'shuru', 'total')):
        answer = f"Monthly rent {money(room.price)} + deposit {money(room.deposit)} + one-time move-in fee {money(room.move_in_fee)} = estimated move-in total {money(room.price + room.deposit + room.move_in_fee)}."
    elif any(word in text for word in ('rent', 'price', 'cost', 'kiraya')):
        answer = f"The listed monthly rent is {money(room.price)}."
    elif any(word in text for word in ('available', 'availability', 'vacant')):
        label = 'marked available' if room.is_available else 'marked occupied'
        updated = room.availability_updated_at.strftime('%d %b %Y') if room.availability_updated_at else 'not confirmed yet'
        answer = f"This room is {label}. Availability was last confirmed {updated}."
    elif any(word in text for word in ('location', 'where', 'area', 'address', 'kahan')):
        answer = f"The saved listing location is {room.location}."
    elif any(word in text for word in ('meal', 'food', 'khana')):
        answer = 'Meals are included.' if room.meals_included else 'Meals are not listed as included.'
    elif any(word in text for word in ('furnish', 'furniture')):
        answer = 'The listing says this room is furnished.' if room.furnished else 'Furnishing is not listed.'
    elif any(word in text for word in ('share', 'sharing', 'occupancy')):
        answer = f"The listed sharing type is {room.sharing}."
    elif any(word in text for word in ('college', 'campus', 'distance', 'university')):
        if room.college_name:
            distance = f"; owner-estimated distance {room.college_distance_km} km" if room.college_distance_km is not None else ''
            answer = f"Nearby college listed: {room.college_name}{distance}."
        else:
            answer = 'Nearby college information is not listed for this room.'
    elif any(word in text for word in ('amenity', 'amenities', 'facility', 'facilities', 'wifi', 'ac')):
        names = list(room.amenities.values_list('name', flat=True))
        answer = f"Listed facilities: {', '.join(names)}." if names else 'No facilities are listed for this room.'
    elif any(word in text for word in ('rule', 'guest', 'smoking', 'curfew')):
        answer = room.rules.strip() if room.rules.strip() else 'House rules are not listed for this room.'
    elif any(word in text for word in ('owner', 'verified', 'trust')):
        verified = bool(room.owner_id and hasattr(room.owner, 'owner_profile') and room.owner.owner_profile.verification_status == 'approved')
        answer = 'Owner details have been reviewed by RoomFinder.' if verified else 'Owner details have not been marked as reviewed.'
    else:
        answer = 'This detail is not available in the saved listing. Please ask the owner before deciding.'
    return Response({'question': question, 'answer': answer})
