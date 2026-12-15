/* =============================================================================
 *  Themed obstacles. Every world runs its own trail: THEMES[key].obstacles
 *  lists the obstacle keys (from obstacles.js and this file) that lesson uses.
 *  Same contract as obstacles.js: stunt(p, k, rel, o, g) and draw(ctx, o, x, gy, Hh, g).
 * ============================================================================= */

/** Hop between raised stops (platforms). u = hero position along the obstacle (Hh);
 *  stops[i] are x positions, hts[i] the standing height there (pose units), hops[i] the
 *  extra arc between stop i and i+1. Returns { i, f } for the current hop. */
function stepPath(p, u, stops, hts, hops) {
  const last = stops[stops.length - 1];
  if (u >= last) { P.land(p, clamp((u - last) / 0.35, 0, 1)); return { i: stops.length - 1, f: 1 }; }
  let i = 0; while (i < stops.length - 2 && u > stops[i + 1]) i++;
  const a = stops[i], b = stops[i + 1], f = clamp((u - a) / (b - a), 0, 1);
  p.y = hts[i] + (hts[i + 1] - hts[i]) * Ease.inOut(f) + Ease.arc(f) * hops[i];
  if (f > 0.1 && f < 0.9) P.air(p, f);
  else {
    const q = f < 0.5 ? 1 - f / 0.1 : (f - 0.9) / 0.1;
    p.legL = 0.25; p.legR = -0.15; p.kneeL = 0.15 + q * 0.5; p.kneeR = 0.15 + q * 0.5;
    p.sy = 1 - q * 0.1; p.sx = 1 + q * 0.07; p.armL = 1; p.armR = -0.8;
  }
  return { i, f };
}
function chime(g, n, vol = 0.45) {
  if (g.snd.ctx && !g.snd.muted) g.snd.marimba(g.snd.note(g.snd.scale[Math.min(g.snd.scale.length - 1, n)]), g.snd.ctx.currentTime, 0.18, vol);
}
const twinkle = (g, x, y, col, n = 8) => g.fx.burst(x, y, n, { color: [col, '#ffffff'], type: 'spark', speed: [60, 180], spread: 3.2, gravity: 60, size: [2, 4], life: [0.3, 0.7], additive: true });
const splashFX = (g, x, y, n = 14, cols = ['#ffffff', '#bfefff']) => g.fx.burst(x, y, n, { color: cols, type: 'drop', speed: [100, 280], angle: -Math.PI / 2, spread: 0.9, gravity: 700, size: [2, 4], life: [0.4, 0.8] });
/** Simple ground-to-ground pose for the landing tail of a stunt. */
function finish(p, k, from, o, g, amt = 0.7) { P.land(p, seg(k, from, 1)); once(o, 'land', () => landFX(g, amt)); }
/** Flip helper: full turn over f in [a,b]. */
const flip = (f, a = 0.1, b = 0.9, turns = 1) => Ease.inOut(clamp((f - a) / (b - a), 0, 1)) * TAU * turns;
const rope = OBSTACLES.find((d) => d.key === 'rope'), lotus = OBSTACLES.find((d) => d.key === 'lotus');

/* ------------------------------------------------------------------ geysers */
function geyser(key, name, cols, rockCol) {
  return {
    key, name, gap: 0.4, width: 0.5, dist: 2.6, dur: 1.75, retry: 'bump',
    ease: (k) => (k < 0.2 ? k * 1.25 : k < 0.48 ? 0.25 : 0.25 + ((k - 0.48) / 0.52) * 0.75),
    draw(ctx, o, x, gy, Hh, g) {
      const cx = x + this.width * Hh / 2, t = g.t, jet = o.data.jet || 0, rc = rockCol || g.theme.obstacle.stone;
      if (jet > 0.02) {
        const top = gy - jet * Hh, w = Hh * 0.13;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createLinearGradient(0, top, 0, gy); gl.addColorStop(0, rgba(cols[1], 0.9)); gl.addColorStop(1, rgba(cols[0], 0.55));
        ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(cx - w, gy);
        for (let i = 0; i <= 10; i++) { const f = i / 10; ctx.lineTo(cx - w * (0.7 + f * 0.6) + Math.sin(t * 20 + i) * 3, gy - f * (gy - top)); }
        for (let i = 10; i >= 0; i--) { const f = i / 10; ctx.lineTo(cx + w * (0.7 + f * 0.6) + Math.sin(t * 17 + i * 1.3) * 3, gy - f * (gy - top)); }
        ctx.closePath(); ctx.fill();
        for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; ctx.fillStyle = rgba(cols[1], 0.7); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * w * 1.5, top + Math.sin(t * 14 + i) * 3, w * 0.45, 0, TAU); ctx.fill(); }
        ctx.restore();
      } else if (Math.random() < 0.25) g.fx.burst(cx + rand(-6, 6), gy - 4, 1, { color: [cols[1], '#ffffff'], type: 'circle', speed: [30, 80], angle: -Math.PI / 2, spread: 0.4, gravity: 160, size: [1.5, 3], life: [0.3, 0.6], additive: true });
      // vent
      ctx.fillStyle = shade(rc, -0.25); ctx.beginPath(); ctx.ellipse(cx, gy, Hh * 0.27, Hh * 0.08, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = rc; for (let i = 0; i < 5; i++) { const a = Math.PI + (i + 0.5) / 5 * Math.PI; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * Hh * 0.2, gy + Math.sin(a) * Hh * 0.06, Hh * 0.08, Hh * 0.05, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = rgba(cols[0], 0.8); ctx.beginPath(); ctx.ellipse(cx, gy - 1, Hh * 0.1, Hh * 0.025, 0, 0, TAU); ctx.fill();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.2) { const f = k / 0.2; p.y = Ease.arc(f) * 30; P.air(p, f); return; }
      if (k < 0.48) {
        const f = seg(k, 0.2, 0.48), jh = Ease.out(f) * 1.6;
        o.data.jet = jh + 0.12; p.y = jh * 100 + Math.sin(g.t * 18) * 2;
        p.armL = 2.6; p.armR = -2.6; p.elbowL = 0.2; p.elbowR = 0.2; p.legL = 0.1; p.legR = -0.1; p.kneeL = 0.2; p.kneeR = 0.2; p.eyes = 'happy'; p.mouth = 'open';
        once(o, 'go', () => { g.snd.whoosh(0.9); g.zoom(1.08, 1.2); splashFX(g, g.hx, g.gy, 22, [cols[1], '#ffffff']); });
        if (Math.random() < 0.7) g.fx.burst(g.hx + rand(-10, 10), g.gy - (p.y / 100) * g.Hh, 1, { color: [cols[1], '#ffffff'], type: 'drop', speed: [60, 160], angle: rand(0, TAU), spread: 0.5, gravity: 400, size: [2, 4], life: [0.3, 0.6] });
        return;
      }
      if (k < 0.9) {
        const f = seg(k, 0.48, 0.9); o.data.jet = 1.72 * (1 - Ease.in(f));
        p.y = 160 * (1 - f) + Ease.arc(f) * 40; p.rot = flip(f, 0.05, 0.8);
        if (f > 0.1 && f < 0.75) P.tuck(p); else P.air(p, f);
        if (f > 0.3) once(o, 'top', () => { sparkleBurst(g, g.hx, g.gy - 1.8 * g.Hh, cols[1], 16); g.snd.sparkle(); });
        return;
      }
      o.data.jet = 0; finish(p, k, 0.9, o, g);
    },
  };
}

