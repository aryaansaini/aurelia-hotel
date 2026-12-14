from django.http import HttpResponse
from django.db.models import Prefetch
from django.urls import reverse
from uuid import UUID

from django.shortcuts import get_object_or_404
from django.utils.cache import patch_cache_control
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import services
from .staff_auth import StaffTokenAuthentication
from .models import AuditEvent, Property, Reservation, RoomPhoto, RoomType, StaffMembership, StaffSession
from .serializers import BlockSerializer, BookingSerializer, DatesSerializer, LookupSerializer, QuoteSerializer, SearchSerializer


def validated(serializer, data):
    form = serializer(data=data)
    form.is_valid(raise_exception=True)
    return form.validated_data


def hotel_property():
    return get_object_or_404(Property, slug="aurelia-delhi")


def idempotency_key(request):
    value = request.headers.get("Idempotency-Key", "")
    try:
        key = UUID(value)
        if key.version == 4:
            return str(key)
    except ValueError:
        pass
    raise ValidationError({"idempotency_key": "Supply a randomly generated UUIDv4 in the Idempotency-Key header."})


def with_room_photos(queryset):
    return queryset.prefetch_related(Prefetch("photos", queryset=RoomPhoto.objects.defer("content"), to_attr="gallery_metadata"))


def room_photo(request, photo_id):
    photo = get_object_or_404(RoomPhoto, pk=photo_id, room_type__property__slug="aurelia-delhi", room_type__active=True)
    return HttpResponse(bytes(photo.content), content_type="image/webp", headers={"Cache-Control": "public, max-age=3600"})


def room_card(room_type):
    gallery = getattr(room_type, "gallery_metadata", None)
    if gallery is None:
        gallery = room_type.photos.defer("content")
    return {
        "slug": room_type.slug, "name": room_type.name, "description": room_type.description,
        "capacity": room_type.capacity, "base_rate": str(room_type.base_rate),
        "size": room_type.size, "bed": room_type.bed, "amenities": room_type.amenities,
        "photos": [reverse("room-photo", args=[photo.pk]) for photo in gallery],
    }


def booking_summary(reservation):
    return {
        "reference": str(reservation.reference), "status": reservation.status,
        "room_type": reservation.room.room_type.slug, "check_in": reservation.check_in,
        "check_out": reservation.check_out, "guest_count": reservation.guest_count,
        "currency": "INR", "total": str(reservation.total),
        "nightly_prices": reservation.nightly_prices, "payment_method": "pay_at_property",
    }


def staff_summary(reservation):
    return {
        **booking_summary(reservation),
        "source": reservation.source, "room": reservation.room.number,
        "checked_in_at": reservation.checked_in_at, "checked_out_at": reservation.checked_out_at,
        "guest": {"name": reservation.guest.name, "email": reservation.guest.email, "phone": reservation.guest.phone},
    }


def block_summary(block):
    return {
        "id": block.pk, "room": block.room.number, "start": block.start, "end": block.end,
        "reason": block.reason, "released_at": block.released_at,
    }


class HotelAPI(APIView):
    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        patch_cache_control(response, no_store=True)
        response["X-Robots-Tag"] = "noindex, nofollow"
        return response


class PublicAPI(HotelAPI):
    authentication_classes = []
    permission_classes = [AllowAny]


class StaffAPI(HotelAPI):
    authentication_classes = [StaffTokenAuthentication, SessionAuthentication]
    permission_classes = [IsAuthenticated]
    roles = (StaffMembership.Role.ADMIN, StaffMembership.Role.RECEPTION)

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.property = hotel_property()
        memberships = StaffMembership.objects.filter(property=self.property, user=request.user, role__in=self.roles)
        if isinstance(request.auth, StaffSession):
            memberships = memberships.filter(pk=request.auth.membership_id)
        self.membership = memberships.first()
        if self.membership is None:
            raise PermissionDenied("This account lacks the required hotel role.")


class Catalog(PublicAPI):
    def get(self, request):
        property = hotel_property()
        return Response({
            "property": {"name": property.name, "city": property.city, "timezone": "Asia/Kolkata"},
            "currency": "INR",
            "rooms": [room_card(room) for room in with_room_photos(RoomType.objects.filter(property=property, active=True).order_by("base_rate", "slug"))],
        })


