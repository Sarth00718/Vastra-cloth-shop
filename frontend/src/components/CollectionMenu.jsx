import { Link } from "react-router-dom";
import { small } from "../boutique/catalog";

export default function CollectionMenu({
  menu,
  content,
  products,
  close,
  menuRef,
}) {
  if (!menu || !content) return null;
  const columns = new Map();
  function add(group, label, href) {
    if (!columns.has(group)) columns.set(group, []);
    columns.get(group).push({ label, href });
  }
  const url = (params) => "/collections?" + new URLSearchParams(params);
  const { category, occasion } = menu;
  const source = content.catalogue ?? products ?? [];
  const relevant = source.filter(
    (p) =>
      !p.tags?.includes("sample") && (!occasion || p.occasion === occasion),
  );
  for (const department of content.categories || []) {
    if (category && category !== department.category) continue;
    const list = relevant.filter((p) => p.category === department.category);
    if (!list.length) continue;
    const filters = {
      category: department.category,
      ...(occasion ? { occasion } : {}),
    };
    if (!category) add(department.group, department.label, url(filters));
    for (const style of content.subcategories || []) {
      if (list.some((p) => p.subCategory === style.subCategory))
        add(
          category ? style.group : department.group,
          style.label,
          url({ ...filters, subCategory: style.subCategory }),
        );
    }
    if (category)
      for (const c of content.collections || []) {
        if (list.some((p) => p.occasion === c.occasion))
          add("Occasions", c.label, url({ ...filters, occasion: c.occasion }));
      }
  }
  for (const link of (content.links || []).filter(
    (link) => link.menu === menu.label,
  ))
    add(link.group, link.label, link.href);
  const image =
    menu.image ||
    (products || []).find((p) => !category || p.category === category)?.image1;
  return (
    <div
      className="collectionMenu"
      ref={menuRef}
      onClick={(e) => {
        if (e.target.closest("a")) close();
      }}
    >
      {[...columns].map(([title, links]) => (
        <div key={title}>
          <h3>{title}</h3>
          {links.map(({ href, label }, i) => (
            <Link key={i} to={href}>
              {label}
            </Link>
          ))}
        </div>
      ))}
      <Link className="menuPhoto" to={menu.href}>
        {image && <img src={small(image)} alt="" />}
        <span>Explore {menu.label} &rarr;</span>
      </Link>
    </div>
  );
}
