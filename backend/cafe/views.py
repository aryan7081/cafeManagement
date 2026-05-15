import json
import logging
import uuid
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Prefetch
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .google_auth import GoogleAuthError, user_from_google_claims, verify_google_id_token
from .loyalty import award_loyalty_if_needed
from .models import Category
from .models import Deal, MenuItem, Order, OrderLine, SavedAddress, SiteSettings, Store
from .models import UserProfile
from . import razorpay_service
from .serializers import (
    AccountSerializer,
    CategorySerializer,
    DealSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    RazorpayVerifySerializer,
    SavedAddressSerializer,
    SiteSettingsSerializer,
    StoreSerializer,
)

# Simple tax: 5% on subtotal (configurable via env in real prod)
TAX_RATE = Decimal("0.05")
MIN_RAZORPAY_PAISE = 100
logger = logging.getLogger(__name__)


LineBuild = Tuple[MenuItem, int, int, int]


def _compute_order_cart(
    data: Dict[str, Any],
) -> Tuple[Optional[Response], Optional[Tuple[int, int, int, List[LineBuild], Optional[Store]]]]:
    line_inputs = data["lines"]
    item_ids = [x["menu_item_id"] for x in line_inputs]
    items = {m.id: m for m in MenuItem.objects.filter(id__in=item_ids)}
    if len(items) != len(set(item_ids)):
        return (
            Response(
                {"detail": "One or more menu items were not found."},
                status=status.HTTP_400_BAD_REQUEST,
            ),
            None,
        )

    store = None
    if data.get("store_id"):
        store = Store.objects.filter(id=data["store_id"], is_active=True).first()
        if not store:
            return Response(
                {"detail": "Invalid store."}, status=status.HTTP_400_BAD_REQUEST
            ), None

    subtotal = 0
    built_lines: List[LineBuild] = []
    for row in line_inputs:
        mid = row["menu_item_id"]
        qty = row["quantity"]
        item = items[mid]
        if not item.is_available:
            return (
                Response(
                    {"detail": f'"{item.name}" is not available right now.'},
                    status=status.HTTP_400_BAD_REQUEST,
                ),
                None,
            )
        unit = item.price_paise
        line_total = unit * qty
        subtotal += line_total
        built_lines.append((item, qty, unit, line_total))

    tax = int((Decimal(subtotal) * TAX_RATE).quantize(Decimal("1")))
    total = subtotal + tax
    return None, (subtotal, tax, total, built_lines, store)


def _create_order_lines(order: Order, built_lines: List[LineBuild]) -> None:
    for item, qty, unit, line_total in built_lines:
        OrderLine.objects.create(
            order=order,
            menu_item=item,
            name_snapshot=item.name,
            quantity=qty,
            unit_price_paise=unit,
            line_total_paise=line_total,
        )


def _prefetched_order(pk: int) -> Order:
    return Order.objects.prefetch_related("lines").get(pk=pk)


def _finalize_online_payment(order: Order, payment_id: str, pay: Dict[str, Any]):
    """
    Apply a Razorpay payment verified via API (idempotent).
    Returns (ok, error_message).
    """
    ok, err = razorpay_service.validate_payment_entity(
        pay,
        expected_amount_paise=order.total_paise,
        expected_razorpay_order_id=order.razorpay_order_id,
    )
    if not ok:
        return False, err

    if order.payment_status == Order.PaymentStatus.PAID:
        if order.razorpay_payment_id == payment_id:
            return True, ""
        return False, "This order is already paid."

    if (
        Order.objects.filter(razorpay_payment_id=payment_id)
        .exclude(pk=order.pk)
        .exists()
    ):
        return False, "This payment has already been used."

    try:
        with transaction.atomic():
            locked = Order.objects.select_for_update().get(pk=order.pk)
            if locked.payment_status == Order.PaymentStatus.PAID:
                if locked.razorpay_payment_id == payment_id:
                    return True, ""
                return False, "This order is already paid."
            if (
                Order.objects.filter(razorpay_payment_id=payment_id)
                .exclude(pk=order.pk)
                .exists()
            ):
                return False, "This payment has already been used."
            locked.payment_status = Order.PaymentStatus.PAID
            locked.status = Order.Status.RECEIVED
            locked.razorpay_payment_id = payment_id
            locked.save(
                update_fields=[
                    "payment_status",
                    "status",
                    "razorpay_payment_id",
                    "updated_at",
                ]
            )
    except IntegrityError:
        logger.warning("razorpay duplicate payment_id=%s order=%s", payment_id, order.pk)
        existing = Order.objects.filter(razorpay_payment_id=payment_id).first()
        if existing and existing.pk == order.pk:
            return True, ""
        return False, "This payment has already been used."

    refreshed = Order.objects.get(pk=order.pk)
    if refreshed.user_id:
        award_loyalty_if_needed(refreshed, refreshed.user)
    return True, ""


class SiteSettingsView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request):
        return Response(SiteSettingsSerializer(SiteSettings.load()).data)


