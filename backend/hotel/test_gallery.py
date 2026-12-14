from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse
from PIL import Image
from rest_framework.test import APIClient

from .models import Room, RoomType
from .test_release import AuditFixture


def photo():
    data = BytesIO()
    Image.new("RGB", (30, 20), "gold").save(data, "PNG")
    return SimpleUploadedFile("room.png", data.getvalue(), content_type="image/png")


class GalleryTests(AuditFixture, TestCase):
    def setUp(self):
        super().setUp()
        self.path = reverse("staff-room-type", args=["gallery-suite"])
        self.details = {
            "name": "Gallery Suite", "capacity": "2", "base_rate": "8000", "active": "true",
            "size": "32", "bed": "King bed", "amenities": "Wi-Fi, desk",
        }

    def test_admin_can_publish_photos_and_inventory_together(self):
        created = self.staff(self.admin).put(self.path, {
            **self.details, "photos": [photo() for _ in range(4)], "room_number": "G101",
        }, format="multipart")
        self.assertEqual(created.status_code, 200, created.data)
        self.assertTrue(Room.objects.filter(number="G101", room_type__slug="gallery-suite").exists())
        guest = APIClient()
        album = next(room for room in guest.get(reverse("room-catalog")).data["rooms"] if room["slug"] == "gallery-suite")
        self.assertEqual(len(album["photos"]), 4)
        self.assertEqual((album["bed"], album["size"]), ("King bed", 32))
        image = guest.get(album["photos"][0])
        self.assertEqual(image["Content-Type"], "image/webp")
        self.assertEqual(Image.open(BytesIO(image.content)).size, (30, 20))
        available = guest.get(reverse("availability"), {
            "check_in": self.start, "check_out": self.end, "guest_count": 2,
        }).data["rooms"]
        self.assertIn("gallery-suite", [room["slug"] for room in available])
        self.assertEqual(self.staff(self.admin).put(self.path, self.details, format="multipart").data["photos"], album["photos"])

    def test_invalid_gallery_and_reception_are_rejected(self):
        desk = self.staff(self.reception).put(self.path, self.details, format="multipart")
        self.assertEqual(desk.status_code, 403)
        admin = self.staff(self.admin)
        fake = SimpleUploadedFile("photo.png", b"<svg/>", content_type="image/png")
        self.assertEqual(admin.put(self.path, {**self.details, "photos": [fake]}, format="multipart").status_code, 400)
        self.assertEqual(admin.put(self.path, {**self.details, "photos": [photo() for _ in range(5)]}, format="multipart").status_code, 400)
        self.assertFalse(RoomType.objects.filter(slug="gallery-suite").exists())
