import hashlib
import json
from datetime import timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.db.models import Subquery
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.exceptions import APIException, NotFound, ValidationError

from .models import AuditEvent, Guest, MaintenanceBlock, NightlyRate, Property, Reservation, Room, RoomNight, RoomType


class Conflict(APIException):
    status_code = 409

    def __init__(self, code, message):
        super().__init__({"code": code, "detail": message}, code=code)


def hotel_today():
    return timezone.localdate(timezone=ZoneInfo("Asia/Kolkata"))


def nights_between(start, end):
    count = (end - start).days
    if count < 1 or count > 30:
        raise ValidationError({"check_out": "Select a stay of 1 to 30 nights."})
    return [start + timedelta(days=offset) for offset in range(count)]


def validate_stay(check_in, check_out):
    nights = nights_between(check_in, check_out)
    if check_in < hotel_today():
        raise ValidationError({"check_in": "Check-in must be today or later in Asia/Kolkata."})
    return nights


def property_rooms(property):
    return Room.objects.filter(room_type__property=property)


def available_rooms(room_type, check_in, check_out, *, exclude_reservation=None):
    busy = RoomNight.objects.filter(date__gte=check_in, date__lt=check_out)
    if exclude_reservation is not None:
        busy = busy.exclude(reservation=exclude_reservation)
    rooms = Room.objects.filter(room_type=room_type, active=True).exclude(pk__in=Subquery(busy.values("room_id")))
    today = hotel_today()
    if check_in <= today < check_out:
        overdue = Reservation.objects.filter(status=Reservation.Status.CHECKED_IN, check_out__lte=today)
        rooms = rooms.exclude(pk__in=Subquery(overdue.values("room_id")))
    return rooms


def get_room_type(property, slug, guest_count):
    room_type = RoomType.objects.filter(property=property, slug=slug, active=True).first()
    if room_type is None:
        raise NotFound("Room type not found.")
    if guest_count > room_type.capacity:
        raise ValidationError({"guest_count": "Guest count exceeds room capacity."})
    return room_type


def price_stay(room_type, nights):
    overrides = dict(NightlyRate.objects.filter(room_type=room_type, date__in=nights).values_list("date", "amount"))
    amounts = [overrides.get(night, room_type.base_rate) for night in nights]
    return {
        "nightly_prices": [{"date": night.isoformat(), "amount": str(amount)} for night, amount in zip(nights, amounts)],
        "total": sum(amounts, Decimal("0.00")),
    }


def quote(property, room_type, check_in, check_out, guest_count):
    nights = validate_stay(check_in, check_out)
    type_record = get_room_type(property, room_type, guest_count)
    if not available_rooms(type_record, check_in, check_out).exists():
        raise Conflict("unavailable", "No room is available for the full stay.")
    return price_stay(type_record, nights)


def request_hash(data, source, actor):
    payload = json.dumps([data, source, actor.pk if actor else None], default=str, sort_keys=True)
    return hashlib.sha256(payload.encode()).hexdigest()


def lookup_token(reservation):
    return salted_hmac("aurelia.lookup.v1", str(reservation.reference), algorithm="sha256").hexdigest()


def guest_reservation(property, reference, token):
    reservation = Reservation.objects.select_related("room__room_type").filter(property=property, reference=reference).first()
    if (
        reservation is None
        or not constant_time_compare(lookup_token(reservation), token)
        or hotel_today() > reservation.check_out + timedelta(days=30)
    ):
        raise NotFound("Booking not found.")
    return reservation


def reserve_nights(room, nights, **owner):
    try:
        with transaction.atomic():
            RoomNight.objects.bulk_create([RoomNight(room=room, date=night, **owner) for night in nights])
    except IntegrityError as error:
        cause = getattr(error.__cause__, "diag", None)
        if getattr(cause, "constraint_name", None) == "unique_room_night" or (
            "UNIQUE constraint failed: hotel_roomnight.room_id, hotel_roomnight.date" in str(error)
        ):
            raise Conflict("unavailable", "The room is already allocated for one or more nights.") from error
        raise


def assign_room(room_type, check_in, check_out, current=None):
    available = available_rooms(room_type, check_in, check_out, exclude_reservation=current)
    room = None
    if current is not None:
        room = available.filter(pk=current.room_id).first()
    room = room or available.order_by("number").first()
    if room is None:
        raise Conflict("unavailable", "No room is available for the full stay.")
    return room


