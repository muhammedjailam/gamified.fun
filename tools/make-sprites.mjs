#!/usr/bin/env node
/* =============================================================================
 *  Sprite-sheet animation generator (OpenAI gpt-image)
 *
 *  Replaces the cut-out rig (separate head/torso/limb parts): each animation is
 *  generated as ONE transparent sprite sheet holding a 16-frame sequence of the
 *  whole character, laid out as a 4×4 grid of 256×384 cells on a 1024×1536
 *  canvas. The theme's full-body reference (art/raw/<theme>/base.png, made by
 *  `node tools/make-rig.mjs --theme <key> --only base`) is sent with every
 *  request so the character looks the same in every animation.
 *
 *  Raw sheets go to art/raw/<theme>/anim_<name>.png; run
 *  tools/process_sprites.py afterwards to split, align and pack them into
 *  art/sprites/<theme>/ (embedded by build.mjs).
 *
 *    node tools/make-sprites.mjs --theme oasis [--anims walk,idle] [--force]
 *         [--model gpt-image-2.6-flare] [--quality low|medium|high] [--concurrency 3]
 *    node tools/make-sprites.mjs --all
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
const FORCE = flag('force');
const CONC = Math.max(1, Number(opt('concurrency', 3)));
const RAW = opt('raw', path.join(ROOT, 'art', 'raw'));
const themes = flag('all') ? Object.keys(THEMES) : (opt('theme', '') || '').split(',').filter(Boolean);

/** Sheet layout: 16 frames, 4 columns × 4 rows, each cell 256 wide × 384 tall. */
export const SHEET = { size: '1024x1536', cols: 4, rows: 4, cellW: 256, cellH: 384 };
const FRAMES = SHEET.cols * SHEET.rows;

/**
 * The animations the game plays. `action` completes the sentence "The character is …".
 * `beats` spells out the key poses so the 16 frames form one clean sequence.
 */
export const ANIMS = {
  walk: {
    action: 'walking',
    beats: 'One complete, seamlessly looping walk cycle (two steps): frame 1 front foot touching down, frames 2–4 weight shifting onto it, frame 5 passing pose, frames 6–8 back leg swinging forward, frame 9 the other foot touching down, frames 10–16 mirror the first half so frame 16 flows straight back into frame 1. Arms swing opposite to the legs. Walk IN PLACE: the body stays centred in every cell and does not travel.',
  },
  idle: {
    action: 'standing idle, breathing calmly',
    beats: 'A gentle, seamlessly looping idle: relaxed standing pose, chest rising and falling, a slight head tilt and a soft blink around frames 9–10, arms hanging relaxed. Very subtle movement; frame 16 flows back into frame 1.',
  },
  jump: {
    action: 'jumping',
    beats: 'One complete jump: frames 1–3 crouching down in anticipation, frame 4 springing up, frames 5–7 rising with arms reaching up, frames 8–9 at the top of the jump with knees tucked and a big happy face, frames 10–12 falling with legs reaching down, frame 13 touching down, frames 14–15 absorbing the landing in a crouch, frame 16 standing again.',
  },
  cheer: {
    action: 'cheering in celebration',
    beats: 'A seamlessly looping celebration: little hops with both arms thrown high in the air, fists pumping, eyes squeezed shut with joy and a big open-mouth smile. Frame 16 flows back into frame 1.',
  },
  wobble: {
    action: 'losing balance and wobbling',
    beats: 'A seamlessly looping balance wobble: surprised wide eyes and a small round "o" mouth, arms wind-milling, body tipping a little forward then back, one foot lifting. Cartoony and funny, never scary. Frame 16 flows back into frame 1.',
  },
  sit: {
    action: 'bumping into something and plopping down on the ground, then getting back up',
    beats: 'Frames 1–3 tipping backwards, frame 4 landing softly sitting on the ground, frames 5–12 sitting on the ground looking a bit dizzy but smiling, gently swaying, frames 13–15 getting back up, frame 16 standing again with a determined smile. Gentle and funny, never hurt.',
  },
};

const STYLE = 'Polished 2.5D storybook game art: soft painterly shading inside the shapes, clean dark-brown outlines, vibrant child-friendly colours. CRISP HARD EDGES on a fully TRANSPARENT background — absolutely no glow, no halo, no light bloom around the silhouette, no scenery, no ground line, no cast shadow, no text, no frame numbers, no grid lines, no borders between cells.';

