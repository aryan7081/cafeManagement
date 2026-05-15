from django.conf import settings
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    sort_order = models.PositiveIntegerField(default=0)
    image = models.URLField(blank=True, help_text="Hero / category image URL")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("sort_order", "name")
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name


class MenuItem(models.Model):
    category = models.ForeignKey(
        Category, related_name="items", on_delete=models.CASCADE
    )
    name = models.CharField(max_length=200)
    slug = models.SlugField()
    description = models.TextField(blank=True)
    price_paise = models.PositiveIntegerField(
        help_text="Price in smallest currency unit (paise for INR)"
    )
    image = models.URLField(blank=True)
    is_available = models.BooleanField(default=True)
    is_vegetarian = models.BooleanField(default=False)
    calories = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ("category", "name")
        unique_together = (("category", "slug"),)

    def __str__(self) -> str:
        return self.name


class Deal(models.Model):
    title = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    headline_price_paise = models.PositiveIntegerField(
        help_text="Displayed bundle price in paise"
    )
    strikethrough_price_paise = models.PositiveIntegerField(
        null=True, blank=True, help_text="Optional “was” price"
    )
    image = models.URLField(blank=True)
    items = models.ManyToManyField(MenuItem, related_name="deals", blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("sort_order", "title")

    def __str__(self) -> str:
        return self.title


class Store(models.Model):
    name = models.CharField(max_length=200)
    city = models.CharField(max_length=120)
    address = models.TextField()
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    phone = models.CharField(max_length=32, blank=True)
    supports_delivery = models.BooleanField(default=True)
    supports_dine_in = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("city", "name")

    def __str__(self) -> str:
        return f"{self.name} ({self.city})"


class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    loyalty_points = models.PositiveIntegerField(default=0)
    phone = models.CharField(max_length=20, blank=True)

    def __str__(self) -> str:
        return self.user.get_username()


class SavedAddress(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_addresses",
    )
    label = models.CharField(max_length=80)
    line1 = models.CharField(max_length=255)
    line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=120)
    pincode = models.CharField(max_length=12)
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ("-is_default", "label")

    def __str__(self) -> str:
        return f"{self.label} — {self.city}"


class Order(models.Model):
    class Mode(models.TextChoices):
        DELIVERY = "delivery", "Delivery"
        DINE_IN = "dine_in", "Dine in / takeaway"

    class Status(models.TextChoices):
        WAITING_PAYMENT = "waiting_payment", "Waiting for online payment"
        RECEIVED = "received", "Received"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentMethod(models.TextChoices):
        PAY_AT_STORE = "pay_at_store", "Pay at store / on pickup"
        RAZORPAY = "razorpay", "Pay online (Razorpay)"

    class PaymentStatus(models.TextChoices):
        NOT_REQUIRED = "not_required", "No online payment"
        PENDING = "pending", "Payment pending"
        PAID = "paid", "Paid online"
        FAILED = "failed", "Online payment failed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
    )
    guest_email = models.EmailField(blank=True)
    guest_phone = models.CharField(max_length=20, blank=True)
    mode = models.CharField(max_length=20, choices=Mode.choices, default=Mode.DELIVERY)
    status = models.CharField(
        max_length=32, choices=Status.choices, default=Status.RECEIVED
    )
    store = models.ForeignKey(
        Store, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    delivery_address_snapshot = models.TextField(blank=True)
    subtotal_paise = models.PositiveIntegerField(default=0)
    tax_paise = models.PositiveIntegerField(default=0)
    total_paise = models.PositiveIntegerField(default=0)
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.PAY_AT_STORE,
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.NOT_REQUIRED,
    )
    razorpay_order_id = models.CharField(max_length=64, blank=True, db_index=True)
    razorpay_payment_id = models.CharField(
        max_length=64, blank=True, unique=True, null=True
    )
    loyalty_awarded_paise = models.PositiveIntegerField(
        default=0,
        help_text="Subtotal basis used for loyalty; avoids double credit.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"Order #{self.pk}"


class OrderLine(models.Model):
    order = models.ForeignKey(Order, related_name="lines", on_delete=models.CASCADE)
    menu_item = models.ForeignKey(
        MenuItem, on_delete=models.SET_NULL, null=True, related_name="order_lines"
    )
    name_snapshot = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField(default=1)
    unit_price_paise = models.PositiveIntegerField()
    line_total_paise = models.PositiveIntegerField()

    def __str__(self) -> str:
        return f"{self.quantity}× {self.name_snapshot}"


class SiteSettings(models.Model):
    """Singleton-style config editable in admin."""

    site_name = models.CharField(max_length=120, default="Your Cafe")
    tagline = models.CharField(max_length=255, blank=True)
    support_email = models.EmailField(blank=True)
    support_phone = models.CharField(max_length=32, blank=True)
    hero_delivery_days = models.CharField(max_length=120, blank=True)
    disclaimer_images = models.TextField(
        blank=True,
        default="Images are illustrative and for representation only.",
    )
    google_listing_url = models.URLField(
        blank=True,
        help_text="Google Business Profile or Maps share link (Reviews, directions).",
    )

    class Meta:
        verbose_name_plural = "site settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
