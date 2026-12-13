import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import close_old_connections, connection
from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from .models import AuditEvent, Reservation, Room, RoomNight, StaffMembership
from .tests import HotelFixture


class AuditFixture(HotelFixture):
    def setUp(self):
        super().setUp()
        cache.clear()
        user_model = get_user_model()
        self.admin = user_model.objects.create_user("audit-admin", password="Fixture-only-passphrase-42")
        self.reception = user_model.objects.create_user("audit-reception", password="Fixture-only-passphrase-42")
        for user, role in [(self.admin, StaffMembership.Role.ADMIN), (self.reception, StaffMembership.Role.RECEPTION)]:
            StaffMembership.objects.create(property=self.property, user=user, role=role)

    def staff(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client


class ReleaseAuditTests(AuditFixture, TestCase):
    def test_created_reception_is_property_scoped_and_has_no_admin_access(self):
        payload = {"username": "new-reception", "password": "Fixture-only-passphrase-91", "email": "new@example.invalid"}
        create_endpoint = reverse("staff-reception-create")
        self.assertEqual(self.staff(self.reception).post(create_endpoint, payload, format="json").status_code, 403)
        created = self.staff(self.admin).post(create_endpoint, payload, format="json")
        self.assertEqual(created.status_code, 201)
        self.assertNotIn("password", created.data)
        member = StaffMembership.objects.get(property=self.property, user__username="new-reception")
        self.assertFalse(member.user.is_superuser)
        self.assertFalse(member.user.is_staff)
        self.assertTrue(member.user.check_password(payload["password"]))
        self.assertEqual(self.staff(self.admin).post(create_endpoint, payload, format="json").status_code, 409)
        weak = self.staff(self.admin).post(create_endpoint, {"username":"weak-login","password":"password"}, format="json")
        self.assertEqual(weak.status_code, 400)
        event = AuditEvent.objects.get(action="staff.reception_created")
        self.assertNotIn("password", event.details)

    def test_login_budget_survives_cache_reset_and_expires(self):
        endpoint = reverse("staff-login")
        payload = {"username": self.admin.username, "password": "wrong password"}
        for _ in range(8):
            cache.clear()
            self.assertEqual(APIClient().post(endpoint, payload, format="json").status_code, 401)
        correct = {**payload, "password": "Fixture-only-passphrase-42"}
        cache.clear()
        self.assertEqual(APIClient().post(endpoint, correct, format="json").status_code, 401)
        StaffMembership.objects.filter(user=self.admin).update(login_window_started_at=timezone.now() - timedelta(minutes=6))
        self.assertEqual(APIClient().post(endpoint, correct, format="json").status_code, 200)
        self.assertEqual(StaffMembership.objects.get(user=self.admin).login_attempts, 0)

    def test_created_room_rates_sold_out_amend_and_release(self):
        admin = self.staff(self.admin)
        reception = self.staff(self.reception)
        guest = APIClient()
        room_type = {"name":"Audit Suite", "description":"Configured by admin", "capacity":2, "base_rate":"10500.50", "active":True}
        self.assertEqual(admin.put(reverse("staff-room-type",args=["audit-suite"]),room_type,format="json").status_code,200)
        self.assertEqual(admin.put(reverse("staff-room",args=["701"]),{"room_type":"audit-suite","active":True},format="json").status_code,200)
        self.assertEqual(Room.objects.get(number="701").room_type.slug,"audit-suite")
        self.assertIn("audit-suite",[r["slug"] for r in guest.get(reverse("room-catalog")).data["rooms"]])
        self.assertEqual(admin.post(reverse("staff-rate"),{"room_type":"audit-suite","date":str(self.start),"amount":"12999.75"},format="json").status_code,200)
        self.assertEqual(admin.post(reverse("staff-rate"),{"room_type":"audit-suite","date":str(self.start),"amount":"-1.00"},format="json").status_code,400)
        data = {**self.booking, "room_type":"audit-suite"}
        quote = guest.post(reverse("quote"),data,format="json")
        self.assertEqual(quote.data["total"],"23500.25")
        walk = self.book(client=reception,name="walk-in",data={**data,"expected_total":quote.data["total"]})
        self.assertEqual(walk.status_code,201)
        self.assertEqual(walk.data["total"],"23500.25")
        query = {key:data[key] for key in ("check_in","check_out","guest_count")}
        sold = guest.get(reverse("availability"),query).data
        self.assertNotIn("audit-suite",[r["slug"] for r in sold["rooms"]])
        self.assertIn("audit-suite",[r["slug"] for r in sold["sold_out"]])
        self.assertEqual(self.book(data=data).data["code"],"unavailable")
        change = {"check_in":str(self.end),"check_out":str(self.end+timedelta(days=1))}
        response = reception.post(reverse("amend",args=[walk.data["reference"]]),change,format="json")
        self.assertEqual(response.data["total"],"10500.50")
        self.assertEqual(self.book(data=data).status_code,201)


@skipUnless(connection.vendor == "postgresql", "Requires disposable PostgreSQL")
class CrossChannelConcurrencyTests(AuditFixture, TransactionTestCase):
    def test_public_and_reception_race_for_the_same_last_room(self):
        barrier = Barrier(2)

        def attempt(walk_in):
            close_old_connections()
            try:
                client = self.staff(self.reception) if walk_in else APIClient()
                barrier.wait(timeout=10)
                return self.book(client=client, name="walk-in" if walk_in else "booking")
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as workers:
            responses = list(workers.map(attempt, (False, True)))
        self.assertEqual(sorted(r.status_code for r in responses), [201, 409])
        self.assertEqual(Reservation.objects.count(), 1)
        self.assertEqual(RoomNight.objects.count(), 2)
