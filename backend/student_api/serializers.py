from rest_framework import serializers
from django.utils import timezone
from .models import UserProfile
from .models import Category, Amenity, Property, PropertyPhoto, SavedProperty, SavedSearch, VisitSlot

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = '__all__'

class PropertyPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyPhoto
        fields = ('id', 'image_url', 'position')


class PropertySerializer(serializers.ModelSerializer):
    owner_verified = serializers.SerializerMethodField()
    availability_freshness = serializers.SerializerMethodField()
    missing_details = serializers.SerializerMethodField()
    open_reports_count = serializers.SerializerMethodField()
    move_in_total = serializers.SerializerMethodField()
    distance_km = serializers.FloatField(read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    photos = PropertyPhotoSerializer(many=True, read_only=True)

    def get_owner_verified(self, obj):
        return bool(obj.owner_id and hasattr(obj.owner, 'owner_profile') and obj.owner.owner_profile.verification_status == 'approved')

    def get_availability_freshness(self, obj):
        if not obj.availability_updated_at:
            return 'unconfirmed'
        age = timezone.now() - obj.availability_updated_at
        if age <= timezone.timedelta(days=7):
            return 'fresh'
        if age <= timezone.timedelta(days=30):
            return 'needs_confirmation'
        return 'stale'

    def get_missing_details(self, obj):
        missing = []
        if not obj.description.strip():
            missing.append('description')
        if not obj.image_url and not obj.photos.exists():
            missing.append('photos')
        if not obj.amenities.exists():
            missing.append('amenities')
        if not obj.rules.strip():
            missing.append('house_rules')
        if not obj.college_name.strip():
            missing.append('nearby_college')
        return missing

    def get_open_reports_count(self, obj):
        annotated = getattr(obj, 'open_reports_count', None)
        if annotated is not None:
            return annotated
        return obj.listingreport_set.filter(status='open').count()

    def get_move_in_total(self, obj):
        return str(obj.price + obj.deposit + obj.move_in_fee)

    class Meta:
        model = Property
        exclude = ('moderation_note',)


class OwnerPropertySerializer(PropertySerializer):
    amenity_ids = serializers.PrimaryKeyRelatedField(
        source='amenities', queryset=Amenity.objects.all(), many=True,
        write_only=True, required=False,
    )
    photo_urls = serializers.ListField(
        child=serializers.URLField(max_length=500), max_length=5,
        write_only=True, required=False,
    )

    class Meta(PropertySerializer.Meta):
        exclude = ()
        read_only_fields = ('owner', 'rating', 'reviews_count', 'created_at', 'availability_updated_at', 'moderation_status', 'moderation_note', 'source_url')

    def validate(self, attrs):
        lat = attrs.get('latitude', getattr(self.instance, 'latitude', None))
        lon = attrs.get('longitude', getattr(self.instance, 'longitude', None))
        if (lat is None) != (lon is None):
            raise serializers.ValidationError('Provide both latitude and longitude.')
        if lat is not None and not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise serializers.ValidationError('Coordinates are outside the valid range.')
        distance = attrs.get('college_distance_km')
        if distance is not None and distance < 0:
            raise serializers.ValidationError('College distance cannot be negative.')
        return attrs

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError('Rent must be greater than zero.')
        return value

    def validate_deposit(self, value):
        if value < 0:
            raise serializers.ValidationError('Deposit cannot be negative.')
        return value

    def validate_move_in_fee(self, value):
        if value < 0:
            raise serializers.ValidationError('Move-in fee cannot be negative.')
        return value

    def create(self, validated_data):
        amenities = validated_data.pop('amenities', [])
        photo_urls = validated_data.pop('photo_urls', [])
        property_obj = Property.objects.create(**validated_data)
        property_obj.amenities.set(amenities)
        PropertyPhoto.objects.bulk_create([
            PropertyPhoto(property=property_obj, image_url=url, position=index)
            for index, url in enumerate(photo_urls)
        ])
        return property_obj

    def update(self, instance, validated_data):
        amenities = validated_data.pop('amenities', None)
        photo_urls = validated_data.pop('photo_urls', None)
        instance = super().update(instance, validated_data)
        if amenities is not None:
            instance.amenities.set(amenities)
        if photo_urls is not None:
            instance.photos.all().delete()
            PropertyPhoto.objects.bulk_create([
                PropertyPhoto(property=instance, image_url=url, position=index)
                for index, url in enumerate(photo_urls)
            ])
        return instance

class SavedPropertySerializer(serializers.ModelSerializer):
    property = PropertySerializer(read_only=True)
    property_id = serializers.PrimaryKeyRelatedField(source='property', queryset=Property.objects.filter(moderation_status='approved'), write_only=True)

    class Meta:
        model = SavedProperty
        fields = '__all__'
        read_only_fields = ('student',)


class SavedSearchSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedSearch
        fields = ('id', 'name', 'filters', 'created_at')
        read_only_fields = ('created_at',)

    def validate_filters(self, value):
        if not isinstance(value, dict) or len(value) > 12:
            raise serializers.ValidationError('Provide a valid search filter object.')
        allowed = {'search', 'location', 'min_price', 'max_price', 'college', 'max_college_distance', 'furnished', 'meals_included', 'sharing'}
        if set(value) - allowed:
            raise serializers.ValidationError('Search contains unsupported filters.')
        for key in ('min_price', 'max_price', 'max_college_distance'):
            if key in value:
                try:
                    number = float(value[key])
                    if number < 0 or number != number or number == float('inf'):
                        raise ValueError
                except (TypeError, ValueError):
                    raise serializers.ValidationError({key: 'Enter a non-negative number.'})
        return value


class VisitSlotSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source='property.title', read_only=True)

    class Meta:
        model = VisitSlot
        fields = ('id', 'property', 'property_title', 'scheduled_at', 'is_available', 'created_at')
        read_only_fields = ('is_available', 'created_at')



class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = '__all__'
