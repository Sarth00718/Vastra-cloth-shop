export const preview =
  !import.meta.env.VITE_API_URL && import.meta.env.VITE_LIVE !== "true";
export const photo = (id) => "/looks/" + id + ".webp";
export const small = (src) =>
  src?.startsWith("/looks/")
    ? src.replace(".webp", "-sm.webp")
    : src?.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_540/");
export const money = (n) => "₹" + n.toLocaleString("en-IN");
export const looks = [
  [45, "Kesari border saree", "Sarees", "Amber", 5490, "Festive"],
  [94, "Aarohi bridal lehenga", "Lehengas", "Red", 18990, "Wedding"],
  [80, "Gulab bandhgala", "Jackets", "Rose", 7490, "Wedding", "Men"],
  [20, "Ruhani dupatta set", "Kurta sets", "Red", 3290, "Festive"],
  [47, "Chandni border saree", "Sarees", "Ivory", 4590, "Wedding"],
  [61, "Noor wedding sherwani", "Sherwanis", "Ivory", 13990, "Wedding", "Men"],
  [14, "Laal embroidered lehenga", "Lehengas", "Red", 11990, "Wedding"],
  [6, "Suraj kurta", "Kurtas", "Amber", 2190, "Everyday", "Men"],
  [35, "Neel floral saree", "Sarees", "Navy", 2790, "Everyday"],
  [41, "Sitara lehenga", "Lehengas", "Ivory", 12990, "Wedding"],
  [18, "Bagh Nehru jacket", "Jackets", "Green", 3990, "Festive", "Men"],
  [26, "Bela printed kurta", "Kurtas", "Ivory", 1990, "Everyday"],
  [65, "Phool embroidered lehenga", "Lehengas", "Rose", 7890, "Festive"],
  [74, "Haldi kurta", "Kurtas", "Yellow", 2490, "Festive", "Men"],
  [16, "Panna contrast saree", "Sarees", "Green", 4890, "Festive"],
  [86, "Meher sherwani", "Sherwanis", "Rose", 12490, "Wedding", "Men"],
  [49, "Marigold kurta set", "Kurta sets", "Yellow", 3590, "Festive"],
  [101, "Zoya bridal lehenga", "Lehengas", "Brown", 16490, "Wedding"],
  [38, "Kesar gold border saree", "Sarees", "Amber", 6590, "Wedding"],
  [66, "Jashn two-tone lehenga", "Lehengas", "Green", 7990, "Festive"],
].map(
  ([id, name, subCategory, color, price, occasion, category = "Women"]) => ({
    _id: "look-" + id,
    name,
    subCategory,
    color,
    price,
    occasion,
    category,
    image1: photo(id),
    sizes:
      subCategory === "Sarees"
        ? ["Free size"]
        : ["XS", "S", "M", "L", "XL", "XXL"],
    description:
      color +
      " " +
      subCategory.toLowerCase() +
      " · " +
      occasion +
      " collection. This photograph illustrates a styling idea. Sizes and prices are examples only.",
  }),
);
