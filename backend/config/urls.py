from django.contrib import admin
from django.urls import include, path

from api.views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/v1/", include("hotel.urls")),
]
