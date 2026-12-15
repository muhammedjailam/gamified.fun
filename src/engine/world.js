/* =============================================================================
 *  World renderer — multi-layer 2.5D parallax storybook biomes
 *  Sky · sun/moon/planets · stars & shooting stars · light rays · silhouettes ·
 *  ground · ambient particles · FX (shockwaves, flares, floating text, confetti)
 * ============================================================================= */

// ------------------------------------------------------------- layer generators
// Each generator returns { draw(ctx, ox, color, t, alpha) } for one tile of width TW.
// Static shapes are baked into Path2D once per resize; animated shapes draw live.
const LayerGen = {
  _periodic(rng, TW, terms) {
    const ph = terms.map(() => rng() * TAU);
    return (x) => terms.reduce((s, [k, a], i) => s + a * Math.sin((x / TW) * TAU * k + ph[i]), 0);
  },
  _fillUnder(path, fn, TW, base, bottom, step = 8) {
    path.moveTo(0, bottom);
    for (let x = 0; x <= TW; x += step) path.lineTo(x, base - fn(x));
    path.lineTo(TW, bottom); path.closePath();
  },
  dunes(rng, TW, base, h, H) {
    const f = this._periodic(rng, TW, [[1, h * 0.35], [2, h * 0.3], [3, h * 0.18], [5, h * 0.08]]);
    const g = (x) => h * 0.5 + f(x);
    const p = new Path2D(); this._fillUnder(p, g, TW, base, H);
    const ridge = new Path2D(); for (let x = 0; x <= TW; x += 8) ridge[x ? 'lineTo' : 'moveTo'](x, base - g(x));
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.strokeStyle = shade(c, 0.18); ctx.lineWidth = 2; ctx.stroke(ridge); ctx.translate(-ox, 0); } };
  },
  hills(rng, TW, base, h, H) {
    const f = this._periodic(rng, TW, [[2, h * 0.3], [3, h * 0.22], [1, h * 0.2]]);
    const g = (x) => h * 0.55 + f(x);
    const p = new Path2D(); this._fillUnder(p, g, TW, base, H, 10);
    const dots = new Path2D();
    for (let i = 0; i < 40; i++) { const x = rng() * TW, y = base - g(x) + 6 + rng() * h * 0.5; dots.moveTo(x + 2, y); dots.arc(x, y, 1.2 + rng() * 1.8, 0, TAU); }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, 0.12); ctx.fill(dots); ctx.translate(-ox, 0); } };
  },
  mountains(rng, TW, base, h, H, opts = {}) {
    const N = 14, pts = [];
    for (let i = 0; i < N; i++) pts.push({ x: (i / N) * TW + rng() * TW / N * 0.6, y: base - h * (0.35 + rng() * 0.65) });
    const p = new Path2D(), lit = new Path2D();
    p.moveTo(0, H); p.lineTo(0, base - h * 0.2);
    pts.forEach((pt, i) => {
      const prevX = i ? (pts[i - 1].x + pt.x) / 2 : 0;
      p.lineTo(prevX, base - h * (0.1 + rng() * 0.2)); p.lineTo(pt.x, pt.y);
      lit.moveTo(pt.x, pt.y); lit.lineTo(pt.x + h * 0.25, pt.y + h * 0.5); lit.lineTo(pt.x + h * 0.05, base); lit.lineTo(pt.x - h * 0.05, pt.y + h * 0.3); lit.closePath();
    });
    p.lineTo(TW, base - h * 0.2); p.lineTo(TW, H); p.closePath();
    const snow = new Path2D();
    if (opts.snow) pts.forEach((pt) => {
      const s = h * 0.18;
      snow.moveTo(pt.x, pt.y); snow.lineTo(pt.x + s * 0.7, pt.y + s); snow.lineTo(pt.x + s * 0.3, pt.y + s * 0.8); snow.lineTo(pt.x, pt.y + s * 1.1);
      snow.lineTo(pt.x - s * 0.3, pt.y + s * 0.75); snow.lineTo(pt.x - s * 0.7, pt.y + s); snow.closePath();
    });
    const fall = opts.waterfall ? pts[3] : null;
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, -0.12); ctx.fill(lit);
        if (opts.snow) { ctx.fillStyle = shade(c, 0.75); ctx.fill(snow); }
        if (fall) {
          const fx = fall.x + 6, fy = fall.y + h * 0.15, fw = h * 0.12;
          const gr = ctx.createLinearGradient(0, fy, 0, base);
          gr.addColorStop(0, 'rgba(230,250,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0.4)');
          ctx.fillStyle = gr; ctx.fillRect(fx - fw / 2, fy, fw, base - fy);
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
          for (let i = 0; i < 4; i++) { const yy = fy + (((t * 120 + i * 40) % (base - fy))); ctx.beginPath(); ctx.moveTo(fx - fw / 2 + i * fw / 4, yy); ctx.lineTo(fx - fw / 2 + i * fw / 4, yy + 18); ctx.stroke(); }
          ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(fx, base, fw * 1.4, fw * 0.4, 0, 0, TAU); ctx.fill();
        }
        ctx.translate(-ox, 0);
      },
    };
  },
  peaks(rng, TW, base, h, H) { return this.mountains(rng, TW, base, h, H, { snow: true }); },
  sea(rng, TW, base, h, H) {
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        const gr = ctx.createLinearGradient(0, base - h * 0.5, 0, base + h * 3);
        gr.addColorStop(0, shade(c, 0.15)); gr.addColorStop(1, shade(c, -0.25));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= TW; x += 16) ctx.lineTo(x, base - h * 0.2 + Math.sin(x * 0.03 + t * 1.6) * 2);
        ctx.lineTo(TW, H); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 18; i++) {
          const x = (i * 97.3) % TW, y = base + (i % 5) * h * 0.35, w = 14 + (i % 4) * 10, s = Math.sin(t * 2 + i) * 0.5 + 0.5;
          ctx.globalAlpha *= 0.4 + s * 0.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); ctx.globalAlpha /= 0.4 + s * 0.6;
        }
        ctx.translate(-ox, 0);
      },
    };
  },
  domes(rng, TW, base, h, H) {
    const p = new Path2D(), win = new Path2D();
    let x = 0;
    while (x < TW) {
      const w = h * (0.35 + rng() * 0.5), bh = h * (0.25 + rng() * 0.35), kind = rng();
      p.rect(x, base - bh, w, H - base + bh);
      if (kind < 0.55) { // dome
        const r = w * (0.32 + rng() * 0.12), cx = x + w / 2;
        p.moveTo(cx - r, base - bh); p.bezierCurveTo(cx - r, base - bh - r * 1.5, cx - r * 0.1, base - bh - r * 1.4, cx, base - bh - r * 1.9);
        p.bezierCurveTo(cx + r * 0.1, base - bh - r * 1.4, cx + r, base - bh - r * 1.5, cx + r, base - bh); p.closePath();
        p.rect(cx - 1, base - bh - r * 2.3, 2, r * 0.5);
      } else if (kind < 0.8) { // minaret
        const mx = x + w * (0.2 + rng() * 0.6), mw = h * 0.07, mh = h * (0.6 + rng() * 0.35);
        p.rect(mx - mw / 2, base - mh, mw, mh);
        p.rect(mx - mw * 0.85, base - mh * 0.7, mw * 1.7, mw * 0.35);
        p.moveTo(mx - mw / 2, base - mh); p.quadraticCurveTo(mx, base - mh - mw * 2.4, mx + mw / 2, base - mh); p.closePath();
      } else { // flat roof with crenels
        for (let k = 0; k < w; k += h * 0.06) p.rect(x + k, base - bh - h * 0.04, h * 0.03, h * 0.04);
      }
      const nWin = Math.max(1, Math.floor(w / (h * 0.14)));
      for (let k = 0; k < nWin; k++) {
        const wx = x + (k + 0.5) * (w / nWin), wy = base - bh * 0.55, ww = h * 0.035, wh = h * 0.07;
        win.moveTo(wx - ww, wy + wh); win.lineTo(wx - ww, wy); win.arc(wx, wy, ww, Math.PI, 0); win.lineTo(wx + ww, wy + wh); win.closePath();
      }
      x += w + h * (0.02 + rng() * 0.2);
    }
    return {
      draw(ctx, ox, c, t, night) {
        ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p);
        ctx.fillStyle = night ? 'rgba(255,205,110,0.85)' : shade(c, -0.18); ctx.fill(win);
        ctx.translate(-ox, 0);
      },
    };
  },
  palms(rng, TW, base, h, H) {
    const trunk = new Path2D(), fronds = new Path2D();
    const n = Math.max(3, Math.round(TW / (h * 1.3)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.6) * (TW / n), th = h * (0.6 + rng() * 0.4), lean = (rng() - 0.5) * h * 0.5;
      const topX = x + lean, topY = base - th;
      trunk.moveTo(x - h * 0.03, base); trunk.quadraticCurveTo(x + lean * 0.3, base - th * 0.5, topX - h * 0.015, topY);
      trunk.lineTo(topX + h * 0.015, topY); trunk.quadraticCurveTo(x + lean * 0.3 + h * 0.03, base - th * 0.5, x + h * 0.03, base); trunk.closePath();
      for (let f = 0; f < 7; f++) {
        const a = -Math.PI / 2 + (f - 3) * 0.48 + (rng() - 0.5) * 0.2, len = h * (0.32 + rng() * 0.12);
        const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.6 + len * 0.35;
        const mx = topX + Math.cos(a) * len * 0.5, my = topY + Math.sin(a) * len * 0.5 - len * 0.12;
        const nx = -Math.sin(a) * h * 0.05, ny = Math.cos(a) * h * 0.05;
        fronds.moveTo(topX, topY); fronds.quadraticCurveTo(mx + nx, my + ny, ex, ey); fronds.quadraticCurveTo(mx - nx * 0.3, my - ny * 0.3, topX, topY);
      }
      fronds.moveTo(topX + h * 0.04, topY + h * 0.03); fronds.arc(topX, topY + h * 0.03, h * 0.04, 0, TAU);
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = shade(c, -0.25); ctx.fill(trunk); ctx.fillStyle = c; ctx.fill(fronds); ctx.translate(-ox, 0); } };
  },
  clouds(rng, TW, base, h, H, opts = {}) {
    const p = new Path2D(), hi = new Path2D();
    const n = Math.max(3, Math.round(TW / (h * 2.2)));
    for (let i = 0; i < n; i++) {
      const cx = (i + rng() * 0.5) * (TW / n), cy = base - rng() * h * 0.6, s = h * (0.25 + rng() * 0.25);
      const puffs = 4 + ((rng() * 3) | 0);
      for (let k = 0; k < puffs; k++) {
        const px = cx + (k - puffs / 2) * s * 0.55, py = cy - Math.sin((k / (puffs - 1)) * Math.PI) * s * 0.45, r = s * (0.35 + rng() * 0.2);
        p.moveTo(px + r, py); p.arc(px, py, r, 0, TAU);
        hi.moveTo(px + r * 0.6, py - r * 0.35); hi.arc(px - r * 0.1, py - r * 0.35, r * 0.55, 0, TAU);
      }
      p.rect(cx - puffs * s * 0.3, cy - s * 0.05, puffs * s * 0.6, s * 0.35);
    }
    const a = opts.alpha == null ? 1 : opts.alpha;
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.globalAlpha *= a; ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(hi); ctx.globalAlpha /= a; ctx.translate(-ox, 0); } };
  },
  islands(rng, TW, base, h, H, opts = {}) {
    const isl = [];
    const n = Math.max(2, Math.round(TW / (h * 2.6)));
    for (let i = 0; i < n; i++) isl.push({ x: (i + 0.2 + rng() * 0.6) * (TW / n), y: base - rng() * h * (opts.sea ? 0 : 1.6), w: h * (0.5 + rng() * 0.6), ph: rng() * TAU, tree: rng() > 0.35 });
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        isl.forEach((s) => {
          const bob = opts.sea ? 0 : Math.sin(t * 0.8 + s.ph) * h * 0.05, y = s.y + bob;
          if (!opts.sea) {
            ctx.fillStyle = shade(c, -0.35);
            ctx.beginPath(); ctx.moveTo(s.x - s.w / 2, y); ctx.lineTo(s.x + s.w / 2, y); ctx.lineTo(s.x + s.w * 0.1, y + s.w * 0.6); ctx.lineTo(s.x - s.w * 0.15, y + s.w * 0.45); ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(s.x, y, s.w / 2, s.w * (opts.sea ? 0.18 : 0.12), 0, Math.PI, TAU); ctx.fill();
          if (!opts.sea) { ctx.beginPath(); ctx.ellipse(s.x, y, s.w / 2, s.w * 0.06, 0, 0, Math.PI); ctx.fill(); }
          if (s.tree) {
            ctx.fillStyle = shade(c, -0.3); ctx.fillRect(s.x - 1.5, y - s.w * 0.4, 3, s.w * 0.4);
            ctx.fillStyle = shade(c, -0.12); ctx.beginPath(); ctx.arc(s.x, y - s.w * 0.42, s.w * 0.16, 0, TAU); ctx.fill();
          }
        });
        ctx.translate(-ox, 0);
      },
    };
  },
  arches(rng, TW, base, h, H) {
    const p = new Path2D(), orn = new Path2D();
    const top = base - h, aw = h * 0.42, gap = h * 0.12;
    p.rect(0, top - h * 0.1, TW, H - top + h * 0.1);
    for (let x = gap; x + aw < TW; x += aw + gap) {
      const cx = x + aw / 2, spring = base - h * 0.45;
      p.moveTo(x, base); p.lineTo(x, spring);
      p.bezierCurveTo(x, spring - aw * 0.6, cx - aw * 0.1, top + h * 0.12, cx, top + h * 0.06);
      p.bezierCurveTo(cx + aw * 0.1, top + h * 0.12, x + aw, spring - aw * 0.6, x + aw, spring);
      p.lineTo(x + aw, base); p.closePath();
      orn.moveTo(cx + h * 0.03, top - h * 0.03); orn.arc(cx, top - h * 0.03, h * 0.03, 0, TAU);
    }
    for (let x = 0; x < TW; x += h * 0.08) orn.rect(x, top - h * 0.16, h * 0.04, h * 0.06);
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p, 'evenodd'); ctx.fillStyle = shade(c, -0.15); ctx.fill(orn); ctx.translate(-ox, 0); } };
  },
  columns(rng, TW, base, h, H) {
    const p = new Path2D(), sh = new Path2D();
    const n = Math.max(4, Math.round(TW / (h * 0.9)));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (TW / n), w = h * 0.09, ch = h * (0.75 + rng() * 0.2);
      p.rect(x - w / 2, base - ch, w, ch);
      p.rect(x - w * 0.9, base - ch - h * 0.05, w * 1.8, h * 0.05);
      p.rect(x - w * 0.8, base - h * 0.05, w * 1.6, h * 0.05);
      sh.rect(x + w * 0.1, base - ch, w * 0.25, ch);
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, -0.12); ctx.fill(sh); ctx.translate(-ox, 0); } };
  },
  trees(rng, TW, base, h, H, opts = {}) {
    const trunk = new Path2D(), crown = new Path2D(), light = new Path2D(), fruit = new Path2D();
    const n = Math.max(3, Math.round(TW / (h * 0.9)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.7) * (TW / n), th = h * (0.55 + rng() * 0.45), r = h * (0.22 + rng() * 0.14);
      trunk.rect(x - h * 0.025, base - th + r, h * 0.05, th - r);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU, cx = x + Math.cos(a) * r * 0.5, cy = base - th + Math.sin(a) * r * 0.35, rr = r * (0.55 + rng() * 0.2);
        crown.moveTo(cx + rr, cy); crown.arc(cx, cy, rr, 0, TAU);
      }
      light.moveTo(x - r * 0.2 + r * 0.4, base - th - r * 0.3); light.arc(x - r * 0.2, base - th - r * 0.3, r * 0.4, 0, TAU);
      if (opts.fruit) for (let k = 0; k < 6; k++) { const fx = x + (rng() - 0.5) * r * 1.6, fy = base - th + (rng() - 0.5) * r; fruit.moveTo(fx + 3, fy); fruit.arc(fx, fy, h * 0.018, 0, TAU); }
    }
    return {
      draw(ctx, ox, c) {
        ctx.translate(ox, 0); ctx.fillStyle = shade(c, -0.35); ctx.fill(trunk); ctx.fillStyle = c; ctx.fill(crown);
        ctx.fillStyle = shade(c, 0.12); ctx.fill(light); if (opts.fruit) { ctx.fillStyle = opts.fruit; ctx.fill(fruit); }
        ctx.translate(-ox, 0);
      },
    };
  },
  cypress(rng, TW, base, h, H) {
    const p = new Path2D(), hi = new Path2D();
    const n = Math.max(4, Math.round(TW / (h * 0.55)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.5) * (TW / n), th = h * (0.6 + rng() * 0.4), w = h * 0.09;
      p.moveTo(x, base - th); p.bezierCurveTo(x + w * 1.4, base - th * 0.6, x + w, base, x, base); p.bezierCurveTo(x - w, base, x - w * 1.4, base - th * 0.6, x, base - th);
      hi.moveTo(x, base - th * 0.95); hi.bezierCurveTo(x - w * 1.1, base - th * 0.6, x - w * 0.6, base - th * 0.1, x - w * 0.2, base - th * 0.1); hi.closePath();
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, 0.1); ctx.fill(hi); ctx.translate(-ox, 0); } };
  },
  coral(rng, TW, base, h, H, opts = {}) {
    const p = new Path2D(), fans = new Path2D();
    const branch = (x, y, a, len, w, d) => {
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      p.moveTo(x - w, y); p.quadraticCurveTo((x + ex) / 2 - w, (y + ey) / 2, ex, ey); p.quadraticCurveTo((x + ex) / 2 + w, (y + ey) / 2, x + w, y); p.closePath();
      p.moveTo(ex + w * 0.9, ey); p.arc(ex, ey, w * 0.9, 0, TAU);
      if (d > 0) { branch(ex, ey, a - 0.45 - rng() * 0.3, len * 0.7, w * 0.75, d - 1); branch(ex, ey, a + 0.45 + rng() * 0.3, len * 0.7, w * 0.75, d - 1); }
    };
    const n = Math.max(3, Math.round(TW / (h * 1.1)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.7) * (TW / n);
      if (rng() < 0.6) branch(x, base, -Math.PI / 2 + (rng() - 0.5) * 0.4, h * (0.25 + rng() * 0.15), h * 0.035, 2);
      else { const r = h * (0.2 + rng() * 0.15); fans.moveTo(x - r, base); fans.arc(x, base, r, Math.PI, TAU); fans.closePath(); }
      const bx = x + h * 0.3; p.moveTo(bx + h * 0.1, base); p.ellipse(bx, base, h * 0.1, h * 0.07, 0, Math.PI, TAU);
    }
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        if (opts.glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.55 + Math.sin(t * 2) * 0.15; }
        ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, -0.15); ctx.fill(fans);
        if (opts.glow) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha /= 0.55 + Math.sin(t * 2) * 0.15; }
        ctx.translate(-ox, 0);
      },
    };
  },
  kelp(rng, TW, base, h) {
    const strands = [];
    const n = Math.max(6, Math.round(TW / (h * 0.28)));
    for (let i = 0; i < n; i++) strands.push({ x: (i + rng()) * (TW / n), len: h * (0.5 + rng() * 0.5), ph: rng() * TAU, w: h * (0.025 + rng() * 0.015) });
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0); ctx.fillStyle = c;
        strands.forEach((s) => {
          ctx.beginPath(); const seg = 10, pts = [];
          for (let k = 0; k <= seg; k++) { const f = k / seg; pts.push([s.x + Math.sin(t * 1.2 + s.ph + f * 3) * f * h * 0.08, base - f * s.len]); }
          ctx.moveTo(pts[0][0] - s.w, pts[0][1]);
          pts.forEach(([x, y], k) => ctx.lineTo(x - s.w * (1 - k / seg * 0.7), y));
          for (let k = seg; k >= 0; k--) ctx.lineTo(pts[k][0] + s.w * (1 - k / seg * 0.7), pts[k][1]);
          ctx.fill();
          for (let k = 2; k < seg; k += 2) { const [x, y] = pts[k]; ctx.beginPath(); ctx.ellipse(x + s.w * 2, y, s.w * 2.2, s.w * 0.8, -0.5, 0, TAU); ctx.fill(); }
        });
        ctx.translate(-ox, 0);
      },
    };
  },
  crystals(rng, TW, base, h, H, opts = {}) {
    const p = new Path2D(), face = new Path2D(), spots = [];
    const n = Math.max(3, Math.round(TW / (h * 0.9)));
    for (let i = 0; i < n; i++) {
      const cx = (i + rng() * 0.6) * (TW / n), count = 2 + ((rng() * 3) | 0);
      spots.push(cx);
      for (let k = 0; k < count; k++) {
        const x = cx + (k - count / 2) * h * 0.09, ch = h * (0.25 + rng() * 0.6), w = h * (0.05 + rng() * 0.04), a = (rng() - 0.5) * 0.5;
        const tx = x + Math.sin(a) * ch, ty = base - Math.cos(a) * ch;
        p.moveTo(x - w, base); p.lineTo(tx - w, ty + w * 1.2); p.lineTo(tx, ty); p.lineTo(tx + w, ty + w * 1.2); p.lineTo(x + w, base); p.closePath();
        face.moveTo(x, base); face.lineTo(tx, ty); face.lineTo(tx + w, ty + w * 1.2); face.lineTo(x + w, base); face.closePath();
      }
    }
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        if (opts.glow) {
          ctx.globalCompositeOperation = 'lighter';
          spots.forEach((x, i) => {
            const g = ctx.createRadialGradient(x, base - h * 0.2, 0, x, base - h * 0.2, h * 0.6);
            g.addColorStop(0, rgba(c, 0.35 + Math.sin(t * 2 + i) * 0.1)); g.addColorStop(1, rgba(c, 0));
            ctx.fillStyle = g; ctx.fillRect(x - h * 0.6, base - h * 0.8, h * 1.2, h * 1.2);
          });
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, 0.3); ctx.fill(face);
        ctx.translate(-ox, 0);
      },
    };
  },
  books(rng, TW, base, h) {
    const stacks = [];
    const n = Math.max(3, Math.round(TW / (h * 1.2)));
    for (let i = 0; i < n; i++) {
      const books = [], x = (i + rng() * 0.5) * (TW / n), y = base - rng() * h * 1.4;
      const k = 3 + ((rng() * 4) | 0);
      for (let j = 0; j < k; j++) books.push({ w: h * (0.07 + rng() * 0.05), hh: h * (0.22 + rng() * 0.14), tint: rng() * 0.5 - 0.25, tilt: j === k - 1 ? 0.3 : 0 });
      stacks.push({ x, y, books, ph: rng() * TAU, shelf: rng() > 0.4 });
    }
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        stacks.forEach((s) => {
          const y = s.y + Math.sin(t * 0.7 + s.ph) * h * 0.04;
          let bx = s.x;
          if (s.shelf) { ctx.fillStyle = shade(c, -0.3); ctx.fillRect(s.x - h * 0.05, y, s.books.reduce((a, b) => a + b.w, 0) + h * 0.1, h * 0.03); }
          s.books.forEach((b) => {
            ctx.save(); ctx.translate(bx + b.w / 2, y); ctx.rotate(b.tilt);
            ctx.fillStyle = shade(c, b.tint); ctx.fillRect(-b.w / 2, -b.hh, b.w, b.hh);
            ctx.fillStyle = shade(c, b.tint + 0.35); ctx.fillRect(-b.w / 2, -b.hh * 0.8, b.w, b.hh * 0.06); ctx.fillRect(-b.w / 2, -b.hh * 0.25, b.w, b.hh * 0.06);
            ctx.restore(); bx += b.w + 1;
          });
        });
        ctx.translate(-ox, 0);
      },
    };
  },
  towers(rng, TW, base, h, H, opts = {}) {
    const p = new Path2D(), win = new Path2D();
    const n = Math.max(2, Math.round(TW / (h * 1.1)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.6) * (TW / n), w = h * (0.14 + rng() * 0.12), th = h * (0.55 + rng() * 0.45);
      p.rect(x - w / 2, base - th, w, H);
      if (opts.domeTop || rng() < 0.4) { p.moveTo(x - w * 0.6, base - th); p.arc(x, base - th, w * 0.6, Math.PI, TAU); p.closePath(); if (opts.domeTop) p.rect(x - w * 0.1, base - th - w * 0.9, w * 0.5, w * 0.15); }
      else { p.moveTo(x - w * 0.65, base - th); p.lineTo(x, base - th - w * 1.4); p.lineTo(x + w * 0.65, base - th); p.closePath(); }
      for (let k = 0; k < 3; k++) { const wy = base - th + w * 0.5 + k * th * 0.25; win.rect(x - w * 0.12, wy, w * 0.24, w * 0.35); }
    }
    return { draw(ctx, ox, c, t, night) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = night ? 'rgba(255,220,140,0.9)' : shade(c, -0.2); ctx.fill(win); ctx.translate(-ox, 0); } };
  },
  pines(rng, TW, base, h) {
    const p = new Path2D();
    const n = Math.max(5, Math.round(TW / (h * 0.32)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.6) * (TW / n), th = h * (0.5 + rng() * 0.5), w = th * 0.32;
      for (let k = 0; k < 3; k++) {
        const ty = base - th + k * th * 0.25, bw = w * (0.55 + k * 0.25);
        p.moveTo(x, ty); p.lineTo(x + bw, ty + th * 0.42); p.lineTo(x - bw, ty + th * 0.42); p.closePath();
      }
      p.rect(x - th * 0.03, base - th * 0.12, th * 0.06, th * 0.12);
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.translate(-ox, 0); } };
  },
  jungle(rng, TW, base, h, H) {
    const p = new Path2D(), leaves = new Path2D(), vines = [];
    const f = this._periodic(rng, TW, [[3, h * 0.12], [5, h * 0.08], [9, h * 0.05]]);
    p.moveTo(0, H);
    for (let x = 0; x <= TW; x += 6) p.lineTo(x, base - h * 0.75 - f(x) - Math.abs(Math.sin(x * 0.05)) * h * 0.06);
    p.lineTo(TW, H); p.closePath();
    const n = Math.round(TW / (h * 0.25));
    for (let i = 0; i < n; i++) {
      const x = rng() * TW, y = base - h * (0.2 + rng() * 0.5), s = h * (0.08 + rng() * 0.08), a = rng() * TAU;
      leaves.moveTo(x, y); leaves.quadraticCurveTo(x + Math.cos(a) * s + Math.sin(a) * s * 0.5, y + Math.sin(a) * s - Math.cos(a) * s * 0.5, x + Math.cos(a) * s * 2, y + Math.sin(a) * s * 2);
      leaves.quadraticCurveTo(x + Math.cos(a) * s - Math.sin(a) * s * 0.5, y + Math.sin(a) * s + Math.cos(a) * s * 0.5, x, y);
    }
    for (let i = 0; i < 8; i++) vines.push({ x: rng() * TW, len: h * (0.2 + rng() * 0.4), ph: rng() * TAU });
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, 0.12); ctx.fill(leaves);
        ctx.strokeStyle = shade(c, -0.2); ctx.lineWidth = 2;
        vines.forEach((v) => { const top = base - h * 0.78; ctx.beginPath(); ctx.moveTo(v.x, top); ctx.quadraticCurveTo(v.x + Math.sin(t + v.ph) * 8, top + v.len / 2, v.x + Math.sin(t * 0.8 + v.ph) * 5, top + v.len); ctx.stroke(); });
        ctx.translate(-ox, 0);
      },
    };
  },
  lanterns(rng, TW, base, h, H, opts = {}) {
    const spanY = base, lan = [];
    const n = Math.max(5, Math.round(TW / (h * 2.2)));
    for (let i = 0; i < n; i++) lan.push({ x: (i + 0.5) * (TW / n), ph: rng() * TAU, drop: h * (0.4 + rng() * 0.6) });
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        ctx.strokeStyle = 'rgba(40,30,30,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let x = 0; x <= TW; x += 10) { const k = (x % (TW / n)) / (TW / n); ctx.lineTo(x, spanY + Math.sin(k * Math.PI) * h * 0.9); }
        ctx.stroke();
        lan.forEach((l) => {
          const sw = Math.sin(t * 1.5 + l.ph) * 0.12;
          ctx.save(); ctx.translate(l.x, spanY + h * 0.9); ctx.rotate(sw);    // hang from the lowest point of the rope
          const ly = l.drop * 0.5;
          ctx.strokeStyle = 'rgba(40,30,30,0.6)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, ly); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(0, ly + h * 0.25, 0, 0, ly + h * 0.25, h * 1.1);
          g.addColorStop(0, rgba(c, 0.55 + Math.sin(t * 3 + l.ph) * 0.1)); g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g; ctx.fillRect(-h * 1.1, ly - h * 0.85, h * 2.2, h * 2.2);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, ly + h * 0.25, h * 0.18, h * 0.26, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,230,0.75)'; ctx.beginPath(); ctx.ellipse(-h * 0.05, ly + h * 0.2, h * 0.05, h * 0.14, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(60,40,30,0.85)'; ctx.fillRect(-h * 0.1, ly - h * 0.03, h * 0.2, h * 0.06); ctx.fillRect(-h * 0.08, ly + h * 0.48, h * 0.16, h * 0.05);
          ctx.restore();
        });
        ctx.translate(-ox, 0);
      },
    };
  },
  icebergs(rng, TW, base, h) {
    const p = new Path2D(), sh = new Path2D();
    const n = Math.max(2, Math.round(TW / (h * 1.6)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.5) * (TW / n), w = h * (0.6 + rng() * 0.6), ht = h * (0.4 + rng() * 0.6);
      const pts = [[x - w / 2, base], [x - w * 0.35, base - ht * 0.5], [x - w * 0.1, base - ht], [x + w * 0.15, base - ht * 0.7], [x + w * 0.3, base - ht * 0.85], [x + w / 2, base]];
      p.moveTo(...pts[0]); pts.slice(1).forEach((q) => p.lineTo(...q)); p.closePath();
      sh.moveTo(x - w * 0.1, base - ht); sh.lineTo(x + w * 0.15, base - ht * 0.7); sh.lineTo(x + w * 0.3, base - ht * 0.85); sh.lineTo(x + w / 2, base); sh.lineTo(x, base); sh.closePath();
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, -0.15); ctx.fill(sh); ctx.translate(-ox, 0); } };
  },
  rocks(rng, TW, base, h) {
    const p = new Path2D(), hi = new Path2D();
    const n = Math.max(4, Math.round(TW / (h * 0.7)));
    for (let i = 0; i < n; i++) {
      const x = (i + rng()) * (TW / n), r = h * (0.25 + rng() * 0.45), k = 7;
      for (let j = 0; j <= k; j++) {
        const a = Math.PI + (j / k) * Math.PI, rr = r * (0.75 + rng() * 0.3);
        p[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr * 1.3, base + Math.sin(a) * rr);
      }
      p.closePath();
      hi.moveTo(x - r * 0.6, base - r * 0.5); hi.lineTo(x - r * 0.1, base - r * 0.85); hi.lineTo(x + r * 0.1, base - r * 0.6); hi.closePath();
    }
    return { draw(ctx, ox, c) { ctx.translate(ox, 0); ctx.fillStyle = c; ctx.fill(p); ctx.fillStyle = shade(c, 0.12); ctx.fill(hi); ctx.translate(-ox, 0); } };
  },
  boats(rng, TW, base, h) {
    const boats = [];
    const n = Math.max(1, Math.round(TW / (h * 3)));
    for (let i = 0; i < n; i++) boats.push({ x: (i + 0.3 + rng() * 0.4) * (TW / n), s: h * (0.35 + rng() * 0.3), ph: rng() * TAU });
    return {
      draw(ctx, ox, c, t) {
        ctx.translate(ox, 0);
        boats.forEach((b) => {
          const y = base + Math.sin(t * 1.3 + b.ph) * 2, r = Math.sin(t * 1.1 + b.ph) * 0.04;
          ctx.save(); ctx.translate(b.x, y); ctx.rotate(r); ctx.fillStyle = c;
          ctx.beginPath(); ctx.moveTo(-b.s, -b.s * 0.12); ctx.quadraticCurveTo(-b.s * 0.9, b.s * 0.15, -b.s * 0.4, b.s * 0.18); ctx.lineTo(b.s * 0.5, b.s * 0.18); ctx.quadraticCurveTo(b.s * 0.95, b.s * 0.1, b.s * 1.05, -b.s * 0.25); ctx.closePath(); ctx.fill();
          ctx.fillRect(-b.s * 0.03, -b.s * 1.1, b.s * 0.05, b.s * 1.05);
          ctx.fillStyle = shade(c, 0.6); ctx.beginPath(); ctx.moveTo(b.s * 0.04, -b.s * 1.05); ctx.quadraticCurveTo(b.s * 0.6, -b.s * 0.6, b.s * 0.05, -b.s * 0.2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-b.s * 0.06, -b.s * 0.9); ctx.lineTo(-b.s * 0.55, -b.s * 0.22); ctx.lineTo(-b.s * 0.06, -b.s * 0.22); ctx.closePath(); ctx.fill();
          ctx.restore();
        });
        ctx.translate(-ox, 0);
      },
    };
  },
  rainbow(rng, TW, base, h, H, opts = {}, W = TW) {
    const cols = ['#ff5a5a', '#ffa64d', '#ffe45a', '#6ad66a', '#5ab0ff', '#7a6aff', '#c06aff'];
    return {
      fixed: true,
      draw(ctx, ox, c, t, night, W2) {
        ctx.save(); ctx.globalAlpha *= 0.35; ctx.lineWidth = h * 0.045;
        const cx = W2 * 0.62, r0 = h * 0.9;
        cols.forEach((col, i) => { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(cx, base, r0 - i * ctx.lineWidth, Math.PI, TAU); ctx.stroke(); });
        ctx.restore();
      },
    };
  },
  aurora(rng, TW, base, h) {
    const bands = [0, 1, 2].map((i) => ({ ph: rng() * TAU, off: i * h * 0.25, hue: i }));
    return {
      fixed: true,
      draw(ctx, ox, c, t, night, W2) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        bands.forEach((b, i) => {
          const col = i === 1 ? shade(c, 0.2) : i === 2 ? mixHex(c, '#a07aff', 0.6) : c;
          for (let x = -20; x < W2 + 20; x += 6) {
            const y = base + b.off + Math.sin(x * 0.006 + t * 0.5 + b.ph) * h * 0.25 + Math.sin(x * 0.017 + t * 0.9) * h * 0.06;
            const len = h * (0.5 + 0.35 * Math.sin(x * 0.01 + t * 0.7 + b.ph));
            const g = ctx.createLinearGradient(0, y - len, 0, y);
            g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.7, rgba(col, 0.1)); g.addColorStop(1, rgba(col, 0.02));
            ctx.fillStyle = g; ctx.fillRect(x, y - len, 6.5, len);
          }
        });
        ctx.restore();
      },
    };
  },
};

