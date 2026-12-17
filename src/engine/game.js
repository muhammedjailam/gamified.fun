/* =============================================================================
 *  Game controller — teacher-refereed reading round.
 *  Wires the World, Hero, Companion and Obstacles to the prompt card, the
 *  ✓ Correct / ✗ Try Again buttons, the lesson filter and saved progress.
 * ============================================================================= */
(function () {
  'use strict';
  const LESSON = window.LESSON, THEME_DEF = window.THEME, MANIFEST = window.SPRITE_MANIFEST || [];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ITEMS = new Map(LESSON.items.map((it) => [it.id, it]));
  const AR_FONT = "'Amiri', 'Scheherazade New', 'Noto Naskh Arabic', 'Traditional Arabic', serif";
  const UI_FONT = "'Nunito', 'Segoe UI', system-ui, sans-serif";
  const PRAISE = ['Great!', 'Excellent!', 'Super!', 'Brilliant!', 'Well read!', 'Amazing!', 'Perfect!', 'Fantastic!', 'Wonderful!'];
  const PRAISE_AR = ['مَا شَاءَ اللّٰهُ', 'بَارَكَ اللّٰهُ فِيْكَ', 'أَحْسَنْتَ', 'مُمْتَازٌ', 'جَيِّدٌ جِدًّا'];
  const GENTLE = ['Nearly!', 'Try again!', 'You can do it!', 'Almost there!', 'One more go!'];
  const STATUS = { u: ['Unseen', 'u'], p: ['Practicing', 'p'], m: ['Mastered ✓', 'm'] };

  // =============================================================== saved state
  const data = Store.loadLesson(LESSON.id);
  const settings = Object.assign({ missMode: 'stay', review: true, autoAudio: false, shuffle: false, sel: { sec: -1, row: -1 }, hintOn: false }, data.settings);
  const globalPrefs = Store.global();
  const save = () => { data.settings = settings; Store.saveLesson(LESSON.id, data); };
  const rec = (id) => (data.items[id] = data.items[id] || { s: 'u', c: 0, w: 0 });
  const status = (id) => (data.items[id] ? data.items[id].s : 'u');

  // =============================================================== Scene
  class Scene {
    constructor() {
      this.canvas = $('world'); this.ctx = this.canvas.getContext('2d');
      this.stage = $('stage');
      this.theme = THEME_DEF;
      this.snd = new SoundEngine(); this.snd.setMuted(!!globalPrefs.mute);
      this.sprites = new SpriteManager(LESSON.themeKey, MANIFEST); this.sprites.load();
      this.world = new World(THEME_DEF); this.fx = new FX();
      this.hero = new Hero(THEME_DEF, this.sprites); this.pet = new Companion(THEME_DEF.companion);
      this.reduceMotion = !!globalPrefs.reduceMotion || prefersReducedMotion();
      this.t = 0; this.dist = 0; this.speed = 0; this.stopT = 0;
      this.cam = { zoom: 1, pulse: null, tilt: 0, tiltV: 0, trauma: 0, sx: 0, sy: 0 };
      this.obs = null; this.next = null; this.passed = []; this.deck = [];
      this.phase = 'approach'; this.ph = { t: 0 }; this.actions = []; this.paused = true;
      this.W = 300; this.H = 300; this.Hh = 60; this.hx = 90; this.gy = 240;
      this.last = performance.now();
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.stage);
      else window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
      this.obs = this.spawn(this.dist + this.offscreen());
      this.dist = this.obs.pos - this.obs.def.gap - 1.2;     // start just before the first obstacle
      requestAnimationFrame((t) => this.frame(t));
    }
    // ---- sizing
    resize() {
      const r = this.stage.getBoundingClientRect();
      const W = Math.max(200, r.width), H = Math.max(160, r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.dpr = dpr; this.W = W; this.H = H;
      this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
      this.world.resize(W, H);
      this.gy = this.world.gy; this.Hh = Math.min(H * 0.22, W * 0.2); this.hx = Math.round(W * 0.3);
    }
    offscreen() { return Math.max(3.2, (this.W - this.hx) / this.Hh + 0.6); }
    // ---- obstacle deck: this world's own obstacles, shuffled, no immediate repeats
    draw14() {
      if (!this.deck.length) {
        this.deck = obstaclesFor(THEME_DEF).sort(() => Math.random() - 0.5);
        if (this.lastKey && this.deck[0].key === this.lastKey) this.deck.push(this.deck.shift());
      }
      const d = this.deck.shift(); this.lastKey = d.key; return d;
    }
    spawn(pos) { return { def: this.draw14(), pos, data: {} }; }
    // ---- camera juice (interface used by obstacles.js)
    shake(a) { if (!this.reduceMotion) this.cam.trauma = Math.min(18, Math.max(this.cam.trauma, a)); }
    hitstop(ms) { if (!this.reduceMotion) this.stopT = Math.max(this.stopT, ms / 1000); }
    zoom(amount, dur) { if (!this.reduceMotion) this.cam.pulse = { amt: amount, dur, t: 0 }; }
    tilt(rad) { if (!this.reduceMotion) this.cam.tiltV += rad * 9; }

    // ---- teacher actions are queued, then played when the hero reaches the obstacle
    push(kind) {
      this.actions.push(kind);
      if (this.actions.length > 3) this.actions.splice(0, this.actions.length - 3);
    }
    beginStunt() {
      const o = this.obs, def = o.def;
      this.phase = 'stunt'; this.ph = { t: 0, d0: this.dist, k: 0, rel: def.gap };
      this.hero.setState(def.run ? 'run' : 'stunt');
      this.hero.stunt = (p) => def.stunt(p, this.ph.k, this.ph.rel, o, this);
      // queue the next obstacle so it is already rolling in when the stunt lands
      const ahead = Math.max(this.offscreen(), def.dist + 1.4);
      this.next = this.spawn(this.dist + ahead + 0.4);
      if (this.next.pos - (this.dist + def.dist) < this.next.def.gap + 1) this.next.pos = this.dist + def.dist + this.next.def.gap + 1;
    }
    beginRetry() {
      const o = this.obs;
      ['boop', 'cheer', 'wobble'].forEach((k) => delete o.data[k]);
      this.phase = 'retry'; this.ph = { t: 0, k: 0 };
      this.hero.setState('stunt');
      this.hero.stunt = (p) => RETRY[o.def.retry](p, this.ph.k, o, this);
    }
    wave() {
      if (this.phase === 'wait' && !this.actions.length) { this.hero.setState('wave'); this.ph.waveT = 1.1; }
      this.fx.burst(this.hx, this.gy - this.Hh * 1.15, 6, { color: ['#ff6b8b', '#ff9fb4', '#ffd1dc'], type: 'heart', speed: [60, 160], angle: -Math.PI / 2, spread: 0.9, gravity: -40, size: [5, 9], life: [0.8, 1.3] });
      this.pet.flourish();
      this.snd.pop();
    }

    // ---- simulation
    frame(now) {
      const raw = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      let dt = raw;
      if (this.stopT > 0) { this.stopT -= raw; dt = raw * 0.04; }
      this.update(dt, raw);
      this.draw();
      requestAnimationFrame((t) => this.frame(t));
    }
    update(dt, raw) {
      this.t += dt;
      const Hh = this.Hh, base = 2.5;
      let speed = 0;
      const prevDist = this.dist;
      switch (this.phase) {
        case 'approach': {
          const hurry = this.actions.length ? 1.9 : 1;
          const hold = this.paused && !this.actions.length;
          speed = hold ? 0 : base * hurry;
          this.dist += speed * dt;
          const rel = this.obs.pos - this.dist;
          if (rel <= this.obs.def.gap) {
            this.dist = this.obs.pos - this.obs.def.gap; this.phase = 'wait'; this.ph = { t: 0 };
            this.hero.setState('ready');
          } else this.hero.setState(hold ? 'idle' : 'run');
          break;
        }
        case 'wait': {
          this.ph.t += dt;
          if (this.ph.waveT != null) { this.ph.waveT -= dt; if (this.ph.waveT <= 0) { delete this.ph.waveT; this.hero.setState('ready'); } }
          if (this.actions.length) {
            const a = this.actions.shift();
            if (a === 'correct') this.beginStunt(); else this.beginRetry();
          } else if (this.ph.t > 9 && this.hero.state === 'ready') this.hero.setState('idle');
          break;
        }
        case 'stunt': {
          const def = this.obs.def;
          this.ph.t += dt;
          const k = Math.min(1, this.ph.t / def.dur);
          this.ph.k = k;
          this.dist = this.ph.d0 + def.dist * (def.ease ? def.ease(k) : k);
          this.ph.rel = this.obs.pos - this.dist;
          if (k >= 1 && this.ph.done) {
            this.hero.stunt = null; this.hero.trail = false;
            this.passed.push(this.obs); this.obs = this.next; this.next = null;
            this.phase = 'approach'; this.hero.setState('run');
          }
          if (k >= 1) this.ph.done = true;
          break;
        }
        case 'retry': {
          this.ph.t += dt;
          this.ph.k = Math.min(1, this.ph.t / 1.55);
          if (this.ph.k >= 1 && this.ph.done) { this.hero.stunt = null; this.phase = 'wait'; this.ph = { t: 0 }; this.hero.setState('ready'); }
          if (this.ph.k >= 1) this.ph.done = true;
          break;
        }
        default: break;
      }
      const pxSpeed = dt > 0 ? ((this.dist - prevDist) / dt) * Hh : 0;
      this.world.update(dt, pxSpeed);
      this.world.scroll = this.dist * Hh;
      this.hero.update(dt, pxSpeed, Hh);
      const resting = this.phase === 'wait' || this.paused;
      this.pet.update(dt, this.hx - Hh * 0.55, this.gy - Hh * (resting ? 1.45 : 1.75), resting);
      this.fx.update(dt);
      this.passed = this.passed.filter((o) => this.hx + (o.pos - this.dist + o.def.width + 2) * Hh > -50);
      // camera
      const c = this.cam;
      if (c.pulse) {
        c.pulse.t += raw; const k = c.pulse.t / c.pulse.dur;
        if (k >= 1) { c.pulse = null; c.zoom = 1; } else c.zoom = 1 + (c.pulse.amt - 1) * Math.pow(Math.sin(Math.PI * k), 0.7);
      }
      c.tiltV += (-c.tilt * 60 - c.tiltV * 9) * raw; c.tilt += c.tiltV * raw;
      c.trauma = Math.max(0, c.trauma - raw * 38);
      c.sx = (Math.random() * 2 - 1) * c.trauma; c.sy = (Math.random() * 2 - 1) * c.trauma * 0.7;
    }

    // ---- rendering
    drawObstacle(ctx, o) {
      const Hh = this.Hh, x = this.hx + (o.pos - this.dist) * Hh, def = o.def;
      if (x > this.W + Hh * 3 || x + def.width * Hh < -Hh * 4) return;
      const sp = this.sprites;
      if (def.key === 'pillar' && sp.get('obstacle_pillar')) { sp.draw(ctx, 'obstacle_pillar', x + def.width * Hh / 2, this.gy, Hh * 1.15, { rot: Math.sin(this.t * 30) * (o.data.wobble || 0) * 0.04 }); return; }
      if (def.key === 'boulder' && sp.get('obstacle_boulder')) {
        const r = def.width * Hh / 2;
        sp.draw(ctx, 'obstacle_boulder', x + r + (o.data.bx || 0) * Hh, this.gy - (o.data.by || 0) * Hh, r * 2, { rot: (o.data.brot || 0) }); return;
      }
      if (def.key === 'chest' && !o.data.lid && sp.get('obstacle_chest')) { sp.draw(ctx, 'obstacle_chest', x + def.width * Hh / 2, this.gy, Hh * 0.42); return; }
      def.draw(ctx, o, x, this.gy, Hh, this);
    }
    draw() {
      const ctx = this.ctx, W = this.W, H = this.H, c = this.cam, Hh = this.Hh;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      const fx = this.hx, fy = this.gy - Hh * 0.6;
      const over = 1 + Math.abs(c.tilt) * 1.3 + c.trauma / Math.min(W, H) * 2.2;
      ctx.translate(fx + c.sx, fy + c.sy); ctx.rotate(c.tilt); ctx.scale(c.zoom * over, c.zoom * over); ctx.translate(-fx, -fy);
      this.world.drawBackground(ctx);
      this.world.drawGround(ctx);
      this.passed.forEach((o) => this.drawObstacle(ctx, o));
      if (this.next) this.drawObstacle(ctx, this.next);
      if (this.obs) this.drawObstacle(ctx, this.obs);
      const def = this.obs && this.obs.def;
      if (def && def.drawAttached && this.obs.data.attached) def.drawAttached(ctx, this, Hh);
      if (def && def.drawExit && this.phase === 'stunt') def.drawExit(ctx, this, Hh);
      this.hero.draw(ctx, this.hx, this.gy, Hh);
      if (this.pet.active) {
        if (this.sprites.get('companion')) {
          const s = Hh * 0.42; this.sprites.draw(ctx, 'companion', this.pet.x, this.pet.y + s / 2, s, { flip: this.pet.vx < -40 });
        } else this.pet.draw(ctx, Hh / 100);
      }
      this.fx.draw(ctx);
      this.world.drawForeground(ctx);
      ctx.restore();
      if (this.fx.flash > 0) { ctx.fillStyle = rgba(this.fx.flashColor, Math.min(0.85, this.fx.flash)); ctx.fillRect(0, 0, W, H); }
      // soft vignette
      const v = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
  }

  // =============================================================== Round logic
  const R = {
    mode: 'row', queue: [], idx: 0, entry: null, miss: false, hintAuto: false,
    stats: null, correctTotal: 0, endlessCount: 0, extraIds: null,
  };

  function selIds(sel = settings.sel) {
    const secs = LESSON.sections;
    if (sel.sec < 0 || !secs[sel.sec]) return LESSON.items.map((i) => i.id);
    const s = secs[sel.sec];
    if (sel.row < 0 || !s.rows[sel.row]) return s.rows.flatMap((r) => r.ids);
    return s.rows[sel.row].ids.slice();
  }
  function selLabel(sel = settings.sel) {
    const secs = LESSON.sections;
    if (sel.sec < 0) return 'Whole lesson';
    const s = secs[sel.sec];
    if (sel.row < 0) return s.label;
    return (secs.length > 1 ? s.label + ' · ' : '') + s.rows[sel.row].label;
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function endlessBatch(pool) {
    const recent = R.queue.slice(-4).map((e) => e.id);
    const w = (id) => ({ p: 6, u: 3, m: 1 }[status(id)]);
    const out = [];
    for (let n = 0; n < 10; n++) {
      const cand = pool.filter((id) => !recent.includes(id) && !out.slice(-3).includes(id));
      const list = cand.length ? cand : pool;
      let total = list.reduce((s, id) => s + w(id), 0), r = Math.random() * total;
      let chosen = list[0];
      for (const id of list) { r -= w(id); if (r <= 0) { chosen = id; break; } }
      out.push(chosen);
    }
    return out.map((id) => ({ id }));
  }

  function startRound(mode, explicitIds) {
    let ids = explicitIds ? explicitIds.slice() : selIds();
    if (mode === 'missed' && !explicitIds) {
      ids = ids.filter((id) => status(id) === 'p');
      if (!ids.length) {
        const all = LESSON.items.map((i) => i.id).filter((id) => status(id) === 'p');
        if (all.length) { ids = all; toast('Practising every missed item in this lesson'); }
        else { toast('Nothing to review yet — great reading! 🌟'); mode = 'row'; ids = selIds(); }
      }
    }
    R.mode = mode; R.extraIds = explicitIds || null;
    if (mode === 'endless') { R.pool = ids; R.queue = []; R.queue = endlessBatch(ids); }
    else R.queue = (settings.shuffle || mode === 'missed' ? shuffle(ids) : ids).map((id) => ({ id }));
    R.idx = 0; R.endlessCount = 0;
    R.stats = { start: Date.now(), attempts: 0, correct: 0, wrong: 0, first: 0, streak: 0, best: 0, mastered: new Set(), missed: new Set(), done: 0, stars: 0 };
    UI.modeSeg(); UI.pills(); UI.hud();
    show(true);
    scene.paused = false;
  }

  function current() { return R.queue[R.idx]; }

  function show(first) {
    const e = current(); if (!e) return;
    R.entry = e; R.miss = false; R.hintAuto = false;
    UI.card(e, first);
  }

  function advance() {
    R.idx++;
    if (R.mode === 'endless') {
      R.endlessCount++;
      if (R.idx >= R.queue.length - 2) R.queue.push(...endlessBatch(R.pool));
      if (R.endlessCount > 0 && R.endlessCount % 25 === 0) { endRound(true); return; }
    } else if (R.idx >= R.queue.length) { endRound(); return; }
    show();
  }

  /** One praise/encouragement bubble at a time, so quick taps never stack text. */
  function praise(str, opts) {
    scene.fx.texts = scene.fx.texts.filter((t) => !t.praise);
    scene.fx.text(scene.hx + scene.Hh * 0.2, scene.gy - scene.Hh * 1.9, str, opts);
    scene.fx.texts[scene.fx.texts.length - 1].praise = true;
  }

  function onCorrect() {
    if (UI.blocked()) return;
    const e = current(); if (!e) return;
    scene.snd.unlock();
    const s = R.stats, r = rec(e.id), firstTry = !R.miss && !e.review;
    s.attempts++; s.correct++; s.streak++; s.best = Math.max(s.best, s.streak); s.done++;
    r.c++; r.last = Date.now();
    if (firstTry) { r.s = 'm'; s.mastered.add(e.id); s.first++; s.missed.delete(e.id); data.stars++; s.stars++; }
    else if (r.s !== 'm') r.s = 'p';
    data.bestStreak = Math.max(data.bestStreak || 0, s.streak);
    R.correctTotal++;
    scene.push('correct');
    // ---- juice
    const Hh = scene.Hh, hx = scene.hx, gy = scene.gy;
    scene.snd.correct(s.streak);
    const useAr = Math.random() < 0.3;
    praise(useAr ? pick(PRAISE_AR) : pick(PRAISE), { color: '#fff7c2', size: Math.round(Hh * (useAr ? 0.36 : 0.3)), font: useAr ? AR_FONT : UI_FONT, dur: 1.3 });
    scene.fx.burst(hx, gy - Hh * 1.4, 10, { color: [THEME_DEF.ui.primary, '#ffffff', '#ffe066'], type: 'star', speed: [80, 260], gravity: 200, size: [3, 6], life: [0.5, 1], additive: true });
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) { /* ignore */ }
    streakMilestones(s.streak);
    if (R.correctTotal % 6 === 0) {
      const nb = (scene.world.biomeIdx + 1) % THEME_DEF.biomes.length;
      scene.world.setBiome(nb);
      setTimeout(() => toast(`${THEME_DEF.emoji || '✨'} Entering ${THEME_DEF.biomes[nb].name}`), 300);
      UI.hud();
    }
    save();
    UI.flashPrompt('good');
    UI.hud(true);
    setTimeout(() => advance(), 330);
    UI.lock(330);
  }

  function streakMilestones(n) {
    const Hh = scene.Hh, hx = scene.hx, gy = scene.gy, f = scene.fx;
    if (n === 3 && !scene.pet.active) {
      scene.pet.unlock(-40, gy - Hh * 2.5);
      data.pet = true;
      const c = THEME_DEF.companion;
      const em = { falcon: '🦅', eagle: '🦅', owl: '🦉', snowyowl: '🦉', hummingbird: '🐦', robin: '🐦', gull: '🐦', parrot: '🦜', dove: '🕊️', phoenix: '🔥', dolphin: '🐬', turtle: '🐢', comet: '☄️', firefly: '✨' }[c.kind] || '✨';
      setTimeout(() => { toast(`${em} ${c.name} joined your quest!`); petBadge(`${c.name} ✨`); scene.snd.sparkle(); }, 250);
    }
    if (n === 5 || (n > 5 && n % 5 === 0)) {
      const big = n % 10 === 0;
      scene.snd.fanfare(big ? 3 : 1);
      f.burst(scene.W / 2, -10, big ? 120 : 60, { color: ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ffffff'], type: 'confetti', speed: [80, 300], angle: Math.PI / 2, spread: 1.2, gravity: 260, size: [4, 8], life: [1.6, 2.6], drag: 0.99 });
      f.text(scene.W / 2, scene.H * 0.28, `${n} in a row! 🔥`, { color: '#ffffff', size: Math.round(Hh * (big ? 0.46 : 0.38)), font: UI_FONT, dur: 1.8 });
      if (big) { f.flare(hx, gy - Hh, '#ffe066', Hh * 4, 0.9); f.screenFlash('#fff6d0', 0.35); scene.shake(6); data.stars += 2; R.stats.stars += 2; }
      else { data.stars += 1; R.stats.stars += 1; }
      scene.pet.flourish();
      setTimeout(() => { if (scene.phase === 'wait' || scene.phase === 'approach') scene.hero.setState('celebrate'); }, 50);
    }
  }

  function onRetry() {
    if (UI.blocked()) return;
    const e = current(); if (!e) return;
    scene.snd.unlock();
    const s = R.stats, r = rec(e.id);
    s.attempts++; s.wrong++; s.streak = 0; s.missed.add(e.id); s.mastered.delete(e.id);
    r.w++; r.s = 'p'; r.last = Date.now();
    const firstMiss = !R.miss;
    R.miss = true;
    // spaced repetition: bring it back a few items later (once per presentation)
    if (settings.review && firstMiss) {
      const at = Math.min(R.queue.length, R.idx + 1 + (settings.missMode === 'later' ? 2 : 3));
      R.queue.splice(at, 0, { id: e.id, review: true });
    }
    scene.push('retry');
    if (navigator.vibrate) try { navigator.vibrate([25, 40, 25]); } catch (err) { /* ignore */ }
    praise(pick(GENTLE), { color: '#ffe3c8', size: Math.round(scene.Hh * 0.26), font: UI_FONT, dur: 1.2 });
    save();
    UI.flashPrompt('shake');
    if (settings.autoAudio && UI.audioOk) UI.listen();
    UI.hud(); UI.card(e, false, true);
    if (settings.missMode === 'later') { UI.lock(900); setTimeout(() => advance(), 900); }
  }

  function endRound(checkpoint) {
    scene.paused = true;
    const s = R.stats, secs = Math.round((Date.now() - s.start) / 1000);
    const acc = s.attempts ? Math.round((s.correct / s.attempts) * 100) : 0;
    const firstRate = s.correct ? s.first / Math.max(1, s.first + s.missed.size) : 0;
    const stars = s.attempts === 0 ? 0 : firstRate >= 0.9 ? 3 : firstRate >= 0.7 ? 2 : 1;
    data.plays = (data.plays || 0) + 1;
    data.sessions = (data.sessions || []).concat([{ t: Date.now(), mode: R.mode, sel: R.extraIds ? 'Replay missed' : selLabel(), acc, best: s.best, n: s.done, secs, stars }]).slice(-50);
    save();
    scene.snd.fanfare(stars >= 3 ? 3 : 1);
    if (scene.phase === 'wait' || scene.phase === 'approach') scene.hero.setState('celebrate');
    scene.fx.burst(scene.W / 2, -10, 140, { color: ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff'], type: 'confetti', speed: [80, 320], angle: Math.PI / 2, spread: 1.3, gravity: 240, size: [4, 9], life: [2, 3], drag: 0.99 });
    UI.summary({ acc, best: s.best, n: s.done, secs, stars, checkpoint });
  }

  // =============================================================== UI
  let toastTimer = 0;
  function toast(msg, ms = 2200) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }
  function petBadge(msg) { const el = $('petBadge'); el.textContent = msg; el.classList.add('show'); }

  const UI = {
    lockUntil: 0, audio: null, audioOk: false,
    blocked() { return performance.now() < this.lockUntil || !$('intro').hidden || !$('summary').hidden || !$('drawer').hidden; },
    lock(ms) { this.lockUntil = performance.now() + ms; },
    init() {
      const root = document.documentElement.style;
      root.setProperty('--primary', THEME_DEF.ui.primary); root.setProperty('--accent', THEME_DEF.ui.accent); root.setProperty('--deep', THEME_DEF.ui.deep);
      $('hudNum').textContent = LESSON.num; $('hudTitle').textContent = LESSON.titleEn;
      $('hudLearner').textContent = '👤 ' + Store.activeProfile().name;
      $('muteBtn').textContent = globalPrefs.mute ? '🔇' : '🔊';
      // intro
      $('introBadge').textContent = `Lesson ${LESSON.num} · Book page${String(LESSON.pages).includes('–') || String(LESSON.pages).includes(',') ? 's' : ''} ${LESSON.pages}`;
      $('introAr').textContent = LESSON.titleAr; $('introTitle').textContent = LESSON.titleEn;
      $('introBlurb').textContent = LESSON.blurb; $('introRule').textContent = LESSON.rule;
      const CH = THEME_DEF.hero.char;
      if (CH && CH.name) {
        const who = CH.kind === 'animal' ? `the brave little ${CH.species}` : `your ${CH.kind} explorer`;
        $('heroName').textContent = CH.name;
        $('introHeroText').innerHTML = `Meet <b>${CH.name}</b>, ${who}! Read well and ${CH.pronoun === 'she' ? 'she' : 'he'} will leap, swing and fly across ${THEME_DEF.name}.`;
        const hp = window.RIG && window.RIG.parts && window.RIG.parts.head_neutral;
        if (hp) $('introHeroImg').src = hp.src; else $('introHeroImg').remove();
        $('introHero').hidden = false;
        $('world').setAttribute('aria-label', `Game world — tap to make ${CH.name} wave`);
      }
      $('introTrail').textContent = `On this trail: ${obstaclesFor(THEME_DEF).map((d) => d.name).join(' · ')}`;
      this.introStats();
      $('aboutLesson').textContent = `${LESSON.blurb} ${LESSON.rule} (Al-Qāʿidah al-Baghdādiyyah, page ${LESSON.pages}; ${LESSON.items.length} items.)`;
      $('themeKeyLbl').textContent = LESSON.themeKey;
      this.sprites();
      // settings controls
      document.querySelectorAll('input[name=missMode]').forEach((r) => { r.checked = r.value === settings.missMode; r.onchange = () => { settings.missMode = r.value; save(); }; });
      const bind = (id, key) => { const el = $(id); el.checked = !!settings[key]; el.onchange = () => { settings[key] = el.checked; save(); }; };
      bind('optReview', 'review'); bind('optAutoAudio', 'autoAudio'); bind('optShuffle', 'shuffle');
      $('optMotion').checked = scene.reduceMotion;
      $('optMotion').onchange = () => { scene.reduceMotion = $('optMotion').checked; globalPrefs.reduceMotion = scene.reduceMotion; Store.setGlobal(globalPrefs); };
      // buttons
      const tap = (id, fn) => $(id).addEventListener('click', (ev) => { ev.currentTarget.blur(); fn(ev); });
      tap('correctBtn', onCorrect); tap('retryBtn', onRetry);
      tap('hintBtn', () => { settings.hintOn = !settings.hintOn; R.hintAuto = false; this.hint(settings.hintOn); save(); });
      tap('nextBtn', () => { if (!this.blocked()) { scene.snd.unlock(); scene.snd.pop(); advance(); } });
      tap('prevBtn', () => { if (!this.blocked() && R.idx > 0) { R.idx--; scene.snd.pop(); show(); } });
      tap('listenBtn', () => this.listen());
      tap('muteBtn', () => this.mute());
      tap('menuBtn', () => this.drawer(true)); tap('closeDrawer', () => this.drawer(false));
      $('drawer').addEventListener('click', (e) => { if (e.target.id === 'drawer') this.drawer(false); });
      tap('resetBtn', () => {
        if (!confirm(`Reset all progress for Lesson ${LESSON.num} for ${Store.activeProfile().name}? This cannot be undone.`)) return;
        Store.resetLesson(LESSON.id);
        Object.keys(data).forEach((k) => delete data[k]); Object.assign(data, Store.loadLesson(LESSON.id));
        this.pills(); this.progress(); this.hud(); if (R.entry) this.card(R.entry); toast('Progress reset');
      });
      tap('startBtn', () => this.start('row'));
      tap('startMissedBtn', () => this.start('missed'));
      tap('sumMissed', () => { $('summary').hidden = true; startRound('row', [...R.stats.missed]); });
      tap('sumNext', () => { $('summary').hidden = true; if (!R.extraIds) this.nextSelection(); startRound('row'); });
      tap('sumEndless', () => { $('summary').hidden = true; startRound('endless'); });
      document.querySelectorAll('#modeSeg button').forEach((b) => b.addEventListener('click', () => { b.blur(); scene.snd.unlock(); startRound(b.dataset.mode); }));
      // canvas tap → wave
      scene.canvas.addEventListener('pointerdown', (e) => {
        scene.snd.unlock();
        const r = scene.canvas.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        scene.wave();
        scene.fx.burst(x, y, 8, { color: ['#ffffff', THEME_DEF.ui.primary, '#ffe066'], type: 'star', speed: [40, 160], gravity: 80, size: [2, 5], life: [0.4, 0.8], additive: true });
      });
      document.addEventListener('keydown', (e) => this.key(e));
      this.pills(); this.modeSeg(); this.hud(); this.progress();
      // reading audio availability (ElevenLabs files next to the HTML)
      this.audio = new ReadingAudio(LESSON.id);
      this.audio.probe(LESSON.items[0].id, (ok) => { this.audioOk = ok; $('listenBtn').hidden = !ok; $('optAutoAudio').disabled = !ok; });
    },
    start(mode) {
      scene.snd.unlock(); scene.snd.pop();
      $('intro').hidden = true;
      startRound(mode);
    },
    introStats() {
      const ids = LESSON.items.map((i) => i.id), m = ids.filter((id) => status(id) === 'm').length, p = ids.filter((id) => status(id) === 'p').length;
      const last = data.last ? new Date(data.last).toLocaleDateString() : null;
      $('introStats').textContent = data.plays ? `${Store.activeProfile().name}: ${m}/${ids.length} mastered · ⭐ ${data.stars} · best streak ${data.bestStreak}${last ? ' · last played ' + last : ''}` : `${ids.length} reading items · tap ✓ or ✗ after each reading`;
      $('startBtn').textContent = settings.sel.sec >= 0 ? `▶ Start: ${selLabel()}` : '▶ Start lesson';
      const mb = $('startMissedBtn'); mb.hidden = !p; mb.textContent = `⟳ Practise ${p} missed item${p === 1 ? '' : 's'}`;
    },
    key(e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const k = e.key;
      if (!$('intro').hidden) { if (k === 'Enter' || k === ' ') { e.preventDefault(); this.start('row'); } return; }
      if (!$('drawer').hidden) { if (k === 'Escape') this.drawer(false); return; }
      if (!$('summary').hidden) { if (k === 'Enter' || k === ' ') { e.preventDefault(); $('sumNext').click(); } return; }
      if (e.repeat) return;
      const press = (id) => { const b = $(id); b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 120); };
      if (k === ' ' || k === 'Enter') { e.preventDefault(); press('correctBtn'); onCorrect(); }
      else if (k === 'x' || k === 'X' || k === 'Backspace') { e.preventDefault(); press('retryBtn'); onRetry(); }
      else if (k === 'h' || k === 'H') $('hintBtn').click();
      else if (k === 'l' || k === 'L') this.listen();
      else if (k === 'm' || k === 'M') this.mute();
      else if (k === 'ArrowRight') $('nextBtn').click();
      else if (k === 'ArrowLeft') $('prevBtn').click();
      else if (k === 'Escape') this.drawer(true);
    },
    mute() {
      globalPrefs.mute = !globalPrefs.mute; Store.setGlobal(globalPrefs);
      scene.snd.unlock(); scene.snd.setMuted(globalPrefs.mute);
      $('muteBtn').textContent = globalPrefs.mute ? '🔇' : '🔊';
      toast(globalPrefs.mute ? 'Sound off' : 'Sound on', 1000);
    },
    listen() {
      if (!this.audioOk || !R.entry) return;
      const b = $('listenBtn'); b.classList.add('on');
      this.audio.play(R.entry.id).then(() => {}).catch(() => {}).finally(() => setTimeout(() => b.classList.remove('on'), 900));
    },
    drawer(open) {
      $('drawer').hidden = !open;
      if (open) { this.progress(); scene.pausedByMenu = !scene.paused; scene.paused = true; }
      else if (scene.pausedByMenu) { scene.paused = false; scene.pausedByMenu = false; }
    },
    modeSeg() { document.querySelectorAll('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === R.mode)); },
    hud(bump) {
      const s = R.stats || { streak: 0 };
      $('hudStars').textContent = data.stars || 0;
      $('hudStreak').textContent = s.streak;
      $('streakChip').classList.toggle('hot', s.streak >= 3);
      $('hudBiome').textContent = THEME_DEF.biomes[scene.world.biomeIdx].name;
      if (bump) { const c = $('hudStars').parentElement; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
      const total = R.mode === 'endless' ? 25 : Math.max(1, R.queue.length);
      const done = R.mode === 'endless' ? R.endlessCount % 25 : R.idx;
      $('roundFill').style.width = `${Math.min(100, (done / total) * 100)}%`;
    },
    // ---- 2-tier pill bar
    pillStats(ids) {
      const m = ids.filter((id) => status(id) === 'm').length, p = ids.some((id) => status(id) === 'p');
      return { pct: ids.length ? (m / ids.length) * 100 : 0, done: ids.length && m === ids.length, p };
    },
    makePill(label, ids, on, onClick, html) {
      const b = document.createElement('button');
      b.className = 'pill' + (on ? ' on' : '');
      const st = this.pillStats(ids);
      b.style.setProperty('--m', st.pct.toFixed(0) + '%');
      if (st.done) b.classList.add('done'); else if (st.p) b.classList.add('prac');
      b.innerHTML = html || esc(label);
      b.title = label;
      b.addEventListener('click', () => { b.blur(); scene.snd.unlock(); scene.snd.pop(); onClick(); });
      return b;
    },
    pills() {
      const secs = LESSON.sections, sel = settings.sel;
      const sp = $('secPills'); sp.innerHTML = '';
      if (secs.length > 1) {
        sp.appendChild(this.makePill('All', LESSON.items.map((i) => i.id), sel.sec < 0, () => this.select(-1, -1)));
        secs.forEach((s, i) => sp.appendChild(this.makePill(s.label, s.rows.flatMap((r) => r.ids), sel.sec === i, () => this.select(i, -1))));
      }
      const rp = $('rowPills'); rp.innerHTML = '';
      const rowsOf = sel.sec >= 0 ? [[sel.sec, secs[sel.sec]]] : secs.map((s, i) => [i, s]);
      const allIds = sel.sec >= 0 ? secs[sel.sec].rows.flatMap((r) => r.ids) : LESSON.items.map((i) => i.id);
      rp.appendChild(this.makePill(sel.sec >= 0 ? 'All rows' : 'All', allIds, sel.row < 0, () => this.select(sel.sec, -1)));
      rowsOf.forEach(([si, s]) => s.rows.forEach((r, ri) => {
        const first = ITEMS.get(r.ids[0]);
        const short = r.label.split(':')[0].trim();
        const html = `${esc(short)}${first ? ` <span class="ar" lang="ar">${esc((first.join || first.ar || '').split(' ')[0])}</span>` : ''}`;
        rp.appendChild(this.makePill(r.label, r.ids, sel.sec === si && sel.row === ri, () => this.select(si, ri), html));
      }));
      $('tier2').hidden = false;
      // bring the chosen pills into view inside their own bar (never scroll the page itself)
      const reveal = (pill) => {
        if (!pill) return;
        const bar = pill.closest('.pillbar'), b = bar.getBoundingClientRect(), r = pill.getBoundingClientRect();
        if (r.left < b.left) bar.scrollLeft -= b.left + 28 - r.left;
        else if (r.right > b.right) bar.scrollLeft += r.right - (b.right - 28);
      };
      reveal(rp.querySelector('.pill.on')); reveal(sp.querySelector('.pill.on'));
      this.pillFades();
    },
    /** Soft fade at a pill bar's edge when there is more to scroll that way. */
    pillFades() {
      document.querySelectorAll('.pillbar').forEach((bar) => {
        if (!bar._fade) { bar._fade = true; bar.addEventListener('scroll', () => this.pillFades(), { passive: true }); }
        const l = bar.scrollLeft > 2, r = bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 2;
        bar.style.setProperty('--fl', l ? '28px' : '0px'); bar.style.setProperty('--fr', r ? '28px' : '0px');
      });
    },
    select(sec, row) {
      // choosing a row inside "All" picks that row's own section
      settings.sel = { sec, row }; save();
      startRound(R.mode === 'missed' ? 'missed' : R.mode === 'endless' ? 'endless' : 'row');
      toast(selLabel(), 1400);
    },
    nextSelection() {
      const secs = LESSON.sections, sel = settings.sel;
      if (sel.sec < 0) return;
      if (sel.row >= 0) {
        if (sel.row + 1 < secs[sel.sec].rows.length) settings.sel = { sec: sel.sec, row: sel.row + 1 };
        else if (sel.sec + 1 < secs.length) settings.sel = { sec: sel.sec + 1, row: 0 };
        else { settings.sel = { sec: 0, row: 0 }; toast('Lesson complete — starting again from the top 🎉'); }
      } else if (sel.sec + 1 < secs.length) settings.sel = { sec: sel.sec + 1, row: -1 };
      else settings.sel = { sec: -1, row: -1 };
      save();
    },
    // ---- prompt card
    card(e, first, keep) {
      const it = ITEMS.get(e.id), p = $('prompt');
      const sec = LESSON.sections[it.s], row = sec && sec.rows[it.r];
      $('rowLabel').textContent = row ? (LESSON.sections.length > 1 ? sec.label + ' · ' : '') + row.label : '';
      $('counter').textContent = R.mode === 'endless' ? `∞ ${R.endlessCount + 1}` : `${R.idx + 1} / ${R.queue.length}`;
      const st = STATUS[status(e.id)];
      const chip = $('statusChip'); chip.className = 'status ' + st[1]; chip.textContent = e.review ? '⟳ Review' : st[0];
      $('prevBtn').style.visibility = R.idx > 0 && R.mode !== 'endless' ? 'visible' : 'hidden';
      const fill = () => {
        const len = it.ar.replace(/[ً-ٰٟۖ-ۭ]/g, '').length;
        p.className = 'prompt' + (LESSON.mode === 'letters' ? ' letter' : len > 30 ? ' sm' : len > 16 ? ' md' : '');
        p.innerHTML = esc(it.ar) + (it.join ? `<span class="join">${esc(it.join)}</span>` : '');
        this.fillHint(it);
        this.hint(settings.hintOn || R.hintAuto);
      };
      if (keep) { this.fillHint(it); this.hint(settings.hintOn || R.hintAuto); return; }
      if (first) { fill(); return; }
      p.classList.add('out');
      clearTimeout(this._cardT);
      this._cardT = setTimeout(() => {
        fill(); p.classList.add('pre');
        requestAnimationFrame(() => requestAnimationFrame(() => p.classList.remove('pre')));
      }, 150);
      this.hud();
    },
    flashPrompt(cls) {
      const p = $('prompt'); p.classList.remove('good', 'shake'); void p.offsetWidth; p.classList.add(cls);
      setTimeout(() => p.classList.remove(cls), 500);
    },
    fillHint(it) {
      const letters = LESSON.mode === 'letters';
      const src = it.join || it.ar;
      let tr = '';
      try { tr = ArabicKit.translit(letters ? (it.key && ArabicKit.LETTERS[it.key] ? it.key : it.ar) : src, { letters }); } catch (err) { tr = ''; }
      if (it.say && letters) tr = `${tr}  ·  ${it.say}`;
      $('translit').textContent = tr;
      $('meaning').textContent = it.meaning ? `“${it.meaning}”` : it.note || '';
      const sp = $('spell'); sp.innerHTML = '';
      if (!letters) {
        try {
          const words = ArabicKit.spell(src);
          if (words.some((w) => w.length > 1)) words.forEach((w) => { const d = document.createElement('div'); d.className = 'word'; d.innerHTML = w.map((c) => `<span class="tile">${esc(c)}</span>`).join(''); sp.appendChild(d); });
        } catch (err) { /* ignore */ }
      }
      const tips = $('tips'); tips.innerHTML = '';
      let list = [];
      try { list = ArabicKit.tips(letters ? (it.key || it.ar) : src, LESSON.mode); } catch (err) { list = []; }
      list.forEach((t) => { const d = document.createElement('div'); d.className = 'tip'; d.innerHTML = `<span class="i">${t.icon}</span><span><b>${esc(t.title)}.</b> ${esc(t.body)}</span>`; tips.appendChild(d); });
    },
    hint(on) {
      $('hint').hidden = !on;
      $('hintBtn').classList.toggle('on', !!on);
      $('hintBtn').querySelector('span').textContent = on ? 'Hide' : 'Hint';
      this.fitPrompt();
    },
    /** Shrink the Arabic prompt until it fits the card (small phones, landscape) — no scrolling to read it. */
    fitPrompt() {
      const p = $('prompt'), card = $('card'), hint = $('hint');
      p.style.fontSize = '';
      const cs = getComputedStyle(card);
      let avail = card.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - card.querySelector('.card-top').offsetHeight;
      if (!hint.hidden) avail -= Math.min(hint.offsetHeight + 8, avail * 0.35);
      avail = Math.max(avail, 64);
      let size = parseFloat(getComputedStyle(p).fontSize);
      for (let i = 0; i < 40 && size > 18 && (p.offsetHeight > avail + 1 || p.scrollWidth > p.clientWidth + 1); i++) {
        size = Math.max(18, size * 0.93); p.style.fontSize = size + 'px';
      }
    },
    // ---- teacher drawer
    progress() {
      const ids = LESSON.items.map((i) => i.id);
      const m = ids.filter((id) => status(id) === 'm').length, p = ids.filter((id) => status(id) === 'p').length, u = ids.length - m - p;
      const sess = (data.sessions || []).slice(-5).reverse();
      const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      $('progressBox').innerHTML = `<b>${esc(Store.activeProfile().name)}</b> — ${m} mastered · ${p} practising · ${u} unseen
        <div class="bar"><i style="width:${((m / ids.length) * 100).toFixed(1)}%"></i></div>
        ⭐ ${data.stars || 0} stars · best streak ${data.bestStreak || 0} · ${data.plays || 0} round${data.plays === 1 ? '' : 's'} played
        ${sess.length ? '<div style="margin-top:6px;font-size:13px;color:#555a7a">' + sess.map((s) => `${new Date(s.t).toLocaleDateString()} — ${esc(s.sel)}: ${s.acc}% · ${s.n} items · ${fmt(s.secs)} · ${'⭐'.repeat(s.stars || 0)}`).join('<br>') + '</div>' : ''}`;
    },
    sprites() {
      const list = $('spriteList'); list.innerHTML = '';
      MANIFEST.forEach((m) => {
        const d = document.createElement('div'); d.className = 'sprite-item';
        d.innerHTML = `<b><span>${esc(m.name)}.png <span class="ok" data-ok="${esc(m.name)}"></span></span><button>Copy prompt</button></b><code>${esc(m.prompt)}</code>`;
        d.querySelector('button').onclick = (ev) => {
          const done = () => { ev.target.textContent = 'Copied ✓'; setTimeout(() => (ev.target.textContent = 'Copy prompt'), 1200); };
          if (navigator.clipboard) navigator.clipboard.writeText(m.prompt).then(done).catch(() => {}); else done();
        };
        list.appendChild(d);
      });
      const upd = () => {
        $('spriteStatus').textContent = `${SHEETS.ready ? `Explorer: AI-generated sprite sequences (${Object.keys(SHEETS.anims).join(', ')}; ${Object.values(SHEETS.anims)[0].n} frames each). ` : RIG.hero ? 'Explorer & companion: AI-generated cut-out sprite rig (head, torso, arms, legs animated separately). ' : 'Explorer & companion: built-in vector art. '}${scene.sprites.count()} of ${MANIFEST.length} optional obstacle sprites loaded for “${THEME_DEF.name}”.`;
        list.querySelectorAll('[data-ok]').forEach((el) => { el.textContent = scene.sprites.get(el.dataset.ok) ? '✓ loaded' : ''; });
      };
      upd(); setTimeout(upd, 1500); setTimeout(upd, 5000);
    },
    // ---- summary
    summary(r) {
      const s = R.stats, fmt = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
      $('sumTitle').textContent = r.checkpoint ? 'Checkpoint — 25 more read!' : r.acc >= 90 ? 'Outstanding reading!' : r.acc >= 70 ? 'Great work!' : 'Good effort — keep going!';
      $('sumStars').innerHTML = [0, 1, 2].map((i) => `<span style="animation-delay:${0.15 + i * 0.18}s;${i < r.stars ? '' : 'filter:grayscale(1);opacity:.3'}">⭐</span>`).join('');
      $('sumAcc').textContent = r.acc + '%'; $('sumStreak').textContent = r.best; $('sumCount').textContent = r.n; $('sumTime').textContent = fmt(r.secs);
      const pills = (set) => [...set].map((id) => `<span>${esc(ITEMS.get(id).join || ITEMS.get(id).ar)}</span>`).join('');
      $('sumGood').innerHTML = pills(s.mastered); $('sumWarn').innerHTML = pills(s.missed);
      $('sumMissed').disabled = !s.missed.size;
      const sel = settings.sel;
      $('sumNext').textContent = R.extraIds ? '▶ Back to the lesson' : sel.sec < 0 ? '🔁 Play again' : sel.row >= 0 ? '➡ Next row' : '➡ Next section';
      $('summary').hidden = false;
      this.introStats();
    },
  };

  // =============================================================== boot
  const scene = new Scene();
  window.__scene = scene;            // handy for debugging in the console
  UI.init();
  // resume the last selection
  if (settings.sel.sec >= LESSON.sections.length) settings.sel = { sec: -1, row: -1 };
  R.stats = { streak: 0 };
  UI.pills(); UI.hud();
  const first = selIds()[0];
  R.queue = [{ id: first }]; R.idx = 0; show(true);
  document.title = `${LESSON.num}. ${LESSON.titleEn} — Gamified.fun`;
  $('app').classList.remove('booting');
  // fonts may arrive late: re-measure once they do
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { scene.resize(); UI.fitPrompt(); });
  let fitT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { UI.fitPrompt(); UI.pillFades(); }, 120); });
  window.__fitPrompt = () => UI.fitPrompt();
})();
