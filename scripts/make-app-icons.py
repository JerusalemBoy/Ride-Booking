"""Draws the Navuka icon at every size the two apps need. Run from the repository root: python3 scripts/make-app-icons.py"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

RIVER, MARIGOLD, S = (11, 85, 99), (255, 176, 46), 1024


def curve(p0, p1, p2, p3, n=40):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)) for t in (i / n for i in range(n + 1))]


def mark(driver: bool, inset: float = 0) -> Image.Image:
    """Full square; the systems round the corners. The driver's icon swaps the colours so the two apps are easy to tell apart."""
    ground, dot = (MARIGOLD, RIVER) if driver else (RIVER, MARIGOLD)
    big = Image.new("RGB", (S * 2, S * 2), ground)
    d = ImageDraw.Draw(big)
    k = S * 2 * (1 - 2 * inset) / 64
    at = lambda x, y: (x * k + S * 2 * inset, y * k + S * 2 * inset)
    d.ellipse([*at(24, 12), *at(40, 28)], fill=dot)
    hull = curve((11, 32), (16, 35), (23.5, 36.5), (32, 36.5)) + curve((32, 36.5), (40.5, 36.5), (48, 35), (53, 32)) + curve((53, 32), (51.5, 44), (43.5, 52), (32, 52)) + curve((32, 52), (20.5, 52), (12.5, 44), (11, 32))
    d.polygon([at(*p) for p in hull], fill=RIVER if driver else (255, 255, 255))
    return big.resize((S, S), Image.LANCZOS)


for app in ("passenger", "driver"):
    root, full, safe = Path("apps") / app, mark(app == "driver"), mark(app == "driver", 0.14)
    put = lambda image, path, px: image.resize((px, px), Image.LANCZOS).save(root / path)
    for density, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        put(safe, f"android/app/src/main/res/mipmap-{density}/ic_launcher.png", px)
    icons = root / "ios/Runner/Assets.xcassets/AppIcon.appiconset"
    for i in json.loads((icons / "Contents.json").read_text())["images"]:
        if "filename" in i:
            put(full, f"ios/Runner/Assets.xcassets/AppIcon.appiconset/{i['filename']}", round(float(i["size"].split("x")[0]) * int(i["scale"][0])))
    for px in (192, 512):
        put(full, f"web/icons/Icon-{px}.png", px)
        put(safe, f"web/icons/Icon-maskable-{px}.png", px)
    put(full, "web/favicon.png", 32)