export function sheetPrompt(anim) {
  const a = ANIMS[anim], { cols, rows, cellW, cellH } = SHEET;
  return [
    `Create transparent sprites sequence for a game character animation. The character is ${a.action}. Character dimensions must be ${cellH} by ${cellW} (height by width) per frame. ${FRAMES} frames in the sequence for smooth animation.`,
    `Reference image: the character. Keep EXACTLY the same character design, face, clothing, colours, props, outline weight, shading and art style as the reference in every frame.`,
    `Layout: a sprite sheet of exactly ${FRAMES} frames in a ${cols}-column × ${rows}-row grid, read left to right, top to bottom. Each frame sits in its own invisible ${cellW}px-wide × ${cellH}px-tall cell, with the whole character inside its cell (nothing crosses into a neighbouring cell), feet on the same baseline near the bottom of the cell, and the SAME character size in every frame.`,
    `Every frame shows the full body in side view facing RIGHT. ${a.beats}`,
    `Consecutive frames change only a little, so the sequence plays smoothly.`,
    STYLE,
  ].join('\n');
}

// ---------------------------------------------------------------- API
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
async function call(fn, label) {
  for (let a = 1; ; a++) {
    try { return await fn(); } catch (e) {
      const msg = String(e.message || e);
      if (a >= 4 || !/429|500|502|503|504|fetch failed|ECONNRESET|timeout/i.test(msg)) throw e;
      const w = 4000 * a * a; console.warn(`  ↻ ${label}: ${msg.slice(0, 90)} — retry in ${w / 1000}s`); await new Promise((r) => setTimeout(r, w));
    }
  }
}
async function edit(KEY, prompt, refFile) {
  const fd = new FormData();
  fd.append('model', MODEL); fd.append('prompt', prompt); fd.append('size', SHEET.size); fd.append('quality', QUALITY);
  fd.append('background', 'transparent'); fd.append('output_format', 'png'); fd.append('n', '1');
  fd.append('image[]', new Blob([fs.readFileSync(refFile)], { type: 'image/png' }), 'reference.png');
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: fd });
  const txt = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return Buffer.from(JSON.parse(txt).data[0].b64_json, 'base64');
}

// ---------------------------------------------------------------- run
async function main() {
  if (!themes.length) { console.log('Pass --theme <key>[,<key>] or --all. Themes: ' + Object.keys(THEMES).join(', ') + '\nAnimations: ' + Object.keys(ANIMS).join(', ')); return; }
  const anims = (opt('anims', '') || Object.keys(ANIMS).join(',')).split(',').filter(Boolean);
  const bad = anims.filter((a) => !ANIMS[a]);
  if (bad.length) { console.error(`Unknown animation(s): ${bad.join(', ')}. Known: ${Object.keys(ANIMS).join(', ')}`); process.exit(1); }
  const KEY = key();
  if (!KEY) { console.error('OPENAI_API_KEY missing (env or .env.txt).'); process.exit(1); }

  const jobs = [];
  for (const tk of themes) {
    if (!THEMES[tk]) { console.error(`Unknown theme ${tk}`); continue; }
    const dir = path.join(RAW, tk), base = path.join(dir, 'base.png');
    if (!fs.existsSync(base)) { console.error(`  ✗ ${tk}: no reference ${path.relative(ROOT, base)} — run: node tools/make-rig.mjs --theme ${tk} --only base`); continue; }
    for (const an of anims) jobs.push({ theme: tk, name: an, file: path.join(dir, `anim_${an}.png`), run: () => edit(KEY, sheetPrompt(an), base) });
  }
  let ok = 0, fail = 0;
  const t0 = Date.now();
  const runJob = async (j) => {
    if (!FORCE && fs.existsSync(j.file)) { console.log(`  · ${j.theme}/${j.name} exists`); return; }
    const s = Date.now();
    try { fs.writeFileSync(j.file, await call(j.run, `${j.theme}/${j.name}`)); ok++; console.log(`  ✓ ${j.theme}/anim_${j.name}  (${((Date.now() - s) / 1000).toFixed(0)}s)`); }
    catch (e) { fail++; console.error(`  ✗ ${j.theme}/${j.name}: ${String(e.message).slice(0, 300)}`); }
  };
  console.log(`Model ${MODEL}, quality ${QUALITY}, ${jobs.length} sheet(s): ${themes.join(', ')} × ${anims.join(', ')}`);
  const q = jobs.slice();
  await Promise.all(Array.from({ length: Math.min(CONC, q.length) }, async () => { while (q.length) await runJob(q.shift()); }));
  console.log(`Done: ${ok} generated, ${fail} failed in ${((Date.now() - t0) / 1000).toFixed(0)}s → ${path.relative(ROOT, RAW)}`);
  if (fail) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
