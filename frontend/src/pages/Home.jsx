import { useContext, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { LuArrowUpRight } from "react-icons/lu";
import Campaign from "../boutique/Campaign";
import { CoverArt } from "../boutique/CatalogueBook";
const Showroom = lazy(() => import("../boutique/Showroom"));
import { shopDataContext } from "../context/ShopContext";

export default function Home() {
  const { products, productsLoading, content, storeError, getProducts } =
    useContext(shopDataContext);
  if (productsLoading)
    return (
      <main
        className="storeLoading"
        aria-label="Loading storefront"
        aria-busy="true"
      />
    );
  if (storeError || !content)
    return (
      <main className="emptyStore">
        <p>
          {storeError
            ? "The storefront is temporarily unavailable."
            : "No collections have been published yet."}
        </p>
        {storeError && (
          <button className="cta" onClick={getProducts}>
            Retry
          </button>
        )}
        <Link to="/collections">Browse products</Link>
      </main>
    );
  const items = products.filter(
    (p) =>
      !p.tags?.includes("sample") &&
      content.categories.some((c) => c.category === p.category) &&
      content.subcategories.some((c) => c.subCategory === p.subCategory),
  );
  return (
    <main className={content.banners.length ? "house" : "house noCampaign"}>
      <Campaign content={content} />
      <Suspense fallback={<div className="shimmer" />}>
        <Showroom items={items} content={content} />
      </Suspense>
      {items.length > 0 && (
        <section className="catTeaser" aria-label="Interactive 3D fashion catalogue">
          <div className="catTeaserInner">
            <div className="catTeaserCopy">
              <div className="eyeline">New Interactive Edition</div>
              <h2>
                Flip Through the <em>3D Catalogue</em>
              </h2>
              <p>
                Open our burgundy hardcover archive with embossed golden foil,
                realistic page-turning physics, high-resolution zoom, and direct
                links to every men’s, women’s, wedding, and festive piece.
              </p>
              <Link className="cta" to="/catalogue">
                Open 3D Catalogue
                <LuArrowUpRight />
              </Link>
            </div>
            <Link
              className="catTeaserBookLink"
              to="/catalogue"
              aria-label="Open the interactive 3D Vastra catalogue"
            >
              <div className="catMiniBook">
                <CoverArt />
              </div>
            </Link>
          </div>
        </section>
      )}
      {!items.length && (
        <p className="emptyStore">
          No pieces are currently featured.{" "}
          <Link to="/collections">Browse products</Link>
        </p>
      )}
    </main>
  );
}
