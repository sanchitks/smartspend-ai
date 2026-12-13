"""Outgoing email (password reset). Brevo's HTTPS API in production; the API log in development."""
import html
import logging

import httpx

from app.core.config import get_settings

log = logging.getLogger("smartspend.email")
BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def _brevo_ready() -> bool:
    s = get_settings()
    return bool(s.brevo_api_key and s.email_from_address)


def _links_point_to_the_website() -> bool:
    """Reset links are built from FRONTEND_URL; in production it must be the public https address."""
    url = get_settings().frontend_url.strip().lower()
    return url.startswith("https://") and not any(h in url for h in ("localhost", "127.0.0.1"))


def email_available() -> bool:
    """Production needs a real provider and a public FRONTEND_URL; development and tests fall back to the log."""
    s = get_settings()
    if not s.is_production:
        return True
    if not _brevo_ready():
        return False
    if not _links_point_to_the_website():
        # Better to say reset is unavailable than to email links that open on the reader's own computer.
        log.error("FRONTEND_URL is not a public https address, so password reset emails are switched off",
                  extra={"frontend_url": s.frontend_url})
        return False
    return True


def send_email(to_email: str, to_name: str, subject: str, text: str) -> None:
    """Send a plain message (an HTML copy is built from the same text). Errors are logged, never raised: callers
    run this after the response has gone, and must not reveal whether an address has an account."""
    s = get_settings()
    if not _brevo_ready():
        if not s.is_production:
            # Development only: the email, reset link included, goes to the local console.
            log.warning("DEVELOPMENT EMAIL (no provider configured)\nSubject: %s\n\n%s", subject, text)
        return
    body_html = "".join(
        f"<p>{html.escape(p).replace(chr(10), '<br>')}</p>" for p in text.split("\n\n")
    )
    payload = {
        "sender": {"name": s.email_from_name, "email": s.email_from_address},
        "to": [{"email": to_email, "name": to_name}],
        "subject": subject,
        "textContent": text,
        "htmlContent": f"<!doctype html><html><body style=\"font-family:sans-serif;line-height:1.5\">{body_html}</body></html>",
    }
    try:
        r = httpx.post(BREVO_URL, json=payload, headers={"api-key": s.brevo_api_key, "accept": "application/json"},
                       timeout=15)
        r.raise_for_status()
    except httpx.HTTPError as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        log.error("email send failed", extra={"provider": "brevo", "status": status, "error_type": type(exc).__name__})
