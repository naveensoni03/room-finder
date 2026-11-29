from django.contrib import admin
from django.urls import path, include
from django.conf import settings             
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('student_api.urls')), # 🚀 Ye line add karni hai
]

# 🌟 Ye line sabse aakhiri mein add karni hai
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)