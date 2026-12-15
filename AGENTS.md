# Kalaf.in — Agent Notes

kalaf.in is the website of **Kalaf**, a fashion label from Jaipur (Kalaf Apparels, a partnership firm) that makes cotton trousers and bandhani and leheriya dupattas. The site is a **catalogue only**: no accounts, cart or checkout. Every "Buy" button goes to the piece's listing on Flipkart or Meesho. Product data, photos, videos and business details come from the private **manishbisht/products.kalaf.in** repo through `scripts/sync-catalog.py`. Stack: Vite 8 + React 19 + TypeScript 6 (strict), React Router 7 with `BrowserRouter`, CSS Modules, ESLint 10 + Prettier, Yarn Classic. Every route is prerendered to static HTML at build time and hosted on GitHub Pages at https://kalaf.in. This file is the index: read it first, then the README of the folder you're working in.

## Run / build

`package.json` wants Node 26.x and local Node is older, so `yarn <script>` fails the engine guard. Install with `--ignore-engines` and call the binaries directly:

```bash
yarn install --ignore-engines
node_modules/.bin/vite                    # dev server
node_modules/.bin/tsc -b                  # typecheck
node_modules/.bin/eslint .                # lint + Prettier check (--fix to autofix)
node_modules/.bin/prettier --write .      # format only

# Full build = the 4 steps of `yarn build`:
node_modules/.bin/tsc -b
node_modules/.bin/vite build
node_modules/.bin/vite build --ssr src/entry-server.tsx --outDir node_modules/.tmp/ssr
node scripts/prerender.mjs                # per-route HTML, 404.html, sitemap.xml, robots.txt, llms.txt

# Tests (see scripts/README.md → Tests); the last two need the build above:
node_modules/.bin/vitest run              # unit, data and component tests
REQUIRE_DIST=1 node_modules/.bin/vitest run scripts/prerender.test.ts   # the built files
node_modules/.bin/playwright test         # browser tests (once: playwright install chromium)
```

## Hard rules

