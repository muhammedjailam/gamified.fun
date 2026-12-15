#!/usr/bin/env python3
"""
Process raw cut-out parts (art/raw/<theme>/*.png from tools/make-rig.mjs) into a
game-ready rig: art/rig/<theme>/<part>.webp + rig.json with joint anchors.

  python tools/process_rig.py --theme oasis      (or --all)

Per part it: removes the soft alpha halo, crops to the silhouette, scales to a
fixed pixel budget, and measures anchors (normalised 0..1 in the cropped image):
  head_*  : neck  (nx, ny)  — centre of the neck stub at the bottom
  torso   : neck (nx, 0), shoulder (sx, sy), sash centre line (hy)
  limbs   : top joint centre (jx, jy) and the limb width ratio (w/h)
  pet_wing: shoulder pivot (px, py) at the left end
Back-limb copies (*_b) are darkened so the far arm/leg reads as further away.
"""
import argparse, json, re, sys
from pathlib import Path
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
ap = argparse.ArgumentParser()
ap.add_argument("--theme"); ap.add_argument("--all", action="store_true")
ap.add_argument("--debug", help="folder for base-measurement overlay images")
ap.add_argument("--raw", default=str(ROOT / "art" / "raw")); ap.add_argument("--out", default=str(ROOT / "art" / "rig"))
a = ap.parse_args()

# sash colours per theme (read from lessons.mjs without a JS runtime)
src = (ROOT / "src" / "lessons.mjs").read_text(encoding="utf-8")
WRAP = {m.group(1): m.group(2) for m in re.finditer(r"\n  (\w+): \{\n    name:[^\n]*\n    hero: \{ wrap: '(#[0-9a-fA-F]{6})'", src)}
TUNIC = {m.group(1): m.group(2) for m in re.finditer(r"\n  (\w+): \{\n    name:[^\n]*\n    hero: \{[^}]*tunic: '(#[0-9a-fA-F]{6})'", src)}
PANTS = {m.group(1): m.group(2) for m in re.finditer(r"\n  (\w+): \{\n    name:[^\n]*\n    hero: \{[^}]*pants: '(#[0-9a-fA-F]{6})'", src)}
SASH = {m.group(1): m.group(2) for m in re.finditer(r"\n  (\w+): \{\n    name:[^\n]*\n    hero: \{[^}]*sash: '(#[0-9a-fA-F]{6})'", src)}

TARGET_H = {"head": 200, "torso": 300, "upper_arm": 130, "forearm": 150, "thigh": 170, "shin": 190, "pet_body": 170, "pet_wing": 120}
LIMBS = ["upper_arm", "forearm", "thigh", "shin"]


def clean(im):
    im = im.convert("RGBA")
    r, g, b, al = im.split()
    al = al.point(lambda v: 0 if v < 70 else min(255, int((v - 70) * 255 / 120)) if v < 190 else 255)
    im = Image.merge("RGBA", (r, g, b, al))
    bb = al.point(lambda v: 255 if v > 0 else 0).getbbox()
    return im.crop(bb)


def opaque_span(im, y, thr=128):
    al = im.getchannel("A"); w = im.width
    xs = [x for x in range(w) if al.getpixel((x, y)) > thr]
    return (xs[0], xs[-1]) if xs else None


def row_center(im, y0, y1):
    spans = [opaque_span(im, y) for y in range(max(0, y0), min(im.height, y1))]
    spans = [s for s in spans if s]
    if not spans: return im.width / 2
    return sum((s[0] + s[1]) / 2 for s in spans) / len(spans)


def is_skin(r, g, b):
    return r > 165 and 100 < g < 220 and b < g and 20 < r - g < 100 and r - b > 45


def neck_point(im):
    """Lowest band of skin-coloured pixels = the neck stub (wrap tails are excluded by colour)."""
    px = im.load(); W, H = im.size
    rows = []
    for y in range(H - 1, int(H * 0.5), -1):
        xs = [x for x in range(0, W, 2) if px[x, y][3] > 128 and is_skin(*px[x, y][:3])]
        if len(xs) >= 3: rows.append((y, sum(xs) / len(xs)))
        if len(rows) >= 6: break
    if not rows: return W * 0.55, H * 0.97
    return sum(r[1] for r in rows) / len(rows), rows[0][0] - 2


