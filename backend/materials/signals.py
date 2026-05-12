import os
from django.db.models.signals import post_delete, pre_save
from django.dispatch import receiver
from .models import Material

@receiver(post_delete, sender=Material)
def delete_material_image_on_delete(sender, instance, **kwargs):
    """Deletes product image from filesystem when Material object is deleted."""
    if instance.image:
        if os.path.isfile(instance.image.path):
            os.remove(instance.image.path)

@receiver(pre_save, sender=Material)
def delete_old_material_image_on_change(sender, instance, **kwargs):
    """Deletes old product image from filesystem when Material object is updated with a new image."""
    if not instance.pk:
        return False

    try:
        old_file = Material.objects.get(pk=instance.pk).image
    except Material.DoesNotExist:
        return False

    new_file = instance.image
    if not old_file == new_file:
        if old_file and os.path.isfile(old_file.path):
            os.remove(old_file.path)
