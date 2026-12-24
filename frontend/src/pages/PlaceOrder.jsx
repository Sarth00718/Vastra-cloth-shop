import { useState, useContext, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  LuLock,
  LuTruck,
  LuShieldCheck,
  LuCheck,
  LuCreditCard,
  LuShoppingBag,
} from "react-icons/lu";
import InlineLoader from "../components/InlineLoader";
import CommonLoader from "../components/CommonLoader";
import AddressBook, {
  FIELD_LABELS,
  INITIAL_ADDRESS_FORM,
  validateAddressForm,
} from "../components/AddressBook";
import { Title } from "../boutique/UI";
import { money, small } from "../boutique/catalog";
import { shopDataContext } from "../context/ShopContext";
import { userDataContext } from "../context/UserContext";
import { addressService } from "../services/addressService";
import { orderService } from "../services/orderService";
import RazorpayImg from "../assets/Razorpay.jpg";

export default function PlaceOrder() {
  const {
    setCartItem,
    cartItem,
    getCartAmount,
    delivery_fee,
    products,
    productsLoading,
  } = useContext(shopDataContext);
  const { user } = useContext(userDataContext);
  const navigate = useNavigate();

  const [method, setMethod] = useState("razorpay");
  const [loading, setLoading] = useState(false);

  const [selectedAddress, setSelectedAddress] = useState(null);
  const [formState, setFormState] = useState({
    showForm: false,
    editingId: null,
    saveToBook: true,
    formData: INITIAL_ADDRESS_FORM,
    hasAddresses: false,
  });
  const [errors, setErrors] = useState({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const handleFormStateChange = useCallback((next) => {
    setFormState(next);
  }, []);

  const lines = useMemo(
    () =>
      Object.entries(cartItem || {}).flatMap(([id, sizes]) =>
        Object.entries(sizes || {})
          .filter(([, qty]) => qty > 0)
          .map(([size, qty]) => ({
            id,
            size,
            qty,
            p: products.find((x) => x._id === id),
          })),
      ),
    [cartItem, products],
  );

  const subtotal = getCartAmount();
  const effectiveDeliveryFee = subtotal >= 999 ? 0 : delivery_fee;
  const finalAmount = subtotal + effectiveDeliveryFee;

  const buildOrderItems = () => {
    const items = [];
    for (const productId in cartItem) {
      for (const size in cartItem[productId]) {
        const qty = cartItem[productId][size];
        if (qty > 0) {
          const info = structuredClone(
            products.find((p) => p._id === productId),
          );
          if (info) {
            info.size = size;
            info.quantity = qty;
            items.push(info);
          }
        }
      }
    }
    return items;
  };

  const initRazorpay = (razorpayOrder, addressForPrefill) => {
    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      name: "VASTRA",
      description: "Luxury Traditional Couture",
      order_id: razorpayOrder.id,
      handler: async (response) => {
        try {
          await orderService.verifyRazorpayPayment(response);
          localStorage.removeItem("vastra_guest_cart");
          setCartItem({});
          toast.success("Payment successful! Order confirmed.");
          navigate("/order");
        } catch {
          toast.error("Payment verification failed");
        }
      },
      modal: {
        ondismiss: () => {
          toast("Payment pending — you can retry or check status in My Orders.");
          navigate("/order");
        },
      },
      prefill: {
        name: `${addressForPrefill.firstName} ${addressForPrefill.lastName}`.trim(),
        email: addressForPrefill.email,
        contact: addressForPrefill.phone,
      },
      theme: { color: "#7a1025" },
    };
    new window.Razorpay(options).open();
  };

  const onSubmit = async () => {
    const orderItems = buildOrderItems();
    if (orderItems.length === 0) {
      toast.error("Your bag is empty. Add pieces before checking out.");
      navigate("/cart");
      return;
    }

    let deliveryAddress = null;

    if (!formState.showForm && selectedAddress) {
      deliveryAddress = {
        firstName: selectedAddress.firstName,
        lastName: selectedAddress.lastName,
        email: selectedAddress.email,
        street: selectedAddress.street,
        city: selectedAddress.city,
        state: selectedAddress.state,
        pinCode: selectedAddress.pinCode,
        country: selectedAddress.country || "India",
        phone: selectedAddress.phone,
      };
    }

    if (!deliveryAddress) {
      const { formData, saveToBook, editingId } = formState;
      setHasAttemptedSubmit(true);
      const errs = validateAddressForm(formData);
      const errorKeys = Object.keys(errs);
      setErrors(errs);
      if (errorKeys.length > 0) {
        const firstKey = errorKeys[0];
        const targetInput = document.querySelector(`[name="${firstKey}"]`);
        if (targetInput) {
          targetInput.scrollIntoView({ behavior: "smooth", block: "center" });
          targetInput.focus();
        }
        toast.error(
          errorKeys.length === 1
            ? `Please enter your ${FIELD_LABELS[firstKey]}`
            : `Please complete required delivery details (${errorKeys.length} fields)`,
        );
        return;
      }

      const cleanedPhone = formData.phone
        .trim()
        .replace(/^(\+91|0)/, "")
        .replace(/[\s-]/g, "");

      deliveryAddress = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        street: formData.street.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pinCode: formData.pinCode.trim(),
        country: formData.country.trim() || "India",
        phone: cleanedPhone,
      };

      if (user && saveToBook) {
        try {
          if (editingId) {
            await addressService.updateAddress(editingId, {
              ...formData,
              phone: cleanedPhone,
            });
          } else {
            await addressService.addAddress({
              ...formData,
              phone: cleanedPhone,
            });
          }
        } catch {
          // Non-blocking: proceed with order even if address book save fails
        }
      }
    }

    setLoading(true);
    const payload = {
      address: deliveryAddress,
      orderItems,
      amount: finalAmount,
      paymentMethod: method === "cod" ? "COD" : "Razorpay",
    };

    try {
      if (method === "cod") {
        await orderService.placeCodOrder(payload);
        localStorage.removeItem("vastra_guest_cart");
        setCartItem({});
        toast.success("Order placed successfully!");
        navigate("/order");
      } else {
        if (!import.meta.env.VITE_RAZORPAY_KEY_ID) {
          throw new Error("Configure Razorpay before paying");
        }
        if (!window.Razorpay) {
          await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
          });
        }
        const razorpayOrder = await orderService.createRazorpayOrder(payload);
        initRazorpay(razorpayOrder, deliveryAddress);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Error placing order",
      );
    } finally {
      setLoading(false);
    }
  };

  if (productsLoading) {
    return (
      <main className="v wrap page">
        <Title>Checkout</Title>
        <CommonLoader label="Preparing checkout" />
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="v wrap page">
        <Title>Checkout</Title>
        <div className="vEmptyCard">
          <LuShoppingBag />
          <h3>Your shopping bag is empty</h3>
          <p>
            Explore our handcrafted sarees, sherwanis, and festive ensembles to
            begin your order.
          </p>
          <Link className="cta" to="/collections">
            Explore collections
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="v wrap page checkoutPage">
      <Title>Checkout</Title>

      {/* Progress Indicator */}
      <nav className="checkoutSteps" aria-label="Checkout progress">
        <Link to="/cart" className="stepDone">
          <span>
            <LuCheck />
          </span>
          Shopping Bag
        </Link>
        <i aria-hidden="true" />
        <div className="stepActive">
          <span>2</span>
          Delivery &amp; Payment
        </div>
        <i aria-hidden="true" />
        <div className="stepNext">
          <span>3</span>
          Confirmation
        </div>
      </nav>

      <div className="checkoutGrid">
        {/* ── Left Column: Delivery & Payment ── */}
        <div className="checkoutMain">
          <AddressBook
            user={user}
            mode="checkout"
            onSelectAddress={setSelectedAddress}
            onFormStateChange={handleFormStateChange}
            externalErrors={hasAttemptedSubmit ? errors : null}
            externalAttempted={hasAttemptedSubmit}
          />

          {/* Payment Method Section */}
          <section className="vCard">
            <div className="vCardHead">
              <div>
                <p className="vEyebrow">Step 2 · Payment</p>
                <h2>Payment Method</h2>
              </div>
            </div>

            <div className="paymentGrid">
              <button
                type="button"
                onClick={() => setMethod("razorpay")}
                className={`paymentCard ${method === "razorpay" ? "selected" : ""}`}
              >
                <div className="addressRadio">
                  {method === "razorpay" && <span />}
                </div>
                <div className="paymentIcon">
                  <img src={RazorpayImg} alt="Razorpay" />
                </div>
                <div className="paymentInfo">
                  <h4>Razorpay Secure</h4>
                  <p>UPI, Credit/Debit Cards, Netbanking &amp; Wallets</p>
                </div>
                <LuCreditCard className="paymentBadgeIcon" />
              </button>

              <button
                type="button"
                onClick={() => setMethod("cod")}
                className={`paymentCard ${method === "cod" ? "selected" : ""}`}
              >
                <div className="addressRadio">
                  {method === "cod" && <span />}
                </div>
                <div className="paymentIcon cod">
                  <LuTruck />
                </div>
                <div className="paymentInfo">
                  <h4>Cash on Delivery</h4>
                  <p>Pay by cash or UPI when your order arrives</p>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* ── Right Column: Sticky Order Summary ── */}
        <aside className="checkoutSummary">
          <div className="vSummaryCard">
            <p className="vEyebrow">Bag Overview</p>
            <h2>Order Summary</h2>

            <div className="summaryItems">
              {lines.map(({ p, id, size, qty }) => (
                <div className="summaryItem" key={id + size}>
                  <Link to={`/productdetails/${id}`} className="summaryThumb">
                    {p?.image1 && <img src={small(p.image1)} alt={p.name} />}
                    <span className="summaryQty">{qty}</span>
                  </Link>
                  <div className="summaryMeta">
                    <h4>{p?.name || "Unavailable piece"}</h4>
                    <p>
                      Size {size}
                      {p?.color ? ` · ${p.color}` : ""}
                    </p>
                  </div>
                  <b>{p && money(p.price * qty)}</b>
                </div>
              ))}
            </div>

            <div className="summaryTotals">
              <p>
                <span>Subtotal</span>
                <b>{money(subtotal)}</b>
              </p>
              <p>
                <span>Shipping</span>
                <b>{effectiveDeliveryFee ? money(effectiveDeliveryFee) : "Free"}</b>
              </p>
              {subtotal > 0 && subtotal < 999 && (
                <small className="freeShipNote">
                  Add {money(999 - subtotal)} more for complimentary shipping.
                </small>
              )}
              <div className="summaryGrand">
                <span>Total Amount</span>
                <strong>{money(finalAmount)}</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={onSubmit}
              disabled={loading || lines.some((l) => !l.p)}
              className="cta placeOrderBtn"
            >
              {loading ? (
                <InlineLoader>Processing order</InlineLoader>
              ) : (
                <>
                  <LuLock />{" "}
                  {method === "razorpay"
                    ? `Proceed to Pay · ${money(finalAmount)}`
                    : `Place Order · ${money(finalAmount)}`}
                </>
              )}
            </button>

            <p className="secureNote">
              <LuShieldCheck /> 256-bit encrypted checkout · Authentic Vastra
              guarantee
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
