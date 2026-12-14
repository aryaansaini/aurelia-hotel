from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Sum
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from . import staff_operations as ops
from .models import Guest, MaintenanceBlock, NightlyRate, Property, Reservation, Room, RoomNight, RoomPhoto, RoomType, StaffMembership, StaffSession
from .services import Conflict, hotel_today, property_rooms
from .serializers import GuestSerializer
from .staff_auth import LoginSerializer, LoginThrottle, StaffTokenAuthentication, issue_staff_session
from .views import PublicAPI, StaffAPI, block_summary, hotel_property, room_card, staff_summary, validated, with_room_photos


class RoomNumberSerializer(serializers.Serializer):
    room = serializers.CharField(max_length=24)


class TransitionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=("check_in", "check_out"))


class HousekeepingSerializer(serializers.Serializer):
    housekeeping = serializers.ChoiceField(choices=Room.Housekeeping.values)


class PropertySerializer(serializers.ModelSerializer):
    class Meta:
        model = Property
        fields = ["name", "city", "contact_email", "contact_phone"]


class RoomTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomType
        fields = ["name", "description", "capacity", "base_rate", "active", "size", "bed", "amenities"]


class RoomSerializer(serializers.Serializer):
    room_type = serializers.SlugField(max_length=50)
    active = serializers.BooleanField(default=True)


class RateSerializer(serializers.Serializer):
    room_type = serializers.SlugField(max_length=50)
    date = serializers.DateField()
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))


class TeamSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(choices=StaffMembership.Role.values)


def get_type(property, slug):
    room_type = RoomType.objects.filter(property=property, slug=slug).first()
    if room_type is None:
        raise NotFound("Room type not found.")
    return room_type


def member_payload(member):
    return {"id": member.pk, "username": member.user.get_username(), "role": member.role, "active": member.user.is_active}


class AdminAPI(StaffAPI):
    roles = (StaffMembership.Role.ADMIN,)


class StaffLogin(PublicAPI):
    authentication_classes = [StaffTokenAuthentication]
    throttle_classes = [LoginThrottle]

    def post(self, request):
        credentials = validated(LoginSerializer, request.data)
        token = issue_staff_session(request, hotel_property(), credentials)
        return Response({"access_token": token, "token_type": "Bearer", "expires_in": 14400})


class StaffSessionView(StaffAPI):
    def get(self, request):
        return Response({"member": member_payload(self.membership), "property": PropertySerializer(self.property).data})

    def delete(self, request):
        if isinstance(request.auth, StaffSession):
            request.auth.delete()
        else:
            request.session.flush()
        return Response(status=204)


class Assign(StaffAPI):
    def post(self, request, reference):
        data = validated(RoomNumberSerializer, request.data)
        return Response(staff_summary(ops.assign_reservation_room(self.property, reference, data["room"], request.user)))


class Lifecycle(StaffAPI):
    def post(self, request, reference):
        data = validated(TransitionSerializer, request.data)
        return Response(staff_summary(ops.transition_reservation(self.property, reference, data["action"], request.user)))


class Housekeeping(StaffAPI):
    def patch(self, request, number):
        data = validated(HousekeepingSerializer, request.data)
        room = ops.update_housekeeping(self.property, number, data["housekeeping"], request.user)
        return Response({"number": room.number, "housekeeping": room.housekeeping})


class StaffSchedule(StaffAPI):
    def get(self, request):
        today = hotel_today()
        stays = Reservation.objects.filter(property=self.property).select_related("guest", "room__room_type")
        return Response({
            "date": today,
            "arrivals": [staff_summary(r) for r in stays.filter(check_in=today, status=Reservation.Status.CONFIRMED).order_by("room__number")],
            "departures": [staff_summary(r) for r in stays.filter(check_out__lte=today, status=Reservation.Status.CHECKED_IN).order_by("check_out", "room__number")],
        })


