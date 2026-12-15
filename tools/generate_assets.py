#!/usr/bin/env python3
"""
Gamified.fun asset generator — Python edition (standard library only, Python 3.8+).
Same behaviour and flags as tools/generate-assets.mjs:

  python tools/generate_assets.py --dry-run
  python tools/generate_assets.py --sprites --theme oasis
  python tools/generate_assets.py --readings --lesson L01 --voice <elevenlabs-voice-id>
  python tools/generate_assets.py --sfx
  python tools/generate_assets.py --all [--force] [--quality low|medium|high]

Keys come from the environment or .env.txt / .env in the project root:
  OPENAI_API_KEY=...   ElevenLabs_API_key=... (or ELEVENLABS_API_KEY)
Keys are never printed. Run `node build.mjs` first (it writes dist/asset-manifest.json)
and again afterwards so the offline ZIP includes the new files.
"""
import argparse, base64, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

ap = argparse.ArgumentParser(description="Generate sprites (OpenAI) and audio (ElevenLabs) for Gamified.fun.")
for f in ("sprites", "readings", "sfx", "all", "dry-run", "force"):
    ap.add_argument("--" + f, action="store_true")
ap.add_argument("--theme"); ap.add_argument("--lesson")
ap.add_argument("--voice", default=os.environ.get("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB"))
ap.add_argument("--quality", default="medium", choices=["low", "medium", "high"])
a = ap.parse_args()
do = {"sprites": a.all or a.sprites, "readings": a.all or a.readings, "sfx": a.all or a.sfx}
if not any(do.values()):
    if a.dry_run: do = dict.fromkeys(do, True)
    else: sys.exit("Nothing to do. Pass --sprites, --readings, --sfx, --all or --dry-run.")


def load_keys():
    found = {}
    for name in (".env.txt", ".env"):
        p = ROOT / name
        if p.exists():
            for line in p.read_text(encoding="utf-8").splitlines():
                m = re.match(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$", line)
                if m and m.group(1) not in found:
                    found[m.group(1)] = m.group(2).strip("'\"")
    def pick(*names):
        for n in names:
            if os.environ.get(n): return os.environ[n]
            if found.get(n): return found[n]
        return ""
    return pick("OPENAI_API_KEY"), pick("ELEVENLABS_API_KEY", "ElevenLabs_API_key", "ELEVEN_API_KEY")


mpath = DIST / "asset-manifest.json"
if not mpath.exists(): sys.exit("dist/asset-manifest.json not found — run `node build.mjs` first.")
M = json.loads(mpath.read_text(encoding="utf-8"))
jobs = []
if do["sprites"]:
    for theme, lst in M["sprites"].items():
        if a.theme and theme != a.theme: continue
        jobs += [{"kind": "sprite", "file": DIST / "assets" / theme / f"{s['name']}.png", "prompt": s["prompt"], "size": s.get("size", "1024x1024")} for s in lst]
if do["readings"]:
    for L in M["readings"]:
        if a.lesson and L["id"] != a.lesson: continue
        jobs += [{"kind": "reading", "file": DIST / "audio" / L["id"] / f"{it['id']}.mp3", "text": it["text"]} for it in L["items"]]
if do["sfx"]:
    jobs += [{"kind": "sfx", "file": DIST / "audio" / "sfx" / f"{k}.mp3", "prompt": v} for k, v in M["sfx"].items()]
todo = [j for j in jobs if a.force or not j["file"].exists()]
cnt = lambda k: sum(1 for j in todo if j["kind"] == k)
print(f"Planned: {cnt('sprite')} sprites, {cnt('reading')} readings, {cnt('sfx')} sound effects ({len(jobs) - len(todo)} already exist, skipped).")
if a.dry_run:
    for j in todo[:40]:
        print(f"  {j['kind']:<8} {j['file'].relative_to(ROOT)}  <-  {(j.get('text') or j.get('prompt'))[:70]}")
    if len(todo) > 40: print(f"  ... and {len(todo) - 40} more")
    print("\nDry run only: no API calls were made."); sys.exit(0)

openai_key, eleven_key = load_keys()
if cnt("sprite") and not openai_key: sys.exit("OPENAI_API_KEY is missing (env or .env.txt).")
if (cnt("reading") or cnt("sfx")) and not eleven_key: sys.exit("ElevenLabs API key is missing (env or .env.txt).")


def post(url, headers, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")[:200]
            if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                time.sleep(2 * attempt * attempt); continue
            raise RuntimeError(f"HTTP {e.code}: {msg}")
        except urllib.error.URLError:
            if attempt < 4: time.sleep(2 * attempt * attempt); continue
            raise


def run(j):
    if j["kind"] == "sprite":
        raw = post("https://api.openai.com/v1/images/generations",
                   {"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                   {"model": os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-flare"), "prompt": j["prompt"], "size": j["size"], "background": "transparent", "output_format": "png", "quality": a.quality, "n": 1})
        return base64.b64decode(json.loads(raw)["data"][0]["b64_json"])
    headers = {"xi-api-key": eleven_key, "Content-Type": "application/json", "Accept": "audio/mpeg"}
    if j["kind"] == "reading":
        return post(f"https://api.elevenlabs.io/v1/text-to-speech/{urllib.parse.quote(a.voice)}?output_format=mp3_44100_128", headers,
                    {"text": j["text"], "model_id": "eleven_multilingual_v2", "language_code": "ar",
                     "voice_settings": {"stability": 0.7, "similarity_boost": 0.8, "style": 0, "speed": 0.85}})
    return post("https://api.elevenlabs.io/v1/sound-generation", headers, {"text": j["prompt"], "prompt_influence": 0.5})


done = failed = 0
for j in todo:
    label = j["file"].relative_to(DIST)
    try:
        data = run(j)
        j["file"].parent.mkdir(parents=True, exist_ok=True)
        j["file"].write_bytes(data)
        done += 1; print(f"  OK [{done + failed}/{len(todo)}] {label}")
    except Exception as e:  # keep going; report at the end
        failed += 1; print(f"  FAIL [{done + failed}/{len(todo)}] {label}: {e}", file=sys.stderr)
print(f"\nFinished: {done} written, {failed} failed. Run `node build.mjs` to refresh the offline ZIP.")
if cnt("reading"):
    print("Please listen through the readings: TTS can mispronounce fully-voweled Arabic; replace any wrong file with a teacher's recording (same name).")
