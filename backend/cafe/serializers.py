import re
import uuid
from decimal import Decimal
from typing import Optional

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    Category,
    Deal,
    MenuItem,
    Order,
    OrderLine,
    SavedAddress,
    SiteSettings,
    Store,
    UserProfile,
)
from .order_payment_display import order_payment_staff_summary

User = get_user_model()


def _username_from_email(email: str) -> str:
    """Stable unique username for Django (login uses email + JWT)."""
    email = email.strip().lower()
    local, _, domain = email.partition("@")
    base = re.sub(r"[^a-z0-9]+", "_", f"{local}_{domain}".lower()).strip("_")[:120]
    if not base:
        base = "user"
    candidate = base
    while User.objects.filter(username=candidate).exists():
        candidate = f"{base}_{uuid.uuid4().hex[:8]}"[:150]
    return candidate[:150]


def paise_to_rupee(paise: int) -> str:
    return f"{Decimal(paise) / 100:.2f}"


class MenuItemSerializer(serializers.ModelSerializer):
    price_inr = serializers.SerializerMethodField()

    class Meta:
        model = MenuItem
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "price_paise",
            "price_inr",
            "image",
            "is_available",
            "is_vegetarian",
            "calories",
            "category",
        )

    def get_price_inr(self, obj: MenuItem) -> str:
        return paise_to_rupee(obj.price_paise)


class CategorySerializer(serializers.ModelSerializer):
    items = MenuItemSerializer(many=True, read_only=True)

    class Meta:
        model = Category
        fields = (
            "id",
            "name",
            "slug",
            "sort_order",
            "image",
            "is_active",
            "items",
        )


class DealSerializer(serializers.ModelSerializer):
    price_inr = serializers.SerializerMethodField()
    was_price_inr = serializers.SerializerMethodField()
    item_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=MenuItem.objects.filter(is_available=True),
        source="items",
        write_only=True,
        required=False,
    )
    items = MenuItemSerializer(many=True, read_only=True)

    class Meta:
        model = Deal
        fields = (
            "id",
            "title",
            "slug",
            "description",
            "headline_price_paise",
            "price_inr",
            "strikethrough_price_paise",
            "was_price_inr",
            "image",
            "sort_order",
            "is_active",
            "items",
            "item_ids",
        )
        read_only_fields = ("items",)

    def get_price_inr(self, obj: Deal) -> str:
        return paise_to_rupee(obj.headline_price_paise)

    def get_was_price_inr(self, obj: Deal) -> Optional[str]:
        if obj.strikethrough_price_paise is None:
            return None
        return paise_to_rupee(obj.strikethrough_price_paise)


class StoreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Store
        fields = (
            "id",
            "name",
            "city",
            "address",
            "latitude",
            "longitude",
            "phone",
            "supports_delivery",
            "supports_dine_in",
        )


class SavedAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedAddress
        fields = (
            "id",
            "label",
            "line1",
            "line2",
            "city",
            "pincode",
            "latitude",
            "longitude",
            "is_default",
        )

    def create(self, validated_data):
        validated_data["user"] = self.context["request"].user
        if validated_data.get("is_default"):
            SavedAddress.objects.filter(
                user=validated_data["user"], is_default=True
            ).update(is_default=False)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            SavedAddress.objects.filter(user=instance.user, is_default=True).exclude(
                pk=instance.pk
            ).update(is_default=False)
        return super().update(instance, validated_data)


class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        fields = (
            "site_name",
            "tagline",
            "support_email",
            "support_phone",
            "hero_delivery_days",
            "disclaimer_images",
            "google_listing_url",
        )


class OrderLineInputSerializer(serializers.Serializer):
    menu_item_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=99)


class OrderCreateSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=Order.Mode.choices)
    store_id = serializers.IntegerField(required=False, allow_null=True)
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices)
    lines = OrderLineInputSerializer(many=True)

    def validate(self, attrs):
        if not attrs.get("lines"):
            raise serializers.ValidationError({"lines": "Cart cannot be empty."})
        return attrs


class OrderLineOutputSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderLine
        fields = (
            "id",
            "name_snapshot",
            "quantity",
            "unit_price_paise",
            "line_total_paise",
        )


class OrderSerializer(serializers.ModelSerializer):
    lines = OrderLineOutputSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = (
            "id",
            "mode",
            "status",
            "store",
            "delivery_address_snapshot",
            "subtotal_paise",
            "tax_paise",
            "total_paise",
            "payment_method",
            "payment_status",
            "created_at",
            "lines",
        )


class AdminOrderRowSerializer(serializers.ModelSerializer):
    """Staff dashboard: order row with customer resolution (registered vs guest)."""

    lines = OrderLineOutputSerializer(many=True, read_only=True)
    user_email = serializers.SerializerMethodField()
    user_display_name = serializers.SerializerMethodField()
    store_name = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "id",
            "created_at",
            "updated_at",
            "mode",
            "status",
            "payment_method",
            "payment_status",
            "subtotal_paise",
            "tax_paise",
            "total_paise",
            "guest_email",
            "guest_phone",
            "delivery_address_snapshot",
            "store",
            "store_name",
            "user_email",
            "user_display_name",
            "lines",
        )

    def get_user_email(self, obj):
        if obj.user_id:
            return obj.user.email or ""
        return (obj.guest_email or "").strip()

    def get_user_display_name(self, obj):
        if obj.user_id:
            u = obj.user
            name = f"{u.first_name or ''} {u.last_name or ''}".strip()
            return name or "Customer"
        if (obj.guest_email or obj.guest_phone):
            return "Guest checkout"
        return "—"

    def get_store_name(self, obj):
        return obj.store.name if obj.store_id else ""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data.update(order_payment_staff_summary(instance))
        return data


class RazorpayVerifySerializer(serializers.Serializer):
    razorpay_order_id = serializers.CharField(max_length=64)
    razorpay_payment_id = serializers.CharField(max_length=64)
    razorpay_signature = serializers.CharField(max_length=256)


class AccountSerializer(serializers.ModelSerializer):
    """Profile + linked User names/email for /account/me/."""

    first_name = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )
    last_name = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )

    class Meta:
        model = UserProfile
        fields = ("loyalty_points", "phone", "first_name", "last_name")

    def to_representation(self, instance):
        if instance is None:
            return {
                "email": "",
                "full_name": "",
                "first_name": "",
                "last_name": "",
                "loyalty_points": None,
                "phone": "",
                "is_staff": False,
                "is_superuser": False,
            }
        u = instance.user
        return {
            "email": u.email,
            "full_name": f"{u.first_name} {u.last_name}".strip(),
            "first_name": u.first_name or "",
            "last_name": u.last_name or "",
            "loyalty_points": instance.loyalty_points,
            "phone": instance.phone or "",
            "is_staff": bool(u.is_staff),
            "is_superuser": bool(u.is_superuser),
        }

    def update(self, instance, validated_data):
        first_name = validated_data.pop("first_name", None)
        last_name = validated_data.pop("last_name", None)
        instance = super().update(instance, validated_data)
        user = instance.user
        if first_name is not None:
            user.first_name = first_name
        if last_name is not None:
            user.last_name = last_name
        if first_name is not None or last_name is not None:
            user.save(update_fields=["first_name", "last_name"])
        return instance

