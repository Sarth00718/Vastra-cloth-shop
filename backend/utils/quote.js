// Build a trusted order snapshot. The database stores prices in rupees.
export function quote(lines, products) {
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const counts = new Map();
  let paise = 0;
  const items = lines.map(({ _id, quantity, size }) => {
    const p = byId.get(_id);
    const count = (counts.get(_id) || 0) + quantity;
    if (
      !p ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !p.sizes?.includes(size) ||
      !(p.stock >= count) ||
      !Number.isFinite(p.price) ||
      p.price <= 0
    )
      throw Error("Invalid or unavailable selection");
    counts.set(_id, count);
    paise += Math.round(p.price * 100) * quantity;
    return {
      _id,
      name: p.name,
      image1: p.image1,
      price: p.price,
      size,
      quantity,
      color: p.color,
    };
  });
  if (!Number.isSafeInteger(paise) || paise < 1)
    throw Error("Invalid subtotal");
  const subtotal = paise / 100;
  const shippingFee = paise >= 99900 ? 0 : 10;
  return { items, subtotal, shippingFee, amount: subtotal + shippingFee };
}
