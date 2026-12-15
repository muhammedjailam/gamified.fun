#!/usr/bin/env node
/* =============================================================================
 *  Cut-out character rig generator (OpenAI gpt-image)
 *
 *  For each theme it generates:
 *    1. base.png  — a full-body reference of the explorer (the "model sheet")
 *    2. parts     — head (4 expressions), torso, upper arm, forearm+hand,
 *                   thigh, shin+boot, and the companion (body [+ wing]).
 *                   Every part is generated with base.png as a reference image
 *                   so colours, outlines and shading match.
 *  Raw images go to art/raw/<theme>/; run tools/process_rig.py afterwards to
 *  trim, scale and write art/rig/<theme>/ (embedded by build.mjs).
 *
 *    node tools/make-rig.mjs --theme oasis [--model gpt-image-2.6-sunburst]
 *         [--only base|parts] [--parts head_neutral,torso] [--force]
 *         [--quality low|medium|high] [--concurrency 3]
 *    node tools/make-rig.mjs --all
 *  Keys: OPENAI_API_KEY in the environment or .env.txt (never printed).
 * ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/lessons.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const flag = (n) => args.includes(`--${n}`);
const MODEL = opt('model', 'gpt-image-2.6-flare');
const QUALITY = opt('quality', 'high');
const ONLY = opt('only');
const FORCE = flag('force');
const CONC = Math.max(1, Number(opt('concurrency', 3)));
const OUT = opt('out', path.join(ROOT, 'art', 'raw'));
const themes = flag('all') ? Object.keys(THEMES) : (opt('theme', '') || '').split(',').filter(Boolean);
const onlyParts = (opt('parts', '') || '').split(',').filter(Boolean);
if (!themes.length) { console.log('Pass --theme <key>[,<key>] or --all. Themes: ' + Object.keys(THEMES).join(', ')); process.exit(0); }

function key() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  for (const f of ['.env.txt', '.env']) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, 'utf8').match(/^\s*OPENAI_API_KEY\s*=\s*(.+?)\s*$/m);
    if (m) return m[1].replace(/^['"]|['"]$/g, '');
  }
  return '';
}
const KEY = key();
if (!KEY) { console.error('OPENAI_API_KEY missing (env or .env.txt).'); process.exit(1); }

// ---------------------------------------------------------------- prompt text
const COLOR_NAMES = [['#e94f37', 'tomato red'], ['#2a7de1', 'royal blue'], ['#ffc533', 'golden yellow'], ['#f3e6cf', 'cream'], ['#7a4a2a', 'brown leather']];
const near = (hex) => {
  const h = hex.replace('#', ''), r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const hues = [['red', [220, 60, 50]], ['orange', [240, 140, 40]], ['golden yellow', [250, 200, 50]], ['cream', [243, 230, 207]], ['olive green', [120, 140, 60]], ['green', [50, 160, 80]], ['teal', [30, 160, 160]], ['sky blue', [90, 180, 240]], ['royal blue', [40, 110, 220]], ['navy', [30, 40, 100]], ['purple', [130, 70, 190]], ['pink', [240, 120, 170]], ['brown', [120, 75, 40]], ['white', [245, 245, 245]], ['grey', [130, 130, 130]], ['dark brown', [70, 45, 30]], ['maroon', [130, 30, 50]], ['lavender', [190, 170, 240]], ['turquoise', [60, 210, 200]], ['black', [30, 30, 30]]];
  let best = hues[0], bd = 1e9;
  for (const hu of hues) { const d = (hu[1][0] - r) ** 2 + (hu[1][1] - g) ** 2 + (hu[1][2] - b) ** 2; if (d < bd) { bd = d; best = hu; } }
  return `${best[0]} (${hex})`;
};
void COLOR_NAMES;
const PROP = { lantern: 'a small glowing brass lantern', book: 'a small leather-bound book', flower: 'a single bright flower', pearl: 'a shining pearl', star: 'a tiny glowing star charm', telescope: 'a little brass telescope', kite: 'a kite string', feather: 'a long golden feather', map: 'a rolled treasure map', compass: 'a brass compass' };

const STYLE = 'Polished 2.5D storybook game art: soft painterly shading inside the shapes, clean dark-brown outlines, vibrant child-friendly colours. Cut-out game sprite with CRISP HARD EDGES on a fully TRANSPARENT background — absolutely no glow, no halo, no aura, no light bloom around the silhouette, no scenery, no ground, no shadow, no text, no frame.';
/** Head-part wording per character kind. */
function headwear(t) {
  const c = t.hero.char || {}, col = near(t.hero.wrap);
  if (c.kind === 'girl') return `the ${col} hijab, which covers all of the hair, the ears and the neck and drapes softly down to just below the chin`;
  if (c.kind === 'animal') return `the ${c.species}'s ears and fur, and the ${col} ${c.headwear}`;
  return `the ${col} ${c.headwear || 'head wrap'}`;
}
function heroDesc(t) {
  const h = t.hero, c = h.char || { kind: 'boy', look: 'a cheerful young explorer child (about 8 years old, warm light-brown skin, big friendly dark eyes, rosy cheeks)', headwear: 'head wrap tied at the back' };
  if (c.kind === 'girl') return `${c.look}, dressed modestly for adventure: a ${near(h.wrap)} hijab neatly covering her hair, ears and neck, a ${near(h.tunic)} long-sleeved knee-length tunic dress with a ${near(h.sash)} sash at the waist, ${near(h.pants)} loose trousers and ${near(h.boots)} ankle boots`;
  if (c.kind === 'animal') return `${c.look}, dressed for adventure: a ${near(h.wrap)} ${c.headwear}, a ${near(h.tunic)} long-sleeved knee-length tunic with a ${near(h.sash)} sash at the waist, ${near(h.pants)} loose trousers and little ${near(h.boots)} ankle boots${c.tail ? `, with ${c.tail} sticking out behind` : ''}`;
  return `${c.look} in modest adventurer clothing: a ${near(h.wrap)} ${c.headwear}, a ${near(h.tunic)} long-sleeved knee-length tunic with a ${near(h.sash)} sash at the waist, ${near(h.pants)} loose trousers and ${near(h.boots)} ankle boots`;
}
const PARTS = (t) => {
  const c = t.hero.char || { kind: 'boy' }, animal = c.kind === 'animal';
  const P = (name, size, text) => ({ name, size, prompt: `Reference image: the explorer character. ${text} Keep EXACTLY the same character design, colours, outline weight, shading and art style as the reference. Only this one part, isolated and centred, nothing else. ${STYLE}` });
  const head = (expr) => `Draw ONLY the character's HEAD in side profile facing RIGHT (same angle as the reference), including ${headwear(t)}, plus a short neck stub at the bottom. No body, no shoulders. Expression: ${expr}.`;
  const hand = animal ? `a small furry ${c.species} paw` : 'a small relaxed open hand';
  const comp = t.companion;
  const list = [
    P('head_neutral', '1024x1024', head('a calm happy smile, eyes open')),
    P('head_blink', '1024x1024', head('the same gentle smile with the eyes softly CLOSED (a blink)')),
    P('head_joy', '1024x1024', head('overjoyed — eyes squeezed shut in delight (curved lines), mouth wide open in a big cheer')),
    P('head_surprise', '1024x1024', head('surprised — eyes wide and round, small round "o" mouth')),
    P('torso', '1024x1024', `Draw ONLY the character's TORSO: the ${near(t.hero.tunic)} tunic body from the base of the neck down to the hips with the ${near(t.hero.sash)} sash, side view facing RIGHT. NO head, NO arms (smooth rounded shoulder where the arm would attach), NO legs${animal ? ', NO tail' : ''}. Upright, straight.`),
    P('upper_arm', '1024x1536', `Draw ONLY the character's UPPER ARM (shoulder to elbow) — just the ${near(t.hero.tunic)} tunic sleeve segment — oriented perfectly VERTICAL: shoulder end at the top, elbow end at the bottom, both ends neatly rounded like a cut-out puppet joint. No hand, no body. Fill most of the image height.`),
    P('forearm', '1024x1536', `Draw ONLY the character's FOREARM and HAND — the lower ${near(t.hero.tunic)} sleeve with a cuff and ${hand} at the end — oriented perfectly VERTICAL: elbow end (neatly rounded) at the top, hand at the bottom pointing down. No upper arm, no body. Fill most of the image height.`),
    P('thigh', '1024x1536', `Draw ONLY the character's THIGH (hip to knee) — the ${near(t.hero.pants)} trouser segment — oriented perfectly VERTICAL: hip end at the top, knee end at the bottom, both ends neatly rounded like a cut-out puppet joint. Nothing else. Fill most of the image height.`),
    P('shin', '1024x1536', `Draw ONLY the character's LOWER LEG (knee to foot) — the ${near(t.hero.pants)} trouser segment and the ${near(t.hero.boots)} ankle boot — oriented VERTICAL: knee end (neatly rounded) at the top, boot at the bottom with the toe pointing to the RIGHT, sole flat. Nothing else. Fill most of the image height.`),
  ];
  if (animal && c.tail) list.push(P('tail', '1536x1024', `Draw ONLY the character's TAIL — ${c.tail} — drawn HORIZONTALLY: the base where it joins the body at the RIGHT end (neatly rounded), the tip pointing to the LEFT. Nothing else. Fill most of the image width.`));
  const kind = comp.kind === 'snowyowl' ? 'snowy owl' : comp.kind;
  if (comp.type === 'bird') {
    list.push({ name: 'pet_body', size: '1024x1024', prompt: `A cute friendly ${kind} companion called "${comp.name}", main colour ${near(comp.color)} with ${near(comp.wing)} accents, side view facing RIGHT, perched/flying pose with its wings FOLDED away (no visible wings — the wing is a separate sprite), big kind eyes. ${STYLE}`, ref: false });
    list.push({ name: 'pet_wing', size: '1024x1024', prompt: `A single WING of a cute cartoon ${kind} (${near(comp.wing)} feathers with ${near(comp.color)} highlights), spread out, drawn horizontally with the shoulder joint at the LEFT end and the feather tips at the right, seen from the side. Only the wing. ${STYLE}`, ref: false });
  } else {
    list.push({ name: 'pet_body', size: '1024x1024', prompt: `A cute friendly ${kind} companion called "${comp.name}", main colour ${near(comp.color)} with ${near(comp.wing)} accents, side view facing RIGHT, ${comp.type === 'fish' ? 'swimming happily' : 'a magical glowing floating sprite with a soft sparkly tail'}, big kind eyes. ${STYLE}`, ref: false });
  }
  return list;
};

