from django.db import models
from django.contrib.auth.models import User

# 1. Room Categories (PG, Flat, Hostel, Room)
class Category(models.Model):
    name = models.CharField(max_length=50)
    icon = models.CharField(max_length=50) # React Native icon name

    def __str__(self):
        return self.name

# 2. Amenities (Wi-Fi, AC, Meals)
class Amenity(models.Model):
    name = models.CharField(max_length=50)
    icon = models.CharField(max_length=50, blank=True, null=True)

    def __str__(self):
        return self.name

# 3. Main Property Model
class Property(models.Model):
    owner = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='owned_properties')
    title = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=10, decimal_places=2) # e.g., 5000.00
    deposit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    location = models.CharField(max_length=255)
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=0.0)
    reviews_count = models.IntegerField(default=0)
    
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='properties')
    amenities = models.ManyToManyField(Amenity)
    
    image_url = models.URLField(max_length=500, blank=True)
    description = models.TextField()
    rules = models.TextField(blank=True)
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} - {self.location}"


class PropertyPhoto(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='photos')
    image_url = models.URLField(max_length=500)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['position', 'id']


class OwnerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='owner_profile')
    phone = models.CharField(max_length=15, unique=True)
    display_name = models.CharField(max_length=100)
    is_phone_verified = models.BooleanField(default=False)

    def __str__(self):
        return self.display_name

# 4. Student Favorites (Heart Button Logic)
class SavedProperty(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_rooms')
    property = models.ForeignKey(Property, on_delete=models.CASCADE)
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # Ek student ek property ko do baar save nahi kar sakta
        unique_together = ('student', 'property')

    def __str__(self):
        return f"{self.student.username} saved {self.property.title}"



class UserProfile(models.Model):
    name = models.CharField(max_length=100, default="Naveen Soni")
    email = models.EmailField(unique=True, default="softwareengineer@example.com")
    phone = models.CharField(max_length=15, default="+91 9876543210")
    bio = models.TextField(default="Full Stack Developer", blank=True, null=True)

    def __str__(self):
        return self.name
