import re
import uuid
from decimal import Decimal
from typing import Optional

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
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


class RazorpayVerifySerializer(serializers.Serializer):
    razorpay_order_id = serializers.CharField(max_length=64)
    razorpay_payment_id = serializers.CharField(max_length=64)
    razorpay_signature = serializers.CharField(max_length=256)


class RegisterSerializer(serializers.Serializer):
    """Sign up with email, password, and full display name."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    full_name = serializers.CharField(max_length=200, trim_whitespace=True)

    def validate_email(self, value):
        e = value.strip().lower()
        if User.objects.filter(email__iexact=e).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return e

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_full_name(self, value):
        name = value.strip()
        if len(name) < 2:
            raise serializers.ValidationError("Please enter your full name.")
        return name

    def create(self, validated_data):
        email = validated_data["email"]
        password = validated_data["password"]
        full_name = validated_data["full_name"].strip()
        parts = full_name.split(None, 1)
        first_name = parts[0][:150]
        last_name = (parts[1] if len(parts) > 1 else "")[:150]
        username = _username_from_email(email)
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        UserProfile.objects.create(user=user)
        return user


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
            }
        u = instance.user
        return {
            "email": u.email,
            "full_name": f"{u.first_name} {u.last_name}".strip(),
            "first_name": u.first_name or "",
            "last_name": u.last_name or "",
            "loyalty_points": instance.loyalty_points,
            "phone": instance.phone or "",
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


class EmailTokenObtainPairSerializer(serializers.Serializer):
    email = serializers.EmailField(write_only=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        from rest_framework_simplejwt.tokens import RefreshToken

        email = attrs["email"].strip().lower()
        password = attrs["password"]
        user = User.objects.filter(email__iexact=email).first()
        if user is None or not user.check_password(password):
            raise serializers.ValidationError(
                {"detail": "Invalid email or password."}
            )
        if not user.is_active:
            raise serializers.ValidationError({"detail": "Account is disabled."})
        refresh = RefreshToken.for_user(user)
        return {
            "refresh": str(refresh),
            "access": str(refresh.access_token),
        }
