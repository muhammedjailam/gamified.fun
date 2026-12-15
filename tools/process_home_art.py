#!/usr/bin/env python3
"""
Home-page art -> compact WebP for the dashboard (embedded by build.mjs).

  python tools/process_home_art.py

* art/home/raw/banner.png              -> art/home/banner.webp (1400 px wide)
* art/home/raw/{welcome,trophy,reading}.png -> art/home/<name>.webp (trimmed, 560 px tall)
* art/raw/<theme>/base.png             -> art/home/cards/<theme>.webp (full-body hero, 300 px tall)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "art" / "home" / "raw", ROOT / "art" / "home"
(OUT / "cards").mkdir(parents=True, exist_ok=True)


def trim(im):
    im = im.convert("RGBA")
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < 70 else min(255, int((v - 70) * 255 / 120)) if v < 190 else 255)
    im = Image.merge("RGBA", (r, g, b, a))
    return im.crop(a.point(lambda v: 255 if v else 0).getbbox())


def fit_h(im, h):
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)


b = RAW / "banner.png"
if b.exists():
    im = Image.open(b).convert("RGB")
    im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    im.save(OUT / "banner.webp", "WEBP", quality=84, method=6)
    print("  banner.webp", round((OUT / "banner.webp").stat().st_size / 1024), "KB")
for n in ("welcome", "trophy", "reading"):
    f = RAW / f"{n}.png"
    if not f.exists(): continue
    im = fit_h(trim(Image.open(f)), 560)
    im.save(OUT / f"{n}.webp", "WEBP", quality=86, method=6)
    print(f"  {n}.webp", round((OUT / f"{n}.webp").stat().st_size / 1024), "KB")
for d in sorted((ROOT / "art" / "raw").iterdir()):
    f = d / "base.png"
    if not f.exists(): continue
    im = fit_h(trim(Image.open(f)), 300)
    im.save(OUT / "cards" / f"{d.name}.webp", "WEBP", quality=86, method=6)
print("  cards:", len(list((OUT / "cards").glob("*.webp"))), "full-body heroes")
