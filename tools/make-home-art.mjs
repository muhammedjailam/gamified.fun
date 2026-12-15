/**
 * Home-page illustrations featuring the heroes, generated with an OpenAI image model
 * using each hero's full-body reference (art/home/refs/<theme>.png, made from
 * art/raw/<theme>/base.png) so the characters keep their look.
 *
 *   node tools/make-home-art.mjs [--only banner,welcome] [--force] [--quality high]
 *
 * Writes art/home/raw/<name>.png; tools/process_home_art.py turns them into the WebP
 * files that build.mjs embeds in the dashboard. The API key is read from
 * OPENAI_API_KEY or .env.txt and is never printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/lessons.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const MODEL = opt('model', process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare');
const QUALITY = opt('quality', 'high');
const ONLY = (opt('only', '') || '').split(',').filter(Boolean);
const FORCE = args.includes('--force');
const REFS = path.join(ROOT, 'art', 'home', 'refs'), OUT = path.join(ROOT, 'art', 'home', 'raw');
fs.mkdirSync(OUT, { recursive: true });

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

const who = (k) => {
  const c = THEMES[k].hero.char;
  const kind = c.kind === 'animal' ? `a ${c.species}` : c.kind === 'girl' ? 'a girl wearing a hijab' : 'a boy';
  return `${c.name} (${kind}, ${c.headwear})`;
};
const STYLE = 'Polished 2.5D storybook children\'s game art, soft painterly shading, clean dark-brown outlines, bright cheerful saturated colours, big friendly eyes, wholesome and modest (all girls wear their hijab, everyone in their long tunics and trousers exactly as in the references).';
const SAME = 'Every character must look EXACTLY like their reference image: same species, face, skin or fur colour, headwear, clothing colours and props. Do not add any other people or creatures. Absolutely no text, letters, numbers or writing anywhere.';

const JOBS = [
  {
    name: 'banner', size: '1536x1024', bg: 'opaque', refs: Object.keys(THEMES),
    prompt: `A joyful wide panoramic illustration for the home page of a children's Arabic-reading adventure game. All fifteen heroes from the reference images together in ONE happy group on a sunny grassy hilltop: ${Object.keys(THEMES).map(who).join(', ')}. They are cheering, waving, jumping and high-fiving; the animals hop and wave too. In the middle of the group lies a giant open storybook with gentle golden sparkles rising from its pages. Background: soft morning sky with a big rainbow, fluffy clouds, a few floating paper lanterns and tiny stars, distant domes and palm trees. The characters fill the lower two-thirds; keep the top third as open bright sky. Wide and balanced composition, all fifteen fully visible and similar in size. ${STYLE} ${SAME}`,
  },
  {
    name: 'welcome', size: '1024x1024', bg: 'transparent', refs: ['garden', 'tundra'],
    prompt: `Two friends from the references side by side: ${who('garden')} and ${who('tundra')}. Nura waves hello with a big smile; Barq hugs an open book with little golden stars and sparkles floating out of its pages. Full bodies, standing, cute and welcoming. Isolated cut-out on a fully TRANSPARENT background, crisp edges, no scenery, no ground, no glow halo. ${STYLE} ${SAME}`,
  },
  {
    name: 'trophy', size: '1024x1024', bg: 'transparent', refs: ['oasis', 'cloudLibrary', 'highlands'],
    prompt: `Three friends from the references celebrating together: ${who('oasis')}, ${who('cloudLibrary')} and ${who('highlands')}. Yusuf lifts a big shiny golden trophy, Maryam holds up a gold star medal, Rumi jumps for joy; colourful confetti around them. Full bodies, cheerful. Isolated cut-out on a fully TRANSPARENT background, crisp edges, no scenery, no ground. ${STYLE} ${SAME}`,
  },
  {
    name: 'reading', size: '1024x1024', bg: 'transparent', refs: ['phoenix', 'space'],
    prompt: `Two friends from the references sitting cross-legged on a soft round rug reading a big open book together: ${who('phoenix')} and ${who('space')}. Aisha points at the page with a smile while Hamza listens happily; a small stack of books and a glowing lantern beside them. Full bodies. Isolated cut-out on a fully TRANSPARENT background, crisp edges, no scenery beyond the rug. ${STYLE} ${SAME}`,
  },
];

async function run(job) {
  const out = path.join(OUT, `${job.name}.png`);
  if (fs.existsSync(out) && !FORCE) { console.log(`  = ${job.name} (exists)`); return; }
  const fd = new FormData();
  fd.append('model', MODEL); fd.append('prompt', job.prompt); fd.append('size', job.size); fd.append('quality', QUALITY);
  fd.append('background', job.bg); fd.append('output_format', 'png'); fd.append('n', '1');
  job.refs.forEach((t) => fd.append('image[]', new Blob([fs.readFileSync(path.join(REFS, `${t}.png`))], { type: 'image/png' }), `${t}.png`));
  const t0 = Date.now();
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: fd });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.data && j.data[0] && j.data[0].b64_json) {
      fs.writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64'));
      console.log(`  ✓ ${job.name}  ${((Date.now() - t0) / 1000).toFixed(0)} s`); return;
    }
    console.log(`  ! ${job.name} attempt ${attempt}: ${res.status} ${(j.error && j.error.message) || ''}`.slice(0, 300));
    if (res.status === 400) break;
    await new Promise((r) => setTimeout(r, 4000 * attempt));
  }
  throw new Error(`${job.name} failed`);
}

const jobs = JOBS.filter((j) => !ONLY.length || ONLY.includes(j.name));
console.log(`Generating ${jobs.length} home illustration(s) with ${MODEL} (${QUALITY})…`);
const results = await Promise.allSettled(jobs.map(run));
const bad = results.filter((r) => r.status === 'rejected');
console.log(bad.length ? `${bad.length} failed.` : 'All done.');
process.exit(bad.length ? 1 : 0);
