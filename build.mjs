#!/usr/bin/env node
/* =============================================================================
 *  Gamified.fun build
 *  Inlines the shared engine + one lesson's data into a self-contained HTML
 *  file per lesson, writes the home page (index.html) with its character art,
 *  and the sprite prompt manifest.
 *
 *    node build.mjs                 → dist/
 *    node build.mjs --embed-fonts   → also inline any .woff2 found in src/fonts/
 * ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LESSONS, THEMES, resolveLesson } from './src/lessons.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const EMBED = process.argv.includes('--embed-fonts');
/** Public address of the site: share cards need absolute URLs. Override with SITE_URL=https://… */
const SITE_URL = (process.env.SITE_URL || 'https://gamified.fun').replace(/\/+$/, '');
const ENGINE = ['core.js', 'arabic.js', 'world.js', 'hero.js', 'obstacles.js', 'obstacles2.js', 'game.js'];

const read = (p) => fs.readFileSync(p, 'utf8');
/** JSON that is safe inside a <script> element. */
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028]/g, '\\u2028').replace(/[\u2029]/g, '\\u2029');
const fill = (tpl, map) => tpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in map ? map[k] : m));
/** Open Graph + X card tags. The image is art/home/og-image.png (tools/make-og.mjs), copied to dist/og-image.png. */
function socialMeta({ title, description, file }) {
  const url = `${SITE_URL}/${file === 'index.html' ? '' : file}`, img = `${SITE_URL}/og-image.png`;
  const alt = 'Gamified.fun: a crowd of cheerful cartoon explorer kids and animal friends around a glowing open book, with the words "Learn to read Arabic, one adventure at a time".';
  return [
    ['property', 'og:type', 'website'], ['property', 'og:site_name', 'Gamified.fun'], ['property', 'og:url', url],
    ['property', 'og:title', title], ['property', 'og:description', description],
    ['property', 'og:image', img], ['property', 'og:image:type', 'image/png'], ['property', 'og:image:width', '1200'], ['property', 'og:image:height', '630'], ['property', 'og:image:alt', alt],
    ['name', 'twitter:card', 'summary_large_image'], ['name', 'twitter:title', title], ['name', 'twitter:description', description],
    ['name', 'twitter:image', img], ['name', 'twitter:image:alt', alt],
  ].map(([a, k, v]) => `<meta ${a}="${k}" content="${escHtml(v)}">`).concat(`<link rel="canonical" href="${escHtml(url)}">`).join('\n');
}
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------- sprite prompts
const STYLE = 'High-quality 2.5D storybook game sprite, soft painterly shading with crisp clean outlines, warm rim light, vibrant but gentle colours, child-friendly, centred, full body visible, side view facing RIGHT, isolated on a fully transparent background, no text, no letters, no ground, no cast shadow, no border.';
const PROP = { lantern: 'a small glowing brass lantern', book: 'a small leather-bound book', flower: 'a single bright flower', pearl: 'a shining pearl', star: 'a tiny glowing star charm', telescope: 'a little brass telescope', kite: 'a small diamond kite', feather: 'a long golden feather', map: 'a rolled treasure map', compass: 'a brass compass' };
function manifestFor(themeKey) {
  const t = THEMES[themeKey], h = t.hero, c = t.companion, o = t.obstacle;
  const hero = `A cheerful young explorer child (about 8 years old) in modest adventurer clothing: a ${h.wrap} head wrap, a ${h.tunic} long tunic with a ${h.sash} sash, ${h.pants} loose trousers and ${h.boots} boots, carrying ${PROP[h.prop] || 'a small satchel'}. Big friendly eyes, rosy cheeks. Setting mood: ${t.name}.`;
  const poses = {
    hero_idle: 'standing relaxed and smiling, arms at the sides',
    hero_run1: 'mid-run, left leg forward, right arm swinging forward, dynamic lean',
    hero_run2: 'mid-run, right leg forward, left arm swinging forward, dynamic lean',
    hero_jump: 'leaping joyfully in the air, knees tucked, both arms raised',
    hero_slide: 'sliding low on the ground feet-first, body leaning back, one arm raised for balance',
    hero_celebrate: 'cheering with both arms raised high, eyes closed happily, big open smile',
    hero_stumble: 'sitting on the ground after a gentle bump, slightly dizzy but smiling, little stars above the head',
  };
  // The explorer and the companion are cut-out rigs (tools/make-rig.mjs), embedded separately.
  void hero; void poses; void c;
  const list = [];
  list.push({ name: 'obstacle_pillar', size: '1024x1536', prompt: `An ancient carved stone pillar, stone colour ${o.stone}, with an eight-pointed star motif inlaid in ${o.accent} and a little ivy, standing upright. ${STYLE.replace('side view facing RIGHT, ', 'front view, ')}` });
  list.push({ name: 'obstacle_boulder', size: '1024x1024', prompt: `A round friendly boulder, stone colour ${o.stone}, with a few moss patches and a faint ${o.accent} rune swirl. ${STYLE.replace('side view facing RIGHT, ', '')}` });
  list.push({ name: 'obstacle_chest', size: '1024x1024', prompt: `A closed wooden treasure chest (${o.wood} wood) with gold bands and a gold lock, side view. ${STYLE.replace('side view facing RIGHT, ', '')}` });
  return list;
}

