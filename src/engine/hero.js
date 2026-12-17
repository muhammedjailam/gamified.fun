/* =============================================================================
 *  Hero — a procedural, skeletal storybook explorer (vector fallback for the
 *  optional gpt-image-1 sprites).  Companion — unlockable pet at a 3+ streak.
 * ============================================================================= */

const POSE_KEYS = ['x', 'y', 'rot', 'sx', 'sy', 'legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowL', 'elbowR', 'lean', 'headTilt'];
const basePose = () => ({ x: 0, y: 0, rot: 0, sx: 1, sy: 1, legL: 0, legR: 0, kneeL: 0, kneeR: 0, armL: 0.15, armR: -0.15, elbowL: 0.2, elbowR: 0.2, lean: 0, headTilt: 0, eyes: 'open', mouth: 'smile', board: null, alpha: 1, scale: 1 });

/* ---------------------------------------------------------------- cut-out rig
 * Optional AI-generated cut-out parts (tools/make-rig.mjs → process_rig.py →
 * embedded by build.mjs as window.RIG). Each limb is a separate image that
 * hangs from its joint, so the same skeletal poses drive every stunt.        */
const RIG_HERO = ['head_neutral', 'head_blink', 'head_joy', 'head_surprise', 'torso', 'upper_arm', 'forearm', 'thigh', 'shin', 'upper_arm_b', 'forearm_b', 'thigh_b', 'shin_b'];
function loadRig(def) {
  const rig = { parts: {}, hero: false, pet: false, meta: (def && def.meta) || {} };
  if (!def || !def.parts) return rig;
  const names = Object.keys(def.parts);
  const check = () => {
    rig.hero = RIG_HERO.every((k) => rig.parts[k]);
    rig.pet = !!rig.parts.pet_body;
  };
  names.forEach((k) => {
    const m = def.parts[k], img = new Image();
    img.onload = () => { rig.parts[k] = Object.assign({ img }, m); check(); };
    img.onerror = () => {};
    img.src = m.src;
  });
  return rig;
}
const RIG = loadRig(window.RIG);

/* ---------------------------------------------------------- sprite sequences
 * AI-generated whole-body animation strips (tools/make-sprites.mjs →
 * process_sprites.py → embedded by build.mjs as window.SPRITES). Each strip is
 * a row of equal cells with the feet at the bottom centre. When the walk strip
 * is loaded these replace the cut-out rig; stunts still move, turn and squash
 * the whole sprite through the pose, and pick the frame that matches it.     */
const SHEETS = (() => {
  const def = window.SPRITES, set = { anims: {}, standH: (def && def.standH) || 256, ready: false };
  if (!def || !def.anims) return set;
  Object.entries(def.anims).forEach(([k, m]) => {
    const img = new Image();
    img.onload = () => { set.anims[k] = Object.assign({ img }, m); set.ready = !!set.anims.walk; };
    img.src = m.src;
  });
  return set;
})();
/** Standing sprite height in pose units (100 = Hh), matching the rig's proportions. */
const SHEET_STAND = 110;
/** Rig skeleton (units: 1/100 hero height, feet at y = 0). */
/**
 * Rig proportions (units: Hh/100, feet at 0, up is negative). Built per character from
 * where its torso sprite sits on its full-body reference (rig meta.body, measured by
 * tools/process_rig.py), so every hero keeps the proportions of its own concept art.
 */
const RG = (() => {
  const T = 110, P = (window.RIG && window.RIG.parts) || {}, body = (window.RIG && window.RIG.meta && window.RIG.meta.body) || { top: 0.25, h: 0.46, leg: 0.08 };
  const tor = P.torso || { hy: 0.45, sy: 0.13 };
  const neckY = -(1 - body.top) * T, torsoH = body.h * T, sashY = neckY + tor.hy * torsoH, hemY = neckY + torsoH;
  const hipY = sashY + (hemY - sashY) * 0.25, legLen = -hipY;
  const shY = neckY + tor.sy * torsoH, arm = (hemY - shY) * 0.98;
  const leg = body.leg * T;
  return { T, sx: body.sx || 1, neckY, torsoH, sashY, hemY, hipY, thigh: legLen * 0.47, shin: legLen * 0.53, upper: arm * 0.45, fore: arm * 0.55,
    w: { thigh: leg * 1.15, shin: leg * 1.05, upper_arm: leg * 0.92, forearm: leg * 0.84 } };
})();

