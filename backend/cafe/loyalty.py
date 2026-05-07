from django.db import transaction

from .models import Order, UserProfile


def award_loyalty_if_needed(order: Order, user) -> None:
    """Idempotent loyalty credit tied to this order (prevents double award)."""
    if order.loyalty_awarded_paise:
        return
    total = order.total_paise
    increment = min(total // 100, 500)
    if increment <= 0:
        return
    with transaction.atomic():
        locked = Order.objects.select_for_update().get(pk=order.pk)
        if locked.loyalty_awarded_paise:
            return
        if not UserProfile.objects.filter(user=user).exists():
            UserProfile.objects.create(user=user)
        profile = UserProfile.objects.select_for_update().get(user=user)
        Order.objects.filter(pk=order.pk).update(loyalty_awarded_paise=total)
        UserProfile.objects.filter(pk=profile.pk).update(
            loyalty_points=profile.loyalty_points + increment
        )
