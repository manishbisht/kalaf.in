# scripts/, public/ and deploy

Build-side tooling: the catalog sync, the prerender step, the static files in `public/`, and the GitHub Pages deploy. Back to the index: [AGENTS.md](../AGENTS.md).

## sync-catalog.py

Pulls products, media and business details from the private **manishbisht/products.kalaf.in** repo (checked out next to this one). Its layout: `catalog/<PRODUCT>/product.json`, `catalog/<PRODUCT>/<SKU>/variant.json`, `<SKU>/images/*.jpg`, `catalog/<PRODUCT>/videos/<SKU>_video.mp4`, plus `colors.json` and `business.json` at the root.

```bash
../products.kalaf.in/.venv/bin/python scripts/sync-catalog.py ../products.kalaf.in          # changed media only
../products.kalaf.in/.venv/bin/python scripts/sync-catalog.py ../products.kalaf.in --force  # redo all media (~3 min)
```

Use the products repo's venv, which has Pillow; `ffmpeg` must be on `PATH` (the script exits without it). It writes:

- `src/data/catalog.json`: products and colours (see [src/data/README.md](../src/data/README.md)).
- `src/data/business.json`: only the public fields of the products repo's `business.json` (`BUSINESS_FIELDS`: legal name, trade name, constitution, GSTIN, address, email, phone, WhatsApp). Everything else there stays private.
- `public/catalog/<PRODUCT>/`: `<SKU>_<n>-600.jpg` and `-1200.jpg` for each photo, plus AVIF copies (`-600.avif`, `-1200.avif`, q50, ~40% of the JPEG's bytes; the JPEGs stay for og:image and JSON-LD), `<SKU>_video.mp4` (720w H.264, no audio) and `<SKU>_video-poster.jpg`.

**Media caching**: each source file's SHA-1 is stored in `public/catalog/.sources.json`; a photo or video is re-encoded only when its source changed or an output is missing.

**`PRODUCTS` dict** (top of the script): website-only fields per product code, in display order: URL `handle`, `collection`, and optionally `title` (beats the products repo's `short_name`/`name`), `description` (used only when the products repo has none) and `links` overrides. To add a product, add it here. Features come from `features` or `flipkart_key_features`, care from `material_care`, the size chart, sizes, stock and `dispatch_days` from the product and variant JSON.

**Buy links**: a store gets a link only when the products repo has a `url` for it **and** its `status` doesn't match `NOT_LIVE` (blocked / removed / delisted / inactive / suspended). So listings that are blocked or pulled never show a button (the pants' Meesho listing is blocked; Amazon is live for dupattas only). Each variant's `prices` holds each live store's price and `price` is the lowest. A store's price is its `customer_price` when the products repo records one (what the shopper sees: Meesho adds its own fee, about ₹74, on top of the price we set), else its `price`. Recheck `customer_price` on the live listings when prices change; offers "applied for you" on one account don't count.

**Link overrides**: `"links"` in a `PRODUCTS` entry replaces a store's URL, but only while that store is live in the products repo. None are set now. From 12 Nov to 13 Dec 2026 the pant (`PNT`) used the owner's own `pants.kalaf.in` link; on 13 Dec he asked for the real Flipkart pages, so the pant uses its per-size Flipkart pages (`sizes.*.flipkart_url` → `sizeLinks`), where choosing a size switches the Flipkart link, and the colour's own link is its middle size.

Never hand-add an Amazon link: Amazon links come from the products repo (`https://www.amazon.in/dp/<ASIN>`), added there on the owner's ask of 13 Dec 2026 for the dupattas.

## prerender.mjs

The last step of the build, after `vite build` (client → `dist/`) and `vite build --ssr src/entry-server.tsx --outDir node_modules/.tmp/ssr`. It imports the SSR bundle and, for each path in `prerenderPaths()`:

- renders the page body (`render(path)` in `src/entry-server.tsx`) into `<div id="root" data-path="…">`, and that path's head tags into the `<!--seo-->` block of `dist/index.html` (it throws if the block or `#root` is missing);
- writes it to both `dist/<path>.html` and `dist/<path>/index.html` (GitHub Pages serves `/privacy` from either), or `dist/index.html` for `/`.

Old product handles (`OLD_HANDLES` in `src/data/catalog.ts`, exported to the script as `oldHandles`) get a tiny redirect page at the old path: a zero-second meta refresh plus a canonical to the current URL, keeping `?colour=`. That's the closest GitHub Pages gets to a 301; without it the old URL would come back with HTTP 404.

Then it writes `dist/404.html` (empty app shell with `noindex`; GitHub Pages serves it for unknown paths and the client router takes over), `sitemap.xml`, `robots.txt` and `llms.txt`. See [src/seo/README.md](../src/seo/README.md). `vite.config.ts` sets `build.cssCodeSplit: false` so prerendered pages are styled before their JS loads, and skips the `public/` copy for the SSR build.

## CSP (Content Security Policy)

`vite.config.ts` adds a `<meta http-equiv="Content-Security-Policy">` to every built page (build only: the dev server's inline React Refresh script would be blocked). It allows our own files, Google Fonts and Fontshare, and Microsoft Clarity (`www.clarity.ms`, `scripts.clarity.ms`, `*.clarity.ms`, `c.bing.com`). `e2e/csp.spec.ts` fails if a page reports a violation.

- **New third-party host** (a script, font, image or API): add it to the matching directive in `CSP`, or the browser blocks it.
- **The font `onload` handler in `index.html`** is allowed by its SHA-256 hash. If you change that text, recompute the hash and replace it in `CSP`:
  `printf "%s" "this.media='all'" | openssl dgst -sha256 -binary | base64`
- A `<meta>` CSP can't set `frame-ancestors` or reporting; GitHub Pages can't send headers.

## public/

Copied as-is to the site root by Vite, so **don't put a README or anything private here**.

- `catalog/`: **generated** product photos and videos (above). Don't edit or add files by hand.
- `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` (also the Organization logo in JSON-LD), `site.webmanifest`: icons and the web-app manifest, linked from `index.html`.
- `og-image.jpg`: default share image for pages without their own photo.
- `CNAME`: `kalaf.in`, the custom domain for GitHub Pages.

## Deploy (`.github/workflows/deploy.yml`)

Push to `main` (or run it manually) → `yarn install --frozen-lockfile` → lint and `yarn test` → `yarn build` (typecheck, client build, SSR build, prerender) on Node 26 → `yarn test:dist` and `yarn test:e2e` (see [Tests](#tests)) → upload `dist/` → deploy to GitHub Pages → create a GitHub release.

- **CalVer**: the build computes `YYYY.MM.DD.HHMM` (UTC). The release tag is `vYYYY.MM.DD.HHMM`, made with `gh release create … --generate-notes`, so commit titles since the last tag become the release notes. Write them like a changelog.
- **Injected at build time**: `VITE_BUILD_VERSION` (the CalVer), `VITE_COMMIT_SHA` (full SHA) and `VITE_CLARITY_PROJECT_ID` from the `CLARITY_PROJECT_ID` repo secret. They reach the app through `ENV` in `src/env.ts`; the footer's build stamp shows the first two.
- `dist/` is gitignored. Never commit it.

## Automatic catalog sync (`.github/workflows/sync-catalog.yml`)

Runs `sync-catalog.py` against the products repo daily at 08:00 IST (and on demand from the Actions tab). When anything changed it opens or updates a `catalog-sync` pull request touching only `src/data/*.json` and `public/catalog/`; merging it deploys. It does nothing until the repo has a `PRODUCTS_REPO_TOKEN` secret: a fine-grained token with read-only Contents access to `manishbisht/products.kalaf.in`. It sparse-checks out only `catalog/`, `colors.json` and `business.json`, so `documents/` never reaches CI.

Pull requests (yours, and the sync PR once re-run from the Actions tab, since PRs opened by the workflow token don't trigger other workflows) run `.github/workflows/ci.yml`: lint, tests, build, the prerendered-site test and the browser tests.

## Tests

Three layers, all run by CI (`ci.yml` on pull requests, `deploy.yml` before deploying). Locally, call the binaries directly (the Node 26 engine guard blocks `yarn <script>` on older Node):

| What                                                                                                                                                                                       | Script           | Run locally                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------- |
| **Unit, data and component tests** (Vitest; `src/**/*.test.ts(x)`, `scripts/*.test.ts`). Node by default, jsdom where a file asks for it.                                                  | `yarn test`      | `node_modules/.bin/vitest run`                                                              |
| **The built files** (`scripts/prerender.test.ts`): every route's HTML, head tags, redirects, 404.html, sitemap. Skips itself without `dist/`; `REQUIRE_DIST=1` makes a missing build fail. | `yarn test:dist` | `REQUIRE_DIST=1 node_modules/.bin/vitest run scripts/prerender.test.ts`                     |
| **Browser tests** (Playwright, `e2e/*.spec.ts`) against the built site in Chromium, desktop and a Pixel 7.                                                                                 | `yarn test:e2e`  | `node_modules/.bin/playwright test` (`--ui` to watch, `--project desktop`, `-g "lightbox"`) |

`test:dist` and `test:e2e` need a full build first (the four steps in [AGENTS.md](../AGENTS.md#run--build)); `playwright.config.ts` refuses to start without `dist/404.html`. Install the browser once with `node_modules/.bin/playwright install chromium`.

**How the browser tests run.** `playwright.config.ts` starts `e2e/serve.mjs`, a dependency-free static server that answers like GitHub Pages: the exact file, then `<path>.html`, then `<path>/index.html`, else `404.html` with status 404 (port 4317, `E2E_PORT` to change). `e2e/fixtures.ts` stubs every request that leaves that server (fonts, Clarity) with an empty response and collects console errors. The `desktop` project runs every spec except `*.mobile.spec.ts`; the `mobile` project (Pixel 7 emulated in Chromium) runs `*.mobile.spec.ts` and `hydration.spec.ts`. The suite takes about 10 seconds.

| Spec                          | Checks                                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hydration.spec.ts`           | Home, shop, a product, FAQ, a journal article, `/links` and `/links/` hydrate with no console errors (React's #418/#423/#425 included).                                                    |
| `old-urls.spec.ts`            | Old `/#/…` hash links and the old cotton-linen trousers handle land on the current URL with the colour kept.                                                                               |
| `shop-filters.mobile.spec.ts` | The phone filter drawer: fills the screen, scrolls, keeps Tab inside, filters the grid and the URL, Esc closes and refocuses the toggle.                                                   |
| `product.spec.ts`             | Colour picker updates URL and title; the lightbox (arrows, Esc, focus); buy links go to Flipkart/Meesho/Amazon in a new tab; the pant links to its Flipkart page; Amazon only on dupattas. |
| `whatsapp.spec.ts`            | The WhatsApp badge's message names the product and colour; the badge is hidden on `/links`.                                                                                                |
| `navigation.spec.ts`          | Home → shop → product → footer FAQ without a reload, landing at the top, with the title and canonical updated.                                                                             |
| `not-found.spec.ts`           | Unknown URLs return 404 and show the NotFound page with `noindex`.                                                                                                                         |

A test for a known bug is marked `test.fixme` with a comment saying what's wrong; remove the `.fixme` once it's fixed. On a CI failure the Playwright report and traces are attached to the run as the `playwright-report` artifact (`node_modules/.bin/playwright show-report` / `show-trace` to open them locally).
