import hashlib
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from .models import AuditEvent, MaintenanceBlock, Property, Reservation, Room, RoomNight, StaffMembership, StaffSession
from .services import hotel_today
from .tests import HotelFixture


class StaffOperationsTests(HotelFixture, TestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.admin = self.create_member("admin", StaffMembership.Role.ADMIN)
        self.reception = self.create_member("reception", StaffMembership.Role.RECEPTION)

    def create_member(self, name, role, property=None):
        user = get_user_model().objects.create_user(name, password="test-only-password")
        return StaffMembership.objects.create(property=property or self.property, user=user, role=role)

    def session(self, name):
        client = APIClient()
        response = client.post(reverse("staff-login"), {"username": name, "password": "test-only-password"}, format="json")
        self.assertEqual(response.status_code, 200)
        token = response.data["access_token"]
        client.credentials(HTTP_AUTHORIZATION="Bearer " + token)
        return client, token

    @override_settings(CORS_ALLOWED_ORIGINS=["https://aurelia-demo.example"])
    def test_cross_origin_token_and_revocation(self):
        preflight = APIClient().options(reverse("staff-session"), headers={
            "Origin": "https://aurelia-demo.example",
            "Access-Control-Request-Method": "DELETE",
            "Access-Control-Request-Headers": "authorization",
        })
        self.assertEqual(preflight["Access-Control-Allow-Origin"], "https://aurelia-demo.example")
        self.assertIn("authorization", preflight["Access-Control-Allow-Headers"])
        denied = APIClient().get(reverse("staff-session"), headers={"Origin": "https://unapproved.example"})
        self.assertNotIn("Access-Control-Allow-Origin", denied)
        client, token = self.session("reception")
        stored = StaffSession.objects.get()
        self.assertEqual(stored.token_hash, hashlib.sha256(token.encode()).hexdigest())
        response = client.get(reverse("staff-session"))
        self.assertEqual(response.data["member"]["role"], "reception")
        self.assertIn("no-store", response["Cache-Control"])
        self.assertIn("noindex", response["X-Robots-Tag"])
        self.assertEqual(client.delete(reverse("staff-session")).status_code, 204)
        self.assertEqual(client.get(reverse("staff-session")).status_code, 401)

    def test_expiry_password_change_and_other_property(self):
        client, _ = self.session("reception")
        StaffSession.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(client.get(reverse("staff-session")).status_code, 401)
        client, _ = self.session("reception")
        user = self.reception.user
        user.set_password("a-different-password")
        user.save()
        self.assertEqual(client.get(reverse("staff-session")).status_code, 401)
        other = Property.objects.create(slug="other", name="Other hotel")
        self.create_member("other", StaffMembership.Role.ADMIN, property=other)
        self.assertEqual(APIClient().post(reverse("staff-login"), {
            "username": "other", "password": "test-only-password",
        }, format="json").status_code, 401)

    def test_admin_settings_and_team_permissions(self):
        admin, _ = self.session("admin")
        reception, _ = self.session("reception")
        for name in ["staff-overview", "staff-team", "staff-settings", "staff-inventory", "staff-guests", "audit"]:
            self.assertEqual(reception.get(reverse(name)).status_code, 403, name)
        self.assertEqual(reception.post(reverse("staff-rate"), {}, format="json").status_code, 403)
        self.assertEqual(admin.patch(reverse("staff-settings"), {"city": "New Delhi"}, format="json").status_code, 200)
        self.property.refresh_from_db()
        self.assertEqual(self.property.city, "New Delhi")
        self.assertEqual(admin.delete(reverse("staff-team-member", args=[self.admin.pk])).status_code, 409)
        self.assertEqual(admin.delete(reverse("staff-team-member", args=[self.reception.pk])).status_code, 204)
        self.assertEqual(reception.get(reverse("staff-session")).status_code, 401)

    def test_inventory_rates_and_guest_records(self):
        admin, _ = self.session("admin")
        room_type = {"name":"Suite", "description":"Suite", "capacity":3, "base_rate":"9200.50", "active":True}
        self.assertEqual(admin.put(reverse("staff-room-type", args=["suite"]), room_type, format="json").status_code, 200)
        self.assertEqual(admin.put(reverse("staff-room", args=["201"]), {"room_type":"suite"}, format="json").status_code, 200)
        self.assertEqual(admin.post(reverse("staff-rate"), {"room_type":"suite","date":str(self.start),"amount":"9300.50"}, format="json").status_code, 200)
        booked = self.book(data={**self.booking,"room_type":"suite"})
        self.assertEqual(booked.data["total"], "18501.00")
        guests = admin.get(reverse("staff-guests")).data["guests"]
        self.assertEqual(len(guests), 1)
        self.assertEqual(admin.patch(reverse("staff-guest",args=[guests[0]["id"]]),{"name":"Updated Guest"},format="json").status_code, 200)
        self.assertEqual(admin.get(reverse("staff-reservation",args=[booked.data["reference"]])).data["guest"]["name"], "Updated Guest")
        audit = admin.get(reverse("audit")).data["events"]
        self.assertIn("guest.updated", {event["action"] for event in audit})

    def test_walk_in_assignment_lifecycle_and_shared_inventory(self):
        reception, _ = self.session("reception")
        other = Room.objects.create(room_type=self.room_type, number="102")
        today = hotel_today()
        data = {**self.booking, "check_in":str(today), "check_out":str(today + timedelta(days=2))}
        guest = self.book(data=data).data
        rows = reception.get(reverse("staff-reservations")).data["reservations"]
        self.assertEqual(rows[0]["reference"], guest["reference"])
        self.assertEqual(reception.get(reverse("staff-schedule")).data["arrivals"][0]["reference"], guest["reference"])
        ref = guest["reference"]
        assigned = reception.post(reverse("staff-assign", args=[ref]), {"room":other.number}, format="json")
        self.assertEqual(assigned.data["room"], "102")
        walk_in = self.book(client=reception, name="walk-in", data=data)
        self.assertEqual(walk_in.data["room"], "101")
        availability = {"check_in":data["check_in"],"check_out":data["check_out"],"guest_count":2}
        self.assertEqual(APIClient().get(reverse("availability"), availability).data["rooms"], [])
        self.assertEqual(reception.post(reverse("staff-assign", args=[ref]), {"room":"101"}, format="json").status_code, 409)
        lifecycle = reverse("staff-lifecycle", args=[ref])
        housekeeping = reverse("staff-housekeeping", args=["102"])
        self.assertEqual(reception.post(lifecycle, {"action":"check_out"}, format="json").status_code, 409)
        self.assertEqual(reception.patch(housekeeping, {"housekeeping":"dirty"}, format="json").status_code, 200)
        self.assertEqual(reception.post(lifecycle, {"action":"check_in"}, format="json").status_code, 409)
        self.assertEqual(reception.patch(housekeeping, {"housekeeping":"clean"}, format="json").status_code, 200)
        self.assertEqual(reception.post(lifecycle, {"action":"check_in"}, format="json").data["status"], "checked_in")
        self.assertEqual(reception.post(reverse("staff-cancel",args=[ref])).status_code, 409)
        self.assertEqual(reception.post(reverse("amend",args=[ref]),availability,format="json").status_code, 409)
        for _ in range(2):
            self.assertEqual(reception.post(lifecycle, {"action":"check_out"}, format="json").data["status"], "checked_out")
        self.assertEqual(AuditEvent.objects.filter(action="reservation.check_out").count(), 1)
        self.assertFalse(RoomNight.objects.filter(reservation__reference=ref).exists())
        other.refresh_from_db()
        self.assertEqual(other.housekeeping, "dirty")
        self.assertFalse(MaintenanceBlock.objects.exists())
        self.assertEqual(APIClient().get(reverse("availability"),availability).data["rooms"][0]["available_rooms"],1)

    def test_reserved_room_can_amend_but_not_check_in_early(self):
        client, _ = self.session("reception")
        booked = self.book().data
        ref = booked["reference"]
        self.assertEqual(client.post(reverse("staff-lifecycle",args=[ref]),{"action":"check_in"},format="json").status_code,409)
        dates = {"check_in":str(self.end),"check_out":str(self.end+timedelta(days=1))}
        self.assertEqual(client.post(reverse("amend",args=[ref]), dates, format="json").status_code,200)
        reservation = Reservation.objects.get(reference=ref)
        self.assertEqual(list(RoomNight.objects.filter(reservation=reservation).values_list("date",flat=True)),[self.end])
