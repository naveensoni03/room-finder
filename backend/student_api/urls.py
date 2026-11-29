from django.urls import path, include
from .views import user_profile_view
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet, AmenityViewSet, PropertyViewSet, SavedPropertyViewSet,
    create_payment_order, verify_payment_and_unlock # Naye views import kiye
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet)
router.register(r'amenities', AmenityViewSet)
router.register(r'properties', PropertyViewSet)
router.register(r'saved-properties', SavedPropertyViewSet)

urlpatterns = [
    # Tumhare default router URLs (properties, categories etc.)
    path('', include(router.urls)),
    
    # 🌟 Naye Payment APIs
    path('create-order/', create_payment_order, name='create_order'),
    path('verify-payment/', verify_payment_and_unlock, name='verify_payment'),
    path('profile/', user_profile_view, name='user_profile'),
]