from django.contrib import admin
from django.utils import timezone
from .models import Category, Amenity, Property, SavedProperty, PropertyPhoto, OwnerProfile, StudentProfile, VisitRequest, ListingReport, UploadedPhoto

admin.site.register(Category)
admin.site.register(Amenity)
admin.site.register(SavedProperty)


class PhotoInline(admin.TabularInline):
    model = PropertyPhoto
    extra = 0


@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = ('title', 'owner', 'moderation_status', 'is_available', 'availability_updated_at', 'price')
    list_filter = ('moderation_status', 'category', 'is_available')
    search_fields = ('title', 'location')
    inlines = [PhotoInline]
    actions = ['approve', 'reject', 'confirm_availability_now']

    @admin.action(description='Confirm selected listing availability now')
    def confirm_availability_now(self, request, queryset):
        queryset.update(availability_updated_at=timezone.now())

    @admin.action(description='Approve selected listings for publication')
    def approve(self, request, queryset):
        queryset.update(moderation_status='approved', moderation_note='')

    @admin.action(description='Reject / unpublish selected listings')
    def reject(self, request, queryset):
        queryset.update(moderation_status='rejected')


@admin.register(OwnerProfile)
class OwnerAdmin(admin.ModelAdmin):
    list_display = ('display_name', 'phone', 'verification_status')
    list_filter = ('verification_status',)
    readonly_fields = ('is_phone_verified',)
    actions = ['approve', 'reject']

    @admin.action(description='Approve owner after reviewing submitted details')
    def approve(self, request, queryset):
        queryset.update(verification_status='approved', verification_note='Details reviewed by admin.')

    @admin.action(description='Reject owner verification request')
    def reject(self, request, queryset):
        queryset.update(verification_status='rejected', verification_note='Contact support with corrected business details.')


@admin.register(ListingReport)
class ReportAdmin(admin.ModelAdmin):
    list_display = ('property', 'reason', 'status', 'created_at')
    list_filter = ('status', 'reason')
    readonly_fields = ('reporter', 'property', 'reason', 'details', 'created_at')
    actions = ['resolve', 'dismiss']

    @admin.action(description='Mark reports resolved')
    def resolve(self, request, queryset):
        queryset.update(status='resolved')

    @admin.action(description='Dismiss reviewed reports')
    def dismiss(self, request, queryset):
        queryset.update(status='dismissed')


admin.site.register(StudentProfile)
admin.site.register(VisitRequest)


@admin.register(UploadedPhoto)
class UploadedPhotoAdmin(admin.ModelAdmin):
    list_display = ('id', 'owner', 'created_at')
    readonly_fields = ('id', 'owner', 'created_at')
    exclude = ('content',)

    def has_add_permission(self, request):
        return False
