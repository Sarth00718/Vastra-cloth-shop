import { useContext, useState, useEffect } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  readEditor,
  publishStore,
  uploadMedia,
} from "../../services/storefront";
import { shopDataContext } from "../../context/ShopContext";

const fields = {
  identity: "brand description support payments",
  banners:
    "label heading accent description media layout position cta href secondary target",
  menus: "label href dropdown category occasion image",
  links: "label menu group href",
  categories: "label category group weddingRole",
  subcategories: "label subCategory group image",
  collections: "label occasion image",
  sections:
    "label kind anchor accent caption category subCategory occasion cta href",
  stories: "label media",
  tickers: "label",
  aboutStory:
    "heroTitle heroTagline heroMedia storyEyebrow storyTitle storyLead storyBody storyMedia ctaTitle ctaSubtitle ctaPrimaryLabel ctaPrimaryHref ctaSecondaryLabel ctaSecondaryHref ctaMedia",
  milestones: "label year description image",
  craftsmanship: "label subtitle description image",
  storyValues: "label icon description",
};
const help = {
  menus:
    "Enable dropdown to group live catalogue links. Leave filters blank for all departments.",
  links:
    "Add a destination to an existing dropdown. Links with the same group appear together.",
  sections:
    "Use a unique lowercase anchor. Featured shelves can be filtered by department, style or occasion. The wedding layout uses department wedding roles for couple styling.",
  banners:
    "Landscape fills the stage. Portrait keeps the complete outfit visible. Position controls the vertical crop from 0 to 100.",
  categories:
    "Choose a catalogue department. This controls storefront visibility without changing product records.",
  subcategories:
    "Choose a catalogue style. Group names organise the department menus.",
  collections: "Feature a shopping occasion from the catalogue.",
  stories: "Images and videos appear in the editorial gallery.",
  aboutStory:
    "Customize the Our Story hero, editorial narrative, and final call-to-action banner.",
  milestones: "Manage genuine brand milestones shown on the Our Story timeline.",
  craftsmanship: "Highlight weaving, embroidery, fabrics, and artisan detailing.",
  storyValues: "Edit core Vastra values and icons displayed on Our Story.",
};
const names = {
  label: "Display name",
  group: "Column heading",
  kind: "Section layout",
  anchor: "Link anchor",
  accent: "Highlighted text",
  media: "Image or video",
  image: "Image",
  position: "Vertical focus (%)",
  secondary: "Second button",
  cta: "Button text",
  href: "Destination",
  target: "Second destination",
  weddingRole: "Wedding role",
  category: "Department",
  subCategory: "Style",
  heroTitle: "Hero title",
  heroTagline: "Hero tagline",
  heroMedia: "Hero image or video",
  storyEyebrow: "Story eyebrow",
  storyTitle: "Story heading",
  storyLead: "Opening paragraph",
  storyBody: "Second paragraph",
  storyMedia: "Story editorial image",
  ctaTitle: "CTA heading",
  ctaSubtitle: "CTA subtitle",
  ctaPrimaryLabel: "Primary button text",
  ctaPrimaryHref: "Primary button link",
  ctaSecondaryLabel: "Secondary button text",
  ctaSecondaryHref: "Secondary button link",
  ctaMedia: "CTA background image",
};
const input =
  "block mt-1 w-full min-w-0 rounded-lg bg-slate-950 border border-slate-700 text-white p-2.5 text-sm";
