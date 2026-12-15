from django.db import migrations


CATEGORY_NAMES = (
    "Roads",
    "Water",
    "Electricity",
    "Sanitation",
    "Drainage",
    "Streetlights",
    "Other",
)


def seed_categories(apps, schema_editor):
    Category = apps.get_model("grievances", "Category")
    database = schema_editor.connection.alias

    for name in CATEGORY_NAMES:
        Category.objects.using(database).get_or_create(
            name__iexact=name,
            defaults={"name": name, "is_active": True},
        )


class Migration(migrations.Migration):
    dependencies = [("grievances", "0001_initial")]

    operations = [
        migrations.RunPython(seed_categories, migrations.RunPython.noop),
    ]
