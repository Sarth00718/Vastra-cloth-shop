export const preview =
  !import.meta.env.VITE_API_URL && import.meta.env.VITE_LIVE !== "true";
export const photo = (id) => "/looks/" + id + ".webp";
export const fullPhoto = (src) => {
  const match = src?.match(/\/vastra_traditional\/look_(\d+)\.webp$/);
  if (match) return photo(match[1]);
  const editorial = src?.match(/\/vastra\/storefront\/heritage_(\d+)\.webp$/);
  if (editorial) return photo(editorial[1]);
  return src;
};
export const small = (url) => {
  const src = fullPhoto(url);
  return src?.startsWith("/looks/")
    ? src.replace(".webp", "-sm.webp")
    : src?.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_540/");
};
export const money = (n) => "₹" + n.toLocaleString("en-IN");