@transaction.atomic
def create_booking(property, *, data, key, source=Reservation.Source.WEBSITE, actor=None):
    # Serialize every inventory write for the hotel's single property.
    Property.objects.select_for_update().get(pk=property.pk)
    fingerprint = request_hash(data, source, actor)
    existing = Reservation.objects.filter(property=property, idempotency_key=key).first()
    if existing:
        if existing.request_hash != fingerprint:
            raise Conflict("idempotency_conflict", "This idempotency key was already used for a different request.")
        return existing, False

    start, end = data["check_in"], data["check_out"]
    nights = validate_stay(start, end)
    room_type = get_room_type(property, data["room_type"], data["guest_count"])
    room = assign_room(room_type, start, end)
    prices = price_stay(room_type, nights)
    if "expected_total" in data and data["expected_total"] != prices["total"]:
        raise Conflict("price_changed", "The total changed. Review a fresh quote before booking.")
    guest = Guest.objects.create(**data["guest"])
    reservation = Reservation.objects.create(
        property=property, room=room, guest=guest,
        check_in=start, check_out=end, guest_count=data["guest_count"],
        source=source, idempotency_key=key, request_hash=fingerprint,
        **prices,
    )
    reserve_nights(room, nights, reservation=reservation)
    AuditEvent.objects.create(property=property, actor=actor, action="reservation.created", reservation=reservation)
    return reservation, True


def get_reservation(property, reference):
    reservation = Reservation.objects.select_related("room__room_type", "guest").filter(property=property, reference=reference).first()
    if reservation is None:
        raise NotFound("Booking not found.")
    return reservation


@transaction.atomic
def amend_booking(property, reference, check_in, check_out, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    reservation = get_reservation(property, reference)
    if reservation.status != Reservation.Status.CONFIRMED or reservation.check_in < hotel_today():
        raise Conflict("not_amendable", "Only upcoming confirmed reservations can be amended.")
    if (check_in, check_out) == (reservation.check_in, reservation.check_out):
        return reservation
    nights = validate_stay(check_in, check_out)
    room_type = get_room_type(property, reservation.room.room_type.slug, reservation.guest_count)
    room = assign_room(room_type, check_in, check_out, reservation)
    previous = {"check_in": str(reservation.check_in), "check_out": str(reservation.check_out), "room": reservation.room.number}
    RoomNight.objects.filter(reservation=reservation).delete()
    reserve_nights(room, nights, reservation=reservation)
    reservation.room = room
    reservation.check_in = check_in
    reservation.check_out = check_out
    prices = price_stay(room_type, nights)
    reservation.nightly_prices = prices["nightly_prices"]
    reservation.total = prices["total"]
    reservation.save(update_fields=["room", "check_in", "check_out", "nightly_prices", "total"])
    AuditEvent.objects.create(property=property, actor=actor, action="reservation.amended", reservation=reservation, details=previous)
    return reservation


@transaction.atomic
def cancel_booking(property, reference, *, token=None, actor=None):
    Property.objects.select_for_update().get(pk=property.pk)
    reservation = guest_reservation(property, reference, token) if actor is None else get_reservation(property, reference)
    if reservation.status == Reservation.Status.CANCELLED:
        return reservation
    if reservation.status != Reservation.Status.CONFIRMED or reservation.check_in < hotel_today():
        raise Conflict("not_cancellable", "Only upcoming confirmed reservations can be cancelled.")
    reservation.status = Reservation.Status.CANCELLED
    reservation.cancelled_at = timezone.now()
    reservation.save(update_fields=["status", "cancelled_at"])
    RoomNight.objects.filter(reservation=reservation).delete()
    AuditEvent.objects.create(property=property, actor=actor, action="reservation.cancelled", reservation=reservation)
    return reservation


@transaction.atomic
def block_room(property, number, start, end, reason, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    nights = validate_stay(start, end)
    room = property_rooms(property).filter(number=number).first()
    if room is None:
        raise NotFound("Room not found.")
    if start == hotel_today() and Reservation.objects.filter(room=room, status=Reservation.Status.CHECKED_IN).exists():
        raise Conflict("room_occupied", "Check out the current guest before blocking this room today.")
    block = MaintenanceBlock.objects.create(room=room, start=start, end=end, reason=reason)
    reserve_nights(room, nights, maintenance=block)
    AuditEvent.objects.create(property=property, actor=actor, action="maintenance.created", maintenance=block)
    return block


@transaction.atomic
def release_block(property, block_id, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    block = MaintenanceBlock.objects.filter(room__room_type__property=property, pk=block_id).first()
    if block is None:
        raise NotFound("Maintenance block not found.")
    if block.released_at is None:
        block.released_at = timezone.now()
        block.save(update_fields=["released_at"])
        RoomNight.objects.filter(maintenance=block, date__gte=hotel_today()).delete()
        AuditEvent.objects.create(property=property, actor=actor, action="maintenance.released", maintenance=block)
    return block
