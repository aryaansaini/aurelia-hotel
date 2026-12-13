from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from .models import AuditEvent, Property, Reservation, Room, RoomNight
from .services import Conflict, available_rooms, get_reservation, hotel_today, nights_between, property_rooms, reserve_nights


def log_change(property, actor, action, *, reservation=None, details=None):
    AuditEvent.objects.create(
        property=property, actor=actor, action=action, reservation=reservation,
        details=details or {},
    )


@transaction.atomic
def assign_reservation_room(property, reference, number, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    reservation = get_reservation(property, reference)
    if reservation.status != Reservation.Status.CONFIRMED or reservation.check_in < hotel_today():
        raise Conflict("not_assignable", "Only upcoming confirmed bookings can be assigned.")
    room = available_rooms(
        reservation.room.room_type, reservation.check_in, reservation.check_out,
        exclude_reservation=reservation,
    ).filter(number=number).first()
    if room is None:
        raise Conflict("unavailable", "Choose a free, active room of the booked room type for the full stay.")
    if reservation.room_id == room.pk:
        return reservation
    previous = reservation.room.number
    RoomNight.objects.filter(reservation=reservation).delete()
    reserve_nights(room, nights_between(reservation.check_in, reservation.check_out), reservation=reservation)
    reservation.room = room
    reservation.save(update_fields=["room"])
    log_change(property, actor, "reservation.assigned", reservation=reservation, details={"from": previous, "to": number})
    return reservation


@transaction.atomic
def transition_reservation(property, reference, action, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    reservation = get_reservation(property, reference)
    today = hotel_today()
    if action == "check_in":
        if reservation.status == Reservation.Status.CHECKED_IN:
            return reservation
        if reservation.status != Reservation.Status.CONFIRMED or not reservation.check_in <= today < reservation.check_out:
            raise Conflict("not_checkin_eligible", "Check-in requires a confirmed reservation within its stay dates.")
        room = reservation.room
        if not room.active or room.housekeeping != Room.Housekeeping.CLEAN:
            raise Conflict("room_not_ready", "The assigned room must be active and clean before check-in.")
        if Reservation.objects.filter(room=room, status=Reservation.Status.CHECKED_IN).exists():
            raise Conflict("room_occupied", "The previous guest is still checked in to this room.")
        if not RoomNight.objects.filter(room=room, date=today, reservation=reservation).exists():
            raise Conflict("unavailable", "The reservation is missing today's room allocation.")
        reservation.status = Reservation.Status.CHECKED_IN
        reservation.checked_in_at = timezone.now()
        reservation.save(update_fields=["status", "checked_in_at"])
    else:
        if reservation.status == Reservation.Status.CHECKED_OUT:
            return reservation
        if reservation.status != Reservation.Status.CHECKED_IN:
            raise Conflict("not_checkout_eligible", "Only checked-in reservations can check out.")
        reservation.status = Reservation.Status.CHECKED_OUT
        reservation.checked_out_at = timezone.now()
        reservation.save(update_fields=["status", "checked_out_at"])
        RoomNight.objects.filter(reservation=reservation, date__gte=today).delete()
        room = reservation.room
        room.housekeeping = Room.Housekeeping.DIRTY
        room.save(update_fields=["housekeeping"])
    log_change(property, actor, "reservation." + action, reservation=reservation, details={"room": reservation.room.number})
    return reservation


@transaction.atomic
def update_housekeeping(property, number, state, actor):
    Property.objects.select_for_update().get(pk=property.pk)
    room = property_rooms(property).filter(number=number).first()
    if room is None:
        raise NotFound("Room not found.")
    if room.housekeeping != state:
        room.housekeeping = state
        room.save(update_fields=["housekeeping"])
        log_change(property, actor, "room.housekeeping_changed", details={"room": number, "housekeeping": state})
    return room
