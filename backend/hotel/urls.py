from django.urls import path

from . import views

urlpatterns = [
    path("rooms/", views.Catalog.as_view(), name="room-catalog"),
    path("availability/", views.Availability.as_view(), name="availability"),
    path("quotes/", views.Quote.as_view(), name="quote"),
    path("bookings/", views.Book.as_view(), name="booking"),
    path("bookings/lookup/", views.Lookup.as_view(), name="booking-lookup"),
    path("bookings/cancel/", views.Cancel.as_view(), name="booking-cancel"),
    path("staff/reservations/", views.StaffReservations.as_view(), name="staff-reservations"),
    path("staff/reservations/<uuid:reference>/", views.StaffReservation.as_view(), name="staff-reservation"),
    path("staff/walk-ins/", views.WalkIn.as_view(), name="walk-in"),
    path("staff/reservations/<uuid:reference>/amend/", views.Amend.as_view(), name="amend"),
    path("staff/reservations/<uuid:reference>/cancel/", views.StaffCancel.as_view(), name="staff-cancel"),
    path("staff/maintenance/", views.Maintenance.as_view(), name="maintenance"),
    path("staff/maintenance/<int:block_id>/release/", views.MaintenanceRelease.as_view(), name="maintenance-release"),
    path("staff/audit/", views.Audit.as_view(), name="audit"),
]