const THEMED = [
  // ──────────────────────────────────────────── Bouncy Mushroom → double flip
  {
    key: 'trampoline', name: 'Bouncy Mushroom', gap: 0.35, width: 0.6, dist: 2.6, dur: 1.6, retry: 'bump',
    ease: (k) => (k < 0.25 ? k : k < 0.33 ? 0.25 : 0.25 + ((k - 0.33) / 0.67) * 0.75),
    draw(ctx, o, x, gy, Hh, g) {
      const cx = x + this.width * Hh / 2, sq = o.data.sq || 0, c = g.theme.obstacle;
      ctx.fillStyle = '#f6ead2'; ctx.beginPath(); ctx.moveTo(cx - Hh * 0.08, gy); ctx.quadraticCurveTo(cx - Hh * 0.11, gy - Hh * 0.2, cx - Hh * 0.07, gy - Hh * 0.36 + sq * 8); ctx.lineTo(cx + Hh * 0.07, gy - Hh * 0.36 + sq * 8); ctx.quadraticCurveTo(cx + Hh * 0.11, gy - Hh * 0.2, cx + Hh * 0.08, gy); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(cx + Hh * 0.02, gy - Hh * 0.33, Hh * 0.04, Hh * 0.3);
      const cy = gy - Hh * 0.36 + sq * 8, rx = Hh * 0.33 * (1 + sq * 0.22), ry = Hh * 0.17 * (1 - sq * 0.35);
      ctx.fillStyle = shade(c.cloth, -0.35); ctx.beginPath(); ctx.ellipse(cx, cy, rx, Hh * 0.04, 0, 0, TAU); ctx.fill();
      const gr = ctx.createRadialGradient(cx - rx * 0.3, cy - ry, 2, cx, cy, rx); gr.addColorStop(0, shade(c.cloth, 0.3)); gr.addColorStop(1, c.cloth);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      [[-0.55, -0.35, 0.13], [0, -0.75, 0.15], [0.5, -0.4, 0.12], [-0.2, -0.3, 0.08], [0.25, -0.8, 0.07]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(cx + dx * rx, cy + dy * ry, r * Hh * 0.5, r * Hh * 0.35, 0, 0, TAU); ctx.fill(); });
      if (sq) o.data.sq = Math.max(0, sq - 0.04);
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.25) { const f = k / 0.25; p.y = f * 46 + Ease.arc(f) * 35; P.air(p, f); return; }
      if (k < 0.33) {
        const f = seg(k, 0.25, 0.33); o.data.sq = Ease.arc(f); p.y = 46 - Ease.arc(f) * 10; P.crouch(p, Ease.arc(f));
        once(o, 'boing', () => { g.snd.boing(); g.fx.burst(g.hx, g.gy - 0.45 * g.Hh, 8, { color: ['#ffffff', g.theme.obstacle.cloth], type: 'circle', speed: [60, 160], spread: 3, gravity: 200, size: [2, 4], life: [0.3, 0.6] }); });
        return;
      }
      if (k < 0.88) {
        const f = seg(k, 0.33, 0.88);
        p.y = 46 * (1 - f) + Ease.arc(f) * 175; p.rot = flip(f, 0.08, 0.85, 2);
        if (f > 0.1 && f < 0.82) P.tuck(p); else P.air(p, f);
        once(o, 'go', () => { g.snd.whoosh(0.7); g.zoom(1.1, 1.1); });
        if (f > 0.45) once(o, 'top', () => { g.fx.text(g.hx, g.gy - 2.6 * g.Hh, 'Boing!', { color: '#fff', size: 26 }); sparkleBurst(g, g.hx, g.gy - 2 * g.Hh, g.theme.obstacle.glow, 16); });
        return;
      }
      finish(p, k, 0.88, o, g);
    },
  },
  // ──────────────────────────────────────────── Fallen Logs → hurdle leap
  {
    key: 'log', name: 'Fallen Logs', gap: 0.5, width: 0.75, dist: 1.85, dur: 1.0, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const r = Hh * 0.17, wob = Math.sin(g.t * 30) * (o.data.wobble || 0) * 3, c = g.theme.obstacle;
      const logs = [[x + r + 2, gy - r], [x + 3 * r + 6, gy - r], [x + 2 * r + 4 + wob, gy - 2.7 * r]];
      logs.forEach(([lx, ly]) => {
        ctx.fillStyle = shade(c.wood, -0.3); ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8c48a'; ctx.beginPath(); ctx.arc(lx, ly, r * 0.8, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(shade(c.wood, -0.2), 0.7); ctx.lineWidth = 1.2;
        [0.55, 0.32].forEach((f) => { ctx.beginPath(); ctx.arc(lx, ly, r * f, 0, TAU); ctx.stroke(); });
        ctx.fillStyle = shade(c.wood, -0.2); ctx.beginPath(); ctx.arc(lx, ly, r * 0.08, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = '#4f9a4a'; ctx.beginPath(); ctx.ellipse(x + 2 * r + 4, gy - 3.6 * r, r * 0.7, r * 0.22, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8434f'; ctx.beginPath(); ctx.ellipse(x + 4 * r + 4, gy - 2 * r, r * 0.3, r * 0.18, 0, Math.PI, TAU); ctx.fill();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.1) { P.crouch(p, k / 0.1); return; }
      if (k < 0.85) {
        const f = seg(k, 0.1, 0.85); p.y = Ease.arc(f) * 95; p.lean = 0.25 * Math.sin(f * Math.PI);
        p.legL = 1.5; p.legR = -1.1; p.kneeL = 0.15; p.kneeR = 0.9; p.armL = -0.9; p.armR = 2.1; p.elbowL = 0.4; p.elbowR = 0.2; p.mouth = 'open';
        once(o, 'go', () => { g.snd.whoosh(0.35); dust(g, g.hx, g.gy, 8); g.zoom(1.06, 0.8); });
        if (f > 0.5) once(o, 'top', () => { g.fx.text(g.hx, g.gy - 1.9 * g.Hh, 'Hup!', { color: '#fff', size: 22 }); sparkleBurst(g, g.hx, g.gy - 1.2 * g.Hh, g.theme.obstacle.glow, 10); });
        return;
      }
      finish(p, k, 0.85, o, g);
    },
  },
  // ──────────────────────────────────────────── Leaf Pile → dive in, pop out
  {
    key: 'leaves', name: 'Leaf Pile', gap: 0.45, width: 0.8, dist: 2.6, dur: 1.8, retry: 'bump',
    ease: (k) => (k < 0.3 ? k : k < 0.5 ? 0.3 : 0.3 + ((k - 0.5) / 0.5) * 0.7),
    COLS: ['#e8742a', '#d9452b', '#f2b134', '#b8562a', '#f08a3c'],
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, cx = x + w / 2, wig = o.data.wig || 0, flat = o.data.flat || 0, t = g.t;
      const h = Hh * 0.32 * (1 - flat * 0.45);
      ctx.fillStyle = shade(this.COLS[3], -0.2); ctx.beginPath(); ctx.ellipse(cx, gy, w / 2, h, 0, Math.PI, TAU); ctx.fill();
      for (let i = 0; i < 46; i++) {
        const a = Math.PI + ((i * 0.618) % 1) * Math.PI, rr = 0.25 + ((i * 0.37) % 1) * 0.75;
        const lx = cx + Math.cos(a) * w * 0.5 * rr + Math.sin(t * 30 + i) * wig * 4, ly = gy + Math.sin(a) * h * rr;
        ctx.fillStyle = this.COLS[i % 5]; ctx.beginPath(); ctx.ellipse(lx, ly, Hh * 0.05, Hh * 0.022, i * 1.3, 0, TAU); ctx.fill();
      }
      if (wig) o.data.wig = Math.max(0, wig - 0.015);
    },
    stunt(p, k, rel, o, g) {
      const leafBurst = (n, sp) => g.fx.burst(g.hx, g.gy - 0.2 * g.Hh, n, { color: this.COLS, type: 'leaf', speed: sp, angle: -Math.PI / 2, spread: 1.2, gravity: 160, size: [4, 7], life: [0.8, 1.5], drag: 0.97 });
      if (k < 0.3) { const f = k / 0.3; p.y = Ease.arc(f) * 75 - f * 15; if (f > 0.3) P.tuck(p); else P.air(p, f); return; }
      if (k < 0.5) {
        p.scale = 0.001; o.data.wig = 1;
        once(o, 'dive', () => { leafBurst(26, [100, 300]); g.snd.whoosh(0.3, false); g.shake(3); g.zoom(1.08, 1); });
        return;
      }
      if (k < 0.9) {
        const f = seg(k, 0.5, 0.9); p.scale = 1; p.y = Ease.arc(f) * 130; p.rot = flip(f, 0.05, 0.75);
        if (f < 0.7) P.tuck(p); else P.air(p, f);
        once(o, 'pop', () => { o.data.flat = 1; leafBurst(40, [160, 420]); g.snd.pop(); g.fx.text(g.hx, g.gy - 2 * g.Hh, 'Ta-da!', { color: '#fff', size: 26 }); });
        return;
      }
      finish(p, k, 0.9, o, g);
    },
  },
  // ──────────────────────────────────────────── Sky Kite → glide over a ravine
  {
    key: 'kite', name: 'Sky Kite', gap: 0.3, width: 1.9, dist: 3.3, dur: 2.0, retry: 'teeter',
    draw(ctx, o, x, gy, Hh, g) {
      drawPit(ctx, x, this.width * Hh, gy, g.H, g);
      if (o.data.attached) return;
      const fly = o.data.flyAway || 0, hx = x + Hh * 0.35 + fly * Hh * 3, hy = gy - Hh * 1.42 - fly * Hh * 2.5 + Math.sin(g.t * 2) * 4;
      this.drawKite(ctx, hx, hy, Hh, g, fly > 0);
    },
    /** Kite with its handle bar at (hx, hy). */
    drawKite(ctx, hx, hy, Hh, g, loose) {
      const c = g.theme.obstacle, t = g.t, kx = hx + Hh * 0.15 + Math.sin(t * 1.7) * 5, ky = hy - Hh * 0.95, s = Hh * 0.32;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + Hh * 0.2, hy - Hh * 0.4, kx, ky + s); ctx.stroke();
      if (!loose) { ctx.fillStyle = c.wood; ctx.fillRect(hx - Hh * 0.12, hy - 3, Hh * 0.24, 6); }
      ctx.save(); ctx.translate(kx, ky); ctx.rotate(Math.sin(t * 2.3) * 0.12);
      ctx.fillStyle = c.cloth; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(-s * 0.7, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(c.wood, -0.2); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(s * 0.7, 0); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, s);
      for (let i = 1; i <= 6; i++) ctx.lineTo(Math.sin(t * 5 + i) * 6 - i * 3, s + i * s * 0.25); ctx.stroke();
      for (let i = 2; i <= 6; i += 2) { ctx.fillStyle = i % 4 ? c.accent : '#ffd166'; ctx.beginPath(); ctx.ellipse(Math.sin(t * 5 + i) * 6 - i * 3, s + i * s * 0.25, 4, 2, 0.5, 0, TAU); ctx.fill(); }
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.14) { const f = k / 0.14; p.y = Ease.arc(f) * 25; P.air(p, f); p.armL = 2.8; p.armR = 3.2; return; }
      if (k < 0.84) {
        once(o, 'on', () => { o.data.attached = true; g.snd.whoosh(0.9); g.snd.sparkle(); g.zoom(1.05, 1.6); });
        const f = seg(k, 0.14, 0.84);
        p.y = Ease.arc(f) * 110 + Math.sin(g.t * 3) * 6; o.data.heroY = p.y;
        p.armL = Math.PI - 0.1; p.armR = Math.PI + 0.1; p.elbowL = 0; p.elbowR = 0;
        p.legL = 0.4 + Math.sin(g.t * 4) * 0.4; p.legR = -0.2 + Math.sin(g.t * 4 + 1) * 0.4; p.kneeL = 0.5; p.kneeR = 0.4; p.rot = Math.sin(g.t * 3) * 0.08; p.eyes = 'happy'; p.mouth = 'open';
        if (Math.random() < 0.3) g.fx.burst(g.hx - 0.2 * g.Hh, g.gy - (p.y / 100 + 2) * g.Hh, 1, { color: ['#ffffff'], type: 'smoke', speed: [20, 50], angle: Math.PI, spread: 0.4, gravity: 0, size: [3, 6], life: [0.5, 0.9] });
        return;
      }
      once(o, 'off', () => { o.data.attached = false; o.data.flyAway = 0.001; g.fx.text(g.hx, g.gy - 1.8 * g.Hh, 'Wheee!', { color: '#fff', size: 22 }); });
      o.data.flyAway = Ease.in(seg(k, 0.84, 1)) + 0.001;
      if (k < 0.95) { p.y = jumpY(k, 0.82, 0.96, 25); P.air(p, k); } else finish(p, k, 0.95, o, g, 0.6);
    },
    drawAttached(ctx, g, Hh) { this.drawKite(ctx, g.hx, g.gy - ((g.obs.data.heroY || 0) / 100 + 1.42) * Hh, Hh, g, false); },
  },
  // ──────────────────────────────────────────── Giant Bubble → float & pop
  {
    key: 'bubble', name: 'Giant Bubble', gap: 0.4, width: 0.7, dist: 2.8, dur: 2.1, retry: 'bump',
    drawBubble(ctx, cx, cy, r, t) {
      ctx.save();
      const gr = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.8, 'rgba(180,230,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0.45)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, r * (1 + Math.sin(t * 5) * 0.03), r * (1 - Math.sin(t * 5) * 0.03), 0, 0, TAU); ctx.fill();
      ['rgba(255,140,200,0.5)', 'rgba(140,220,255,0.55)', 'rgba(255,230,120,0.45)'].forEach((col, i) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - i * 1.5, t + i * 2, t + i * 2 + 2.2); ctx.stroke(); });
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.4, cy - r * 0.45, r * 0.16, r * 0.08, -0.7, 0, TAU); ctx.fill();
      ctx.restore();
    },
    draw(ctx, o, x, gy, Hh, g) {
      if (o.data.attached || o.data.popped) return;
      const r = Hh * 0.36; this.drawBubble(ctx, x + this.width * Hh / 2, gy - r + Math.sin(g.t * 3) * 2, r, g.t);
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.18) { const f = k / 0.18; p.y = Ease.arc(f) * 30; P.air(p, f); return; }
      if (k < 0.66) {
        once(o, 'in', () => { o.data.attached = true; g.snd.pop(); g.zoom(1.06, 1.8); });
        const f = seg(k, 0.18, 0.66); p.y = Ease.inOut(f) * 150 + Math.sin(g.t * 4) * 5; o.data.heroY = p.y;
        p.legL = 1.5; p.legR = 1.3; p.kneeL = 2.0; p.kneeR = 1.9; p.armL = 1.9 + Math.sin(g.t * 6) * 0.3; p.armR = -1.6; p.rot = Math.sin(g.t * 2) * 0.15; p.eyes = 'happy'; p.mouth = 'open';
        return;
      }
      once(o, 'pop', () => {
        o.data.attached = false; o.data.popped = true; const by = g.gy - (o.data.heroY / 100 + 0.55) * g.Hh;
        g.snd.pop(); g.snd.splash(); g.fx.ring(g.hx, by, '#bfefff', g.Hh * 1.1, 4, 0.4);
        g.fx.burst(g.hx, by, 30, { color: ['#ffffff', '#bfefff', '#ffc0e0'], type: 'drop', speed: [150, 360], spread: 3.2, gravity: 500, size: [2, 4], life: [0.4, 0.8] });
        g.fx.text(g.hx, by - g.Hh, 'Pop!', { color: '#fff', size: 26 });
      });
      if (k < 0.93) { const f = seg(k, 0.66, 0.93); p.y = 150 * (1 - Ease.in(f)) + Ease.arc(f) * 20; P.air(p, f); p.eyes = 'wide'; p.mouth = 'o'; return; }
      finish(p, k, 0.93, o, g);
    },
    drawAttached(ctx, g, Hh) { this.drawBubble(ctx, g.hx, g.gy - ((g.obs.data.heroY || 0) / 100 + 0.55) * Hh, Hh * 0.72, g.t); },
  },
  // ──────────────────────────────────────────── geysers
  geyser('spout', 'Water Spout', ['#3ab0e0', '#e8fbff'], '#6a7a8a'),
  geyser('updraft', 'Phoenix Updraft', ['#ff8a2a', '#fff0a0']),
  // ──────────────────────────────────────────── Barrel Cannon → launched
  {
    key: 'cannon', name: 'Barrel Cannon', gap: 0.3, width: 0.7, dist: 3.8, dur: 1.9, retry: 'bump',
    ease: (k) => (k < 0.22 ? (k / 0.22) * 0.2 : k < 0.4 ? 0.2 : 0.2 + Ease.inOut((k - 0.4) / 0.6) * 0.8),
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, cx = x + Hh * 0.3, cy = gy - Hh * 0.2, sh = (o.data.shake || 0) * Math.sin(g.t * 60) * 2, rec = o.data.recoil || 0;
      ctx.save(); ctx.translate(cx + sh - rec * 8, cy); ctx.rotate(-0.65);
      const L = Hh * 0.62, R = Hh * 0.16;
      const gr = ctx.createLinearGradient(0, -R, 0, R); gr.addColorStop(0, shade(c.wood, 0.25)); gr.addColorStop(1, shade(c.wood, -0.35));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-L * 0.25, -R * 0.85); ctx.lineTo(L * 0.75, -R); ctx.lineTo(L * 0.75, R); ctx.lineTo(-L * 0.25, R * 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0b040'; [-0.15, 0.3, 0.68].forEach((f) => ctx.fillRect(L * f, -R * 1.02, L * 0.06, R * 2.04));
      ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.ellipse(L * 0.75, 0, R * 0.25, R * 0.95, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = shade(c.wood, -0.4); ctx.beginPath(); ctx.arc(cx - Hh * 0.05, gy - Hh * 0.1, Hh * 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e0b040'; ctx.beginPath(); ctx.arc(cx - Hh * 0.05, gy - Hh * 0.1, Hh * 0.03, 0, TAU); ctx.fill();
      ctx.fillStyle = c.cloth; ctx.beginPath(); ctx.moveTo(cx - Hh * 0.2, gy - Hh * 0.38); ctx.lineTo(cx - Hh * 0.2, gy - Hh * 0.62); ctx.lineTo(cx - Hh * 0.02, gy - Hh * 0.55 + Math.sin(g.t * 6) * 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(c.wood, -0.3); ctx.fillRect(cx - Hh * 0.21, gy - Hh * 0.62, 2, Hh * 0.45);
      if (rec) o.data.recoil = Math.max(0, rec - 0.05);
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.22) { const f = k / 0.22; p.y = f * 40 + Ease.arc(f) * 40; P.tuck(p); p.scale = f > 0.75 ? 1 - Ease.in(seg(f, 0.75, 1)) * 0.999 : 1; return; }
      if (k < 0.4) { p.scale = 0.001; o.data.shake = 1; once(o, 'in', () => { g.snd.pop(); g.zoom(1.06, 0.8); }); return; }
      once(o, 'boom', () => {
        o.data.shake = 0; o.data.recoil = 1; const mx = g.hx, my = g.gy - 0.55 * g.Hh;
        g.snd.whoosh(0.9); g.snd.land(); g.shake(9); g.hitstop(70); g.fx.flare(mx, my, '#fff0c0', g.Hh * 1.6, 0.4);
        g.fx.burst(mx, my, 18, { color: ['#ffffff', '#e8e0d0'], type: 'smoke', speed: [60, 220], angle: -0.65, spread: 0.9, gravity: -30, size: [6, 12], life: [0.6, 1.1], drag: 0.9 });
        g.fx.burst(mx, my, 30, { color: ['#ff5a8a', '#5affc0', '#6c8cff', '#ffd34a'], type: 'confetti', speed: [200, 480], angle: -0.9, spread: 1, gravity: 400, size: [3, 6], life: [0.9, 1.6] });
        g.fx.text(mx, my - g.Hh * 1.2, 'Whoosh!', { color: '#fff', size: 26 });
      });
      if (k < 0.9) {
        const f = seg(k, 0.4, 0.9); p.scale = 1; p.y = 45 * (1 - f) + Ease.arc(f) * 175;
        p.rot = 1.3 + Ease.in(seg(f, 0.6, 1)) * (TAU - 1.3);
        p.armL = Math.PI - 0.1; p.armR = Math.PI + 0.15; p.elbowL = 0; p.elbowR = 0; p.legL = 0; p.legR = 0.15; p.kneeL = 0.1; p.kneeR = 0.2; p.eyes = 'happy'; p.mouth = 'open';
        if (f > 0.6) P.tuck(p);
        if (Math.random() < 0.5) g.fx.burst(g.hx - 0.2 * g.Hh, g.gy - (p.y / 100 + 0.5) * g.Hh, 1, { color: ['#ffd34a', '#ffffff'], type: 'star', speed: [20, 60], gravity: 40, size: [2, 4], life: [0.4, 0.8], additive: true });
        return;
      }
      p.rot = 0; finish(p, k, 0.9, o, g);
    },
  },
  // ──────────────────────────────────────────── Book Staircase → climb & leap
  {
    key: 'books', name: 'Book Staircase', gap: 0.3, width: 1.2, dist: 2.9, dur: 1.8, retry: 'bump',
    STACKS: [[0.2, 2], [0.6, 4], [1.0, 6]],
    COLS: ['#d6336c', '#2a7de1', '#2fb5a8', '#ffb347', '#7b6cff', '#e94f37'],
    draw(ctx, o, x, gy, Hh, g) {
      const bh = Hh * 0.11;
      this.STACKS.forEach(([cx, n], si) => {
        const bump = (o.data['b' + si] || 0);
        for (let i = 0; i < n; i++) {
          const w = Hh * (0.34 - ((i * 7 + si * 3) % 4) * 0.02), off = Math.sin(i * 2.1 + si) * Hh * 0.025, yy = gy - (i + 1) * bh - (i === n - 1 ? bump * 4 : 0);
          const col = this.COLS[(i + si * 2) % 6];
          ctx.fillStyle = col; ctx.fillRect(x + cx * Hh - w / 2 + off, yy, w, bh - 1);
          ctx.fillStyle = '#fff8e6'; ctx.fillRect(x + cx * Hh + w / 2 + off - 4, yy + 2, 3, bh - 5);
          ctx.fillStyle = shade(col, 0.35); ctx.fillRect(x + cx * Hh - w / 2 + off + 5, yy + bh * 0.3, w * 0.35, 2);
        }
        if (bump) o.data['b' + si] = Math.max(0, bump - 0.06);
      });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, S = this.STACKS, ht = (i) => S[i][1] * 11;
      const r = stepPath(p, u, [-this.gap, S[0][0], S[1][0], S[2][0], this.width + 1.0], [0, ht(0), ht(1), ht(2), 0], [28, 28, 28, 60]);
      if (r.i === 3 && r.f > 0.1 && r.f < 0.85) { p.rot = flip(r.f, 0.1, 0.85); P.tuck(p); }
      for (let j = 0; j < 3; j++) if (u > S[j][0] - 0.02) once(o, 'st' + j, () => {
        o.data['b' + j] = 1; chime(g, 3 + j * 2); g.snd.land();
        g.fx.burst(g.hx, g.gy - (ht(j) / 100) * g.Hh, 6, { color: ['#ffffff', '#fff3c4'], type: 'confetti', speed: [60, 160], angle: -Math.PI / 2, spread: 1.2, gravity: 120, size: [3, 5], life: [0.6, 1.1] });
      });
      if (u > this.width + 0.95) once(o, 'land', () => { landFX(g, 0.6); sparkleBurst(g, g.hx, g.gy - g.Hh * 0.8, g.theme.obstacle.glow, 14); });
    },
  },
  // ──────────────────────────────────────────── Moon Rocks → low-gravity hops
  {
    key: 'asteroids', name: 'Moon Rocks', gap: 0.3, width: 2.7, dist: 3.9, dur: 2.3, retry: 'teeter',
    ROCKS: [[0.45, 35], [1.35, 70], [2.25, 35]],
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle; drawPit(ctx, x, this.width * Hh, gy, g.H, g, { glow: c.glow });
      this.ROCKS.forEach(([cx, h], i) => {
        const dip = o.data['d' + i] || 0, rx = x + cx * Hh, ry = gy - (h / 100) * Hh + dip * 5, rw = Hh * 0.27;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(rx, ry + Hh * 0.08, 0, rx, ry + Hh * 0.08, rw * 1.4); gl.addColorStop(0, rgba(c.glow, 0.25)); gl.addColorStop(1, rgba(c.glow, 0)); ctx.fillStyle = gl; ctx.fillRect(rx - rw * 1.4, ry - rw, rw * 2.8, rw * 2.6); ctx.restore();
        ctx.fillStyle = mixHex(c.stone, '#ffffff', 0.1); ctx.beginPath(); ctx.moveTo(rx - rw, ry);
        for (let j = 0; j <= 8; j++) { const a = (j / 8) * Math.PI; ctx.lineTo(rx - Math.cos(a) * rw * (0.9 + Math.sin(j * 2.3 + i) * 0.1), ry + Math.sin(a) * Hh * (0.16 + (j % 2) * 0.03)); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(c.glow, 0.7); ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = mixHex(c.stone, '#ffffff', 0.35); ctx.beginPath(); ctx.ellipse(rx, ry, rw, Hh * 0.05, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(c.stone, -0.15); [[-0.4, 0.3], [0.35, 0.2]].forEach(([dx, s]) => { ctx.beginPath(); ctx.ellipse(rx + dx * rw, ry, rw * s * 0.4, Hh * 0.015, 0, 0, TAU); ctx.fill(); });
        if (dip) o.data['d' + i] = Math.max(0, dip - 0.03);
      });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, R = this.ROCKS;
      const r = stepPath(p, u, [-this.gap, R[0][0], R[1][0], R[2][0], this.width + 0.6], [0, R[0][1], R[1][1], R[2][1], 0], [45, 40, 40, 50]);
      if (r.f > 0.1 && r.f < 0.9) { p.rot = Math.sin(r.f * Math.PI) * 0.35 * (r.i % 2 ? -1 : 1); p.eyes = 'happy'; p.mouth = 'open'; p.legL = 0.5; p.legR = -0.5; }
      if (r.i === 3 && r.f > 0.1 && r.f < 0.85) { p.rot = flip(r.f, 0.1, 0.85); P.tuck(p); }
      once(o, 'go', () => { g.zoom(1.05, 2); g.snd.whoosh(0.8); });
      for (let j = 0; j < 3; j++) if (u > R[j][0] - 0.02) once(o, 'r' + j, () => { o.data['d' + j] = 1; chime(g, 4 + j * 2, 0.35); twinkle(g, g.hx, g.gy - (R[j][1] / 100) * g.Hh, g.theme.obstacle.glow, 10); });
      if (u > this.width + 0.55) once(o, 'land', () => landFX(g, 0.5));
    },
  },
  // ──────────────────────────────────────────── Frozen Pond → belly slide
  {
    key: 'ice', name: 'Frozen Pond', gap: 0.3, width: 2.3, dist: 3.5, dur: 1.7, retry: 'teeter',
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, t = g.t;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 3, w / 2 + 10, Hh * 0.1, 0, 0, TAU); ctx.fill();
      const gr = ctx.createLinearGradient(x, gy, x + w, gy); gr.addColorStop(0, '#bfe8ff'); gr.addColorStop(0.5, '#e6f8ff'); gr.addColorStop(1, '#a8dcf8');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 3, w / 2, Hh * 0.07, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { const sx = x + w * (0.15 + i * 0.2) + ((t * 30) % 20); ctx.beginPath(); ctx.moveTo(sx, gy + 1 + (i % 2) * 4); ctx.lineTo(sx + Hh * 0.18, gy + 1 + (i % 2) * 4); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(120,170,210,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + w * 0.6, gy + 2); ctx.lineTo(x + w * 0.66, gy + 6); ctx.lineTo(x + w * 0.72, gy + 3); ctx.stroke();
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, w = this.width;
      if (u < 0.1) { const s = Math.sin(g.t * 16); p.legL = s * 0.8; p.legR = -s * 0.8; p.kneeL = 0.4; p.kneeR = 0.4; p.armL = -s * 0.8; p.armR = s * 0.8; p.lean = 0.15; return; }
      if (u < 0.45) {
        const f = seg(u, 0.1, 0.45); p.rot = Ease.inOut(f) * 1.42; p.y = -33 * Ease.in(f) + Ease.arc(f) * 18;
        p.armL = Math.PI * Ease.out(f); p.armR = (Math.PI - 0.2) * Ease.out(f); p.elbowL = 0; p.elbowR = 0; p.legL = 0; p.legR = 0.1; p.eyes = 'happy'; p.mouth = 'open';
        once(o, 'dive', () => { g.snd.whoosh(1.2, false); g.zoom(1.06, 1.4); });
        return;
      }
      if (u < w - 0.15) {
        p.rot = 1.42; p.y = -33; p.armL = Math.PI; p.armR = Math.PI - 0.2; p.elbowL = 0; p.elbowR = 0; p.legL = 0.05; p.legR = 0.15; p.kneeL = 0.1; p.kneeR = 0.3 + Math.sin(g.t * 10) * 0.15; p.eyes = 'happy'; p.mouth = 'open';
        if (Math.random() < 0.8) g.fx.burst(g.hx - 0.6 * g.Hh, g.gy, 1, { color: ['#ffffff', '#cfefff'], type: 'spark', speed: [40, 120], angle: -2.6, spread: 0.6, gravity: 100, size: [2, 3], life: [0.3, 0.6], additive: true });
        if (u > w / 2) once(o, 'mid', () => { g.fx.text(g.hx, g.gy - 1.2 * g.Hh, 'Slide!', { color: '#fff', size: 24 }); twinkle(g, g.hx, g.gy - 0.3 * g.Hh, '#cfefff', 14); });
        return;
      }
      if (u < w + 0.5) { const f = seg(u, w - 0.15, w + 0.5); p.rot = 1.42 * (1 - Ease.inOut(f)); p.y = -33 * (1 - f) + Ease.arc(f) * 45; P.air(p, f); return; }
      finish(p, k, 0.9, o, g, 0.5);
    },
  },
  // ──────────────────────────────────────────── Friendly Snowman → leapfrog
  {
    key: 'snowman', name: 'Friendly Snowman', gap: 0.55, width: 0.5, dist: 1.7, dur: 1.15, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, cx = x + this.width * Hh / 2, wob = Math.sin(g.t * 28) * (o.data.wobble || 0) * 0.06;
      ctx.save(); ctx.translate(cx, gy); ctx.rotate(wob);
      const ball = (y, r) => { const gr = ctx.createRadialGradient(-r * 0.3, y - r * 0.3, 1, 0, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfe2f2'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, y, r, 0, TAU); ctx.fill(); };
      const r1 = Hh * 0.2, r2 = Hh * 0.15, r3 = Hh * 0.11, y1 = -r1, y2 = -2 * r1 - r2 * 0.8, y3 = y2 - r2 - r3 * 0.8;
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r2 * 0.8, y2); ctx.lineTo(-r2 * 1.9, y2 - r2 * 0.7); ctx.moveTo(r2 * 0.8, y2); ctx.lineTo(r2 * 1.9, y2 - r2 * 0.9); ctx.stroke();
      ball(y1, r1); ball(y2, r2); ball(y3, r3);
      ctx.fillStyle = '#2a2a3a'; [y2 - r2 * 0.3, y2 + r2 * 0.25, y1 - r1 * 0.3].forEach((yy) => { ctx.beginPath(); ctx.arc(-r2 * 0.2, yy, 2.4, 0, TAU); ctx.fill(); });
      ctx.beginPath(); ctx.arc(-r3 * 0.5, y3 - r3 * 0.2, 2.2, 0, TAU); ctx.arc(r3 * 0.05, y3 - r3 * 0.25, 2.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-r3 * 0.25, y3 + r3 * 0.05, r3 * 0.4, 0.4, 2.4); ctx.stroke();
      ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(-r3 * 0.6, y3); ctx.lineTo(-r3 * 1.5, y3 + 2); ctx.lineTo(-r3 * 0.6, y3 + 4); ctx.fill();
      ctx.fillStyle = c.cloth; ctx.fillRect(-r2 * 0.9, y2 - r2 * 0.95, r2 * 1.8, r2 * 0.3); ctx.fillRect(r2 * 0.3, y2 - r2 * 0.8, r2 * 0.3, r2 * 0.9);
      const hat = o.data.hatY || 0;
      ctx.save(); ctx.translate(0, y3 - r3 * 0.8 - hat * Hh); ctx.rotate(hat * 2.5);
      ctx.fillStyle = '#2a2a3a'; ctx.fillRect(-r3 * 0.9, -2, r3 * 1.8, 4); ctx.fillRect(-r3 * 0.6, -r3 * 1.1, r3 * 1.2, r3 * 1.1); ctx.fillStyle = c.accent; ctx.fillRect(-r3 * 0.6, -r3 * 0.35, r3 * 1.2, r3 * 0.22);
      ctx.restore(); ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.12) { P.crouch(p, k / 0.12); return; }
      if (k < 0.85) {
        const f = seg(k, 0.12, 0.85); p.y = Ease.arc(f) * 150; p.rot = Math.sin(f * Math.PI) * 0.5;
        p.legL = 1.4 + Math.sin(f * Math.PI) * 0.4; p.legR = 1.2 + Math.sin(f * Math.PI) * 0.4; p.kneeL = 0.2; p.kneeR = 0.2;
        p.armL = f > 0.35 && f < 0.6 ? 0.1 : 2.5; p.armR = f > 0.35 && f < 0.6 ? 0 : -2.3; p.eyes = 'happy'; p.mouth = 'open';
        o.data.hatY = Math.max(0, Ease.arc(seg(f, 0.4, 0.95)) * 0.9);
        once(o, 'go', () => { g.snd.whoosh(0.45); g.zoom(1.07, 0.9); });
        if (f > 0.45) once(o, 'hat', () => { g.snd.pop(); g.fx.text(g.hx, g.gy - 2.2 * g.Hh, 'Leapfrog!', { color: '#fff', size: 24 }); g.fx.burst(g.hx, g.gy - 1 * g.Hh, 14, { color: ['#ffffff', '#e6f4ff'], type: 'circle', speed: [60, 200], spread: 3.2, gravity: 150, size: [2, 4], life: [0.5, 1] }); });
        return;
      }
      o.data.hatY = 0; finish(p, k, 0.85, o, g);
    },
  },
  // ──────────────────────────────────────────── Zipline → slide down a cable
  {
    key: 'zipline', name: 'Zipline', gap: 0.3, width: 2.6, dist: 4.0, dur: 2.0, retry: 'teeter',
    H1: 1.95, H2: 1.62, Q0: 0.08,
    cable(q) { return this.H1 + (this.H2 - this.H1) * q - Math.sin(q * Math.PI) * 0.12; },
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, c = g.theme.obstacle; drawPit(ctx, x, w, gy, g.H, g);
      const x0 = x - Hh * 0.1, x1 = x + w + Hh * 0.3;
      [[x0, this.H1], [x1, this.H2]].forEach(([px, h]) => { ctx.fillStyle = c.wood; ctx.fillRect(px - 4, gy - h * Hh - 6, 8, h * Hh + 6); ctx.fillStyle = c.accent; ctx.fillRect(px - 9, gy - h * Hh - 8, 18, 6); });
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const q = i / 20; ctx[i ? 'lineTo' : 'moveTo'](x0 + q * (x1 - x0), gy - this.cable(q) * Hh); } ctx.stroke();
      const q = o.data.zq != null ? o.data.zq : this.Q0, hx = x0 + q * (x1 - x0), hy = gy - this.cable(q) * Hh;
      ctx.fillStyle = '#c8963e'; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + Hh * 0.12); ctx.stroke();
      ctx.fillStyle = c.cloth; ctx.fillRect(hx - Hh * 0.12, hy + Hh * 0.12, Hh * 0.24, 5);
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, u0 = -0.1, u1 = this.width + 0.3, uq = (q) => u0 + q * (u1 - u0), qOf = (uu) => clamp((uu - u0) / (u1 - u0), 0, 1);
      const reach = 1.47, hang = (q) => (this.cable(q) - 0.12 - reach) * 100;
      const ug = uq(this.Q0);
      if (u < ug) { const f = clamp((u + this.gap) / (ug + this.gap), 0, 1); p.y = Ease.out(f) * hang(this.Q0) + Ease.arc(f) * 15; P.air(p, f); p.armL = Math.PI - 0.1; p.armR = Math.PI + 0.1; return; }
      const q = qOf(u);
      if (q < 0.9) {
        once(o, 'grab', () => { g.snd.pop(); g.snd.whoosh(1.4, false); g.zoom(1.06, 1.6); });
        o.data.zq = q; p.y = hang(q); p.rot = -0.12 + Math.sin(g.t * 5) * 0.05;
        p.armL = Math.PI - 0.1; p.armR = Math.PI + 0.1; p.elbowL = 0; p.elbowR = 0; p.legL = 0.6; p.legR = 0.4; p.kneeL = 0.5; p.kneeR = 0.4; p.eyes = 'happy'; p.mouth = 'open';
        if (Math.random() < 0.4) g.fx.burst(g.hx, g.gy - (p.y / 100 + reach + 0.12) * g.Hh, 1, { color: ['#ffd34a', '#ffffff'], type: 'spark', speed: [40, 120], angle: Math.PI - 0.3, spread: 0.4, gravity: 300, size: [2, 3], life: [0.2, 0.4], additive: true });
        if (q > 0.5) once(o, 'mid', () => g.fx.text(g.hx, g.gy - 2.4 * g.Hh, 'Zoom!', { color: '#fff', size: 24 }));
        return;
      }
      once(o, 'let', () => { o.data.relY = p.y; g.snd.whoosh(0.4); });
      if (u < u1 + 0.6) { const f = seg(u, uq(0.9), u1 + 0.6); p.y = (o.data.relY || 0) * (1 - Ease.in(f)) + Ease.arc(f) * 30; p.rot = flip(f, 0.05, 0.85); P.tuck(p); return; }
      p.rot = 0; finish(p, k, 0.94, o, g, 0.6);
    },
  },
  // ──────────────────────────────────────────── Courtyard Fountain → splashy hops
  {
    key: 'fountain', name: 'Courtyard Fountain', gap: 0.3, width: 2.2, dist: 3.2, dur: 1.9, retry: 'teeter',
    PADS: [0.4, 1.1, 1.8],
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, c = g.theme.obstacle, wc = c.water || '#3ab0e0', t = g.t;
      ctx.fillStyle = shade(c.stone, -0.2); ctx.fillRect(x - 6, gy - Hh * 0.06, w + 12, Hh * 0.1);
      const gr = ctx.createLinearGradient(0, gy - Hh * 0.05, 0, gy + Hh * 0.06); gr.addColorStop(0, shade(wc, 0.35)); gr.addColorStop(1, shade(wc, -0.1));
      ctx.fillStyle = gr; ctx.fillRect(x, gy - Hh * 0.04, w, Hh * 0.08);
      ctx.fillStyle = c.stone; ctx.fillRect(x - 8, gy - Hh * 0.08, 10, Hh * 0.12); ctx.fillRect(x + w - 2, gy - Hh * 0.08, 10, Hh * 0.12);
      this.PADS.forEach((px, i) => {
        const cx = x + px * Hh, sp = o.data['s' + i] || 0;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#e8fbff', 0.7); ctx.lineWidth = 2.5;
        for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx, gy - Hh * 0.2); ctx.quadraticCurveTo(cx + dir * Hh * 0.15, gy - Hh * (0.5 + sp * 0.4 + Math.sin(t * 6 + i) * 0.03), cx + dir * Hh * 0.3, gy - Hh * 0.04); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = c.stone; ctx.fillRect(cx - Hh * 0.13, gy - Hh * 0.13, Hh * 0.26, Hh * 0.13);
        ctx.fillStyle = shade(c.stone, 0.15); ctx.fillRect(cx - Hh * 0.15, gy - Hh * 0.15, Hh * 0.3, Hh * 0.035);
        ctx.fillStyle = c.accent; ctx.fillRect(cx - Hh * 0.04, gy - Hh * 0.1, Hh * 0.08, Hh * 0.04);
        if (sp) o.data['s' + i] = Math.max(0, sp - 0.03);
      });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, S = this.PADS, h = 15;
      const r = stepPath(p, u, [-this.gap, S[0], S[1], S[2], this.width + 0.5], [0, h, h, h, 0], [48, 55, 55, 50]);
      if (r.i === 1 && r.f > 0.1 && r.f < 0.9) { p.sx = Math.cos(r.f * TAU); if (Math.abs(p.sx) < 0.15) p.sx = 0.15 * Math.sign(p.sx || 1); p.armL = 1.8; p.armR = -1.8; }
      if (r.i === 2 && r.f > 0.1 && r.f < 0.88) { p.rot = flip(r.f, 0.12, 0.88); P.tuck(p); }
      for (let j = 0; j < 3; j++) if (u > S[j] - 0.02) once(o, 'p' + j, () => { o.data['s' + j] = 1; chime(g, 2 + j * 3); splashFX(g, g.hx, g.gy - 0.15 * g.Hh, 14); g.snd.splash(); });
      if (u > this.width + 0.45) once(o, 'land', () => landFX(g, 0.5));
    },
  },
  // ──────────────────────────────────────────── Bell Arch → leap & ring
  {
    key: 'bell', name: 'Bell Arch', gap: 0.5, width: 0.9, dist: 2.2, dur: 1.35, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, w = this.width * Hh, cw = Hh * 0.13, top = gy - Hh * 1.75, cx = x + w / 2;
      ctx.fillStyle = c.stone; ctx.fillRect(x, top, cw, gy - top); ctx.fillRect(x + w - cw, top, cw, gy - top);
      ctx.fillStyle = shade(c.stone, 0.12); ctx.fillRect(x - 4, gy - Hh * 0.08, cw + 8, Hh * 0.08); ctx.fillRect(x + w - cw - 4, gy - Hh * 0.08, cw + 8, Hh * 0.08);
      ctx.strokeStyle = c.stone; ctx.lineWidth = cw; ctx.beginPath(); ctx.moveTo(x + cw / 2, top);
      ctx.quadraticCurveTo(x + cw / 2, top - Hh * 0.45, cx, top - Hh * 0.55); ctx.quadraticCurveTo(x + w - cw / 2, top - Hh * 0.45, x + w - cw / 2, top); ctx.stroke();
      ctx.strokeStyle = c.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cw / 2, top + 6); ctx.quadraticCurveTo(x + cw / 2, top - Hh * 0.38, cx, top - Hh * 0.47); ctx.quadraticCurveTo(x + w - cw / 2, top - Hh * 0.38, x + w - cw / 2, top + 6); ctx.stroke();
      const ang = o.data.ang || 0, ringA = o.data.ring || 0;
      ctx.save(); ctx.translate(cx, top - Hh * 0.47); ctx.rotate(ang);
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, Hh * 0.15); ctx.stroke();
      const bw = Hh * 0.14, by = Hh * 0.15;
      ctx.fillStyle = '#e0b040'; ctx.beginPath(); ctx.moveTo(-bw * 0.45, by); ctx.quadraticCurveTo(-bw * 0.55, by + bw * 0.9, -bw, by + bw * 1.15); ctx.lineTo(bw, by + bw * 1.15); ctx.quadraticCurveTo(bw * 0.55, by + bw * 0.9, bw * 0.45, by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe680'; ctx.fillRect(-bw * 0.3, by + bw * 0.2, bw * 0.15, bw * 0.6);
      ctx.fillStyle = '#8a6020'; ctx.beginPath(); ctx.arc(0, by + bw * 1.25, 3, 0, TAU); ctx.fill();
      ctx.restore();
      if (ringA) { ctx.strokeStyle = rgba('#ffe680', ringA); ctx.lineWidth = 2; [1, 1.6].forEach((m) => { ctx.beginPath(); ctx.arc(cx, top - Hh * 0.2, Hh * 0.2 * m * (2 - ringA), 0, TAU); ctx.stroke(); }); o.data.ring = Math.max(0, ringA - 0.02); }
      o.data.angV = ((o.data.angV || 0) - ang * 0.08) * 0.97; o.data.ang = ang + o.data.angV;
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.1) { P.crouch(p, k / 0.1); return; }
      if (k < 0.85) {
        const f = seg(k, 0.1, 0.85); p.y = Ease.arc(f) * 95;
        P.air(p, f); p.armL = Math.PI - 0.25; p.elbowL = 0; p.armR = -1.2; p.legL = 0.9; p.legR = -0.5; p.kneeL = 0.5; p.eyes = 'happy'; p.mouth = 'open';
        once(o, 'go', () => { g.snd.whoosh(0.4); g.zoom(1.07, 1); });
        if (rel + this.width / 2 < 0.05) once(o, 'ding', () => {
          o.data.angV = 0.12; o.data.ring = 1; g.hitstop(50);
          if (g.snd.ctx && !g.snd.muted) { const t0 = g.snd.ctx.currentTime; [0, 4, 7].forEach((n, i) => g.snd.harp(g.snd.note(n + 12), t0 + i * 0.05, 0.25, 1.6)); }
          g.fx.text(g.hx, g.gy - 2.6 * g.Hh, 'Ding!', { color: '#ffe680', size: 26 }); sparkleBurst(g, g.hx, g.gy - 2 * g.Hh, '#ffe680', 16);
        });
        return;
      }
      finish(p, k, 0.85, o, g);
    },
  },
  // ──────────────────────────────────────────── Tightrope → balance walk
  {
    key: 'tightrope', name: 'Tightrope', gap: 0.25, width: 2.4, dist: 3.6, dur: 2.2, retry: 'teeter',
    RH: 42,
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, c = g.theme.obstacle, ry = gy - (this.RH / 100) * Hh; drawPit(ctx, x, w, gy, g.H, g);
      [x - 3, x + w + 3].forEach((px) => { ctx.fillStyle = c.wood; ctx.fillRect(px - 4, ry - 6, 8, gy - ry + 6); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(px, ry - 8, 6, 0, TAU); ctx.fill(); });
      const on = o.data.ru, dip = on != null ? 7 : 0, hx = x + (on || 0) * Hh;
      ctx.strokeStyle = '#f4e6c8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 3, ry);
      if (on != null && on > 0 && on < this.width) ctx.lineTo(hx, ry + dip);
      ctx.lineTo(x + w + 3, ry); ctx.stroke();
      ctx.fillStyle = c.cloth; for (let i = 1; i < 6; i++) { const fx = x + (i / 6) * w; ctx.beginPath(); ctx.moveTo(fx - 5, ry - Hh * 0.6); ctx.lineTo(fx + 5, ry - Hh * 0.6); ctx.lineTo(fx, ry - Hh * 0.5); ctx.fill(); }
      ctx.strokeStyle = rgba(c.cloth, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 3, ry - Hh * 0.6); ctx.lineTo(x + w + 3, ry - Hh * 0.6); ctx.stroke();
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, w = this.width, h = this.RH;
      if (u < 0.15) { const f = clamp((u + this.gap) / (0.15 + this.gap), 0, 1); p.y = f * h + Ease.arc(f) * 25; P.air(p, f); return; }
      if (u < w - 0.15) {
        o.data.ru = u; const s = Math.sin(g.t * 9);
        p.y = h - 7; p.legL = s * 0.35; p.legR = -s * 0.35; p.kneeL = 0.2; p.kneeR = 0.2; p.rot = Math.sin(g.t * 4.5) * 0.09;
        p.armL = Math.PI / 2 + 0.2 + Math.sin(g.t * 4.5) * 0.3; p.armR = -Math.PI / 2 - 0.2 + Math.sin(g.t * 4.5) * 0.3; p.elbowL = 0.1; p.elbowR = 0.1; p.eyes = 'happy';
        if (u > w / 2) once(o, 'mid', () => { g.fx.text(g.hx, g.gy - 1.9 * g.Hh, 'Steady!', { color: '#fff', size: 22 }); sparkleBurst(g, g.hx, g.gy - 1.3 * g.Hh, g.theme.obstacle.glow, 10); g.snd.sparkle(); });
        once(o, 'on', () => { g.snd.boing(); g.zoom(1.05, 1.8); });
        return;
      }
      o.data.ru = null;
      if (u < w + 0.65) { const f = seg(u, w - 0.15, w + 0.65); p.y = h * (1 - f) + Ease.arc(f) * 45; p.rot = flip(f, 0.1, 0.85); P.tuck(p); return; }
      p.rot = 0; finish(p, k, 0.9, o, g, 0.6);
    },
  },
  // ──────────────────────────────────────────── Market Awnings → bounce across
  {
    key: 'awning', name: 'Market Awnings', gap: 0.3, width: 2.6, dist: 4.0, dur: 2.1, retry: 'bump',
    TOPS: [[0.7, 75], [1.9, 100]],
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle;
      this.TOPS.forEach(([cx, h], i) => {
        const dip = o.data['a' + i] || 0, ax = x + cx * Hh, ay = gy - (h / 100) * Hh + dip * 8, aw = Hh * 0.82;
        ctx.fillStyle = c.wood; ctx.fillRect(ax - aw * 0.45, ay, 4, gy - ay); ctx.fillRect(ax + aw * 0.45 - 4, ay, 4, gy - ay);
        ctx.fillStyle = shade(c.wood, 0.1); ctx.fillRect(ax - aw * 0.5, gy - Hh * 0.32, aw, Hh * 0.06);
        ['#ff8a5c', '#ffd166', '#7bd389', '#e94f6a'].forEach((col, j) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ax - aw * 0.3 + j * aw * 0.2, gy - Hh * 0.36, Hh * 0.045, 0, TAU); ctx.fill(); });
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = j % 2 ? '#ffffff' : c.cloth; const sx = ax - aw / 2 + (j / 6) * aw;
          ctx.beginPath(); ctx.moveTo(sx, ay); ctx.lineTo(sx + aw / 6, ay); ctx.lineTo(sx + aw / 6, ay + Hh * 0.09); ctx.quadraticCurveTo(sx + aw / 12, ay + Hh * 0.15, sx, ay + Hh * 0.09); ctx.closePath(); ctx.fill();
        }
        if (dip) o.data['a' + i] = Math.max(0, dip - 0.05);
      });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, T = this.TOPS;
      const r = stepPath(p, u, [-this.gap, T[0][0], T[1][0], this.width + 0.8], [0, T[0][1], T[1][1], 0], [40, 45, 60]);
      if (r.i === 2 && r.f > 0.1 && r.f < 0.85) { p.rot = flip(r.f, 0.1, 0.85); P.tuck(p); }
      for (let j = 0; j < 2; j++) if (u > T[j][0] - 0.02) once(o, 'a' + j, () => { o.data['a' + j] = 1; g.snd.boing(); chime(g, 4 + j * 3); });
      if (u > this.width + 0.75) once(o, 'land', () => { landFX(g, 0.6); g.fx.text(g.hx, g.gy - 1.8 * g.Hh, 'Bounce!', { color: '#fff', size: 22 }); });
    },
  },
  // ──────────────────────────────────────────── Crystal Pendulum → time it & slide
  {
    key: 'pendulum', name: 'Crystal Pendulum', gap: 0.7, width: 0.6, dist: 2.6, dur: 1.7, retry: 'bump',
    ease: (k) => (k < 0.25 ? 0 : Ease.inOut((k - 0.25) / 0.75)),
    L: 1.75, PIV: 2.45,
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, px = x + this.width * Hh / 2, py = gy - this.PIV * Hh;
      const ang = o.data.ang != null ? o.data.ang : Math.sin(g.t * 1.8) * 0.75;
      const ex = px + Math.sin(ang) * this.L * Hh, ey = py + Math.cos(ang) * this.L * Hh;
      ctx.fillStyle = c.dark; ctx.fillRect(px - Hh * 0.3, py - Hh * 0.1, Hh * 0.6, Hh * 0.1);
      ctx.strokeStyle = shade(c.dark, 0.2); ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(0, Hh * 0.15, 0, 0, Hh * 0.15, Hh * 0.45); gl.addColorStop(0, rgba(c.glow, 0.45)); gl.addColorStop(1, rgba(c.glow, 0)); ctx.fillStyle = gl; ctx.fillRect(-Hh * 0.45, -Hh * 0.3, Hh * 0.9, Hh * 0.9); ctx.restore();
      const s = Hh * 0.13;
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s, s * 0.9); ctx.lineTo(s * 0.7, s * 2.4); ctx.lineTo(0, s * 3); ctx.lineTo(-s * 0.7, s * 2.4); ctx.lineTo(-s, s * 0.9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mixHex(c.accent, '#ffffff', 0.45); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.35, s * 0.9); ctx.lineTo(0, s * 3); ctx.lineTo(-s * 0.35, s * 0.9); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      o.data.ang = 0.85 * Math.cos((k - 0.56) * 6.5);
      if (k < 0.25) { P.crouch(p, Math.min(1, k / 0.12)); p.eyes = 'wide'; p.headTilt = Math.sin(g.t * 6) * 0.06; once(o, 'look', () => g.fx.text(g.hx, g.gy - 1.6 * g.Hh, 'Wait for it…', { color: '#fff', size: 18 })); return; }
      const s = seg(k, 0.33, 0.45), e = seg(k, 0.68, 0.82), sl = s * (1 - e);
      p.rot = -1.15 * sl; p.y = -22 * sl; p.legL = 1.4 * sl; p.legR = 1.2 * sl; p.kneeL = 0.1; p.kneeR = 0.2; p.armL = -0.6 * sl; p.armR = -2.4 * sl + 0.2; p.elbowR = 0.2;
      if (sl < 0.3) { const r = Math.sin(g.t * 16); p.legL = r * 0.8; p.legR = -r * 0.8; p.kneeL = 0.4; p.kneeR = 0.4; p.lean = 0.3; }
      p.eyes = sl > 0.5 ? 'happy' : 'open'; p.mouth = 'open'; g.hero.trail = sl > 0.3;
      once(o, 'go', () => { g.snd.whoosh(0.7, false); g.zoom(1.08, 1); });
      if (sl > 0.5) once(o, 'under', () => { twinkle(g, g.hx, g.gy - 0.3 * g.Hh, g.theme.obstacle.glow, 14); g.snd.sparkle(); });
      if (k > 0.85) { g.hero.trail = false; once(o, 'up', () => g.fx.text(g.hx, g.gy - 1.5 * g.Hh, 'Perfect timing!', { color: '#fff', size: 20 })); }
    },
  },
  // ──────────────────────────────────────────── Star Steps → climb the constellation
  {
    key: 'stars', name: 'Star Steps', gap: 0.3, width: 2.4, dist: 3.8, dur: 2.2, retry: 'teeter',
    STEPS: [[0.3, 25], [0.9, 55], [1.5, 85], [2.1, 45]],
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle; drawPit(ctx, x, this.width * Hh, gy, g.H, g, { glow: c.glow });
      const pts = this.STEPS.map(([cx, h]) => [x + cx * Hh, gy - (h / 100) * Hh]);
      ctx.strokeStyle = rgba(c.glow, 0.35); ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]); ctx.beginPath(); pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py + Hh * 0.03)); ctx.stroke(); ctx.setLineDash([]);
      pts.forEach(([px, py], i) => {
        const lit = o.data['l' + i] || 0, tw = 0.75 + Math.sin(g.t * 3 + i * 1.7) * 0.25;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(px, py, 0, px, py, Hh * (0.3 + lit * 0.2)); gl.addColorStop(0, rgba(c.glow, 0.5 * tw + lit * 0.3)); gl.addColorStop(1, rgba(c.glow, 0)); ctx.fillStyle = gl; ctx.fillRect(px - Hh * 0.5, py - Hh * 0.5, Hh, Hh); ctx.restore();
        ctx.save(); ctx.translate(px, py + Hh * 0.03); ctx.scale(1, 0.45);
        ctx.fillStyle = lit ? '#ffe680' : mixHex(c.accent, '#ffffff', 0.25); drawStar(ctx, 0, 0, Hh * 0.22, Hh * 0.1, 5); ctx.fill(); ctx.strokeStyle = lit ? '#ffffff' : '#ffe680'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
        if (lit) o.data['l' + i] = Math.max(0.4, lit - 0.01);
      });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, S = this.STEPS;
      const r = stepPath(p, u, [-this.gap, ...S.map((s) => s[0]), this.width + 0.8], [0, ...S.map((s) => s[1]), 0], [35, 35, 35, 30, 55]);
      if (r.i === 4 && r.f > 0.1 && r.f < 0.85) { p.rot = flip(r.f, 0.1, 0.85); P.tuck(p); }
      for (let j = 0; j < S.length; j++) if (u > S[j][0] - 0.02) once(o, 's' + j, () => {
        o.data['l' + j] = 1; if (g.snd.ctx && !g.snd.muted) g.snd.harp(g.snd.note(g.snd.scale[Math.min(g.snd.scale.length - 1, 3 + j * 2)]), g.snd.ctx.currentTime, 0.22, 1.2);
        twinkle(g, g.hx, g.gy - (S[j][1] / 100) * g.Hh, g.theme.obstacle.glow, 12);
      });
      if (u > this.width + 0.75) once(o, 'land', () => { landFX(g, 0.5); sparkleBurst(g, g.hx, g.gy - g.Hh, g.theme.obstacle.glow, 18); });
    },
  },
  // ──────────────────────────────────────────── Jungle Vine → swing (rope mechanics)
  Object.assign({}, rope, {
    key: 'vine', name: 'Jungle Vine',
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh; drawPit(ctx, x, w, gy, g.H, g);
      const px = x + w / 2, py = gy - this.pivotH * Hh, th = o.data.theta != null ? o.data.theta : Math.sin(g.t * 1.6) * 0.12;
      const ex = px + Math.sin(th) * this.R * Hh, ey = py + Math.cos(th) * this.R * Hh;
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = Hh * 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - Hh * 1.4, py - Hh * 0.3); ctx.quadraticCurveTo(px, py + Hh * 0.05, px + Hh * 1.4, py - Hh * 0.35); ctx.stroke();
      ctx.fillStyle = '#3f8a4f'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(px + i * Hh * 0.4, py - Hh * 0.12 + Math.abs(i) * -Hh * 0.04, Hh * 0.22, Hh * 0.1, i * 0.3, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#4f9a4a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo((px + ex) / 2 + Math.sin(g.t * 3) * 4, (py + ey) / 2, ex, ey); ctx.stroke();
      ctx.fillStyle = '#5fb85a'; for (let i = 1; i <= 4; i++) { const f = i / 5, lx = px + (ex - px) * f, ly = py + (ey - py) * f; ctx.beginPath(); ctx.ellipse(lx + (i % 2 ? 5 : -5), ly, 6, 3, i % 2 ? 0.6 : -0.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ff7ab8'; ctx.beginPath(); ctx.arc(ex, ey - 3, 4, 0, TAU); ctx.fill();
    },
  }),
  // ──────────────────────────────────────────── Cloud Hop → bouncy clouds (lotus mechanics)
  Object.assign({}, lotus, {
    key: 'cloudHop', name: 'Cloud Hop',
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh; drawPit(ctx, x, w, gy, g.H, g, { glow: g.theme.obstacle.glow });
      this.pads.forEach((px, i) => {
        const dip = o.data['dip' + i] || 0, cx = x + px * Hh, cy = gy + dip * 7 + Math.sin(g.t * 2 + i) * 2;
        o.data['dip' + i] = Math.max(0, dip - 0.03);
        ctx.fillStyle = 'rgba(160,180,220,0.5)'; ctx.beginPath(); ctx.ellipse(cx, cy + Hh * 0.06, Hh * 0.26, Hh * 0.05, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        [[-0.17, 0.02, 0.1], [0, -0.03, 0.13], [0.17, 0.02, 0.1], [-0.08, 0.04, 0.09], [0.09, 0.04, 0.09]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(cx + dx * Hh, cy + dy * Hh, r * Hh, 0, TAU); ctx.fill(); });
        ctx.fillStyle = '#ff9fb4'; ctx.beginPath(); ctx.arc(cx - Hh * 0.08, cy + Hh * 0.01, 2.5, 0, TAU); ctx.arc(cx + Hh * 0.08, cy + Hh * 0.01, 2.5, 0, TAU); ctx.fill();
        if (o.data['ring' + i]) { const r = o.data['ring' + i]; ctx.strokeStyle = `rgba(255,255,255,${1 - r})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, Hh * 0.25 + r * 30, Hh * 0.08 + r * 8, 0, 0, TAU); ctx.stroke(); o.data['ring' + i] = r >= 1 ? 0 : r + 0.03; }
      });
    },
  }),
];
OBSTACLES.push(...THEMED);
/** Obstacles for a world: its own list from THEMES[key].obstacles, else every obstacle. */
function obstaclesFor(theme) {
  const pool = (theme.obstacles || []).map((k) => OBSTACLES.find((d) => d.key === k)).filter(Boolean);
  return pool.length ? pool : OBSTACLES.slice();
}
