# Deploying Gamified.fun with Laravel Forge on a DigitalOcean droplet

This guide takes the site from this folder to a live HTTPS address. It uses a DigitalOcean droplet that Laravel Forge creates and manages.

> **This is not a Laravel or PHP app.** Gamified.fun is a static site. `node build.mjs` turns `src/` and `art/` into plain files in `dist/` (`index.html`, 15 lesson pages, `asset-manifest.json`, and the optional `audio/` and `assets/` folders). Nginx only serves those files. There is no PHP, database, queue, `.env`, `composer install` or `npm install`. That changes several Forge defaults, and this guide points out each one.

Forge labels below come from the Forge docs as of December 2026 (`laravel.com/forge/docs`). Forge renames buttons now and then, so if a label differs a little, look for the nearest match.

---

## Contents

1. [What you need](#1-what-you-need)
2. [How the deployment works](#2-how-the-deployment-works)
3. [Prepare the repository (on your PC)](#3-prepare-the-repository-on-your-pc)
4. [Connect DigitalOcean and source control to Forge](#4-connect-digitalocean-and-source-control-to-forge)
5. [Create the server (droplet)](#5-create-the-server-droplet)
6. [Set up and check the server over SSH](#6-set-up-and-check-the-server-over-ssh)
7. [Create the site](#7-create-the-site)
8. [Deploy script](#8-deploy-script)
9. [Nginx configuration for a static site](#9-nginx-configuration-for-a-static-site)
10. [Domain, DNS and HTTPS](#10-domain-dns-and-https)
11. [First deployment and checks](#11-first-deployment-and-checks)
12. [Day-to-day: updating the site](#12-day-to-day-updating-the-site)
13. [Optional audio and sprite files](#13-optional-audio-and-sprite-files)
14. [Rollback](#14-rollback)
15. [Troubleshooting](#15-troubleshooting)
16. [Command reference](#16-command-reference)

---

## 1. What you need

| Item | Notes |
|---|---|
| Laravel Forge account | An active subscription. Let's Encrypt renewal also needs it. |
| DigitalOcean account | With a payment method. Forge creates the droplet in your account. |
| GitHub, GitLab or Bitbucket account | Holds the repository Forge deploys from. This guide uses GitHub. |
| A domain name | For example `gamified.fun`. You need access to its DNS settings. |
| Git and Node.js 18+ on your PC | `node build.mjs` must already work locally. |
| An SSH key on your PC | For logging in to the server as `forge`. |

Create an SSH key if you don't have one (PowerShell):

```powershell
ssh-keygen -t ed25519 -C "forge-gamified"
```

```powershell
Get-Content $HOME\.ssh\id_ed25519.pub
```

You will paste the second command's output (the **public** key) into Forge.

---

## 2. How the deployment works

```
your PC ──git push──▶ GitHub ──push-to-deploy webhook──▶ Forge
                                                           │
                                     DigitalOcean droplet ◀┘ (Forge runs the deploy script over SSH)
                                     /home/forge/gamified.fun/
                                       ├── releases/<new>/      ← git clone, then: node build.mjs
                                       │     └── dist/          ← Nginx web root
                                       └── current ──▶ releases/<new>   (switched only after a good build)
```

* The repository holds the sources (`src/`, `build.mjs`, and the finished art in `art/rig/` and `art/home/`), plus a committed copy of `dist/`. The server always rebuilds `dist/` from the sources, so what goes live matches the code.
* On every deploy, Forge clones a fresh release, runs `node build.mjs` on the server, and then points `current` at the new release. Visitors never see a half-built site.
* Nginx serves `/home/forge/gamified.fun/current/dist`.

The build uses only Node's built-in modules (`fs`, `path`, `url`). The project has no `package.json` and no dependencies, so the server only needs `node`.

---

## 3. Prepare the repository (on your PC)

The project is already a Git repository on GitHub:

```
origin  https://github.com/muhammedjailam/gamified.fun.git   (branch: main)
```

Forge deploys straight from it, so there is nothing to create here. Just check these three things before the first deploy.

### 3.1 Secrets stay out of Git

`.env.txt` holds the OpenAI and ElevenLabs API keys. The project's `.gitignore` already excludes it (along with `.env`, `.env.*`, `.claude/`, `art/archive/` and `art/pilot/`). Confirm it before every push that touches config. Each path must be printed back, which means "ignored":

```powershell
git check-ignore -v .env.txt .claude
```

This must print nothing (it means `.env.txt` is not tracked):

```powershell
git ls-files .env.txt
```

> If `.env.txt` ever gets committed and pushed, removing it in a later commit is **not enough**. It stays in the history. Revoke both keys in the OpenAI and ElevenLabs dashboards and create new ones.

### 3.2 What the repository contains, and what the server uses

| Path | Used on the server? |
|---|---|
| `build.mjs`, `src/` | **Yes.** The deploy script runs `node build.mjs`. |
| `art/rig/<theme>/*.webp` + `rig.json` | **Yes.** Character sprites, inlined into each lesson. |
| `art/home/*.webp`, `art/home/cards/` | **Yes.** Home-page art, inlined into `index.html`. |
| `dist/` (the built HTML and `asset-manifest.json`) | Committed, but the server **rebuilds** it on every deploy, so a stale `dist/` in Git does no harm. |
| `dist/audio/`, `dist/assets/` (if you generate them) | **Yes**, served as is. `build.mjs` does not make these (see [§13](#13-optional-audio-and-sprite-files)). |
| `art/raw/`, `art/home/raw/`, `art/home/refs/`, `pages/`, `tools/` | No. They are working files and references. Nginx never serves them, because only `dist/` is public. |

The repository is about 260 MB, mostly `art/raw/`. That works, but with zero-downtime deployments Forge clones it again for every release and keeps the last 4, so allow about 1 GB of disk for releases (the smallest droplet has 25 GB) and expect each clone to take a little longer. To slim it down later, you can stop tracking the raw art without deleting it from your PC (`git rm -r --cached art/raw art/home/raw art/home/refs`, then add those folders to `.gitignore` and commit). Earlier commits still contain the files, though.

### 3.3 The build works from a clean checkout

The server builds from exactly what is pushed, so check that a fresh clone builds (this catches art you forgot to commit):

```powershell
git clone https://github.com/muhammedjailam/gamified.fun.git "$env:TEMP\gamified-check"
```

```powershell
node "$env:TEMP\gamified-check\build.mjs"
```

```powershell
Remove-Item -Recurse -Force "$env:TEMP\gamified-check"
```

The build should list all 15 lessons and `index.html`, with `(sprite rig)` after each lesson.

## 4. Connect DigitalOcean and source control to Forge

### 4.1 DigitalOcean (server provider)

1. In Forge, open your organization's settings → **Server providers** → **Add provider**.
2. Select **DigitalOcean** → **Add provider** → **Login with DigitalOcean**, and approve the OAuth request in the DigitalOcean window.

### 4.2 GitHub (source control)

1. In Forge settings → **Source control**, connect **GitHub** and authorise access to the `muhammedjailam/gamified.fun` repository. With a GitHub organization, grant access to that organization.

### 4.3 Your SSH key

1. In Forge settings → **Security** (organization SSH keys) or your account's **SSH** tab, add the public key from [§1](#1-what-you-need).
   Forge installs organization keys for the `forge` user on every new server. To add a key to one server only, use that server's **Settings** → **SSH**.

---

## 5. Create the server (droplet)

1. Click **New server** (on the organization overview or the **Servers** tab).
2. **Name:** `gamified-web`. **Provider:** DigitalOcean (the connection from §4.1). Click **Continue**.
3. **Server type:** **Web server**. It installs Nginx, PHP, Node.js and Supervisor, with no database or cache, which is the leanest Forge option for static files. An **App server** also works but installs a database you won't use.
4. **Region:** the one closest to your learners, for example `LON1`/`AMS3`/`FRA1` for Europe, `NYC`/`SFO` for the Americas, `SGP1`/`BLR1` for Asia.
5. **Size:** the smallest Basic droplet (1 vCPU / 1 GB RAM) is plenty. The whole built site is about 8 MB, and the build takes a few seconds. You can resize later in DigitalOcean if you add the 704 audio clips and traffic grows.
6. **OS:** Ubuntu 26.04 (Forge's only option for new servers since August 2026).
7. Leave the database **unselected** if offered.
8. Create the server. Provisioning takes about 10–15 minutes.

When it finishes, Forge shows the droplet's **public IP address** and a **sudo password** for the `forge` user. **Save the sudo password in your password manager now.** Forge does not keep it and won't show it again.

Forge's provisioning already does these, so you don't need to:

* installs Nginx, the latest Node.js LTS, Git and the `forge` user
* disables password SSH logins (key only)
* turns on UFW with only ports **22, 80 and 443** open
* connects as `root` itself, so it can manage the server

---

## 6. Set up and check the server over SSH

Everything below runs on the droplet. Connect from PowerShell, using the IP that Forge shows:

```powershell
ssh forge@<SERVER_IP>
```

### 6.1 Check the basics

Check the OS version:

```bash
lsb_release -a
```

The build needs Node 18 or newer:

```bash
node -v
```

```bash
git --version
```

```bash
nginx -v
```

The firewall should allow only 22, 80 and 443:

```bash
sudo ufw status verbose
```

```bash
systemctl status nginx --no-pager
```

```bash
free -h
```

```bash
df -h /
```

### 6.2 (Optional) Upgrade Node.js

Forge installs the latest LTS at provisioning, so you can usually skip this. Upgrade only if `node -v` shows something older than 18, or you want a newer major version. This is the NodeSource method from the Forge docs:

```bash
sudo apt-get update
```

```bash
sudo apt-get install -y ca-certificates curl gnupg
```

```bash
sudo mkdir -p /etc/apt/keyrings
```

```bash
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | sudo gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
```

```bash
NODE_MAJOR=22 && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" | sudo tee /etc/apt/sources.list.d/nodesource.list
```

```bash
sudo apt-get update && sudo apt-get install -y nodejs
```

```bash
node -v
```

### 6.3 (Optional) Swap space on a 1 GB droplet

Building a single page needs very little memory, but a swap file guards against memory running out when you later run other tools on the box. Check whether swap already exists:

```bash
swapon --show
```

If that prints nothing:

```bash
sudo fallocate -l 1G /swapfile
```

```bash
sudo chmod 600 /swapfile
```

```bash
sudo mkswap /swapfile
```

```bash
sudo swapon /swapfile
```

```bash
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

```bash
swapon --show
```

### 6.4 (Optional) Timezone and automatic security updates

```bash
sudo timedatectl set-timezone UTC
```

```bash
sudo apt-get install -y unattended-upgrades
```

```bash
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 6.5 Check that the server can reach GitHub

The first time, accept GitHub's host key when asked. The command should print "You've successfully authenticated" (if Forge added a deploy key) or "Permission denied" (fine when Forge clones over its GitHub integration). Either way, it confirms the server can reach GitHub:

```bash
ssh -T git@github.com
```

```bash
exit
```

---

## 7. Create the site

On the server page in Forge, create a new site:

| Setting | Value |
|---|---|
| **Domain** | `gamified.fun` (the main domain; you will add `www` in §10). Every site also gets a free `*.on-forge.com` address you can test on. |
| **Framework / project type** | **Other** (or **Custom**). Not Laravel, Statamic, Nuxt or Next.js. |
| **Repository** | GitHub → `muhammedjailam/gamified.fun` |
| **Branch** | `main` |
| **Advanced settings → Web directory** | `/dist` |
| **Advanced settings → PHP version** | Any, or none if offered. It's unused. |
| **Advanced settings → Zero-downtime deployments** | **On** (the default). This can only be chosen when the site is created. |
| **Advanced settings → Push to deploy** | **On** |
| **Advanced settings → Install Composer dependencies** (if shown) | **Off**. There is no `composer.json`. |
| **Deploy key** (only for a repository Forge can't reach through its GitHub connection) | Let Forge generate one, then add it in GitHub → repository → **Settings → Deploy keys** (read-only). |

Click to create the site. Don't deploy yet: set the deploy script and Nginx config first.

> **Why `/dist`:** with zero-downtime deployments, Forge points Nginx at `/home/forge/gamified.fun/current/dist`. Forge no longer installs a placeholder `index.html`, so until the first build succeeds, the address answers **403 Forbidden**. That is expected.

---

## 8. Deploy script

Open the site's **Deployments** tab and replace the whole deploy script with this:

```bash
$CREATE_RELEASE()

cd $FORGE_RELEASE_DIRECTORY

echo "Deploying ${FORGE_DEPLOY_COMMIT:-unknown} from $FORGE_SITE_BRANCH"
node -v

# Make sure dist/ exists (harmless when it is already in the clone)
mkdir -p dist

# Build the 15 lessons + home page + asset manifest
node build.mjs

# Refuse to switch the live site to a broken build
test -s dist/index.html
test "$(ls dist/lesson-*.html | wc -l)" -eq 15

# Stop secrets or sources being served (they're outside dist/, but make sure)
rm -f dist/.env* dist/*.env

$ACTIVATE_RELEASE()
```

What each part does:

* `$CREATE_RELEASE()` clones the commit into a new folder under `releases/`.
* `node build.mjs` builds into the release's own `dist/`. Add `--embed-fonts` only if you have committed `.woff2` files in `src/fonts/`.
* If any line fails (build error, missing `index.html`, not exactly 15 lessons), the script stops before `$ACTIVATE_RELEASE()`, so the live site stays on the previous good release and Forge emails you about the failed deploy.
* `$ACTIVATE_RELEASE()` switches the `current` symlink to the new release. Forge keeps the last 4 releases by default.
* There is **no** `composer install`, `npm ci`, `php artisan …` or `$RESTART_QUEUES()`. Delete those lines if Forge pre-filled any.

When you add more lessons to `src/lessons.mjs`, change `15` in the check to the new number of lessons.

### If you turned zero-downtime deployments off

Use this script instead (it builds in place, so the site can briefly show half-written files):

```bash
cd /home/forge/gamified.fun
git pull origin $FORGE_SITE_BRANCH
mkdir -p dist
node build.mjs
test -s dist/index.html
```

### Environment variables

The site needs none. Don't put the OpenAI or ElevenLabs keys on the server: the generators (`tools/*.mjs`, `tools/*.py`) run only on your PC, and their output is committed.

---

## 9. Nginx configuration for a static site

Forge writes an Nginx config meant for PHP. It works for static files, but sends unknown paths to a non-existent `index.php` and sets no caching. Open the site's **Nginx configuration** editor (the site's settings menu, "Edit Nginx configuration"). Change **only** the parts below, and leave Forge's `include forge-conf/...` lines and SSL lines exactly as they are, because Forge edits those itself when it installs certificates.

**1. Confirm the root** points at the build output:

```nginx
root /home/forge/gamified.fun/current/dist;
```

**2. Use plain HTML files as the index**. Remove `index.php` if present:

```nginx
index index.html;
```

**3. Replace the `location / { ... }` block.** Forge's version ends in `/index.php?$query_string`; this one returns a real 404:

```nginx
location / {
    try_files $uri $uri/ =404;
}
```

**4. Delete the PHP block** (`location ~ \.php$ { ... fastcgi_pass ... }`). Nothing here is PHP.

**5. Add these blocks** inside the same `server { ... }` block, after `location /`:

```nginx
# Lesson pages and the home page embed all their code and art, so a deploy
# changes them in place. Browsers must always check for a newer copy (they
# still get a fast 304 when nothing changed).
location ~* \.html$ {
    add_header Cache-Control "no-cache" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    try_files $uri =404;
}

# Optional generated readings, SFX and sprites. Their file names don't change
# when a file is re-recorded, so cache for a week, not a year.
location ~* ^/(audio|assets)/.+\.(mp3|png|webp)$ {
    add_header Cache-Control "public, max-age=604800" always;
    access_log off;
    # The game probes for optional files; don't fill the error log with misses.
    log_not_found off;
    try_files $uri =404;
}

# The sprite prompt manifest is for the generator scripts, not for visitors.
location = /asset-manifest.json {
    return 404;
}

# Never serve dotfiles (.git, .env …) even if one ends up in dist/.
location ~ /\.(?!well-known) {
    deny all;
}
```

**6. Compression.** Each lesson is about 450 KB of HTML with inlined code and images, and gzip shrinks the text parts a lot. Forge's main `nginx.conf` normally enables gzip already. You can confirm it on the server:

```bash
grep -n "gzip" /etc/nginx/nginx.conf
```

If it's off, add this to the site's `server` block:

```nginx
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css application/javascript application/json image/svg+xml;
```

(`text/html` is always compressed when gzip is on.)

Save. Forge tests the config and reloads Nginx. To check by hand over SSH:

```bash
sudo nginx -t
```

```bash
sudo systemctl reload nginx
```

If you ever break the config, the editor has **Reset to Default**.

> Hiding `asset-manifest.json` is optional: it only contains image and sound prompts and reading texts. Remove that block if you'd rather keep it public.

---

## 10. Domain, DNS and HTTPS

### 10.1 DNS records

At your DNS host (DigitalOcean **Networking → Domains** or your registrar), create:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `@` | `<SERVER_IP>` | 3600 |
| A | `www` | `<SERVER_IP>` | 3600 |
| AAAA (only if you enabled IPv6 on the droplet) | `@` and `www` | droplet IPv6 | 3600 |

If you manage DNS in DigitalOcean, you can use `doctl`. These commands run on your PC, after `doctl auth init`:

```powershell
doctl compute domain create gamified.fun --ip-address <SERVER_IP>
```

```powershell
doctl compute domain records create gamified.fun --record-type A --record-name www --record-data <SERVER_IP> --record-ttl 3600
```

```powershell
doctl compute domain records list gamified.fun
```

Check that DNS has updated:

```powershell
Resolve-DnsName gamified.fun -Type A
```

```powershell
Resolve-DnsName www.gamified.fun -Type A
```

### 10.2 Add the domains in Forge

1. On the site's **Domains** tab, make sure `gamified.fun` is the primary domain and add `www.gamified.fun`.
2. Pick a single canonical address: choose **Redirect from `www.`** (Forge's recommended option), so `www.gamified.fun` → `gamified.fun`.

> **Choose the final address before people start using the site.** Learner progress is stored in the browser's `localStorage`, which is kept **separately for each address**. `https://gamified.fun`, `https://www.gamified.fun`, `http://gamified.fun` and the `*.on-forge.com` test address each have their own storage. If learners start on one address and you later move to another, their progress seems to vanish (it's still in the old address's storage; the dashboard's **Back up progress** / **Restore backup** buttons can move it). The redirects in §10.2 and §10.3 keep everyone on one address from day one.

### 10.3 Let's Encrypt certificate

On the site's **Domains** tab, add a **Let's Encrypt** certificate for `gamified.fun` (Forge covers `www.` too). Choose a verification method:

* **DNS-01 (Forge recommends this):** Forge shows one **CNAME** record pointing to a `verify-…ssl.on-forge.com` target. Add it at your DNS host exactly as shown and **leave it there for good**, because renewals use it.
* **HTTP-01:** works once the A records from §10.1 resolve to the droplet and port 80 is open (it is by default).

Forge installs the certificate, redirects HTTP to HTTPS, and renews automatically when the certificate is within 21 days of expiry.

Check from your PC:

```powershell
curl.exe -sI http://gamified.fun
```

```powershell
curl.exe -sI https://www.gamified.fun
```

```powershell
curl.exe -sI https://gamified.fun
```

Expected: the first two answer `301` with `Location: https://gamified.fun/...`, and the last answers `200`.

---

## 11. First deployment and checks

1. On the site's **Deployments** tab, click **Deploy now**.
2. Open the deployment log. You should see `node build.mjs` print a line per lesson, ending with:

   ```
     ✓ lesson-15-wisdom-and-completion.html    38 items  ... KB  (sprite rig)
     ✓ index.html (parent dashboard)

   Done → dist/index.html
   ```

3. Check over SSH:

   ```bash
   ls -l /home/forge/gamified.fun/current
   ```

   ```bash
   ls /home/forge/gamified.fun/current/dist
   ```

   ```bash
   ls /home/forge/gamified.fun/releases
   ```

4. Check from your PC:

   ```powershell
   curl.exe -s -o NUL -w "%{http_code} %{size_download} bytes`n" https://gamified.fun/
   ```

   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" https://gamified.fun/lesson-01-alphabet.html
   ```

   ```powershell
   curl.exe -sI --compressed https://gamified.fun/lesson-01-alphabet.html
   ```

   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" https://gamified.fun/.env.txt
   ```

   Expected: `200` for the first two. The third shows `content-encoding: gzip` and `cache-control: no-cache`. The last answers `404` or `403`.

5. In a browser, open `https://gamified.fun`, choose a reader, play a few items of Lesson 1, and go back to the home page. The progress bar should show the stars you earned. Check that the Arabic text uses the web fonts: they come from Google Fonts, so the browser needs internet access.

---

## 12. Day-to-day: updating the site

With push-to-deploy on, publishing is just:

```powershell
node build.mjs
```

```powershell
git add -A
```

```powershell
git commit -m "Describe the change"
```

```powershell
git push
```

Running the build locally first catches errors before they reach the server. The server builds again from the committed sources.

Forge deploys each push to `main` automatically. To deploy without pushing (for example from CI or a script), copy the **Deploy hook** URL from the site's **Deployments** tab and call it:

```powershell
curl.exe -X POST "<DEPLOY_HOOK_URL>"
```

Treat that URL like a password. If it leaks, click the refresh icon next to it in Forge to issue a new one.

Forge emails you when a deployment fails. You can also send notifications to Slack, Discord or Telegram from the site's settings.

### Updating art or adding a world

Run the paid pipelines (`tools/make-rig.mjs`, `tools/make-home-art.mjs`, `tools/generate-assets.mjs`) and the processing scripts **on your PC**, exactly as the README describes. Then commit the results in `art/rig/`, `art/home/` or `dist/audio/` and push. The server never needs the API keys or Python.

---

## 13. Optional audio and sprite files

`build.mjs` does **not** create `dist/audio/` (ElevenLabs readings and sound effects) or `dist/assets/` (painted obstacle sprites). The generators write them on your PC, so they must be committed for the server to have them. Commit them like any other file:

```powershell
git add dist/audio dist/assets
```

```powershell
git commit -m "Add reading audio and SFX"
```

```powershell
git push
```

All 704 readings plus 9 SFX come to roughly 10–40 MB of MP3s, which is fine in Git. **Listen to every reading before publishing.** Text-to-speech can mispronounce fully-voweled Arabic and Qurʾānic text, and a wrong file should be replaced by a teacher's recording with the same name (see the README).

Until those files exist, the games use synthesised sounds. They also try to load `audio/sfx/correct.mp3` once to see whether recordings exist, so a few 404s for `/audio/...` in the access log are normal. The `log_not_found off` line in §9 keeps them out of the error log.

---

## 14. Rollback

**Preferred: undo the change in Git.** This leaves a clear history:

```powershell
git revert HEAD
```

```powershell
git push
```

**Emergency: point `current` back at the previous release** on the server (Forge keeps the last 4):

```bash
cd /home/forge/gamified.fun
```

List the releases, newest last:

```bash
ls -1tr releases
```

```bash
ln -sfn /home/forge/gamified.fun/releases/<PREVIOUS_RELEASE> current
```

```bash
ls -l current
```

The switch is instant, and Nginx doesn't need a reload. The next deploy replaces it, so fix the problem in Git too.

---

## 15. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| **403 Forbidden** on the home page | No `index.html` in the web root: never deployed, the build failed, or the web directory isn't `/dist` | Check the deployment log. Run `ls /home/forge/gamified.fun/current/dist`. Check `root` in the Nginx config (§9). |
| **502 / 504** or a PHP error page | The PHP `location` block is still in the Nginx config | Remove it (§9, step 4) and use `try_files $uri $uri/ =404;` |
| Deploy fails at `node build.mjs` with `ENOENT … art/rig/…` or `art/home/…` | Art wasn't committed, or `.gitignore` excluded too much | Run `git ls-files art/rig art/home` locally, then add and push what's missing |
| Deploy fails with `ENOENT … dist/…` | The `dist/` folder doesn't exist in the fresh clone | Keep `mkdir -p dist` in the deploy script (§8) |
| Deploy fails with `SyntaxError: Cannot use import statement` or `node: command not found` | Node is missing or older than 18 | Run `node -v` over SSH. Upgrade Node (§6.2). |
| Deploy fails at `test "$(ls dist/lesson-*.html …" -eq 15` | The number of lessons changed | Update the number in the deploy script |
| Deploy fails cloning the repository | Forge has no access to the repository | Re-authorise GitHub in Forge (§4.2), or add the site's deploy key in GitHub (§7) |
| Changes don't show after a deploy | Browser cache, or the deploy didn't run | Check the latest deployment on the **Deployments** tab. Hard-refresh (Ctrl+F5). The `.html` files are `no-cache`, so a normal reload should get the new version once the deploy has finished. |
| A learner's progress "disappeared" | They used a different address (www, http, the on-forge.com test domain, or another browser) | Use one address with redirects (§10.2). Move progress with **Back up progress** / **Restore backup** on the Grown-ups screen. |
| Arabic shows in a plain system font | Google Fonts blocked or offline | Expected offline. To bundle fonts, put the `.woff2` files in `src/fonts/`, commit them, and add `--embed-fonts` to the build line in the deploy script. |
| Let's Encrypt fails | DNS not updated yet (HTTP-01), or the CNAME is wrong or missing (DNS-01) | Run `Resolve-DnsName` (§10.1). Use the exact CNAME Forge shows. |
| Certificate stopped renewing | The DNS-01 CNAME was removed, or the Forge subscription lapsed | Restore the CNAME, then renew from the **Domains** tab |

Useful logs on the server:

```bash
sudo tail -n 100 /var/log/nginx/gamified.fun-error.log
```

```bash
sudo tail -n 100 /var/log/nginx/access.log
```

```bash
ls /var/log/nginx/
```

Forge names its per-site Nginx logs after the domain. The last command lists the exact file names.

---

## 16. Command reference

### On your PC (PowerShell)

| Task | Command |
|---|---|
| Build locally | `node build.mjs` |
| Preview locally | `node tools/serve.mjs` → http://localhost:8765 |
| Check that secrets are ignored | `git check-ignore -v .env.txt` |
| Publish | `git add -A`, then `git commit -m "…"`, then `git push` |
| Deploy without a push | `curl.exe -X POST "<DEPLOY_HOOK_URL>"` |
| Log in to the server | `ssh forge@<SERVER_IP>` |
| Check DNS | `Resolve-DnsName gamified.fun -Type A` |
| Check HTTPS and headers | `curl.exe -sI https://gamified.fun/` |

### On the server (`ssh forge@<SERVER_IP>`)

| Task | Command |
|---|---|
| Live release | `ls -l /home/forge/gamified.fun/current` |
| Built files | `ls /home/forge/gamified.fun/current/dist` |
| Rebuild the live release by hand | `cd /home/forge/gamified.fun/current && node build.mjs` |
| Test and reload Nginx | `sudo nginx -t && sudo systemctl reload nginx` |
| Nginx error log | `sudo tail -n 100 /var/log/nginx/gamified.fun-error.log` |
| Firewall status | `sudo ufw status verbose` |
| Node version | `node -v` |
| Disk and memory | `df -h /` and `free -h` |

Replace `gamified.fun`, `<SERVER_IP>` and `<DEPLOY_HOOK_URL>` with your own values throughout.
