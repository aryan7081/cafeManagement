"""Human-readable payment state for staff dashboards."""

from __future__ import annotations

from typing import Any, Dict

from .models import Order


def order_payment_staff_summary(order: Order) -> Dict[str, Any]:
    """
    Staff-facing labels: paid online vs pay at pickup vs still in checkout.
    """
    if order.payment_method == Order.PaymentMethod.PAY_AT_STORE:
        return {
            "payment_collect": "at_pickup",
            "payment_label": "Pay on pickup / at store",
            "payment_detail": "No online charge — customer pays when they collect or at the counter.",
            "is_paid_online": False,
        }

    if order.payment_method == Order.PaymentMethod.RAZORPAY:
        if order.payment_status == Order.PaymentStatus.PAID:
            return {
                "payment_collect": "paid_online",
                "payment_label": "Paid online",
                "payment_detail": "Razorpay confirmed — money received.",
                "is_paid_online": True,
            }
        if order.payment_status == Order.PaymentStatus.PENDING:
            return {
                "payment_collect": "online_pending",
                "payment_label": "Awaiting online payment",
                "payment_detail": "Checkout not finished or payment not confirmed yet.",
                "is_paid_online": False,
            }
        if order.payment_status == Order.PaymentStatus.FAILED:
            return {
                "payment_collect": "online_failed",
                "payment_label": "Online payment failed",
                "payment_detail": "Customer may need to retry or pay at the store.",
                "is_paid_online": False,
            }

    return {
        "payment_collect": "other",
        "payment_label": "Payment",
        "payment_detail": "",
        "is_paid_online": order.payment_status == Order.PaymentStatus.PAID,
    }
