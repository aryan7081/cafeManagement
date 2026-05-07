from django.contrib import admin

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


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "sort_order", "is_active")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "price_paise", "is_available")
    list_filter = ("category", "is_available", "is_vegetarian")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name", "description")


@admin.register(Deal)
class DealAdmin(admin.ModelAdmin):
    list_display = ("title", "headline_price_paise", "is_active", "sort_order")
    filter_horizontal = ("items",)
    prepopulated_fields = {"slug": ("title",)}


@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ("name", "city", "supports_delivery", "is_active")
    list_filter = ("city", "is_active")


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "loyalty_points", "phone")


@admin.register(SavedAddress)
class SavedAddressAdmin(admin.ModelAdmin):
    list_display = ("user", "label", "city", "is_default")


class OrderLineInline(admin.TabularInline):
    model = OrderLine
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "mode",
        "status",
        "payment_method",
        "payment_status",
        "total_paise",
        "created_at",
    )
    list_filter = ("status", "mode", "payment_method", "payment_status")
    inlines = (OrderLineInline,)
    readonly_fields = ("created_at", "updated_at")


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return not SiteSettings.objects.exists()
