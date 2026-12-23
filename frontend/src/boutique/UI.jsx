import { lazy, Suspense, useState, useContext, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { LuHeart, LuX } from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { money, small } from "./catalog";
export function Lotus() {
  return (
    <svg
      aria-hidden="true"
      width="42"
      viewBox="0 0 60 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d="M30 40Q9 25 30 3Q51 25 30 40ZM30 40Q7 38 9 12Q30 19 30 40Q53 38 51 12Q30 19 30 40ZM30 40Q9 46 2 24Q20 25 30 40Q51 46 58 24Q40 25 30 40ZM30 40V16M17 45Q30 41 43 45" />
    </svg>
  );
}
export const collection = (q) =>
  "/collections" + (q ? "?q=" + encodeURIComponent(q) : "");
export function Title({ children }) {
  return (
    <h2 className="title">
      <span />
      <Lotus />
      {children}
      <Lotus />
      <span />
    </h2>
  );
}
export function Panel({ close, children, label, initialFocus }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    initialFocus?.current?.focus();
    return () => el.close();
  }, [initialFocus]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <button className="close" aria-label="Close" onClick={close}>
          <LuX />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function Save({ p }) {
  const { wishlist, toggleWishlist } = useContext(shopDataContext);
  const saved = wishlist.includes(p._id);
  return (
    <button
      className="save"
      aria-label={"Save " + p.name}
      aria-pressed={saved}
      onClick={() => toggleWishlist(p._id).catch(() => {})}
    >
      <LuHeart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
const Preview = lazy(() =>
  import("../pages/ProductDetails").then((m) => ({ default: m.Item })),
);
export function Grid({ items, saved }) {
  const [active, open] = useState(null);
  return (
    <div className="vgrid">
      {active && (
        <Panel label={active.name} close={() => open(null)}>
          <Suspense>
            <Preview p={active} compact />
          </Suspense>
        </Panel>
      )}
      {items.map((p) => (
        <article key={p._id}>
          <Link to={"/productdetails/" + p._id}>
            <div className="frame">
              <img loading="lazy" src={small(p.image1)} alt={p.name} />
              {p.image2 && p.image2 !== p.image1 && (
                <img
                  className="alt"
                  loading="lazy"
                  src={small(p.image2)}
                  alt=""
                />
              )}
            </div>
            <h3>{p.name}</h3>
            <p>{[p.fabric, p.color, p.occasion].filter(Boolean).join(" · ")}</p>
            {p.tags?.includes("sample") && <small>Sample · </small>}
            <b>{p.stock === 0 ? "Sold out" : money(p.price)}</b>
          </Link>
          <button className="quick" onClick={() => open(p)}>
            {saved ? "Choose size & add to bag" : "Quick view"}
          </button>
          <Save p={p} />
        </article>
      ))}
    </div>
  );
}
