import { motion, AnimatePresence } from "framer-motion";
import CommonLoader from "../components/CommonLoader";
import { useContext } from "react";
import { Link } from "react-router-dom";
import { shopDataContext } from "../context/ShopContext";
import { Title } from "../boutique/UI";
import { preview, money, small } from "../boutique/catalog";
export default function Cart() {
  const { cartItem, updateQuantity, products, getCartAmount, productsLoading } =
    useContext(shopDataContext);
  const sub = getCartAmount(),
    fee = sub >= 999 ? 0 : 10;
  const lines = Object.entries(cartItem).flatMap(([id, sizes]) =>
    Object.entries(sizes)
      .filter(([, qty]) => qty > 0)
      .map(([size, qty]) => ({
        id,
        size,
        qty,
        p: products.find((x) => x._id === id),
      })),
  );
  return (
    <main className="v wrap page">
      <Title>Shopping bag</Title>
      {productsLoading ? (
        <CommonLoader label="Loading your bag" />
      ) : lines.length ? (
        <div className="bag">
          <section>
            <AnimatePresence>
              {lines.map(({ p, id, size, qty }) => {
                const change = (n) =>
                  updateQuantity(id, size, n).catch(() => {});
                return (
                  <motion.div
                    layout
                    exit={{ opacity: 0, x: -35 }}
                    className="row"
                    key={id + size}
                  >
                    {p && (
                      <Link to={"/productdetails/" + id}>
                        <img src={small(p.image1)} alt={p.name} />
                      </Link>
                    )}
                    <div>
                      <h3>{p?.name || "Unavailable piece"}</h3>
                      {size} · {p?.color}
                      <div className="qty">
                        <button
                          aria-label="Decrease"
                          disabled={qty === 1}
                          onClick={() => change(qty - 1)}
                        >
                          −
                        </button>
                        <motion.span
                          key={qty}
                          initial={{ scale: 1.4 }}
                          animate={{ scale: 1 }}
                        >
                          {qty}
                        </motion.span>
                        <button
                          aria-label="Increase"
                          disabled={!p || qty >= p.stock}
                          onClick={() => change(qty + 1)}
                        >
                          +
                        </button>
                      </div>
                      <button className="underline" onClick={() => change(0)}>
                        Remove
                      </button>
                    </div>
                    <b>{p && money(p.price * qty)}</b>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </section>
          <aside>
            <h2>Order summary</h2>
            <p>
              Subtotal <b>{money(sub)}</b>
            </p>
            <p>
              Shipping <b>{fee ? money(fee) : "Free"}</b>
            </p>
            <p>
              Total <b>{money(sub + fee)}</b>
            </p>
            {preview ? (
              "Preview only. These looks are not for sale."
            ) : lines.every(({ p }) => p) ? (
              <Link className="cta" to="/placeorder">
                Checkout
              </Link>
            ) : (
              "Remove unavailable items to proceed."
            )}
          </aside>
        </div>
      ) : (
        <p className="note">Your bag is empty.</p>
      )}
      <Link className="cta center" to="/collections">
        Continue shopping
      </Link>
    </main>
  );
}
