import { lazy, Suspense, useContext, useMemo, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import { Link } from "react-router-dom";
import {
  LuArrowUpRight,
  LuShieldCheck,
  LuSparkles,
  LuAward,
  LuHeart,
  LuCompass,
  LuGem,
} from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { photo, fullPhoto } from "../boutique/catalog";

const SilkCanvas = lazy(() => import("../components/SilkCanvas"));

const hdPhoto = (url) => {
  const src = fullPhoto(url);
  if (!src) return "";
  if (src.includes("/image/upload/") && !src.includes("/image/upload/f_")) {
    return src.replace("/image/upload/", "/image/upload/f_auto,q_auto:best,w_1920/");
  }
  return src;
};

const VALUE_ICONS = {
  shield: LuShieldCheck,
  sparkles: LuSparkles,
  award: LuAward,
  heart: LuHeart,
  compass: LuCompass,
  gem: LuGem,
};

const DEFAULT_MILESTONES = [
  {
    year: "Foundation",
    label: "A Vision in Cloth",
    description:
      "Vastra began with a simple intent: to bring together India's enduring textile traditions and contemporary tailoring for modern celebrations.",
    image: photo(3),
  },
  {
    year: "Craftsmanship",
    label: "Partnering with Artisans",
    description:
      "From handloom weaves to fine zari and resham embroidery, every silhouette is shaped around honest materials and careful finishing.",
    image: photo(11),
  },
  {
    year: "Curation",
    label: "Wardrobes for Him & Her",
    description:
      "Thoughtfully curated sherwanis, kurtas, sarees, and lehengas designed so families and couples can dress in harmony.",
    image: photo(19),
  },
];

const DEFAULT_CRAFTS = [
  {
    label: "Handloom Weaving",
    subtitle: "Loom & Texture",
    description:
      "Rich silk, chanderi, and cotton-silk weaves chosen for natural drape, breathability, and lasting lustre.",
    image: photo(3),
  },
  {
    label: "Zari & Embroidery",
    subtitle: "Fine Detailing",
    description:
      "Delicate zari borders, tonal threadwork, and balanced motifs crafted to catch light without overwhelming the silhouette.",
    image: photo(14),
  },
  {
    label: "Fabric Selection",
    subtitle: "Material Integrity",
    description:
      "Every textile is vetted for weave density, colour depth, and comfort across long wedding and festive celebrations.",
    image: photo(18),
  },
  {
    label: "Tailored Finishing",
    subtitle: "Structured Fit",
    description:
      "Clean seams, lined interiors, and balanced proportions ensure each kurta, sherwani, and lehenga moves effortlessly.",
    image: photo(22),
  },
];

const DEFAULT_VALUES = [
  {
    label: "Uncompromising Quality",
    icon: "shield",
    description:
      "Carefully inspected fabrics, linings, and closures built to be worn and cherished across occasions.",
  },
  {
    label: "Authentic Heritage",
    icon: "compass",
    description:
      "Designs rooted in Indian textile traditions while remaining effortless for contemporary wardrobes.",
  },
  {
    label: "Artisan Craft",
    icon: "gem",
    description:
      "Respect for handloom textures, nuanced embroidery, and thoughtful garment construction.",
  },
  {
    label: "Customer Trust",
    icon: "heart",
    description:
      "Transparent pricing, attentive sizing guidance, and dedicated support from selection to delivery.",
  },
];

export default function About() {
  const { content, products } = useContext(shopDataContext);
  const reduceMotion = useReducedMotion();
  const [activeCraft, setActiveCraft] = useState(0);

  const heroRef = useRef(null);
  const timelineRef = useRef(null);

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(
    heroProgress,
    [0, 1],
    reduceMotion ? ["0%", "0%"] : ["0%", "8%"],
  );

  const { scrollYProgress: lineProgress } = useScroll({
    target: timelineRef,
    offset: ["start 75%", "end 65%"],
  });
  const lineScale = useTransform(lineProgress, [0, 1], [0, 1]);

  const story = content?.aboutStory || {};
  const milestones = content?.milestones?.length
    ? content.milestones
    : DEFAULT_MILESTONES;
  const crafts = content?.craftsmanship?.length
    ? content.craftsmanship
    : DEFAULT_CRAFTS;
  const values = content?.storyValues?.length
    ? content.storyValues
    : DEFAULT_VALUES;

  const menCategory = useMemo(
    () =>
      content?.categories?.find((c) => /men/i.test(c.category) && !/women/i.test(c.category))
        ?.category || "Men",
    [content],
  );
  const womenCategory = useMemo(
    () =>
      content?.categories?.find((c) => /women/i.test(c.category))?.category ||
      "Women",
    [content],
  );

  const menImage = useMemo(() => {
    const prod =
      products.find(
        (p) =>
          !p.tags?.includes("sample") &&
          p.category === menCategory &&
          p.occasion === "Wedding" &&
          /sherwani/i.test(p.subCategory || p.name) &&
          p.image1,
      ) ||
      products.find(
        (p) =>
          !p.tags?.includes("sample") &&
          p.category === menCategory &&
          p.image1,
      );
    const menuImg = content?.menus?.find((m) => m.category === menCategory)?.image;
    return menuImg ? fullPhoto(menuImg) : prod?.image1 ? fullPhoto(prod.image1) : photo(61);
  }, [products, menCategory, content]);

  const womenImage = useMemo(() => {
    const prod =
      products.find(
        (p) =>
          !p.tags?.includes("sample") &&
          p.category === womenCategory &&
          p.occasion === "Wedding" &&
          /lehenga|saree/i.test(p.subCategory || p.name) &&
          p.image1,
      ) ||
      products.find(
        (p) =>
          !p.tags?.includes("sample") &&
          p.category === womenCategory &&
          p.image1,
      );
    const menuImg = content?.menus?.find((m) => m.category === womenCategory)?.image;
    return menuImg ? fullPhoto(menuImg) : prod?.image1 ? fullPhoto(prod.image1) : photo(101);
  }, [products, womenCategory, content]);

  const primaryBanner = content?.banners?.[0];
  const weddingHero =
    primaryBanner?.media ||
    content?.collections?.find((c) =>
      /wedding/i.test(c.occasion || c.label || ""),
    )?.image;
  const heroMedia = story.heroMedia
    ? hdPhoto(story.heroMedia)
    : weddingHero
      ? hdPhoto(weddingHero)
      : "";
  const isHeroVideo = heroMedia.includes("/video/");
  const heroFocus = `${primaryBanner?.position ?? 48}%`;

  const editorialPhoto =
    (story.storyMedia ? fullPhoto(story.storyMedia) : "") || photo(3);
  const ctaPhoto =
    (story.ctaMedia ? fullPhoto(story.ctaMedia) : "") || photo(27);

  const currentCraft = crafts[Math.min(activeCraft, crafts.length - 1)];
  const craftImage = currentCraft?.image
    ? fullPhoto(currentCraft.image)
    : photo(14);

  return (
    <main className="storyPage">
      {/* 1. Cinematic Hero */}
      <section ref={heroRef} className="storyHero">
        <motion.div
          className="storyHeroMedia"
          style={{
            y: heroY,
            "--focus": heroFocus,
            "--scene":
              heroMedia && !isHeroVideo ? `url(${heroMedia})` : "none",
          }}
        >
          {heroMedia ? (
            isHeroVideo ? (
              <video src={heroMedia} autoPlay muted loop playsInline />
            ) : (
              <img
                src={heroMedia}
                fetchPriority="high"
                loading="eager"
                decoding="async"
                alt="Vastra traditional Indian wedding fashion"
              />
            )
          ) : (
            <div className="storyHeroDuo">
              <img
                src={menImage}
                alt="Vastra men's traditional sherwani and kurta"
              />
              <img
                src={womenImage}
                alt="Vastra women's traditional saree and lehenga"
              />
            </div>
          )}
        </motion.div>
        <div className="storyHeroOverlay" aria-hidden="true" />
        <div className="storyHeroContent">
          <motion.span
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="storyEyeline"
          >
            {content?.brand || "Vastra"} Heritage
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            {story.heroTitle || "Our Story"}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="storyTagline"
          >
            {story.heroTagline || "Rooted in Tradition. Woven with Love."}
          </motion.p>
        </div>
      </section>

      {/* 2. The Vastra Story */}
      <section className="storySection wrap">
        <div className="storyEditorial">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
            className="storyPhotoFrame"
          >
            <img
              loading="lazy"
              src={editorialPhoto}
              alt="Artisan handloom weaving for Vastra"
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="storyCopyBlock"
          >
            <span className="storyEyeline">
              {story.storyEyebrow || "The Vastra Story"}
            </span>
            <h2>
              {story.storyTitle || (
                <>
                  Where Heritage Meets <em>Modern Grace</em>
                </>
              )}
            </h2>
            <p className="storyLead">
              {story.storyLead ||
                "Vastra means cloth—the quiet thread that binds every Indian celebration. From the drape of a handwoven saree to the tailored collar of a wedding sherwani, our garments are created to feel timeless."}
            </p>
            <p className="storyBody">
              {story.storyBody ||
                "We focus on honest textiles, balanced silhouettes, and refined detailing so traditional Indian wear feels effortless for today's weddings, festivals, and family gatherings."}
            </p>
            <Link className="cta" to="/collections">
              Explore the Archive <LuArrowUpRight />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* 3. Our Journey (Interactive Vertical Timeline) */}
      <section className="storySection journeyBand" ref={timelineRef}>
        <div className="wrap">
          <div className="storyHeadCenter">
            <span className="storyEyeline">Milestones</span>
            <h2>
              Our <em>Journey</em>
            </h2>
            <p>
              Each chapter of Vastra reflects a deliberate commitment to
              traditional Indian weaves and thoughtful modern tailoring.
            </p>
          </div>

          <div className="journeyTimeline">
            <div className="journeyLineTrack" aria-hidden="true">
              <motion.div
                className="journeyLineFill"
                style={{ scaleY: reduceMotion ? 1 : lineScale }}
              />
            </div>

            {milestones.map((item, idx) => {
              const imgSrc = item.image ? fullPhoto(item.image) : photo(3 + idx * 8);
              return (
                <motion.article
                  key={item.label + idx}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.55 }}
                  className={`journeyItem ${idx % 2 === 1 ? "flip" : ""}`}
                >
                  <div className="journeyDot" aria-hidden="true" />
                  <div className="journeyMedia">
                    <img loading="lazy" src={imgSrc} alt={item.label} />
                  </div>
                  <div className="journeyText">
                    {item.year && (
                      <span className="journeyYear">{item.year}</span>
                    )}
                    <h3>{item.label}</h3>
                    <p>{item.description}</p>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. The Art of Craftsmanship */}
      <section className="storySection wrap">
        <div className="storyHeadCenter">
          <span className="storyEyeline">Atelier &amp; Loom</span>
          <h2>
            The Art of <em>Craftsmanship</em>
          </h2>
          <p>
            Select a discipline below to explore the weaving, embroidery, and
            tailoring behind every Vastra piece.
          </p>
        </div>

        <div className="craftLayout">
          <div className="craftTabs" role="tablist" aria-label="Craftsmanship disciplines">
            {crafts.map((craft, idx) => (
              <button
                key={craft.label + idx}
                type="button"
                role="tab"
                aria-selected={activeCraft === idx}
                className={`craftTab ${activeCraft === idx ? "active" : ""}`}
                onClick={() => setActiveCraft(idx)}
              >
                <span>{craft.subtitle || `0${idx + 1}`}</span>
                <h3>{craft.label}</h3>
                <p>{craft.description}</p>
              </button>
            ))}
          </div>

          <div className="craftStage">
            <AnimatePresence mode="wait">
              <motion.img
                key={craftImage + activeCraft}
                src={craftImage}
                alt={currentCraft?.label || "Vastra craftsmanship"}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                loading="lazy"
              />
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 5. Heritage for Him & Her */}
      <section className="storySection wrap">
        <div className="storyHeadCenter">
          <span className="storyEyeline">Couples &amp; Celebrations</span>
          <h2>
            Heritage for <em>Him &amp; Her</em>
          </h2>
          <p>
            Balanced wardrobes uniting regal sherwanis and tailored kurtas with
            handwoven sarees and bridal lehengas.
          </p>
        </div>

        <div className="heritagePair">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55 }}
            className="heritageSide"
          >
            <img
              loading="lazy"
              src={menImage}
              alt="Men's sherwani and kurta collection"
            />
            <div className="heritageCaption">
              <span>For Him</span>
              <h3>Sherwanis &amp; Kurtas</h3>
              <p>
                Structured silhouettes, bandhgala collars, and subtle woven
                textures tailored for grooms and wedding guests.
              </p>
              <Link
                className="heritageLink"
                to={`/collections?category=${encodeURIComponent(menCategory)}`}
              >
                Explore Menswear <LuArrowUpRight />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="heritageSide"
          >
            <img
              loading="lazy"
              src={womenImage}
              alt="Women's saree and lehenga collection"
            />
            <div className="heritageCaption">
              <span>For Her</span>
              <h3>Sarees &amp; Lehengas</h3>
              <p>
                Luminous silks, zari borders, and fluid drapes crafted for
                festive evenings and bridal ceremonies.
              </p>
              <Link
                className="heritageLink"
                to={`/collections?category=${encodeURIComponent(womenCategory)}`}
              >
                Explore Womenswear <LuArrowUpRight />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 6. Our Values */}
      <section className="storySection wrap">
        <div className="storyHeadCenter">
          <span className="storyEyeline">What Guides Us</span>
          <h2>
            Our <em>Values</em>
          </h2>
        </div>

        <div className="valuesGrid">
          {values.map((val, idx) => {
            const Icon = VALUE_ICONS[val.icon] || LuSparkles;
            return (
              <motion.div
                key={val.label + idx}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className="valueItem"
              >
                <div className="valueIcon">
                  <Icon />
                </div>
                <h3>{val.label}</h3>
                <p>{val.description}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 7. Interactive Fabric Experience */}
      <section className="silkSection">
        <Suspense fallback={null}>
          <SilkCanvas />
        </Suspense>
        <div className="silkOverlayContent">
          <span className="storyEyeline">Interactive Silk &amp; Zari</span>
          <h2>Feel the Flow of Heritage</h2>
          <p>
            Move your cursor or finger across the weave to watch royal maroon
            silk folds and antique gold zari threads respond to your touch.
          </p>
        </div>
      </section>

      {/* 8. Final Call to Action */}
      <section className="storyCtaBand">
        <div className="wrap">
          <div className="storyFinalCard">
            <div className="storyFinalInner">
              <span className="storyEyeline">Begin Your Occasion</span>
              <h2>{story.ctaTitle || "Dressed in Tradition"}</h2>
              <p>
                {story.ctaSubtitle ||
                  "Explore handcrafted ensembles curated for weddings, festivals, and timeless celebrations."}
              </p>
              <div className="storyFinalBtns">
                <Link
                  className="cta"
                  to={story.ctaPrimaryHref || "/collections"}
                >
                  {story.ctaPrimaryLabel || "Discover Our Collection"}{" "}
                  <LuArrowUpRight />
                </Link>
                <Link className="cta pale" to={story.ctaSecondaryHref || "/"}>
                  {story.ctaSecondaryLabel || "Explore Vastra"}
                </Link>
              </div>
            </div>
            <div className="storyFinalMedia">
              <img loading="lazy" src={ctaPhoto} alt="Vastra festive collection" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
