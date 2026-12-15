/* =============================================================================
 *  Core utilities · Web Audio sound engine · Sprite manager · Progress store
 * ============================================================================= */

// ---------------------------------------------------------------- math & colour
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const Ease = {
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  arc: (t) => 4 * t * (1 - t),           // 0 → 1 → 0 parabola
};
/** Seeded RNG (mulberry32) — used so parallax layers are stable per biome. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function mixHex(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
function shade(hex, amt) { return amt >= 0 ? mixHex(hex, '#ffffff', amt) : mixHex(hex, '#000000', -amt); }
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- Sound engine
/**
 * Zero-dependency Web Audio synth: warm marimba/harp chimes, gentle wooden
 * percussion, whooshes, shatters, splashes, coins and fanfares.
 * Optional recorded overrides: drop MP3s into ./audio/sfx/<name>.mp3
 * (see tools/generate-assets.mjs) and they replace the synth voices.
 */
class SoundEngine {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false; this.samples = {}; this.noiseBuf = null;
    this.scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];   // major pentatonic (semitones)
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp).connect(this.ctx.destination);
    // shared white-noise buffer
    const len = this.ctx.sampleRate * 1.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.loadSamples();
  }
  loadSamples() {
    // probe one file first so a game without recorded SFX makes a single request
    const probe = new Audio();
    probe.preload = 'auto';
    probe.oncanplaythrough = () => { this.samples.correct = probe; this._loadRest(); };
    probe.onerror = () => {};
    probe.src = 'audio/sfx/correct.mp3';
  }
  _loadRest() {
    ['retry', 'whoosh', 'fanfare', 'shatter', 'splash', 'coin', 'pop', 'land'].forEach((name) => {
      const a = new Audio();
      a.preload = 'auto';
      a.oncanplaythrough = () => { this.samples[name] = a; };
      a.onerror = () => {};
      a.src = `audio/sfx/${name}.mp3`;
    });
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02); }
  _sample(name, vol = 0.8) {
    const s = this.samples[name];
    if (!s || this.muted) return false;
    try { const c = s.cloneNode(); c.volume = vol; c.play().catch(() => {}); } catch (e) { return false; }
    return true;
  }
  _t() { return this.ctx.currentTime; }
  _env(node, t, a, peak, d, sustain = 0.0001) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(sustain, t + a + d);
  }
  /** Marimba-like strike: fundamental + bright 4th partial, quick decay. */
  marimba(freq, t, vol = 0.35, dur = 0.9) {
    const c = this.ctx;
    [[1, vol, dur], [3.99, vol * 0.28, dur * 0.25], [10.0, vol * 0.06, dur * 0.08]].forEach(([mul, v, d]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = freq * mul;
      this._env(g, t, 0.004, v, d);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + d + 0.05);
    });
  }
  /** Harp pluck: filtered triangle with soft attack. */
  harp(freq, t, vol = 0.22, dur = 1.4) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2.003;
    f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 8, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
    this._env(g, t, 0.01, vol, dur);
    o.connect(f); o2.connect(f); f.connect(g).connect(this.master);
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }
  noise(t, dur, { type = 'bandpass', f0 = 800, f1 = 800, q = 1, vol = 0.3, attack = 0.01 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    this._env(g, t, attack, vol, dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  note(semi, base = 523.25) { return base * Math.pow(2, semi / 12); }

  correct(streak = 0) {
    if (!this.ctx || this.muted) return;
    if (this._sample('correct', 0.7)) return;
    const t = this._t(), lift = Math.min(streak, 6);
    [0, 2, 4].forEach((k, i) => this.marimba(this.note(this.scale[k + (lift % 4)]), t + i * 0.085, 0.32));
    this.harp(this.note(this.scale[4 + (lift % 4)] + 12), t + 0.26, 0.16, 1.6);
  }
  retry() {
    if (!this.ctx || this.muted) return;
    if (this._sample('retry', 0.6)) return;
    const t = this._t();
    // two soft wooden "toks" then a gentle encouraging two-note motif
    [0, 0.13].forEach((dt, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(i ? 300 : 360, t + dt); o.frequency.exponentialRampToValueAtTime(140, t + dt + 0.12);
      this._env(g, t + dt, 0.003, 0.28, 0.16);
      o.connect(g).connect(this.master); o.start(t + dt); o.stop(t + dt + 0.2);
      this.noise(t + dt, 0.05, { type: 'bandpass', f0: 1800, f1: 900, q: 4, vol: 0.12, attack: 0.002 });
    });
    this.marimba(this.note(4, 392), t + 0.34, 0.16, 0.6);
    this.marimba(this.note(7, 392), t + 0.5, 0.18, 0.8);
  }
  whoosh(dur = 0.45, up = true) {
    if (!this.ctx || this.muted) return;
    if (this._sample('whoosh', 0.5)) return;
    this.noise(this._t(), dur, { type: 'bandpass', f0: up ? 300 : 2200, f1: up ? 2400 : 300, q: 1.2, vol: 0.22, attack: dur * 0.4 });
  }
  shatter() {
    if (!this.ctx || this.muted) return;
    if (this._sample('shatter', 0.7)) return;
    const t = this._t();
    this.noise(t, 0.35, { type: 'highpass', f0: 3000, f1: 6000, q: 0.7, vol: 0.3, attack: 0.002 });
    for (let i = 0; i < 6; i++) this.marimba(rand(1800, 4200), t + i * 0.03 + rand(0, 0.03), 0.06, 0.35);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
    this._env(g, t, 0.003, 0.4, 0.3); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.35);
  }
  splash() {
    if (!this.ctx || this.muted) return;
    if (this._sample('splash', 0.6)) return;
    const t = this._t();
    this.noise(t, 0.5, { type: 'lowpass', f0: 2500, f1: 400, q: 0.8, vol: 0.32, attack: 0.01 });
    this.noise(t + 0.06, 0.3, { type: 'bandpass', f0: 1200, f1: 3000, q: 2, vol: 0.12, attack: 0.01 });
  }
  land() {
    if (!this.ctx || this.muted) return;
    if (this._sample('land', 0.5)) return;
    const t = this._t(), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.18);
    this._env(g, t, 0.003, 0.35, 0.2); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.25);
    this.noise(t, 0.15, { type: 'lowpass', f0: 900, f1: 200, vol: 0.18, attack: 0.002 });
  }
  coin(n = 5) {
    if (!this.ctx || this.muted) return;
    if (this._sample('coin', 0.6)) return;
    const t = this._t();
    for (let i = 0; i < n; i++) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), tt = t + i * 0.07;
      o.type = 'square'; o.frequency.setValueAtTime(988, tt); o.frequency.setValueAtTime(1319, tt + 0.05);
      this._env(g, tt, 0.002, 0.06, 0.18); o.connect(g).connect(this.master); o.start(tt); o.stop(tt + 0.22);
    }
  }
  pop() {
    if (!this.ctx || this.muted) return;
    if (this._sample('pop', 0.5)) return;
    const t = this._t(), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(1200, t + 0.08);
    this._env(g, t, 0.003, 0.18, 0.12); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.15);
  }
  fanfare(level = 1) {
    if (!this.ctx || this.muted) return;
    if (this._sample('fanfare', 0.7)) return;
    const t = this._t(), base = 392;
    const chords = level >= 3 ? [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]] : [[0, 4, 7], [7, 11, 14], [12, 16, 19]];
    chords.forEach((ch, i) => ch.forEach((s) => {
      const tt = t + i * 0.16, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = base * Math.pow(2, s / 12);
      f.type = 'lowpass'; f.frequency.setValueAtTime(600, tt); f.frequency.exponentialRampToValueAtTime(3200, tt + 0.08); f.frequency.exponentialRampToValueAtTime(900, tt + 0.5);
      this._env(g, tt, 0.02, 0.07, i === chords.length - 1 ? 1.1 : 0.4);
      o.connect(f).connect(g).connect(this.master); o.start(tt); o.stop(tt + 1.3);
    }));
    chords[chords.length - 1].forEach((s, i) => this.harp(base * 2 * Math.pow(2, s / 12), t + chords.length * 0.16 + i * 0.05, 0.12, 1.8));
  }
  sparkle() {
    if (!this.ctx || this.muted) return;
    const t = this._t();
    for (let i = 0; i < 5; i++) this.marimba(this.note(this.scale[5 + i], 784), t + i * 0.05, 0.08, 0.5);
  }
  boing() {
    if (!this.ctx || this.muted) return;
    const t = this._t(), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(660, t + 0.12); o.frequency.exponentialRampToValueAtTime(330, t + 0.3);
    this._env(g, t, 0.005, 0.2, 0.3); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.35);
  }
}

