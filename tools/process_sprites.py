#!/usr/bin/env python3
"""
Process raw sprite sheets (art/raw/<theme>/anim_<name>.png from tools/make-sprites.mjs)
into game-ready animation strips: art/sprites/<theme>/<name>.webp + sprites.json.

  python tools/process_sprites.py --theme oasis      (or --all)
  python tools/process_sprites.py --theme oasis --debug art/archive/dbg

For each sheet it:
  1. removes the soft alpha halo the image model leaves around the silhouette;
  2. finds the 16 frames: connected blobs are grouped by the 4x4 grid cell their
     centre falls in (so a hand poking over a cell border stays with its frame),
     falling back to a plain grid cut when two frames touch;
  3. anchors every frame at its feet: horizontally on the head/torso centre (the
     top part of the silhouette, so swinging legs don't make the body jitter),
     vertically on the lowest opaque row;
  4. scales all of a theme's animations alike: the silhouette area hardly changes
     with the pose, so sqrt(median area) gives each sheet's drawing scale, and the
     walk cycle's median height is set to STAND_H pixels;
  5. packs the frames left to right into one strip of equal cells, each frame's
     anchor at the bottom centre of its cell.
sprites.json: {"standH": px, "anims": {"walk": {"n": 16, "w": cellW, "h": cellH, "fps": 16, "loop": true}, ...}}
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ap = argparse.ArgumentParser()
ap.add_argument("--theme"); ap.add_argument("--all", action="store_true")
ap.add_argument("--raw", default=str(ROOT / "art" / "raw")); ap.add_argument("--out", default=str(ROOT / "art" / "sprites"))
ap.add_argument("--debug", help="folder for frame-detection overlay images")
ap.add_argument("--quality", type=int, default=76)
a = ap.parse_args()

COLS, ROWS = 4, 4
STAND_H = 256          # px height of the standing character in the packed strips
PAD = 4                # px kept clear around each frame in its cell
# playback: frames per second and whether the sequence loops (read by hero.js)
PLAY = {"walk": (16, True), "idle": (10, True), "jump": (16, False), "cheer": (16, True), "wobble": (14, True), "sit": (12, False)}
ORDER = ["walk", "idle", "jump", "cheer", "wobble", "sit"]


def clean(im):
    """Hard-edge the alpha: drop the faint halo, ramp the antialiased rim."""
    arr = np.asarray(im.convert("RGBA")).copy()
    al = arr[..., 3].astype(np.float32)
    al = np.where(al < 70, 0, np.where(al >= 190, 255, (al - 70) * 255 / 120))
    arr[..., 3] = al.astype(np.uint8)
    arr[arr[..., 3] == 0, :3] = 0
    return arr


def split(arr):
    """Return 16 frames (RGBA arrays cropped to the silhouette) in reading order."""
    H, W = arr.shape[:2]
    cw, ch = W / COLS, H / ROWS
    mask = arr[..., 3] > 0
    lab, n = ndimage.label(ndimage.binary_dilation(mask, iterations=2))
    lab = np.where(mask, lab, 0)
    idx = np.arange(1, n + 1)
    sizes = ndimage.sum(mask, lab, idx)
    cents = ndimage.center_of_mass(mask, lab, idx)
    minsz = cw * ch * 0.002
    cell_of = {}
    for i, sz, (cy, cx) in zip(idx, sizes, cents):
        if sz < minsz: continue
        cell_of[i] = (min(ROWS - 1, int(cy // ch)), min(COLS - 1, int(cx // cw)))
    # a blob spanning two cells' worth of width/height means frames touch → grid cut
    objs = ndimage.find_objects(lab)
    merged = any((objs[i - 1][1].stop - objs[i - 1][1].start) > cw * 1.35 or (objs[i - 1][0].stop - objs[i - 1][0].start) > ch * 1.35 for i in cell_of)
    frames, how = [], "blobs"
    for r in range(ROWS):
        for c in range(COLS):
            ids = [i for i, rc in cell_of.items() if rc == (r, c)]
            if merged or not ids:
                how = "grid"
                y0, y1, x0, x1 = int(r * ch), int((r + 1) * ch), int(c * cw), int((c + 1) * cw)
                sub = arr[y0:y1, x0:x1].copy()
            else:
                keep = np.isin(lab, ids)
                sub = arr.copy(); sub[~keep] = 0
            ys, xs = np.nonzero(sub[..., 3])
            if not len(ys): frames.append(None); continue
            frames.append(sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return frames, how


def measure(fr):
    al = fr[..., 3].astype(np.float32) / 255
    h, w = al.shape
    top = al[: max(1, int(h * 0.55))]                     # head + torso
    cols = top.sum(axis=0)
    ax = float((cols * np.arange(w)).sum() / max(1e-6, cols.sum()))
    return {"area": float(al.sum()), "h": h, "w": w, "ax": ax}


def process(theme):
    src, dst = Path(a.raw) / theme, Path(a.out) / theme
    sheets = {n: src / f"anim_{n}.png" for n in ORDER if (src / f"anim_{n}.png").exists()}
    if not sheets: print(f"  - {theme}: no anim_*.png sheets"); return False
    ref = "walk" if "walk" in sheets else next(iter(sheets))
    data = {}
    for name, f in sheets.items():
        frames, how = split(clean(Image.open(f)))
        if any(fr is None for fr in frames):
            print(f"  ✗ {theme}/{name}: found only {sum(fr is not None for fr in frames)} of 16 frames — regenerate it (--force)")
            continue
        ms = [measure(fr) for fr in frames]
        data[name] = (frames, ms, how)
    if ref not in data: print(f"  ✗ {theme}: reference sheet '{ref}' unusable"); return False
    ref_size = np.sqrt(np.median([m["area"] for m in data[ref][1]]))
    base_k = STAND_H / np.median([m["h"] for m in data[ref][1]])
    dst.mkdir(parents=True, exist_ok=True)
    meta = {"standH": STAND_H, "anims": {}}
    for name, (frames, ms, how) in data.items():
        # area-matched scale (clamped: a sheet drawn wildly off-size should be regenerated, not trusted)
        corr = float(np.clip(ref_size / np.sqrt(np.median([m["area"] for m in ms])), 0.8, 1.25))
        k = base_k * corr
        imgs = []
        for fr, m in zip(frames, ms):
            w, h = max(1, round(m["w"] * k)), max(1, round(m["h"] * k))
            imgs.append((Image.fromarray(fr, "RGBA").resize((w, h), Image.LANCZOS), m["ax"] * k))
        half = max(max(ax, im.width - ax) for im, ax in imgs)
        cw, chh = int(np.ceil(half * 2)) + PAD * 2, max(im.height for im, _ in imgs) + PAD
        strip = Image.new("RGBA", (cw * len(imgs), chh), (0, 0, 0, 0))
        for i, (im, ax) in enumerate(imgs):
            strip.alpha_composite(im, (int(round(i * cw + cw / 2 - ax)), chh - im.height))
        strip.save(dst / f"{name}.webp", "WEBP", quality=a.quality, method=6)
        fps, loop = PLAY.get(name, (14, True))
        meta["anims"][name] = {"n": len(imgs), "w": cw, "h": chh, "fps": fps, "loop": loop}
        kb = (dst / f"{name}.webp").stat().st_size / 1024
        print(f"  ✓ {theme}/{name:7s} {len(imgs)} frames  cell {cw}×{chh}  scale×{corr:.2f}  ({how})  {kb:.0f} KB")
        if a.debug:
            dbg = Path(a.debug); dbg.mkdir(parents=True, exist_ok=True)
            prev = Image.new("RGBA", strip.size, (235, 225, 200, 255)); prev.alpha_composite(strip)
            prev.convert("RGB").save(dbg / f"{theme}_{name}.png")
    (dst / "sprites.json").write_text(json.dumps(meta, indent=1))
    return True


themes = [p.name for p in sorted(Path(a.raw).iterdir()) if p.is_dir()] if a.all else (a.theme or "").split(",")
themes = [t for t in themes if t]
if not themes: print("Pass --theme <key>[,<key>] or --all"); sys.exit(0)
done = sum(process(t) for t in themes)
print(f"Done: {done} theme(s) → {Path(a.out).relative_to(ROOT) if Path(a.out).is_relative_to(ROOT) else a.out}")