// ---------------------------------------------------------------- API
async function call(fn, label) {
  for (let a = 1; ; a++) {
    try { return await fn(); } catch (e) {
      const msg = String(e.message || e);
      if (a >= 4 || !/429|500|502|503|504|fetch failed|ECONNRESET|timeout/i.test(msg)) throw e;
      const w = 4000 * a * a; console.warn(`  ↻ ${label}: ${msg.slice(0, 90)} — retry in ${w / 1000}s`); await new Promise((r) => setTimeout(r, w));
    }
  }
}
async function generate(prompt, size) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, prompt, size, quality: QUALITY, background: 'transparent', output_format: 'png', n: 1 }),
  });
  const txt = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return Buffer.from(JSON.parse(txt).data[0].b64_json, 'base64');
}
async function edit(prompt, size, refFile) {
  const fd = new FormData();
  fd.append('model', MODEL); fd.append('prompt', prompt); fd.append('size', size); fd.append('quality', QUALITY);
  fd.append('background', 'transparent'); fd.append('output_format', 'png'); fd.append('n', '1');
  fd.append('image[]', new Blob([fs.readFileSync(refFile)], { type: 'image/png' }), 'reference.png');
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: fd });
  const txt = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return Buffer.from(JSON.parse(txt).data[0].b64_json, 'base64');
}

