# Gamified.fun — Al-Qāʿidah al-Baghdādiyyah reading games

15 teacher-refereed Arabic reading games, one per lesson of the book in `pages/`, plus a parent dashboard.
The child reads aloud. The parent or teacher taps **✓ Correct** for a stunt, or **✗ Try Again** for a gentle retry. Coaching hints only appear when the teacher taps 💡 Hint.
There is no speech recognition and no multiple choice.

## What's in `dist/`

| File | What it is |
|---|---|
| `index.html` | Kid-friendly home page: hero banner, big Play button for the next lesson, an All adventures button and a small progress bar; sound, grown-ups and reader icons sit at the top right. Separate screens for Adventures (lesson cards), Readers (choose, add or rename), My treasure (stars, streaks and progress in each lesson) and Grown-ups (guide, settings, progress backup/restore) |
| `lesson-01-alphabet.html` … `lesson-15-wisdom-and-completion.html` | One self-contained game per lesson (≈240 KB each, no external scripts) |
| `asset-manifest.json` | Sprite prompts, reading texts and SFX prompts used by the generator scripts |
| `og-image.png` | 1200×630 share card for link previews (WhatsApp, Facebook, X, Slack…). Source: `tools/og/og.html`; re-render with `node tools/make-og.mjs`, which writes `art/home/og-image.png`. Share links point at `https://gamified.fun`; set `SITE_URL` when building for another address |

| # | Lesson | Book page(s) | Items | World |
|---|---|---|---|---|
| 1 | The Arabic Alphabet | 2 | 30 | Oasis Caravan |
| 2 | Fatha — the “a” sound | 2–3 | 30 | Floating Cloud Library |
| 3 | Fatha, Kasra & Damma | 3 | 29 | Royal Botanical Palace |
| 4 | Tanween — the hidden Noon | 3–4 | 29 | Deep-Sea Pearl Diving |
| 5 | Shaddah with Laa | 4 | 29 | Star Observatory |
| 6 | Shaddah on Noon — Ghunnah | 4–5 | 29 | Crystal Caverns |
| 7 | Madd & Leen with Noon | 5–7 | 169 | Silk Road Caravan |
| 8 | Long Vowels & Leen Sounds | 7–8 | 32 | Monsoon Islands |
| 9 | Reading Words with ‑kum | 8–10 | 141 | Phoenix Sky Kingdom |
| 10 | Madd then Ghunnah | 10 | 30 | Autumn Highlands |
| 11 | Lesson 6 — Madd with Alif, Waaw & Yaa | 11 | 28 | Rainforest Canopy |
| 12 | Lesson 7 — Shaddah with Fatha, Damma & Kasra | 12 | 32 | Ice & Aurora Tundra |
| 13 | Joined Words & the Declarations of Faith | 13 | 20 | Garden of Lanterns |
| 14 | Qurʾānic Reading — The Prophets | 14–15 | 38 | Ocean of Stories |
| 15 | Words of Wisdom & Completing the Qāʿidah | 15–16 | 38 | Celestial Gardens |

## Using it

* **Online / desktop:** open `dist/index.html` and pick a lesson.
* **Offline on a phone or tablet:** copy the `dist` folder to the device. Keep the files in one folder and open `index.html` or any lesson file.
  The Arabic web fonts load from Google Fonts when online. Offline, the device's own Arabic font is used instead (Noto Naskh on Android, Geeza Pro on iOS/macOS, Traditional Arabic on Windows).
  To bundle fonts into the files, put the `.woff2` files (Scheherazade New, Amiri, Noto Naskh Arabic, Nunito) in `src/fonts/` and run `node build.mjs --embed-fonts`.
* **Progress** is saved in the browser's `localStorage` for each learner, and the games and the dashboard share it.
  Browsers keep separate storage for different addresses, so use the dashboard's **Back up progress** and **Restore backup** buttons to move progress between devices or browsers.

### In the game

* Keys: `Space`/`Enter` = ✓ Correct, `X`/`Backspace` = ✗ Try again, `H` = hint, `L` = listen, `←`/`→` = previous/skip, `M` = mute, `Esc` = teacher menu.
* Pill bar: tier 1 has the round mode (In order / ⟳ Missed / ∞ Endless) and the pages or sections. Tier 2 has the rows or lines.
  A green fill shows how much is mastered, ✓ means the whole row is mastered, and an amber dot means it has items to review.
* Mastery: correct on the first try → **Mastered**. Any miss → **Practicing** until it is read correctly on the first try in a later round.
  A missed item comes back about 3 items later in the same round (spaced repetition).
* The ⚙ teacher menu lets you choose whether to stay on a missed item or move on, turn auto-audio, shuffle and reduced motion on or off, reset the lesson, and view the sprite prompts.
* Streaks: at 3 a companion pet joins, at 5 there is a fanfare and confetti, and at 10 a big celebration. The world changes biome every 6 correct readings, and tapping the scene makes the explorer wave.