class CategoryListView(generics.ListAPIView):
    queryset = Category.objects.filter(is_active=True).prefetch_related(
        Prefetch("items", queryset=MenuItem.objects.filter(is_available=True))
    )
    serializer_class = CategorySerializer
    permission_classes = (AllowAny,)


class DealListView(generics.ListAPIView):
    queryset = Deal.objects.filter(is_active=True).prefetch_related("items")
    serializer_class = DealSerializer
    permission_classes = (AllowAny,)


class StoreListView(generics.ListAPIView):
    serializer_class = StoreSerializer
    permission_classes = (AllowAny,)

    def get_queryset(self):
        qs = Store.objects.filter(is_active=True)
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(city__iexact=city.strip())
        return qs


class GoogleAuthView(APIView):
    """
    Exchange a Google Identity Services `credential` JWT for API JWTs.
    Request body: {"id_token": "<credential>"}
    """

    permission_classes = (AllowAny,)

    def post(self, request):
        from rest_framework_simplejwt.tokens import RefreshToken

        raw = (request.data.get("id_token") or "").strip()
        if not raw:
            return Response(
                {"detail": "id_token is required.", "code": "missing_token"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            claims = verify_google_id_token(raw)
        except GoogleAuthError as e:
            st = (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if e.code == "not_configured"
                else status.HTTP_401_UNAUTHORIZED
            )
            return Response({"detail": e.message, "code": e.code}, status=st)
        user = user_from_google_claims(claims)
        if not user.is_active:
            return Response(
                {"detail": "Account is disabled.", "code": "disabled"},
                status=status.HTTP_403_FORBIDDEN,
            )
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }
        )