// ---------------------------------------------------------------- Reading audio
/** Plays ElevenLabs-generated readings from ./audio/<lessonId>/<itemId>.mp3 when present. */
class ReadingAudio {
  constructor(lessonId) { this.lessonId = lessonId; this.available = null; this.cur = null; }
  probe(itemId, cb) {
    const a = new Audio();
    a.preload = 'auto';
    a.oncanplaythrough = () => { this.available = true; cb(true); };
    a.onerror = () => { this.available = false; cb(false); };
    a.src = `audio/${this.lessonId}/${itemId}.mp3`;
  }
  play(itemId) {
    try {
      if (this.cur) this.cur.pause();
      this.cur = new Audio(`audio/${this.lessonId}/${itemId}.mp3`);
      return this.cur.play();
    } catch (e) { return Promise.reject(e); }
  }
}

// ---------------------------------------------------------------- Sprite manager
/**
 * Loads optional transparent PNG sprites produced by OpenAI gpt-image-1
 * (see tools/generate-assets.mjs). Every sprite has a procedural vector fallback,
 * so the game works out of the box; dropped-in PNGs simply take over.
 * Expected layout next to the HTML file:  assets/<themeKey>/<spriteName>.png
 */
class SpriteManager {
  constructor(themeKey, manifest) {
    this.themeKey = themeKey; this.manifest = manifest || []; this.images = {}; this.enabled = true;
  }
  load() {
    // probe the first sprite; only fetch the whole set when sprites were generated
    if (!this.manifest.length) return;
    const first = this.manifest[0], img = new Image();
    img.onload = () => { this.images[first.name] = img; this._loadRest(); };
    img.onerror = () => {};
    img.src = `assets/${this.themeKey}/${first.name}.png`;
  }
  _loadRest() {
    this.manifest.slice(1).forEach((entry) => {
      const img = new Image();
      img.onload = () => { this.images[entry.name] = img; };
      img.onerror = () => {};
      img.src = `assets/${this.themeKey}/${entry.name}.png`;
    });
  }
  get(name) { return this.enabled ? this.images[name] || null : null; }
  count() { return Object.keys(this.images).length; }
  /** Draw a sprite centred on (x, bottomY) with height h. Returns false if missing. */
  draw(ctx, name, x, bottomY, h, opts = {}) {
    const img = this.get(name);
    if (!img) return false;
    const w = (img.width / img.height) * h;
    ctx.save();
    ctx.translate(x, bottomY - h / 2);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale((opts.flip ? -1 : 1) * (opts.sx || 1), opts.sy || 1);
    ctx.globalAlpha *= opts.alpha == null ? 1 : opts.alpha;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  }
}

