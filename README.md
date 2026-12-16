# Revs CarPad — System Architecture & Operations Guide

Revs CarPad is a self-contained, offline-capable Progressive Web App (PWA) built for museum floor tablets (Samsung Galaxy Tab A6, Lenovo Android Go) and volunteer/visitor smartphones. It runs entirely on free-tier infrastructure across **GitHub** and **Cloudflare**.

---

## 1. High-Level Architecture (How It All Hangs Together)

```text
+--------------------------------------------------------------------------------------+
|                     USER / TABLET BROWSER                                            |
|  - Public App:  https://carpad-pwa.revscarpad.workers.dev                            |
|  - Web Editor:  https://carpad-pwa.revscarpad.workers.dev/admin/#/collections/cars)  |
| (web editor requires a GitHub account added as a collaborator with wtnh - see below  |
+---------------------------------+----------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|               CLOUDFLARE EDGE (carpad-pwa Worker)                 |
|  1. worker.js checks for `carpad_auth` cookie or `?key=` token.   |
|  2. If valid, serves static PWA (`dist/`) + renews 400-day cookie.|
|  3. Sets `X-Robots-Tag: noindex, nofollow` to block search bots.  |
+-----------------+-------------------------------+-----------------+

                  |                               |
                  v                               v
+---------------------------------+   +-----------------------------+
|   BUNDLED APP & DATA (GitHub)   |   |  MEDIA ARCHIVE (Cloudflare) |
|   Repo: wtnh/carpad-pwa         |   |  R2 Bucket: carpad-assets   |
|   - 152 car JSON records        |   |  - 3,059 high-res photos    |
|   - Auxiliary menu JSON         |   |  - Reference PDFs           |
|   - Pre-cached WebP thumbnails  |   |  - Zero egress fees         |
+---------------------------------+   +-----------------------------+
                  ^
                  | (Commits edits via GitHub API)
+-----------------+-------------------------------------------------+
|               LIVE CONTENT EDITOR (Decap CMS)                     |
|  - Runs in browser at /admin/index.html                           |
|  - Authenticates via `carpad-oauth` Worker + GitHub OAuth App     |
|  - Every "Publish" commits JSON to GitHub -> triggers auto-build  |
+-------------------------------------------------------------------+
```

### The Four Core Building Blocks
1. **GitHub (`wtnh/carpad-pwa`):** The single source of truth for both the application source code and all structured text data (the 152 car JSON files, the Auxiliary Menu JSON, and the lightweight WebP card thumbnails).
2. **Cloudflare `carpad-pwa` (Worker + Static Assets):** Automatically watches the `main` branch on GitHub. Whenever a commit is pushed (either from your MacBook or when you click **Publish** in `/admin`), Cloudflare runs `npm run build` and deploys `worker.js` + `./dist` globally in ~45 seconds.
3. **Cloudflare R2 (`carpad-assets`):** An S3-compatible object storage bucket holding ~2.7 GB of full-resolution car photos, dash/engine photos, and reference PDFs. Keeping large binary media in R2 keeps the PWA lightweight (~5 MB offline cache) while streaming media on demand at \$0 bandwidth cost.
4. **Cloudflare `carpad-oauth` (Worker) + GitHub OAuth App:** A ~35-line serverless helper that completes the GitHub login handshake when an editor clicks **Login with GitHub** at `/admin/index.html`.

---

## 2. Repository File Map

| Path                                | Purpose |
| :---                                | :--- |
| `index.html`                        | App entry point with mobile viewport and iOS notch/Dynamic Island safe-area settings. |
| `src/App.vue`                       | Entire Vue 3 frontend: search/sort header, sticky `Jump to Station` bar, expandable car cards, photo lightbox, PDF modal, and Auxiliary Menu                                         drawer. |
| `src/types.ts`                      | TypeScript interfaces defining the structure of each car record and menu item. |
| `src/data/cars/*.json`              | **152 individual JSON files** (one per vehicle + engines). Edited automatically by Decap CMS or directly on your Mac. |
| `src/data/menu.json`                | Controls the folders, PDFs, and external links (including the Tally feedback form) inside the top-left `☰` drawer. |
| `public/thumbs/*.webp`              | Small pre-cached card thumbnails bundled directly into the PWA for instant offline scrolling. |
| `admin/index.html` & `src/admin.ts` | Entry point and custom live-preview templates for Decap CMS (`/admin/index.html`). |
| `public/admin/config.yml`           | Configures Decap CMS fields, GitHub repo target (`wtnh/carpad-pwa`), and `carpad-oauth` URL. |
| `worker.js`                         | Edge security gate: validates `?key=<ACCESS_TOKEN>`, issues the 400-day sliding `carpad_auth` cookie, and blocks unauthenticated                                                     visitors/bots (`403`). |
| `wrangler.jsonc`                    | Tells Cloudflare how to bind `./dist` to `worker.js` (`run_worker_first: true`). |
| `vite.config.ts`                    | Vite + Workbox PWA configuration (caches app shell and thumbnails offline while excluding `/admin` and large admin bundles). |
| `.env.production`                   | Stores `VITE_R2_URL` (the public `r2.dev` base URL for `carpad-assets`). |

---

## 3. Security & Access Control Model

