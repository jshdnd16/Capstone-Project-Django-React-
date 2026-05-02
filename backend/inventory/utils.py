# inventory/utils.py
# Core business logic for stock movements.
# Views call these functions — they never update Inventory directly.
#
# Every stock change:
# 1. Creates an InventoryTransaction (permanent audit trail)
# 2. Updates Inventory.quantity (current balance)
# Both happen inside an atomic transaction so they always stay in sync.

from django.db import transaction as db_transaction
from .models import Inventory, InventoryTransaction


def get_or_create_inventory(material):
    """
    Get the Inventory row for a material.
    If it doesn't exist yet, create it with quantity=0.
    """
    inv, _ = Inventory.objects.get_or_create(
        material=material,
        defaults={'quantity': 0}
    )
    return inv


@db_transaction.atomic
def apply_stock_in(material, quantity, user,
                   reference_type='MANUAL', reference_id=None, remarks=''):
    """
    Add stock and record the transaction.
    The @atomic decorator ensures both the Inventory update AND
    the Transaction record succeed together, or neither does.
    """
    inv = get_or_create_inventory(material)
    before = inv.quantity
    inv.quantity += quantity
    inv.save()

    InventoryTransaction.objects.create(
        material=material,
        user=user,
        transaction_type='IN',
        quantity=quantity,
        quantity_before=before,
        quantity_after=inv.quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        remarks=remarks,
    )
    return inv


@db_transaction.atomic
def apply_stock_out(material, quantity, user,
                    reference_type='MANUAL', reference_id=None, remarks=''):
    """
    Deduct stock and record the transaction.
    Raises ValueError if there is not enough stock.
    """
    inv = get_or_create_inventory(material)

    if inv.quantity < quantity:
        raise ValueError(
            f'Insufficient stock for {material.name}. '
            f'Available: {inv.quantity} {material.unit}, '
            f'Requested: {quantity} {material.unit}.'
        )

    before = inv.quantity
    inv.quantity -= quantity
    inv.save()

    InventoryTransaction.objects.create(
        material=material,
        user=user,
        transaction_type='OUT',
        quantity=quantity,
        quantity_before=before,
        quantity_after=inv.quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        remarks=remarks,
    )
    return inv


@db_transaction.atomic
def apply_adjustment(material, new_quantity, user, reason='', remarks=''):
    """
    Set stock to an exact quantity (after a physical recount).
    Records the difference as an ADJUSTMENT transaction.
    """
    inv = get_or_create_inventory(material)
    before = inv.quantity
    delta = new_quantity - before
    inv.quantity = new_quantity
    inv.save()

    full_remarks = f'Reason: {reason}. {remarks}'.strip('. ')

    InventoryTransaction.objects.create(
        material=material,
        user=user,
        transaction_type='ADJUSTMENT',
        quantity=abs(delta),
        quantity_before=before,
        quantity_after=new_quantity,
        reference_type='ADJUSTMENT',
        remarks=full_remarks,
    )
    return inv, delta