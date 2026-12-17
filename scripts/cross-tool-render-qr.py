"""Render two synthetic librustzcash fixture requests with pinned independent Segno."""

import hashlib
from pathlib import Path
import sys

WHEEL_SHA256 = "28c7d081ed0cf935e0411293a465efd4d500704072cdb039778a2ab8736190c7"
ORDER_IDS = ("QA-204", "QA-205")


def main():
    if len(sys.argv) != 3:
        raise SystemExit("Usage: cross-tool-render-qr.py <verified segno wheel> <artifact folder>")
    wheel = Path(sys.argv[1]).resolve()
    if hashlib.sha256(wheel.read_bytes()).hexdigest() != WHEEL_SHA256:
        raise SystemExit("Unexpected Segno wheel checksum")
    sys.path.insert(0, str(wheel))
    import segno

    assert segno.__version__ == "1.6.6"
    directory = Path(sys.argv[2])
    for order in ORDER_IDS:
        uri = (directory / (order + ".uri.txt")).read_text(encoding="ascii").removesuffix("\n")
        if not uri.startswith("zcash:") or not uri.isprintable():
            raise SystemExit("Expected a single ordinary fixture URI from the producer")
        code = segno.make(uri, error="m", micro=False, encoding="ascii")
        code.save(directory / (order + ".png"), scale=7, border=4, dark="#000", light="#fff")
        print(order + ": generated one opaque PNG using Segno")


if __name__ == "__main__":
    main()
