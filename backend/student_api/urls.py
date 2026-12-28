from django.urls import path, include
from .views import user_profile_view
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet, AmenityViewSet, PropertyViewSet, SavedPropertyViewSet,
    OwnerPropertyViewSet, owner_register, owner_login, owner_me, owner_logout,
    create_payment_order, verify_payment_and_unlock
)
from . import features, payments

router = DefaultRouter()
router.register(r'categories', CategoryViewSet)
router.register(r'amenities', AmenityViewSet)
router.register(r'properties', PropertyViewSet)
router.register(r'saved-properties', SavedPropertyViewSet)
router.register(r'owner/properties', OwnerPropertyViewSet, basename='owner-properties')
router.register(r'owner/visit-slots', features.OwnerVisitSlots, basename='owner-visit-slots')
router.register(r'student/visits', features.StudentVisits, basename='student-visits')
router.register(r'student/saved-searches', features.StudentSavedSearches, basename='student-saved-searches')
router.register(r'owner/visits', features.OwnerVisits, basename='owner-visits')
router.register(r'student/reports', features.StudentReports, basename='student-reports')

urlpatterns = [
    # Tumhare default router URLs (properties, categories etc.)
    path('', include(router.urls)),
    
    # 🌟 Naye Payment APIs
    path('create-order/', create_payment_order, name='create_order'),
    path('verify-payment/', verify_payment_and_unlock, name='verify_payment'),
    path('student/contact-wallet/', payments.contact_wallet),
    path('student/contact-purchases/create-order/', payments.create_contact_order),
    path('student/contact-purchases/verify/', payments.verify_contact_payment),
    path('student/contacts/<int:property_id>/unlock/', payments.unlock_owner_contact),
    path('student/deals/report/', payments.report_first_deal),
    path('owner/commission-agreement/', payments.owner_commission_agreement),
    path('owner/commission-deals/', payments.owner_commission_deals),
    path('owner/commission-deals/<int:deal_id>/confirm/', payments.owner_confirm_commission_deal),
    path('owner/commission-deals/<int:deal_id>/create-order/', payments.create_commission_order),
    path('owner/commission-deals/<int:deal_id>/verify/', payments.verify_commission_payment),
    path('profile/', features.student_profile, name='user_profile'),
    path('student/register/', features.student_register),
    path('student/login/', features.student_login),
    path('student/profile/', features.student_profile),
    path('student/logout/', features.student_logout),
    path('owner/photos/', features.upload_photo),
    path('photos/<uuid:photo_id>/', features.photo_content),
    path('owner/verification/', features.owner_verification),
    path('student/alerts/', features.student_listing_alerts),
    path('properties/<int:property_id>/visit-slots/', features.public_visit_slots),
    path('properties/<int:property_id>/ask/', features.listing_question),
    path('owner/register/', owner_register, name='owner-register'),
    path('owner/login/', owner_login, name='owner-login'),
    path('owner/me/', owner_me, name='owner-me'),
    path('owner/logout/', owner_logout, name='owner-logout'),
]
