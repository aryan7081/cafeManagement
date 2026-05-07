import base64
import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.request
from typing import Any, Dict, Optional, Tuple

from django.conf import settings

logger = logging.getLogger(__name__)

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"


def razorpay_configured() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


def _auth_header() -> str:
    raw = f"{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}".encode()
    return "Basic " + base64.b64encode(raw).decode("ascii")


def _request_json(method: str, path: str, body: Optional[dict] = None) -> dict:
    url = f"{RAZORPAY_API_BASE}{path}"
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", _auth_header())
    if body is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", errors="replace")
        try:
            err_json = json.loads(text)
            desc = err_json.get("error", {}).get("description") or text
        except json.JSONDecodeError:
            desc = text or e.reason
        logger.warning("Razorpay API error %s %s: %s", method, path, desc)
        raise RuntimeError(desc) from e


def create_order(
    *,
    amount_paise: int,
    receipt: str,
    notes: Dict[str, str],
) -> Dict[str, Any]:
    payload = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt[:40],
        "notes": notes,
    }
    return _request_json("POST", "/orders", payload)


def verify_payment_signature(
    razorpay_order_id: str, razorpay_payment_id: str, signature: str
) -> bool:
    if not settings.RAZORPAY_KEY_SECRET or not signature:
        return False
    msg = f"{razorpay_order_id}|{razorpay_payment_id}".encode()
    digest = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode(),
        msg,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(digest, signature)


def fetch_payment(payment_id: str) -> Dict[str, Any]:
    return _request_json("GET", f"/payments/{payment_id}")


def verify_webhook(body: bytes, signature: Optional[str]) -> bool:
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if secret:
        if not signature:
            return False
        digest = hmac.new(secret, body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(digest, signature)
    # Local dev: client-side verify + payment fetch still enforce correctness.
    if settings.DEBUG:
        logger.warning(
            "Razorpay webhook: no RAZORPAY_WEBHOOK_SECRET; skipping signature check (DEBUG only)."
        )
        return True
    return False


def validate_payment_entity(
    pay: Dict[str, Any],
    *,
    expected_amount_paise: int,
    expected_razorpay_order_id: str,
) -> Tuple[bool, str]:
    if pay.get("order_id") != expected_razorpay_order_id:
        return False, "Payment does not match this checkout session."
    try:
        paid_amount = int(pay.get("amount", 0))
    except (TypeError, ValueError):
        return False, "Invalid payment amount."
    if paid_amount != expected_amount_paise:
        logger.warning(
            "razorpay amount mismatch order=%s expected=%s got=%s",
            expected_razorpay_order_id,
            expected_amount_paise,
            paid_amount,
        )
        return False, "Paid amount does not match order total."
    status = (pay.get("status") or "").lower()
    if status not in frozenset(("authorized", "captured")):
        return False, f"Payment is not complete (status: {status or 'unknown'})."
    currency = (pay.get("currency") or "").upper()
    if currency and currency != "INR":
        return False, "Unexpected currency."
    return True, ""