export default function StoreEditor() {
  const { getProducts } = useContext(shopDataContext);
  const [doc, setDoc] = useState(),
    [options, setOptions] = useState([]),
    [tab, select] = useState("banners"),
    [index, choose] = useState(0),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [dirty, change] = useState(false);
  function reload() {
    setBusy(true);
    readEditor()
      .then(({ content, options }) => {
        setDoc(content);
        setOptions(options);
        change(false);
        choose(0);
        say("");
      })
      .catch(() =>
        say("Unable to load your storefront. Check admin access and retry."),
      )
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    reload();
  }, []);
  useEffect(() => {
    function warn(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const identity = tab === "identity" || tab === "aboutStory",
    list = identity ? [] : doc?.[tab] || [],
    item = tab === "aboutStory" ? doc?.aboutStory || {} : identity ? doc : list[index];
  function update(next) {
    setDoc(next);
    change(true);
    say("");
  }
  function replace(rows, i) {
    update({ ...doc, [tab]: rows });
    choose(Math.max(0, i));
  }
  function set(field, value) {
    if (tab === "aboutStory")
      return update({ ...doc, aboutStory: { ...(doc.aboutStory || {}), [field]: value } });
    if (identity) return update({ ...doc, [field]: value });
    const next = {
      ...doc,
      [tab]: list.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    };
    if (tab === "menus" && field === "label")
      next.links = doc.links.map((l) =>
        l.menu === item.label ? { ...l, menu: value } : l,
      );
    update(next);
  }
  function move(by) {
    const rows = [...list];
    rows.splice(index, 1);
    rows.splice(index + by, 0, item);
    replace(rows, index + by);
  }
  async function save() {
    setBusy(true);
    try {
      const saved = await publishStore(doc);
      setDoc(saved);
      change(false);
      say("Published. The storefront is live.");
      await getProducts();
    } catch (e) {
      say(
        e.response?.data?.message ||
          "Publish failed. Your edits are still here.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function upload(field, file) {
    if (!file) return;
    setBusy(true);
    say("Uploading to Cloudinary...");
    try {
      set(field, await uploadMedia(file));
      say("Uploaded. Publish to display the new media.");
    } catch (e) {
      say(
        e.response?.data?.message ||
          "Upload failed. Try a smaller image or video.",
      );
    } finally {
      setBusy(false);
    }
  }
  const choices = {
    weddingRole: ["Bride", "Groom"],
    icon: ["shield", "sparkles", "award", "heart", "compass", "gem"],
    layout: ["portrait", "landscape"],
    kind: [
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
    menu: doc?.menus.filter((m) => m.dropdown).map((m) => m.label),
  };
  for (const field of ["category", "subCategory", "occasion"])
    choices[field] = [...new Set(options.map((x) => x[field]).filter(Boolean))];
  return (
    <AdminLayout>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <div className="flex gap-4 flex-wrap items-center">
          <h1 className="text-3xl font-semibold mr-auto">Storefront</h1>
          <button
            onClick={() => {
              if (!dirty || confirm("Discard unpublished changes?")) reload();
            }}
          >
            Reload
          </button>
          <button
            disabled={!dirty}
            className="rounded-xl bg-blue-600 px-5 py-3"
            onClick={save}
          >
            Publish changes
          </button>
        </div>
        <p role="status" className="text-sm text-amber-200">
          {message ||
            (busy
              ? "Loading..."
              : dirty
                ? "Unpublished changes"
                : "Edit the page, then publish all changes together.")}
        </p>
        {doc && (
          <>
            <div className="flex flex-wrap gap-2">
              {Object.keys(fields).map((k) => (
                <button
                  key={k}
                  className={
                    "capitalize px-3 py-2 rounded-lg text-sm " +
                    (tab === k ? "bg-blue-600" : "bg-slate-800")
                  }
                  onClick={() => {
                    select(k);
                    choose(0);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <p className="text-sm text-slate-300">{help[tab]}</p>
            <div className="flex flex-col xl:flex-row gap-5 items-start">
              {!identity && (
                <div className="w-full xl:w-64 shrink-0 space-y-1 max-h-[55vh] overflow-auto">
                  <button
                    className="w-full rounded-lg bg-slate-700 p-3"
                    onClick={() =>
                      replace(
                        [...list, { enabled: true, label: "" }],
                        list.length,
                      )
                    }
                  >
                    + Add item
                  </button>
                  {list.map((x, i) => (
                    <button
                      key={i}
                      className={
                        "block w-full text-left rounded-lg p-3 truncate " +
                        (i === index ? "bg-blue-900" : "bg-slate-900")
                      }
                      onClick={() => choose(i)}
                    >
                      {i + 1}. {x.label || "Untitled"}{" "}
                      {!x.enabled && "(hidden)"}
                    </button>
                  ))}
                </div>
              )}
              {item && (
                <div className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-900 p-5">
                  {!identity && (
                    <div className="flex flex-wrap gap-4 mb-5 text-sm">
                      <label className="mr-auto">
                        <input
                          type="checkbox"
                          checked={!!item.enabled}
                          onChange={(e) => set("enabled", e.target.checked)}
                        />{" "}
                        Enabled
                      </label>
                      <button disabled={!index} onClick={() => move(-1)}>
                        Move up
                      </button>
                      <button
                        disabled={index === list.length - 1}
                        onClick={() => move(1)}
                      >
                        Move down
                      </button>
                      <button
                        className="text-red-300"
                        onClick={() => {
                          if (confirm("Remove this item from the draft?"))
                            replace(
                              list.filter((_, i) => i !== index),
                              Math.min(index, list.length - 2),
                            );
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {fields[tab].split(" ").map((field) => {
                      const value = item[field] ?? "",
                        media = [
                          "image",
                          "media",
                          "heroMedia",
                          "storyMedia",
                          "ctaMedia",
                        ].includes(field);
                      return (
                        <div
                          key={field}
                          className={
                            "min-w-0 " + (media ? "sm:col-span-2" : "")
                          }
                        >
                          <label className="block capitalize text-sm text-slate-300">
                            {names[field] || field}
                            {field === "dropdown" ? (
                              <input
                                className="ml-3"
                                type="checkbox"
                                checked={!!value}
                                onChange={(e) => set(field, e.target.checked)}
                              />
                            ) : choices[field] ? (
                              <select
                                className={input}
                                value={value}
                                onChange={(e) => set(field, e.target.value)}
                              >
                                <option value="">Select</option>
                                {choices[field].map((v) => (
                                  <option key={v}>{v}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                className={input}
                                type={field === "position" ? "number" : "text"}
                                list={
                                  [
                                    "href",
                                    "target",
                                    "ctaPrimaryHref",
                                    "ctaSecondaryHref",
                                  ].includes(field)
                                    ? "destinations"
                                    : undefined
                                }
                                value={value}
                                onChange={(e) => set(field, e.target.value)}
                              />
                            )}
                          </label>
                          {media && (
                            <>
                              <input
                                key={index}
                                className="my-3 max-w-full text-xs"
                                type="file"
                                accept={
                                  field === "image"
                                    ? "image/*"
                                    : "image/*,video/mp4,video/webm"
                                }
                                onChange={(e) =>
                                  upload(field, e.target.files[0])
                                }
                              />
                              {value?.startsWith(
                                "https://res.cloudinary.com/",
                              ) &&
                                (value.includes("/video/") ? (
                                  <video
                                    className="h-40"
                                    controls
                                    src={value}
                                  />
                                ) : (
                                  <img
                                    className="h-40 object-contain"
                                    src={value}
                                    alt="Preview"
                                  />
                                ))}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <datalist id="destinations">
                    {[
                      "/",
                      "/collections",
                      "/contact",
                      "/about",
                      ...doc.sections.map((s) => "/#" + s.anchor),
                      ...["category", "subCategory", "occasion"].flatMap((k) =>
                        choices[k].map(
                          (v) =>
                            "/collections?" + k + "=" + encodeURIComponent(v),
                        ),
                      ),
                    ].map((v, i) => (
                      <option value={v} key={i} />
                    ))}
                  </datalist>
                </div>
              )}
            </div>
          </>
        )}
      </fieldset>
    </AdminLayout>
  );
}