// ---------------------------------------------------------------- Progress store
/**
 * localStorage-backed progress, shared with the dashboard.
 *   amaafoiy.qaida.profiles            → [{id,name,color}]
 *   amaafoiy.qaida.activeProfile       → id
 *   amaafoiy.qaida.v1.<profile>.<Lxx>  → lesson progress
 */
const Store = {
  PREFIX: 'amaafoiy.qaida',
  _get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  _set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full / private mode */ } },
  profiles() { return this._get(`${this.PREFIX}.profiles`, [{ id: 'p1', name: 'Student', color: '#2a7de1' }]); },
  activeProfile() {
    const id = this._get(`${this.PREFIX}.activeProfile`, null);
    const ps = this.profiles();
    return ps.find((p) => p.id === id) || ps[0];
  },
  lessonKey(lessonId) { return `${this.PREFIX}.v1.${this.activeProfile().id}.${lessonId}`; },
  loadLesson(lessonId) {
    const base = { items: {}, stars: 0, bestStreak: 0, pet: false, sessions: [], settings: {}, last: null, plays: 0 };
    return Object.assign(base, this._get(this.lessonKey(lessonId), {}));
  },
  saveLesson(lessonId, data) { data.last = Date.now(); this._set(this.lessonKey(lessonId), data); },
  resetLesson(lessonId) { try { localStorage.removeItem(this.lessonKey(lessonId)); } catch (e) { /* ignore */ } },
  global() { return this._get(`${this.PREFIX}.global`, { mute: false, reduceMotion: false }); },
  setGlobal(g) { this._set(`${this.PREFIX}.global`, g); },
};
