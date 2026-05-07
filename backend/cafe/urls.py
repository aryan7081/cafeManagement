from django.urls import include
from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AccountDetailView,
    CategoryListView,
    DealListView,
    EmailTokenObtainPairView,
    OrderCreateView,
    OrderHistoryView,
    RazorpayPaymentSessionView,
    RazorpayPaymentVerifyView,
    RegisterView,
    SavedAddressViewSet,
    SiteSettingsView,
    StoreListView,
    health,
    razorpay_webhook,
)

router = DefaultRouter()
router.register(r"addresses", SavedAddressViewSet, basename="address")

urlpatterns = [
    path("health/", health),
    path("settings/", SiteSettingsView.as_view()),
    path("categories/", CategoryListView.as_view()),
    path("deals/", DealListView.as_view()),
    path("stores/", StoreListView.as_view()),
    path("orders/", OrderCreateView.as_view()),
    path(
        "orders/<int:pk>/payments/razorpay/verify/",
        RazorpayPaymentVerifyView.as_view(),
    ),
    path(
        "orders/<int:pk>/payments/razorpay/session/",
        RazorpayPaymentSessionView.as_view(),
    ),
    path("orders/history/", OrderHistoryView.as_view()),
    path("payments/razorpay/webhook/", razorpay_webhook),
    path("auth/register/", RegisterView.as_view()),
    path("auth/token/", EmailTokenObtainPairView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
    path("account/me/", AccountDetailView.as_view()),
    path("", include(router.urls)),
]
