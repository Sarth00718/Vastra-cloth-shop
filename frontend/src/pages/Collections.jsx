import CommonLoader from "../components/CommonLoader";
import { useState, useEffect, useRef, useContext } from "react";
import { productService } from "../services/productService";
import { useSearchParams, Link } from "react-router-dom";
import { shopDataContext } from "../context/ShopContext";
import { Grid, Title } from "../boutique/UI";
import { matches } from "../components/Nav";
import { preview } from "../boutique/catalog";
export default function Collections() {
  const [params, set] = useSearchParams();
  const { products, productsLoading } = useContext(shopDataContext);
  const query = params.get("q") || "",
    sort = params.get("sort");
  const [drawer, toggle] = useState(false);
  const filters = {
    category: "Department",
    subCategory: "Style",
    color: "Colour",
    occasion: "Occasion",
    sizes: "Size",
    fabric: "Fabric",
  };
  const change = (k, v) => {
    const next = new URLSearchParams(params);
    next.delete("limit");
    next.delete("page");
    v ? next.set(k, v) : next.delete(k);
    set(next);
  };
  const [remote, receive] = useState(null);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);
  const sentinelRef = useRef(null);
  const key = params.toString();
  useEffect(() => {
    setPage(1);
    setVisibleCount(12);
  }, [key]);
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    if (page > 1) setLoadingMore(true);
    const args = Object.fromEntries(
      [...params].filter(([k]) =>
        [
          "q",
          "color",
          "occasion",
          "sizes",
          "category",
          "subCategory",
          "fabric",
        ].includes(k),
      ),
    );
    productService
      .getProducts(
        {
          ...args,
          limit: 12,
          page,
          sort:
            sort === "low"
              ? "price_asc"
              : sort === "high"
                ? "price_desc"
                : "date_desc",
          facets: "yes",
        },
        controller.signal,
      )
      .then((data) => {
        receive((prev) => {
          if (page > 1 && prev?.key === key) {
            const merged = [...prev.products, ...data.products];
            const unique = [
              ...new Map(merged.map((p) => [p._id, p])).values(),
            ];
            return { ...data, key, products: unique };
          }
          return { ...data, key };
        });
      })
      .catch(() => {
        if (!controller.signal.aborted && page === 1)
          receive({ key, products: [], total: 0, error: true });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingMore(false);
      });
    return () => controller.abort();
  }, [key, params, sort, page]);
  const pending = preview ? productsLoading : remote?.key !== key;
  const list = !preview
    ? pending
      ? []
      : remote.products
    : products.filter(
        (p) =>
          !p.tags?.includes("sample") &&
          matches(p, query) &&
          Object.keys(filters).every(
            (k) => !params.get(k) || [p[k]].flat().includes(params.get(k)),
          ),
      );
  if (preview && sort)
    list.sort((a, b) => (a.price - b.price) * (sort === "low" ? 1 : -1));
  const hasMore = preview
    ? visibleCount < list.length
    : !pending && (remote?.products?.length ?? 0) < (remote?.total ?? 0);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        if (preview) setVisibleCount((c) => c + 12);
        else setPage((p) => p + 1);
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore]);
  return (
    <main className="wrap v page">
      <Title>{query || "All collections"}</Title>
      <div className="switches">
        {["All", "Men", "Women"].map((g) => (
          <button
            key={g}
            aria-pressed={(params.get("category") || "All") === g}
            onClick={() => change("category", g === "All" ? "" : g)}
          >
            {g}
          </button>
        ))}
        <button className="filterToggle" onClick={() => toggle(true)}>
          Filters & sort
        </button>
      </div>
      <div className="listing">
        <div className={"filters " + (drawer ? "shown" : "")}>
          <button className="filterToggle" onClick={() => toggle(false)}>
            Show results
          </button>
          {Object.entries(filters).map(([k, label]) => {
            const options = [
              ...new Set(
                (remote?.facets?.[k] || products.flatMap((p) => p[k])).filter(
                  Boolean,
                ),
              ),
            ];
            return (
              options.length > 0 && (
                <select
                  key={k}
                  aria-label={label}
                  value={params.get(k) || ""}
                  onChange={(e) => change(k, e.target.value)}
                >
                  <option value="">{label}</option>
                  {options.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )
            );
          })}
          <select
            aria-label="Sort by"
            value={sort || ""}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="">Newest first</option>
            <option value="low">Price low to high</option>
            <option value="high">Price high to low</option>
          </select>
          <Link to="/collections">Clear all</Link>
        </div>
        <div>
          {pending ? (
            <CommonLoader label="Loading collection" />
          ) : (
            <>
              <p className="meta">
                {remote?.error
                  ? "Unable to load the collection"
                  : (remote?.total ?? list.length) + " pieces"}{" "}
                {preview ? " · Lookbook preview · Sample prices" : ""}
              </p>
              <Grid items={preview ? list.slice(0, visibleCount) : list} />
            </>
          )}
          {loadingMore && <CommonLoader label="Loading more" />}
          {hasMore && (
            <div ref={sentinelRef} aria-hidden="true" className="h-4" />
          )}
          {!pending && !list.length && (
            <Link className="cta" to="/collections">
              Browse all collections
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