// ------------------------------------------------------------- fonts (optional)
function embeddedFonts() {
  if (!EMBED) return '';
  const dir = path.join(SRC, 'fonts');
  if (!fs.existsSync(dir)) { console.warn('  --embed-fonts: src/fonts/ not found, skipping'); return ''; }
  const families = { scheherazade: 'Scheherazade New', amiri: 'Amiri', notonaskh: 'Noto Naskh Arabic', nunito: 'Nunito' };
  const faces = fs.readdirSync(dir).filter((f) => f.endsWith('.woff2')).map((f) => {
    const key = Object.keys(families).find((k) => f.toLowerCase().replace(/[^a-z]/g, '').startsWith(k));
    if (!key) return '';
    const weight = /bold/i.test(f) ? 700 : /black|heavy/i.test(f) ? 900 : 400;
    const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
    return `@font-face{font-family:'${families[key]}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
  }).join('\n');
  return faces ? `<style>${faces}</style>` : '';
}

const template = read(path.join(SRC, 'game.html'));
const css = read(path.join(SRC, 'game.css'));
const script = ENGINE.map((f) => `/* ---- ${f} ---- */\n` + read(path.join(SRC, 'engine', f))).join('\n');
const fonts = embeddedFonts();
/** Cut-out character rig for a theme (art/rig/<theme>/), inlined as data URIs. */
function rigFor(themeKey) {
  const dir = path.join(ROOT, 'art', 'rig', themeKey), meta = path.join(dir, 'rig.json');
  if (!fs.existsSync(meta)) return null;
  const parts = JSON.parse(read(meta)), info = parts._meta || {};
  delete parts._meta;
  // with sprite sequences the limbs are unused: keep the portrait head and the pet only
  if (fs.existsSync(path.join(ROOT, 'art', 'sprites', themeKey, 'sprites.json'))) for (const k of Object.keys(parts)) if (!['head_neutral', 'pet_body', 'pet_wing'].includes(k)) delete parts[k];
  for (const [k, m] of Object.entries(parts)) m.src = 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, `${k}.webp`)).toString('base64');
  return { theme: themeKey, meta: info, parts };
}
/** Sprite-sequence strips for a theme (art/sprites/<theme>/, tools/make-sprites.mjs + process_sprites.py), inlined as data URIs. */
function spritesFor(themeKey) {
  const dir = path.join(ROOT, 'art', 'sprites', themeKey), meta = path.join(dir, 'sprites.json');
  if (!fs.existsSync(meta)) return null;
  const def = JSON.parse(read(meta));
  for (const [k, m] of Object.entries(def.anims)) m.src = 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, `${k}.webp`)).toString('base64');
  return def;
}
const lessons = LESSONS.map(resolveLesson);

/** Home-page art (art/home, made by tools/make-home-art.mjs + process_home_art.py) as a data URI. */
function art(rel) {
  const f = path.join(ROOT, 'art', 'home', rel);
  return fs.existsSync(f) ? 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64') : '';
}

/** Name, portrait (the rig's neutral head) and full-body picture for the home-page card. */
function heroCard(themeKey) {
  const c = THEMES[themeKey].hero.char || {}, f = path.join(ROOT, 'art', 'rig', themeKey, 'head_neutral.webp');
  const kind = c.kind === 'animal' ? `the ${c.species}` : c.kind === 'girl' ? 'girl explorer' : 'boy explorer';
  return { name: c.name || 'Explorer', kind, head: fs.existsSync(f) ? 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64') : '', body: art(path.join('cards', `${themeKey}.webp`)) };
}

const index = lessons.map((L) => {
  const t = THEMES[L.themeKey];
  return {
    id: L.id, num: L.num, file: L.file, titleEn: L.titleEn, titleAr: L.titleAr, blurb: L.blurb, pages: L.pages, count: L.items.length,
    sample: L.items.slice(0, 4).map((i) => i.join || i.ar),
    themeKey: L.themeKey, theme: { name: t.name, emoji: t.emoji, ui: t.ui, sky: t.biomes[0].sky, sky2: t.biomes[2].sky, companion: t.companion.name },
    hero: heroCard(L.themeKey),
  };
});

const written = [];
for (const L of lessons) {
  const theme = THEMES[L.themeKey];
  const manifest = manifestFor(L.themeKey);
  const html = fill(template, {
    THEME_COLOR: theme.ui.deep,
    DESCRIPTION: escHtml(`Gamified.fun — Lesson ${L.num}: ${L.titleEn}. A teacher-refereed Arabic reading game.`),
    TITLE: escHtml(`${L.num}. ${L.titleEn} — Gamified.fun`),
    SOCIAL_META: socialMeta({ title: `${L.num}. ${L.titleEn} — Gamified.fun`, description: `Lesson ${L.num} of 15: ${L.titleEn}. A fun Arabic reading adventure for kids, following Al-Qāʿidah al-Baghdādiyyah.`, file: L.file }),
    EMBEDDED_FONTS: fonts,
    STYLE: css,
    LESSON_JSON: js(L),
    THEME_JSON: js(theme),
    MANIFEST_JSON: js(manifest),
    RIG_JSON: js(rigFor(L.themeKey)),
    SPRITES_JSON: js(spritesFor(L.themeKey)),
    INDEX_JSON: js(index.map(({ id, num, file, titleEn }) => ({ id, num, file, titleEn }))),
    SCRIPT: script,
  });
  fs.writeFileSync(path.join(DIST, L.file), html);
  written.push(L.file);
  console.log(`  ✓ ${L.file.padEnd(38)} ${String(L.items.length).padStart(4)} items  ${(html.length / 1024).toFixed(0)} KB${spritesFor(L.themeKey) ? '  (sprite sequences)' : rigFor(L.themeKey) ? '  (sprite rig)' : ''}`);
}

// dashboard
const dash = fill(read(path.join(SRC, 'dashboard.html')), {
  SOCIAL_META: socialMeta({ title: 'Gamified.fun — Learn to read Arabic, one adventure at a time', description: '15 fun Arabic reading adventures for kids, following Al-Qāʿidah al-Baghdādiyyah, with 15 hero friends. Kids read aloud and a grown-up cheers them on.', file: 'index.html' }),
  INDEX_JSON: js(index), BUILD_DATE: new Date().toISOString().slice(0, 10), EMBEDDED_FONTS: fonts, TOTAL: String(lessons.reduce((s, L) => s + L.items.length, 0)),
  ART_BANNER: art('banner.webp'), ART_WELCOME: art('welcome.webp'), ART_TROPHY: art('trophy.webp'), ART_READING: art('reading.webp'),
});
fs.writeFileSync(path.join(DIST, 'index.html'), dash);
written.push('index.html');
console.log('  ✓ index.html (parent dashboard)');

// share card for social previews
const og = path.join(ROOT, 'art', 'home', 'og-image.png');
if (fs.existsSync(og)) { fs.copyFileSync(og, path.join(DIST, 'og-image.png')); written.push('og-image.png'); console.log('  ✓ og-image.png (share card)'); }
else console.warn('  ! art/home/og-image.png missing: run node tools/make-og.mjs');

// asset manifest for the generator scripts
const assetManifest = {
  sprites: Object.fromEntries(Object.keys(THEMES).map((k) => [k, manifestFor(k)])),
  readings: lessons.map((L) => ({ id: L.id, items: L.items.map((i) => ({ id: i.id, text: i.say || i.join || i.ar })) })),
  sfx: {
    correct: 'Bright, warm marimba chime arpeggio, three rising notes, cheerful success sound for a children’s game, 1 second',
    retry: 'Soft gentle wooden two-tone "boop" with a kind encouraging lilt, not harsh, children’s game, under 1 second',
    whoosh: 'Quick airy whoosh, swoosh of a jump through the air, clean, 0.5 seconds',
    fanfare: 'Short magical orchestral fanfare with harp glissando, triumphant but gentle, children’s game level-up, 2 seconds',
    shatter: 'Magical glass barrier shattering into sparkles, bright, not scary, 1 second',
    splash: 'Playful water splash, small wave, 0.8 seconds',
    coin: 'Sparkly coins tumbling out of a treasure chest, cheerful, 1 second',
    pop: 'Tiny soft bubble pop, UI tap sound, 0.2 seconds',
    land: 'Soft cartoon landing thump on sand with a little dust puff, 0.3 seconds',
  },
};
fs.writeFileSync(path.join(DIST, 'asset-manifest.json'), JSON.stringify(assetManifest, null, 1));
written.push('asset-manifest.json');

// the site no longer offers a download bundle: remove any old one
fs.rmSync(path.join(DIST, 'QaidaQuest-offline.zip'), { force: true });
console.log(`\nDone → ${path.relative(process.cwd(), DIST) || DIST}/index.html`);
