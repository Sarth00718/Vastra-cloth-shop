import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  LuArrowUpRight,
  LuArrowLeft,
  LuArrowRight,
  LuPause,
  LuPlay,
} from "react-icons/lu";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useInView,
} from "framer-motion";
import { small, fullPhoto } from "./catalog";

export function Media({ src, alt, play, priority = false }) {
  const video = useRef();
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (play) el.play().catch(() => {});
    else el.pause();
  }, [play, src]);
  if (src.includes("/video/"))
    return (
      <video
        ref={video}
        aria-label={alt}
        muted
        loop
        playsInline
        src={src}
        preload="metadata"
      />
    );
  return (
    <img
      src={fullPhoto(src)}
      fetchPriority={priority ? "high" : "auto"}
      loading={priority ? "eager" : "lazy"}
      alt={alt}
    />
  );
}
function Hero({ stories }) {
  const [i, set] = useState(0),
    [paused, pause] = useState(false),
    ref = useRef(),
    start = useRef();
  const visible = useInView(ref),
    reduce = useReducedMotion();
  const {
    label,
    heading,
    accent,
    media,
    description,
    layout,
    position,
    cta,
    href,
    secondary,
    target,
  } = stories[i];
  const links = [
    [cta, href],
    [secondary, target],
  ].filter(([title, to]) => title && to);
  const n = stories.length;
  useEffect(() => {
    if (n < 2 || paused || reduce || !visible) return;
    const timer = setTimeout(() => set((i + 1) % n), 8000);
    return () => clearTimeout(timer);
  }, [paused, i, visible, reduce, n]);
  function parallax(e) {
    if (reduce || e.pointerType !== "mouse") return;
    const hero = e.currentTarget;
    hero.style.setProperty(
      "--offset",
      (e.clientX / hero.clientWidth - 0.5) * 12 + "px",
    );
  }
  return (
    <section
      onPointerMove={parallax}
      ref={ref}
      className={"cinema " + layout + (paused || !visible ? " stopped" : "")}
      aria-label="Campaigns"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current;
        if (Math.abs(dx) > 60) set((i + (dx < 0 ? 1 : n - 1)) % n);
      }}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={i}
          className={"backdropPhoto " + layout}
          style={{
            "--focus": position + "%",
            "--scene": media.includes("/video/")
              ? "none"
              : "url(" + fullPhoto(media) + ")",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 1 }}
        >
          <Media
            src={media}
            alt={label}
            play={!paused && visible && !reduce}
            priority
          />
        </motion.div>
      </AnimatePresence>
      <div className="headline" key={i}>
        <div className="eyeline">{label}</div>
        <h1>
          {heading}
          <br />
          {accent}
        </h1>
        {description && <p>{description}</p>}
        <div className="actions">
          {links.map(([title, q], j) => (
            <Link
              onPointerMove={(e) => {
                if (reduce || e.pointerType !== "mouse") return;
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.translate =
                  (e.clientX - r.x - r.width / 2) * 0.08 +
                  "px " +
                  (e.clientY - r.y - r.height / 2) * 0.12 +
                  "px";
              }}
              onPointerLeave={(e) =>
                e.currentTarget.style.removeProperty("translate")
              }
              className={"cta " + (j ? "pale" : "")}
              key={title}
              to={q}
            >
              {title}
              <LuArrowUpRight />
            </Link>
          ))}
        </div>
      </div>
      {n > 1 && (
        <>
          <div className="steps">
            {stories.map((s, j) => (
              <button
                key={j}
                aria-label={s.label}
                aria-pressed={j === i}
                onClick={() => set(j)}
              />
            ))}
          </div>
          <div className="arrows">
            <button
              aria-label="Previous campaign"
              onClick={() => set((i + n - 1) % n)}
            >
              <LuArrowLeft />
            </button>
            {!reduce && (
              <button
                aria-label={paused ? "Resume" : "Pause"}
                onClick={() => pause(!paused)}
              >
                {paused ? <LuPlay /> : <LuPause />}
              </button>
            )}
            <button aria-label="Next campaign" onClick={() => set((i + 1) % n)}>
              <LuArrowRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export default function Campaign({ content }) {
  const ribbon = useRef(null);
  const moving = useInView(ribbon);
  return (
    <>
      {content.banners.length > 0 && (
        <Hero key={content.updatedAt} stories={content.banners} />
      )}{" "}
      {content.tickers.length > 0 && (
        <div
          ref={ribbon}
          className={moving ? "ticker" : "ticker stopped"}
          aria-hidden="true"
        >
          <div>
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i}>
                {content.tickers.map((entry, k) => (
                  <b key={k}>{entry.label}</b>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
export function Archive({ section, items, styles }) {
  const arches = styles.filter((t) =>
    items.some((p) => p.subCategory === t.subCategory),
  );
  return (
    <>
      {arches.length > 0 && (
        <section id={section.anchor} className="archive wrap">
          <div className="eyeline">{section.caption}</div>
          <h2>
            {section.label} <em>{section.accent}</em>
          </h2>
          <svg width="0" height="0" aria-hidden="true">
            <defs>
              <clipPath
                id={"temple-" + section.anchor}
                clipPathUnits="objectBoundingBox"
              >
                <path d="M0 1V.36H.047V.31H.09C.09 .125 .42 .135 .5 0C.58 .135 .91 .125 .91 .31H.953V.36H1V1Z" />
              </clipPath>
            </defs>
          </svg>
          <div className="arches">
            {arches.map((t, i) => {
              const p = items.find((x) => x.subCategory === t.subCategory);
              return (
                p && (
                  <motion.div
                    key={t.subCategory}
                    initial={{ opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.55, delay: 0.07 * i }}
                  >
                    <Link
                      to={
                        "/collections?subCategory=" +
                        encodeURIComponent(t.subCategory)
                      }
                    >
                      <svg
                        className="spire"
                        viewBox="0 0 20 38"
                        aria-hidden="true"
                      >
                        <path
                          fill="currentColor"
                          d="M10 0C9 10 2 12 10 18C18 12 11 10 10 0M10 16Q-1 24 10 30Q21 24 10 16M3 31H17L20 35H0Z"
                        />
                      </svg>
                      <span
                        style={{
                          "--mask": "url(#temple-" + section.anchor + ")",
                        }}
                      >
                        <i>
                          <img
                            loading="lazy"
                            src={small(t.image || p.image1)}
                            alt=""
                          />
                        </i>
                      </span>
                      {t.label}
                    </Link>
                  </motion.div>
                )
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
