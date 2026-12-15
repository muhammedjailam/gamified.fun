"""Fit a rig's torso sprite onto its full-body reference (base.png) by masked
template matching (FFT correlation over scale and horizontal stretch).
Returns the torso box in base fractions: top, height, left, width."""
import numpy as np
from PIL import Image


def _corr(img, ker):
    """Valid cross-correlation of 2-D img with ker via FFT."""
    H, W = img.shape; h, w = ker.shape
    sh = (H + h - 1, W + w - 1)
    r = np.fft.irfft2(np.fft.rfft2(img, sh) * np.fft.rfft2(ker[::-1, ::-1], sh), sh)
    return r[h - 1:H, w - 1:W]


def fit_torso(base_rgba, torso_rgba, tunic_rgb, target_h=320):
    B = base_rgba.resize((round(base_rgba.width * target_h / base_rgba.height), target_h), Image.LANCZOS)
    b = np.asarray(B).astype(np.float64) / 255.0
    Hb, Wb = b.shape[:2]
    bc = np.dstack([b[..., :3] * b[..., 3:4], b[..., 3]])          # premultiplied colour + alpha
    tun = np.array(tunic_rgb, float) / 255
    tmask = ((np.abs(b[..., :3] - tun).sum(-1) < 0.42) & (b[..., 3] > .6)).astype(float)
    tm_total = tmask.sum() + 1e-6
    b2 = (bc ** 2).sum(-1)
    best = None
    for hf in np.arange(0.22, 0.62, 0.01):
        th = int(round(Hb * hf))
        for sx in (0.8, 0.95, 1.1, 1.3):
            tw = max(4, int(round(torso_rgba.width * th / torso_rgba.height * sx)))
            if tw >= Wb: continue
            P = np.asarray(torso_rgba.resize((tw, th), Image.LANCZOS)).astype(np.float64) / 255
            m = (P[..., 3] > .7).astype(float)
            pc = np.dstack([P[..., :3], np.ones_like(m)]) * m[..., None]
            n = m.sum()
            ssd = _corr(b2, m) - 2 * sum(_corr(bc[..., c], pc[..., c]) for c in range(4)) + (pc ** 2).sum()
            mse = ssd / n
            cover = _corr(tmask, m) / tm_total               # share of tunic-coloured pixels covered
            score = mse + 0.9 * (1 - cover)
            y, x = np.unravel_index(np.argmin(score), score.shape)
            sc = score[y, x]
            if best is None or sc < best[0]:
                best = (sc, y / Hb, th / Hb, x / Wb, tw / Wb, sx)
    _, top, h, left, w, sx = best
    return {"top": round(float(top), 4), "h": round(float(h), 4), "left": round(float(left), 4), "w": round(float(w), 4), "sx": sx}


def fit_part(base_rgba, part_rgba, hf_lo, hf_hi, keep=0.72, target_h=320, step=0.005):
    """Fit any part (a head) onto the reference by masked colour matching, uniform scale.
    Only the top `keep` share of the part is matched: scarves and drapes at the bottom vary
    between expressions. Returns the whole part's box in base fractions."""
    B = base_rgba.resize((round(base_rgba.width * target_h / base_rgba.height), target_h), Image.LANCZOS)
    b = np.asarray(B).astype(np.float64) / 255.0
    Hb, Wb = b.shape[:2]
    bc = np.dstack([b[..., :3] * b[..., 3:4], b[..., 3]])
    b2 = (bc ** 2).sum(-1)
    best = None
    for hf in np.arange(hf_lo, hf_hi, step):
        th = int(round(Hb * hf))
        tw = max(4, int(round(part_rgba.width * th / part_rgba.height)))
        if tw >= Wb: continue
        P = np.asarray(part_rgba.resize((tw, th), Image.LANCZOS)).astype(np.float64) / 255
        P = P[:max(4, int(th * keep))]
        m = (P[..., 3] > .7).astype(float)
        pc = np.dstack([P[..., :3], np.ones_like(m)]) * m[..., None]
        n = m.sum()
        ssd = _corr(b2, m) - 2 * sum(_corr(bc[..., c], pc[..., c]) for c in range(4)) + (pc ** 2).sum()
        mse = ssd / n
        y, x = np.unravel_index(np.argmin(mse), mse.shape)
        if best is None or mse[y, x] < best[0]:
            best = (mse[y, x], y / Hb, th / Hb, x / Wb, tw / Wb)
    sc, top, h, left, w = best
    return {"top": round(float(top), 4), "h": round(float(h), 4), "left": round(float(left), 4), "w": round(float(w), 4), "err": round(float(sc), 4)}
