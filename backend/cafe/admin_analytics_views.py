"""
Staff-only analytics JSON API. All queries are scoped by optional date range (IST calendar days).
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any, Dict, List, Optional, Tuple

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order, OrderLine
from .order_payment_display import order_payment_staff_summary
from .permissions import IsStaffUser
from .serializers import AdminOrderRowSerializer


MAX_RANGE_DAYS = 366


def _parse_date_range(request) -> Tuple[Optional[Tuple[datetime, datetime]], Optional[Response]]:
    """Return (start, end) datetimes inclusive of whole days in current timezone, or error Response."""
    now = timezone.localtime(timezone.now())
    today: date = now.date()
    default_from = today - timedelta(days=29)

    raw_from = request.query_params.get("from") or default_from.isoformat()
    raw_to = request.query_params.get("to") or today.isoformat()

    try:
        d_from = date.fromisoformat(str(raw_from)[:10])
        d_to = date.fromisoformat(str(raw_to)[:10])
    except ValueError:
        return None, Response(
            {"detail": "Invalid date. Use YYYY-MM-DD for from and to.", "code": "bad_date"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if d_from > d_to:
        return None, Response(
            {"detail": "'from' must be on or before 'to'.", "code": "bad_range"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if (d_to - d_from).days > MAX_RANGE_DAYS:
        return None, Response(
            {
                "detail": f"Range cannot exceed {MAX_RANGE_DAYS} days.",
                "code": "range_too_large",
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    tz = timezone.get_current_timezone()
    start = timezone.make_aware(datetime.combine(d_from, time.min), tz)
    end = timezone.make_aware(datetime.combine(d_to, time.max), tz)
    return (start, end), None


class AdminAnalyticsSummaryView(APIView):
    permission_classes = (IsAuthenticated, IsStaffUser)

    def get(self, request):
        bounds, err = _parse_date_range(request)
        if err:
            return err
        assert bounds is not None
        start, end = bounds

        qs = Order.objects.filter(created_at__gte=start, created_at__lte=end)
        cancelled = Q(status=Order.Status.CANCELLED)

        total_orders = qs.count()
        cancelled_orders = qs.filter(cancelled).count()
        active_orders = total_orders - cancelled_orders

        revenue_row = qs.exclude(cancelled).aggregate(s=Sum("total_paise"))
        revenue_paise = int(revenue_row["s"] or 0)

        online_paid_row = qs.exclude(cancelled).filter(
            payment_status=Order.PaymentStatus.PAID
        ).aggregate(s=Sum("total_paise"))
        online_paid_paise = int(online_paid_row["s"] or 0)

        avg_paise = int(revenue_paise / active_orders) if active_orders else 0

        unique_users = (
            qs.exclude(cancelled)
            .exclude(user__isnull=True)
            .values("user_id")
            .distinct()
            .count()
        )

        by_mode = dict(
            qs.exclude(cancelled)
            .values("mode")
            .annotate(c=Count("id"))
            .values_list("mode", "c")
        )
        by_payment_method = dict(
            qs.exclude(cancelled)
            .values("payment_method")
            .annotate(c=Count("id"))
            .values_list("payment_method", "c")
        )
        by_status = dict(
            qs.values("status").annotate(c=Count("id")).values_list("status", "c")
        )

        by_payment_status = dict(
            qs.exclude(cancelled)
            .values("payment_status")
            .annotate(c=Count("id"))
            .values_list("payment_status", "c")
        )

        waiting_pay = qs.filter(status=Order.Status.WAITING_PAYMENT).count()

        return Response(
            {
                "from": start.date().isoformat(),
                "to": end.date().isoformat(),
                "orders_total": total_orders,
                "orders_active": active_orders,
                "orders_cancelled": cancelled_orders,
                "orders_waiting_payment": waiting_pay,
                "revenue_paise": revenue_paise,
                "revenue_inr": f"{(revenue_paise / 100):.2f}",
                "online_paid_paise": online_paid_paise,
                "online_paid_inr": f"{(online_paid_paise / 100):.2f}",
                "avg_order_value_paise": avg_paise,
                "avg_order_value_inr": f"{(avg_paise / 100):.2f}",
                "unique_customers_with_account": unique_users,
                "by_mode": by_mode,
                "by_payment_method": by_payment_method,
                "by_status": by_status,
                "by_payment_status": by_payment_status,
            }
        )


class AdminAnalyticsTimeseriesView(APIView):
    permission_classes = (IsAuthenticated, IsStaffUser)

    def get(self, request):
        bounds, err = _parse_date_range(request)
        if err:
            return err
        assert bounds is not None
        start, end = bounds

        qs = (
            Order.objects.filter(created_at__gte=start, created_at__lte=end)
            .exclude(status=Order.Status.CANCELLED)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(
                orders=Count("id"),
                revenue_paise=Sum("total_paise"),
            )
            .order_by("day")
        )
        series: List[Dict[str, Any]] = []
        for row in qs:
            day = row["day"]
            rev = int(row["revenue_paise"] or 0)
            series.append(
                {
                    "date": day.isoformat() if hasattr(day, "isoformat") else str(day),
                    "orders": row["orders"],
                    "revenue_paise": rev,
                    "revenue_inr": f"{(rev / 100):.2f}",
                }
            )
        return Response({"date_range": {"from": start.date().isoformat(), "to": end.date().isoformat()}, "series": series})


class AdminAnalyticsTopItemsView(APIView):
    permission_classes = (IsAuthenticated, IsStaffUser)

    def get(self, request):
        bounds, err = _parse_date_range(request)
        if err:
            return err
        assert bounds is not None
        start, end = bounds

        limit = min(int(request.query_params.get("limit") or 12), 50)

        rows = (
            OrderLine.objects.filter(
                order__created_at__gte=start,
                order__created_at__lte=end,
            )
            .exclude(order__status=Order.Status.CANCELLED)
            .values("name_snapshot")
            .annotate(
                units_sold=Sum("quantity"),
                revenue_paise=Sum("line_total_paise"),
                orders_touching=Count("order", distinct=True),
            )
            .order_by("-revenue_paise")[:limit]
        )
        out = []
        for r in rows:
            rev = int(r["revenue_paise"] or 0)
            out.append(
                {
                    "name": r["name_snapshot"],
                    "units_sold": int(r["units_sold"] or 0),
                    "revenue_paise": rev,
                    "revenue_inr": f"{(rev / 100):.2f}",
                    "orders_count": int(r["orders_touching"] or 0),
                }
            )
        return Response({"items": out})


class AdminAnalyticsCustomersView(APIView):
    permission_classes = (IsAuthenticated, IsStaffUser)

    def get(self, request):
        bounds, err = _parse_date_range(request)
        if err:
            return err
        assert bounds is not None
        start, end = bounds

        limit = min(int(request.query_params.get("limit") or 15), 100)

        rows = (
            Order.objects.filter(
                created_at__gte=start,
                created_at__lte=end,
                user__isnull=False,
            )
            .exclude(status=Order.Status.CANCELLED)
            .values(
                "user_id",
                "user__email",
                "user__first_name",
                "user__last_name",
            )
            .annotate(
                order_count=Count("id"),
                spent_paise=Sum("total_paise"),
            )
            .order_by("-spent_paise")[:limit]
        )
        customers: List[Dict[str, Any]] = []
        for r in rows:
            fn = r["user__first_name"] or ""
            ln = r["user__last_name"] or ""
            spent = int(r["spent_paise"] or 0)
            customers.append(
                {
                    "user_id": r["user_id"],
                    "email": r["user__email"] or "",
                    "name": f"{fn} {ln}".strip() or "—",
                    "orders": int(r["order_count"] or 0),
                    "spent_paise": spent,
                    "spent_inr": f"{(spent / 100):.2f}",
                }
            )
        return Response({"customers": customers})


MAX_QUEUE_ROWS = 150

QUEUE_ACTIVE_STATUSES = frozenset(
    {
        Order.Status.RECEIVED,
        Order.Status.PREPARING,
        Order.Status.READY,
        Order.Status.OUT_FOR_DELIVERY,
        Order.Status.WAITING_PAYMENT,
    }
)


def _queue_order_payload(order: Order, now: datetime) -> Dict[str, Any]:
    if order.user_id:
        u = order.user
        cust_name = f"{u.first_name or ''} {u.last_name or ''}".strip() or "Customer"
        cust_email = u.email or ""
    else:
        cust_name = "Guest"
        if order.guest_email or order.guest_phone:
            cust_name = "Guest checkout"
        cust_email = (order.guest_email or "").strip()
    lines = [
        {"name_snapshot": ln.name_snapshot, "quantity": int(ln.quantity)}
        for ln in order.lines.all()
    ]
    delta = now - order.created_at
    minutes = max(0, int(delta.total_seconds() // 60))
    total = int(order.total_paise)
    pay = order_payment_staff_summary(order)
    return {
        "id": order.pk,
        "created_at": order.created_at.isoformat(),
        "minutes_waiting": minutes,
        "status": order.status,
        "mode": order.mode,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        **pay,
        "customer_name": cust_name,
        "customer_email": cust_email,
        "guest_phone": (order.guest_phone or "").strip(),
        "store_name": order.store.name if order.store_id else "",
        "delivery_summary": (order.delivery_address_snapshot or "")[:220],
        "total_paise": total,
        "total_inr": f"{(total / 100):.2f}",
        "lines": lines,
    }


class AdminOrderQueueView(APIView):
    """
    Live operational queue: open orders in FIFO order so the line is fair.
    - prepare_now: ready for kitchen / counter (excludes online checkout not paid).
    - payment_hold: waiting for Razorpay / online payment — do not start prep.
    """

    permission_classes = (IsAuthenticated, IsStaffUser)

    def get(self, request):
        now = timezone.now()
        qs = (
            Order.objects.filter(status__in=QUEUE_ACTIVE_STATUSES)
            .select_related("user", "store")
            .prefetch_related("lines")
            .order_by("created_at", "id")
        )

        sid = request.query_params.get("store_id")
        if sid and str(sid).isdigit():
            qs = qs.filter(store_id=int(sid))

        prepare_now: List[Dict[str, Any]] = []
        payment_hold: List[Dict[str, Any]] = []

        for order in qs[:MAX_QUEUE_ROWS]:
            payload = _queue_order_payload(order, now)
            if order.status == Order.Status.WAITING_PAYMENT:
                payment_hold.append(payload)
            else:
                prepare_now.append(payload)

        for i, row in enumerate(prepare_now, start=1):
            row["queue_position"] = i
        for i, row in enumerate(payment_hold, start=1):
            row["queue_position"] = i

        return Response(
            {
                "generated_at": now.isoformat(),
                "prepare_now": prepare_now,
                "payment_hold": payment_hold,
                "counts": {
                    "prepare_now": len(prepare_now),
                    "payment_hold": len(payment_hold),
                },
            }
        )


class AdminOrdersPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class AdminAnalyticsOrdersListView(ListAPIView):
    permission_classes = (IsAuthenticated, IsStaffUser)
    serializer_class = AdminOrderRowSerializer
    pagination_class = AdminOrdersPagination

    def get(self, request, *args, **kwargs):
        bounds, err = _parse_date_range(request)
        if err:
            return err
        self._bounds = bounds
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        bounds = getattr(self, "_bounds", None)
        if bounds is None:
            return Order.objects.none()
        start, end = bounds
        qs = Order.objects.filter(created_at__gte=start, created_at__lte=end)
        st = self.request.query_params.get("status")
        if st:
            qs = qs.filter(status=st.strip())
        mode = self.request.query_params.get("mode")
        if mode in ("delivery", "dine_in"):
            qs = qs.filter(mode=mode)

        user_q = self.request.query_params.get("q")
        if user_q and len(user_q.strip()) >= 2:
            q = user_q.strip()
            qs = qs.filter(
                Q(user__email__icontains=q)
                | Q(user__first_name__icontains=q)
                | Q(user__last_name__icontains=q)
                | Q(guest_email__icontains=q)
            )

        return (
            qs.select_related("user", "store")
            .prefetch_related("lines")
            .order_by("-created_at")
        )
