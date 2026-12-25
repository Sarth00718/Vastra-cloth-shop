import { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowUpRight, LuX, LuZoomIn, LuZoomOut } from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import CatalogueBook from "../boutique/CatalogueBook";
import { money } from "../boutique/catalog";

const CHAPTER_META = [
  {
    key: "men",
    label: "Men",
    numeral: "Chapter I",
    title: "For Him",
    subtitle: "Tailored sherwanis, structured bandhgalas, and classic kurtas.",
    match: (p) => String(p.category || "").toLowerCase() === "men",
  },
  {
    key: "women",
    label: "Women",
    numeral: "Chapter II",
    title: "For Her",
    subtitle: "Handwoven sarees, embroidered lehengas, and luminous silhouettes.",
    match: (p) => String(p.category || "").toLowerCase() === "women",
  },
  {
    key: "wedding",
    label: "Wedding",
    numeral: "Chapter III",
    title: "Wedding Edit",
    subtitle: "Regal ensembles curated for vows, receptions, and royal nights.",
    match: (p) =>
      String(p.occasion || "").toLowerCase().includes("wedding") ||
      String(p.subCategory || "").toLowerCase().includes("bridal") ||
      String(p.subCategory || "").toLowerCase().includes("sherwani"),
  },
  {
    key: "festive",
    label: "Festive",
    numeral: "Chapter IV",
    title: "Festive Edit",
    subtitle: "Warm jewel tones and zari detailing crafted for celebrations.",
    match: (p) =>
      String(p.occasion || "").toLowerCase().includes("festiv") ||
      String(p.occasion || "").toLowerCase().includes("diwali") ||
      String(p.occasion || "").toLowerCase().includes("puja"),
  },
];

export default function Catalogue() {
  const { products, productsLoading, storeError, getProducts } =
    useContext(shopDataContext);
  const [activeChapter, setActiveChapter] = useState("all");
  const [leafIndex, setLeafIndex] = useState(0);
  const [zoomItem, setZoomItem] = useState(null); // { product, src }
  const [isZoomed, setIsZoomed] = useState(false);

  const liveProducts = useMemo(
    () => products.filter((p) => !p.tags?.includes("sample") && p.image1),
    [products],
  );

  // Group real backend products into chapters (capped to keep turning crisp & lightweight)
  const chapters = useMemo(() => {
    return CHAPTER_META.map((meta) => {
      const list = liveProducts
        .filter(meta.match)
        .sort((a, b) => Number(b.bestseller) - Number(a.bestseller))
        .slice(0, 6);
      return { ...meta, items: list };
    }).filter((c) => c.items.length > 0);
  }, [liveProducts]);

  // Build flat page array with chapter dividers and product pages
  const pages = useMemo(() => {
    const selected =
      activeChapter === "all"
        ? chapters
        : chapters.filter((c) => c.key === activeChapter);

    const out = [];
    selected.forEach((ch) => {
      out.push({
        type: "chapter",
        numeral: ch.numeral,
        title: ch.title,
        subtitle: ch.subtitle,
        count: ch.items.length,
      });
      ch.items.forEach((product) => {
        out.push({
          type: "product",
          chapter: ch.title,
          product,
        });
      });
    });

    if (out.length === 0 && liveProducts.length > 0) {
      liveProducts.slice(0, 8).forEach((product) => {
        out.push({
          type: "product",
          chapter: product.category || "Collection",
          product,
        });
      });
    }

    // Pad with an even closing page so both halves finish cleanly
    if (out.length % 2 === 1) {
      out.push({ type: "end" });
    } else if (out.length > 0) {
      out.push({ type: "blank" });
      out.push({ type: "end" });
    }
    return out;
  }, [chapters, activeChapter, liveProducts]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && zoomItem) {
        setZoomItem(null);
        setIsZoomed(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomItem]);

  const handleSelectChapter = (key) => {
    setActiveChapter(key);
    // Open straight to the chapter's first spread so switching feels instant
    setLeafIndex(1);
  };

  if (productsLoading) {
    return (
      <main className="catStage" aria-busy="true">
        <div className="catHeader">
          <div className="eyeline">Vastra Archive</div>
          <h1>
            The 3D <em>Catalogue</em>
          </h1>
          <p>Preparing pages from our live collection…</p>
        </div>
      </main>
    );
  }

  if (storeError || !liveProducts.length) {
    return (
      <main className="catStage">
        <div className="catHeader">
          <div className="eyeline">Vastra Archive</div>
          <h1>
            The 3D <em>Catalogue</em>
          </h1>
          <p>
            {storeError
              ? "We could not load the catalogue right now."
              : "No live pieces are available to display yet."}
          </p>
          <div style={{ marginTop: 18, display: "flex", gap: 10, justifyContent: "center" }}>
            {storeError && (
              <button type="button" className="bookBtn" onClick={getProducts}>
                Retry
              </button>
            )}
            <Link className="prodLink" to="/collections">
              Browse Collections <LuArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="catStage">
      <header className="catHeader">
        <div className="eyeline">Interactive Lookbook Edition</div>
        <h1>
          The Vastra <em>Catalogue</em>
        </h1>
        <p>
          Turn through our burgundy hardcover archive featuring live men’s,
          women’s, wedding, and festive ensembles.
        </p>
      </header>

      {chapters.length > 0 && (
        <nav className="catChapters" aria-label="Catalogue chapters">
          <button
            type="button"
            aria-pressed={activeChapter === "all"}
            onClick={() => {
              setActiveChapter("all");
              setLeafIndex(0);
            }}
          >
            All Chapters
          </button>
          {chapters.map((ch) => (
            <button
              key={ch.key}
              type="button"
              aria-pressed={activeChapter === ch.key}
              onClick={() => handleSelectChapter(ch.key)}
            >
              {ch.label}
            </button>
          ))}
        </nav>
      )}

      <CatalogueBook
        pages={pages}
        leafIndex={leafIndex}
        setLeafIndex={setLeafIndex}
        onZoom={(product, src) => {
          setZoomItem({ product, src });
          setIsZoomed(false);
        }}
      />

      {zoomItem && (
        <div
          className="catZoomBackdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoom view of ${zoomItem.product.name}`}
          onClick={() => {
            setZoomItem(null);
            setIsZoomed(false);
          }}
        >
          <div
            className="catZoomToolbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <strong>{zoomItem.product.name}</strong>
              <div style={{ fontSize: 12, opacity: 0.78 }}>
                {money(zoomItem.product.price)}
              </div>
            </div>
            <div className="catZoomActions">
              <button
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
              >
                {isZoomed ? (
                  <>
                    <LuZoomOut size={13} /> Fit
                  </>
                ) : (
                  <>
                    <LuZoomIn size={13} /> Zoom 2x
                  </>
                )}
              </button>
              <Link to={`/productdetails/${zoomItem.product._id}`}>
                Details <LuArrowUpRight size={13} />
              </Link>
              <button
                type="button"
                aria-label="Close zoom view"
                onClick={() => {
                  setZoomItem(null);
                  setIsZoomed(false);
                }}
              >
                <LuX size={14} />
              </button>
            </div>
          </div>

          <div
            className={`catZoomFrame${isZoomed ? " zoomed" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed((z) => !z);
            }}
          >
            <img src={zoomItem.src} alt={zoomItem.product.name} />
          </div>
        </div>
      )}
    </main>
  );
}
