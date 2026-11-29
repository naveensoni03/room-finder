from django.contrib import admin
from .models import Category, Amenity, Property, SavedProperty

admin.site.register(Category)
admin.site.register(Amenity)
admin.site.register(Property)
admin.site.register(SavedProperty)