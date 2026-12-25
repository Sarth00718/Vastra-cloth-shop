import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LuArrowLeft,
  LuArrowRight,
  LuArrowUpRight,
  LuBookOpen,
  LuZoomIn,
} from "react-icons/lu";
import { fullPhoto, money, small } from "./catalog";

function VastraEmblem() {
  return (
    <svg
      className="coverLogo"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 144 110"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cat-foil" x2="0.8" y2="1">
          <stop stopColor="#fff0c4" />
          <stop offset=".4" stopColor="#e2b862" />
          <stop offset=".75" stopColor="#b98632" />
          <stop offset="1" stopColor="#835325" />
        </linearGradient>
      </defs>
      <g
        stroke="url(#cat-foil)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        fill="rgba(235, 200, 120, 0.14)"
      >
        <path d="M72 91Q27 102 10 56Q53 56 72 91Z" />
        <path d="M72 91Q117 102 134 56Q91 56 72 91Z" />
        <path d="M72 91Q25 85 29 33Q72 47 72 91Z" />
        <path d="M72 91Q119 85 115 33Q72 47 72 91Z" />
        <path d="M72 91Q32 60 72 23Q112 60 72 91Z" />
        <path
          d="M72 85Q57 65 72 45Q87 65 72 85Z"
          fill="url(#cat-foil)"
          stroke="none"
        />
        <path d="M45 102Q72 93 99 102" strokeLinecap="round" fill="none" />
      </g>
      <path
        fill="#f0d38c"
        d="M72 1Q73 9 79 10Q73 11 72 19Q71 11 65 10Q71 9 72 1Z"
      />
    </svg>
  );
}

