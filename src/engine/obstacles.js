/* =============================================================================
 *  Obstacles & choreographed stunts
 *  Units: everything is measured in hero heights (Hh).  `rel` is the obstacle's
 *  anchor (its left edge) relative to the hero's x, in Hh.  Pose y uses 100 = 1 Hh.
 *  stunt(p, k, rel, o, g)  — writes the hero pose for progress k ∈ [0,1]
 *  draw(ctx, o, x, gy, Hh, g) — draws the obstacle with its left edge at x
 * ============================================================================= */

const once = (o, key, fn) => { if (!o.data[key]) { o.data[key] = true; fn(); } };
const seg = (k, a, b) => clamp((k - a) / (b - a), 0, 1);
/** Hero pose helpers */
const P = {
  tuck(p) { p.legL = 1.6; p.legR = 1.4; p.kneeL = 2.2; p.kneeR = 2.1; p.armL = 1.4; p.armR = 1.1; p.elbowL = 1.2; p.elbowR = 1.2; p.eyes = 'happy'; p.mouth = 'open'; },
  air(p, k) { p.legL = 0.7; p.legR = -0.4; p.kneeL = 0.9; p.kneeR = 0.4; p.armL = 2.4 + Math.sin(k * 20) * 0.1; p.armR = -2.2; p.elbowL = 0.3; p.elbowR = 0.3; p.mouth = 'open'; },
  land(p, k) { p.y = 0; const sq = Ease.arc(k); p.sy = 1 - sq * 0.18; p.sx = 1 + sq * 0.14; p.kneeL = 0.6 * sq + 0.1; p.kneeR = 0.6 * sq + 0.1; p.legL = 0.3; p.legR = -0.2; p.armL = 1; p.armR = -0.8; },
  crouch(p, k) { p.sy = 1 - k * 0.15; p.sx = 1 + k * 0.1; p.kneeL = k * 1.1; p.kneeR = k * 1.1; p.legL = k * 0.4; p.legR = -k * 0.2; p.armL = -k * 0.6; p.armR = -k * 0.9; },
  balance(p, t) { p.armL = 2.2 + Math.sin(t * 18) * 0.6; p.armR = -2.2 + Math.sin(t * 18 + 1) * 0.6; p.elbowL = 0.2; p.elbowR = 0.2; },
};
const jumpY = (k, a, b, h) => (k <= a || k >= b ? 0 : Ease.arc((k - a) / (b - a)) * h);
function dust(g, x, y, n = 14, col) {
  const c = col || shade(g.world.biome.ground.color, 0.2);
  g.fx.burst(x, y, n, { color: [c, shade(c, 0.2)], type: 'smoke', speed: [30, 140], angle: -Math.PI / 2, spread: 1.3, gravity: -30, size: [4, 9], life: [0.4, 0.9], drag: 0.92 });
}
function landFX(g, k = 1) { dust(g, g.hx, g.gy, 16); g.snd.land(); g.shake(4 * k); }
function sparkleBurst(g, x, y, col, n = 24) {
  g.fx.burst(x, y, n, { color: [col, '#ffffff', shade(col, 0.4)], type: 'star', speed: [120, 380], gravity: 260, size: [3, 7], life: [0.5, 1.1], additive: true });
}

/* --------------------------------------------------------------------- pits */
function drawPit(ctx, x, w, gy, H, g, opts = {}) {
  const bc = g.world.biome.ground.color, deep = shade(bc, -0.65);
  const gr = ctx.createLinearGradient(0, gy, 0, H);
  gr.addColorStop(0, shade(bc, -0.45)); gr.addColorStop(0.5, deep); gr.addColorStop(1, '#05030a');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.moveTo(x, gy - 2);
  const jag = 10;
  for (let i = 0; i <= jag; i++) ctx.lineTo(x + 6 + Math.sin(i * 7.1) * 6, gy + (i / jag) * (H - gy));
  ctx.lineTo(x + w - 6, H);
  for (let i = jag; i >= 0; i--) ctx.lineTo(x + w - 6 + Math.sin(i * 5.3) * 6, gy + (i / jag) * (H - gy));
  ctx.lineTo(x + w, gy - 2); ctx.closePath(); ctx.fill();
  // rim highlights & dangling roots
  ctx.strokeStyle = shade(bc, 0.25); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 6, gy); ctx.lineTo(x + 6, gy); ctx.moveTo(x + w - 6, gy); ctx.lineTo(x + w + 6, gy); ctx.stroke();
  ctx.strokeStyle = rgba(shade(bc, -0.3), 0.8); ctx.lineWidth = 1.5;
  [[0.12, 0.4], [0.86, 0.3], [0.2, 0.25]].forEach(([f, l]) => { const rx = x + w * f; ctx.beginPath(); ctx.moveTo(rx, gy); ctx.quadraticCurveTo(rx + 5, gy + (H - gy) * l * 0.5, rx - 2, gy + (H - gy) * l); ctx.stroke(); });
  if (opts.glow) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(x + w / 2, H, 0, x + w / 2, H, w);
    gg.addColorStop(0, rgba(opts.glow, 0.35)); gg.addColorStop(1, rgba(opts.glow, 0));
    ctx.fillStyle = gg; ctx.fillRect(x, gy, w, H - gy); ctx.restore();
  }
}

