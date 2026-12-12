import CommonLoader from "../components/CommonLoader";
import { useState, useEffect, useContext } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { LuPlus, LuShoppingBag } from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { Grid, Save, Panel, Title, collection } from "../boutique/UI";
import { money, small, preview } from "../boutique/catalog";
import toast from "react-hot-toast";
export default function Details() {
  const { productId } = useParams();
  const { products, productsLoading, addToRecentlyViewed, recentlyViewed } =
    useContext(shopDataContext);
  const p = products.find((x) => x._id === productId);
  useEffect(() => {
    if (p) {
      document.title = p.name + " | Vastra";
      addToRecentlyViewed(p._id);
    }
    return () => {
      document.title = "Vastra · Indian Traditional Wear";
    };
  }, [p, addToRecentlyViewed]);
  if (!p)
    return (
      <main className="wrap page">
        {productsLoading ? (
          <CommonLoader label="Loading details" />
        ) : (
          <Link to="/collections">Piece unavailable · Explore collections</Link>
        )}
      </main>
    );
  return (
    <main className="wrap v page">
      <Item key={p._id} p={p} />
      <Title>More to discover</Title>
      <Grid
        items={products
          .filter((x) => p._id !== x._id && x.category === p.category)
          .slice(0, 4)}
      />
      {recentlyViewed.length > 1 && (
        <>
          <Title>Recently viewed</Title>
          <Grid
            items={recentlyViewed
              .filter((id) => id !== p._id)
              .map((id) => products.find((x) => x._id === id))
              .filter(Boolean)
              .slice(0, 4)}
          />
        </>
      )}
    </main>
  );
}
function Item({ p }) {
  const { addToCart, cartItem } = useContext(shopDataContext);
  const [size, choose] = useState(p.sizes.length === 1 ? p.sizes[0] : ""),
    [active, set] = useState(p.image1),
    [zoom, toggle] = useState(false),
    [busy, wait] = useState(false);
  const go = useNavigate();
  const images = [...new Set([p.image1, p.image2, p.image3, p.image4].filter(Boolean))];
  async function add() {
    if (!size) return toast.error("Select your size");
    if (
      Object.values(cartItem[p._id] || {}).reduce((a, b) => a + b, 0) >= p.stock
    )
      return toast.error("Stock limit reached");
    wait(true);
    try {
      await addToCart(p._id, size);
      go("/cart");
    } catch {
      wait(false);
    }
  }
  return (
    <div className="detail">
      <div>
        <button
          className="full"
          aria-label="Enlarge photograph"
          onClick={() => toggle(true)}
        >
          <img src={active} alt={p.name} />
          <LuPlus />
        </button>
        {images.length > 1 &&
          images.map((src) => (
            <button key={src} onClick={() => set(src)}>
              <img className="thumb" src={small(src)} alt="Alternate view" />
            </button>
          ))}
      </div>
      {zoom && (
        <Panel close={() => toggle(false)}>
          <img className="enlarge" src={active} alt={p.name} />
        </Panel>
      )}
      <section>
        <Link className="kicker" to={collection(p.subCategory)}>
          {p.category} / {p.subCategory}
        </Link>
        <h1>{p.name}</h1>
        <strong>{money(p.price)}</strong>
        <p>{[p.fabric, p.color, p.occasion].filter(Boolean).join(" · ")}</p>
        <b>Select size</b>
        <div className="sizes">
          {p.sizes.map((s) => (
            <button key={s} aria-pressed={size === s} onClick={() => choose(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="buy">
          <button
            className="cta"
            disabled={busy || p.stock === 0}
            onClick={add}
          >
            <LuShoppingBag />
            {p.stock === 0 ? "Sold out" : "Add to bag"}
          </button>
          <Save p={p} />
        </div>
        <details open>
          <summary>Product details</summary>
          <p>{p.description}</p>
        </details>
        {p.care && (
          <details>
            <summary>Fabric care</summary>
            <p>{p.care}</p>
          </details>
        )}
        <details>
          <summary>Delivery</summary>
          <p>
            Shipping is ₹10 below ₹999 and free from ₹999.
            {preview && " Payment and delivery are disabled in preview."}
          </p>
        </details>
      </section>
    </div>
  );
}
