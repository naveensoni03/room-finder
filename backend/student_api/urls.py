from django.urls import path, include
from .views import user_profile_view
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet, AmenityViewSet, PropertyViewSet, SavedPropertyViewSet,
    OwnerPropertyViewSet, owner_register, owner_login, owner_me, owner_logout,
    create_payment_order, verify_payment_and_unlock
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet)
router.register(r'amenities', AmenityViewSet)
router.register(r'properties', PropertyViewSet)
router.register(r'saved-properties', SavedPropertyViewSet)
router.register(r'owner/properties', OwnerPropertyViewSet, basename='owner-properties')

urlpatterns = [
    # Tumhare default router URLs (properties, categories etc.)
    path('', include(router.urls)),
    
    # 🌟 Naye Payment APIs
    path('create-order/', create_payment_order, name='create_order'),
    path('verify-payment/', verify_payment_and_unlock, name='verify_payment'),
    path('profile/', user_profile_view, name='user_profile'),
    path('owner/register/', owner_register, name='owner-register'),
    path('owner/login/', owner_login, name='owner-login'),
    path('owner/me/', owner_me, name='owner-me'),
    path('owner/logout/', owner_logout, name='owner-logout'),
]
