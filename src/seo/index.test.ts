import { describe, expect, it } from "vitest";
import {
    COLLECTIONS,
    PRODUCTS,
    findProduct,
    type Variant,
} from "../data/catalog";
import { BUSINESS } from "../data/business";
import { ROUTES, collectionPath, journalPath, productPath } from "../constants";
import { ARTICLES, heroImage } from "../pages/Journal/articles";
import { FAQ_ENTRIES } from "../pages/Faq/data";
import {
    SITE_URL,
    headHtml,
    jsonLdText,
    llmsTxt,
    prerenderPaths,
    seoFor,
    sitemapPaths,
    sitemapXml,
} from ".";

type Json = Record<string, unknown>;
type Offer = {
    "@type": string;
    url: string;
    priceCurrency: string;
    price: string;
    hasMerchantReturnPolicy?: Json;
    shippingDetails?: Json;
};

const ofType = (ld: Json[], type: string) =>
    ld.find((x) => x["@type"] === type) as Json | undefined;

function expectCommon(seo: ReturnType<typeof seoFor>, path: string) {
    expect(seo.canonical).toBe(`${SITE_URL}${path}`);
    expect(seo.canonical).not.toContain("?");
    expect(seo.image).toMatch(/^https:\/\/kalaf\.in\//);
    expect(seo.title.length).toBeGreaterThan(0);
    expect(seo.description.length).toBeGreaterThan(0);
    expect(seo.description.length).toBeLessThanOrEqual(160);
}

const pant = PRODUCTS.find((p) => p.collection === "pants")!;
const multi = PRODUCTS.find((p) => p.variants.length > 1)!;

describe("seoFor", () => {
    it("home: brand title, Organization + WebSite JSON-LD", () => {
        const seo = seoFor("/");
        expectCommon(seo, "/");
        expect(seo.title).toMatch(/^Kalaf/);
        expect(seo.noindex).toBe(false);
        const org = ofType(seo.jsonLd, "Organization")!;
        expect(org.taxID).toBe(BUSINESS.gstin);
        expect(org.legalName).toBe(BUSINESS.legal_name);
        expect(ofType(seo.jsonLd, "WebSite")).toBeDefined();
    });

    it("a policy page gets its own title and a clean canonical", () => {
        const seo = seoFor(ROUTES.privacy, "?utm_source=x");
        expectCommon(seo, ROUTES.privacy);
        expect(seo.title).toBe("Privacy Policy · Kalaf");
        expect(seo.noindex).toBe(false);
    });

    it("the FAQ page gets FAQPage JSON-LD with every question", () => {
        const seo = seoFor(ROUTES.faq);
        expectCommon(seo, ROUTES.faq);
        expect(seo.title).toBe("FAQ · Kalaf");
        const faq = ofType(seo.jsonLd, "FAQPage")!;
        expect(faq["@context"]).toBe("https://schema.org");
        const questions = faq.mainEntity as Json[];
        expect(questions.map((q) => q.name)).toEqual(
            FAQ_ENTRIES.map((e) => e.q)
        );
        for (const q of questions) {
            expect(q["@type"]).toBe("Question");
            const answer = q.acceptedAnswer as Json;
            expect(answer["@type"]).toBe("Answer");
            expect(typeof answer.text).toBe("string");
            expect(answer.text).not.toMatch(/<|undefined|null|NaN/);
        }
    });

    it("other static pages have no JSON-LD", () => {
        expect(seoFor(ROUTES.contact).jsonLd).toEqual([]);
    });

    it("strips a trailing slash", () => {
        expect(seoFor(`${ROUTES.terms}/`).canonical).toBe(
            `${SITE_URL}${ROUTES.terms}`
        );
    });

    it("a collection lists its products and uses a product photo", () => {
        const path = collectionPath("dupattas");
        const seo = seoFor(path);
        expectCommon(seo, path);
        expect(seo.title).toContain("Dupattas");
        expect(seo.image).toMatch(/\/catalog\/.+\.(jpe?g|webp|avif|png)$/);
        const list = ofType(seo.jsonLd, "ItemList")!;
        const names = (list.itemListElement as Json[]).map((i) => i.name);
        expect(names).toEqual(
            PRODUCTS.filter((p) => p.collection === "dupattas").map(
                (p) => p.title
            )
        );
    });

    it("an unknown collection is a noindex 404", () => {
        expect(seoFor("/collections/shoes").noindex).toBe(true);
    });

    it("a product without ?colour= describes the first colour", () => {
        const path = productPath(pant.handle);
        const seo = seoFor(path);
        const v = pant.variants[0];
        expectCommon(seo, path);
        expect(seo.type).toBe("product");
        expect(seo.title).toBe(`${pant.title} · Kalaf`);
        expect(seo.url).toBe(`${SITE_URL}${path}`);
        expect(seo.image).toBe(`${SITE_URL}${v.images[0].srcLarge}`);
        expectProductJsonLd(seo.jsonLd, v, `${SITE_URL}${path}`);
    });

    it("a product with ?colour= picks that colour but keeps a clean canonical", () => {
        const v = multi.variants[multi.variants.length - 1];
        const path = productPath(multi.handle);
        const seo = seoFor(path, `?colour=${v.colourCode}`);
        expectCommon(seo, path);
        expect(seo.title).toBe(`${multi.title} — ${v.colour} · Kalaf`);
        expect(seo.url).toBe(
            `${SITE_URL}${productPath(multi.handle, v.colourCode)}`
        );
        expect(seo.image).toBe(`${SITE_URL}${v.images[0].srcLarge}`);
        expectProductJsonLd(seo.jsonLd, v, seo.url);
    });

    it("an unknown ?colour= falls back to the first colour", () => {
        const seo = seoFor(productPath(multi.handle), "?colour=ZZZ");
        expect(seo.title).toBe(`${multi.title} · Kalaf`);
        expect(seo.url).toBe(`${SITE_URL}${productPath(multi.handle)}`);
    });

    it("an old product handle resolves, canonical to the new handle", () => {
        const seo = seoFor("/products/cotton-linen-relaxed-trousers");
        const product = findProduct("cotton-linen-relaxed-trousers")!;
        expect(seo.type).toBe("product");
        expect(seo.noindex).toBe(false);
        expect(seo.canonical).toBe(`${SITE_URL}${productPath(product.handle)}`);
    });

    it("an unknown path is noindex with no JSON-LD", () => {
        const seo = seoFor("/no/such/page");
        expect(seo.noindex).toBe(true);
        expect(seo.title).toMatch(/not found/i);
        expect(seo.jsonLd).toEqual([]);
        expect(seo.image).toMatch(/^https:\/\//);
    });

    it("an unknown product handle is noindex", () => {
        expect(seoFor("/products/nothing-here").noindex).toBe(true);
    });
});

function expectProductJsonLd(ld: Json[], v: Variant, _pageUrl: string) {
    const group = ofType(ld, "ProductGroup")!;
    expect(group["@context"]).toBe("https://schema.org");
    expect(group.brand).toEqual({ "@type": "Brand", name: "Kalaf" });
    const piece = PRODUCTS.find((p) =>
        p.variants.some((x) => x.sku === v.sku)
    )!;
    // Pants vary by colour and waist size; dupattas by colour only.
    expect(group.variesBy).toEqual(
        piece.sizes.length
            ? ["https://schema.org/color", "https://schema.org/size"]
            : "https://schema.org/color"
    );
    const variants = group.hasVariant as Json[];
    // Every colour (and size) of the piece is listed, each as its own Product.
    expect(variants).toHaveLength(
        piece.variants.length * Math.max(1, piece.sizes.length)
    );
    variants.forEach((x) => expect(x["@type"]).toBe("Product"));
    const sizes: (string | undefined)[] = piece.sizes.length
        ? piece.sizes
        : [undefined];
    for (const size of sizes) {
        const sku = size ? `${v.sku}_${size}` : v.sku;
        const product = variants.find((x) => x.sku === sku)!;
        expect(product, `variant ${sku}`).toBeDefined();
        expect(product.size).toBe(size);
        expect(product.color).toBe(v.colour);
        // Google's merchant listings flag a variant without its own description.
        expect(product.description).toEqual(expect.any(String));
        expect((product.description as string).length).toBeGreaterThan(20);
        expect(product.url).toMatch(
            new RegExp(
                `^https://kalaf\\.in/products/.+\\?colour=${v.colourCode}$`
            )
        );
        const images = product.image as string[];
        expect(images).toHaveLength(v.images.length);
        images.forEach((src) => expect(src).toMatch(/^https:\/\/kalaf\.in\//));

        const offers = product.offers as Offer[];
        const live = Object.entries(v.links).filter(([, link]) => link);
        expect(offers).toHaveLength(live.length);
        for (const [store, link] of live) {
            const url =
                (size && store === "flipkart" && v.sizeLinks?.[size]) || link;
            const offer = offers.find((o) => o.url === url);
            expect(offer, `offer for ${store}`).toBeDefined();
            expect(offer!.priceCurrency).toBe("INR");
            const price = v.prices[store as keyof Variant["prices"]] ?? v.price;
            expect(offer!.price).toBe(price.toFixed(2));
            // The marketplace's return terms, as shown on its listing: the
            // window always, the fee and method only where it states them.
            const returns =
                BUSINESS.marketplace_returns[
                    store as keyof typeof BUSINESS.marketplace_returns
                ]!;
            expect(offer!.hasMerchantReturnPolicy).toEqual({
                "@type": "MerchantReturnPolicy",
                applicableCountry: "IN",
                returnPolicyCategory:
                    "https://schema.org/MerchantReturnFiniteReturnWindow",
                merchantReturnDays: returns.return_days,
                ...(returns.return_fees === "free"
                    ? { returnFees: "https://schema.org/FreeReturn" }
                    : {}),
                ...(returns.return_method === "pickup"
                    ? { returnMethod: "https://schema.org/ReturnByMail" }
                    : {}),
            });
            // Shipping only where the store's delivery charge is known.
            const delivery =
                BUSINESS.marketplace_delivery[
                    store as keyof typeof BUSINESS.marketplace_delivery
                ];
            if (!delivery) {
                expect(offer!.shippingDetails).toBeUndefined();
            } else {
                const product = PRODUCTS.find((p) =>
                    p.variants.some((x) => x.sku === v.sku)
                )!;
                expect(offer!.shippingDetails).toEqual({
                    "@type": "OfferShippingDetails",
                    shippingRate: {
                        "@type": "MonetaryAmount",
                        value: delivery.delivery_charge,
                        currency: "INR",
                    },
                    shippingDestination: {
                        "@type": "DefinedRegion",
                        addressCountry: "IN",
                    },
                    deliveryTime: {
                        "@type": "ShippingDeliveryTime",
                        handlingTime: {
                            "@type": "QuantitativeValue",
                            minValue: 0,
                            maxValue: product.dispatchDays,
                            unitCode: "DAY",
                        },
                    },
                });
            }
        }
    }

    const crumbs = ofType(ld, "BreadcrumbList")!;
    expect((crumbs.itemListElement as Json[]).length).toBe(3);
}

describe("prerenderPaths", () => {
    const paths = prerenderPaths();

    it("covers home, shop, every collection and every product", () => {
        expect(paths).toContain(ROUTES.home);
        expect(paths).toContain(ROUTES.products);
        for (const c of Object.keys(COLLECTIONS)) {
            expect(paths).toContain(collectionPath(c));
        }
        for (const p of PRODUCTS)
            expect(paths).toContain(productPath(p.handle));
    });

    it("has no duplicates, no query strings, and every path is indexable", () => {
        expect(new Set(paths).size).toBe(paths.length);
        for (const p of paths) {
            expect(p).not.toContain("?");
            expect(seoFor(p).noindex, p).toBe(false);
        }
    });

    it("sitemap.xml lists every path once, except utility pages", () => {
        const xml = sitemapXml("2026-01-01");
        const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
        expect(locs).toEqual(sitemapPaths().map((p) => `${SITE_URL}${p}`));
        expect(sitemapPaths()).toEqual(paths.filter((p) => p !== ROUTES.links));
    });

    it("/links is prerendered and indexable, but not in the sitemap", () => {
        expect(paths).toContain(ROUTES.links);
        expect(sitemapPaths()).not.toContain(ROUTES.links);
        const seo = seoFor(ROUTES.links);
        expectCommon(seo, ROUTES.links);
        expect(seo.title).toBe("Kalaf — links");
        expect(seo.noindex).toBe(false);
    });
});

describe("head HTML", () => {
    it("escapes text and keeps JSON-LD from closing the script tag", () => {
        expect(jsonLdText([{ name: "</script><b>" }])).not.toContain("</");
        const html = headHtml({
            ...seoFor("/"),
            title: `A "quoted" <title> & more`,
        });
        expect(html).toContain(
            "<title data-seo>A &quot;quoted&quot; &lt;title&gt; &amp; more</title>"
        );
    });

    it("noindex pages get a robots tag and no canonical", () => {
        const html = headHtml(seoFor("/nope"));
        expect(html).toContain('name="robots" content="noindex"');
        expect(html).not.toContain('rel="canonical"');
    });
});

describe("llmsTxt", () => {
    it("mentions every product, the GSTIN and the contact email", () => {
        const txt = llmsTxt();
        for (const p of PRODUCTS) expect(txt).toContain(p.title);
        expect(txt).toContain(BUSINESS.gstin);
        expect(txt).toContain(BUSINESS.email);
        // Stores come from live links: dupattas on Amazon, the pant not.
        expect(txt).toMatch(/Bandhani Dupatta\].*Amazon/);
        expect(txt).not.toMatch(/Relaxed Trousers\].*Amazon/);
    });
});

describe("journal", () => {
    it("the index lists every article, with breadcrumbs", () => {
        const seo = seoFor(ROUTES.journal);
        expectCommon(seo, ROUTES.journal);
        expect(seo.noindex).toBe(false);
        const list = ofType(seo.jsonLd, "ItemList")!;
        const urls = (list.itemListElement as Json[]).map((i) => i.url);
        expect(urls).toEqual(
            ARTICLES.map((a) => `${SITE_URL}${journalPath(a.slug)}`)
        );
        expect(ofType(seo.jsonLd, "BreadcrumbList")).toBeDefined();
    });

    it.each(ARTICLES)("$slug: Article JSON-LD by Kalaf", (a) => {
        const path = journalPath(a.slug);
        const seo = seoFor(path);
        expectCommon(seo, path);
        expect(seo.type).toBe("article");
        expect(seo.title).toBe(`${a.title} · Kalaf`);
        expect(seo.image).toBe(`${SITE_URL}${heroImage(a)!.srcLarge}`);

        const ld = ofType(seo.jsonLd, "Article")!;
        expect(ld.headline).toBe(a.title);
        expect(ld.datePublished).toBe(a.datePublished);
        expect(ld.image).toEqual([seo.image]);
        expect(ld.mainEntityOfPage).toBe(seo.canonical);
        for (const who of [ld.author, ld.publisher] as Json[]) {
            expect(who["@type"]).toBe("Organization");
            expect(who.name).toBe("Kalaf");
        }
        expect((ld.publisher as Json).logo).toBeDefined();

        const crumbs = ofType(seo.jsonLd, "BreadcrumbList")!;
        const items = crumbs.itemListElement as Json[];
        expect(items.map((i) => i.item)).toEqual([
            `${SITE_URL}/`,
            `${SITE_URL}${ROUTES.journal}`,
            seo.canonical,
        ]);
    });

    it("every article and the index are prerendered", () => {
        const paths = prerenderPaths();
        expect(paths).toContain(ROUTES.journal);
        for (const a of ARTICLES) expect(paths).toContain(journalPath(a.slug));
    });

    it("an unknown article is a noindex 404", () => {
        expect(seoFor(journalPath("no-such-article")).noindex).toBe(true);
    });

    it("llms.txt has a Journal section linking every article", () => {
        const txt = llmsTxt();
        expect(txt).toContain("## Journal");
        for (const a of ARTICLES) {
            expect(txt).toContain(`${SITE_URL}${journalPath(a.slug)}`);
        }
    });
});
