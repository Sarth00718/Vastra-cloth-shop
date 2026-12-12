import CommonLoader from "../components/CommonLoader";
import { useState, useContext, lazy, Suspense, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight, LuArrowLeft } from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { photo, small, preview } from "../boutique/catalog";
import { Grid, Title, collection } from "../boutique/UI";
const Silk = lazy(() => import("../boutique/Silk"));
const stories = [
  [
    83,
    "Wedding",
    "The Wedding",
    "Edit",
    "Bridal lehengas, heirloom hues and intricate details.",
  ],
  [
    63,
    "Men",
    "The Groom’s",
    "Edit",
    "Ceremonial sherwanis and tailored layers.",
  ],
  [
    44,
    "Sarees",
    "The Saree",
    "Edit",
    "Explore luminous drapes and richly detailed borders.",
  ],
];
const categories = [
  ["Sarees", 38],
  ["Lehengas", 94],
  ["Kurta sets", 20],
  ["Sherwanis", 61],
  ["Kurtas", 6],
  ["Jackets", 80],
];
export default function Home() {
  const [index, set] = useState(0),
    [show, enable] = useState(false);
  const loom = useRef(),
    start = useRef(null);
  const { products, productsLoading } = useContext(shopDataContext);
  const [hero, q, line, end, copy] = stories[index];
  useEffect(() => {
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      navigator.connection?.saveData ||
      !document.createElement("canvas").getContext("webgl2")
    )
      return;
    const obs = new IntersectionObserver(([e]) => enable(e.isIntersecting), {
      rootMargin: "120px",
    });
    obs.observe(loom.current);
    return () => obs.disconnect();
  }, []);
  const move = (n) => set((i) => (i + n + stories.length) % stories.length);
  return (
    <main className="v">
      <section
        className={"campaign campaign" + hero}
        aria-label="Featured collections"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current;
          if (Math.abs(dx) > 65) move(dx < 0 ? 1 : -1);
        }}
      >
        <img
          key={hero}
          fetchPriority="high"
          className="cover"
          src={photo(hero)}
          alt={q + " fashion campaign"}
        />
        <div className="shade" />
        <div className="story" key={q}>
          <div className="kicker">Vastra / Signature collection</div>
          <h1>
            {line}
            <br />
            <i>{end}</i>
          </h1>
          <p>{copy}</p>
          <Link className="cta pale" to={collection(q)}>
            Explore collection <LuArrowRight />
          </Link>
        </div>
        <div className="steps">
          <span>0{index + 1}</span>
          {stories.map((s, i) => (
            <button
              key={s[0]}
              aria-label={s[1] + " campaign"}
              aria-pressed={index === i}
              onClick={() => set(i)}
            />
          ))}
          03
        </div>
        <div className="arrows">
          <button aria-label="Previous" onClick={() => move(-1)}>
            <LuArrowLeft />
          </button>
          <button aria-label="Next" onClick={() => move(1)}>
            <LuArrowRight />
          </button>
        </div>
      </section>
      <section className="wrap">
        <Title>Shop by category</Title>
        <div className="tiles">
          {categories.map(([label, id]) => (
            <Link key={label} to={collection(label)}>
              <img src={small(photo(id))} alt={label} loading="lazy" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
        <Title>{preview ? "The lookbook" : "New arrivals"}</Title>
        {preview && (
          <p className="note">Sample styles and prices · Preview only</p>
        )}
        {productsLoading ? (
          <CommonLoader label="Loading pieces" />
        ) : (
          <Grid items={products.slice(0, 8)} />
        )}
        <Link className="cta center" to="/collections">
          View all pieces <LuArrowRight />
        </Link>
      </section>
      <section ref={loom} className="weave">
        {show && (
          <Suspense fallback={null}>
            <Silk />
          </Suspense>
        )}
        <div>
          <div className="kicker">The fabric studio</div>
          <h2>Silk in motion</h2>
          <p>
            {show
              ? "Move across the weave to shape the folds."
              : "A study in burgundy and gold."}
          </p>
          <Link className="cta pale" to={collection("Sarees")}>
            Explore sarees <LuArrowRight />
          </Link>
        </div>
      </section>
      <section className="wrap occasion">
        <Title>Shop by occasion</Title>
        <div className="scene">
          {[
            ["Wedding", 22],
            ["Festive", 11],
            ["Everyday", 27],
          ].map(([label, id]) => (
            <Link key={label} to={collection(label)}>
              <img loading="lazy" src={photo(id)} alt="" />
              <span>
                {label} <LuArrowRight />
              </span>
            </Link>
          ))}
        </div>
        <div className="artisan">
          <img loading="lazy" src={photo(3)} alt="A weaver at a loom" />
          <div>
            <div className="kicker">Behind the cloth</div>
            <h2>At the loom</h2>
            <p>
              Lengthwise threads form the warp. The weft crosses them, row by
              row, to build a fabric. Look closely at a saree border to see how
              a change in the weave can catch the light.
            </p>
            <Link className="cta" to="/about">
              Our story <LuArrowRight />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