/* ================================================================ OBSTACLES */
const OBSTACLES = [
  // 1 ─────────────────────────────────────────── Canyon Gap → front flip
  {
    key: 'gap', name: 'Canyon Gap', gap: 0.45, width: 1.25, dist: 2.7, dur: 1.15, retry: 'teeter',
    draw(ctx, o, x, gy, Hh, g) { drawPit(ctx, x, this.width * Hh, gy, g.H, g); },
    stunt(p, k, rel, o, g) {
      const a = 0.1, b = 0.84;
      if (k < a) P.crouch(p, k / a);
      else if (k < b) {
        const f = (k - a) / (b - a);
        p.y = Ease.arc(f) * 115; p.rot = Ease.inOut(clamp((f - 0.12) / 0.76, 0, 1)) * TAU;
        if (f > 0.15 && f < 0.85) P.tuck(p); else P.air(p, k);
        once(o, 'go', () => { g.snd.whoosh(0.5); dust(g, g.hx, g.gy, 10); g.zoom(1.08, 0.9); });
        if (f > 0.45) once(o, 'apex', () => { sparkleBurst(g, g.hx, g.gy - 1.3 * Hh(g), g.theme.obstacle.glow, 14); g.tilt(-0.03); });
      } else { P.land(p, (k - b) / (1 - b)); once(o, 'land', () => landFX(g)); }
    },
  },
  // 2 ─────────────────────────────────────────── Ancient Pillar → vault
  {
    key: 'pillar', name: 'Ancient Pillar', gap: 0.55, width: 0.36, dist: 2.3, dur: 1.1, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, w = this.width * Hh, h = Hh * 1.05, wob = Math.sin(g.t * 30) * (o.data.wobble || 0) * 0.04;
      ctx.save(); ctx.translate(x + w / 2, gy); ctx.rotate(wob);
      const gr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, shade(c.stone, 0.15)); gr.addColorStop(0.6, c.stone); gr.addColorStop(1, shade(c.stone, -0.3));
      ctx.fillStyle = gr; ctx.fillRect(-w / 2, -h, w, h);
      ctx.fillStyle = shade(c.stone, -0.2); for (let i = 1; i < 5; i++) ctx.fillRect(-w / 2 + (i * w) / 5 - 1, -h * 0.88, 2, h * 0.8);
      ctx.fillStyle = shade(c.stone, 0.1); ctx.fillRect(-w * 0.7, -h - Hh * 0.08, w * 1.4, Hh * 0.08); ctx.fillRect(-w * 0.62, -Hh * 0.07, w * 1.24, Hh * 0.07);
      ctx.fillStyle = c.accent; drawStar(ctx, 0, -h * 0.5, w * 0.28, w * 0.13, 8); ctx.fill();
      ctx.strokeStyle = shade(c.stone, -0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-w * 0.2, -h * 0.3); ctx.lineTo(0, -h * 0.22); ctx.lineTo(-w * 0.1, -h * 0.12); ctx.stroke();
      ctx.strokeStyle = '#3f8a4f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.05); ctx.bezierCurveTo(-w * 0.1, -h * 0.25, -w * 0.6, -h * 0.45, -w * 0.2, -h * 0.65); ctx.stroke();
      if (o.data.glowTop) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(c.glow, 0.5 * o.data.glowTop); ctx.fillRect(-w * 0.7, -h - Hh * 0.1, w * 1.4, Hh * 0.12); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
      if (o.data.glowTop) o.data.glowTop = Math.max(0, o.data.glowTop - 0.02);
    },
    stunt(p, k, rel, o, g) {
      const a = 0.12, b = 0.85;
      if (k < a) P.crouch(p, k / a);
      else if (k < b) {
        const f = (k - a) / (b - a);
        p.y = Ease.arc(f) * 140; p.rot = Math.sin(f * Math.PI) * 1.1 + (f > 0.5 ? (f - 0.5) * 0.4 : 0);
        p.armL = f > 0.35 && f < 0.65 ? 0.2 : 2.2; p.armR = f > 0.35 && f < 0.65 ? 0.1 : -2.0;
        p.legL = 1.2 + Math.sin(f * Math.PI) * 0.6; p.legR = 1.0 + Math.sin(f * Math.PI) * 0.6; p.kneeL = 0.3; p.kneeR = 0.3; p.mouth = 'open';
        once(o, 'go', () => { g.snd.whoosh(0.45); g.zoom(1.07, 0.9); });
        if (f > 0.45) once(o, 'touch', () => { o.data.glowTop = 1; g.fx.ring(g.hx, g.gy - 1.1 * Hh(g), g.theme.obstacle.glow, 70, 4, 0.5); sparkleBurst(g, g.hx, g.gy - 1.1 * Hh(g), g.theme.obstacle.glow, 12); g.snd.sparkle(); g.hitstop(50); });
      } else { P.land(p, (k - b) / (1 - b)); once(o, 'land', () => landFX(g)); }
    },
  },
  // 3 ─────────────────────────────────────────── Glowing Rune Barrier → shatter dash
  {
    key: 'rune', name: 'Rune Barrier', gap: 0.75, width: 0.5, dist: 2.1, dur: 0.95, retry: 'bump',
    ease: (k) => (k < 0.18 ? 0 : Ease.out((k - 0.18) / 0.82)),
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, w = this.width * Hh, h = Hh * 1.25, t = g.t;
      ctx.fillStyle = c.dark; ctx.fillRect(x - Hh * 0.05, gy - h, Hh * 0.1, h); ctx.fillRect(x + w - Hh * 0.05, gy - h, Hh * 0.1, h);
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(x, gy - h, Hh * 0.07, 0, TAU); ctx.arc(x + w, gy - h, Hh * 0.07, 0, TAU); ctx.fill();
      if (!o.data.broken) {
        const pulse = 0.7 + Math.sin(t * 4) * 0.2 + (o.data.wobble || 0) * 0.5;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, rgba(c.glow, 0.15)); gr.addColorStop(0.5, rgba(c.glow, 0.45 * pulse)); gr.addColorStop(1, rgba(c.glow, 0.15));
        ctx.fillStyle = gr; ctx.fillRect(x + Hh * 0.05, gy - h * 0.95, w - Hh * 0.1, h * 0.95);
        ctx.strokeStyle = rgba(c.glow, 0.9 * pulse); ctx.lineWidth = 2.5;
        drawStar(ctx, x + w / 2, gy - h * 0.5, w * 0.34, w * 0.2, 8); ctx.stroke();
        ctx.save(); ctx.translate(x + w / 2, gy - h * 0.5); ctx.rotate(t * 0.6); ctx.strokeRect(-w * 0.16, -w * 0.16, w * 0.32, w * 0.32); ctx.rotate(Math.PI / 4); ctx.strokeRect(-w * 0.16, -w * 0.16, w * 0.32, w * 0.32); ctx.restore();
        for (let i = 0; i < 5; i++) { const yy = gy - ((t * 60 + i * h * 0.2) % (h * 0.95)); ctx.fillStyle = rgba(c.glow, 0.7); ctx.fillRect(x + Hh * 0.08 + ((i * 37) % (w - Hh * 0.16)), yy, 2, 6); }
        ctx.restore();
      }
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.18) { P.crouch(p, k / 0.18); p.lean = -0.1; return; }
      g.hero.trail = k < 0.6;
      const f = (k - 0.18) / 0.82;
      p.lean = 0.45 * (1 - f) + 0.1; p.legL = 1.1; p.legR = -0.9; p.kneeL = 0.4; p.kneeR = 0.6; p.armL = -1.3; p.armR = -1.5; p.elbowL = 0.2; p.elbowR = 0.2;
      p.y = Math.sin(f * Math.PI) * 6; p.mouth = 'open'; p.eyes = 'wide';
      once(o, 'go', () => { g.snd.whoosh(0.3); g.zoom(1.1, 0.7); });
      if (rel + this.width / 2 < 0.25) once(o, 'hit', () => {
        o.data.broken = true; const bx = g.hx + 0.3 * Hh(g), by = g.gy - 0.6 * Hh(g), c = g.theme.obstacle;
        g.hitstop(95); g.snd.shatter(); g.shake(10); g.fx.flare(bx, by, c.glow, Hh(g) * 2, 0.5); g.fx.ring(bx, by, c.glow, Hh(g) * 1.6, 8, 0.55);
        g.fx.burst(bx, by, 36, { color: [c.glow, '#ffffff', c.accent], type: 'shard', speed: [180, 520], angle: -0.2, spread: 1.6, gravity: 700, size: [4, 9], life: [0.6, 1.2] });
        g.fx.burst(bx, by, 20, { color: [c.glow], type: 'spark', speed: [200, 500], gravity: 0, size: [3, 6], life: [0.3, 0.6], additive: true });
        g.tilt(0.04);
      });
      if (k > 0.85) { g.hero.trail = false; p.lean = 0.1; }
    },
  },
  // 4 ─────────────────────────────────────────── Rolling Boulder → slide under
  {
    key: 'boulder', name: 'Rolling Boulder', gap: 1.6, width: 0.6, dist: 1.5, dur: 1.35, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, r = this.width * Hh / 2;
      const bx = x + r + (o.data.bx || 0) * Hh, by = gy - r - (o.data.by || 0) * Hh, rot = (o.data.brot || 0) + Math.sin(g.t * 3) * 0.08;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(bx, gy + 2, r * Math.max(0.3, 1 - (o.data.by || 0)), r * 0.2, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      const gr = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, shade(c.stone, 0.25)); gr.addColorStop(1, shade(c.stone, -0.4));
      ctx.fillStyle = gr; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, rr = r * (0.92 + Math.sin(i * 3.7) * 0.08); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(shade(c.stone, -0.5), 0.6);
      [[0.3, -0.2, 0.18], [-0.35, 0.3, 0.14], [0.1, 0.45, 0.1]].forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, TAU); ctx.fill(); });
      ctx.strokeStyle = rgba(c.accent, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.3, 2.2); ctx.stroke();
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      // boulder rolls left on its own and bounces clean over the sliding hero
      const roll = Ease.inOut(k) * 2.6;
      o.data.bx = -roll; o.data.brot = -roll * 3.5;
      const bounces = [[0, 0.22, 0.2], [0.22, 0.72, 1.35], [0.72, 1, 0.25]];
      o.data.by = bounces.reduce((y, [a, b, h]) => y + jumpY(k, a, b, h), 0);
      if (k > 0.22) once(o, 'b1', () => { g.snd.boing(); dust(g, g.hx + (rel + 0.3 - 0) * Hh(g), g.gy, 10); g.shake(3); });
      if (k > 0.72) once(o, 'b2', () => { g.snd.land(); g.shake(5); });
      const s = seg(k, 0.12, 0.3), e = seg(k, 0.8, 0.95);
      const sl = s * (1 - e);
      p.rot = -1.15 * sl; p.y = -22 * sl; p.legL = 1.4 * sl; p.legR = 1.2 * sl; p.kneeL = 0.1; p.kneeR = 0.2; p.armL = -0.6 * sl; p.armR = -2.4 * sl + 0.2; p.elbowR = 0.2;
      p.eyes = sl > 0.5 ? 'wide' : 'open'; p.mouth = sl > 0.5 ? 'o' : 'smile';
      if (k > 0.15 && k < 0.75 && Math.random() < 0.6) dust(g, g.hx - 0.3 * Hh(g), g.gy, 1);
      once(o, 'go', () => { g.snd.whoosh(0.6, false); g.zoom(1.06, 1.2); });
      if (k > 0.95) once(o, 'up', () => { g.fx.text(g.hx, g.gy - 1.5 * Hh(g), 'Whoosh!', { color: '#fff', size: 22 }); });
    },
  },
  // 5 ─────────────────────────────────────────── Oasis River → surf across
  {
    key: 'river', name: 'River Surf', gap: 0.35, width: 1.9, dist: 3.0, dur: 1.65, retry: 'teeter',
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, d = Hh * 0.35, t = g.t, wc = g.theme.obstacle.water || '#3ab0e0';
      ctx.fillStyle = shade(g.world.biome.ground.color, -0.3); ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 2, w / 2 + 8, d + 6, 0, 0, Math.PI); ctx.fill();
      const gr = ctx.createLinearGradient(0, gy, 0, gy + d); gr.addColorStop(0, shade(wc, 0.25)); gr.addColorStop(1, shade(wc, -0.3));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, gy + 2);
      for (let i = 0; i <= 20; i++) ctx.lineTo(x + (i / 20) * w, gy + 2 + Math.sin(i * 1.3 + t * 4) * 2);
      ctx.ellipse(x + w / 2, gy + 2, w / 2, d, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const xx = x + ((i * 0.23 + t * 0.1) % 1) * w * 0.8 + w * 0.1; ctx.beginPath(); ctx.moveTo(xx, gy + 6 + (i % 2) * 6); ctx.lineTo(xx + 14, gy + 6 + (i % 2) * 6); ctx.stroke(); }
      // reeds
      ctx.strokeStyle = '#3f8a4f'; ctx.lineWidth = 2;
      [[x - 2, 0.3], [x + 6, 0.4], [x + w - 4, 0.35], [x + w + 4, 0.28]].forEach(([rx, hh], i) => { ctx.beginPath(); ctx.moveTo(rx, gy); ctx.quadraticCurveTo(rx + Math.sin(t * 2 + i) * 4, gy - hh * Hh * 0.5, rx + Math.sin(t * 2 + i) * 6, gy - hh * Hh); ctx.stroke(); });
      ctx.fillStyle = '#8a5a3a'; [[x + 6, 0.4], [x + w + 4, 0.28]].forEach(([rx, hh]) => { ctx.fillRect(rx + Math.sin(t * 2) * 6 - 2, gy - hh * Hh - 6, 4, 9); });
    },
    stunt(p, k, rel, o, g) {
      const on = seg(k, 0.06, 0.16), off = seg(k, 0.84, 0.95);
      if (k < 0.16) { p.y = jumpY(k, 0.02, 0.16, 30); P.air(p, k); }
      else if (k < 0.86) {
        p.board = { color: g.theme.hero.sash, rot: Math.sin(g.t * 6) * 0.08 };
        p.y = 4 + Math.sin(g.t * 6) * 3; p.legL = 0.5; p.legR = -0.4; p.kneeL = 0.7; p.kneeR = 0.6; p.armL = 1.6 + Math.sin(g.t * 5) * 0.2; p.armR = -1.4; p.elbowL = 0.2; p.elbowR = 0.2; p.lean = -0.08; p.eyes = 'happy'; p.mouth = 'open';
        if (Math.random() < 0.7) g.fx.burst(g.hx - 0.35 * Hh(g), g.gy, 2, { color: ['#ffffff', '#bfefff'], type: 'drop', speed: [80, 200], angle: -2.4, spread: 0.5, gravity: 600, size: [2, 4], life: [0.3, 0.6] });
      } else { p.y = jumpY(k, 0.84, 0.96, 26); P.air(p, k); if (k > 0.96) P.land(p, seg(k, 0.96, 1)); }
      if (on > 0.5) once(o, 'in', () => { g.snd.splash(); g.fx.burst(g.hx, g.gy, 22, { color: ['#ffffff', '#9fe6ff'], type: 'drop', speed: [120, 320], angle: -Math.PI / 2, spread: 0.9, gravity: 700, size: [2, 5] }); g.zoom(1.06, 1.3); });
      if (off > 0.1) once(o, 'out', () => { g.snd.splash(); });
      if (k > 0.97) once(o, 'land', () => landFX(g, 0.6));
    },
  },
  // 6 ─────────────────────────────────────────── Flying Carpet → ride
  {
    key: 'carpet', name: 'Flying Carpet', gap: 0.55, width: 0.9, dist: 2.7, dur: 1.85, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      if (o.data.attached) return;
      const fly = o.data.flyAway || 0;
      this.drawCarpet(ctx, x + this.width * Hh / 2 + fly * Hh * 3, gy - Hh * 0.22 - fly * Hh * 2.2 + Math.sin(g.t * 3) * 4, Hh, g);
    },
    drawCarpet(ctx, cx, cy, Hh, g) {
      const c = g.theme.obstacle, w = 0.9 * Hh, t = g.t;
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, Hh * 0.22, w * 0.45, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-w / 2, 0);
      for (let i = 0; i <= 10; i++) ctx.lineTo(-w / 2 + (i / 10) * w, Math.sin(i * 0.9 + t * 6) * 4);
      for (let i = 10; i >= 0; i--) ctx.lineTo(-w / 2 + (i / 10) * w, Math.sin(i * 0.9 + t * 6) * 4 + Hh * 0.07);
      ctx.closePath(); ctx.fillStyle = c.cloth; ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffd166'; for (let i = 1; i < 5; i++) { const xx = -w / 2 + (i / 5) * w; drawStar(ctx, xx, Math.sin(i * 1.8 + t * 6) * 4 + Hh * 0.035, 4, 2, 4); ctx.fill(); }
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5;
      [-w / 2, w / 2].forEach((ex) => { for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(ex, j * 3 + 2); ctx.lineTo(ex + Math.sign(ex) * 7, j * 3 + 4 + Math.sin(t * 8 + j) * 2); ctx.stroke(); } });
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.12) { p.y = jumpY(k, 0, 0.14, 40); P.air(p, k); return; }
      if (k < 0.84) {
        once(o, 'on', () => { o.data.attached = true; g.snd.whoosh(0.8); g.snd.sparkle(); g.zoom(1.05, 1.5); });
        const f = (k - 0.12) / 0.72;
        p.y = 18 + Ease.arc(f) * 95 + Math.sin(g.t * 3) * 4;
        p.legL = 1.4; p.legR = 1.3; p.kneeL = 2.2; p.kneeR = 2.1; p.armL = 2.6 + Math.sin(g.t * 10) * 0.25; p.armR = -0.4; p.eyes = 'happy'; p.mouth = 'open';
        o.data.carpetY = p.y;
        if (Math.random() < 0.5) g.fx.burst(g.hx - 0.4 * Hh(g), g.gy - (p.y / 100) * Hh(g), 1, { color: ['#ffd166', '#ffffff'], type: 'star', speed: [20, 60], gravity: 40, size: [2, 4], life: [0.4, 0.8], additive: true });
        return;
      }
      once(o, 'off', () => { o.data.attached = false; o.data.flyAway = 0.001; });
      o.data.flyAway = Ease.in(seg(k, 0.84, 1));
      p.y = jumpY(k, 0.82, 0.97, 30); P.air(p, k);
      if (k > 0.96) { P.land(p, seg(k, 0.96, 1)); once(o, 'land', () => landFX(g, 0.6)); }
    },
    drawAttached(ctx, g, Hh) {
      const y = g.gy - ((g.obs.data.carpetY || 0) / 100) * Hh + Hh * 0.02;
      this.drawCarpet(ctx, g.hx, y, Hh, g);
    },
  },
  // 7 ─────────────────────────────────────────── Sand Whirlwind → spin up
  {
    key: 'whirl', name: 'Whirlwind', gap: 0.7, width: 0.7, dist: 1.9, dur: 1.6, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.world.biome.ground.color, t = g.t, cx = x + this.width * Hh / 2, fade = 1 - (o.data.fade || 0);
      if (fade <= 0) return;
      ctx.save(); ctx.globalAlpha *= fade;
      for (let i = 0; i < 12; i++) {
        const f = i / 11, y = gy - f * Hh * 1.5, r = Hh * (0.08 + f * 0.32), off = Math.sin(t * 5 + i * 0.6) * Hh * 0.08 * f;
        ctx.strokeStyle = rgba(shade(c, 0.15 - f * 0.2), 0.55 - f * 0.25); ctx.lineWidth = 3 + f * 3;
        ctx.beginPath(); ctx.ellipse(cx + off, y, r, r * 0.22, 0, t * 8 + i, t * 8 + i + Math.PI * 1.5); ctx.stroke();
      }
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      const a = 0.1, b = 0.82;
      if (k < a) { P.crouch(p, k / a); return; }
      if (k < b) {
        const f = (k - a) / (b - a);
        p.y = Ease.arc(f) * 135; p.sx = Math.cos(f * TAU * 3); if (Math.abs(p.sx) < 0.15) p.sx = 0.15 * Math.sign(p.sx || 1);
        p.armL = 1.8; p.armR = -1.8; p.elbowL = 0.1; p.elbowR = 0.1; p.legL = 0.15; p.legR = -0.15; p.eyes = 'happy'; p.mouth = 'open';
        once(o, 'go', () => { g.snd.whoosh(1.1); g.zoom(1.1, 1.2); g.tilt(0.03); });
        if (Math.random() < 0.8) g.fx.burst(g.hx + rand(-30, 30), g.gy - (p.y / 100) * Hh(g) + rand(-10, 40), 1, { color: [shade(g.world.biome.ground.color, 0.2)], type: 'smoke', speed: [40, 120], angle: rand(0, TAU), spread: 0.5, gravity: -20, size: [3, 7], life: [0.3, 0.7] });
        if (f > 0.5) once(o, 'top', () => { sparkleBurst(g, g.hx, g.gy - 1.45 * Hh(g), g.theme.obstacle.glow, 18); g.snd.sparkle(); });
        o.data.fade = seg(f, 0.5, 1);
      } else { P.land(p, seg(k, b, 1)); once(o, 'land', () => landFX(g)); }
    },
  },
  // 8 ─────────────────────────────────────────── Swinging Chandelier Rope → swing
  {
    key: 'rope', name: 'Swinging Rope', gap: 0.35, width: 2.4, dist: 3.4, dur: 1.9, retry: 'teeter',
    R: 1.35, pivotH: 2.55,
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh; drawPit(ctx, x, w, gy, g.H, g);
      const px = x + w / 2, py = gy - this.pivotH * Hh;
      const th = o.data.theta != null ? o.data.theta : Math.sin(g.t * 1.6) * 0.12;
      const ex = px + Math.sin(th) * this.R * Hh, ey = py + Math.cos(th) * this.R * Hh;
      // ceiling beam
      ctx.fillStyle = g.theme.obstacle.wood; ctx.fillRect(px - Hh * 0.35, py - Hh * 0.12, Hh * 0.7, Hh * 0.1);
      ctx.strokeStyle = shade(g.theme.obstacle.wood, -0.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py - Hh * 0.04); ctx.lineTo(ex, ey); ctx.stroke();
      // chandelier ring
      const cy = ey - Hh * 0.05;
      ctx.save(); ctx.translate(ex, cy); ctx.rotate(th);
      ctx.strokeStyle = '#c8963e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, Hh * 0.22, Hh * 0.06, 0, 0, TAU); ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        const cx = i * Hh * 0.09; ctx.fillStyle = '#fff4dc'; ctx.fillRect(cx - 2, -Hh * 0.1, 4, Hh * 0.08);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,${190 + Math.sin(g.t * 9 + i) * 30},90,0.9)`; ctx.beginPath(); ctx.ellipse(cx, -Hh * 0.12, 2.5, 5, 0, 0, TAU); ctx.fill();
        const gl = ctx.createRadialGradient(cx, -Hh * 0.12, 0, cx, -Hh * 0.12, Hh * 0.18); gl.addColorStop(0, 'rgba(255,200,110,0.35)'); gl.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = gl; ctx.fillRect(cx - Hh * 0.18, -Hh * 0.3, Hh * 0.36, Hh * 0.36);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      const R = this.R, pivotRel = rel + this.width / 2;      // pivot x relative to hero
      const sinT = clamp(-pivotRel / R, -0.95, 0.95), th = Math.asin(sinT);
      const handDrop = 0.95;                                  // hands→feet distance (Hh)
      const swingY = (this.pivotH - Math.cos(th) * R - handDrop) * 100;
      if (pivotRel > R * 0.9) {                               // run-up & jump to the rope
        const f = clamp(1 - (pivotRel - R * 0.9) / (this.gap + this.width / 2 - R * 0.9 + 0.001), 0, 1);
        p.y = Ease.out(f) * Math.max(swingY, 0); P.air(p, k); o.data.theta = Math.sin(g.t * 1.6) * 0.12;
        if (f > 0.05) once(o, 'go', () => { g.snd.whoosh(0.4); });
      } else if (pivotRel > -R * 0.9) {
        once(o, 'grab', () => { g.snd.pop(); g.zoom(1.08, 1.4); });
        o.data.theta = th; p.y = swingY; p.rot = th * 0.9;
        p.armL = Math.PI - 0.15; p.armR = Math.PI + 0.1; p.elbowL = 0; p.elbowR = 0; p.legL = 0.25 - th * 0.5; p.legR = 0.1 - th * 0.5; p.kneeL = 0.3; p.kneeR = 0.2; p.eyes = 'happy'; p.mouth = 'open';
        if (Math.abs(th) < 0.08) once(o, 'mid', () => { sparkleBurst(g, g.hx, g.gy - 2.2 * Hh(g), '#ffd27a', 12); g.snd.sparkle(); });
      } else {
        once(o, 'release', () => { o.data.release = k; o.data.relY = p.y; g.snd.whoosh(0.4); });
        const f = seg(k, o.data.release, 0.93);
        o.data.theta = Math.asin(0.9) * Math.cos(f * 6) * (1 - f);
        p.y = (o.data.relY || 0) * (1 - Ease.in(f)) + Ease.arc(f) * 25; P.air(p, k);
        p.rot = (1 - f) * 0.8;
        if (k > 0.93) { P.land(p, seg(k, 0.93, 1)); once(o, 'land', () => landFX(g)); }
      }
    },
  },
  // 9 ─────────────────────────────────────────── Lotus Stepping Stones → triple hop
  {
    key: 'lotus', name: 'Lotus Stepping Stones', gap: 0.3, width: 2.3, dist: 3.1, dur: 1.75, retry: 'teeter',
    pads: [0.45, 1.15, 1.85],
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, wc = g.theme.obstacle.water || '#3ab0e0', t = g.t;
      ctx.fillStyle = shade(wc, -0.15); ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 3, w / 2, Hh * 0.16, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(wc, 0.2); ctx.beginPath(); ctx.ellipse(x + w / 2, gy + 1, w / 2 - 6, Hh * 0.1, 0, 0, TAU); ctx.fill();
      this.pads.forEach((px, i) => {
        const dip = (o.data['dip' + i] || 0), cx = x + px * Hh, cy = gy + 2 + dip * 6;
        o.data['dip' + i] = Math.max(0, dip - 0.03);
        ctx.fillStyle = '#3f9a5c'; ctx.beginPath(); ctx.ellipse(cx, cy, Hh * 0.2, Hh * 0.06, 0, 0.3, TAU - 0.1); ctx.lineTo(cx, cy); ctx.fill();
        ctx.fillStyle = '#ff8fb1';
        for (let j = 0; j < 6; j++) { const a = -Math.PI / 2 + (j - 2.5) * 0.4; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 6, cy - 8 + Math.sin(a) * 5, 4, 9, a + Math.PI / 2, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(cx, cy - 9, 3, 0, TAU); ctx.fill();
        if (o.data['ring' + i]) { const r = o.data['ring' + i]; ctx.strokeStyle = `rgba(255,255,255,${1 - r})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy + 2, Hh * 0.2 + r * 30, Hh * 0.06 + r * 8, 0, 0, TAU); ctx.stroke(); o.data['ring' + i] = r >= 1 ? 0 : r + 0.03; }
      });
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 4; i++) ctx.fillRect(x + w * (0.15 + i * 0.22) + Math.sin(t + i) * 6, gy + 5 + (i % 2) * 5, 10, 1.5);
    },
    stunt(p, k, rel, o, g) {
      const u = -rel;                                          // hero position along the pond (Hh)
      const stops = [-this.gap, ...this.pads, this.width + 0.35];
      let i = 0; while (i < stops.length - 2 && u > stops[i + 1]) i++;
      const a = stops[i], b = stops[i + 1], f = clamp((u - a) / (b - a), 0, 1);
      p.y = Ease.arc(f) * (i === 0 || i === stops.length - 2 ? 55 : 45);
      if (f > 0.08 && f < 0.92) P.air(p, f); else P.land(p, f < 0.5 ? 1 - f / 0.08 : (f - 0.92) / 0.08);
      p.eyes = 'happy';
      for (let j = 0; j < this.pads.length; j++) if (u > this.pads[j] - 0.02) once(o, 'pad' + j, () => { o.data['dip' + j] = 1; o.data['ring' + j] = 0.01; g.snd.marimba && g.snd.ctx && !g.snd.muted && g.snd.marimba(g.snd.note(g.snd.scale[3 + j * 2]), g.snd.ctx.currentTime, 0.18, 0.5); g.fx.burst(g.hx, g.gy, 8, { color: ['#ffffff', '#bfefff'], type: 'drop', speed: [60, 160], angle: -Math.PI / 2, spread: 1.2, gravity: 500, size: [2, 3] }); });
      if (u > this.width + 0.3) once(o, 'land', () => landFX(g, 0.5));
      once(o, 'go', () => g.zoom(1.05, 1.6));
    },
  },
  // 10 ────────────────────────────────────────── Fire Brazier Hoop → dive through
  {
    key: 'hoop', name: 'Fire Hoop', gap: 0.75, width: 0.3, dist: 2.3, dur: 1.15, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const c = g.theme.obstacle, cx = x + this.width * Hh / 2, cy = gy - Hh * 0.95, r = Hh * 0.42, t = g.t, boost = o.data.boost || 0;
      ctx.fillStyle = c.dark; ctx.fillRect(cx - 3, cy + r, 6, gy - cy - r); ctx.fillRect(cx - Hh * 0.16, gy - 6, Hh * 0.32, 6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.6); gl.addColorStop(0, rgba('#ff9a3a', 0)); gl.addColorStop(0.45, rgba('#ff8a2a', 0.22 + boost * 0.4)); gl.addColorStop(1, rgba('#ff5a1a', 0));
      ctx.fillStyle = gl; ctx.fillRect(cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU, fx = cx + Math.cos(a) * r * 0.55, fy = cy + Math.sin(a) * r;
        const fl = (6 + Math.sin(t * 12 + i * 1.7) * 3) * (1 + boost);
        ctx.fillStyle = i % 2 ? 'rgba(255,200,80,0.85)' : 'rgba(255,110,40,0.8)';
        ctx.beginPath(); ctx.ellipse(fx, fy - fl * 0.5, 3.5, fl, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.55, r, 0, 0, TAU); ctx.stroke();
      if (boost) o.data.boost = Math.max(0, boost - 0.03);
      if (Math.random() < 0.3) g.fx.burst(cx + rand(-r * 0.5, r * 0.5), cy - r, 1, { color: ['#ffb050', '#ffd08a'], type: 'circle', speed: [20, 60], angle: -Math.PI / 2, spread: 0.6, gravity: -60, size: [1, 2.2], life: [0.5, 1], additive: true });
    },
    stunt(p, k, rel, o, g) {
      const a = 0.08, b = 0.66;
      if (k < a) { P.crouch(p, k / a); return; }
      if (k < b) {
        const f = (k - a) / (b - a);
        p.y = Ease.arc(f) * 55 + f * 10; p.rot = 1.25 * Math.sin(f * Math.PI * 0.95); p.armL = Math.PI - 0.2; p.armR = Math.PI + 0.15; p.elbowL = 0; p.elbowR = 0; p.legL = -0.1; p.legR = -0.3; p.mouth = 'open'; p.eyes = 'wide';
        once(o, 'go', () => { g.snd.whoosh(0.4); g.zoom(1.12, 0.8); });
        if (rel + this.width / 2 < 0.05) once(o, 'through', () => { o.data.boost = 1; g.hitstop(70); g.fx.flare(g.hx + 0.2 * Hh(g), g.gy - 0.95 * Hh(g), '#ffb050', Hh(g) * 1.6, 0.45); g.fx.burst(g.hx, g.gy - 0.95 * Hh(g), 30, { color: ['#ffb050', '#ffd08a', '#ff6a2a'], type: 'circle', speed: [100, 300], gravity: 100, size: [1.5, 3.5], life: [0.4, 0.9], additive: true }); g.shake(5); });
      } else {
        const f = seg(k, b, 0.92);
        p.rot = 1.25 * 0.1 + Ease.inOut(f) * TAU; P.tuck(p); p.y = Math.sin(f * Math.PI) * 8;
        once(o, 'roll', () => { dust(g, g.hx, g.gy, 10); g.snd.land(); });
        if (k > 0.92) { p.rot = TAU; P.land(p, seg(k, 0.92, 1)); p.rot = 0; }
      }
    },
  },
  // 11 ────────────────────────────────────────── Crystal Bridge → sparkling sprint
  {
    key: 'bridge', name: 'Crystal Bridge', gap: 0.25, width: 2.4, dist: 3.3, dur: 1.55, retry: 'teeter', run: true,
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, c = g.theme.obstacle, n = 8;
      drawPit(ctx, x, w, gy, g.H, g, { glow: c.glow });
      for (let i = 0; i < n; i++) {
        const sx = x + (i / n) * w, sw = w / n - 3, lit = o.data['lit' + i] || 0, sag = Math.sin(((i + 0.5) / n) * Math.PI) * 6;
        ctx.fillStyle = lit ? mixHex(c.glow, '#ffffff', 0.3) : rgba(c.glow, 0.55);
        ctx.beginPath(); ctx.moveTo(sx, gy + sag); ctx.lineTo(sx + sw, gy + sag); ctx.lineTo(sx + sw * 0.75, gy + sag + Hh * 0.12); ctx.lineTo(sx + sw * 0.25, gy + sag + Hh * 0.12); ctx.closePath(); ctx.fill();
        if (lit) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const gr = ctx.createRadialGradient(sx + sw / 2, gy + sag, 0, sx + sw / 2, gy + sag, Hh * 0.5); gr.addColorStop(0, rgba(c.glow, 0.5 * lit)); gr.addColorStop(1, rgba(c.glow, 0));
          ctx.fillStyle = gr; ctx.fillRect(sx + sw / 2 - Hh * 0.5, gy + sag - Hh * 0.5, Hh, Hh); ctx.restore();
          o.data['lit' + i] = Math.max(0.35, lit - 0.01);
        }
      }
      ctx.strokeStyle = rgba(c.glow, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, gy - Hh * 0.35);
      for (let i = 0; i <= 12; i++) ctx.lineTo(x + (i / 12) * w, gy - Hh * 0.35 + Math.sin((i / 12) * Math.PI) * 8); ctx.stroke();
      [x, x + w].forEach((px) => { ctx.fillStyle = c.accent; ctx.fillRect(px - 3, gy - Hh * 0.42, 6, Hh * 0.42); drawStar(ctx, px, gy - Hh * 0.46, 7, 3, 4); ctx.fill(); });
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, n = 8, w = this.width;
      const i = Math.floor((u / w) * n);
      if (i >= 0 && i < n) once(o, 'step' + i, () => { o.data['lit' + i] = 1; if (g.snd.ctx && !g.snd.muted) g.snd.marimba(g.snd.note(g.snd.scale[Math.min(10, i + 2)]), g.snd.ctx.currentTime, 0.16, 0.4); g.fx.burst(g.hx, g.gy, 5, { color: [g.theme.obstacle.glow, '#ffffff'], type: 'spark', speed: [60, 180], angle: -Math.PI / 2, spread: 1, gravity: 200, size: [2, 4], life: [0.3, 0.6], additive: true }); });
      once(o, 'go', () => g.zoom(1.05, 1.5));
      if (u > w - 0.1 && u < w + 0.5) { p.y = Ease.arc(clamp((u - w + 0.1) / 0.6, 0, 1)) * 40; P.air(p, k); }
      if (u > w + 0.5) once(o, 'done', () => { sparkleBurst(g, g.hx, g.gy - Hh(g) * 0.6, g.theme.obstacle.glow, 20); g.snd.sparkle(); });
    },
  },
  // 12 ────────────────────────────────────────── Treasure Chest → open & celebrate
  {
    key: 'chest', name: 'Treasure Chest', gap: 0.5, width: 0.5, dist: 2.1, dur: 2.0, retry: 'bump',
    ease: (k) => (k < 0.56 ? 0 : Ease.inOut((k - 0.56) / 0.44)),
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, h = Hh * 0.34, c = g.theme.obstacle, lid = o.data.lid || 0, wob = Math.sin(g.t * 28) * (o.data.wobble || 0) * 0.08;
      ctx.save(); ctx.translate(x + w / 2, gy); ctx.rotate(wob);
      if (lid > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(0, -h, 0, 0, -h, Hh * 1.2); gl.addColorStop(0, `rgba(255,220,120,${0.6 * lid})`); gl.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = gl; ctx.fillRect(-Hh * 1.2, -h - Hh * 1.2, Hh * 2.4, Hh * 2.4);
        for (let i = -2; i <= 2; i++) { ctx.fillStyle = `rgba(255,236,170,${0.25 * lid})`; ctx.beginPath(); ctx.moveTo(-w * 0.3, -h); ctx.lineTo(i * Hh * 0.35 - Hh * 0.08, -h - Hh * 1.4); ctx.lineTo(i * Hh * 0.35 + Hh * 0.08, -h - Hh * 1.4); ctx.lineTo(w * 0.3, -h); ctx.fill(); }
        ctx.restore();
      }
      ctx.fillStyle = c.wood; ctx.fillRect(-w / 2, -h, w, h);
      ctx.fillStyle = shade(c.wood, -0.25); ctx.fillRect(-w / 2, -h * 0.55, w, h * 0.12);
      ctx.fillStyle = '#e0b040'; ctx.fillRect(-w / 2, -h, w * 0.08, h); ctx.fillRect(w / 2 - w * 0.08, -h, w * 0.08, h); ctx.fillRect(-w * 0.07, -h * 0.65, w * 0.14, h * 0.25);
      if (lid > 0) { ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.ellipse(0, -h, w * 0.42, h * 0.18, 0, Math.PI, TAU); ctx.fill(); }
      ctx.save(); ctx.translate(-w / 2, -h); ctx.rotate(-lid * 1.9);
      ctx.fillStyle = shade(c.wood, 0.1); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.quadraticCurveTo(w, -h * 0.75, w / 2, -h * 0.75); ctx.quadraticCurveTo(0, -h * 0.75, 0, 0); ctx.fill();
      ctx.fillStyle = '#e0b040'; ctx.fillRect(0, -h * 0.5, w * 0.08, h * 0.5); ctx.fillRect(w - w * 0.08, -h * 0.5, w * 0.08, h * 0.5);
      ctx.restore(); ctx.restore();
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.12) { P.crouch(p, k / 0.12); p.armL = 0.9; p.armR = 0.7; return; }
      if (k < 0.3) {
        o.data.lid = Ease.outBack(seg(k, 0.12, 0.3)); p.armL = 1.6; p.armR = 1.3; p.eyes = 'wide'; p.mouth = 'o';
        once(o, 'open', () => {
          const cx = g.hx + (rel + this.width / 2) * Hh(g), cy = g.gy - 0.4 * Hh(g);
          g.snd.coin(7); g.fx.flare(cx, cy, '#ffd34a', Hh(g) * 1.8, 0.7);
          g.fx.burst(cx, cy, 26, { color: ['#ffd34a', '#ffe680'], type: 'coin', speed: [180, 420], angle: -Math.PI / 2, spread: 0.7, gravity: 800, size: [4, 7], life: [0.8, 1.3] });
          g.fx.burst(cx, cy, 10, { color: ['#ff5a8a', '#5affc0', '#6c8cff', '#ffb347'], type: 'gem', speed: [150, 360], angle: -Math.PI / 2, spread: 0.6, gravity: 700, size: [5, 8], life: [0.9, 1.3] });
          g.hitstop(60); g.zoom(1.14, 1.2);
        });
        return;
      }
      if (k < 0.56) { const f = seg(k, 0.3, 0.56); p.y = Ease.arc(f) * 45; p.armL = 2.8; p.armR = -2.8; p.elbowL = 0.1; p.elbowR = 0.1; p.eyes = 'happy'; p.mouth = 'open'; once(o, 'yay', () => g.fx.text(g.hx, g.gy - 1.6 * Hh(g), '✨ Treasure! ✨', { color: '#ffe680', size: 24 })); return; }
      const f = seg(k, 0.6, 0.85);
      if (k < 0.85) { p.y = Ease.arc(f) * 55; P.air(p, f); } else { P.land(p, seg(k, 0.85, 1)); once(o, 'land', () => landFX(g, 0.5)); }
    },
  },
  // 13 ────────────────────────────────────────── Dune Ramp → sandboard trick
  {
    key: 'ramp', name: 'Jump Ramp', gap: 0.35, width: 1.1, dist: 3.0, dur: 1.5, retry: 'bump',
    draw(ctx, o, x, gy, Hh, g) {
      const w = this.width * Hh, h = Hh * 0.5, c = g.world.biome.ground.color;
      const gr = ctx.createLinearGradient(x, gy - h, x, gy); gr.addColorStop(0, shade(c, 0.12)); gr.addColorStop(1, shade(c, -0.12));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - Hh * 0.1, gy + 2); ctx.quadraticCurveTo(x + w * 0.7, gy, x + w, gy - h); ctx.lineTo(x + w + Hh * 0.08, gy - h + 4); ctx.quadraticCurveTo(x + w * 1.05, gy - h * 0.4, x + w + Hh * 0.25, gy + 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(c, 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - Hh * 0.1, gy + 1); ctx.quadraticCurveTo(x + w * 0.7, gy - 1, x + w, gy - h); ctx.stroke();
      ctx.fillStyle = g.theme.obstacle.cloth; ctx.fillRect(x + w + 2, gy - h - Hh * 0.45, 3, Hh * 0.45);
      ctx.beginPath(); ctx.moveTo(x + w + 5, gy - h - Hh * 0.45); ctx.lineTo(x + w + 5 + Hh * 0.2 + Math.sin(g.t * 6) * 3, gy - h - Hh * 0.38); ctx.lineTo(x + w + 5, gy - h - Hh * 0.3); ctx.fill();
    },
    stunt(p, k, rel, o, g) {
      const u = -rel, w = this.width, h = 50;
      p.board = { color: g.theme.hero.wrap, rot: 0 };
      if (u < 0) { p.legL = 0.4; p.legR = -0.3; p.kneeL = 0.6; p.kneeR = 0.5; p.armL = 1.2; p.armR = -1.2; return; }
      if (u < w) {
        const f = u / w, slope = Math.atan(2 * f * h / (w * 100));
        p.y = f * f * h; p.rot = -slope * 1.5; p.board.rot = 0; p.legL = 0.4; p.legR = -0.3; p.kneeL = 0.7; p.kneeR = 0.6; p.armL = 1.5; p.armR = -1.3;
        once(o, 'go', () => { g.snd.whoosh(0.5); g.zoom(1.08, 1.3); });
        if (Math.random() < 0.6) dust(g, g.hx - 0.3 * Hh(g), g.gy - (p.y / 100) * Hh(g), 1);
        return;
      }
      const f = clamp((u - w) / 1.5, 0, 1);
      if (f < 1) {
        p.y = h + Ease.arc(f) * 70 - f * h; p.rot = -0.6 * (1 - f) - Ease.inOut(f) * TAU; P.tuck(p); p.armL = 2.6; p.armR = -2.4;
        once(o, 'air', () => { g.snd.whoosh(0.6); g.tilt(-0.04); });
        if (f > 0.5) once(o, 'trick', () => { g.fx.text(g.hx, g.gy - 2.2 * Hh(g), '360°!', { color: '#fff', size: 26 }); sparkleBurst(g, g.hx, g.gy - 1.6 * Hh(g), g.theme.obstacle.glow, 14); });
      } else { p.rot = 0; P.land(p, seg(k, 0.9, 1)); once(o, 'land', () => landFX(g, 0.8)); }
    },
  },
  // 14 ────────────────────────────────────────── Star Gate → teleport
  {
    key: 'portal', name: 'Star Gate', gap: 0.6, width: 0.6, dist: 3.8, dur: 1.5, retry: 'bump',
    ease: (k) => (k < 0.38 ? Ease.inOut(k / 0.38) * 0.17 : k < 0.6 ? 0.17 + Ease.inOut((k - 0.38) / 0.22) * 0.83 : 1),
    draw(ctx, o, x, gy, Hh, g) {
      const cx = x + this.width * Hh / 2, open = o.data.close != null ? 1 - o.data.close : 1;
      this.drawGate(ctx, cx, gy - Hh * 0.6, Hh, g, open);
    },
    drawGate(ctx, cx, cy, Hh, g, open) {
      if (open <= 0.01) return;
      const c = g.theme.obstacle, t = g.t, rx = Hh * 0.34 * open, ry = Hh * 0.6 * open;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, ry * 1.3); gr.addColorStop(0, rgba('#ffffff', 0.8)); gr.addColorStop(0.35, rgba(c.glow, 0.6)); gr.addColorStop(1, rgba(c.accent, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.3, ry * 1.3, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(i % 2 ? c.accent : c.glow, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx * (1 - i * 0.18), ry * (1 - i * 0.18), 0, t * (2 + i) + i, t * (2 + i) + i + Math.PI * 1.3); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = '#c8963e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffe680'; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t; drawStar(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 4, 1.8, 4); ctx.fill(); }
    },
    stunt(p, k, rel, o, g) {
      if (k < 0.38) {
        const f = seg(k, 0.15, 0.38); p.scale = 1 - Ease.in(f); p.rot = f * TAU; p.mouth = 'open'; p.eyes = 'happy';
        once(o, 'in', () => { g.snd.whoosh(0.5); g.zoom(1.1, 1.1); });
        return;
      }
      if (k < 0.62) { p.scale = 0.001; once(o, 'flash', () => { g.fx.screenFlash('#ffffff', 0.55); g.snd.sparkle(); }); return; }
      once(o, 'out', () => { o.data.exit = 1; g.fx.flare(g.hx, g.gy - 0.6 * Hh(g), g.theme.obstacle.glow, Hh(g) * 1.8, 0.6); sparkleBurst(g, g.hx, g.gy - 0.6 * Hh(g), g.theme.obstacle.glow, 26); g.fx.ring(g.hx, g.gy - 0.6 * Hh(g), g.theme.obstacle.glow, Hh(g) * 1.4, 6, 0.6); g.shake(4); });
      const f = seg(k, 0.62, 0.85); p.scale = Ease.outBack(f); p.rot = -(1 - f) * TAU; p.y = Ease.arc(f) * 30; P.air(p, f);
      o.data.exitOpen = 1 - seg(k, 0.82, 1);
      if (k > 0.86) { p.scale = 1; P.land(p, seg(k, 0.86, 1)); once(o, 'land', () => landFX(g, 0.5)); }
    },
    drawExit(ctx, g, Hh) { if (g.obs.data.exit) this.drawGate(ctx, g.hx, g.gy - Hh * 0.6, Hh, g, g.obs.data.exitOpen ?? 1); },
  },
];

/** Hero height helper usable inside obstacle code. */
function Hh(g) { return g.Hh; }

/* ============================================================ retry stumbles */
const RETRY = {
  /** Soft bump: trot forward, boop the obstacle, wobble, sit, bounce back up with a smile. */
  bump(p, k, o, g) {
    if (k < 0.25) { const f = k / 0.25; p.x = Ease.inOut(f) * 22; p.legL = Math.sin(f * 14) * 0.6; p.legR = -p.legL; p.kneeL = 0.3; p.kneeR = 0.3; p.armL = -p.legL; p.armR = p.legL; return; }
    if (k < 0.45) {
      once(o, 'boop', () => { o.data.wobble = 1; g.snd.retry(); g.fx.burst(g.hx + 0.25 * g.Hh, g.gy - 0.55 * g.Hh, 6, { color: ['#ffffff', '#ffe680'], type: 'star', speed: [60, 160], gravity: 120, size: [3, 5], life: [0.5, 0.9] }); g.shake(2); });
      const f = (k - 0.25) / 0.2; p.x = 22 - Ease.out(f) * 34; p.y = Ease.arc(f) * 14; p.rot = -0.25 * Ease.arc(f); p.eyes = 'wide'; p.mouth = 'o'; P.balance(p, g.t);
      return;
    }
    if (k < 0.72) { const f = (k - 0.45) / 0.27; p.x = -12; p.y = -14 * Ease.out(Math.min(1, f * 3)); p.legL = 1.4; p.legR = 1.2; p.kneeL = 1.6; p.kneeR = 1.5; p.armL = 0.8; p.armR = 0.6; p.eyes = 'dizzy'; p.mouth = 'o'; p.headTilt = Math.sin(g.t * 8) * 0.12; return; }
    const f = (k - 0.72) / 0.28; p.x = -12 * (1 - Ease.inOut(f)); p.y = Ease.arc(f) * 10; p.armL = f > 0.4 ? 2.7 : 1.2; p.armR = -0.3; p.elbowL = 0.6; p.eyes = 'happy'; p.mouth = 'smile';
    if (f > 0.4) once(o, 'cheer', () => { o.data.wobble = 0; });
  },
  /** Teeter at the edge: wind-milling arms, a little hop back, then a determined nod. */
  teeter(p, k, o, g) {
    if (k < 0.2) { const f = k / 0.2; p.x = Ease.inOut(f) * 28; p.legL = Math.sin(f * 12) * 0.5; p.legR = -p.legL; return; }
    if (k < 0.62) {
      once(o, 'wobble', () => { g.snd.retry(); g.fx.text(g.hx + 0.2 * g.Hh, g.gy - 1.55 * g.Hh, 'Whoa!', { color: '#ffffff', size: 20, dur: 1 }); });
      const f = (k - 0.2) / 0.42; p.x = 28; p.rot = Math.sin(f * Math.PI * 4) * 0.22 * (1 - f * 0.4); P.balance(p, g.t); p.legL = 0.15; p.legR = -0.45; p.kneeR = 0.4; p.eyes = 'wide'; p.mouth = 'o';
      return;
    }
    const f = (k - 0.62) / 0.38; p.x = 28 * (1 - Ease.inOut(f)); p.y = Ease.arc(Math.min(1, f * 1.6)) * 16; p.rot = 0;
    p.armL = f > 0.5 ? 1.4 : 0.6; p.armR = -0.4; p.headTilt = f > 0.6 ? Math.sin(g.t * 10) * 0.08 : 0; p.eyes = f > 0.6 ? 'happy' : 'open'; p.mouth = 'smile';
  },
};
