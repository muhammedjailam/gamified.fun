#!/usr/bin/env node
/* =============================================================================
 *  Gamified.fun asset generator (Node 18+, no dependencies)
 *
 *   • Sprites  — OpenAI gpt-image (obstacle props), transparent PNGs → dist/assets/<theme>/<name>.png
 *   • Readings — ElevenLabs TTS per lesson item        → dist/audio/<Lxx>/<itemId>.mp3
 *   • SFX      — ElevenLabs sound generation           → dist/audio/sfx/<name>.mp3
 *
 *  Keys are read from environment variables or from .env.txt / .env in the
 *  project root:  OPENAI_API_KEY=…   ElevenLabs_API_key=… (or ELEVENLABS_API_KEY)
 *  Keys are never printed.
 *
 *  Usage
 *    node build.mjs                                  (creates dist/asset-manifest.json)
 *    node tools/generate-assets.mjs --dry-run        (list what would be generated — no API calls)
 *    node tools/generate-assets.mjs --sprites --theme oasis
 *    node tools/generate-assets.mjs --readings --lesson L01 --voice <elevenlabs-voice-id>
 *    node tools/generate-assets.mjs --sfx
 *    node tools/generate-assets.mjs --all
 *  Options: --force (overwrite existing files) --quality low|medium|high (sprites, default medium)
 *           --concurrency N (default 2)
 *  Then run `node build.mjs` again so the offline ZIP includes the new files.
 * ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };

const ALL = flag('all');
const DO = { sprites: ALL || flag('sprites'), readings: ALL || flag('readings'), sfx: ALL || flag('sfx') };
const DRY = flag('dry-run'), FORCE = flag('force');
const THEME = opt('theme'), LESSON = opt('lesson');
const VOICE = opt('voice', process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB');   // a premade multilingual voice; pick your own with --voice
const QUALITY = opt('quality', 'medium');
const CONC = Math.max(1, Number(opt('concurrency', 2)));
if (!DO.sprites && !DO.readings && !DO.sfx) { DO.sprites = DO.readings = DO.sfx = DRY; }
if (!DO.sprites && !DO.readings && !DO.sfx) { console.log('Nothing to do. Pass --sprites, --readings, --sfx, --all or --dry-run (see header of this file).'); process.exit(0); }

// ---------------------------------------------------------------- keys
function loadKeys() {
  const out = {};
  for (const f of ['.env.txt', '.env']) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in out)) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  const pick = (...names) => { for (const n of names) { if (process.env[n]) return process.env[n]; if (out[n]) return out[n]; } return ''; };
  return { openai: pick('OPENAI_API_KEY'), eleven: pick('ELEVENLABS_API_KEY', 'ElevenLabs_API_key', 'ELEVEN_API_KEY') };
}

// ---------------------------------------------------------------- jobs
const manifestPath = path.join(DIST, 'asset-manifest.json');
if (!fs.existsSync(manifestPath)) { console.error('dist/asset-manifest.json not found — run `node build.mjs` first.'); process.exit(1); }
const M = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const jobs = [];
if (DO.sprites) for (const [theme, list] of Object.entries(M.sprites)) {
  if (THEME && theme !== THEME) continue;
  for (const s of list) jobs.push({ kind: 'sprite', file: path.join(DIST, 'assets', theme, `${s.name}.png`), prompt: s.prompt, size: s.size });
}
if (DO.readings) for (const L of M.readings) {
  if (LESSON && L.id !== LESSON) continue;
  for (const it of L.items) jobs.push({ kind: 'reading', file: path.join(DIST, 'audio', L.id, `${it.id}.mp3`), text: it.text });
}
if (DO.sfx) for (const [name, prompt] of Object.entries(M.sfx)) jobs.push({ kind: 'sfx', file: path.join(DIST, 'audio', 'sfx', `${name}.mp3`), prompt });
const todo = jobs.filter((j) => FORCE || !fs.existsSync(j.file));

const count = (k) => todo.filter((j) => j.kind === k).length;
console.log(`Planned: ${count('sprite')} sprites, ${count('reading')} readings, ${count('sfx')} sound effects (${jobs.length - todo.length} already exist, skipped).`);
if (DRY) {
  todo.slice(0, 40).forEach((j) => console.log(`  ${j.kind.padEnd(8)} ${path.relative(ROOT, j.file)}  ←  ${(j.text || j.prompt).slice(0, 70)}`));
  if (todo.length > 40) console.log(`  … and ${todo.length - 40} more`);
  console.log('\nDry run only: no API calls were made.');
  process.exit(0);
}

const keys = loadKeys();
if (count('sprite') && !keys.openai) { console.error('OPENAI_API_KEY is missing (env or .env.txt).'); process.exit(1); }
if ((count('reading') || count('sfx')) && !keys.eleven) { console.error('ElevenLabs API key is missing (ELEVENLABS_API_KEY / ElevenLabs_API_key in env or .env.txt).'); process.exit(1); }

// ---------------------------------------------------------------- API calls
async function retry(fn, label) {
  for (let a = 1; ; a++) {
    try { return await fn(); } catch (e) {
      const transient = /429|5\d\d|ECONNRESET|ETIMEDOUT|fetch failed/.test(String(e.message));
      if (!transient || a >= 4) throw e;
      const wait = 2000 * a * a; console.warn(`  ↻ ${label}: ${e.message.slice(0, 80)} — retrying in ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}
async function sprite(j) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${keys.openai}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare', prompt: j.prompt, size: j.size || '1024x1024', background: 'transparent', output_format: 'png', quality: QUALITY, n: 1 }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return Buffer.from(json.data[0].b64_json, 'base64');
}
async function tts(j) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': keys.eleven, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: j.text, model_id: 'eleven_multilingual_v2', language_code: 'ar', voice_settings: { stability: 0.7, similarity_boost: 0.8, style: 0, speed: 0.85 } }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}
async function sfx(j) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: { 'xi-api-key': keys.eleven, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: j.prompt, prompt_influence: 0.5 }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

// ---------------------------------------------------------------- run
let done = 0, failed = 0;
const queue = todo.slice();
async function worker() {
  while (queue.length) {
    const j = queue.shift(), label = path.relative(DIST, j.file);
    try {
      const buf = await retry(() => (j.kind === 'sprite' ? sprite(j) : j.kind === 'reading' ? tts(j) : sfx(j)), label);
      fs.mkdirSync(path.dirname(j.file), { recursive: true });
      fs.writeFileSync(j.file, buf);
      done++; console.log(`  ✓ [${done + failed}/${todo.length}] ${label}`);
    } catch (e) { failed++; console.error(`  ✗ [${done + failed}/${todo.length}] ${label}: ${e.message}`); }
  }
}
await Promise.all(Array.from({ length: Math.min(CONC, queue.length) }, worker));
console.log(`\nFinished: ${done} written, ${failed} failed. Run \`node build.mjs\` to refresh the offline ZIP.`);
if (count('reading')) console.log('Please listen through the generated readings: text-to-speech can mispronounce fully-voweled Arabic, so replace any wrong file with a recording by a qualified teacher (same file name).');