class OrderCreateView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        ser = OrderCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        user = request.user

        err, bundle = _compute_order_cart(data)
        if err:
            return err
        assert bundle is not None
        subtotal, tax, total, built_lines, store = bundle
        payment_method = data["payment_method"]

        if payment_method == Order.PaymentMethod.RAZORPAY:
            if not razorpay_service.razorpay_configured():
                return Response(
                    {
                        "detail": "Online payment is not available right now. "
                        "Choose pay at store or try again later."
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            if total < MIN_RAZORPAY_PAISE:
                return Response(
                    {
                        "detail": "Order total is too small for online payment "
                        f"(minimum ₹{MIN_RAZORPAY_PAISE / 100:.2f})."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order: Optional[Order] = None
            try:
                with transaction.atomic():
                    order = Order.objects.create(
                        user=user,
                        guest_email="",
                        guest_phone="",
                        mode=data["mode"],
                        store=store,
                        delivery_address_snapshot="",
                        subtotal_paise=subtotal,
                        tax_paise=tax,
                        total_paise=total,
                        status=Order.Status.WAITING_PAYMENT,
                        payment_method=payment_method,
                        payment_status=Order.PaymentStatus.PENDING,
                    )
                    _create_order_lines(order, built_lines)

                rp = razorpay_service.create_order(
                    amount_paise=total,
                    receipt=f"ord_{order.pk}",
                    notes={"internal_order_id": str(order.pk)},
                )
            except Exception:
                logger.exception("Razorpay order creation failed for order draft")
                if order is not None:
                    order.delete()
                return Response(
                    {"detail": "Could not start payment. Please try again."},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            order.razorpay_order_id = rp["id"]
            order.save(update_fields=["razorpay_order_id", "updated_at"])
            fresh = _prefetched_order(order.pk)
            return Response(
                {
                    "order": OrderSerializer(fresh).data,
                    "razorpay": {
                        "key_id": settings.RAZORPAY_KEY_ID,
                        "order_id": rp["id"],
                        "amount": total,
                        "currency": "INR",
                    },
                },
                status=status.HTTP_201_CREATED,
            )

        with transaction.atomic():
            order = Order.objects.create(
                user=user,
                guest_email="",
                guest_phone="",
                mode=data["mode"],
                store=store,
                delivery_address_snapshot="",
                subtotal_paise=subtotal,
                tax_paise=tax,
                total_paise=total,
                status=Order.Status.RECEIVED,
                payment_method=payment_method,
                payment_status=Order.PaymentStatus.NOT_REQUIRED,
            )
            _create_order_lines(order, built_lines)

        award_loyalty_if_needed(order, user)
        fresh = _prefetched_order(order.pk)
        return Response(
            {"order": OrderSerializer(fresh).data, "razorpay": None},
            status=status.HTTP_201_CREATED,
        )


class RazorpayPaymentVerifyView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, pk: int):
        ser = RazorpayVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        order = Order.objects.filter(pk=pk, user=request.user).first()
        if not order:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if order.payment_method != Order.PaymentMethod.RAZORPAY:
            return Response(
                {"detail": "This order does not use online payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.payment_status == Order.PaymentStatus.PAID:
            fresh = _prefetched_order(order.pk)
            return Response({"order": OrderSerializer(fresh).data})

        v = ser.validated_data
        rid = v["razorpay_order_id"].strip()
        pid = v["razorpay_payment_id"].strip()
        sig = v["razorpay_signature"].strip()

        if rid != order.razorpay_order_id:
            return Response(
                {"detail": "Checkout session does not match this order. "
                "Start checkout again from your cart or account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not razorpay_service.verify_payment_signature(rid, pid, sig):
            return Response(
                {"detail": "Payment verification failed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            pay = razorpay_service.fetch_payment(pid)
        except Exception:
            logger.exception("Razorpay fetch payment failed payment_id=%s", pid)
            return Response(
                {"detail": "Could not confirm payment with Razorpay."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        ok, msg = _finalize_online_payment(order, pid, pay)
        if not ok:
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
        fresh = _prefetched_order(order.pk)
        return Response({"order": OrderSerializer(fresh).data})


class RazorpayPaymentSessionView(APIView):
    """Issue a fresh Razorpay order for an unpaid web order (retry / resume)."""

    permission_classes = (IsAuthenticated,)

    def post(self, request, pk: int):
        if not razorpay_service.razorpay_configured():
            return Response(
                {"detail": "Online payment is not available right now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        order = Order.objects.filter(pk=pk, user=request.user).first()
        if not order:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if order.payment_method != Order.PaymentMethod.RAZORPAY:
            return Response(
                {"detail": "This order does not use online payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(
                {"detail": "This order is already paid."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.status != Order.Status.WAITING_PAYMENT:
            return Response(
                {"detail": "This order cannot accept a new payment session."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.total_paise < MIN_RAZORPAY_PAISE:
            return Response(
                {"detail": "Order total is too small for online payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
                rp = razorpay_service.create_order(
                    amount_paise=order.total_paise,
                    receipt=f"o{order.pk}_{uuid.uuid4().hex[:12]}"[:40],
                    notes={"internal_order_id": str(order.pk)},
                )
        except Exception:
            logger.exception("Razorpay session refresh failed order=%s", pk)
            return Response(
                {"detail": "Could not start payment. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        order.razorpay_order_id = rp["id"]
        order.save(update_fields=["razorpay_order_id", "updated_at"])
        fresh = _prefetched_order(order.pk)
        return Response(
            {
                "order": OrderSerializer(fresh).data,
                "razorpay": {
                    "key_id": settings.RAZORPAY_KEY_ID,
                    "order_id": rp["id"],
                    "amount": order.total_paise,
                    "currency": "INR",
                },
            }
        )


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def razorpay_webhook(request):
    raw = request.body
    sig = request.META.get("HTTP_X_RAZORPAY_SIGNATURE")
    if not razorpay_service.verify_webhook(raw, sig):
        return Response(
            {"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST
        )

    try:
        payload = json.loads(raw.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return Response({"detail": "Invalid payload."}, status=status.HTTP_400_BAD_REQUEST)

    event = (payload.get("event") or "").lower()
    if event not in frozenset(
        ("payment.authorized", "payment.captured", "order.paid")
    ):
        return Response({"status": "ignored"})

    entity: Optional[Dict[str, Any]] = None
    pl = payload.get("payload") or {}
    if "payment" in pl and isinstance(pl["payment"], dict):
        entity = pl["payment"].get("entity")
    if entity is None and event == "order.paid":
        ord_wrap = pl.get("order")
        if isinstance(ord_wrap, dict):
            ord_ent = ord_wrap.get("entity") or {}
            pay_id = ord_ent.get("payment_id")
            if pay_id:
                try:
                    entity = razorpay_service.fetch_payment(pay_id)
                except Exception:
                    logger.exception("webhook order.paid fetch failed")

    if not isinstance(entity, dict) or not entity.get("id"):
        return Response({"status": "ignored"})

    payment_id = entity["id"]
    rp_order_id = entity.get("order_id")
    if not rp_order_id:
        return Response({"status": "ignored"})

    order = Order.objects.filter(razorpay_order_id=rp_order_id).first()
    if not order:
        logger.warning("webhook: no order for razorpay_order_id=%s", rp_order_id)
        return Response({"status": "ignored"})

    try:
        pay = razorpay_service.fetch_payment(payment_id)
    except Exception:
        logger.exception("webhook fetch payment failed id=%s", payment_id)
        return Response(
            {"detail": "Fetch failed."}, status=status.HTTP_502_BAD_GATEWAY
        )

    ok, msg = _finalize_online_payment(order, payment_id, pay)
    if not ok:
        logger.warning(
            "webhook finalize failed order=%s msg=%s", order.pk, msg,
        )
        return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
    return Response({"status": "ok"})


class OrderHistoryView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("lines")


class SavedAddressViewSet(viewsets.ModelViewSet):
    serializer_class = SavedAddressSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        return SavedAddress.objects.filter(user=self.request.user)


class AccountDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AccountSerializer
    permission_classes = (IsAuthenticated,)

    def get_object(self):
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        return profile


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request):
    return Response({"status": "ok"})