class Hero {
  constructor(theme, sprites) {
    this.theme = theme; this.sprites = sprites;
    this.c = Object.assign({ skin: '#e9b48a', hair: '#3a2418' }, theme.hero);
    this.state = 'run'; this.t = 0; this.phase = 0; this.stateT = 0;
    this.pose = basePose(); this.target = basePose();
    this.stunt = null;              // function(pose, t) supplied by an obstacle choreography
    this.blinkT = 2; this.blink = 0; this.scarf = Array.from({ length: 7 }, () => ({ x: 0, y: 0 }));
    this.afterimages = []; this.trail = false; this.speedFx = 0;
    this.anim = { a: 'idle', t: 0 }; this.prevY = 0; this.prevLeg = 0; this.airT = 9;
    this.walkF = 0; this.pace = 1;   // sprite walk clock (frames) and speed relative to the normal pace
  }
  /** Choose the sprite-strip frame that matches the current pose. */
  pickFrame(dt) {
    const p = this.pose, st = this.state, A = SHEETS.anims;
    const vy = dt > 0 ? (p.y - this.prevY) / dt : 0, legV = dt > 0 ? Math.abs(p.legL - this.prevLeg) / dt : 0;
    this.prevY = p.y; this.prevLeg = p.legL;
    const air = p.y > 6;
    this.airT = air ? 0 : this.airT + dt;
    let a = 'idle', i = null;
    if (st === 'sit' || p.eyes === 'dizzy') a = 'sit';
    else if (p.eyes === 'wide') a = 'wobble';
    else if (p.kneeL > 1.7 && p.legL > 1.2) { a = 'jump'; i = 8; }                     // tucked (flips, rolls)
    else if (air && (st === 'stunt' || this.stunt)) { a = 'jump'; i = vy > 160 ? 4 : vy > 50 ? 5 : vy > -50 ? 7 : vy > -160 ? 10 : 12; }
    else if (!air && p.sy < 0.95) { a = 'jump'; i = this.airT < 0.5 ? 14 : 2; }       // crouch / landing squash
    else if (st === 'celebrate' || st === 'wave' || (p.armL > 2 && (p.eyes === 'happy' || p.mouth === 'open'))) a = 'cheer';
    else if ((st === 'run' && !this.stunt) || legV > 2) a = 'walk';
    if (!A[a]) a = A.idle ? 'idle' : 'walk';
    if (this.anim.a !== a) this.anim = { a, t: 0 }; else this.anim.t += dt;
    const S = A[a];
    if (i == null) {
      if (a === 'walk' && st === 'run' && !this.stunt) {
        // one cycle (two steps) per second at the normal pace, a little quicker when hurrying; same on every screen size
        this.walkF += dt * S.fps * clamp(Math.sqrt(this.pace), 0.7, 1.35);
        i = Math.floor(this.walkF);
      }
      else if (a === 'sit') { const f = Math.floor(this.anim.t * S.fps); i = f < 4 ? f : 4 + ((f - 4) % 8); }   // plop, then sway seated
      else { const f = Math.floor(this.anim.t * S.fps); i = S.loop ? f : Math.min(S.n - 1, f); }
    }
    p.frame = { a, i: ((i % S.n) + S.n) % S.n };
  }
  setState(s) { if (this.state !== s) { this.state = s; this.stateT = 0; } }
  /** Compute the target pose for the current state. */
  computeTarget(dt, runSpeed) {
    const p = basePose(), t = this.t, st = this.stateT;
    switch (this.state) {
      case 'run': {
        this.phase += dt * (7 + runSpeed * 0.02);
        const s = Math.sin(this.phase);
        p.legL = s * 0.85; p.legR = -s * 0.85; p.kneeL = Math.max(0, -s) * 1.3 + 0.15; p.kneeR = Math.max(0, s) * 1.3 + 0.15;
        p.armL = -s * 0.9; p.armR = s * 0.9; p.elbowL = 0.9; p.elbowR = 0.9;
        p.y = Math.abs(Math.cos(this.phase)) * 3.5; p.lean = 0.12; p.mouth = 'smile';
        break;
      }
      case 'idle': {
        p.y = Math.sin(t * 2.2) * 0.8; p.armL = 0.2 + Math.sin(t * 2.2) * 0.05; p.armR = -0.2; p.legL = 0.08; p.legR = -0.08;
        p.headTilt = Math.sin(t * 0.7) * 0.06; p.mouth = 'smile';
        break;
      }
      case 'ready': { // waiting at the obstacle, eager
        p.y = Math.abs(Math.sin(t * 3)) * 2; p.legL = 0.25; p.legR = -0.2; p.kneeL = 0.35; p.kneeR = 0.3;
        p.armL = 0.6; p.armR = -0.5; p.elbowL = 1.2; p.elbowR = 1.2; p.lean = 0.08; p.headTilt = -0.05 + Math.sin(t * 1.5) * 0.04;
        p.mouth = 'smile';
        break;
      }
      case 'celebrate': {
        const k = (st * 2.4) % 1, hop = Ease.arc(k);
        p.y = hop * 26; p.armL = 2.7 + Math.sin(t * 12) * 0.2; p.armR = -2.7 - Math.sin(t * 12) * 0.2; p.elbowL = 0.1; p.elbowR = 0.1;
        p.legL = hop * 0.5; p.legR = -hop * 0.3; p.kneeL = hop * 1.2; p.kneeR = hop * 0.9; p.eyes = 'happy'; p.mouth = 'open';
        p.sy = k < 0.08 || k > 0.92 ? 0.9 : 1.04; p.sx = 2 - p.sy;
        break;
      }
      case 'wave': {
        p.armR = -0.2; p.armL = 2.6 + Math.sin(t * 16) * 0.35; p.elbowL = 0.5 + Math.sin(t * 16) * 0.3;
        p.y = Ease.arc(Math.min(1, st * 2.2)) * 18; p.eyes = 'happy'; p.mouth = 'open'; p.headTilt = 0.1;
        break;
      }
      case 'sit': {
        p.y = -16; p.legL = 1.4; p.legR = 1.2; p.kneeL = 1.6; p.kneeR = 1.5; p.armL = 0.7; p.armR = 0.5; p.mouth = 'o'; p.eyes = 'dizzy';
        break;
      }
      default: break;
    }
    if (this.stunt) this.stunt(p, this);
    return p;
  }
  /** runSpeed: px/s of ground scroll; Hh: hero height in px (to read the speed in hero heights per second). */
  update(dt, runSpeed, Hh) {
    this.t += dt; this.stateT += dt;
    if (Hh > 0) this.pace = runSpeed / Hh / 2.5;   // 2.5 Hh/s is the normal approach speed
    const tgt = this.computeTarget(dt, runSpeed);
    const k = this.stunt ? 1 : 1 - Math.exp(-dt * 16);
    POSE_KEYS.forEach((key) => { this.pose[key] = lerp(this.pose[key], tgt[key], k); });
    ['eyes', 'mouth', 'board', 'alpha', 'scale'].forEach((key) => { this.pose[key] = tgt[key]; });
    // blinking
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = rand(2, 4.5); }
    this.blink = Math.max(0, this.blink - dt);
    if (SHEETS.ready) this.pickFrame(dt);
    // after-images during dashes
    if (this.trail) this.afterimages.push({ pose: { ...this.pose }, life: 0 });
    this.afterimages.forEach((a) => (a.life += dt));
    this.afterimages = this.afterimages.filter((a) => a.life < 0.22).slice(-6);
  }
  /** Draw at feet position (fx, fy) with size Hh. */
  draw(ctx, fx, fy, Hh, opts = {}) {
    const p = this.pose, s = Hh / 100;
    // shadow
    const air = Math.max(0, p.y);   // pose units: 100 = one hero height
    ctx.fillStyle = `rgba(0,0,0,${0.22 * Math.max(0.25, 1 - air * 0.007) * p.alpha})`;
    ctx.beginPath(); ctx.ellipse(fx + p.x * s, fy + 2, 22 * s * Math.max(0.4, 1 - air * 0.005) * p.scale, 5 * s, 0, 0, TAU); ctx.fill();
    // after-images
    this.afterimages.forEach((a) => {
      ctx.save(); ctx.globalAlpha = (1 - a.life / 0.22) * 0.35; this._drawBody(ctx, fx, fy, s, a.pose, true); ctx.restore();
    });
    ctx.save(); ctx.globalAlpha *= p.alpha;
    // Sprite override (OpenAI transparent PNG) if available
    const spriteName = opts.sprite;
    const sp = spriteName && this.sprites && this.sprites.get(spriteName);
    if (sp) {
      ctx.translate(fx + p.x * s, fy - p.y * s);
      ctx.rotate(p.rot); ctx.scale(p.sx * p.scale, p.sy * p.scale);
      const h = Hh * 1.12, w = (sp.width / sp.height) * h;
      ctx.drawImage(sp, -w / 2, -h, w, h);
    } else this._drawBody(ctx, fx, fy, s, p, false);
    ctx.restore();
  }
  _limb(ctx, x, y, a1, l1, a2, l2, w, color, endColor, endR) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey); ctx.stroke();
    if (endColor) { ctx.fillStyle = endColor; ctx.beginPath(); ctx.arc(ex, ey, endR, 0, TAU); ctx.fill(); }
    return [ex, ey];
  }
  _drawBody(ctx, fx, fy, s, p, ghost) {
    const c = this.c, t = this.t;
    ctx.save();
    ctx.translate(fx + p.x * s, fy - p.y * s);
    // rotate around the body centre
    ctx.translate(0, -48 * s); ctx.rotate(p.rot); ctx.scale(p.sx * p.scale, p.sy * p.scale); ctx.translate(0, 48 * s);
    if (ghost) { ctx.globalCompositeOperation = 'lighter'; }
    const hipY = -40 * s, shY = -70 * s;
    ctx.rotate(p.lean);
    // board (surf / sand board) under the feet
    if (p.board) {
      ctx.save(); ctx.translate(0, 2 * s); ctx.rotate(p.board.rot || 0);
      ctx.fillStyle = p.board.color || '#ffb347'; ctx.beginPath(); ctx.ellipse(0, 0, 34 * s, 5 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-26 * s, -1.5 * s, 52 * s, 1.5 * s); ctx.restore();
    }
    if (SHEETS.ready && p.frame) { this._drawSheet(ctx, s, p); ctx.restore(); return; }
    if (RIG.hero) { this._drawRig(ctx, s, p); ctx.restore(); return; }
    // scarf / headwrap tail (behind)
    const headX = 2 * s, headY = -86 * s;
    const sway = (this.state === 'run' || this.stunt ? 1 : 0.35);
    ctx.strokeStyle = shade(c.wrap, -0.1); ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(headX - 12 * s, headY - 2 * s);
    for (let i = 1; i <= 5; i++) ctx.lineTo(headX - 12 * s - i * 7 * s * (0.6 + sway * 0.5), headY - 2 * s + Math.sin(t * 9 - i * 0.9) * i * 1.6 * s * sway + i * 2.2 * s * (1 - sway));
    ctx.stroke();
    // back arm & leg
    const skinD = shade(c.skin, -0.12);
    this._limb(ctx, -3 * s, shY + 4 * s, p.armR, 15 * s, p.armR + p.elbowR, 14 * s, 7.5 * s, shade(c.tunic, -0.2), skinD, 4.4 * s);
    const footR = this._limb(ctx, -3 * s, hipY, p.legR, 21 * s, p.legR - p.kneeR, 20 * s, 9.5 * s, shade(c.pants, -0.15), null, 0);
    this._boot(ctx, footR[0], footR[1], p.legR - p.kneeR, s, shade(c.boots, -0.15));
    // body (tunic)
    ctx.fillStyle = c.tunic;
    ctx.beginPath();
    ctx.moveTo(-11 * s, shY); ctx.quadraticCurveTo(0, shY - 5 * s, 11 * s, shY);
    ctx.lineTo(15 * s, hipY + 6 * s); ctx.quadraticCurveTo(0, hipY + 10 * s, -15 * s, hipY + 6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(c.tunic, 0.15); ctx.beginPath(); ctx.moveTo(4 * s, shY); ctx.lineTo(9 * s, shY); ctx.lineTo(13 * s, hipY + 6 * s); ctx.lineTo(8 * s, hipY + 7 * s); ctx.closePath(); ctx.fill();
    // sash
    ctx.fillStyle = c.sash; ctx.fillRect(-14.5 * s, hipY - 1 * s, 29 * s, 6 * s);
    ctx.fillStyle = shade(c.sash, -0.2); ctx.beginPath(); ctx.moveTo(-10 * s, hipY + 4 * s); ctx.lineTo(-14 * s, hipY + 14 * s + Math.sin(t * 8) * 1.5 * s); ctx.lineTo(-8 * s, hipY + 13 * s); ctx.closePath(); ctx.fill();
    // collar trim
    ctx.strokeStyle = c.sash; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(-6 * s, shY - 1 * s); ctx.lineTo(1 * s, shY + 8 * s); ctx.lineTo(7 * s, shY - 1 * s); ctx.stroke();
    // front leg
    const footL = this._limb(ctx, 3 * s, hipY, p.legL, 21 * s, p.legL - p.kneeL, 20 * s, 9.5 * s, c.pants, null, 0);
    this._boot(ctx, footL[0], footL[1], p.legL - p.kneeL, s, c.boots);
    // head
    ctx.save(); ctx.translate(headX, headY); ctx.rotate(p.headTilt);
    ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(0, 0, 17 * s, 0, TAU); ctx.fill();
    // ear
    ctx.fillStyle = shade(c.skin, -0.06); ctx.beginPath(); ctx.ellipse(-7 * s, 3 * s, 3.2 * s, 4.2 * s, 0, 0, TAU); ctx.fill();
    // headwrap
    ctx.fillStyle = c.wrap;
    ctx.beginPath(); ctx.arc(0, -1 * s, 18 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(10 * s, -6 * s, -2 * s, -5 * s); ctx.quadraticCurveTo(-14 * s, -4 * s, -18 * s, -1 * s); ctx.fill();
    ctx.strokeStyle = shade(c.wrap, -0.18); ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.arc(0, 2 * s, 15 * s, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 6 * s, 15 * s, Math.PI * 1.2, Math.PI * 1.65); ctx.stroke();
    ctx.fillStyle = shade(c.wrap, -0.1); ctx.beginPath(); ctx.arc(-13 * s, -6 * s, 4.5 * s, 0, TAU); ctx.fill();   // knot
    ctx.fillStyle = c.sash; ctx.beginPath(); ctx.arc(7 * s, -12 * s, 2.4 * s, 0, TAU); ctx.fill();              // jewel
    // face
    this._face(ctx, s, p);
    ctx.restore();
    // front arm + prop
    const hand = this._limb(ctx, 3 * s, shY + 4 * s, p.armL, 15 * s, p.armL + p.elbowL, 14 * s, 7.5 * s, c.tunic, c.skin, 4.6 * s);
    this._prop(ctx, hand[0], hand[1], s, c.prop);
    ctx.restore();
  }
  /** Draw the current sprite-strip frame with its feet at the origin. */
  _drawSheet(ctx, s, p) {
    const S = SHEETS.anims[p.frame.a], k = (SHEET_STAND * s) / SHEETS.standH;
    // the walk frames carry their own stride and posture: undo the run lean and
    // the seated drop the vector poses use (the sit frames already sit on the ground)
    if (p.frame.a === 'walk') ctx.rotate(-p.lean * 0.7);
    if (p.frame.a === 'sit' && p.y < 0) ctx.translate(0, p.y * s);
    ctx.drawImage(S.img, p.frame.i * S.w, 0, S.w, S.h, (-S.w / 2) * k, -S.h * k, S.w * k, S.h * k);
  }
  /** Draw one hanging cut-out segment from joint (x, y) at angle a; returns the next joint. */
  _seg(ctx, name, x, y, a, len, s) {
    const m = RIG.parts[name];
    const jy = m.jy * m.h, span = m.h - 2 * jy;            // px between the two joint centres
    const k = (len * s) / span, w = this._w(name, m, k, s), h = m.h * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
    ctx.drawImage(m.img, -m.jx * w, -jy * k, w, h);
    ctx.restore();
    return [x + Math.sin(a) * len * s, y + Math.cos(a) * len * s];
  }
  /** Shin/forearm end pieces are measured from the joint to their far tip. */
  _tip(ctx, name, x, y, a, len, s) {
    const m = RIG.parts[name];
    const jy = m.jy * m.h, k = (len * s) / (m.h - jy), w = this._w(name, m, k, s);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
    ctx.drawImage(m.img, -m.jx * w, -jy * k, w, m.h * k);
    ctx.restore();
  }
  /** Drawn width of a limb sprite so its sleeve/trouser is as thick as the reference art. */
  _w(name, m, k, s) {
    const uni = m.w * k, tgt = RG.w[name.replace('_b', '')];
    if (!tgt || !m.bw) return uni;
    return clamp((tgt * s) / m.bw, uni * 0.7, uni * 1.45);
  }
  _drawRig(ctx, s, p) {
    const P = RIG.parts, T = P.torso;
    // torso: top (neck) at RG.neckY, height from the reference fit
    const tk = (RG.torsoH * s) / T.h, tw = T.w * tk * RG.sx, th = T.h * tk;   // RG.sx: tunic width as on the reference
    const tx = 2 * s - T.nx * tw, ty = RG.neckY * s;
    const shX = tx + T.sx * tw, shY = ty + T.sy * th, hipY = RG.hipY * s;
    const hx = T.hx != null ? tx + T.hx * tw : 0;          // legs hang under the torso's hip centre
    // tail (animals) — behind everything, swaying with the run
    if (P.tail) {
      const Tl = P.tail, tlk = ((RIG.meta.tailW || 34) * s) / Tl.w, tlw = Tl.w * tlk, tlh = Tl.h * tlk;
      const sway = Math.sin(this.t * (this.state === 'run' ? 11 : 4)) * (this.state === 'run' ? 0.22 : 0.1);
      ctx.save(); ctx.translate(tx + tw * 0.2, hipY + 2 * s); ctx.rotate(-0.35 + sway);
      ctx.drawImage(Tl.img, -Tl.px * tlw, -Tl.py * tlh, tlw, tlh);
      ctx.restore();
    }
    // back arm & back leg (darkened copies)
    const elbowB = this._seg(ctx, 'upper_arm_b', shX - 4 * s, shY, p.armR, RG.upper, s);
    const kneeB = this._seg(ctx, 'thigh_b', hx - 3 * s, hipY, p.legR, RG.thigh, s);
    this._tip(ctx, 'shin_b', kneeB[0], kneeB[1], p.legR - p.kneeR, RG.shin, s);
    this._redraw(ctx, 'thigh_b', hx - 3 * s, hipY, p.legR, RG.thigh, s);
    this._tip(ctx, 'forearm_b', elbowB[0], elbowB[1], p.armR + p.elbowR, RG.fore, s);
    // front leg
    const knee = this._seg(ctx, 'thigh', hx + 3 * s, hipY, p.legL, RG.thigh, s);
    this._tip(ctx, 'shin', knee[0], knee[1], p.legL - p.kneeL, RG.shin, s);
    this._redraw(ctx, 'thigh', hx + 3 * s, hipY, p.legL, RG.thigh, s);
    // torso
    ctx.drawImage(T.img, tx, ty, tw, th);
    // front arm goes behind the head when it is raised high, so the face stays visible
    const armUp = Math.abs(p.armL) > 1.9;
    const frontArm = () => {
      const elbow = this._seg(ctx, 'upper_arm', shX, shY, p.armL, RG.upper, s);
      const fa = p.armL + p.elbowL;
      this._tip(ctx, 'forearm', elbow[0], elbow[1], fa, RG.fore, s);
      this._redraw(ctx, 'upper_arm', shX, shY, p.armL, RG.upper, s);
      return [elbow[0] + Math.sin(fa) * RG.fore * 0.78 * s, elbow[1] + Math.cos(fa) * RG.fore * 0.78 * s];
    };
    if (armUp) { const hd = frontArm(); this._prop(ctx, hd[0], hd[1], s, this.c.prop); }
    // head (expression swaps)
    const blink = this.blink > 0 && p.eyes === 'open';
    const hn = p.eyes === 'happy' || p.mouth === 'open' ? 'head_joy' : p.eyes === 'wide' || p.eyes === 'dizzy' || p.mouth === 'o' ? 'head_surprise' : blink ? 'head_blink' : 'head_neutral';
    const H = P[hn], headH = H.hf ? H.hf * RG.T : (RG.T + RG.neckY + 2) / H.ny, hk = (headH * s) / H.h, hw = H.w * hk, hh = H.h * hk;
    ctx.save(); ctx.translate(2 * s, (RG.neckY + 2) * s); ctx.rotate(p.headTilt + (this.state === 'run' ? Math.sin(this.phase * 2) * 0.03 : 0));
    ctx.drawImage(H.img, -H.nx * hw, -H.ny * hh, hw, hh);
    ctx.restore();
    // front arm + prop
    if (!armUp) { const hand = frontArm(); this._prop(ctx, hand[0], hand[1], s, this.c.prop); }
  }
  /** Re-draw an upper segment over its lower piece so the joint seam is hidden. */
  _redraw(ctx, name, x, y, a, len, s) { this._seg(ctx, name, x, y, a, len, s); }
  _boot(ctx, x, y, a, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-a * 0.6);
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(3 * s, 0, 7 * s, 4.2 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(col, 0.25); ctx.fillRect(-3 * s, -3 * s, 6 * s, 2 * s);
    ctx.restore();
  }
  _face(ctx, s, p) {
    const blink = this.blink > 0 && p.eyes === 'open';
    ctx.fillStyle = '#2a1a14'; ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
    const eyes = [[4 * s, 1 * s], [12 * s, 0.5 * s]];
    eyes.forEach(([ex, ey], i) => {
      if (p.eyes === 'happy' || blink) { ctx.beginPath(); ctx.arc(ex, ey + 1 * s, 2.8 * s, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else if (p.eyes === 'dizzy') { ctx.beginPath(); ctx.moveTo(ex - 2.2 * s, ey - 2.2 * s); ctx.lineTo(ex + 2.2 * s, ey + 2.2 * s); ctx.moveTo(ex + 2.2 * s, ey - 2.2 * s); ctx.lineTo(ex - 2.2 * s, ey + 2.2 * s); ctx.stroke(); }
      else {
        const big = p.eyes === 'wide' ? 1.25 : 1;
        ctx.beginPath(); ctx.ellipse(ex, ey, 2.7 * s * big * (i ? 0.9 : 1), 3.6 * s * big, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 0.8 * s, ey - 1.3 * s, 1.1 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#2a1a14';
      }
    });
    // brows
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(2 * s, -5 * s); ctx.lineTo(6 * s, -5.6 * s); ctx.moveTo(10 * s, -5.6 * s); ctx.lineTo(14 * s, -5 * s); ctx.stroke();
    // cheeks
    ctx.fillStyle = 'rgba(255,120,120,0.35)';
    ctx.beginPath(); ctx.ellipse(1.5 * s, 6 * s, 3 * s, 2 * s, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14 * s, 5.5 * s, 2.4 * s, 1.8 * s, 0, 0, TAU); ctx.fill();
    // mouth
    ctx.strokeStyle = '#7a2a1a'; ctx.fillStyle = '#7a2a1a'; ctx.lineWidth = 1.6 * s;
    if (p.mouth === 'open') { ctx.beginPath(); ctx.arc(9 * s, 7 * s, 3.4 * s, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff8a8a'; ctx.beginPath(); ctx.arc(9 * s, 9 * s, 1.6 * s, 0, Math.PI); ctx.fill(); }
    else if (p.mouth === 'o') { ctx.beginPath(); ctx.ellipse(9 * s, 8 * s, 1.8 * s, 2.3 * s, 0, 0, TAU); ctx.fill(); }
    else if (p.mouth === 'flat') { ctx.beginPath(); ctx.moveTo(6.5 * s, 8 * s); ctx.lineTo(11 * s, 8 * s); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(9 * s, 5.5 * s, 3.2 * s, 0.25 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  }
  _prop(ctx, x, y, s, kind) {
    const t = this.t;
    ctx.save(); ctx.translate(x, y);
    switch (kind) {
      case 'lantern': {
        ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 5 * s); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 11 * s, 0, 0, 11 * s, 22 * s); g.addColorStop(0, 'rgba(255,210,120,0.6)'); g.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = g; ctx.fillRect(-22 * s, -11 * s, 44 * s, 44 * s); ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#c8963e'; ctx.fillRect(-4.5 * s, 4 * s, 9 * s, 2 * s); ctx.fillRect(-4.5 * s, 16 * s, 9 * s, 2 * s);
        ctx.fillStyle = `rgba(255,${200 + Math.sin(t * 9) * 20},110,0.95)`; ctx.fillRect(-3.6 * s, 6 * s, 7.2 * s, 10 * s);
        break;
      }
      case 'book':
        ctx.rotate(-0.3); ctx.fillStyle = '#8e3b2a'; ctx.fillRect(-6 * s, -2 * s, 12 * s, 15 * s); ctx.fillStyle = '#fff6dc'; ctx.fillRect(-5 * s, -1 * s, 10 * s, 2 * s); ctx.fillStyle = '#ffd166'; ctx.fillRect(-2 * s, 4 * s, 4 * s, 4 * s); break;
      case 'flower':
        ctx.strokeStyle = '#2f8a4a'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, -12 * s); ctx.stroke();
        ctx.fillStyle = '#ff6f91'; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + t; ctx.beginPath(); ctx.arc(2 * s + Math.cos(a) * 3 * s, -14 * s + Math.sin(a) * 3 * s, 2.6 * s, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#ffd447'; ctx.beginPath(); ctx.arc(2 * s, -14 * s, 2 * s, 0, TAU); ctx.fill(); break;
      case 'pearl': case 'star': {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, -6 * s, 0, 0, -6 * s, 16 * s); g.addColorStop(0, kind === 'star' ? 'rgba(255,230,120,0.8)' : 'rgba(220,250,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(-16 * s, -22 * s, 32 * s, 32 * s); ctx.globalCompositeOperation = 'source-over';
        if (kind === 'star') { ctx.fillStyle = '#ffe066'; drawStar(ctx, 0, -6 * s, 6 * s, 2.6 * s, 5); ctx.fill(); }
        else { ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.arc(0, -5 * s, 4.5 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1.4 * s, -6.5 * s, 1.4 * s, 0, TAU); ctx.fill(); }
        break;
      }
      case 'telescope':
        ctx.rotate(-0.9); ctx.fillStyle = '#c8a24a'; ctx.fillRect(-2 * s, -16 * s, 5 * s, 20 * s); ctx.fillStyle = '#4b3fd1'; ctx.fillRect(-2.6 * s, -18 * s, 6.2 * s, 5 * s); break;
      case 'kite': {
        const kx = -34 * s + Math.sin(t * 1.3) * 5 * s, ky = -60 * s + Math.cos(t * 1.7) * 6 * s;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.8 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-10 * s, -30 * s, kx, ky); ctx.stroke();
        ctx.fillStyle = this.c.wrap; ctx.beginPath(); ctx.moveTo(kx, ky - 9 * s); ctx.lineTo(kx + 6 * s, ky); ctx.lineTo(kx, ky + 10 * s); ctx.lineTo(kx - 6 * s, ky); ctx.closePath(); ctx.fill();
        ctx.fillStyle = this.c.sash; ctx.beginPath(); ctx.moveTo(kx, ky - 9 * s); ctx.lineTo(kx + 6 * s, ky); ctx.lineTo(kx, ky); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = this.c.sash; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(kx, ky + 10 * s);
        for (let i = 1; i < 5; i++) ctx.lineTo(kx + Math.sin(t * 5 + i) * 3 * s + i * 2 * s, ky + 10 * s + i * 5 * s); ctx.stroke();
        break;
      }
      case 'feather':
        ctx.rotate(-0.5); ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.ellipse(0, -9 * s, 3.4 * s, 10 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, -11 * s, 1.6 * s, 6 * s, 0, 0, TAU); ctx.fill(); break;
      case 'map':
        ctx.rotate(-0.2); ctx.fillStyle = '#f4e2b0'; ctx.fillRect(-7 * s, -3 * s, 14 * s, 11 * s); ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1 * s; ctx.setLineDash([2 * s, 1.5 * s]); ctx.beginPath(); ctx.moveTo(-5 * s, 5 * s); ctx.quadraticCurveTo(0, -2 * s, 5 * s, 3 * s); ctx.stroke(); ctx.setLineDash([]); break;
      case 'compass':
        ctx.fillStyle = '#c8963e'; ctx.beginPath(); ctx.arc(0, 4 * s, 5.5 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#f8f4ea'; ctx.beginPath(); ctx.arc(0, 4 * s, 4 * s, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(0, 4 * s); ctx.rotate(Math.sin(t * 2) * 0.5); ctx.fillStyle = '#e94f37'; ctx.beginPath(); ctx.moveTo(0, -3.5 * s); ctx.lineTo(1.2 * s, 0); ctx.lineTo(-1.2 * s, 0); ctx.closePath(); ctx.fill(); ctx.restore(); break;
      default: break;
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- Companion pet
class Companion {
  constructor(def) {
    this.def = def; this.active = false; this.x = -100; this.y = -100; this.vx = 0; this.vy = 0;
    this.t = 0; this.mode = 'hidden'; this.loopT = 0; this.trail = []; this.energy = 1;
  }
  unlock(fromX, fromY) { this.active = true; this.mode = 'enter'; this.x = fromX; this.y = fromY; this.energy = 1; }
  flourish() { if (this.active) { this.loopT = 1; } }
  update(dt, tx, ty, resting) {
    this.t += dt;
    if (!this.active) return;
    this.energy = lerp(this.energy, resting ? 0.35 : 1, 1 - Math.exp(-dt * 2));
    let gx = tx, gy = ty;
    if (this.loopT > 0) {
      this.loopT = Math.max(0, this.loopT - dt * 0.9);
      const a = (1 - this.loopT) * TAU;
      gx = tx + Math.sin(a) * 60; gy = ty - 40 + Math.cos(a) * 45 - 45;
    } else {
      gx += Math.sin(this.t * 1.3) * 14 * this.energy; gy += Math.sin(this.t * 2.1) * 10 * this.energy + (1 - this.energy) * 40;
    }
    const k = this.loopT > 0 ? 9 : 4;
    this.vx = lerp(this.vx, (gx - this.x) * k, 1 - Math.exp(-dt * 8)); this.vy = lerp(this.vy, (gy - this.y) * k, 1 - Math.exp(-dt * 8));
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.def.kind === 'phoenix' || this.def.type === 'orb' || this.loopT > 0) {
      this.trail.push({ x: this.x, y: this.y, life: 0 });
    }
    this.trail.forEach((p) => (p.life += dt)); this.trail = this.trail.filter((p) => p.life < 0.5);
  }
  draw(ctx, s) {
    if (!this.active) return;
    const d = this.def, t = this.t, x = this.x, y = this.y, face = this.vx < -40 ? -1 : 1;
    // trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this.trail.forEach((p) => {
      const k = 1 - p.life / 0.5;
      ctx.fillStyle = rgba(d.type === 'orb' ? d.color : (d.kind === 'phoenix' ? '#ffb040' : '#ffffff'), 0.35 * k);
      ctx.beginPath(); ctx.arc(p.x, p.y, 5 * s * k, 0, TAU); ctx.fill();
    });
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
    const tilt = clamp(this.vy * 0.002, -0.5, 0.5); ctx.rotate(tilt);
    if (RIG.pet) this._rigPet(ctx, s, d, t);
    else if (d.type === 'bird') this._bird(ctx, s, d, t);
    else if (d.type === 'fish') this._fish(ctx, s, d, t);
    else this._orb(ctx, s, d, t);
    ctx.restore();
  }
  _rigPet(ctx, s, d, t) {
    const B = RIG.parts.pet_body, W = RIG.parts.pet_wing;
    const bh = 46 * s, bk = bh / B.h, bw = B.w * bk;
    const bob = d.type === 'bird' ? 0 : Math.sin(t * 3) * 3 * s;
    if (d.type === 'orb') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, 0, 0, 0, bh); g.addColorStop(0, rgba(d.color, 0.45)); g.addColorStop(1, rgba(d.color, 0)); ctx.fillStyle = g; ctx.fillRect(-bh, -bh, bh * 2, bh * 2); ctx.restore(); }
    ctx.drawImage(B.img, -bw / 2, -bh / 2 + bob, bw, bh);
    if (W && d.type === 'bird') {
      const wk = (bw * 0.85) / W.w, ww = W.w * wk, wh = W.h * wk;
      const flap = -0.35 + Math.sin(t * (10 + 6 * this.energy)) * (0.45 + 0.35 * this.energy);
      ctx.save(); ctx.translate(-bw * 0.08, -bh * 0.08); ctx.rotate(-Math.PI * 0.62 + flap);
      ctx.drawImage(W.img, -W.px * ww, -W.py * wh, ww, wh);
      ctx.restore();
    }
  }
  _bird(ctx, s, d, t) {
    const k = d.kind, flap = Math.sin(t * (k === 'hummingbird' ? 40 : 11) * (0.6 + this.energy * 0.4));
    const body = d.color, wing = d.wing;
    const owl = k === 'owl' || k === 'snowyowl';
    // tail
    ctx.fillStyle = k === 'parrot' ? '#2a6ae0' : shade(wing, -0.05);
    ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.lineTo(-(k === 'parrot' || k === 'phoenix' ? 26 : 16) * s, (k === 'phoenix' ? -2 : 3) * s); ctx.lineTo(-14 * s, 6 * s); ctx.closePath(); ctx.fill();
    if (k === 'phoenix') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i ? '#ffd23f' : '#ff6a2a', 0.8); ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(-10 * s, 0); ctx.quadraticCurveTo(-24 * s, (-8 + i * 8) * s + Math.sin(t * 6 + i) * 3 * s, -36 * s, (-4 + i * 6) * s); ctx.stroke(); }
      ctx.restore();
    }
    // back wing
    ctx.fillStyle = shade(wing, -0.15);
    ctx.save(); ctx.translate(-1 * s, -2 * s); ctx.rotate(-0.4 - flap * 0.8); ctx.beginPath(); ctx.ellipse(-6 * s, -2 * s, 12 * s, 5 * s, -0.3, 0, TAU); ctx.fill(); ctx.restore();
    // body
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, (owl ? 10 : 11) * s, (owl ? 10 : 7.5) * s, 0, 0, TAU); ctx.fill();
    if (k === 'robin') { ctx.fillStyle = '#ff6a3a'; ctx.beginPath(); ctx.ellipse(4 * s, 3 * s, 5 * s, 4.5 * s, 0, 0, TAU); ctx.fill(); }
    if (k === 'snowyowl') { ctx.fillStyle = '#8a96a6'; [[-3, 2], [2, 5], [-1, -3], [4, 0]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a * s, b * s, 0.9 * s, 0, TAU); ctx.fill(); }); }
    // head
    const hx = owl ? 3 * s : 9 * s, hy = owl ? -8 * s : -5 * s;
    ctx.fillStyle = k === 'parrot' ? '#ffcf3a' : body; ctx.beginPath(); ctx.arc(hx, hy, (owl ? 7.5 : 5.5) * s, 0, TAU); ctx.fill();
    if (owl) { ctx.beginPath(); ctx.moveTo(hx - 6 * s, hy - 4 * s); ctx.lineTo(hx - 5 * s, hy - 10 * s); ctx.lineTo(hx - 2 * s, hy - 6 * s); ctx.fill(); ctx.beginPath(); ctx.moveTo(hx + 6 * s, hy - 4 * s); ctx.lineTo(hx + 5 * s, hy - 10 * s); ctx.lineTo(hx + 2 * s, hy - 6 * s); ctx.fill(); }
    if (k === 'phoenix' || k === 'eagle' || k === 'falcon') { ctx.fillStyle = k === 'phoenix' ? '#ffd23f' : shade(body, 0.3); ctx.beginPath(); ctx.moveTo(hx - 3 * s, hy - 4 * s); ctx.lineTo(hx - 6 * s, hy - 10 * s); ctx.lineTo(hx, hy - 5 * s); ctx.fill(); }
    // eye(s) & beak
    if (owl) {
      ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(hx - 2.6 * s, hy, 2.6 * s, 0, TAU); ctx.arc(hx + 2.8 * s, hy, 2.6 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(hx - 2.2 * s, hy, 1.3 * s, 0, TAU); ctx.arc(hx + 3.2 * s, hy, 1.3 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e0a030'; ctx.beginPath(); ctx.moveTo(hx, hy + 1.5 * s); ctx.lineTo(hx + 1.5 * s, hy + 4 * s); ctx.lineTo(hx - 1 * s, hy + 3 * s); ctx.fill();
    } else {
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(hx + 1.8 * s, hy - 1 * s, 1.3 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + 2.2 * s, hy - 1.5 * s, 0.5 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = k === 'parrot' ? '#2a2a2a' : '#f0a020';
      const bl = k === 'hummingbird' ? 11 : 5;
      ctx.beginPath(); ctx.moveTo(hx + 4 * s, hy - 1.5 * s); ctx.lineTo(hx + (4 + bl) * s, hy + (k === 'eagle' || k === 'falcon' || k === 'parrot' ? 1.5 : 0.5) * s); ctx.lineTo(hx + 4 * s, hy + 1.5 * s); ctx.fill();
    }
    // front wing
    ctx.fillStyle = wing;
    ctx.save(); ctx.translate(-1 * s, -2 * s); ctx.rotate(-0.2 - flap * 0.9);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8 * s, -14 * s, -18 * s, -6 * s); ctx.quadraticCurveTo(-10 * s, 0, 0, 3 * s); ctx.fill();
    ctx.fillStyle = shade(wing, 0.2); ctx.beginPath(); ctx.moveTo(-3 * s, -2 * s); ctx.quadraticCurveTo(-9 * s, -9 * s, -15 * s, -5 * s); ctx.quadraticCurveTo(-9 * s, -3 * s, -3 * s, 0); ctx.fill();
    ctx.restore();
  }
  _fish(ctx, s, d, t) {
    const sw = Math.sin(t * 6) * 0.25;
    if (d.kind === 'turtle') {
      const pad = Math.sin(t * 5);
      ctx.fillStyle = shade(d.color, 0.15);
      [[-6, 6, -0.6], [6, 6, 0.6]].forEach(([x, y, r], i) => { ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(r + (i ? pad : -pad) * 0.4); ctx.beginPath(); ctx.ellipse(0, 3 * s, 3 * s, 6 * s, 0, 0, TAU); ctx.fill(); ctx.restore(); });
      ctx.beginPath(); ctx.arc(14 * s, -1 * s, 5 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(16 * s, -2.5 * s, 1.1 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(d.color, -0.25); ctx.beginPath(); ctx.ellipse(0, 0, 13 * s, 9 * s, 0, Math.PI, TAU); ctx.ellipse(0, 0, 13 * s, 3 * s, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = shade(d.color, 0.25); ctx.lineWidth = 1.2 * s;
      ctx.beginPath(); ctx.moveTo(-6 * s, -1 * s); ctx.lineTo(-3 * s, -7 * s); ctx.lineTo(3 * s, -7 * s); ctx.lineTo(6 * s, -1 * s); ctx.stroke();
      return;
    }
    // dolphin
    ctx.save(); ctx.rotate(sw * 0.3);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.moveTo(18 * s, 0); ctx.quadraticCurveTo(10 * s, -9 * s, -6 * s, -6 * s); ctx.quadraticCurveTo(-16 * s, -3 * s, -20 * s, 0); ctx.quadraticCurveTo(-8 * s, 6 * s, 10 * s, 4 * s); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1 * s, -6 * s); ctx.lineTo(-6 * s, -13 * s); ctx.lineTo(-6 * s, -5 * s); ctx.fill();
    ctx.save(); ctx.translate(-20 * s, 0); ctx.rotate(sw); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-6 * s, -6 * s); ctx.lineTo(-3 * s, 0); ctx.lineTo(-6 * s, 6 * s); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = shade(d.color, 0.45); ctx.beginPath(); ctx.ellipse(4 * s, 2.5 * s, 9 * s, 2 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(11 * s, -1.5 * s, 1.1 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }
  _orb(ctx, s, d, t) {
    const pulse = 0.85 + Math.sin(t * 5) * 0.15;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 22 * s * pulse);
    g.addColorStop(0, rgba(d.color, 0.95)); g.addColorStop(0.35, rgba(d.color, 0.4)); g.addColorStop(1, rgba(d.color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 22 * s * pulse, 0, TAU); ctx.fill();
    if (d.kind === 'comet') { const tg = ctx.createLinearGradient(0, 0, -40 * s, 0); tg.addColorStop(0, rgba(d.color, 0.6)); tg.addColorStop(1, rgba(d.color, 0)); ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(0, -6 * s); ctx.lineTo(-40 * s, 0); ctx.lineTo(0, 6 * s); ctx.fill(); }
    ctx.restore();
    const flap = Math.sin(t * 20);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(-4 * s, -6 * s, 6 * s, 3 * s * Math.abs(flap) + 1, -0.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4 * s, -6 * s, 6 * s, 3 * s * Math.abs(flap) + 1, 0.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 5.5 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a4a'; ctx.beginPath(); ctx.arc(-1.8 * s, -0.5 * s, 0.9 * s, 0, TAU); ctx.arc(1.8 * s, -0.5 * s, 0.9 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a2a4a'; ctx.lineWidth = 0.8 * s; ctx.beginPath(); ctx.arc(0, 1 * s, 1.6 * s, 0.2, Math.PI - 0.2); ctx.stroke();
  }
}