// ---------------------------------------------------------------- run
const jobs = [];
for (const tk of themes) {
  const t = THEMES[tk]; if (!t) { console.error(`Unknown theme ${tk}`); continue; }
  const dir = path.join(OUT, tk); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'char.json'), JSON.stringify(t.hero.char || { kind: 'boy' }));
  const base = path.join(dir, 'base.png');
  const baseJob = { theme: tk, name: 'base', file: base, run: () => generate(`Character design reference: ${heroDesc(t)}, carrying ${PROP[t.hero.prop] || 'a small satchel'} at the side. Full body, standing upright in a clean side PROFILE facing RIGHT, arms relaxed and slightly away from the body, legs slightly apart so every limb is clearly visible. Setting mood: ${t.name}. ${STYLE}`, '1024x1536') };
  const parts = PARTS(t).filter((p) => !onlyParts.length || onlyParts.includes(p.name)).map((p) => ({
    theme: tk, name: p.name, file: path.join(dir, `${p.name}.png`),
    run: () => (p.ref === false ? generate(p.prompt, p.size) : edit(p.prompt, p.size, base)),
  }));
  jobs.push({ base: baseJob, parts, skipBase: ONLY === 'parts', skipParts: ONLY === 'base' });
}

let ok = 0, bad = 0;
const t0 = Date.now();
async function runJob(j) {
  if (!FORCE && fs.existsSync(j.file)) { console.log(`  · ${j.theme}/${j.name} exists`); return; }
  const s = Date.now();
  try { const buf = await call(j.run, `${j.theme}/${j.name}`); fs.writeFileSync(j.file, buf); ok++; console.log(`  ✓ ${j.theme}/${j.name}  (${((Date.now() - s) / 1000).toFixed(0)}s)`); }
  catch (e) { bad++; console.error(`  ✗ ${j.theme}/${j.name}: ${String(e.message).slice(0, 300)}`); }
}
async function pool(list) { const q = list.slice(); await Promise.all(Array.from({ length: Math.min(CONC, q.length) }, async () => { while (q.length) await runJob(q.shift()); })); }

console.log(`Model ${MODEL}, quality ${QUALITY}, themes: ${themes.join(', ')}`);
// base references first (parts depend on them), then all parts in a shared pool
if (jobs.some((j) => !j.skipBase)) await pool(jobs.filter((j) => !j.skipBase).map((j) => j.base));
const partJobs = jobs.filter((j) => !j.skipParts && fs.existsSync(j.base.file)).flatMap((j) => j.parts);
if (partJobs.length) await pool(partJobs);
console.log(`Done: ${ok} generated, ${bad} failed in ${((Date.now() - t0) / 1000).toFixed(0)}s → ${path.relative(ROOT, OUT)}`);
