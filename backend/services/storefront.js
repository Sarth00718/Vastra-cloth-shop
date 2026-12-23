import { Storefront, groups } from "../models/storefront.js";
import { Product } from "../models/productModel.js";
const fail = (message, statusCode = 400) => {
  throw Object.assign(new Error(message), { statusCode });
};
const live = { tags: { $ne: "sample" } };
let cached,
  expires = 0;
export async function readDraft() {
  return (await Storefront.findById("main")) || new Storefront();
}
export async function facets() {
  const rows = await Product.aggregate([
    { $match: live },
    {
      $group: {
        _id: {
          category: "$category",
          subCategory: "$subCategory",
          occasion: "$occasion",
        },
      },
    },
  ]);
  return rows.map((r) => r._id);
}
export async function publish(body) {
  const draft = await readDraft();
  if ((draft.__v ?? 0) !== body?.__v)
    fail("The storefront changed. Reload before saving.", 409);
  const requiredGroups = groups.filter(
    (k) => !["milestones", "craftsmanship", "storyValues"].includes(k),
  );
  if (
    !requiredGroups.every(
      (k) =>
        Array.isArray(body[k]) &&
        body[k].every((x) => x && typeof x === "object" && !Array.isArray(x)),
    )
  )
    fail("Incomplete storefront data");
  for (const k of ["milestones", "craftsmanship", "storyValues"]) {
    if (body[k] === undefined) body[k] = [];
  }
  const options = await facets();
  for (const row of [
    ...body.categories,
    ...body.subcategories,
    ...body.collections,
    ...body.sections,
    ...body.menus,
  ]) {
    if (
      row.enabled !== false && ["category","occasion","subCategory"].some(k=>row[k]) &&
      !options.some((o) =>
        ["category", "occasion", "subCategory"].every(
          (k) => !row[k] || row[k] === o[k],
        ),
      )
    )
      fail("No catalogue match for " + row.label);
  }

 const links=[...body.links,...body.banners,...body.sections,...body.menus]
 for(const row of links){
 for(const href of [row.href,row.target].filter(Boolean)){
 if(typeof href!=="string")fail("Invalid destination")
 if(href.startsWith("/collections?")){
 const values=[...new URLSearchParams(href.split("?")[1])]
 if(!values.length||!values.every(([k,v])=>v&&["category","subCategory","occasion","q","sort"].includes(k)))fail("Unsupported collection filter")
 if(!options.some(o=>values.every(([k,v])=>k==="q"||k==="sort"||o[k]===v)))fail("Unknown collection filter")
 }
 }
 }
 for (const k of [
    ...groups,
    "brand",
    "description",
    "support",
    "payments",
    "aboutStory",
  ])
    if (body[k] !== undefined || k !== "aboutStory")
      draft.set(k, body[k]);
  await draft.save();
  cached = null;
  return draft;
}
export function visible(doc) {
  const view = { ...doc };
  for (const k of groups) view[k] = (doc[k] || []).filter((i) => i.enabled);
  const destinations = new Set(view.sections.map((s) => "/#" + s.anchor));
  if (view.sections.some((s) => s.kind === "wedding"))
    destinations.add("/#couple");
  const available = (link) => !link?.startsWith("/#") || destinations.has(link);
  view.menus = view.menus.filter(
    (m) =>
      available(m.href) &&
      (!m.category || view.categories.some((c) => c.category === m.category)) &&
      (!m.occasion || view.collections.some((c) => c.occasion === m.occasion)),
  );
  view.links = view.links.filter(
    (l) =>
      available(l.href) &&
      view.menus.some((m) => m.label === l.menu && m.dropdown),
  );
  for (const item of [...view.banners, ...view.sections]) {
    if (!available(item.href)) item.cta = item.href = "";
    if (!available(item.target)) item.secondary = item.target = "";
  }
  return view;
}
async function load() {
  const raw = await Storefront.findById("main").lean();
  if (!raw) return { content: null, products: [] };
  const content = visible(raw);
  const available=await facets();
  content.catalogue=available;
  const queries = [
    ...content.categories.map((c) => ({ category: c.category })),
    { bestseller: true },
  ];
  for (const s of [...content.sections,...content.collections]) {
    const match = Object.fromEntries(
      ["category", "subCategory", "occasion"]
        .filter((k) => s[k])
        .map((k) => [k, s[k]]),
    );
    if (Object.keys(match).length) queries.push(match);
  }
  const unique = [
    ...new Map(queries.map((q) => [JSON.stringify(q), q])).values(),
  ];
  // One bounded query per distinct selection, deduplicated before sending.
  const records = new Map();
  for (let i = 0; i < unique.length; i += 4) {
    const sets = await Promise.all(
      unique.slice(i, i + 4).map((query) =>
        Product.find({ ...live, ...query })
          .sort({ date: -1, _id: 1 })
          .limit(16)
          .lean(),
      ),
    );
    for (const p of sets.flat()) records.set(String(p._id), p);
  }
  return { content, products: [...records.values()] };
}
export function storefront() {
  if (!cached || Date.now() > expires) {
    expires = Date.now() + 15000;
    cached = load().catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}
