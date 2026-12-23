// One-time migration of the existing editorial campaign. Never replace a published page.
import "dotenv/config";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import connect from "../config/db.js";
import { Product } from "../models/productModel.js";
import { Storefront } from "../models/storefront.js";
import { facets } from "../services/storefront.js";
import { fileURLToPath } from "node:url";
async function migrate() {
  await connect();
  if (await Storefront.exists({ _id: "main" }))
    return console.log("Existing page preserved");
  const rows = await facets();
  const products = await Product.find({ tags: { $ne: "sample" } })
    .sort({ date: -1 })
    .limit(80)
    .lean();
  if (!products.length) throw Error("No catalogue to import");
  const look = (id) =>
    products.find((p) => p.image1.endsWith("look_" + id + ".webp"))?.image1;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  async function photo(id) {
    const file = fileURLToPath(
      new URL("../../frontend/public/looks/" + id + ".webp", import.meta.url),
    );
    return (
      await cloudinary.uploader.upload(file, {
        public_id: "vastra/storefront/heritage_" + id,
        overwrite: false,
      })
    ).secure_url;
  }
  const palace = await photo(46),
    loom = await photo(3);
  const shop = "/collections";
  const occasion = (t) => shop + "?occasion=" + encodeURIComponent(t);
  const categories = [...new Set(rows.map((r) => r.category))]
    .sort()
    .map((category) => ({
      category,
      label: category,
      group: category + " collections",weddingRole:({Men:"Groom",Women:"Bride"})[category],
    }));
  const order = [
    "Sarees",
    "Sherwanis",
    "Lehengas",
    "Kurtas",
    "Kurta sets",
    "Jackets",
  ];
  const subcategories = [...new Set(rows.map((r) => r.subCategory))]
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((subCategory) => ({
      label: subCategory,
      subCategory,
      group: /Sherwani|Lehenga|Jacket/.test(subCategory)
        ? "Ceremony & layers"
        : "Traditional wear",
      image: subCategory === "Kurta sets" ? look(49) : undefined,
    }));
  const collections = [...new Set(rows.map((r) => r.occasion).filter(Boolean))]
    .sort()
    .reverse()
    .map((t) => ({
      label: t,
      occasion: t,
      image: t === "Wedding" ? palace : t === "Festive" ? look(74) : look(35),
    }));
  const menus = [
    { label: "Home", href: "/" },
    { label: "New Arrivals", href: "/#arrivals" },
    ...categories.map(({ category }) => ({
      label: category,
      category,
      href: shop + "?category=" + encodeURIComponent(category),
      dropdown: true,
      image: category === "Men" ? look(61) : look(101),
    })),
    ...collections
      .filter((c) => c.occasion !== "Everyday")
      .map((c) => ({ ...c, dropdown: true, href: occasion(c.occasion) })),
    { label: "Collections", href: shop, image: palace, dropdown: true },
  ];
  const links = [
    ["Wedding", "Couple styling", "/#couple"],
    ["Wedding", "The wedding edit", "/#wedding"],
    ["Collections", "Best sellers", "/#best"],
    ["Collections", "Try the look", "/#looks"],
    ["Collections", "Shop the rack", "/#rack"],
  ].map(([menu, label, href]) => ({ menu, label, href, group: "Featured" }));
  const banners = [
    [
      "The Vastra Collection",
      "Timeless Traditions.",
      "Modern Celebrations.",
      palace,
      "Explore Collection",
      occasion("Wedding"),
      "Shop the Rack",
      "/#rack",
    ],
    [
      "Royal Heritage",
      "Royal by",
      "Tradition.",
      look(61),
      "Shop Sherwanis",
      shop + "?subCategory=Sherwanis",
      "Wedding Edit",
      "/#wedding",
    ],
    [
      "Festive Elegance",
      "Celebrate",
      "in Colour.",
      look(101),
      "Shop Lehengas",
      shop + "?subCategory=Lehengas",
      "Try the Look",
      "/#looks",
    ],
    [
      "The Festive Edit",
      "Every Celebration",
      "Has a Style.",
      look(74),
      "Shop Festive",
      occasion("Festive"),
      "New Arrivals",
      "/#arrivals",
    ],
  ]
    .filter((r) => r[3])
    .map(
      ([label, heading, accent, media, cta, href, secondary, target], i) => ({
        label,
        heading,
        accent,
        media,
        cta,
        href,
        secondary,
        target,
        position: i ? 50 : 62,
        layout: i ? "portrait" : "landscape",
        description: i
          ? "Tradition for Every Celebration."
          : "Discover Indian craftsmanship, luxurious fabrics and traditional silhouettes for every special occasion.",
      }),
    );
  const sections = [
    ["archive", "archive", "Discover Your", "Style.", "The Vastra Archive"],
    ["arrivals", "arrivals", "Just", "Arrived.", "New arrivals"],
    ["models", "looks", "Try the", "Look.", "Styled head to toe"],
    ["posters", "style", "Pick Your", "Style.", "The colour story"],
    ["rail", "rack", "Every Style.", "On the Rail.", "The rack"],
    ["wedding", "wedding", "The Wedding", "Edit.", "For every vow", "Wedding"],
    ["occasions", "occasions", "Shop by", "Occasion.", "The occasion guide"],
    ["film", "stories", "Stories in Every", "Thread.", "Craft & culture"],
    ["reels", "portraits", "Portraits"],
    ["best", "best", "Best", "Sellers.", "Customer favourites"],
  ].map(([kind, anchor, label, accent, caption, occasion]) => ({
    kind,
    anchor,
    label,
    accent,
    caption,
    occasion,
    ...(["film", "arrivals", "best"].includes(kind)
      ? { cta: "Explore collections", href: shop }
      : {}),
  }));
  const stories = [loom, look(61), look(101), palace, look(74), look(35)]
    .filter(Boolean)
    .map((media, i) => ({
      media,
      label: [
        "At the loom",
        "Wedding sherwani",
        "Bridal embroidery",
        "The wedding edit",
        "Festive style",
        "Everyday drapes",
      ][i],
    }));
  const tickers = [
    "Vastra Collection",
    "Royal Sherwanis",
    "Sarees",
    "Bridal Lehengas",
    "Festive Kurtas",
    "Wedding Collection",
    "Traditional Elegance",
  ].map((label) => ({ label }));
  await Storefront.create({
    brand: "VASTRA",
    description:
      "Indian heritage. Modern elegance. Traditional clothing for every celebration.",
    support: "support@vastra.com",
    payments: "Razorpay / Cash on delivery",
    categories,
    subcategories,
    menus,
    links,
    banners,
    collections,
    sections,
    stories,
    tickers,
  });
  console.log("Created one storefront document");
}
migrate()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