- **No border-radius, shadows or gradients** on cards, buttons or panels. The one exception is the round green WhatsApp badge (WhatsApp's own mark). Small round colour swatches and dots are fine.
- **Internal navigation uses `<Link to={…}>`** from `react-router-dom`, never `<a href="/…">`.
- **Shared values live in [`src/constants.ts`](src/constants.ts)**: brand and business details (`BRAND`), social URLs, routes (`ROUTES`, `productPath`, `collectionPath`). Don't hard-code an email, phone, route or URL that's already there.
- **Env vars only through [`src/env.ts`](src/env.ts)**. Nothing else reads `import.meta.env`.
- **Render must stay pure.** Prerendered pages hydrate, so anything that differs between build and browser (dates, `window`, `navigator`, random values) goes in an effect, not in render.
- **Never hand-edit generated files**: `src/data/catalog.json`, `src/data/business.json` and `public/catalog/`. Change the products repo or `scripts/sync-catalog.py` and re-sync.
- **Never commit `dist/`** (gitignored; CI builds it).
- **Amazon: dupattas only, from the data.** On 2 Nov 2026 the owner asked for nothing about Amazon; on 13 Dec 2026 he asked for Amazon buy links on the dupattas now live there (brand KALAF). Amazon buttons come only from the products repo (`platforms.amazon.url` = `https://www.amazon.in/dp/<ASIN>`), never hand-typed. The pant isn't on Amazon. Amazon's return window on our listings is unchecked, so the site states none for it.
- **No fabricated claims.** No made-up reviews, ratings, press, awards, customer counts or certifications. Copy must match the products repo and how Kalaf actually sells.
- **Commit titles read like a changelog**: CI turns them into release notes.

## Gotchas

- **Content Security Policy.** Built pages only allow scripts, styles, fonts and images from hosts listed in `CSP` in `vite.config.ts`. Adding a third-party host or changing the inline font `onload` means updating it (scripts/README.md → CSP).
- **Contractions in strings.** `'We don't ship'` ends the string at the apostrophe. Use double quotes or backticks; policy data files are full of contractions.
- **`verbatimModuleSyntax`** is on: type-only imports need `import type` or `import { x, type Y }`. Don't strip the keyword.
- **`noUnusedLocals` / `noUnusedParameters`** are on: prefix intentionally unused names with `_`.
- **JSX entities**: ESLint flags a raw `'` in JSX text. Write `&apos;`.
- **rolldown-vite errors** are very verbose (each character tinted). The useful line is `╭─[ path:line:col ]─` near the bottom.
- **`.env` is committed** and holds only public values; `.env.*.local` files are ignored. Never put a secret in `.env`.

## Where things are

| Folder                            | README                                               | What's there / when to read it                                                                                                                      |
| --------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`                            | [src/README.md](src/README.md)                       | Entry points (hydrate vs createRoot), App shell, design tokens, global CSS utilities, constants, env vars, Clarity, hooks.                          |
| `src/components/`                 | [src/components/README.md](src/components/README.md) | Every shared component; PolicyLayout in depth; BuyButtons' store rule; Nav, Footer, WhatsApp, Ask AI, Icons.                                        |
| `src/pages/`                      | [src/pages/README.md](src/pages/README.md)           | Routes table, Shop (filters/sort in the URL), Product page, NotFound, policy pages as data wrappers, adding a page.                                 |
| `src/data/`                       | [src/data/README.md](src/data/README.md)             | Generated catalog and business JSON, their types and helpers, swatch colours, old-handle redirects.                                                 |
| `src/seo/`                        | [src/seo/README.md](src/seo/README.md)               | Titles, meta, canonical, Open Graph, JSON-LD, sitemap/robots/llms.txt; what to add for a new page.                                                  |
| `scripts/`, `public/`, `.github/` | [scripts/README.md](scripts/README.md)               | Catalog sync, prerender, the static files in `public/`, the GitHub Pages deploy with CalVer releases, and the tests (Vitest, Playwright in `e2e/`). |

`public/` and `.github/` have no README on purpose: Vite copies everything in `public/` to the live site, and GitHub would show `.github/README.md` as the repo's front page.

Root config: `vite.config.ts` (CSS in one file, no `public/` copy for the SSR build), `index.html` (fonts, icons, the `<!--seo-->` block the prerender fills), `tsconfig.json` → `tsconfig.app.json` (src, strict) + `tsconfig.node.json` (vite config), `eslint.config.js` (ts-eslint, react, hooks, Prettier as a rule), `.prettierrc`, `.env`.

## Recent session log

- Bootstrapped Vite + React with CSS Modules, ESLint + Prettier, then migrated everything to strict TypeScript.
- Built the policy and guide pages as data wrappers around `PolicyLayout`; moved brand, social and route literals into `src/constants.ts` and env reads into `src/env.ts`.
- Added Microsoft Clarity (env-gated) and the GitHub Pages deploy with CalVer release tags.
- Added the real catalog from products.kalaf.in: shop, collection and product pages with photos, videos and per-store buy links (12 Nov 2026: pant 100% cotton, pants' Flipkart link → pants.kalaf.in, Meesho blocked for pants).
- 14 Nov 2026: real business details (legal name, GSTIN, address, WhatsApp) synced from the products repo; real URLs with `BrowserRouter`, prerendered pages, per-page SEO, JSON-LD, sitemap and llms.txt.
- 14 Nov 2026: honest copy and real product photos on the home page, policies matched to how Kalaf sells, size and care guides rewritten for the pant and dupattas.
- 14 Nov 2026: shop/product UX (size chart, availability and dispatch time, swipe gallery with lightbox, share, sold-out last), buy-click tracking in Clarity, Amazon hidden.
- 14 Nov 2026: floating WhatsApp chat button and Ask AI links (Claude, ChatGPT, Perplexity) on product pages and in the footer.
- 14 Nov 2026: Journal (`/journal`, `/journal/:slug`): craft, draping and care articles from `pages/Journal/articles.ts`, with Article JSON-LD, sitemap and llms.txt entries, linked from the Nav and Footer.
- 13 Dec 2026: Amazon buy buttons on 21 dupatta colours (from the products repo; gota Yellow and bandhani Black wait until Amazon shows them again).
- 13 Dec 2026, on the owner's ask: pants link to their own Flipkart page per colour and size (pants.kalaf.in link dropped), every offer has delivery details (₹0 on Flipkart, Meesho and Amazon), the pant's structured data lists waist sizes 28 to 36, dupattas dispatch in 2 working days (was 3), and the homepage process steps describe the piece in their own photo.
- 13 Dec 2026, on the owner's ask: pant price ₹799 to match its Flipkart listing (was ₹998; data from the products repo), and the top strip and every "sold on" line now name Amazon for dupattas.
- 13 Dec 2026, on the owner's ask: 7 dupatta colours (gota Black, Green, Rani, Yellow; chiffon Black, Royal Blue, Yellow) now link to KALAF's own Flipkart pages; the old 2021 pages were switched off on 30 Nov.
- 13 Dec 2026, on the owner's ask: Amazon buttons for gota Yellow and bandhani Black too (live on Amazon again), so all 23 dupatta colours have one.
- 13 Dec 2026, on the owner's ask: the default share image (`public/og-image.jpg`) shows two pants and two dupattas from our own photos, to match its "Cotton trousers · Dupattas" text; return windows rechecked (Flipkart 10 days with free pickup, Meesho 7 days, both 13 Dec) and Shipping & returns now says Amazon returns follow Amazon's policy (its window couldn't be checked).
- 15 Dec 2026, on the owner's ask: Amazon offers carry a return policy (10 days, as the owner read it on the Amazon page, with Easy Ship pickup) so Search Console's missing hasMerchantReturnPolicy warning clears; Shipping & returns lists the Amazon window.
- 15 Nov 2026: "Tell me when it's back" WhatsApp button on sold-out colours; Content Security Policy (vite.config.ts); two more Journal articles; per-colour descriptions, marketplace return terms (Flipkart 10 days, free pickup; Meesho 7 days) and Meesho's free delivery in product structured data and on Shipping & returns; Meesho's shopper-facing price (`customer_price`) instead of the price we set.
