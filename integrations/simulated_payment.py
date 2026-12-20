"""Offline test adapter only. No payment provider, network call, session or credential."""
import hashlib
import hmac
import json
import re
from uuid import UUID

def verify_event(raw: bytes, signature: str, key: bytes) -> dict:
    if not isinstance(raw, bytes) or len(raw) > 4096 or not isinstance(signature, str):
        raise ValueError("invalid message")
    if not key or not hmac.compare_digest(hmac.new(key, raw, hashlib.sha256).hexdigest(), signature):
        raise ValueError("invalid signature")
    def unique(pairs):
        result = {}
        for k, v in pairs:
            if k in result:
                raise ValueError("duplicate field")
            result[k] = v
        return result
    event = json.loads(raw, object_pairs_hook=unique)
    if not isinstance(event, dict) or set(event) != {"event_key", "reference", "outcome", "amount_minor", "currency"}:
        raise ValueError("invalid schema")
    if not isinstance(event["event_key"], str) or not re.fullmatch(r"[A-Za-z0-9:_-]{1,120}", event["event_key"]):
        raise ValueError("invalid event identifier")
    if not isinstance(event["reference"], str) or str(UUID(event["reference"])) != event["reference"]:
        raise ValueError("invalid reference")
    if event["outcome"] not in ("success", "failure", "pending"):
        raise ValueError("invalid event outcome")
    if type(event["amount_minor"]) is not int or not (0 < event["amount_minor"] <= 10**16):
        raise ValueError("invalid amount")
    if event["currency"] != "NGN":
        raise ValueError("unsupported simulated currency")
    # Caller binds these exact fields to the restricted DB function; never trust a redirect.
    return event