## Building

```powershell
node build.mjs
```

Source: `src/lessons.mjs` (curriculum and themes), `src/engine/*.js` (shared engine), `src/game.html` + `src/game.css` (game template), `src/dashboard.html`.
The build inlines everything into each lesson file.

To preview with a local server: `node tools/serve.mjs` → http://localhost:8765

To put the site online with Laravel Forge on a DigitalOcean droplet, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Character sprites: AI sprite sequences

Each explorer is animated from sprite-sheet sequences generated with OpenAI `gpt-image-2.6-flare`, not stitched from separate body parts.
Every animation is one transparent sheet of 16 whole-body frames (a 4×4 grid of 256 × 384 cells), drawn from the hero's full-body reference so the character looks the same throughout:

| Animation | Plays when |
|---|---|
| `walk` | moving between obstacles (16 fps: one stride of two steps per second, up to about a third faster when hurrying), trotting up to an obstacle |
| `idle` | waiting for the next reading |
| `jump` | crouch, take-off, rising, apex, falling and landing frames are picked from the stunt's height and speed; tucked flips and rolls spin the apex frame |
| `cheer` | correct-answer celebrations, waving, arms-up stunt moments |
| `wobble` | teetering and balancing in a retry |
| `sit` | the gentle bump-and-sit retry |

Stunts still move, turn, squash and stretch the whole sprite, so all 35 stunts work with any hero.
The frames are embedded in each lesson file as WebP strips (about 140 KB per animation), so each game stays a single offline file.
The companion pet still uses its body (+ wing) cut-out. A world without sprite sequences falls back to the cut-out rig, then to the built-in vector character.

### The cast

Every lesson has its own hero (5 girls, 5 boys and 5 animal explorers), each with a companion pet:

| Lesson | World | Hero | Who | Companion |
|---|---|---|---|---|
| 1 | Oasis Caravan | Yusuf | boy | Golden Falcon |
| 2 | Floating Cloud Library | Maryam | girl | Wise Owl |
| 3 | Royal Botanical Palace | Nura | rabbit | Emerald Hummingbird |
| 4 | Deep-Sea Pearl Diving | Zaki | sea otter | Pearl Dolphin |
| 5 | Star Observatory | Aisha | girl | Comet Sprite |
| 6 | Crystal Caverns | Idris | boy | Glow Firefly |
| 7 | Silk Road Caravan | Faris | fennec fox | Desert Eagle |
| 8 | Monsoon Islands | Huda | girl | Sea Turtle |
| 9 | Phoenix Sky Kingdom | Hamza | boy | Flame Phoenix |
| 10 | Autumn Highlands | Rumi | red panda | Red Robin |
| 11 | Rainforest Canopy | Safiya | girl | Scarlet Macaw |
| 12 | Ice & Aurora Tundra | Barq | polar bear cub | Snowy Owl |
| 13 | Garden of Lanterns | Bilal | boy | Peace Dove |
| 14 | Ocean of Stories | Zaynab | girl | Sea Albatross |
| 15 | Celestial Gardens | Ilyas | boy | Golden Phoenix |

Characters are defined in `CHARACTERS` in `src/lessons.mjs` (look, headwear, tail). Change a description and re-run the rig pipeline for that world to redesign a hero.

### Obstacle trails

There are 35 obstacle types, each with its own choreographed stunt and a gentle retry stumble. Every lesson runs its own trail of six, shuffled with no repeats in a row. The first two or three are signature obstacles of that world:

| Lesson | Trail (signature obstacles first) |
|---|---|
| 1 | Jump Ramp (sandboard 360°), Whirlwind, River Surf, Flying Carpet, Ancient Pillar, Canyon Gap |
| 2 | Book Staircase, Cloud Hop, Sky Kite, Rune Barrier, Star Gate, Treasure Chest |
| 3 | Bouncy Mushroom (double flip), Lotus Stepping Stones, Fallen Logs, Giant Bubble, Treasure Chest, Ancient Pillar |
| 4 | Water Spout, Giant Bubble, River Surf, Lotus Stepping Stones, Rolling Boulder, Star Gate |
| 5 | Moon Rocks (low-gravity hops), Star Gate, Rune Barrier, Fire Hoop, Crystal Bridge, Rolling Boulder |
| 6 | Crystal Pendulum (wait, then slide), Crystal Bridge, Rune Barrier, Canyon Gap, Rolling Boulder, Treasure Chest |
| 7 | Market Awnings, Tightrope, Flying Carpet, Whirlwind, Treasure Chest, Ancient Pillar |
| 8 | Barrel Cannon, Sky Kite, Zipline, Water Spout, Lotus Stepping Stones, River Surf |
| 9 | Phoenix Updraft, Fire Hoop, Jump Ramp, Canyon Gap, Rune Barrier, Rolling Boulder |
| 10 | Leaf Pile (dive in, pop out), Sky Kite, Fallen Logs, Zipline, Swinging Rope, Canyon Gap |
| 11 | Jungle Vine, Bouncy Mushroom, Fallen Logs, River Surf, Rolling Boulder, Ancient Pillar |
| 12 | Frozen Pond (belly slide), Friendly Snowman (leapfrog), Jump Ramp, Rolling Boulder, Crystal Bridge, Canyon Gap |
| 13 | Courtyard Fountain, Bell Arch (ring the bell), Ancient Pillar, Lotus Stepping Stones, Treasure Chest, Tightrope |
| 14 | Barrel Cannon, Zipline, Tightrope, Swinging Rope, River Surf, Treasure Chest |
| 15 | Star Steps, Cloud Hop, Star Gate, Fire Hoop, Flying Carpet, Crystal Bridge |