class Availability(PublicAPI):
    def get(self, request):
        property = hotel_property()
        data = validated(SearchSerializer, request.query_params)
        start, end = data["check_in"], data["check_out"]
        nights = services.validate_stay(start, end)
        candidates = RoomType.objects.filter(property=property, active=True, capacity__gte=data["guest_count"]).order_by("base_rate", "slug")
        results = []
        sold_out = []
        for room_type in with_room_photos(candidates):
            count = services.available_rooms(room_type, start, end).count()
            if count:
                quote = services.price_stay(room_type, nights)
                results.append({**room_card(room_type), "available_rooms": count, "total": str(quote["total"])})
            else:
                sold_out.append(room_card(room_type))
        return Response({"currency": "INR", "rooms": results, "sold_out": sold_out})


class Quote(PublicAPI):
    def post(self, request):
        data = validated(QuoteSerializer, request.data)
        prices = services.quote(hotel_property(), **data)
        return Response({**prices, "total": str(prices["total"]), "currency": "INR", "payment_method": "pay_at_property"})


class BookingWriteThrottle(AnonRateThrottle):
    scope = "booking_write"
    rate = "10/minute"


class BookingAccessThrottle(AnonRateThrottle):
    scope = "booking_access"
    rate = "30/minute"


class Book(PublicAPI):
    throttle_classes = [BookingWriteThrottle]

    def post(self, request):
        data = validated(BookingSerializer, request.data)
        reservation, created = services.create_booking(hotel_property(), data=data, key=idempotency_key(request))
        return Response({
            **booking_summary(reservation), "lookup_token": services.lookup_token(reservation),
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class Lookup(PublicAPI):
    throttle_classes = [BookingAccessThrottle]

    def post(self, request):
        credentials = validated(LookupSerializer, request.data)
        reservation = services.guest_reservation(hotel_property(), credentials["reference"], credentials["lookup_token"])
        return Response(booking_summary(reservation))


class Cancel(PublicAPI):
    throttle_classes = [BookingAccessThrottle]

    def post(self, request):
        credentials = validated(LookupSerializer, request.data)
        return Response(booking_summary(services.cancel_booking(
            hotel_property(), credentials["reference"], token=credentials["lookup_token"],
        )))


class StaffReservations(StaffAPI):
    def get(self, request):
        reservations = Reservation.objects.filter(property=self.property).select_related("guest", "room__room_type")
        return Response({"reservations": [staff_summary(item) for item in reservations.order_by("-created_at", "-pk")[:100]]})


class StaffReservation(StaffAPI):
    def get(self, request, reference):
        return Response(staff_summary(services.get_reservation(self.property, reference)))


class WalkIn(StaffAPI):
    def post(self, request):
        data = validated(BookingSerializer, request.data)
        reservation, created = services.create_booking(
            self.property, data=data, key=idempotency_key(request),
            source=Reservation.Source.WALK_IN, actor=request.user,
        )
        return Response(staff_summary(reservation), status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class Amend(StaffAPI):
    def post(self, request, reference):
        dates = validated(DatesSerializer, request.data)
        return Response(staff_summary(services.amend_booking(self.property, reference, actor=request.user, **dates)))


class StaffCancel(StaffAPI):
    def post(self, request, reference):
        return Response(staff_summary(services.cancel_booking(self.property, reference, actor=request.user)))


class Maintenance(StaffAPI):
    roles = (StaffMembership.Role.ADMIN,)

    def post(self, request):
        data = validated(BlockSerializer, request.data)
        return Response(block_summary(services.block_room(
            self.property, data["room"], data["start"], data["end"], data["reason"], request.user,
        )), status=status.HTTP_201_CREATED)


class MaintenanceRelease(StaffAPI):
    roles = (StaffMembership.Role.ADMIN,)

    def post(self, request, block_id):
        return Response(block_summary(services.release_block(self.property, block_id, request.user)))


class Audit(StaffAPI):
    roles = (StaffMembership.Role.ADMIN,)

    def get(self, request):
        events = AuditEvent.objects.filter(property=self.property).select_related("reservation").order_by("-created_at", "-pk")[:100]
        return Response({"events": [{
            "action": item.action, "actor_id": item.actor_id,
            "reference": str(item.reservation.reference) if item.reservation_id else None,
            "maintenance_id": item.maintenance_id, "details": item.details, "created_at": item.created_at,
        } for item in events]})
