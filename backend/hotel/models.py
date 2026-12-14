import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Property(models.Model):
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=120)
    city = models.CharField(max_length=80, default="Delhi")
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=32, blank=True)


class RoomType(models.Model):
    property = models.ForeignKey(Property, on_delete=models.PROTECT)
    slug = models.SlugField()
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    size = models.PositiveSmallIntegerField(null=True, blank=True)
    bed = models.CharField(max_length=100, blank=True)
    amenities = models.CharField(max_length=300, blank=True)
    capacity = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    base_rate = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))])
    active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["property", "slug"], name="unique_room_type_per_property"),
            models.CheckConstraint(condition=models.Q(capacity__gte=1, base_rate__gte=0), name="valid_room_type_capacity_rate"),
        ]


class Room(models.Model):
    class Housekeeping(models.TextChoices):
        CLEAN = "clean", "Clean"
        DIRTY = "dirty", "Dirty"

    room_type = models.ForeignKey(RoomType, on_delete=models.PROTECT)
    number = models.CharField(max_length=24, unique=True)
    active = models.BooleanField(default=True)
    housekeeping = models.CharField(max_length=12, choices=Housekeeping.choices, default=Housekeeping.CLEAN)


class NightlyRate(models.Model):
    room_type = models.ForeignKey(RoomType, on_delete=models.CASCADE)
    date = models.DateField()
    amount = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))])

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["room_type", "date"], name="unique_nightly_rate"),
            models.CheckConstraint(condition=models.Q(amount__gte=0), name="nonnegative_nightly_rate"),
        ]


class Guest(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=32, blank=True)


class StaffMembership(models.Model):
    class Role(models.TextChoices):
        ADMIN = "admin", "Hotel Admin"
        RECEPTION = "reception", "Reception"

    property = models.ForeignKey(Property, on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=Role.choices)
    login_window_started_at = models.DateTimeField(null=True, blank=True)
    login_attempts = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["property", "user"], name="unique_hotel_staff_membership"),
        ]


class Reservation(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"
        CHECKED_IN = "checked_in", "Checked in"
        CHECKED_OUT = "checked_out", "Checked out"

    class Source(models.TextChoices):
        WEBSITE = "website", "Website"
        WALK_IN = "walk_in", "Walk-in"

    reference = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    property = models.ForeignKey(Property, on_delete=models.PROTECT)
    guest = models.ForeignKey(Guest, on_delete=models.PROTECT)
    room = models.ForeignKey(Room, on_delete=models.PROTECT)
    check_in = models.DateField()
    check_out = models.DateField()
    guest_count = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.CONFIRMED)
    source = models.CharField(max_length=16, choices=Source.choices)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    nightly_prices = models.JSONField()
    idempotency_key = models.CharField(max_length=80)
    request_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    checked_out_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["property", "idempotency_key"], name="unique_booking_request"),
            models.CheckConstraint(condition=models.Q(check_out__gt=models.F("check_in"), guest_count__gte=1, total__gte=0), name="valid_reservation"),
        ]


class MaintenanceBlock(models.Model):
    room = models.ForeignKey(Room, on_delete=models.PROTECT)
    start = models.DateField()
    end = models.DateField()
    reason = models.CharField(max_length=200)
    released_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(end__gt=models.F("start")), name="valid_maintenance_dates"),
        ]


class RoomNight(models.Model):
    room = models.ForeignKey(Room, on_delete=models.PROTECT)
    date = models.DateField()
    reservation = models.ForeignKey(Reservation, null=True, blank=True, on_delete=models.PROTECT)
    maintenance = models.ForeignKey(MaintenanceBlock, null=True, blank=True, on_delete=models.PROTECT)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["room", "date"], name="unique_room_night"),
            models.CheckConstraint(
                condition=(
                    models.Q(reservation__isnull=False, maintenance__isnull=True)
                    | models.Q(reservation__isnull=True, maintenance__isnull=False)
                ),
                name="room_night_has_one_owner",
            ),
        ]


class AuditEvent(models.Model):
    property = models.ForeignKey(Property, on_delete=models.PROTECT)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=40)
    reservation = models.ForeignKey(Reservation, null=True, blank=True, on_delete=models.PROTECT)
    maintenance = models.ForeignKey(MaintenanceBlock, null=True, blank=True, on_delete=models.PROTECT)
    details = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)


class StaffSession(models.Model):
    membership = models.ForeignKey(StaffMembership, on_delete=models.CASCADE)
    token_hash = models.CharField(max_length=64, unique=True)
    credential_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField(db_index=True)


class RoomPhoto(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    room_type = models.ForeignKey(RoomType, related_name="photos", on_delete=models.CASCADE)
    position = models.PositiveSmallIntegerField()
    content = models.BinaryField()

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["room_type", "position"], name="unique_room_photo_position"),
            models.CheckConstraint(condition=models.Q(position__range=(1, 4)), name="room_photo_position_range"),
        ]
