import { useState, useEffect, useRef, useId } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useInView,
  useReducedMotion,
  MotionConfig,
} from "framer-motion";
import {
  LuArrowLeft,
  LuArrowRight,
  LuPlus,
  LuMaximize,
  LuPause,
  LuPlay,
} from "react-icons/lu";
import { Item } from "../pages/ProductDetails";
import { Archive, Media } from "./Campaign";
import { Panel, Save } from "./UI";
import { small, fullPhoto, money } from "./catalog";

const spring = { type: "spring", stiffness: 180, damping: 22 };
const wrap = (i, n) => ((i % n) + n) % n;
function Tabs({ groups, value, change, count }) {
  return (
    <div className="switches">
      {Object.entries(groups).map(
        ([label, list]) =>
          list.length > 0 && (
            <button
              key={label}
              aria-pressed={value === label}
              onClick={() => change(label)}
            >
              {label}
              {count && <small>{list.length}</small>}
            </button>
          ),
      )}
    </div>
  );
}
function Controls({ i, n, move, children }) {
  return (
    <div className="controls">
      <button disabled={n < 2} aria-label="Previous" onClick={() => move(-1)}>
        <LuArrowLeft />
      </button>
      {children || (
        <span>
          {i + 1} / {n}
        </span>
      )}
      <button disabled={n < 2} aria-label="Next" onClick={() => move(1)}>
        <LuArrowRight />
      </button>
    </div>
  );
}
function Hanger() {
  const grain = useId();
  return (
    <svg className="wood" viewBox="0 0 220 82" aria-hidden="true">
      <defs>
        <linearGradient id={grain} x2="0" y2="1">
          <stop stopColor="#633319" />
          <stop offset=".46" stopColor="#ce884d" />
          <stop offset=".8" stopColor="#864323" />
          <stop offset="1" stopColor="#46220f" />
        </linearGradient>
      </defs>
      <path
        d="M98 16a12 12 0 1 1 19 10q-7 4-7 14"
        fill="none"
        stroke="#796d60"
        strokeWidth="4"
      />
      <path
        fill={"url(#" + grain + ")"}
        d="M4 73Q6 64 25 61L99 34Q110 30 121 34L195 61Q214 64 216 73Q216 81 203 78L110 47L17 78Q4 81 4 73"
      />
      <path stroke="#734022" strokeWidth="5" d="M10 74H210" />
    </svg>
  );
}
function Poster({ p, index, open }) {
  function tilt(e) {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    el.style.setProperty("--x", (e.clientX - r.left) / r.width - 0.5);
    el.style.setProperty("--y", (e.clientY - r.top) / r.height - 0.5);
  }
  return (
    <article
      className="poster"
      style={{
        background: ["#9a243f", "#bf792e", "#58365c", "#176455", "#b94c32"][
          index % 5
        ],
      }}
      onPointerMove={tilt}
      onPointerLeave={(e) => {
        for (const k of ["--x", "--y"]) e.currentTarget.style.removeProperty(k);
      }}
    >
      <button onClick={open}>
        <strong>
          {p.color} {p.subCategory}
        </strong>
        <img src={small(p.image1)} alt={p.name} loading="lazy" />
        <b>
          {money(p.price)}
          <LuPlus />
        </b>
      </button>
      <Save p={p} />
    </article>
  );
}
function Gallery({ kind, items }) {
  const [index, set] = useState(
    items.length > 5 ? { posters: 5, rail: 4, reels: 3 }[kind] || 0 : 0,
  ),
    [active, focus] = useState(null),
    [modal, open] = useState(false);
  const n = items.length,
    i = wrap(index, n),
    current = items[i],
    rack = kind === "rail",
    post = kind === "posters",
    look = kind === "models",
    reel = kind === "reels";
  const move = (d) => {
    set((x) => wrap(x + d, n));
    focus(null);
  };
  const radius = rack ? 4 : 3;
  const drag = useRef(false);
  const count = Math.min(n, 2 * radius + 1);
  const selected = active ?? i;
  return (
    <div className={"gallery " + kind}>
      <motion.div
        className="orbit"
        drag={n > 1 ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onPointerDownCapture={() => (drag.current = false)}
        onDragStart={() => (drag.current = true)}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 35) move(info.offset.x < 0 ? 1 : -1);
        }}
        onMouseLeave={() => focus(null)}
      >
        {Array.from({ length: count }, (_, k) => {
          const d = k - Math.floor(count / 2),
            j = wrap(i + d, n),
            p = items[j],
            a = Math.abs(d),
            hot = selected === j;
          const shift =
            wrap(selected - i + Math.floor(count / 2), n) -
            Math.floor(count / 2);
          const show = () => {
            if (drag.current) {
              drag.current = false;
              return;
            }
            set(j);
            if (rack || post || !d) {
              focus(null);
              open(true);
            }
          };
          const x = rack
            ? d * 58 + Math.sign(d - shift) * (modal ? 95 : 34)
            : d * (post ? 104 : look ? 90 : reel ? 91 : 79);
          return (
            <motion.div
              className="slot"
              key={p._id}
              style={{ zIndex: rack && hot ? 15 : 10 - a }}
              initial={{ opacity: 0, y: 45 }}
              animate={{
                x: x + "%",
                y: rack
                  ? hot
                    ? modal
                      ? -55
                      : -7
                    : 0
                  : a * a * (post ? 10 : look ? 1 : 8),
                rotate: rack
                  ? hot
                    ? 0
                    : d * 1.6
                  : look || reel
                    ? 0
                    : d * (post ? 4 : 7),
                rotateY: rack || look ? 0 : -d * (reel ? 15 : 5),
                scale: rack ? (hot ? 1.1 : 0.93) : post ? 1 : 1 - a * 0.105,
                opacity: look ? 1 - a * 0.28 : rack || post ? 1 : 1 - a * 0.17,
              }}
              transition={spring}
              onMouseEnter={() => rack && !modal && focus(j)}
            >
              {post ? (
                <Poster p={p} index={j} open={show} />
              ) : (
                <motion.button
                  className={"photocard " + (hot ? "chosen" : "")}
                  aria-label={p.name}
                  onClick={show}
                  layoutId={rack ? "rack-" + p._id : undefined}
                  transition={spring}
                  style={{ filter: look && a ? "blur(" + a + "px)" : "none" }}
                >
                  {rack && <Hanger />}
                  <img
                    draggable="false"
                    loading="lazy"
                    src={small(p.image1)}
                    alt=""
                  />
                  {reel && !d && <LuMaximize />}
                </motion.button>
              )}
            </motion.div>
          );
        })}
      </motion.div>
      <div className="caption">
        {look ? (
          <>
            <div className="eyeline">In this look</div>
            <img
              className="lookThumb"
              loading="lazy"
              alt={current.name}
              src={small(current.image1)}
            />
            <Item compact key={current._id} p={current} />
          </>
        ) : (
          !post && (
            <>
              <h3>{items[selected].name}</h3>
              <p>
                {[
                  items[selected].fabric,
                  items[selected].color,
                  money(items[selected].price),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          )
        )}
        <Controls n={n} i={i} move={move}>
          {!look && !rack && !post && (
            <>
              <button className="cta" onClick={() => open(true)}>
                {reel ? "Shop this look" : "Choose size & add"}
              </button>
              <Save p={current} />
            </>
          )}
        </Controls>
        {reel && <progress value={i + 1} max={n} />}
      </div>
      <AnimatePresence>
        {modal && (
          <Panel key="details" label={current.name} close={() => open(false)}>
            <motion.div
              className={"inspect " + (rack ? "lifted" : "")}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              layoutId={rack ? "rack-" + current._id : undefined}
              transition={spring}
              exit={{ opacity: 0 }}
            >
              <Item
                key={current._id}
                p={current}
                compact
                hanger={rack && <Hanger />}
              />
            </motion.div>
            <Controls n={n} i={i} move={move} />
            <Link className="quick" to={"/productdetails/" + current._id}>
              Full product details
            </Link>
          </Panel>
        )}
      </AnimatePresence>
    </div>
  );
}
function Pair({ men, women, image }) {
  const [a, setA] = useState(0),
    [b, setB] = useState(0);
  return (
    <>
      {image && (
        <img
          className="pairCampaign"
          loading="lazy"
          src={fullPhoto(image)}
          alt=""
        />
      )}
      <div className="pair">
        {[men, women].map((list, k) => {
          const i = k ? b : a,
            p = list[i];
          return (
            <div key={k}>
              <Controls
                i={i}
                n={list.length}
                move={(d) => (k ? setB : setA)(wrap(i + d, list.length))}
              >
                <select
                  aria-label={k ? "Her colour" : "His colour"}
                  value={i}
                  onChange={(e) => (k ? setB : setA)(Number(e.target.value))}
                >
                  {list.map((x, j) => (
                    <option value={j} key={x._id}>
                      {x.color || x.name}
                    </option>
                  ))}
                </select>
              </Controls>
              <Item compact p={p} key={p._id} />
            </div>
          );
        })}
      </div>
      <p>Combined price · {money(men[a].price + women[b].price)}</p>
    </>
  );
}
function Section({ id, kind, first, last, copy, groups, image }) {
  const { hash, key: routeKey } = useLocation();
  const [tab, select] = useState(Object.keys(groups)[0]);
  useEffect(() => {
    if (kind === "wedding" && hash === "#couple") select("Couple");
  }, [hash, kind, routeKey]);
  const key = groups[tab]?.length
    ? tab
    : Object.keys(groups).find((k) => groups[k].length);
  if (!key) return null;
  const list = groups[key];
  return (
    <section id={id} className={"salon " + kind + "Section"}>
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        whileInView={{ y: 0, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.55 }}
      >
        <div className="eyeline">{copy}</div>
        <h2>
          {first} <em>{last}</em>
        </h2>
      </motion.div>
      {Object.keys(groups).length > 1 && (
        <Tabs
          groups={groups}
          value={key}
          change={select}
          count={kind === "rail"}
        />
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          initial={{ opacity: 0, x: 35 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -35 }}
          transition={{ duration: 0.25 }}
        >
          {key === "Couple" ? (
            <Pair men={list[0]} women={list[1]} image={image} />
          ) : (
            <Gallery kind={kind} items={list} />
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
function Film({ section, photos, columns }) {
  const ref = useRef(),
    seen = useInView(ref),
    reduce = useReducedMotion();
  const [i, set] = useState(0),
    [stop, pause] = useState(false);

  useEffect(() => {
    if (!seen || stop || reduce) return;
    const t = setInterval(() => set((v) => (v + 1) % photos.length), 4500);
    return () => clearInterval(t);
  }, [seen, stop, reduce, photos.length]);
  return (
    <section
      className={"salon film " + (!seen || stop ? "still" : "")}
      id={section.anchor}
      ref={ref}
    >
      <div className="eyeline">{section.caption}</div>
      <h2>
        {section.label} <em>{section.accent}</em>
      </h2>
      <div className="filmstrip">
        {[columns[0], null, columns[1]].map((ids, j) =>
          ids ? (
            <div key={j}>
              <div>
                {[...ids, ...ids].map((id, k) => (
                  <img key={k} loading="lazy" src={small(id.image1)} alt="" />
                ))}
              </div>
            </div>
          ) : (
            <figure key={j}>
              <Media
                key={i}
                src={photos[i].media}
                alt={photos[i].label}
                play={seen && !stop && !reduce}
              />
            </figure>
          ),
        )}
      </div>
      <Controls
        n={photos.length}
        i={i}
        move={(d) => set(wrap(i + d, photos.length))}
      >
        {!reduce && (
          <button
            aria-label={stop ? "Resume gallery" : "Pause gallery"}
            onClick={() => pause(!stop)}
          >
            {stop ? <LuPlay /> : <LuPause />}
          </button>
        )}
        {section.cta && (
          <Link className="cta" to={section.href}>
            {section.cta}
          </Link>
        )}
      </Controls>
    </section>
  );
}
export default function Showroom({ items, content }) {
  const { hash, key } = useLocation();
  const wedding = content.sections.find((s) => s.kind === "wedding");
  useEffect(() => {
    if (hash)
      document
        .getElementById(hash === "#couple" ? wedding?.anchor : hash.slice(1))
        ?.scrollIntoView();
  }, [hash, key, wedding]);
  const byDepartment = (list) =>
    content.categories.map((c) =>
      list.filter((p) => p.category === c.category),
    );
  const weave = (lists) =>
    Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) =>
      lists.map((l) => l[i]),
    )
      .flat()
      .filter(Boolean);
  const latest = [...items].sort((a, b) => b.date - a.date);
  const arrivals = weave(byDepartment(latest).reverse()).slice(0, 12);
  const featured = new Set(arrivals.slice(0, 4).map((p) => p._id));
  return (
    <MotionConfig reducedMotion="user">
      {content.sections.map((section) => {
        const {
          anchor: id,
          kind,
          caption: copy,
          label: first,
          accent: last,
        } = section;
        const selected = items.filter((p) =>
          ["category", "subCategory", "occasion"].every(
            (k) => !section[k] || section[k] === p[k],
          ),
        );
        const columns = byDepartment(selected);
        const all = weave(columns);
        const props = { id, kind, copy, first, last };
        if (kind === "film")
          return content.stories.length ? (
            <Film
              key={id}
              section={section}
              photos={content.stories}
              columns={columns.map((list) => list.slice(0, 5))}
            />
          ) : null;
        if (!all.length) return null;
        if (kind === "archive")
          return (
            <Archive
              key={id}
              section={section}
              styles={content.subcategories}
              items={all}
            />
          );
        if (["arrivals", "best", "featured"].includes(kind)) {
          let list = weave(
            byDepartment(
              [...selected].sort((a, b) => b.date - a.date),
            ).reverse(),
          );
          if (kind === "best")
            list = weave(
              byDepartment(
                selected
                  .filter((p) => p.bestseller)
                  .sort(
                    (a, b) =>
                      Number(featured.has(a._id)) - Number(featured.has(b._id)),
                  ),
              ),
            );
          return list.length ? (
            <Shelf
              key={id}
              items={list}
              section={section}
              collections={content.collections}
            />
          ) : null;
        }
        if (kind === "occasions")
          return (
            <section key={id} id={id} className="salon occasionEdit wrap">
              <div className="eyeline">{copy}</div>
              <h2>
                {first} <em>{last}</em>
              </h2>
              <div className="occasions">
                {content.collections.map((c) => {
                  const p = selected.find((p) => p.occasion === c.occasion);
                  return (
                    p && (
                      <Link
                        key={c.occasion}
                        to={
                          "/collections?occasion=" +
                          encodeURIComponent(c.occasion)
                        }
                      >
                        <img
                          loading="lazy"
                          alt=""
                          src={fullPhoto(c.image || p.image1)}
                        />
                        <span>
                          {c.label}
                          <LuArrowRight />
                        </span>
                      </Link>
                    )
                  );
                })}
              </div>
            </section>
          );
        if (kind === "reels")
          return (
            <div
              key={id}
              id={id}
              className="salon portraitGallery"
              aria-label={first}
            >
              <Gallery kind="reels" items={[...all].reverse()} />
            </div>
          );
        let groups = { All: all };
        if (kind === "rail")
          groups = {
            "All Pieces": all,
            ...Object.fromEntries(
              content.subcategories.map((c) => [
                c.label,
                all.filter((p) => p.subCategory === c.subCategory),
              ]),
            ),
          };
        if (kind === "wedding") {
          const roleItems = role => columns[content.categories.findIndex(c => c.weddingRole === role)] || []
          const groom = roleItems("Groom"), bride = roleItems("Bride")
          const ceremony = weave([...columns].reverse());
          if (groom.length > 1)
            ceremony.push(...ceremony.splice(ceremony.indexOf(groom[1]), 1));
          groups = {
            All: ceremony,
            Bride: bride,
            Groom: groom,
            Couple: bride.length && groom.length ? [groom, bride] : [],
          };
        }
        return (
          <Section
            key={id}
            {...props}
            groups={groups}
            image={
              content.collections.find((c) => c.occasion === section.occasion)
                ?.image
            }
          />
        );
      })}
    </MotionConfig>
  );
}
function Shelf({ items, section, collections }) {
  const [tab, select] = useState("All"),
    [piece, open] = useState(null);
  const groups = { All: items };
  for (const c of collections)
    groups[c.label] = items.filter((p) => p.occasion === c.occasion);
  const list = groups[tab]?.length ? groups[tab] : items;
  return (
    <section className="salon shelf wrap" id={section.anchor}>
      <div className="eyeline">{section.caption}</div>
      <h2>
        {section.label} <em>{section.accent}</em>
      </h2>
      {section.kind !== "best" && (
        <Tabs groups={groups} value={tab} change={select} />
      )}
      <div className="stockGrid">
        {list.slice(0, 4).map((p, i) => (
          <motion.article
            key={p._id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06 }}
          >
            <Link to={"/productdetails/" + p._id}>
              <div className="frame">
                <img loading="lazy" src={small(p.image1)} alt={p.name} />
                {p.image2 && p.image2 !== p.image1 && (
                  <img
                    loading="lazy"
                    src={small(p.image2)}
                    alt=""
                    className="alt"
                  />
                )}
              </div>
              <small>
                {p.subCategory}{" "}
                {p.color && (
                  <>
                    {" "}
                    &middot; <i style={{ backgroundColor: p.color }} />
                    {p.color}
                  </>
                )}
              </small>
              <h3>{p.name}</h3>
              <b>{money(p.price)}</b>
              {p.originalPrice > p.price && <del>{money(p.originalPrice)}</del>}
            </Link>
            <Save p={p} />
            <button className="shelfAdd" onClick={() => open(p)}>
              {p.stock === 0 ? "Sold out" : "Quick view"}
              <LuPlus />
            </button>
          </motion.article>
        ))}
      </div>
      {section.cta && (
        <Link className="cta center" to={section.href}>
          {section.cta} <LuArrowRight />
        </Link>
      )}
      {piece && (
        <Panel label={piece.name} close={() => open(null)}>
          <Item compact p={piece} key={piece._id} />
        </Panel>
      )}
    </section>
  );
}