class RoomBoard(StaffAPI):
    def get(self, request):
        today = hotel_today()
        rooms = property_rooms(self.property).select_related("room_type").order_by("number")
        nights = RoomNight.objects.filter(room__in=rooms, date=today)
        by_room = {night.room_id: night for night in nights}
        occupied = set(Reservation.objects.filter(
            property=self.property, status=Reservation.Status.CHECKED_IN,
        ).values_list("room_id", flat=True))
        return Response({"date": today, "rooms": [{
            "number": room.number, "room_type": room.room_type.slug, "room_type_name": room.room_type.name,
            "active": room.active, "room_type_active": room.room_type.active,
            "housekeeping": room.housekeeping, "occupied": room.pk in occupied,
            "reserved": bool(by_room.get(room.pk) and by_room[room.pk].reservation_id),
            "maintenance": bool(by_room.get(room.pk) and by_room[room.pk].maintenance_id),
        } for room in rooms]})


class Overview(AdminAPI):
    def get(self, request):
        today = hotel_today()
        rooms = property_rooms(self.property).filter(active=True)
        stays = Reservation.objects.filter(property=self.property)
        live = stays.exclude(status=Reservation.Status.CANCELLED)
        occupied = live.filter(status=Reservation.Status.CHECKED_IN).values("room_id").distinct().count()
        count = rooms.count()
        return Response({
            "date": today, "active_rooms": count, "occupied_rooms": occupied,
            "occupancy_percent": round(occupied * 100 / count, 1) if count else 0,
            "arrivals": live.filter(check_in=today, status=Reservation.Status.CONFIRMED).count(),
            "departures": live.filter(check_out__lte=today, status=Reservation.Status.CHECKED_IN).count(),
            "confirmed_bookings": live.filter(status=Reservation.Status.CONFIRMED).count(),
            "booking_total": str(live.aggregate(total=Sum("total"))["total"] or Decimal("0.00")),
            "currency": "INR",
        })


