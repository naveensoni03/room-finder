from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
import uuid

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
    move_in_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    location = models.CharField(max_length=255)
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=0.0)
    reviews_count = models.IntegerField(default=0)
    
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='properties')
    amenities = models.ManyToManyField(Amenity)
    
    image_url = models.URLField(max_length=500, blank=True)
    description = models.TextField()
    rules = models.TextField(blank=True)
    is_available = models.BooleanField(default=True)
    availability_updated_at = models.DateTimeField(null=True, blank=True)
    furnished = models.BooleanField(default=False)
    meals_included = models.BooleanField(default=False)
    sharing = models.CharField(max_length=12, choices=[('single', 'Single'), ('double', 'Double'), ('triple', 'Triple'), ('shared', 'Shared')], default='single')
    college_name = models.CharField(max_length=160, blank=True)
    college_distance_km = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=6, null=True, blank=True)
    moderation_status = models.CharField(max_length=12, choices=[('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')], default='pending')
    moderation_note = models.TextField(blank=True)
    source_url = models.URLField(max_length=500, blank=True)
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
    verification_status = models.CharField(max_length=12, choices=[('unsubmitted', 'Not submitted'), ('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')], default='unsubmitted')
    business_name = models.CharField(max_length=160, blank=True)
    business_address = models.TextField(blank=True)
    verification_note = models.TextField(blank=True)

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


class SavedSearch(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_searches')
    name = models.CharField(max_length=100)
    filters = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class VisitSlot(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='visit_slots')
    scheduled_at = models.DateTimeField()
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['scheduled_at', 'id']
        constraints = [models.UniqueConstraint(fields=('property', 'scheduled_at'), name='unique_room_visit_slot')]



class UserProfile(models.Model):
    name = models.CharField(max_length=100, default="Naveen Soni")
    email = models.EmailField(unique=True, default="softwareengineer@example.com")
    phone = models.CharField(max_length=15, default="+91 9876543210")
    bio = models.TextField(default="Full Stack Developer", blank=True, null=True)

    def __str__(self):
        return self.name


class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=15, blank=True)
    bio = models.TextField(blank=True)


class UploadedPhoto(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='uploaded_photos')
    content = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)


class VisitRequest(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='visit_requests')
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='visit_requests')
    slot = models.ForeignKey('VisitSlot', on_delete=models.SET_NULL, null=True, blank=True, related_name='visit_requests')
    scheduled_at = models.DateTimeField()
    message = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=12, choices=[('requested', 'Requested'), ('accepted', 'Accepted'), ('rejected', 'Rejected'), ('cancelled', 'Cancelled')], default='requested')
    owner_reply = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class ListingReport(models.Model):
    reporter = models.ForeignKey(User, on_delete=models.CASCADE, related_name='listing_reports')
    property = models.ForeignKey(Property, on_delete=models.CASCADE)
    reason = models.CharField(max_length=20, choices=[('fraud', 'Suspected fraud'), ('photos', 'Wrong photos'), ('unavailable', 'Unavailable'), ('other', 'Other')])
    details = models.CharField(max_length=1000)
    status = models.CharField(max_length=12, choices=[('open', 'Open'), ('resolved', 'Resolved'), ('dismissed', 'Dismissed')], default='open')
    created_at = models.DateTimeField(auto_now_add=True)


class ContactWallet(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='contact_wallet')
    credits = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)


class ContactPurchase(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='contact_purchases')
    razorpay_order_id = models.CharField(max_length=80, unique=True)
    razorpay_payment_id = models.CharField(max_length=80, unique=True, null=True, blank=True)
    amount_paise = models.PositiveIntegerField(default=5000)
    credits = models.PositiveSmallIntegerField(default=5)
    status = models.CharField(max_length=12, choices=[('pending', 'Pending'), ('paid', 'Paid'), ('failed', 'Failed')], default='pending')
    credits_granted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)


class ContactUnlock(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='contact_unlocks')
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='contact_unlocks')
    purchase = models.ForeignKey(ContactPurchase, on_delete=models.SET_NULL, null=True, blank=True, related_name='unlocks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=('user', 'property'), name='unique_contact_unlock_per_student_room')]


class OwnerCommissionAgreement(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='commission_agreement')
    version = models.CharField(max_length=20, default='2026-12-v1')
    accepted_at = models.DateTimeField(default=timezone.now)


class CommissionDeal(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='commission_deals')
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reported_room_deals')
    property = models.ForeignKey(Property, on_delete=models.PROTECT, related_name='commission_deals')
    first_month_rent = models.DecimalField(max_digits=10, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=12, choices=[('reported', 'Reported'), ('confirmed', 'Confirmed'), ('disputed', 'Disputed'), ('paid', 'Paid')], default='reported')
    created_at = models.DateTimeField(auto_now_add=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=('student',), name='one_commissionable_first_deal_per_student')]


class CommissionPayment(models.Model):
    deal = models.OneToOneField(CommissionDeal, on_delete=models.PROTECT, related_name='payment')
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name='commission_payments')
    razorpay_order_id = models.CharField(max_length=80, unique=True)
    razorpay_payment_id = models.CharField(max_length=80, unique=True, null=True, blank=True)
    amount_paise = models.PositiveIntegerField()
    status = models.CharField(max_length=12, choices=[('pending', 'Pending'), ('paid', 'Paid'), ('failed', 'Failed')], default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)
