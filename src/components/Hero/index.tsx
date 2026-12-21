import { Icon } from "../Icons";
import { Link } from "react-router-dom";
import { BRAND, ROUTES } from "../../constants";
import { PRODUCTS } from "../../data/catalog";
import { trackBuyClick, trackClicks } from "../../analytics";
import { CatalogImage } from "../CatalogImage";
import styles from "./style.module.css";

// The three colourways of the pant, worn — photo 1 of each colour.
const PANT = PRODUCTS.find((p) => p.code === "PNT")!;
const ORDER = ["WH", "BE", "BK"];
const SHOTS = ORDER.map((c) => PANT.variants.find((v) => v.colourCode === c))
    .filter((v) => v !== undefined)
    .map((v) => ({ colour: v.colour, image: v.images[0] }));

// Hero "Buy" button: the first colour's main Flipkart page.
const BUY_VARIANT = PANT.variants.find((v) => v.links.flipkart);
const BUY_LINK = BUY_VARIANT?.links.flipkart;

export function Hero() {
    return (
        <section className={styles.hero}>
            <div className={styles.bg}>
                {/* The middle shot is the LCP image and the only one phones
                    show. The side ones are lazy, so phones (where they're
                    display: none) never download them. */}
                {SHOTS.map((shot, i) => (
                    <CatalogImage
                        key={shot.colour}
                        image={shot.image}
                        sizes="(max-width: 768px) 100vw, 34vw"
                        alt={`${PANT.title} in ${shot.colour}, worn`}
                        loading={i === 1 ? "eager" : "lazy"}
                        fetchPriority={i === 1 ? "high" : "auto"}
                    />
                ))}
            </div>

            <div className={styles.metaTopRight}>
                <div>Drop 01 — Cotton Trousers</div>
                <div className={styles.metaSub}>
                    One pant. Three colours. Jaipur.
                </div>
            </div>

            <div className={styles.scrollCue}>
                <span className={styles.scrollLine} />
                Scroll
            </div>

            <div className={styles.countdown}>
                <span className={styles.countdownLabel}>Now on Flipkart</span>
            </div>

            <div className={styles.content}>
                {/* The brand name sits in the h1 (through the eyebrow line) so
                    Google ties "Kalaf" searches to this page. */}
                <h1 className={styles.title}>
                    <span className={styles.eyebrow}>
                        <span className={styles.eyebrowLine} />
                        {BRAND.name} · One pant. Three colours. Made in Jaipur.
                    </span>
                    <span className={styles.headline}>
                        The Cotton
                        <br />
                        Pant.
                    </span>
                </h1>

                <div className={styles.ctas}>
                    <a
                        href={BUY_LINK}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.btnPrimary}
                        {...trackClicks(() =>
                            trackBuyClick("flipkart", BUY_VARIANT?.sku)
                        )}
                    >
                        Buy on Flipkart <Icon name="arrowUpRight" size={16} />
                    </a>
                    <Link to={ROUTES.products} className={styles.btnSecondary}>
                        Shop all <Icon name="arrowRight" size={16} />
                    </Link>
                </div>
            </div>
        </section>
    );
}
