from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from hotel.models import MaintenanceBlock, NightlyRate, Property, Reservation, Room, RoomType, StaffMembership
from hotel.services import block_room, create_booking, hotel_today


ROOM_TYPES = (
    ("deluxe-room", "Deluxe Room", 2, "8500.00", ("101", "102"), "A quiet retreat for up to two guests."),
    ("premier-suite", "Premier Suite", 3, "14500.00", ("201", "202"), "A larger suite with a separate sitting area."),
    ("royal-residence", "Royal Residence", 4, "24000.00", ("301", "302"), "A spacious residence for longer stays."),
)
DEMO_BOOKING_KEY = "seed-demo-reservation-v1"
DEMO_BLOCK_REASON = "Demo: scheduled inspection"


class Command(BaseCommand):
    help = "Seed the standalone Aurelia property and synthetic inventory without resetting existing records."

    def add_arguments(self, parser):
        parser.add_argument("--admin", help="Existing Django username to assign the Hotel Admin role.")
        parser.add_argument("--reception", help="Existing Django username to assign the Reception role.")

    @transaction.atomic
    def handle(self, *args, **options):
        property, _ = Property.objects.get_or_create(slug="aurelia-delhi", defaults={"name": "Aurelia Hotel"})
        Property.objects.select_for_update().get(pk=property.pk)
        room_types = {}
        for slug, name, capacity, rate, numbers, description in ROOM_TYPES:
            room_type, _ = RoomType.objects.get_or_create(
                property=property, slug=slug,
                defaults={"name": name, "description": description, "capacity": capacity, "base_rate": Decimal(rate)},
            )
            room_types[slug] = room_type
            for number in numbers:
                room, _ = Room.objects.get_or_create(number=number, defaults={"room_type": room_type})
                if room.room_type_id != room_type.pk:
                    raise CommandError(f"Room {number} is already assigned to another room type.")

        for option, role in (("admin", StaffMembership.Role.ADMIN), ("reception", StaffMembership.Role.RECEPTION)):
            username = options[option]
            if username:
                user = get_user_model().objects.filter(username=username, is_active=True).first()
                if user is None:
                    raise CommandError(f"Active Django user '{username}' does not exist.")
                membership, _ = StaffMembership.objects.get_or_create(property=property, user=user, defaults={"role": role})
                if membership.role != role:
                    raise CommandError(f"'{username}' already has a different hotel role.")

        start = hotel_today() + timedelta(days=2)
        if not Reservation.objects.filter(property=property, idempotency_key=DEMO_BOOKING_KEY).exists():
            NightlyRate.objects.get_or_create(
                room_type=room_types["deluxe-room"], date=start, defaults={"amount": Decimal("9000.00")},
            )
            create_booking(property, key=DEMO_BOOKING_KEY, data={
                "room_type": "deluxe-room", "check_in": start, "check_out": start + timedelta(days=2),
                "guest_count": 2, "guest": {"name": "Sample Guest", "email": "guest@example.invalid"},
            })
        if not MaintenanceBlock.objects.filter(
            room__room_type__property=property, room__number="301", reason=DEMO_BLOCK_REASON,
        ).exists():
            block_room(property, "301", start, start + timedelta(days=1), DEMO_BLOCK_REASON, actor=None)

        self.stdout.write(self.style.SUCCESS("Aurelia demo data is ready."))