def widest_run_center(im, y, thr=128):
    """Centre of the widest opaque run on row y (ignores thin dangling scarf tails)."""
    al = im.getchannel("A"); best, cur, start = (0, 0, 0), 0, 0
    for x in range(im.width + 1):
        on = x < im.width and al.getpixel((x, y)) > thr
        if on and cur == 0: start = x
        cur = cur + 1 if on else 0
        if not on and x > 0 and best[0] < (x - start) and al.getpixel((x - 1, y)) > thr: best = (x - start, start, x - 1)
    return (best[1] + best[2]) / 2 if best[0] else im.width / 2


def chin_row(im, wrap_hex):
    """Lowest row with face pixels (not hijab-coloured, not outline) = bottom of the face."""
    wr, wg, wb = hexrgb(wrap_hex) if wrap_hex else (0, 0, 0)
    px = im.load(); W, H = im.size
    for y in range(H - 1, int(H * 0.4), -1):
        n = 0
        for x in range(0, W, 2):
            r, g, b, al = px[x, y]
            if al < 200 or (r + g + b) < 150: continue
            if abs(r - wr) + abs(g - wg) + abs(b - wb) < 130: continue
            if r >= g >= b - 10 and r - b > 25: n += 1
        if n >= 4: return y
    return None


def hexrgb(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def sash_line(im, sash_hex):
    if not sash_hex: return 0.42
    sr, sg, sb = hexrgb(sash_hex); px = im.load(); best, besty = 0, None
    counts = []
    for y in range(im.height):
        n = 0
        for x in range(0, im.width, 2):
            r, g, b, al = px[x, y]
            if al > 128 and abs(r - sr) + abs(g - sg) + abs(b - sb) < 110: n += 1
        counts.append(n)
    mx = max(counts) or 0
    if mx < 3: return 0.42
    rows = [y for y, n in enumerate(counts) if n > mx * 0.55]
    # use the topmost band (the knot / belt), not a hanging sash tail
    band = [rows[0]]
    for y in rows[1:]:
        if y - band[-1] <= 3: band.append(y)
        else: break
    return (sum(band) / len(band)) / im.height


def color_counts(arr, hexc, tol):
    import numpy as np
    c = np.array(hexrgb(hexc), dtype=np.int32)
    rgb, al = arr[..., :3].astype(np.int32), arr[..., 3]
    m = (al > 160) & (np.abs(rgb - c).sum(-1) < tol)
    return m.sum(1), m


def runs(row):
    out, start = [], None
    for x, v in enumerate(list(row) + [False]):
        if v and start is None: start = x
        if not v and start is not None: out.append((start, x - 1)); start = None
    return out


def measure_base(theme, torso_img, debug=None):
    """Where the torso sits on the full-body reference (fractions of its height):
    torso top (neck) and height, plus the trouser-leg width. The rig is built from these."""
    import numpy as np
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from fit_torso import fit_torso
    f = Path(a.raw) / theme / "base.png"
    if not f.exists(): return None
    im = clean(Image.open(f)); W, H = im.size
    fit = fit_torso(im, torso_img, hexrgb(TUNIC[theme]))
    hem = (fit["top"] + fit["h"]) * H
    al = np.array(im)[..., 3] > 160
    ws = []
    for y in range(int(hem + (H - hem) * .3), int(hem + (H - hem) * .6)):
        r = [(a2, b) for a2, b in runs(al[y]) if b - a2 > W * .02]
        r = [b - a2 + 1 for a2, b in r[-2:]]          # rightmost two runs: a tail hangs behind
        if len(r) == 2: ws.append(sum(r) / 2)
        elif len(r) == 1: ws.append(r[0] / 1.8)
    leg = min(H * .14, max(H * .07, sorted(ws)[len(ws) // 2] if ws else H * .09))
    res = {"top": fit["top"], "h": fit["h"], "leg": round(leg / H, 4), "sx": fit["sx"], "_fit": fit, "_base": im.copy()}
    if debug:
        ov = torso_img.resize((max(1, int(fit["w"] * W)), max(1, int(fit["h"] * H))))
        ov.putalpha(ov.getchannel("A").point(lambda v: int(v * .55)))
        im.alpha_composite(ov, (int(fit["left"] * W), int(fit["top"] * H)))
        im.thumbnail((300, 450)); bg = Image.new("RGB", im.size, "white"); bg.paste(im, mask=im.getchannel("A")); bg.save(Path(debug) / f"{theme}.png")
    return res


HEADS = ["head_neutral", "head_blink", "head_joy", "head_surprise"]


def fit_heads(theme, od, meta, tfit, base):
    """Place every head exactly as on the reference: the neutral head is fitted onto base.png,
    the other expressions onto the neutral head (same art, so their pivots agree). The neck
    pivot is the torso's neck point (where hero.js turns the head); nx/ny are re-measured
    there and hf is the head height as a share of the whole figure."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from fit_torso import fit_part
    W, H = base.size
    px = (tfit["left"] + meta["torso"]["nx"] * tfit["w"]) * W       # neck point on the reference
    py = (tfit["top"] + 2 / 110) * H                                  # hero.js pivot: neckY + 2
    neu = Image.open(od / "head_neutral.webp").convert("RGBA")
    nf = fit_part(base, neu, 0.2, 0.5)
    nl, nt, nh = nf["left"] * W, nf["top"] * H, nf["h"] * H          # neutral box in base px
    nw = nh * neu.width / neu.height
    pad = Image.new("RGBA", (int(neu.width * 1.6), int(neu.height * 1.3)), (0, 0, 0, 0))
    ox, oy = int(neu.width * .3), int(neu.height * .15); pad.alpha_composite(neu, (ox, oy))
    for n in HEADS:
        if n not in meta: continue
        if n == "head_neutral":
            l, t, h = nl, nt, nh
        else:
            im = Image.open(od / f"{n}.webp").convert("RGBA")
            f = fit_part(pad, im, 0.62, 0.86, keep=0.7, target_h=360, step=0.004)
            k = nh / neu.height                                       # neutral px -> base px
            l = nl + (f["left"] * pad.width - ox) * k; t = nt + (f["top"] * pad.height - oy) * k; h = f["h"] * pad.height * k
        w = h * meta[n]["w"] / meta[n]["h"]
        u = H / 110                                                   # one rig unit in base px
        t = max(t, py - 0.5 * u - h)                                  # head always tucks >= 1.5 units into the collar
        meta[n]["nx"] = round((px - l) / w, 4); meta[n]["ny"] = round((py - t) / h, 4); meta[n]["hf"] = round(h / H, 4)
    print(f"    heads {theme}: " + "  ".join(f"{n[5:]} nx={meta[n]['nx']} ny={meta[n]['ny']} hf={meta[n]['hf']}" for n in HEADS if n in meta))


def process(theme):
    rd, od = Path(a.raw) / theme, Path(a.out) / theme
    if not (rd / "torso.png").exists(): print(f"  {theme}: no raw parts, skipped"); return
    od.mkdir(parents=True, exist_ok=True)
    char = json.loads((rd / "char.json").read_text(encoding="utf-8")) if (rd / "char.json").exists() else {"kind": "boy"}
    meta = {"_meta": {"kind": char.get("kind", "boy"), "name": char.get("name", ""), "tailW": char.get("tailW") or 34}}
    for f in sorted(rd.glob("*.png")):
        name = f.stem
        if name == "base": continue
        kind = "head" if name.startswith("head_") else name
        im = clean(Image.open(f))
        if kind == "tail":
            sc = 220 / im.width
        else:
            sc = TARGET_H.get(kind, 200) / im.height
        im = im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.LANCZOS)
        W, H = im.size
        m = {"w": W, "h": H}
        if kind == "head":
            if char.get("kind", "boy") == "boy":
                nx, ny = neck_point(im)
            elif char.get("kind") == "girl":
                # hijab: joint just below the chin, so the drape falls over the collar and shoulders
                cy = chin_row(im, WRAP.get(theme))
                ny = min(H * 0.82, max(H * 0.62, (cy + (H - cy) * 0.3) if cy else H * 0.74))
                nx = widest_run_center(im, int(ny))
            else:   # furry neck / scarf: centre of the main mass near the bottom
                ny = H * 0.9; nx = widest_run_center(im, int(ny))
            m["nx"] = round(nx / W, 4); m["ny"] = round(ny / H, 4)
        elif kind == "tail":
            al = im.getchannel("A"); hit = None
            for x in range(W - 1, -1, -1):
                col = [y for y in range(H) if al.getpixel((x, y)) > 128]
                if len(col) > 2: hit = (x, sum(col) / len(col)); break
            m["px"] = round((hit[0] - W * 0.05) / W, 4) if hit else 0.95; m["py"] = round(hit[1] / H, 4) if hit else 0.5
        elif kind == "torso":
            m["nx"] = round(row_center(im, 0, int(H * 0.04) + 1) / W, 4)
            m["sx"] = round(row_center(im, int(H * 0.10), int(H * 0.16)) / W, 4); m["sy"] = 0.13
            m["hy"] = round(sash_line(im, SASH.get(theme)), 4)
            m["hx"] = round(widest_run_center(im, min(H - 1, int((m["hy"] + .1) * H))) / W, 4)
        elif kind in LIMBS:
            top = opaque_span(im, int(H * 0.06)) or (0, W)
            tw = top[1] - top[0]
            m["jx"] = round((top[0] + top[1]) / 2 / W, 4); m["jy"] = round(min(0.45, (tw / 2) / H), 4)
            bot = opaque_span(im, int(H * 0.94)) or (0, W)
            m["ex"] = round((bot[0] + bot[1]) / 2 / W, 4)
            spans = [opaque_span(im, int(H * f)) for f in (.3, .4, .5, .6, .7)]
            spans = sorted(b - a2 + 1 for a2, b in (sp for sp in spans if sp))
            m["bw"] = round(spans[len(spans) // 2] / W, 4) if spans else 1.0
        elif kind == "pet_wing":
            al = im.getchannel("A"); xs = None
            for x in range(W):
                col = [y for y in range(H) if al.getpixel((x, y)) > 128]
                if col: xs = (x, sum(col) / len(col)); break
            m["px"] = round((xs[0] + W * 0.06) / W, 4) if xs else 0.06; m["py"] = round(xs[1] / H, 4) if xs else 0.5
        im.save(od / f"{name}.webp", "WEBP", quality=88, method=6)
        meta[name] = m
        if kind in LIMBS:
            dark = ImageEnhance.Brightness(im).enhance(0.78)
            dark.putalpha(im.getchannel("A"))
            dark.save(od / f"{name}_b.webp", "WEBP", quality=88, method=6)
            meta[name + "_b"] = dict(m)
    if "torso" in meta:
        body = measure_base(theme, Image.open(od / "torso.webp").convert("RGBA"), a.debug)
        if body:
            fit_heads(theme, od, meta, body.pop("_fit"), body.pop("_base"))
        meta["_meta"]["body"] = body
    (od / "rig.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
    size = sum(p.stat().st_size for p in od.glob("*.webp"))
    print(f"  OK {theme}: {len(meta)} sprites, {size / 1024:.0f} KB  sash line {meta.get('torso', {}).get('hy')}  ({char.get('name', '')}, {char.get('kind', 'boy')})")


themes = sorted({p.name for p in Path(a.raw).iterdir() if p.is_dir()}) if a.all else [a.theme] if a.theme else []
if not themes: sys.exit("Pass --theme <key> or --all")
for t in themes: process(t)
