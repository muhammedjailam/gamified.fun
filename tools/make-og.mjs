#!/usr/bin/env node
/* =============================================================================
 *  Social share card (Open Graph / X card), 1200×630.
 *  Renders tools/og/og.html with headless Chrome or Edge into art/home/og-image.png.
 *  build.mjs copies that file to dist/og-image.png.
 *
 *    node tools/make-og.mjs
 *    CHROME=/path/to/chrome node tools/make-og.mjs
 * ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'tools', 'og', 'og.html');
const OUT = path.join(ROOT, 'art', 'home', 'og-image.png');

const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) { console.error('No Chrome/Edge found. Set CHROME=/path/to/browser.'); process.exit(1); }

execFileSync(browser, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1200,630', '--virtual-time-budget=8000', '--allow-file-access-from-files',
  `--screenshot=${OUT}`, pathToFileURL(SRC).href,
], { stdio: ['ignore', 'ignore', 'ignore'] });

console.log(`✓ ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
