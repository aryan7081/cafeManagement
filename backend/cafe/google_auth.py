"""Verify Google Sign-In ID tokens (JWT credentials from GIS / One Tap)."""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

logger = logging.getLogger(__name__)


class GoogleAuthError(Exception):
    """Maps to 401 with a safe message for the client."""

    def __init__(self, message: str, code: str = "invalid_token"):
        self.message = message
        self.code = code
        super().__init__(message)


def configured_audiences() -> List[str]:
    return list(getattr(settings, "GOOGLE_OAUTH_CLIENT_IDS", []) or [])


def _email_verified_claim(raw) -> bool:
    if raw is True:
        return True
    if raw is False or raw is None:
        return False
    if isinstance(raw, str):
        return raw.strip().lower() in ("true", "1", "yes")
    return False


def verify_google_id_token(credential: str) -> Dict[str, Any]:
    """
    Validate the JWT `credential` string from Google Identity Services.
    Returns decoded claims on success.
    """
    audiences = configured_audiences()
    if not audiences:
        raise GoogleAuthError(
            "Sign-in with Google is not configured on this server.",
            code="not_configured",
        )

    request = google_requests.Request()
    last_exc: Optional[BaseException] = None
    payload: Dict[str, Any] | None = None

    for aud in audiences:
        try:
            info = id_token.verify_oauth2_token(credential, request, aud)
        except ValueError as e:
            last_exc = e
            continue

        iss = str(info.get("iss") or "")
        if iss not in ("https://accounts.google.com", "accounts.google.com"):
            last_exc = ValueError("Wrong token issuer.")
            continue

        exp = info.get("exp")
        if exp is not None and not isinstance(exp, (int, float)):
            last_exc = ValueError("Invalid token.")
            continue

        payload = info
        break

    if payload is None:
        logger.info("Google token verification failed: %s", last_exc)
        raise GoogleAuthError(
            "Could not verify Google sign-in. Try again or use another account.",
            code="invalid_token",
        )

    email = (payload.get("email") or "").strip().lower()
    if not email:
        raise GoogleAuthError(
            "Google did not share an email with this app. "
            "Use an account that shares email on sign-in.",
            code="email_missing",
        )

    verified = _email_verified_claim(payload.get("email_verified"))
    if not verified:
        raise GoogleAuthError(
            "This Google account’s email is not verified. Verify it with Google first.",
            code="email_unverified",
        )

    return payload


def claims_to_names(claims: Dict[str, Any]) -> Tuple[str, str]:
    """Return (first_name, last_name) from OIDC claims."""
    gn = (claims.get("given_name") or "").strip()
    fn = (claims.get("family_name") or "").strip()
    if gn or fn:
        return gn[:150], fn[:150]
    name = (claims.get("name") or "").strip()
    if name:
        parts = name.split(None, 1)
        first = parts[0][:150]
        last = (parts[1] if len(parts) > 1 else "")[:150]
        return first, last
    return "", ""


def _strip_local_password_if_safe(user) -> None:
    """Prevent parallel password auth for normal customers; keep staff admin login."""
    if user.is_staff or user.is_superuser:
        return
    if user.has_usable_password():
        user.set_unusable_password()
        user.save(update_fields=["password"])


def user_from_google_claims(claims: Dict[str, Any]):
    """
    Create or update a Django user from verified Google OIDC claims.
    Password is always unusable; auth is Google + JWT only.
    """
    from django.contrib.auth import get_user_model
    from django.db import IntegrityError, transaction

    from .models import UserProfile
    from .serializers import _username_from_email

    User = get_user_model()
    email = (claims.get("email") or "").strip().lower()
    first_name, last_name = claims_to_names(claims)

    with transaction.atomic():
        user = User.objects.filter(email__iexact=email).select_for_update().first()
        if user:
            _strip_local_password_if_safe(user)
            _sync_google_names(user, first_name, last_name)
            UserProfile.objects.get_or_create(user=user)
            return user

        username = _username_from_email(email)
        user = User(
            username=username,
            email=email,
            first_name=first_name or "",
            last_name=last_name or "",
        )
        user.set_unusable_password()
        try:
            user.save()
        except IntegrityError:
            user = User.objects.filter(email__iexact=email).select_for_update().first()
            if user is None:
                raise
        _strip_local_password_if_safe(user)
        _sync_google_names(user, first_name, last_name)
        UserProfile.objects.get_or_create(user=user)
        return user


def _sync_google_names(user, first_name: str, last_name: str) -> None:
    fields = []
    if first_name and user.first_name != first_name:
        user.first_name = first_name[:150]
        fields.append("first_name")
    if last_name and user.last_name != last_name:
        user.last_name = last_name[:150]
        fields.append("last_name")
    if fields:
        user.save(update_fields=fields)
