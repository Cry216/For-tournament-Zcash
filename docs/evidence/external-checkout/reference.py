#!/usr/bin/env python3
"""Create independent ZIP-321 references from the pre-recorded synthetic order ledger."""
import base64
import hashlib
import json
from pathlib import Path

p = Path(__file__).parent / "assets"
orders = json.loads((p / "orders.json").read_text(encoding="utf8"))
for order in orders["orders"]:
    outputs = order["payments"]
    single = len(outputs) == 1
    query = []
    # Reverse parameter ordering intentionally; receipt terms, not request bytes, are the oracle.
    for i, out in reversed(list(enumerate(outputs))):
        suffix = "" if i == 0 else f".{i}"
        if "memoUtf8" in out:
            memo = base64.urlsafe_b64encode(out["memoUtf8"].encode()).decode().rstrip("=")
            query.append(f"memo{suffix}={memo}")
        zec, zats = divmod(out["zatoshis"], 100_000_000)
        query.append(f"amount{suffix}={zec}.{zats:08d}")
        if not single:
            query.append(f"address{suffix}={out['address']}")
    reference = ("zcash:" + (outputs[0]["address"] if single else "") + "?" + "&".join(query) + "\n").encode()
    dst = p / f"invoice-{order['id']}.txt"
    if dst.exists():
        assert dst.read_bytes() == reference, f"independent reference drift: {dst}"
    else:
        dst.write_bytes(reference)
    print(f"{hashlib.sha256(reference).hexdigest()}  {dst.name}")
