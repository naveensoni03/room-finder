from rest_framework import serializers
from .models import UserProfile
from .models import Category, Amenity, Property, PropertyPhoto, SavedProperty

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
    category_name = serializers.CharField(source='category.name', read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    photos = PropertyPhotoSerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = '__all__'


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
        read_only_fields = ('owner', 'rating', 'reviews_count', 'created_at')

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError('Rent must be greater than zero.')
        return value

    def validate_deposit(self, value):
        if value < 0:
            raise serializers.ValidationError('Deposit cannot be negative.')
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

    class Meta:
        model = SavedProperty
        fields = '__all__'
        read_only_fields = ('student',)



class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = '__all__'
