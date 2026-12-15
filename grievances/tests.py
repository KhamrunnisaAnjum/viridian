from django.db import IntegrityError, transaction
from django.test import TestCase

from accounts.models import User
from .models import Attachment, Category, Grievance, attachment_upload_path
from .api_tests import CitizenGrievanceAPITests


class SharedModelTests(TestCase):
    def setUp(self):
        self.citizen = User.objects.create_user(
            username="citizen-one",
            password="test-password-123",
        )
        self.category = Category.objects.get(name="Roads")

    def create_grievance(self, **overrides):
        fields = {
            "citizen": self.citizen,
            "title": "Damaged road",
            "description": "A large pothole is present.",
            "category": self.category,
            "location": "Main Street",
        }
        fields.update(overrides)
        return Grievance.objects.create(**fields)

    def test_seeded_categories_are_active_and_complete(self):
        self.assertEqual(
            set(Category.objects.values_list("name", flat=True)),
            {
                "Roads",
                "Water",
                "Electricity",
                "Sanitation",
                "Drainage",
                "Streetlights",
                "Other",
            },
        )
        self.assertTrue(self.category.is_active)
        self.category.is_active = False
        self.category.save(update_fields=["is_active"])
        self.category.refresh_from_db()
        self.assertFalse(self.category.is_active)

    def test_category_name_is_unique_without_case_sensitivity(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Category.objects.create(name="roads")

    def test_grievance_defaults_and_relationships(self):
        grievance = self.create_grievance(latitude="40.712800", longitude="-74.006000")

        self.assertEqual(grievance.status, Grievance.Status.SUBMITTED)
        self.assertTrue(grievance.reference_number.startswith("CIV-"))
        self.assertEqual(grievance.citizen, self.citizen)
        self.assertEqual(grievance.category, self.category)
        self.assertIsNotNone(grievance.created_at)
        self.assertIsNotNone(grievance.updated_at)
        self.assertEqual(self.citizen.grievances.get(), grievance)
        self.assertEqual(self.category.grievances.get(), grievance)

    def test_reference_numbers_are_generated_uniquely(self):
        first = self.create_grievance()
        second = self.create_grievance()
        self.assertNotEqual(first.reference_number, second.reference_number)

    def test_coordinate_range_is_enforced_by_database(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_grievance(latitude="91.000000", longitude="0.000000")

    def test_status_choices_are_enforced_by_database(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.create_grievance(status="CLOSED")

    def test_officer_deletion_clears_assignment(self):
        officer = User.objects.create_user(
            username="officer-one",
            password="test-password-123",
            role=User.Role.OFFICER,
        )
        grievance = self.create_grievance(assigned_officer=officer)

        officer.delete()
        grievance.refresh_from_db()
        self.assertIsNone(grievance.assigned_officer)

    def test_attachment_relationship_and_upload_path(self):
        grievance = self.create_grievance()
        attachment = Attachment.objects.create(
            grievance=grievance,
            file="",
            content_type="image/jpeg",
            original_filename="pothole photo.jpg",
            size_bytes=1234,
            uploaded_by=self.citizen,
        )

        self.assertEqual(grievance.attachments.get(), attachment)
        self.assertEqual(attachment.uploaded_by, self.citizen)
        upload_path = attachment_upload_path(attachment, "unsafe name?.JPG")
        self.assertTrue(upload_path.startswith(f"grievances/{grievance.reference_number}/"))
        self.assertTrue(upload_path.endswith(".jpg"))
        self.assertNotIn("unsafe name", upload_path)
