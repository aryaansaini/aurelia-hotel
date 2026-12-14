import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from io import StringIO
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.db import close_old_connections, connection
from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from rest_framework.test import APIClient

from .models import AuditEvent, Guest, MaintenanceBlock, NightlyRate, Property, Reservation, Room, RoomNight, RoomType, StaffMembership
from .services import hotel_today


class HotelFixture:
    def setUp(self):
        super().setUp()
        cache.clear()
        self.property = Property.objects.create(slug="aurelia-delhi", name="Aurelia")
        self.room_type = RoomType.objects.create(property=self.property, slug="deluxe-room", name="Deluxe", capacity=2, base_rate=Decimal("8500.00"))
        self.room = Room.objects.create(room_type=self.room_type, number="101")
        self.start = hotel_today() + timedelta(days=2)
        self.end = self.start + timedelta(days=2)
        self.booking = {
            "room_type": self.room_type.slug, "check_in": str(self.start), "check_out": str(self.end),
            "guest_count": 2, "guest": {"name": "Test Guest", "email": "guest@example.invalid"},
        }

    def book(self, key=None, client=None, name="booking", data=None):
        return (client or APIClient()).post(
            reverse(name), data or self.booking, format="json",
            headers={"Idempotency-Key": str(key or uuid.uuid4())},
        )


class BookingTests(HotelFixture, TestCase):
    def test_public_booking_rate_limit(self):
        client = APIClient()
        for _ in range(10):
            self.assertEqual(client.post(reverse("booking"), {}, format="json").status_code, 400)
        limited = client.post(reverse("booking"), {}, format="json")
        self.assertEqual(limited.status_code, 429)
        self.assertIn("Retry-After", limited)
        other = client.post(reverse("booking"), {}, format="json", REMOTE_ADDR="192.0.2.1")
        self.assertEqual(other.status_code, 400)

    def test_catalog_availability_and_server_pricing(self):
        NightlyRate.objects.create(room_type=self.room_type, date=self.start, amount=Decimal("9000.50"))
        client = APIClient()
        catalog = client.get(reverse("room-catalog"))
        self.assertEqual(catalog.data["rooms"][0]["slug"], "deluxe-room")
        self.assertEqual(catalog["X-Robots-Tag"], "noindex, nofollow")
        query = {key: self.booking[key] for key in ("check_in", "check_out", "guest_count")}
        self.assertEqual(client.get(reverse("availability"), query).data["rooms"][0]["available_rooms"], 1)
        quote = client.post(reverse("quote"), self.booking, format="json")
        self.assertEqual(quote.data["total"], "17500.50")
        self.assertEqual(quote.data["payment_method"], "pay_at_property")
        confirmed = self.book(data={**self.booking, "total": "1.00"})
        self.assertEqual(confirmed.status_code, 201)
        self.assertEqual(confirmed.data["total"], "17500.50")
        self.assertEqual(client.get(reverse("availability"), query).data["rooms"], [])
        self.assertEqual(self.book().data["code"], "unavailable")

    def test_changed_price_requires_review_and_retry_returns_original_booking(self):
        key = uuid.uuid4()
        stale = self.book(key, data={**self.booking, "expected_total": "1.00"})
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.data["code"], "price_changed")
        self.assertEqual(Reservation.objects.count(), 0)
        accepted = {**self.booking, "expected_total": "17000.00"}
        confirmed = self.book(key, data=accepted)
        self.assertEqual(confirmed.status_code, 201)
        NightlyRate.objects.create(room_type=self.room_type, date=self.start, amount=Decimal("9000.00"))
        self.assertEqual(self.book(key, data=accepted).data, confirmed.data)

    def test_retry_conflict_and_boundaries(self):
        key = uuid.uuid4()
        first = self.book(key)
        retry = self.book(key)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(retry.data, first.data)
        changed = self.book(key, data={**self.booking, "guest_count": 1})
        self.assertEqual(changed.status_code, 409)
        self.assertEqual(changed.data["code"], "idempotency_conflict")
        self.assertEqual(Guest.objects.count(), 1)
        adjacent = self.book(data={**self.booking, "check_in": str(self.end), "check_out": str(self.end + timedelta(days=1))})
        self.assertEqual(adjacent.status_code, 201)

    def test_lookup_token_and_cancellation(self):
        booked = self.book().data
        client = APIClient()
        credentials = {key: booked[key] for key in ("reference", "lookup_token")}
        wrong = client.post(reverse("booking-lookup"), {**credentials, "lookup_token": "0" * 64}, format="json")
        self.assertEqual(wrong.status_code, 404)
        self.assertEqual(client.post(reverse("booking-lookup"), credentials, format="json").data["status"], "confirmed")
        for _ in range(2):
            response = client.post(reverse("booking-cancel"), credentials, format="json")
            self.assertEqual(response.data["status"], "cancelled")
            self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(AuditEvent.objects.filter(action="reservation.cancelled").count(), 1)
        self.assertEqual(RoomNight.objects.count(), 0)
        self.assertEqual(self.book().status_code, 201)

    def test_lookup_expires_after_checkout(self):
        booked = self.book().data
        Reservation.objects.filter(reference=booked["reference"]).update(
            check_in=hotel_today() - timedelta(days=33),
            check_out=hotel_today() - timedelta(days=31),
        )
        response = APIClient().post(reverse("booking-lookup"), {
            "reference": booked["reference"], "lookup_token": booked["lookup_token"],
        }, format="json")
        self.assertEqual(response.status_code, 404)

    def test_invalid_stays_and_key(self):
        self.assertEqual(self.book(data={**self.booking, "check_out": self.booking["check_in"]}).status_code, 400)
        self.assertEqual(self.book(data={**self.booking, "guest_count": 3}).status_code, 400)
        past = self.book(data={**self.booking, "check_in": str(hotel_today() - timedelta(days=1))})
        self.assertEqual(past.status_code, 400)
        self.assertEqual(APIClient().post(reverse("booking"), self.booking, format="json").status_code, 400)


