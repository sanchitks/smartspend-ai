"""Forgot password: single-use, expiring, hashed reset links that don't reveal which emails have accounts."""
import re
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select, update

from app.database import SessionLocal
from app.models import PasswordResetToken
from app.services import email as email_service
from tests.conftest import PASSWORD, register

NEW_PASSWORD = "a brand new secret 7"
GENERIC = "If an account exists for that email, we've sent a link to reset the password."


@pytest.fixture()
def outbox(monkeypatch):
    sent: list[dict] = []
    monkeypatch.setattr(email_service, "send_email",
                        lambda to, name, subject, text: sent.append({"to": to, "subject": subject, "text": text}))
    return sent


def forgot(client, address):
    return client.post("/api/v1/auth/password/forgot", json={"email": address})


def token_from(message: dict) -> str:
    match = re.search(r"/reset-password#token=([A-Za-z0-9_-]+)", message["text"])
    assert match, message["text"]
    return match.group(1)


def reset(client, token, password=NEW_PASSWORD):
    return client.post("/api/v1/auth/password/reset", json={"token": token, "password": password})


def login(client, address, password):
    return client.post("/api/v1/auth/login", json={"email": address, "password": password})


def test_unknown_email_gets_the_same_reply_and_no_email(client, outbox):
    r = forgot(client, "nobody@example.com")
    assert r.status_code == 202 and r.json()["message"] == GENERIC
    assert outbox == []


def test_full_reset_flow(client, outbox):
    headers = register(client)
    r = forgot(client, "ASHA@example.com")  # any capitalisation
    assert r.status_code == 202 and r.json()["message"] == GENERIC
    assert len(outbox) == 1 and outbox[0]["to"] == "asha@example.com"
    token = token_from(outbox[0])
    assert "expires in 30 minutes" in outbox[0]["text"]

    assert reset(client, token, "short").status_code == 422
    assert reset(client, token).status_code == 204
    assert outbox[-1]["subject"] == "Your SmartSpend AI password was changed"

    assert login(client, "asha@example.com", PASSWORD).status_code == 401
    assert login(client, "asha@example.com", NEW_PASSWORD).status_code == 200
    # Sessions from before the reset are signed out.
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    # The link works once.
    again = reset(client, token, "another new secret 9")
    assert again.status_code == 400 and again.json()["error"]["code"] == "INVALID_RESET_TOKEN"


def test_only_a_hash_of_the_token_is_stored(client, outbox):
    register(client)
    forgot(client, "asha@example.com")
    token = token_from(outbox[0])
    with SessionLocal() as db:
        stored = db.scalars(select(PasswordResetToken.token_hash)).all()
    assert len(stored) == 1 and token not in stored[0] and len(stored[0]) == 64


def test_expired_link_is_refused(client, outbox):
    register(client)
    forgot(client, "asha@example.com")
    token = token_from(outbox[0])
    with SessionLocal() as db:
        db.execute(update(PasswordResetToken).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)))
        db.commit()
    assert reset(client, token).status_code == 400
    assert login(client, "asha@example.com", PASSWORD).status_code == 200


def test_a_new_request_cancels_the_old_link(client, outbox):
    register(client)
    forgot(client, "asha@example.com")
    forgot(client, "asha@example.com")
    first, second = token_from(outbox[0]), token_from(outbox[1])
    assert reset(client, first).status_code == 400
    assert reset(client, second).status_code == 204


def test_made_up_or_malformed_tokens_are_refused(client, outbox):
    register(client)
    assert reset(client, "x" * 43).status_code == 400
    assert reset(client, "not a token!").status_code == 422


def test_requests_per_email_are_limited(client, outbox):
    register(client)
    for _ in range(3):
        assert forgot(client, "asha@example.com").status_code == 202
    r = forgot(client, "asha@example.com")
    assert r.status_code == 429 and "Retry-After" in r.headers
    assert len(outbox) == 3


def test_production_without_an_email_provider_says_so(client, outbox, monkeypatch):
    register(client)
    monkeypatch.setattr(email_service, "email_available", lambda: False)
    r = forgot(client, "asha@example.com")
    assert r.status_code == 503 and r.json()["error"]["code"] == "EMAIL_UNAVAILABLE"
    assert outbox == []


def test_production_needs_a_public_website_address(monkeypatch):
    from app.core.config import get_settings

    s = get_settings()
    monkeypatch.setattr(s, "app_env", "production")
    monkeypatch.setattr(s, "brevo_api_key", "test-key")
    monkeypatch.setattr(s, "email_from_address", "sender@example.com")
    for bad in ("http://localhost:5173", "https://127.0.0.1:5173", "http://example.github.io/app"):
        monkeypatch.setattr(s, "frontend_url", bad)
        assert email_service.email_available() is False, bad
    monkeypatch.setattr(s, "frontend_url", "https://example.github.io/smartspend-ai")
    assert email_service.email_available() is True


def test_brevo_request_and_failures_are_contained(monkeypatch):
    import httpx

    from app.core.config import get_settings

    s = get_settings()
    monkeypatch.setattr(s, "brevo_api_key", "test-key")
    monkeypatch.setattr(s, "email_from_address", "sender@example.com")
    calls = []

    def fake_post(url, json, headers, timeout):
        calls.append((url, json, headers))
        return httpx.Response(201, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", fake_post)
    email_service.send_email("asha@example.com", "Asha <b>", "Subject", "Line one\n\nhttps://x.test/#token=abc")
    url, body, headers = calls[0]
    assert url == email_service.BREVO_URL and headers["api-key"] == "test-key"
    assert body["sender"]["email"] == "sender@example.com" and body["to"] == [{"email": "asha@example.com", "name": "Asha <b>"}]
    assert "<p>Line one</p>" in body["htmlContent"] and "&lt;" not in body["subject"]

    def failing_post(url, json, headers, timeout):
        return httpx.Response(401, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", failing_post)
    email_service.send_email("asha@example.com", "Asha", "Subject", "Body")  # logged, not raised
