import { useContext, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import Campaign from "../boutique/Campaign";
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
      {!items.length && (
        <p className="emptyStore">
          No pieces are currently featured.{" "}
          <Link to="/collections">Browse products</Link>
        </p>
      )}
    </main>
  );
}