The original 14 obstacles are in `src/engine/obstacles.js`; the 21 themed ones are in `src/engine/obstacles2.js`. A world's trail is the `obstacles` list of its theme in `src/lessons.mjs`. Edit that list to change a lesson's obstacles. The lesson's start screen lists the trail.

Pipeline (keys from `.env.txt`, never printed):

```powershell
node tools/make-rig.mjs --theme oasis --only base
```

```powershell
node tools/make-sprites.mjs --theme oasis
```

```powershell
python tools/process_sprites.py --theme oasis
```

```powershell
node build.mjs
```

* `make-rig.mjs --only base` generates the hero's full-body reference (`art/raw/<theme>/base.png`). All 15 worlds already have one.
* `make-sprites.mjs` generates one sheet per animation (`art/raw/<theme>/anim_<name>.png`) with the reference attached. Each prompt starts *"Create transparent sprites sequence for a game character animation. The character is walking. Character dimensions must be 384 by 256…"*, then spells out the key poses frame by frame (`ANIMS` in the script). Use `--all` for every world, `--anims walk,jump --force` to redo specific sheets, and `--quality medium` for cheaper drafts. That is 6 images per world.
* `process_sprites.py` removes the soft alpha halo, finds the 16 frames (blobs grouped by grid cell, with a plain grid cut as fallback), anchors each frame at its feet under the head and torso so the body doesn't jitter, scales all of a world's animations alike (by silhouette area), and packs each into a strip: `art/sprites/<theme>/<name>.webp` + `sprites.json` (frame size, fps, loop). Add `--debug <folder>` to see each strip on a plain background. If a sheet comes back with the wrong number of frames, it says so: regenerate it with `--force`.
* Frame choice is `Hero.pickFrame` in `src/engine/hero.js`.

The older cut-out rig pipeline (`make-rig.mjs` parts → `process_rig.py` → `art/rig/`) is still there for the companion pets and the portrait heads on the start screen and home page.

## Optional: AI sprites and audio

Everything works without these, using the built-in vector art and synthesised sounds.
To add generated assets, put keys in `.env.txt` (`OPENAI_API_KEY=…`, `ElevenLabs_API_key=…`) or in environment variables. The scripts never print them.

```powershell
node tools/generate-assets.mjs --dry-run
```

```powershell
node tools/generate-assets.mjs --sprites --theme oasis
```

```powershell
node tools/generate-assets.mjs --readings --lesson L01 --voice <voice-id>
```

```powershell
node tools/generate-assets.mjs --sfx
```

(`python tools/generate_assets.py` takes the same flags.) Then run `node build.mjs` again.

* Obstacle sprites → `dist/assets/<theme>/<name>.png`: optional painted versions of the pillar, boulder and chest (OpenAI image model, transparent background), 45 in all. The characters come from the sprite sequences above.
* Readings → `dist/audio/<Lxx>/<itemId>.mp3`: ElevenLabs `eleven_multilingual_v2`, 704 in all. A **🔊 Listen** button appears in the games when these files exist.
  **Listen to them before use.** Text-to-speech can mispronounce fully-voweled Arabic, and especially Qurʾānic text. Replace any wrong file with a recording by a qualified teacher, using the same file name.
* SFX → `dist/audio/sfx/*.mp3`: ElevenLabs sound generation, 9 files. They replace the synthesised sounds.

These calls are paid API usage: generating everything costs 45 images, 704 TTS clips and 9 sound effects.

### Home-page art

The home page shows a banner of all 15 heroes plus three small group pictures (welcome, trophy, reading). They are made from each hero's full-body reference so the characters keep their look:

```powershell
node tools/make-home-art.mjs
```

```powershell
python tools/process_home_art.py
```

The first command is paid: 4 images, each sent with the heroes' references to `/v1/images/edits`. It writes `art/home/raw/*.png`; add `--force` to redo them, or `--only banner` for just one. The second command needs no API. It makes the WebP files in `art/home/` and the full-body card pictures in `art/home/cards/`, which `node build.mjs` embeds in `index.html`. The site no longer offers any download links or zip bundle.