export function CoverArt({ onOpen, buttonLabel = "Open Catalogue" }) {
  return (
    <div className="coverFront" style={{ height: "100%" }}>
      <div className="coverFrame">
        <span className="coverCorner tl" aria-hidden="true" />
        <span className="coverCorner tr" aria-hidden="true" />
        <span className="coverCorner bl" aria-hidden="true" />
        <span className="coverCorner br" aria-hidden="true" />
        <VastraEmblem />
        <h2 className="coverTitle">VASTRA</h2>
        <div className="coverEdition" aria-hidden="true" />
        <p className="coverSubtitle">The Heritage Lookbook</p>
        {onOpen && (
          <button type="button" className="coverHint" onClick={onOpen}>
            {buttonLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function PageContent({ page, pageNumber, onZoom, onCloseCover }) {
  if (!page || page.type === "blank") {
    return (
      <div className="endPage">
        <VastraEmblem />
        <h3>Vastra House</h3>
        <p>Every silhouette is crafted to celebrate heritage, occasion, and timeless drape.</p>
        <div className="pageFooter" style={{ width: "100%", marginTop: "auto" }}>
          <span>Vastra Lookbook</span>
          <span>{pageNumber}</span>
        </div>
      </div>
    );
  }

  if (page.type === "end") {
    return (
      <div className="endPage">
        <VastraEmblem />
        <h3>Explore the Full Collection</h3>
        <p>Discover every kurta, sherwani, saree, and lehenga in the boutique.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
          <Link className="prodLink" to="/collections">
            Shop All <LuArrowUpRight size={13} />
          </Link>
          {onCloseCover && (
            <button type="button" className="bookBtn" onClick={onCloseCover}>
              Close Book
            </button>
          )}
        </div>
      </div>
    );
  }

  if (page.type === "chapter") {
    return (
      <div className="chapterPage">
        <span className="chapterNum">{page.numeral}</span>
        <h2>{page.title}</h2>
        <div className="coverEdition" aria-hidden="true" />
        <p>{page.subtitle}</p>
        <span style={{ fontSize: 10, letterSpacing: "0.2em", opacity: 0.72, textTransform: "uppercase" }}>
          {page.count} {page.count === 1 ? "Piece" : "Pieces"}
        </span>
      </div>
    );
  }

  const p = page.product;
  return (
    <div className="pageBody">
      <div className="pageTopMeta">
        <span>{page.chapter}</span>
        <span>{p.occasion || p.category}</span>
      </div>

      <div className="prodVisual">
        <img
          src={small(p.image1)}
          alt={p.name}
          loading="lazy"
          draggable="false"
        />
        <button
          type="button"
          className="zoomBtn"
          aria-label={`Zoom ${p.name}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onZoom(p, fullPhoto(p.image1));
          }}
        >
          <LuZoomIn size={16} />
        </button>
      </div>

      <div className="prodMeta">
        <h3>{p.name}</h3>
        <p className="prodSub">
          {[p.subCategory, p.color, p.fabric].filter(Boolean).join(" · ")}
        </p>
        <div className="prodRow">
          <div className="prodPrice">
            <b>{money(p.price)}</b>
            {p.originalPrice > p.price && <del>{money(p.originalPrice)}</del>}
          </div>
          <Link
            className="prodLink"
            to={`/productdetails/${p._id}`}
            onPointerDown={(e) => e.stopPropagation()}
          >
            View <LuArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      <div className="pageFooter">
        <span>Vastra</span>
        <span>{String(pageNumber).padStart(2, "0")}</span>
      </div>
    </div>
  );
}

/**
 * Interactive 3D hardcover book with realistic page-turning physics,
 * pointer dragging, mobile swiping, and keyboard navigation.
 */
export default function CatalogueBook({
  pages,
  leafIndex,
  setLeafIndex,
  onZoom,
}) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" &&
      window.matchMedia("(max-width: 820px)").matches,
  );
  const [drag, setDrag] = useState(null); // { leaf, progress: 0..1, dir: 'next'|'prev' }
  const dragStartRef = useRef(null);
  const bookRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const update = () => setIsMobile(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Build desktop leaves: leaf 0 is the Burgundy Hardcover; leaves 1..k are double-sided paper sheets
  const interiorPages = pages;
  const interiorLeafCount = Math.ceil(interiorPages.length / 2);
  const totalLeaves = 1 + interiorLeafCount; // 0 = cover, 1.. = paper leaves

  const clampLeaf = (n) => Math.max(0, Math.min(totalLeaves, n));

  const goNext = () => setLeafIndex((i) => clampLeaf(i + 1));
  const goPrev = () => setLeafIndex((i) => clampLeaf(i - 1));

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Pointer drag handling for desktop 3D leaf turning
  const handleLeafPointerDown = (e, targetLeaf, dir) => {
    if (e.target.closest("a, button")) return;
    if (dir === "next" && leafIndex >= totalLeaves) return;
    if (dir === "prev" && leafIndex <= 0) return;

    const width = bookRef.current?.getBoundingClientRect().width || 800;
    const span = Math.max(160, width * 0.42);
    dragStartRef.current = { x: e.clientX, t: performance.now(), targetLeaf, dir, span };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ leaf: targetLeaf, progress: dir === "next" ? 0 : 1 });
  };

  const handleLeafPointerMove = (e) => {
    const s = dragStartRef.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const raw = s.dir === "next" ? -dx / s.span : 1 - dx / s.span;
    const progress = Math.max(0, Math.min(1, raw));
    setDrag({ leaf: s.targetLeaf, progress });
  };

  const handleLeafPointerUp = (e) => {
    const s = dragStartRef.current;
    if (!s) return;
    dragStartRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    const dx = e.clientX - s.x;
    const dt = Math.max(1, performance.now() - s.t);
    const velocity = Math.abs(dx) / dt; // px/ms

    if (s.dir === "next") {
      if (-dx > s.span * 0.25 || (dx < -24 && velocity > 0.4)) {
        goNext();
      }
    } else if (dx > s.span * 0.25 || (dx > 24 && velocity > 0.4)) {
      goPrev();
    }
    setDrag(null);
  };

  // Mobile single-page swipe mode
  if (isMobile) {
    const mobileSlides = [
      { type: "cover" },
      ...interiorPages.filter((p) => p.type !== "blank"),
    ];
    const maxIdx = mobileSlides.length - 1;
    const idx = Math.max(0, Math.min(maxIdx, leafIndex));
    const current = mobileSlides[idx];

    const onSwipeEnd = (_, info) => {
      if (info.offset.x < -45 || info.velocity.x < -380) {
        setLeafIndex((v) => Math.min(maxIdx, v + 1));
      } else if (info.offset.x > 45 || info.velocity.x > 380) {
        setLeafIndex((v) => Math.max(0, v - 1));
      }
    };

    return (
      <div className="bookViewport">
        <div className="mobileBookWrap">
          <div className="mobileBookCard">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idx}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={onSwipeEnd}
                initial={{ opacity: 0.4, rotateY: -22, x: 24 }}
                animate={{ opacity: 1, rotateY: 0, x: 0 }}
                exit={{ opacity: 0.4, rotateY: 22, x: -24 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                style={{ height: "100%", transformOrigin: "left center" }}
              >
                {current.type === "cover" ? (
                  <CoverArt
                    onOpen={() => setLeafIndex(1)}
                    buttonLabel="Open Catalogue"
                  />
                ) : (
                  <PageContent
                    page={current}
                    pageNumber={idx}
                    onZoom={onZoom}
                    onCloseCover={() => setLeafIndex(0)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="bookControls">
          <button
            type="button"
            className="bookBtn"
            disabled={idx === 0}
            onClick={() => setLeafIndex((v) => Math.max(0, v - 1))}
          >
            <LuArrowLeft size={14} /> Prev
          </button>
          <span className="bookCounter">
            {idx === 0 ? "Cover" : `${idx} / ${maxIdx}`}
          </span>
          <button
            type="button"
            className="bookBtn"
            disabled={idx >= maxIdx}
            onClick={() => setLeafIndex((v) => Math.min(maxIdx, v + 1))}
          >
            Next <LuArrowRight size={14} />
          </button>
        </div>
        <p className="catTip">Swipe left or right to turn pages · Tap the zoom icon on any look</p>
      </div>
    );
  }

  // Desktop 3D two-page hardcover book
  const isClosed = leafIndex === 0 && !drag;

  return (
    <div className="bookViewport">
      <div
        ref={bookRef}
        className={`bookRig${isClosed ? " isClosed" : ""}`}
        aria-label="Interactive 3D Vastra Fashion Catalogue"
      >
        <div className="bookShadow" aria-hidden="true" />
        <div className="bookBoardLeft" aria-hidden="true" />
        <div className="bookBoardRight" aria-hidden="true" />
        <div className="paperStack left" aria-hidden="true" />
        <div className="paperStack right" aria-hidden="true" />
        {!isClosed && <div className="bookSpine" aria-hidden="true" />}

        {Array.from({ length: totalLeaves }, (_, i) => {
          const isCover = i === 0;
          const isTurned = i < leafIndex;
          const isDraggingThis = drag?.leaf === i;
          const angle = isDraggingThis
            ? -drag.progress * 180
            : isTurned
              ? -180
              : 0;

          // Keep z-order natural for turned and unturned stacks, with dragging leaf on top
          const zIndex = isDraggingThis
            ? 90
            : isTurned
              ? 10 + i
              : 10 + (totalLeaves - i);

          const frontPage = isCover ? null : interiorPages[(i - 1) * 2];
          const backPage = isCover ? null : interiorPages[(i - 1) * 2 + 1];

          return (
            <div
              key={i}
              className={`leaf${isCover ? " coverLeaf" : ""}${isDraggingThis ? " isDragging" : ""}`}
              style={{
                zIndex,
                transform: `rotateY(${angle}deg)`,
                transition: isDraggingThis
                  ? "none"
                  : "transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              onPointerDown={(e) =>
                handleLeafPointerDown(e, i, isTurned ? "prev" : "next")
              }
              onPointerMove={handleLeafPointerMove}
              onPointerUp={handleLeafPointerUp}
              onPointerCancel={handleLeafPointerUp}
            >
              <div className="leafFace front">
                {isCover ? (
                  <CoverArt onOpen={goNext} buttonLabel="Open Catalogue" />
                ) : (
                  <PageContent
                    page={frontPage}
                    pageNumber={(i - 1) * 2 + 1}
                    onZoom={onZoom}
                    onCloseCover={() => setLeafIndex(0)}
                  />
                )}
                <div className="leafSheen" aria-hidden="true" />
              </div>

              <div className="leafFace back">
                {isCover ? (
                  <div className="coverInside">
                    <VastraEmblem />
                    <p>
                      “Rooted in heritage, woven for modern celebrations across
                      every season.”
                    </p>
                    <small>Vastra Fashion House · Curated Edition</small>
                  </div>
                ) : (
                  <PageContent
                    page={backPage}
                    pageNumber={(i - 1) * 2 + 2}
                    onZoom={onZoom}
                    onCloseCover={() => setLeafIndex(0)}
                  />
                )}
                <div className="leafSheen" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bookControls">
        <button
          type="button"
          className="bookBtn"
          disabled={leafIndex === 0}
          onClick={() => setLeafIndex(0)}
        >
          <LuBookOpen size={14} /> Cover
        </button>
        <button
          type="button"
          className="bookBtn"
          disabled={leafIndex === 0}
          onClick={goPrev}
        >
          <LuArrowLeft size={14} /> Previous
        </button>
        <span className="bookCounter">
          {leafIndex === 0
            ? "Hardcover"
            : `Spread ${leafIndex} / ${interiorLeafCount}`}
        </span>
        <button
          type="button"
          className="bookBtn"
          disabled={leafIndex >= totalLeaves}
          onClick={goNext}
        >
          Next <LuArrowRight size={14} />
        </button>
      </div>
      <p className="catTip">
        Drag any page edge, use arrow keys, or click Zoom on any look to inspect details
      </p>
    </div>
  );
}
