import { productService } from "../services/productService";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useContext, useEffect, useRef, useState } from "react";
import {
  LuSearch,
  LuHeart,
  LuShoppingBag,
  LuUserRound,
  LuMenu,
  LuArrowRight,
  LuX,
} from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { userDataContext } from "../context/UserContext";
import { authDataContext } from "../context/AuthContext";
import { Lotus, Panel, collection } from "../boutique/UI";
import { preview, small, money } from "../boutique/catalog";
export default function Nav() {
  const { getCardCount, wishlist, products, productsLoading } =
    useContext(shopDataContext);
  const { user, setUser } = useContext(userDataContext);
  const { logoutUser } = useContext(authDataContext);
  const [panel, open] = useState(""),
    [q, setQ] = useState("");
  const loc = useLocation(),
    go = useNavigate();
  const searchInput = useRef(null);
  const query = q.trim();
  useEffect(() => {
    open("");
    setQ("");
    window.scrollTo(0, 0);
  }, [loc.pathname, loc.search]);
  const [results, setResults] = useState(null);
  useEffect(() => {
    if (preview || panel !== "Search" || !query) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        productService
          .getProducts({ q: query, limit: 5 }, controller.signal)
          .then(({ products }) => setResults({ query, products }))
          .catch(() => {
            if (!controller.signal.aborted) setResults({ query, error: true });
          }),
      280,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [panel, query]);
  const remote = results?.query === query ? results : null;
  const searching = query && !preview ? !remote : productsLoading;
  const suggestions =
    panel !== "Search"
      ? []
      : (
          remote?.products ??
          (query ? products.filter((p) => matches(p, query)) : products)
        ).slice(0, 5);
  const menu = [
    "Women",
    "Men",
    "Sarees",
    "Wedding",
    "Festive",
    "All collections",
  ].map((t) => (
    <Link key={t} to={collection(t === "All collections" ? "" : t)}>
      {t}
    </Link>
  ));
  return (
    <>
      <div className="notice">
        ✧ Free shipping on orders of ₹999 and above ✧
      </div>
      <header className="bar">
        <button
          className="hamb"
          aria-label="Menu"
          onClick={() => open("Browse")}
        >
          <LuMenu />
        </button>
        <Link className="logo" to="/">
          <Lotus />
          VASTRA
        </Link>
        <nav>{menu}</nav>
        <div className="tools">
          <button aria-label="Search" onClick={() => open("Search")}>
            <LuSearch />
          </button>
          <button aria-label="Account" onClick={() => open("Account")}>
            <LuUserRound />
          </button>
          <Link aria-label="Wishlist" to="/wishlist">
            <LuHeart />
            {wishlist.length > 0 && <sup>{wishlist.length}</sup>}
          </Link>
          <Link aria-label="Bag" to="/cart">
            <LuShoppingBag />
            {getCardCount() > 0 && <sup>{getCardCount()}</sup>}
          </Link>
        </div>
      </header>
      {panel && (
        <Panel label={panel} initialFocus={searchInput} close={() => open("")}>
          <h2>
            {panel === "Search" && <Lotus />}
            {panel}
          </h2>
          {panel === "Browse" && (
            <div className="stack">
              {menu}
              <Link to="/about">Our story</Link>
              <button onClick={() => open("Account")}>Account</button>
            </div>
          )}
          {panel === "Account" &&
            (preview ? (
              <>
                <p>
                  Lookbook preview · Your favourites and bag are saved on this
                  device. Accounts and payments are available in live mode.
                </p>
                <Link className="cta" to="/wishlist">
                  Saved looks
                </Link>
              </>
            ) : user ? (
              <div className="stack">
                <strong>{user.name}</strong>
                <Link to="/order">My orders</Link>
                {user.role === "admin" && (
                  <Link to="/admin">Admin dashboard</Link>
                )}
                <button
                  onClick={async () => {
                    await logoutUser();
                    setUser(null);
                    go("/");
                  }}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link className="cta" to="/login">
                Sign in
              </Link>
            ))}
          {panel === "Search" && (
            <>
              <form
                className="finder"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  open("");
                  go(collection(query));
                }}
              >
                <LuSearch aria-hidden="true" />
                <input
                  ref={searchInput}
                  enterKeyHint="search"
                  aria-label="Search looks"
                  value={q}
                  placeholder="Style or colour"
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQ("");
                      searchInput.current.focus();
                    }}
                  >
                    <LuX />
                  </button>
                )}
                <button type="submit" aria-label="Show results">
                  <LuArrowRight />
                </button>
              </form>
              <div className="search-summary">
                <span className="kicker" role="status">
                  {searching
                    ? "Searching…"
                    : query
                      ? "Results"
                      : "Suggested pieces"}
                </span>
                <Link to={collection(query)} onClick={() => open("")}>
                  View all <LuArrowRight />
                </Link>
              </div>
              <div className="search-results">
                {suggestions.map((p) => (
                  <Link
                    className="result"
                    key={p._id}
                    to={"/productdetails/" + p._id}
                    onClick={() => open("")}
                  >
                    <img src={small(p.image1)} alt="" />
                    <span>
                      {p.name}
                      <small>
                        {[p.subCategory, p.color].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <b>{money(p.price)}</b>
                  </Link>
                ))}
                {!searching && !suggestions.length && (
                  <p role="status">
                    {remote?.error
                      ? "Search is unavailable. Please try again."
                      : query
                        ? "No matching pieces. Try another colour or style."
                        : "Try searching for sarees, kurtas or lehengas."}
                  </p>
                )}
              </div>
            </>
          )}
        </Panel>
      )}
    </>
  );
}
export function matches(p, q) {
  const words = [
    p.name,
    p.color,
    p.fabric,
    p.category,
    p.subCategory,
    p.occasion,
    ...(p.tags || []),
  ]
    .join(" ")
    .toLowerCase()
    .split(/\s+/);
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((t) => words.some((w) => w.startsWith(t === "sari" ? "saree" : t)));
}
