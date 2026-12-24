import CollectionMenu from "./CollectionMenu";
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
  const { getCardCount, wishlist, products, productsLoading, content } =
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
    if (!loc.hash) window.scrollTo(0, 0);
    else
      document
        .getElementById(loc.hash === "#couple" ? "wedding" : loc.hash.slice(1))
        ?.scrollIntoView();
  }, [loc.pathname, loc.search, loc.hash]);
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
  const local =
    panel === "Search"
      ? products.filter((p) => !query || matches(p, query))
      : [];
  const candidates = [
    ...new Map(
      [...local, ...(remote?.products || [])].map((p) => [p._id, p]),
    ).values(),
  ];
  const suggestions = candidates
    .sort(
      (a, b) =>
        Number(!!a.tags?.includes("sample")) -
        Number(!!b.tags?.includes("sample")),
    )
    .slice(0, 5);
  const [mega, display] = useState(""),
    [solid, scroll] = useState(false);
  const bar = useRef(),
    drop = useRef(),
    delay = useRef(),
    trigger = useRef();
  const [recent, remember] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("vastra-search"));
      return Array.isArray(saved)
        ? saved.filter((x) => typeof x === "string").slice(0, 5)
        : [];
    } catch {
      return [];
    }
  });
  function saveSearch() {
    if (!query) return;
    const next = [query, ...recent.filter((t) => t !== query)].slice(0, 5);
    remember(next);
    try {
      localStorage.setItem("vastra-search", JSON.stringify(next));
    } catch {
      /* Private browsing */
    }
  }
  function close() {
    clearTimeout(delay.current);
    display("");
  }
  function schedule(t, el) {
    clearTimeout(delay.current);
    delay.current = setTimeout(
      () => {
        trigger.current = el;
        display(t);
      },
      t ? 145 : 240,
    );
  }
  useEffect(() => {
    const track = () => scroll(window.scrollY > 48);
    const outside = (e) => {
      if (!bar.current?.contains(e.target)) close();
    };
    const escape = (e) => {
      if (e.key === "Escape" && mega) {
        close();
        trigger.current?.focus();
      }
    };
    track();
    window.addEventListener("scroll", track, { passive: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", track);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      clearTimeout(delay.current);
    };
  }, [mega]);
  useEffect(() => {
    close();
  }, [panel, loc]);
  const groups = content?.menus || [];
  const active = groups.find((t) => t.label === mega);
  const browse = (item) => (
    <CollectionMenu
      menu={item}
      content={content}
      menuRef={panel === "Browse" ? undefined : drop}
      products={products}
      close={() => {
        close();
        open("");
      }}
    />
  );
  const menu = groups.map((item) => {
    const t = item.label;
    const current = item.href === loc.pathname + loc.search + loc.hash;
    if (!item.dropdown)
      return (
        <Link
          key={t}
          to={item.href}
          aria-current={current ? "page" : undefined}
          onMouseEnter={close}
        >
          {t}
        </Link>
      );
    return panel === "Browse" ? (
      <details key={t}>
        <summary>{t}</summary>
        {browse(item)}
      </details>
    ) : (
      <button
        key={t}
        aria-expanded={mega === t}
        aria-current={current ? "page" : undefined}
        onMouseEnter={(e) => {
          if (window.matchMedia("(hover:hover)").matches)
            schedule(t, e.currentTarget);
        }}
        onClick={(e) => {
          close();
          trigger.current = e.currentTarget;
          display(t);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            trigger.current = e.currentTarget;
            display(t);
            requestAnimationFrame(() =>
              drop.current?.querySelector("a")?.focus(),
            );
          }
        }}
      >
        {t}
      </button>
    );
  });
  return (
    <>
      <header
        ref={bar}
        className={
          "bar " +
          (solid || loc.pathname !== "/" || !content?.banners.length
            ? "solid"
            : "")
        }
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) close();
        }}
        onMouseLeave={() => schedule("")}
        onMouseEnter={() => clearTimeout(delay.current)}
      >
        <button
          className="hamb"
          aria-label="Menu"
          onClick={() => open("Browse")}
        >
          <LuMenu />
        </button>
        <Link className="logo" onMouseEnter={close} to="/">
          <Lotus />
          {content?.brand}
        </Link>
        <nav aria-label="Main">{panel !== "Browse" && menu}</nav>
        {active && (
          <div
            className="menuBridge"
            onMouseEnter={() => clearTimeout(delay.current)}
          >
            {browse(active)}
          </div>
        )}
        <div className="tools" onMouseEnter={close}>
          <button
            aria-label="Search"
            onClick={() => {
              setQ("");
              open("Search");
            }}
          >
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
            <div
              className="stack drawer"
              onClick={(e) => {
                if (e.target.closest("a")) open("");
              }}
            >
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
                <Link to="/profile" onClick={() => open("")}>
                  My profile &amp; addresses
                </Link>
                <Link to="/order" onClick={() => open("")}>
                  My orders
                </Link>
                {user.role === "admin" && (
                  <Link to="/admin" onClick={() => open("")}>
                    Admin dashboard
                  </Link>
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
                  saveSearch();
                  go(collection(query));
                }}
              >
                <LuSearch aria-hidden="true" />
                <input
                  ref={searchInput}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      e.currentTarget
                        .closest("dialog")
                        .querySelector(".result")
                        ?.focus();
                    }
                  }}
                  enterKeyHint="search"
                  aria-label="Search looks"
                  value={q}
                  placeholder="Search by style, fabric or colour"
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

              <div className="searchChips">
                {!query && recent.length > 0 && (
                  <>
                    <span>Recent</span>
                    {recent.map((q) => (
                      <button key={q} onClick={() => setQ(q)}>
                        {q}
                      </button>
                    ))}
                  </>
                )}
                {[...new Set(products.map((p) => p.subCategory))]
                  .filter(
                    (t) =>
                      t &&
                      (!query || t.toLowerCase().includes(query.toLowerCase())),
                  )
                  .slice(0, 5)
                  .map((t) => (
                    <Link
                      key={t}
                      to={"/collections?subCategory=" + encodeURIComponent(t)}
                      onClick={() => open("")}
                    >
                      {t}
                    </Link>
                  ))}
              </div>
              <div className="search-summary">
                <span className="kicker" role="status">
                  {searching
                    ? "Searching…"
                    : query
                      ? "Results"
                      : "Suggested pieces"}
                </span>
                <Link
                  to={collection(query)}
                  onClick={() => {
                    saveSearch();
                    open("");
                  }}
                >
                  View all <LuArrowRight />
                </Link>
              </div>
              <div
                className="search-results"
                onKeyDown={(e) => {
                  if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                    e.preventDefault();
                    const target =
                      e.key === "ArrowDown"
                        ? e.target.nextElementSibling
                        : e.target.previousElementSibling;
                    (target || searchInput.current).focus();
                  }
                }}
              >
                {suggestions.map((p) => (
                  <Link
                    className="result"
                    key={p._id}
                    to={"/productdetails/" + p._id}
                    onClick={() => {
                      saveSearch();
                      open("");
                    }}
                  >
                    <img src={small(p.image1)} alt="" />
                    <span>
                      {p.name}
                      <small>
                        {[p.subCategory, p.color].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <b>
                      {p.tags?.includes("sample") ? "Sample · " : ""}
                      {money(p.price)}
                    </b>
                  </Link>
                ))}
                {!searching && !suggestions.length && (
                  <p role="status">
                    {remote?.error
                      ? "Search is unavailable. Please try again."
                      : query
                        ? "No matching pieces. Try another colour or style."
                        : "Try another style or colour."}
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
