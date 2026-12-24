import mongoose from "mongoose";
const { Schema } = mongoose;
const text = (maxlength = 80, required = false) => ({
  type: String,
  trim: true,
  maxlength,
  required,
});
const name = text(64, true);
const common = { label: name, enabled: { type: Boolean, default: true } };
const path = {
  ...text(400),
  validate: {
    validator: (v) =>
      !v ||
      /^\/(?:#[-\w]+|collections(?:\?[\w%+&=.-]+)?|productdetails\/[a-f\d]{24}|about|contact|privacy-policy|order|wishlist|cart|login)?$/.test(
        v,
      ),
    message: "Choose a valid storefront destination",
  },
};
export function validMedia(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return (
      url.origin === "https://res.cloudinary.com" &&
      url.pathname.startsWith("/" + process.env.CLOUDINARY_NAME + "/") &&
      /^\/[^/]+\/(image|video)\/upload\/[\w./-]+\.(jpg|jpeg|png|webp|avif|mp4|webm)$/i.test(
        url.pathname,
      ) &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
const image = {
  ...text(700),
  validate: {
    validator: (v) => validMedia(v) && !v?.includes("/video/"),
    message: "Upload an image to the configured Cloudinary account",
  },
};
const media = {
  ...text(700),
  validate: { validator: validMedia, message: "Invalid Cloudinary media" },
};
const action = { cta: text(48), href: path };
const fields = {
  banners: {
    ...common,
    heading: name,
    accent: text(),
    description: text(240),
    media: { ...media, required: true },
    layout: {
      type: String,
      enum: ["portrait", "landscape"],
      default: "portrait",
    },
    position: { type: Number, min: 0, max: 100, default: 50 },
    ...action,
    secondary: text(48),
    target: path,
  },
  menus: {
    ...common,
    href: { ...path, required: true },
    image,
    category: text(),
    occasion: text(),
    dropdown: Boolean,
  },
  links: {
    ...common,
    menu: name,
    group: name,
    href: { ...path, required: true },
  },
  categories: { ...common, category: name, group: name,weddingRole:{type:String,enum:["","Bride","Groom"]} },
  subcategories: { ...common, subCategory: name, group: name, image },
  tickers: common,
  collections: { ...common, occasion: name, image },
  stories: { ...common, media: { ...media, required: true } },
  sections: {
    ...common,
    kind: {
      type: String,
      required: true,
      enum: [
        "archive",
        "arrivals",
        "models",
        "posters",
        "rail",
        "wedding",
        "occasions",
        "film",
        "reels",
        "best",
        "featured",
      ],
    },
    anchor: { ...name, match: /^[a-z][a-z0-9-]{0,39}$/ },
    caption: text(),
    accent: text(),
    occasion: text(),
    category: text(),
    subCategory: text(),
    ...action,
  },
  milestones: {
    ...common,
    year: text(24),
    description: text(280),
    image,
  },
  craftsmanship: {
    ...common,
    subtitle: text(80),
    description: text(280),
    image,
  },
  storyValues: {
    ...common,
    description: text(240),
    icon: {
      type: String,
      enum: ["shield", "sparkles", "award", "heart", "compass", "gem"],
      default: "sparkles",
    },
  },
};
export const groups = Object.keys(fields);
const schema = new Schema(
  {
    _id: { type: String, default: "main" },
    brand: name,
    description: text(240),
    support: { ...text(140), match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    payments: text(120),
    returnWindowDays: { type: Number, min: 0, max: 90, default: 7 },
    exchangeWindowDays: { type: Number, min: 0, max: 90, default: 14 },
    aboutStory: new Schema(
      {
        heroTitle: text(80),
        heroTagline: text(160),
        heroMedia: media,
        storyEyebrow: text(80),
        storyTitle: text(120),
        storyLead: text(500),
        storyBody: text(600),
        storyMedia: image,
        ctaTitle: text(120),
        ctaSubtitle: text(240),
        ctaPrimaryLabel: text(48),
        ctaPrimaryHref: path,
        ctaSecondaryLabel: text(48),
        ctaSecondaryHref: path,
        ctaMedia: image,
      },
      { strict: "throw", _id: false },
    ),
    ...Object.fromEntries(
      groups.map((key) => [
        key,
        {
          type: [new Schema(fields[key], { strict: "throw", _id: false })],
          validate: (v) => v.length <= 100,
        },
      ]),
    ),
  },
  { strict: "throw", optimisticConcurrency: true, timestamps: true },
);
schema.pre("validate", function () {
  for (const [key, attr] of Object.entries({
    menus: "label",
    categories: "category",
    subcategories: "subCategory",
    collections: "occasion",
    sections: "anchor",
  })) {
    const values = this[key].map((item) => item[attr]?.toLowerCase());
    if (new Set(values).size !== values.length)
      this.invalidate(key, "Duplicate " + attr + " in " + key);
  }
 const roles=this.categories.filter(c=>c.enabled&&c.weddingRole).map(c=>c.weddingRole)
 if(new Set(roles).size!==roles.length)this.invalidate("categories","Each wedding role must be unique")
 if(this.sections.some(s=>s.anchor==="couple"))this.invalidate("sections","The couple anchor is reserved")
 if (this.menus.filter((m) => m.enabled).length > 8)
    this.invalidate("menus", "Enable at most eight top-level links");
  for (const item of [...this.banners, ...this.sections]) {
    if (!!item.cta !== !!item.href || !!item.secondary !== !!item.target)
      this.invalidate(
        "sections",
        "Each button needs both text and destination",
      );
  }
});
export const Storefront = mongoose.model("Storefront", schema);
