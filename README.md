# Voyage Albanie — local copy

A local reproduction of [voyage-albanie.al](https://voyage-albanie.al/), refreshed on December 22, 2026. Includes 115 public pages: home, about, services, contact, destinations, activities, tour details, archive pages and the site's French routes. Original public markup, images, logos, fonts and theme styles are stored in this folder.

Requires Node.js 18.18 or newer. Running the site requires no dependency installation.

```powershell
cd voyage-albanie
npm start
```

Open **http://localhost:4175**. French homepage: **http://localhost:4175/fr/**. To change the port, set `$env:PORT = "4176"` before starting. The server binds to this computer only.

Includes responsive navigation, hero and testimonial carousels, the contact side panel, language switching, local page search, destination sorting, tour tabs, itinerary toggles, photo viewing, and a wishlist stored in this browser. Archive text searches and taxonomy filters apply to the trips on the current captured page; pagination opens the other captured pages.

Contact, newsletter and tour enquiry forms validate input and save requests to `.data/requests.jsonl`. Confirmations explicitly state that requests have **not been sent to Voyage Albanie**. “Check Availability” opens the local enquiry form. Live inventory, payments, account authentication, email delivery and the WordPress dashboard are not included. Phone, email, social and WhatsApp links retain their external destinations.

The French routes preserve the reference site's translations, including any text the original leaves in English. Some original destinations sections are empty in the source; these are retained. Six unused theme font files return 404 on the original site and are recorded in `reference/assets.json`.

Files:

- `index.html` and page folders: captured pages with local URLs.
- `assets/`: downloaded public assets and styles, including CSS dependencies.
- `local.js`, `local.css`: local interactions, form handling and accessibility additions.
- `server.mjs`: static hosting, search, taxonomy index and local submissions.
- `reference/`: original source captures, page/asset inventories, screenshots and verification scripts. Reference and submission files are not publicly served.

Run `npm ci` before using the development tools. Run `npm run refresh` to recapture the live pages, download fresh copies of assets (including files whose URLs have not changed), and apply the performance optimizations. Without `--refresh`, `node reference/clone.mjs` reuses local captures and downloads. Review the resulting Git diff and `reference/assets.json` for capture failures before using an update.

`npm run optimize` generates compressed WebP variants up to 1920 pixels wide, adds responsive image sources and dimensions, lazy-loads content images, exposes and preloads the first hero image in HTML, defers scripts in dependency order, and generates minified CSS with `font-display: swap`. Original captures and assets remain available. Generated images and CSS use content hashes; commit them together with the pages and the manifests `reference/image-variants.json` and `reference/optimized-css.json`. Repeat runs reuse the generated images. The server requires no image-processing dependencies at runtime.

The included Node server negotiates Brotli/gzip for HTML, CSS, JavaScript and SVG, validates cached files with ETags, and caches generated assets for a year. HTML revalidates on each visit. If hosting these files on another server or CDN, configure compression and cache headers there as well; `server.mjs` settings only apply when running this server.

With a server running on port 4176, `npm run test:performance` measures desktop/mobile transfers, image dimensions, layout shifts and image loading; `npm run test:http` checks compression, caching and private file protection. Set `SITE_URL` to test another address. Use `node reference/performance.mjs --baseline` before a change to record a comparison. These unthrottled local measurements are not Lighthouse scores.

Run `npm run check` for JavaScript syntax checks and `npm run audit:pages` to audit all internal page links. For browser verification, install the pinned development dependency and Chromium:

```sh
npm ci
npx playwright install chromium
```

With the server running on port 4175, run `npm run test:browser`. Synthetic submissions are removed after verification. No API keys or environment file are needed.

The original December 18 desktop and mobile captures were compared after scrolling through lazy content. At 1440 × 1000, both page heights were 5885 pixels; at 390 × 844, both were 7651 pixels with no horizontal overflow. Regenerate screenshots and measurements for the current capture with `node reference/compare.mjs`; output is in `reference/comparison.json` and the accompanying PNGs.

The navbar was additionally compared at widths of 1440, 1280, 1024, 768 and 390 pixels. Logo, navigation, buttons, spacing and font measurements match the original. The mobile menu uses the original active-link styling and animated plus/minus toggle, including its expanded submenu layout. Comparison captures and measurements are in `reference/header/`; rerun them with `node reference/header-compare.mjs`.

Git includes the runnable pages, assets, source code, capture/verification scripts, and the two manifests `reference/pages.json` and `reference/assets.json`. Local submissions, dependencies, environment files, raw reference captures and generated screenshots/reports are ignored. Visual comparison reports can be regenerated using the included scripts.

To connect an existing empty remote repository and push after committing:

```sh
git add .
git commit -m "Initial Voyage Albanie website"
git remote add origin <repository-url>
git push -u origin main
```

Run Git commands from this project folder. See `THIRD_PARTY_NOTICES.md` for content ownership and third-party asset information.

After staging changes, run `npm run check:repo` to confirm that every captured page and available asset is included, local data is excluded, and no file exceeds 100 MiB.
