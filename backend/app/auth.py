"""O'qituvchi paneli: login + parol, imzolangan sessiya tokeni, xato urinishlarga cheklov."""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import time

ADMIN_USER = os.getenv("ADMIN_USER", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
SESSION_HOURS = int(os.getenv("ADMIN_SESSION_HOURS", "12"))
MAX_FAILS = 5            # shuncha xato urinishdan keyin
LOCK_SECONDS = 15 * 60   # 15 daqiqa bloklanadi
# Kalit .env dagi SECRET_KEY dan; bo'lmasa parol asosida (parol o'zgarsa eski sessiyalar bekor bo'ladi)
_SECRET = (os.getenv("SECRET_KEY") or hashlib.sha256(f"axv:{ADMIN_USER}:{ADMIN_PASSWORD}".encode()).hexdigest()).encode()

_fails: dict[str, list[float]] = {}


def enabled() -> bool:
    return bool(ADMIN_PASSWORD)


def locked_for(ip: str) -> int:
    """Necha soniya bloklangan (0 — bloklanmagan)."""
    now = time.time()
    hits = [t for t in _fails.get(ip, []) if now - t < LOCK_SECONDS]
    _fails[ip] = hits
    if len(hits) >= MAX_FAILS:
        return int(LOCK_SECONDS - (now - hits[-MAX_FAILS])) + 1
    return 0


def check(ip: str, user: str, password: str) -> bool:
    ok_user = hmac.compare_digest(user.strip().lower().encode(), ADMIN_USER.lower().encode())
    ok_pass = hmac.compare_digest(password.encode(), ADMIN_PASSWORD.encode())
    if ok_user and ok_pass and enabled():
        _fails.pop(ip, None)
        return True
    _fails.setdefault(ip, []).append(time.time())
    return False


def _sig(payload: bytes) -> str:
    return base64.urlsafe_b64encode(hmac.new(_SECRET, payload, hashlib.sha256).digest()).decode().rstrip("=")


def issue() -> str:
    exp = int(time.time()) + SESSION_HOURS * 3600
    payload = f"{ADMIN_USER}|{exp}|{secrets.token_hex(6)}".encode()
    return base64.urlsafe_b64encode(payload).decode().rstrip("=") + "." + _sig(payload)


def verify(token: str | None) -> bool:
    if not token or "." not in token or not enabled():
        return False
    body, sig = token.rsplit(".", 1)
    try:
        payload = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
    except Exception:
        return False
    if not hmac.compare_digest(sig, _sig(payload)):
        return False
    try:
        _, exp, _ = payload.decode().split("|")
        return int(exp) > time.time()
    except ValueError:
        return False