* **Magic-Link Cookie Gate (`worker.js`):**
  * Visitors hitting `https://carpad-pwa.revscarpad.workers.dev/` without authorization receive an HTTP `403 Access restricted` response before any car data or HTML is served.
  * Opening the invite URL (`https://carpad-pwa.revscarpad.workers.dev/?key=<ACCESS_TOKEN>`) once verifies the token against the `ACCESS_TOKEN` runtime secret in Cloudflare, sets an     `HttpOnly; Secure; SameSite=Lax` cookie (`carpad_auth`), and redirects to the clean root URL (hiding the key from the browser bar).
  * **400-Day Sliding Renewal:** Every time an authorized tablet or phone opens CarPad, `worker.js` refreshes the 400-day cookie expiration—meaning active devices never expire.
  * **Bot Protection:** Every response includes `X-Robots-Tag: noindex, nofollow` so search engines do not index the URL.
* **Admin Protection (`/admin/index.html`):**
  * Anyone can load the login button at `/admin/index.html`, but Decap CMS cannot read or write any files unless the user logs in with a GitHub account that has **Collaborator**         write permissions on `wtnh/carpad-pwa`.

---

## 4. Common Operations & Maintenance

### A. Sharing CarPad with Testers & Setting Up Floor Tablets
1. Copy the invite link: `https://carpad-pwa.revscarpad.workers.dev/?key=<ACCESS_TOKEN>` (the exact value saved under **Cloudflare → `carpad-pwa` → Settings → Variables and             Secrets**).
2. **On Phones/Testers:** Email them that link. Once clicked, they can bookmark it or use **Share → Add to Home Screen** (iOS) / **⋮ → Add to Home screen** (Android).
3. **On Museum Tablets:** Open that `?key=...` link once in Chrome, then tap **⋮ → Add to Home screen** to create the standalone kiosk-style icon.

### B. Editing Cars or Menus via the Web CMS (`/admin`)
1. Open `https://carpad-pwa.revscarpad.workers.dev/admin/#/collections/cars` and click **Login with GitHub**.
2. Select **Collection Cars** (to edit titles, stations, sightline order, facts, photos, or articles) or **App Menus → Auxiliary Menu** (to edit drawer folders or external links).
3. Click **Publish** → **Publish now**. Cloudflare automatically rebuilds and deploys the updated site in ~45 seconds.
   * *Note for installed Home Screen PWAs:* Because PWAs cache files offline, an installed tablet shortcut downloads the update in the background on first open and displays it the       next time the app is closed and reopened.

### C. Uploading New Photos or Reference PDFs to R2
1. Open **Cloudflare Dashboard → R2 Object Storage → `carpad-assets`** (or connect via an S3 client like Cyberduck using your R2 API keys).
2. Upload the `.jpg`/`.webp`/`.pdf` into the appropriate folder (e.g., `cars/1935-duesenberg-sj/new-doc.pdf`).
3. Copy the object's relative key (`cars/1935-duesenberg-sj/new-doc.pdf`) and paste it into the car's **Photos**, **Dash & Engine**, or **Articles & PDF Buttons** list in `/admin`.

### D. Working Locally on Your PC
Whenever you make code changes on your PC inside `~/Desktop/CarPad-Project/staged/to-github`, **always pull first** so your PC stays in sync with commits made via the web `/admin` editor:
```bash
cd ~/Desktop/CarPad-Project/staged/to-github
git pull --rebase origin main
# ... make edits ...
git add -A
git commit -m "Describe your change"
git push origin main
```

### E. Rotating Access or Inviting Future Collaborators
* **Revoke/Rotate Volunteer Link:** Edit `ACCESS_TOKEN` under **Cloudflare → `carpad-pwa` → Settings → Variables and Secrets** to a new passphrase. All existing cookies immediately stop working until users open the new `?key=` link.
* **Add Another Content Editor (When Ready):** In GitHub (`wtnh/carpad-pwa`), go to **Settings → Collaborators → Add people** and enter their GitHub username.

### F. Deploying to Older Android Tablets (Android 5.1.1 / Legacy Devices)

Older Android devices (e.g., Samsung Galaxy Tab A6 running Android 5.1.1) lack modern Let's Encrypt root CAs (such as **ISRG Root YE** / **ISRG Root X2**) in their system trust stores, causing Chrome to display `NET::ERR_CERT_AUTHORITY_INVALID` and drop the 400-day `carpad_auth` cookie.

Follow these steps to manually trust the Let's Encrypt root CA on legacy tablets:

1. **Download the Root Certificate:**
   * Go to [Let's Encrypt Certificates](https://letsencrypt.org/certificates/).
   * Under **ISRG Root YE**, download the **pem** (or **der**) file under *Certificate details (self-signed)*.

2. **Transfer to Tablet via ADB:**
   * Connect the tablet to your Mac via USB and enable **USB Debugging** in Developer Options.
   * Open Terminal and push the certificate to the tablet's Downloads folder:
     ```bash
     adb push /path/to/isrg-root-ye.pem /sdcard/Download/
     ```

3. **Install Credentials in Android Settings:**
   * On the tablet, open **Settings** → **Lock screen and security** → **Other security settings**.
   * Tap **Install from device storage** and select the `.pem` file from `Download`.
   * Set **Credential Use** to **VPN and apps**, name the certificate (e.g., `ISRG Root YE`), and confirm (set a screen lock PIN if prompted).
   * Verify it appears under **View security certificates** → **User** tab.

4. **Verify Access:**
   * Force-close and reopen Chrome.
   * Navigate to your invite link: `https://carpad-pwa.revscarpad.workers.dev/?key=<YOUR_SECRET_KEY>`.
   * Confirm HTTPS renders trusted (no red warning) and the `carpad_auth` cookie saves properly across reloads.