class StaffTests(HotelFixture, TestCase):
    def setUp(self):
        super().setUp()
        user_model = get_user_model()
        self.reception = user_model.objects.create_user("reception", password="test-only-password")
        self.admin = user_model.objects.create_user("hoteladmin")
        self.outsider = user_model.objects.create_user("outsider", is_superuser=True)
        other = Property.objects.create(slug="other-hotel", name="Other")
        for property, user, role in (
            (self.property, self.reception, "reception"),
            (self.property, self.admin, "admin"),
            (other, self.outsider, "admin"),
        ):
            StaffMembership.objects.create(property=property, user=user, role=role)

    def actor(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def test_csrf_required_for_session_mutations(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertTrue(client.login(username="reception", password="test-only-password"))
        self.assertEqual(self.book(client=client, name="walk-in").status_code, 403)

    def test_property_and_role_boundaries(self):
        self.assertEqual(APIClient().get(reverse("staff-reservations")).status_code, 401)
        self.assertEqual(self.actor(self.outsider).get(reverse("staff-reservations")).status_code, 403)
        self.assertEqual(self.actor(self.reception).get(reverse("audit")).status_code, 403)
        self.assertEqual(self.actor(self.reception).post(reverse("maintenance"), {}, format="json").status_code, 403)
        self.assertEqual(self.actor(self.admin).get(reverse("audit")).status_code, 200)

    def test_walk_in_amendment_and_failed_amendment_preserve_inventory(self):
        reception = self.actor(self.reception)
        first = self.book(client=reception, name="walk-in")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first.data["room"], "101")
        self.assertEqual(self.book().status_code, 409)
        new_end = self.end + timedelta(days=1)
        amend_url = reverse("amend", args=[first.data["reference"]])
        new_dates = {"check_in": str(self.end), "check_out": str(new_end)}
        blocked = self.book(data={**self.booking, **new_dates})
        self.assertEqual(blocked.status_code, 201)
        self.assertEqual(reception.post(amend_url, new_dates, format="json").status_code, 409)
        self.assertEqual(self.book().status_code, 409)
        self.assertEqual(reception.post(reverse("staff-cancel", args=[blocked.data["reference"]])).status_code, 200)
        self.assertEqual(reception.post(amend_url, new_dates, format="json").status_code, 200)
        self.assertEqual(reception.get(reverse("staff-reservations")).data["reservations"][1]["check_in"], self.end)
        self.assertEqual(self.book().status_code, 201)

    def test_maintenance_uses_same_inventory_and_can_be_released(self):
        client = self.actor(self.admin)
        response = client.post(reverse("maintenance"), {
            "room": self.room.number, "start": str(self.start), "end": str(self.end), "reason": "Inspection",
        }, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.book().status_code, 409)
        self.assertEqual(client.post(reverse("maintenance-release", args=[response.data["id"]])).status_code, 200)
        self.assertEqual(self.book().status_code, 201)


class SeedTests(TestCase):
    def test_seed_is_repeatable(self):
        for _ in range(2):
            call_command("seed_demo", stdout=StringIO())
        self.assertEqual(Property.objects.count(), 1)
        self.assertEqual(Room.objects.count(), 6)
        self.assertEqual(Reservation.objects.count(), 1)
        self.assertEqual(MaintenanceBlock.objects.count(), 1)
        self.assertEqual(RoomNight.objects.count(), 3)


@skipUnless(connection.vendor == "postgresql", "Requires disposable PostgreSQL")
class PostgresConcurrencyTests(HotelFixture, TransactionTestCase):
    def concurrent_bookings(self, keys):
        barrier = Barrier(len(keys))

        def request(key):
            close_old_connections()
            try:
                barrier.wait(timeout=10)
                response = self.book(key)
                return response.status_code, response.data
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(keys)) as workers:
            return list(workers.map(request, keys))

    def test_last_room_only_one_success(self):
        results = self.concurrent_bookings([uuid.uuid4(), uuid.uuid4()])
        self.assertEqual(sorted(status for status, _ in results), [201, 409])
        self.assertEqual(next(data["code"] for status, data in results if status == 409), "unavailable")
        self.assertEqual(Reservation.objects.count(), 1)
        self.assertEqual(RoomNight.objects.count(), 2)

    def test_concurrent_same_key_only_creates_one_reservation(self):
        key = uuid.uuid4()
        results = self.concurrent_bookings([key, key])
        self.assertEqual(sorted(status for status, _ in results), [200, 201])
        self.assertEqual(results[0][1], results[1][1])
        self.assertEqual(Reservation.objects.count(), 1)
        self.assertEqual(Guest.objects.count(), 1)
