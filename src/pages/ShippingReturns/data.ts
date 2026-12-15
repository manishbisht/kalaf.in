import type { PolicyData } from "../../components/PolicyLayout";
import { BRAND, MARKETPLACE_ORDERS } from "../../constants";
import { PRODUCTS } from "../../data/catalog";
import { BUSINESS } from "../../data/business";

// Working days from order to dispatch, from the products repo.
const dispatch = (collection: string) =>
    Math.max(
        0,
        ...PRODUCTS.filter((p) => p.collection === collection).map(
            (p) => p.dispatchDays ?? 0
        )
    );
const PANT_DAYS = dispatch("pants");
const DUPATTA_DAYS = dispatch("dupattas");
const FASTEST = Math.min(PANT_DAYS, DUPATTA_DAYS);
const SLOWEST = Math.max(PANT_DAYS, DUPATTA_DAYS);
const DAY_RANGE = FASTEST === SLOWEST ? `${FASTEST}` : `${FASTEST}–${SLOWEST}`;

// "When we last checked (13 Dec 2026), our listings showed a 10-day return on
// Flipkart and a 7-day return on Meesho. " from the products repo; the same
// numbers go in the product pages' structured data (src/seo). Without an
// Amazon entry the text says Amazon returns follow Amazon's own policy.
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

// " Meesho shows no delivery charge on our dupattas (checked 15 Nov 2026)."
function deliveryNote() {
    const m = BUSINESS.marketplace_delivery.meesho;
    if (!m) return "";
    const charge =
        m.delivery_charge === 0
            ? "no delivery charge"
            : `a delivery charge of ₹${m.delivery_charge}`;
    return ` Meesho shows ${charge} on our dupattas (checked ${formatDate(m.checked)}); any charge on Flipkart is shown at checkout.`;
}

function formatDate(iso: string) {
    // By hand, not toLocaleDateString: the prerender (Node) and the browser
    // must produce the same text or hydration fails.
    const [y, m, d] = iso.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
}

function returnWindows() {
    const r = BUSINESS.marketplace_returns;
    const parts = [
        r.flipkart &&
            `a ${r.flipkart.return_days}-day return on Flipkart${r.flipkart.return_method === "pickup" && r.flipkart.return_fees === "free" ? " (picked up from you, with no return fee)" : ""}`,
        r.meesho && `a ${r.meesho.return_days}-day return on Meesho`,
        r.amazon &&
            `a ${r.amazon.return_days}-day return on Amazon${r.amazon.return_method === "pickup" ? " (picked up from you)" : ""}`,
    ].filter(Boolean);
    const checked = [r.flipkart?.checked, r.meesho?.checked, r.amazon?.checked]
        .filter((d): d is string => Boolean(d))
        .sort()[0];
    if (!parts.length || !checked) return "";
    const when = formatDate(checked);
    const list =
        parts.length > 1
            ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
            : parts[0];
    const amazonNote = r.amazon
        ? ""
        : " On Amazon, returns follow Amazon's own policy.";
    return `When we last checked (${when}), our listings showed ${list}.${amazonNote} `;
}

export const data: PolicyData = {
    eyebrow: "Policy 02",
    title: "Shipping & returns",
    ornament: "नियम",
    summary:
        "Our pant is sold on Flipkart, and our dupattas on Flipkart, Meesho and Amazon. We pack and dispatch from Jaipur; the marketplace delivers and handles returns under its own policy.",
    updated: "15 Dec 2026",
    readTime: "2 min read",
    promises: [
        {
            kicker: `${DAY_RANGE} days`,
            label: "Dispatch from Jaipur",
            body: `We hand your order to the courier within ${PANT_DAYS} working days for the pant and ${DUPATTA_DAYS} for dupattas.`,
        },
        {
            kicker: "Theirs",
            label: "Their courier, their dates",
            body: "Delivery dates, tracking and pickup are run by the marketplace you bought from.",
        },
        {
            kicker: "Their policy",
            label: "Returns",
            body: "Return windows and pickup follow the marketplace's policy, shown on your order page.",
        },
    ],
    sections: [
        {
            id: "ship",
            title: "Shipping",
            body: [
                {
                    kind: "p",
                    text: `Once you order on Flipkart, Meesho or Amazon, we pack it in Jaipur and hand it to the marketplace's courier. From there, the marketplace handles delivery and tracking.${deliveryNote()}`,
                },
                {
                    kind: "list",
                    items: [
                        `Pant: dispatched within ${PANT_DAYS} working days of your order.`,
                        `Dupattas: dispatched within ${DUPATTA_DAYS} working days of your order.`,
                        "The expected delivery date is shown by the marketplace when you order, and on your order page.",
                        "Tracking is on the marketplace's order page. We don't send separate emails.",
                    ],
                },
            ],
            callout: {
                label: "Track an order",
                value: "Open your orders on the marketplace you bought from.",
            },
        },
        {
            id: "returns",
            title: "Returns",
            body: [
                {
                    kind: "p",
                    text: "Each marketplace sets its own return window, pickup and inspection process. Start a return from your orders on the marketplace where you bought the item.",
                },
                {
                    kind: "links",
                    items: [
                        {
                            label: "Flipkart",
                            href: MARKETPLACE_ORDERS.flipkart,
                            sub: "My Orders · pants & dupattas",
                        },
                        {
                            label: "Meesho",
                            href: MARKETPLACE_ORDERS.meesho,
                            sub: "My Orders · dupattas",
                        },
                    ],
                },
                {
                    kind: "p",
                    text: `${returnWindows()}The exact window for your item is on the order page. Check it before you send anything back.`,
                },
            ],
            steps: [
                "Open your orders on the marketplace and pick the Kalaf item.",
                "Choose Return and a reason. The marketplace arranges pickup if it offers one.",
                "Pack the item unused, with its tags, in its original packaging if you can.",
                "The refund follows once the marketplace accepts the return.",
            ],
        },
        {
            id: "exchange",
            title: "Exchanges",
            body: [
                {
                    kind: "p",
                    text: "Whether you can exchange a pant for another size depends on the marketplace. If it offers an exchange on your order page, you can use it; if not, return the item and place a new order.",
                },
            ],
        },
        {
            id: "noreturn",
            title: "What can't be returned",
            body: [
                {
                    kind: "list",
                    items: [
                        "Anything used, washed, or with its tags removed.",
                        "Items sent back after the marketplace's return window has closed.",
                        "Anything the marketplace lists as non-returnable for your order.",
                    ],
                },
            ],
        },
        {
            id: "damaged",
            title: "If something arrives damaged",
            body: [
                {
                    kind: "p",
                    text: "Report it on the marketplace first, as soon as you can. They own the courier relationship, and they often have a short window for damage claims.",
                },
                {
                    kind: "p",
                    text: `If you can't get it sorted there, email ${BRAND.email} with the order ID, the marketplace and a photo. We'll follow it up on your behalf.`,
                },
            ],
            callout: { label: "Write to", value: BRAND.email },
        },
    ],
};
