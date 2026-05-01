# mitra_backend/urls.py
# The root URL configuration — the main switchboard.
# All app URLs are collected here under /api/

from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    # Django admin panel
    path('admin/', admin.site.urls),

    # All API routes start with /api/
    path('api/auth/', include('accounts.urls')),
    path('api/', include('materials.urls')),
    path('api/', include('inventory.urls')),
    path('api/', include('sales.urls')),
    path('api/', include('architecture.urls')),
    path('api/', include('delivery.urls')),
    path('api/', include('procurement.urls')),
    path('api/', include('analytics.urls')),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)