class StaffProperty(AdminAPI):
    def get(self, request):
        return Response({**PropertySerializer(self.property).data, "timezone": "Asia/Kolkata", "currency": "INR"})

    @transaction.atomic
    def patch(self, request):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        serializer = PropertySerializer(property, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        ops.log_change(property, request.user, "property.updated", details={"fields": sorted(serializer.validated_data)})
        return Response(serializer.data)


class Inventory(AdminAPI):
    def get(self, request):
        types = RoomType.objects.filter(property=self.property).order_by("slug")
        rates = NightlyRate.objects.filter(room_type__property=self.property, date__gte=hotel_today()).select_related("room_type").order_by("date", "room_type__slug")[:100]
        blocks = MaintenanceBlock.objects.filter(
            room__room_type__property=self.property, released_at__isnull=True, end__gt=hotel_today(),
        ).select_related("room").order_by("start", "pk")[:100]
        return Response({
            "room_types": [{**room_card(item), "active": item.active} for item in with_room_photos(types)],
            "rooms": list(property_rooms(self.property).order_by("number").values("number", "active", "housekeeping", "room_type__slug")),
            "rates": [{"room_type": item.room_type.slug, "date": item.date, "amount": str(item.amount)} for item in rates],
            "maintenance": [block_summary(item) for item in blocks],
        })


def prepare_room_photos(files):
    if not files:
        return []
    uploads = files.getlist("photos")
    if not uploads or len(uploads) > 4 or len(uploads) != sum(len(items) for _, items in files.lists()):
        raise serializers.ValidationError({"photos": "Choose up to four room photos."})
    encoded = []
    for upload in uploads:
        if upload.size > 4 * 1024 * 1024:
            raise serializers.ValidationError({"photos": "Each photo must be 4 MB or smaller."})
        try:
            with Image.open(upload) as image:
                if image.format not in {"JPEG", "PNG", "WEBP"} or image.width * image.height > 16_000_000 or getattr(image, "is_animated", False):
                    raise ValueError("Unsupported photo")
                image = ImageOps.exif_transpose(image).convert("RGB")
                image.thumbnail((1440, 1000))
                output = BytesIO()
                image.save(output, format="WEBP", quality=80)
                encoded.append(output.getvalue())
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as error:
            raise serializers.ValidationError({"photos": "Use still JPG, PNG or WebP images up to 16 megapixels."}) from error
    return encoded


class StaffRoomType(AdminAPI):
    @transaction.atomic
    def put(self, request, slug):
        if len(slug) > 50:
            raise serializers.ValidationError({"slug": "Use at most 50 characters."})
        photos = prepare_room_photos(request.FILES)
        number = serializers.RegexField(r"^[A-Za-z0-9-]{1,24}$").run_validation(request.data["room_number"]) if request.data.get("room_number") else None
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        room_type = RoomType.objects.filter(property=property, slug=slug).first()
        if number and (room_type or Room.objects.filter(number=number).exists()):
            raise Conflict("room_number_in_use", "The initial physical room can only be assigned to a new type with a unique room number.")
        serializer = RoomTypeSerializer(room_type, data=request.data)
        serializer.is_valid(raise_exception=True)
        if room_type:
            stays = Reservation.objects.filter(room__room_type=room_type, property=property).filter(
                status__in=[Reservation.Status.CONFIRMED, Reservation.Status.CHECKED_IN],
            )
            if stays.filter(guest_count__gt=serializer.validated_data["capacity"]).exists():
                raise Conflict("capacity_in_use", "An active booking exceeds the proposed capacity.")
            if not serializer.validated_data.get("active", room_type.active) and stays.exists():
                raise Conflict("rooms_in_use", "Resolve active bookings before deactivating this room type.")
        room_type = serializer.save(property=property, slug=slug)
        if number:
            Room.objects.create(room_type=room_type, number=number)
        if photos:
            room_type.photos.all().delete()
            RoomPhoto.objects.bulk_create([
                RoomPhoto(room_type=room_type, position=position, content=content)
                for position, content in enumerate(photos, 1)
            ])
        ops.log_change(property, request.user, "room_type.saved", details={"room_type": slug})
        return Response({**room_card(room_type), "active": room_type.active})


class StaffRoom(AdminAPI):
    @transaction.atomic
    def put(self, request, number):
        if len(number) > 24:
            raise serializers.ValidationError({"room": "Room number cannot exceed 24 characters."})
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        data = validated(RoomSerializer, request.data)
        room_type = get_type(property, data["room_type"])
        room = Room.objects.filter(number=number).first()
        if room is not None and room.room_type_id != room_type.pk:
            raise Conflict("room_number_in_use", "This room number already belongs to another room type.")
        if room and not data["active"] and (
            RoomNight.objects.filter(room=room, date__gte=hotel_today(), reservation__isnull=False).exists()
            or Reservation.objects.filter(room=room, status=Reservation.Status.CHECKED_IN).exists()
        ):
            raise Conflict("room_in_use", "Resolve active room allocations before deactivation.")
        room, _ = Room.objects.update_or_create(number=number, defaults={"room_type": room_type, "active": data["active"]})
        ops.log_change(property, request.user, "room.saved", details={"room": number})
        return Response({"number": room.number, "active": room.active})


class StaffRate(AdminAPI):
    @transaction.atomic
    def post(self, request):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        data = validated(RateSerializer, request.data)
        if data["date"] < hotel_today():
            raise serializers.ValidationError({"date": "Use a current or future hotel date."})
        room_type = get_type(property, data["room_type"])
        rate, _ = NightlyRate.objects.update_or_create(
            room_type=room_type, date=data["date"], defaults={"amount": data["amount"]},
        )
        ops.log_change(property, request.user, "rate.saved", details={"room_type": room_type.slug, "date": str(rate.date), "amount": str(rate.amount)})
        return Response({"room_type": room_type.slug, "date": rate.date, "amount": str(rate.amount)})


def require_other_admin(property, member):
    if member.role == StaffMembership.Role.ADMIN and not StaffMembership.objects.filter(
        property=property, role=StaffMembership.Role.ADMIN, user__is_active=True,
    ).exclude(pk=member.pk).exists():
        raise Conflict("last_admin", "Keep at least one active Hotel Admin.")


class StaffTeam(AdminAPI):
    def get(self, request):
        members = StaffMembership.objects.filter(property=self.property).select_related("user").order_by("user__username")
        return Response({"members": [member_payload(member) for member in members]})

    @transaction.atomic
    def post(self, request):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        data = validated(TeamSerializer, request.data)
        user = get_user_model().objects.filter(username=data["username"], is_active=True).first()
        if user is None:
            raise NotFound("Active Django account not found.")
        member, _ = StaffMembership.objects.get_or_create(property=property, user=user, defaults={"role": data["role"]})
        if member.role != data["role"]:
            require_other_admin(property, member)
            member.role = data["role"]
            member.save(update_fields=["role"])
            StaffSession.objects.filter(membership=member).delete()
        ops.log_change(property, request.user, "staff.access_saved", details={"user_id": user.pk, "role": member.role})
        return Response(member_payload(member))


class StaffTeamMember(AdminAPI):
    @transaction.atomic
    def delete(self, request, member_id):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        member = StaffMembership.objects.filter(property=property, pk=member_id).first()
        if member is None:
            raise NotFound("Hotel membership not found.")
        require_other_admin(property, member)
        ops.log_change(property, request.user, "staff.access_revoked", details={"user_id": member.user_id})
        member.delete()
        return Response(status=204)


class StaffGuests(AdminAPI):
    def get(self, request):
        guest_ids = Reservation.objects.filter(property=self.property).values("guest_id")
        guests = Guest.objects.filter(pk__in=guest_ids).order_by("-pk")[:100]
        return Response({"guests": list(guests.values("id", "name", "email", "phone"))})


class StaffGuest(AdminAPI):
    @transaction.atomic
    def patch(self, request, guest_id):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        guest_ids = Reservation.objects.filter(property=property).values("guest_id")
        guest = Guest.objects.filter(pk=guest_id, pk__in=guest_ids).first()
        if guest is None:
            raise NotFound("Guest not found.")
        if Reservation.objects.filter(guest=guest).exclude(property=property).exists():
            raise Conflict("shared_guest", "This guest record is shared with another property.")
        serializer = GuestSerializer(guest, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        ops.log_change(property, request.user, "guest.updated", details={"guest_id": guest.pk, "fields": sorted(serializer.validated_data)})
        return Response({"id": guest.pk, **serializer.data})


class ReceptionAccountSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150, validators=get_user_model()._meta.get_field("username").validators)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)
    email = serializers.EmailField(required=False, allow_blank=True)

    def validate(self, data):
        user = get_user_model()(username=data["username"], email=data.get("email", ""))
        try:
            validate_password(data["password"], user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return data


class StaffReceptionAccount(AdminAPI):
    @transaction.atomic
    def post(self, request):
        property = Property.objects.select_for_update().get(pk=self.property.pk)
        data = validated(ReceptionAccountSerializer, request.data)
        if get_user_model().objects.filter(username=data["username"]).exists():
            raise Conflict("username_in_use", "That username already exists. Use Grant or change access for an existing account.")
        try:
            with transaction.atomic():
                user = get_user_model().objects.create_user(**data)
        except IntegrityError:
            if get_user_model().objects.filter(username=data["username"]).exists():
                raise Conflict("username_in_use", "That username already exists.")
            raise
        membership = StaffMembership.objects.create(property=property, user=user, role=StaffMembership.Role.RECEPTION)
        ops.log_change(property, request.user, "staff.reception_created", details={"user_id": user.pk})
        return Response(member_payload(membership), status=201)
