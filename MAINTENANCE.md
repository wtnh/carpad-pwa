# Revs CarPad — System Architecture & Handoff Guide

## 1. Live URLs
- **Public App (Invite Link):** https://carpad-pwa.revscarpad.workers.dev/?key=REVS-CARPAD-2027
  *(Opening once with `?key=` sets a 400-day sliding cookie; subsequent visits do not need `?key=`.)*
- **Web Content Editor (Decap CMS):** https://carpad-pwa.revscarpad.workers.dev/admin/#/collections/cars
  *(Log in with GitHub. Any collaborator added to `wtnh/carpad-pwa` on GitHub can edit cars and menus.)*

## 2. Where Everything Lives (All Free Tier)
1. **GitHub (`wtnh/carpad-pwa`):**
   - `src/data/cars/*.json` — All 152 car records (edited via `/admin` or directly as JSON).
   - `src/data/menu.json` — Auxiliary Menu folders and external links (including Tally feedback form).
   - `public/thumbs/*.webp` — Pre-cached card thumbnails bundled into the PWA.
   - `worker.js` — Cloudflare Worker handling the `?key=` magic-link cookie gate.
2. **Cloudflare Workers & Pages (`revscarpad` account):**
   - **`carpad-pwa`:** Builds and hosts the Vue 3 PWA (`npm run build` -> `dist`).
     - *Secrets (`Settings -> Variables and Secrets`):* `ACCESS_TOKEN` (the invite link key).
   - **`carpad-oauth`:** ~35-line Worker handling GitHub OAuth login for `/admin`.
     - *Secrets:* `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (from GitHub Developer Settings -> OAuth Apps -> `Revs CarPad CMS`).
3. **Cloudflare R2 (`carpad-assets` bucket):**
   - Stores all high-resolution gallery photos, dash/engine photos, and reference PDFs (`cars/...`).
   - Public URL configured in `.env.production` (`VITE_R2_URL`).

## 3. Common Maintenance Tasks
- **Edit a Car or Menu Item:** Open `/admin/index.html`, log in with GitHub, make changes, and click **Publish**. Cloudflare rebuilds automatically in ~45 seconds (or click **Retry deployment** under `carpad-pwa -> Deployments`).
- **Add New Photos or PDFs:** Upload files to Cloudflare **R2 -> `carpad-assets`** (or via Cyberduck S3), then paste the relative path (e.g. `cars/my-car/photo.jpg`) into the car record in `/admin`.
- **Rotate the Volunteer Access Link:** Update `ACCESS_TOKEN` under **Cloudflare -> `carpad-pwa` -> Settings -> Variables and Secrets**, then email the new `/?key=<NEW_TOKEN>` link to volunteers and open it once on each floor tablet.
- **Add a New Editor:** In GitHub (`wtnh/carpad-pwa`), go to **Settings -> Collaborators** and add their GitHub username.
