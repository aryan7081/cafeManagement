from django.urls import include
from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .admin_analytics_views import (
    AdminAnalyticsCustomersView,
    AdminAnalyticsOrdersListView,
    AdminAnalyticsSummaryView,
    AdminAnalyticsTimeseriesView,
    AdminAnalyticsTopItemsView,
    AdminOrderQueueView,
)
from .views import (
    AccountDetailView,
    CategoryListView,
    DealListView,
    GoogleAuthView,
    OrderCreateView,
    OrderHistoryView,
    RazorpayPaymentSessionView,
    RazorpayPaymentVerifyView,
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
    path("auth/google/", GoogleAuthView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
    path("account/me/", AccountDetailView.as_view()),
    path("admin/analytics/queue/", AdminOrderQueueView.as_view()),
    path("admin/analytics/summary/", AdminAnalyticsSummaryView.as_view()),
    path("admin/analytics/timeseries/", AdminAnalyticsTimeseriesView.as_view()),
    path("admin/analytics/top-items/", AdminAnalyticsTopItemsView.as_view()),
    path("admin/analytics/customers/", AdminAnalyticsCustomersView.as_view()),
    path("admin/analytics/orders/", AdminAnalyticsOrdersListView.as_view()),
    path("", include(router.urls)),
]