// ------------------------------------------------------------- ground styles
const GroundGen = {
  build(type, rng, TW, gy, H, u) {
    const det = new Path2D(), det2 = new Path2D();
    const top = [];
    for (let x = 0; x <= TW; x += 8) {
      let y = gy;
      if (type === 'cloud') y = gy - Math.abs(Math.sin((x / TW) * TAU * 12)) * u * 1.6;
      if (type === 'sand' || type === 'beach' || type === 'snow') y = gy + Math.sin((x / TW) * TAU * 3) * u * 0.6;
      if (type === 'stone' || type === 'moon') y = gy + Math.sin((x / TW) * TAU * 7) * u * 0.3;
      top.push([x, y]);
    }
    const body = new Path2D();
    body.moveTo(0, H); top.forEach(([x, y]) => body.lineTo(x, y)); body.lineTo(TW, H); body.closePath();
    const edge = new Path2D(); top.forEach(([x, y], i) => edge[i ? 'lineTo' : 'moveTo'](x, y));
    switch (type) {
      case 'sand': case 'beach':
        for (let i = 0; i < 26; i++) { const x = rng() * TW, y = gy + u * (2 + rng() * 12), w = u * (3 + rng() * 6); det.moveTo(x, y); det.quadraticCurveTo(x + w / 2, y - u * 0.8, x + w, y); }
        if (type === 'beach') for (let i = 0; i < 10; i++) { const x = rng() * TW, y = gy + u * (3 + rng() * 10); det2.moveTo(x + u * 0.8, y); det2.ellipse(x, y, u * 0.8, u * 0.5, rng(), 0, TAU); }
        break;
      case 'grass':
        for (let x = 0; x < TW; x += u * 0.9) { const hh = u * (1 + rng() * 1.6); det.moveTo(x, gy + 1); det.lineTo(x + u * 0.3, gy - hh); det.lineTo(x + u * 0.6, gy + 1); }
        for (let i = 0; i < 14; i++) { const x = rng() * TW, y = gy - u * 0.6; det2.moveTo(x + u * 0.6, y); det2.arc(x, y, u * 0.6, 0, TAU); }
        break;
      case 'tiles': {
        const tw = u * 9;
        for (let x = 0; x < TW; x += tw) { det.rect(x, gy, 1.5, H - gy); }
        for (let y = gy + u * 5; y < H; y += u * 5) det.rect(0, y, TW, 1.5);
        for (let x = tw / 2; x < TW; x += tw) {
          const cy = gy + u * 2.5, r = u * 1.4;
          for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, rr = k % 2 ? r * 0.45 : r; det2[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
          det2.closePath();
        }
        break;
      }
      case 'cloud':
        for (let i = 0; i < 20; i++) { const x = rng() * TW, y = gy + u * (3 + rng() * 10), r = u * (2 + rng() * 3); det.moveTo(x + r, y); det.arc(x, y, r, 0, TAU); }
        break;
      case 'seabed':
        for (let i = 0; i < 30; i++) { const x = rng() * TW, y = gy + u * (1.5 + rng() * 14), r = u * (0.4 + rng() * 1.1); det.moveTo(x + r, y); det.ellipse(x, y, r * 1.4, r, 0, 0, TAU); }
        for (let i = 0; i < 8; i++) { const x = rng() * TW, y = gy + u * (2 + rng() * 8), r = u * 1.2; det2.moveTo(x - r, y); det2.arc(x, y, r, Math.PI, TAU); det2.closePath(); }
        break;
      case 'stone':
        for (let x = 0; x < TW; x += u * (8 + rng() * 6)) { det.moveTo(x, gy); det.lineTo(x + u * rng() * 2, gy + u * 6); det.lineTo(x - u, H); }
        for (let i = 0; i < 18; i++) { const x = rng() * TW, y = gy + u * (2 + rng() * 12); det2.moveTo(x + u, y); det2.arc(x, y, u * (0.4 + rng() * 0.8), 0, TAU); }
        break;
      case 'snow':
        for (let i = 0; i < 50; i++) { const x = rng() * TW, y = gy + u * (1 + rng() * 14); det2.moveTo(x + 1.5, y); det2.arc(x, y, 1 + rng() * 1.2, 0, TAU); }
        for (let i = 0; i < 12; i++) { const x = rng() * TW, y = gy + u * (2 + rng() * 9), w = u * (4 + rng() * 6); det.moveTo(x, y); det.quadraticCurveTo(x + w / 2, y - u, x + w, y); }
        break;
      case 'crystal':
        for (let x = 0; x < TW; x += u * 6) { det.moveTo(x, gy); det.lineTo(x + u * 3, gy + u * 4); det.lineTo(x + u * 6, gy); }
        for (let i = 0; i < 20; i++) { const x = rng() * TW, y = gy + u * (5 + rng() * 10); det2.moveTo(x, y - u); det2.lineTo(x + u * 0.6, y); det2.lineTo(x, y + u); det2.lineTo(x - u * 0.6, y); det2.closePath(); }
        break;
      case 'moon':
        for (let i = 0; i < 14; i++) { const x = rng() * TW, y = gy + u * (3 + rng() * 11), r = u * (1 + rng() * 2.5); det.moveTo(x + r, y); det.ellipse(x, y, r, r * 0.4, 0, 0, TAU); det2.moveTo(x + r, y - r * 0.15); det2.ellipse(x, y - r * 0.15, r, r * 0.3, 0, Math.PI, TAU); }
        break;
      case 'wood':
        for (let y = gy + u * 3; y < H; y += u * 3) det.rect(0, y, TW, 1.2);
        for (let x = 0; x < TW; x += u * 14) { det.rect(x, gy, 1.2, H - gy); det2.moveTo(x + u * 2 + u * 0.4, gy + u * 1.5); det2.arc(x + u * 2, gy + u * 1.5, u * 0.4, 0, TAU); }
        break;
      default: break;
    }
    return { body, edge, det, det2 };
  },
};

// ------------------------------------------------------------- particles & FX
class FX {
  constructor() { this.parts = []; this.rings = []; this.flares = []; this.texts = []; this.flash = 0; this.flashColor = '#ffffff'; }
  burst(x, y, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = opts.angle != null ? opts.angle + rand(-opts.spread, opts.spread) : rand(0, TAU);
      const sp = rand(opts.speed?.[0] ?? 80, opts.speed?.[1] ?? 320);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(opts.life?.[0] ?? 0.5, opts.life?.[1] ?? 1.2),
        size: rand(opts.size?.[0] ?? 2, opts.size?.[1] ?? 6), color: Array.isArray(opts.color) ? pick(opts.color) : opts.color || '#fff',
        type: opts.type || 'circle', rot: rand(0, TAU), vr: rand(-8, 8), g: opts.gravity ?? 420, drag: opts.drag ?? 0.985, add: !!opts.additive,
      });
    }
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  }
  ring(x, y, color = '#fff', maxR = 140, width = 6, dur = 0.6) { this.rings.push({ x, y, color, maxR, width, t: 0, dur }); }
  flare(x, y, color = '#fff', r = 160, dur = 0.5) { this.flares.push({ x, y, color, r, t: 0, dur }); }
  text(x, y, str, opts = {}) { this.texts.push({ x, y, str, t: 0, dur: opts.dur || 1.3, color: opts.color || '#fff', size: opts.size || 28, font: opts.font || 'system-ui, sans-serif', stroke: opts.stroke || 'rgba(0,0,0,0.35)' }); }
  screenFlash(color = '#fff', a = 0.6) { this.flash = a; this.flashColor = color; }
  update(dt) {
    this.parts.forEach((p) => { p.life += dt; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; });
    this.parts = this.parts.filter((p) => p.life < p.max);
    this.rings.forEach((r) => (r.t += dt)); this.rings = this.rings.filter((r) => r.t < r.dur);
    this.flares.forEach((f) => (f.t += dt)); this.flares = this.flares.filter((f) => f.t < f.dur);
    this.texts.forEach((t) => (t.t += dt)); this.texts = this.texts.filter((t) => t.t < t.dur);
    this.flash = Math.max(0, this.flash - dt * 2.2);
  }
  draw(ctx) {
    this.flares.forEach((f) => {
      const k = f.t / f.dur, r = f.r * Ease.out(k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, rgba(f.color, 0.9 * (1 - k))); g.addColorStop(0.3, rgba(f.color, 0.35 * (1 - k))); g.addColorStop(1, rgba(f.color, 0));
      ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
      ctx.strokeStyle = rgba(f.color, 0.6 * (1 - k)); ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + k; ctx.beginPath(); ctx.moveTo(f.x - Math.cos(a) * r, f.y - Math.sin(a) * r * 0.3); ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.3); ctx.stroke(); }
      ctx.restore();
    });
    this.rings.forEach((r) => {
      const k = r.t / r.dur;
      ctx.strokeStyle = rgba(r.color, 1 - k); ctx.lineWidth = r.width * (1 - k) + 0.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.maxR * Ease.out(k), r.maxR * 0.45 * Ease.out(k), 0, 0, TAU); ctx.stroke();
    });
    this.parts.forEach((p) => {
      const k = p.life / p.max, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.globalAlpha = a;
      if (p.add) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      switch (p.type) {
        case 'star': drawStar(ctx, 0, 0, p.size, p.size * 0.45, 5); ctx.fill(); break;
        case 'confetti': ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8 * Math.abs(Math.cos(p.rot * 2))); break;
        case 'shard': ctx.beginPath(); ctx.moveTo(0, -p.size * 1.6); ctx.lineTo(p.size * 0.7, p.size * 0.6); ctx.lineTo(-p.size * 0.6, p.size * 0.9); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-1, -p.size, 2, p.size); break;
        case 'coin': ctx.scale(Math.abs(Math.cos(p.rot * 1.5)) + 0.15, 1); ctx.beginPath(); ctx.arc(0, 0, p.size, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b07810'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff6c0'; ctx.fillRect(-p.size * 0.15, -p.size * 0.5, p.size * 0.3, p.size); break;
        case 'gem': ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.8, -p.size * 0.2); ctx.lineTo(0, p.size); ctx.lineTo(-p.size * 0.8, -p.size * 0.2); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.3, -p.size * 0.2); ctx.lineTo(-p.size * 0.3, -p.size * 0.2); ctx.closePath(); ctx.fill(); break;
        case 'heart': ctx.beginPath(); ctx.moveTo(0, p.size * 0.8); ctx.bezierCurveTo(-p.size * 1.4, -p.size * 0.2, -p.size * 0.5, -p.size * 1.2, 0, -p.size * 0.4); ctx.bezierCurveTo(p.size * 0.5, -p.size * 1.2, p.size * 1.4, -p.size * 0.2, 0, p.size * 0.8); ctx.fill(); break;
        case 'spark': ctx.globalCompositeOperation = 'lighter'; ctx.fillRect(-p.size * 2, -0.8, p.size * 4, 1.6); ctx.fillRect(-0.8, -p.size * 2, 1.6, p.size * 4); break;
        case 'drop': ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.6, p.size, 0, 0, TAU); ctx.fill(); break;
        case 'leaf': ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, TAU); ctx.fill(); break;
        case 'smoke': ctx.globalAlpha = a * 0.45; ctx.beginPath(); ctx.arc(0, 0, p.size * (1 + k * 2), 0, TAU); ctx.fill(); break;
        default: ctx.beginPath(); ctx.arc(0, 0, p.size, 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    });
    ctx.globalAlpha = 1;
    this.texts.forEach((t) => {
      const k = t.t / t.dur, pop = k < 0.15 ? Ease.outBack(k / 0.15) : 1, a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(t.x, t.y - Ease.out(k) * 50); ctx.scale(pop, pop);
      ctx.font = `800 ${t.size}px ${t.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = t.stroke; ctx.lineJoin = 'round'; ctx.strokeText(t.str, 0, 0);
      ctx.fillStyle = t.color; ctx.fillText(t.str, 0, 0); ctx.restore();
    });
  }
}
function drawStar(ctx, x, y, r1, r2, n) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU - Math.PI / 2, r = i % 2 ? r2 : r1; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath();
}

// ------------------------------------------------------------- World
class World {
  constructor(theme) {
    this.theme = theme; this.biomeIdx = 0; this.prevIdx = 0; this.trans = 1; this.t = 0;
    this.scroll = 0; this.ambient = []; this.stars = []; this.shooting = []; this.W = 0; this.H = 0;
    this.built = {};
  }
  get biome() { return this.theme.biomes[this.biomeIdx]; }
  resize(W, H) {
    this.W = W; this.H = H; this.gy = Math.round(H * 0.8); this.u = H / 100;
    this.TW = Math.max(900, Math.ceil(W * 1.25));
    this.built = {};
    const rng = seeded(7);
    this.stars = Array.from({ length: 140 }, () => ({ x: rng() * W, y: rng() * H * 0.62, r: rng() * 1.4 + 0.3, ph: rng() * TAU, sp: 0.5 + rng() * 2 }));
  }
  /** Build (and cache) the baked layers for a biome. */
  layersFor(idx) {
    if (this.built[idx]) return this.built[idx];
    const b = this.theme.biomes[idx], H = this.H, TW = this.TW;
    const layers = b.layers.map((L, i) => {
      const rng = seeded(1000 + idx * 37 + i * 11);
      const gen = LayerGen[L.type] || LayerGen.hills;
      const inst = gen.call(LayerGen, rng, TW, H * L.y, H * L.h, H, L);
      const depth = L.type === 'lanterns' ? 0.9 : 0.12 + (i / Math.max(1, b.layers.length - 1)) * 0.38;
      return { def: L, inst, depth };
    });
    const ground = GroundGen.build(b.ground.type, seeded(500 + idx), TW, this.gy, H, this.u);
    this.built[idx] = { layers, ground };
    return this.built[idx];
  }
  setBiome(idx) {
    if (idx === this.biomeIdx) return;
    this.prevIdx = this.biomeIdx; this.biomeIdx = idx; this.trans = 0;
  }
  isNight(b = this.biome) { return (b.stars || 0) >= 0.9 || (b.sun && b.sun.type === 'moon'); }
  update(dt, speed) {
    this.t += dt; this.scroll += speed * dt;
    if (this.trans < 1) this.trans = Math.min(1, this.trans + dt / 1.8);
    // ambient particles
    const b = this.biome, p = b.particles;
    if (p) {
      const rate = { fireflies: 6, bubbles: 7, snow: 22, petals: 6, leaves: 5, dust: 9, sparkles: 8, embers: 9, pages: 3, motes: 7 }[p.type] || 6;
      this._acc = (this._acc || 0) + dt * rate * (this.W / 800 + 0.4);
      while (this._acc > 1 && this.ambient.length < 160) { this._acc -= 1; this.spawnAmbient(p); }
    }
    this.ambient.forEach((a) => {
      a.life += dt;
      a.x += (a.vx - speed * a.depth) * dt; a.y += a.vy * dt;
      if (a.type === 'petals' || a.type === 'leaves' || a.type === 'pages') { a.x += Math.sin(this.t * 2 + a.ph) * 20 * dt; a.rot += a.vr * dt; }
      if (a.type === 'fireflies' || a.type === 'motes') { a.vx += rand(-20, 20) * dt; a.vy += rand(-20, 20) * dt; }
      if (a.type === 'bubbles') a.x += Math.sin(this.t * 3 + a.ph) * 14 * dt;
    });
    this.ambient = this.ambient.filter((a) => a.life < a.max && a.x > -40 && a.x < this.W + 60 && a.y > -40 && a.y < this.H + 40);
    // shooting stars
    if ((b.stars || 0) > 0.5 && Math.random() < dt * 0.25) {
      this.shooting.push({ x: rand(this.W * 0.2, this.W * 1.1), y: rand(0, this.H * 0.3), vx: rand(-520, -380), vy: rand(140, 220), life: 0, max: rand(0.6, 1.1) });
    }
    this.shooting.forEach((s) => { s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; });
    this.shooting = this.shooting.filter((s) => s.life < s.max);
  }
  spawnAmbient(p) {
    const W = this.W, H = this.H, t = p.type;
    const a = { type: t, color: p.color, life: 0, max: rand(4, 9), x: rand(0, W + 40), y: rand(0, H * 0.85), vx: rand(-10, 10), vy: rand(-6, 6), size: rand(1.5, 3.5), rot: rand(0, TAU), vr: rand(-2, 2), ph: rand(0, TAU), depth: rand(0.2, 0.9) };
    if (t === 'snow') { a.y = -10; a.vy = rand(30, 70); a.vx = rand(-20, 10); a.size = rand(1.2, 3.2); }
    if (t === 'petals' || t === 'leaves' || t === 'pages') { a.y = rand(-20, H * 0.4); a.vy = rand(20, 45); a.vx = rand(-40, -10); a.size = rand(3, 6); a.x = rand(W * 0.2, W + 40); }
    if (t === 'bubbles') { a.y = H + 10; a.vy = rand(-70, -30); a.size = rand(2, 6); }
    if (t === 'embers') { a.y = H * rand(0.6, 0.95); a.vy = rand(-60, -25); a.size = rand(1, 2.6); }
    if (t === 'dust') { a.vx = rand(-30, -8); a.size = rand(1, 2.4); a.y = rand(H * 0.3, H * 0.85); }
    this.ambient.push(a);
  }
  drawAmbient(ctx) {
    const t = this.t;
    this.ambient.forEach((a) => {
      const fade = Math.min(1, a.life / 0.8, (a.max - a.life) / 0.8);
      ctx.globalAlpha = fade;
      switch (a.type) {
        case 'fireflies': case 'motes': case 'embers': case 'sparkles': {
          const tw = a.type === 'sparkles' ? Math.abs(Math.sin(t * 3 + a.ph)) : 0.6 + Math.sin(t * 4 + a.ph) * 0.4;
          ctx.globalCompositeOperation = 'lighter';
          const r = a.size * (a.type === 'fireflies' ? 5 : 3.5);
          const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
          g.addColorStop(0, rgba(a.color, 0.9 * tw)); g.addColorStop(1, rgba(a.color, 0));
          ctx.fillStyle = g; ctx.fillRect(a.x - r, a.y - r, r * 2, r * 2);
          if (a.type === 'sparkles') { ctx.fillStyle = rgba(a.color, tw); ctx.fillRect(a.x - a.size * 2, a.y - 0.6, a.size * 4, 1.2); ctx.fillRect(a.x - 0.6, a.y - a.size * 2, 1.2, a.size * 4); }
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'bubbles':
          ctx.strokeStyle = rgba(a.color, 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, TAU); ctx.stroke();
          ctx.fillStyle = rgba('#ffffff', 0.6); ctx.beginPath(); ctx.arc(a.x - a.size * 0.35, a.y - a.size * 0.35, a.size * 0.25, 0, TAU); ctx.fill();
          break;
        case 'petals': case 'leaves':
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot); ctx.scale(1, Math.abs(Math.cos(a.rot * 1.3)) * 0.8 + 0.2);
          ctx.fillStyle = a.color; ctx.beginPath(); ctx.ellipse(0, 0, a.size, a.size * 0.55, 0, 0, TAU); ctx.fill(); ctx.restore();
          break;
        case 'pages':
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot); ctx.scale(Math.abs(Math.cos(a.rot)) * 0.8 + 0.2, 1);
          ctx.fillStyle = a.color; ctx.fillRect(-a.size, -a.size * 1.3, a.size * 2, a.size * 2.6);
          ctx.fillStyle = 'rgba(80,80,120,0.35)'; for (let k = 0; k < 3; k++) ctx.fillRect(-a.size * 0.7, -a.size * 0.8 + k * a.size * 0.6, a.size * 1.4, 0.8);
          ctx.restore(); break;
        default:
          ctx.fillStyle = rgba(a.color, 0.7); ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, TAU); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }
  /** Interpolated value between previous and current biome. */
  _mixSky(i) {
    const a = this.theme.biomes[this.prevIdx].sky[i], b = this.biome.sky[i];
    return this.trans >= 1 ? b : mixHex(a, b, Ease.inOut(this.trans));
  }
  drawSky(ctx) {
    const W = this.W, H = this.H, t = this.t;
    const g = ctx.createLinearGradient(0, 0, 0, this.gy);
    g.addColorStop(0, this._mixSky(0)); g.addColorStop(0.55, this._mixSky(1)); g.addColorStop(1, this._mixSky(2));
    ctx.fillStyle = g; ctx.fillRect(-W * 0.2, -H * 0.2, W * 1.4, H * 1.4);
    const showB = (b, alpha) => {
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      // stars
      if (b.stars) {
        this.stars.forEach((s) => {
          const tw = 0.5 + Math.sin(t * s.sp + s.ph) * 0.5;
          ctx.fillStyle = `rgba(255,255,255,${(0.25 + tw * 0.75) * b.stars})`;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.7 + tw * 0.5), 0, TAU); ctx.fill();
          if (s.r > 1.4 && tw > 0.85) { ctx.fillRect(s.x - 4, s.y - 0.4, 8, 0.8); ctx.fillRect(s.x - 0.4, s.y - 4, 0.8, 8); }
        });
      }
      this.drawCelestial(ctx, b);
      ctx.globalAlpha = 1;
    };
    if (this.trans < 1) showB(this.theme.biomes[this.prevIdx], 1 - Ease.inOut(this.trans));
    showB(this.biome, this.trans < 1 ? Ease.inOut(this.trans) : 1);
    // shooting stars
    this.shooting.forEach((s) => {
      const k = s.life / s.max, a = Math.sin(k * Math.PI);
      const gr = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.18, s.y - s.vy * 0.18);
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gr; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.18, s.y - s.vy * 0.18); ctx.stroke();
    });
  }
  drawCelestial(ctx, b) {
    const s = b.sun; if (!s || s.type === 'none') return;
    const W = this.W, H = this.H, t = this.t, x = W * 0.78, y = H * (s.y || 0.2), R = H * 0.07;
    ctx.save();
    if (s.type === 'sun') {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, R * 6);
      g.addColorStop(0, rgba(s.color, 0.85)); g.addColorStop(0.18, rgba(s.color, 0.35)); g.addColorStop(1, rgba(s.color, 0));
      ctx.fillStyle = g; ctx.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    } else if (s.type === 'moon') {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, R * 4);
      g.addColorStop(0, rgba(s.color, 0.4)); g.addColorStop(1, rgba(s.color, 0));
      ctx.fillStyle = g; ctx.fillRect(x - R * 4, y - R * 4, R * 8, R * 8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(x, y, R * 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      [[0.3, -0.2, 0.18], [-0.25, 0.25, 0.14], [0.1, 0.4, 0.1]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(x + dx * R, y + dy * R, r * R, 0, TAU); ctx.fill(); });
      // gentle crescent shading
      ctx.fillStyle = rgba(this.biome.sky[0], 0.55); ctx.beginPath(); ctx.arc(x + R * 0.45, y - R * 0.25, R * 0.85, 0, TAU); ctx.fill();
    } else if (s.type === 'planet') {
      const pr = R * 1.5;
      const g = ctx.createRadialGradient(x - pr * 0.3, y - pr * 0.3, pr * 0.1, x, y, pr);
      g.addColorStop(0, shade(s.color, 0.4)); g.addColorStop(1, shade(s.color, -0.35));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, pr, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, pr, 0, TAU); ctx.clip();
      if (s.earth) {
        ctx.fillStyle = '#4fc07a';
        [[-0.3, -0.2, 0.35, 0.2], [0.25, 0.25, 0.3, 0.18], [0.1, -0.5, 0.2, 0.1]].forEach(([dx, dy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(x + dx * pr + Math.sin(t * 0.05) * 4, y + dy * pr, rx * pr, ry * pr, 0.4, 0, TAU); ctx.fill(); });
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(x, y - pr * 0.1, pr * 0.9, pr * 0.08, 0.2, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = rgba(shade(s.color, 0.3), 0.5);
        for (let i = -2; i <= 2; i++) ctx.fillRect(x - pr, y + i * pr * 0.3, pr * 2, pr * 0.1);
      }
      ctx.restore();
      if (!s.earth) { ctx.strokeStyle = rgba(shade(s.color, 0.5), 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, pr * 1.8, pr * 0.4, -0.3, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }
  drawRays(ctx) {
    const r = this.biome.rays; if (!r) return;
    const W = this.W, H = this.H, t = this.t, a = r.a * (this.trans < 1 ? this.trans : 1);
    const sx = this.biome.sun && this.biome.sun.type !== 'none' ? W * 0.78 : W * 0.5, sy = this.biome.sun && this.biome.sun.type !== 'none' ? H * (this.biome.sun.y || 0.2) : -H * 0.2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI / 2 + 0.25 + i * 0.16 + Math.sin(t * 0.2 + i) * 0.03, len = H * 1.4, w = 0.035 + (i % 3) * 0.018;
      const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      g.addColorStop(0, rgba(r.color, a * (0.6 + Math.sin(t * 0.7 + i * 1.7) * 0.4))); g.addColorStop(1, rgba(r.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang - w) * len, sy + Math.sin(ang - w) * len); ctx.lineTo(sx + Math.cos(ang + w) * len, sy + Math.sin(ang + w) * len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawLayersOf(ctx, idx, alpha) {
    if (alpha <= 0) return;
    const { layers } = this.layersFor(idx), b = this.theme.biomes[idx], night = this.isNight(b);
    ctx.globalAlpha = alpha;
    layers.forEach((L, i) => {
      if (L.def.type === 'lanterns') return; // drawn in foreground pass
      const off = -((this.scroll * L.depth) % this.TW);
      if (L.inst.fixed) { L.inst.draw(ctx, 0, L.def.color, this.t, night, this.W); return; }
      for (let ox = off - this.TW; ox < this.W + this.TW; ox += this.TW) {
        if (ox > this.W || ox + this.TW < 0) continue;
        L.inst.draw(ctx, ox, L.def.color, this.t, night);
      }
      // atmospheric haze after the furthest layer
      if (i === 0) {
        const hz = ctx.createLinearGradient(0, this.H * 0.45, 0, this.gy);
        hz.addColorStop(0, rgba(b.sky[2], 0)); hz.addColorStop(1, rgba(b.sky[2], 0.28));
        ctx.fillStyle = hz; ctx.fillRect(0, this.H * 0.45, this.W, this.gy - this.H * 0.45);
      }
    });
    ctx.globalAlpha = 1;
  }
  drawBackground(ctx) {
    this.drawSky(ctx);
    if (this.trans < 1) {
      const k = this.trans;
      this.drawLayersOf(ctx, this.prevIdx, k < 0.5 ? 1 : 1 - (k - 0.5) * 2);
      this.drawLayersOf(ctx, this.biomeIdx, k < 0.5 ? 0 : (k - 0.5) * 2);
    } else this.drawLayersOf(ctx, this.biomeIdx, 1);
    this.drawRays(ctx);
  }
  drawGroundOf(ctx, idx, alpha) {
    if (alpha <= 0) return;
    const b = this.theme.biomes[idx], { ground } = this.layersFor(idx), gc = b.ground;
    ctx.globalAlpha = alpha;
    const off = -(this.scroll % this.TW);
    const grad = ctx.createLinearGradient(0, this.gy, 0, this.H);
    grad.addColorStop(0, gc.color); grad.addColorStop(1, shade(gc.color, -0.28));
    for (let ox = off; ox < this.W; ox += this.TW) {
      ctx.save(); ctx.translate(ox, 0);
      ctx.fillStyle = grad; ctx.fill(ground.body);
      ctx.strokeStyle = gc.top; ctx.lineWidth = this.u * 1.2; ctx.stroke(ground.edge);
      ctx.strokeStyle = shade(gc.color, 0.25); ctx.lineWidth = 1; ctx.stroke(ground.edge);
      if (gc.type === 'grass') { ctx.fillStyle = gc.top; ctx.fill(ground.det); ctx.fillStyle = 'rgba(255,240,200,0.6)'; ctx.fill(ground.det2); }
      else if (gc.type === 'tiles') { ctx.fillStyle = shade(gc.color, -0.16); ctx.fill(ground.det); ctx.fillStyle = shade(gc.color, 0.14); ctx.fill(ground.det2); }
      else if (gc.type === 'snow' || gc.type === 'crystal') { ctx.strokeStyle = shade(gc.color, -0.1); ctx.lineWidth = 1.5; ctx.stroke(ground.det); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill(ground.det2); }
      else if (gc.type === 'wood') { ctx.fillStyle = shade(gc.color, -0.25); ctx.fill(ground.det); ctx.fill(ground.det2); }
      else if (gc.type === 'cloud') { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill(ground.det); }
      else { ctx.strokeStyle = shade(gc.color, -0.14); ctx.lineWidth = 1.5; ctx.stroke(ground.det); ctx.fillStyle = shade(gc.color, -0.12); ctx.fill(ground.det); ctx.fillStyle = shade(gc.color, 0.15); ctx.fill(ground.det2); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  drawGround(ctx) {
    if (this.trans < 1) {
      const k = this.trans;
      this.drawGroundOf(ctx, this.prevIdx, 1);
      this.drawGroundOf(ctx, this.biomeIdx, Ease.inOut(k));
    } else this.drawGroundOf(ctx, this.biomeIdx, 1);
  }
  /** Foreground: hanging lanterns + ambient particles (in front of the hero). */
  drawForeground(ctx) {
    const { layers } = this.layersFor(this.biomeIdx);
    const a = this.trans < 1 ? Math.max(0, (this.trans - 0.5) * 2) : 1;
    layers.forEach((L) => {
      if (L.def.type !== 'lanterns') return;
      ctx.globalAlpha = a;
      const off = -((this.scroll * L.depth) % this.TW);
      for (let ox = off - this.TW; ox < this.W + this.TW; ox += this.TW) L.inst.draw(ctx, ox, L.def.color, this.t, true);
      ctx.globalAlpha = 1;
    });
    this.drawAmbient(ctx);
    if (this.theme.underwater) {
      // caustic shimmer
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.06;
      ctx.fillStyle = '#bff6ff';
      for (let i = 0; i < 8; i++) { const x = ((i * 173 + this.t * 30) % (this.W + 200)) - 100; ctx.beginPath(); ctx.ellipse(x, this.gy + 8, 60, 6, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
}
