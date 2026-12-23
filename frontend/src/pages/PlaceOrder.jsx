import { useState, useContext, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  LuLock,
  LuTruck,
  LuCircleAlert,
  LuTriangleAlert,
  LuShieldCheck,
  LuMapPin,
  LuPlus,
  LuPencil,
  LuTrash2,
  LuCheck,
  LuCreditCard,
  LuShoppingBag,
} from "react-icons/lu";
import InlineLoader from "../components/InlineLoader";
import CommonLoader from "../components/CommonLoader";
import { Title } from "../boutique/UI";
import { money, small } from "../boutique/catalog";
import { shopDataContext } from "../context/ShopContext";
import { userDataContext } from "../context/UserContext";
import { addressService } from "../services/addressService";
import { orderService } from "../services/orderService";
import RazorpayImg from "../assets/Razorpay.jpg";

const FIELD_LABELS = {
  label: "Address Label",
  firstName: "First Name",
  lastName: "Last Name",
  email: "Email Address",
  street: "Street Address",
  city: "City",
  state: "State",
  pinCode: "Pin Code",
  country: "Country",
  phone: "Phone Number",
};

const INITIAL_FORM = {
  label: "Home",
  firstName: "",
  lastName: "",
  email: "",
  street: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
  phone: "",
  isDefault: false,
};

function FormField({
  name,
  value,
  onChange,
  type = "text",
  error,
  required = true,
  placeholder,
}) {
  return (
    <div className="vField" id={`field-wrap-${name}`}>
      <div className="vFieldTop">
        <label htmlFor={`input-${name}`}>
          {FIELD_LABELS[name]}
          {required && <span className="vReq">*</span>}
        </label>
        {error && (
          <span className="vFieldErr">
            <LuCircleAlert /> {error}
          </span>
        )}
      </div>
      <input
        id={`input-${name}`}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={
          placeholder || `Enter ${FIELD_LABELS[name].toLowerCase()}`
        }
        className={error ? "hasError" : ""}
      />
    </div>
  );
}

function validateAddressForm(data) {
  const errs = {};
  if (!data.firstName?.trim()) errs.firstName = "First name is required";
  if (!data.lastName?.trim()) errs.lastName = "Last name is required";
  if (!data.email?.trim()) {
    errs.email = "Email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errs.email = "Enter a valid email";
  }
  if (!data.street?.trim()) errs.street = "Street address is required";
  if (!data.city?.trim()) errs.city = "City is required";
  if (!data.state?.trim()) errs.state = "State is required";
  if (!data.pinCode?.trim()) {
    errs.pinCode = "Pin code is required";
  } else if (!/^[0-9]{6}$/.test(data.pinCode.trim())) {
    errs.pinCode = "6-digit pin code required";
  }
  if (!data.country?.trim()) errs.country = "Country is required";

  const cleanedPhone = (data.phone || "")
    .trim()
    .replace(/^(\+91|0)/, "")
    .replace(/[\s-]/g, "");
  if (!data.phone?.trim()) {
    errs.phone = "Phone number is required";
  } else if (!/^[0-9]{10}$/.test(cleanedPhone)) {
    errs.phone = "10-digit phone required";
  }
  return errs;
}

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

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [saveToBook, setSaveToBook] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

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

  useEffect(() => {
    if (!user) {
      setAddressesLoading(false);
      setShowForm(true);
      return;
    }
    setFormData((prev) => ({
      ...prev,
      email: prev.email || user.email || "",
      firstName: prev.firstName || (user.name ? user.name.split(" ")[0] : ""),
      lastName:
        prev.lastName ||
        (user.name && user.name.includes(" ")
          ? user.name.split(" ").slice(1).join(" ")
          : ""),
    }));

    let active = true;
    setAddressesLoading(true);
    addressService
      .getAddresses()
      .then((list) => {
        if (!active) return;
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(def._id);
          setShowForm(false);
        } else {
          setShowForm(true);
        }
      })
      .catch(() => {
        if (active) setShowForm(true);
      })
      .finally(() => {
        if (active) setAddressesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((d) => ({
      ...d,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) {
      setErrors((errs) => {
        const next = { ...errs };
        delete next[name];
        return next;
      });
    }
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setErrors({});
    setHasAttemptedSubmit(false);
    setFormData({
      ...INITIAL_FORM,
      email: user?.email || "",
      firstName: user?.name ? user.name.split(" ")[0] : "",
      lastName:
        user?.name && user.name.includes(" ")
          ? user.name.split(" ").slice(1).join(" ")
          : "",
      isDefault: addresses.length === 0,
    });
    setShowForm(true);
  };

  const openEditAddressForm = (addr) => {
    setEditingAddressId(addr._id);
    setErrors({});
    setHasAttemptedSubmit(false);
    setFormData({
      label: addr.label || "Home",
      firstName: addr.firstName || "",
      lastName: addr.lastName || "",
      email: addr.email || "",
      street: addr.street || "",
      city: addr.city || "",
      state: addr.state || "",
      pinCode: addr.pinCode || "",
      country: addr.country || "India",
      phone: addr.phone || "",
      isDefault: Boolean(addr.isDefault),
    });
    setShowForm(true);
  };

  const handleSaveAddress = async () => {
    setHasAttemptedSubmit(true);
    const errs = validateAddressForm(formData);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      const firstKey = Object.keys(errs)[0];
      document
        .querySelector(`[name="${firstKey}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(`Please check ${FIELD_LABELS[firstKey]}`);
      return;
    }

    setSavingAddress(true);
    try {
      const cleanedPhone = formData.phone
        .trim()
        .replace(/^(\+91|0)/, "")
        .replace(/[\s-]/g, "");
      const payload = { ...formData, phone: cleanedPhone };

      const res = editingAddressId
        ? await addressService.updateAddress(editingAddressId, payload)
        : await addressService.addAddress(payload);

      setAddresses(res.addresses || []);
      if (res.address?._id) setSelectedAddressId(res.address._id);
      setShowForm(false);
      setEditingAddressId(null);
      setHasAttemptedSubmit(false);
      toast.success(editingAddressId ? "Address updated" : "Address saved");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const res = await addressService.deleteAddress(addressId);
      const next = res.addresses || [];
      setAddresses(next);
      if (selectedAddressId === addressId) {
        const def = next.find((a) => a.isDefault) || next[0];
        setSelectedAddressId(def?._id || null);
      }
      if (next.length === 0) setShowForm(true);
      toast.success("Address removed");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not remove address");
    }
  };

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

    if (!showForm && selectedAddressId) {
      const chosen = addresses.find((a) => a._id === selectedAddressId);
      if (chosen) {
        deliveryAddress = {
          firstName: chosen.firstName,
          lastName: chosen.lastName,
          email: chosen.email,
          street: chosen.street,
          city: chosen.city,
          state: chosen.state,
          pinCode: chosen.pinCode,
          country: chosen.country || "India",
          phone: chosen.phone,
        };
      }
    }

    if (!deliveryAddress) {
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
          const saved = editingAddressId
            ? await addressService.updateAddress(editingAddressId, {
                ...formData,
                phone: cleanedPhone,
              })
            : await addressService.addAddress({
                ...formData,
                phone: cleanedPhone,
              });
          setAddresses(saved.addresses || []);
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
          {/* Delivery Address Section */}
          <section className="vCard" id="delivery-section">
            <div className="vCardHead">
              <div>
                <p className="vEyebrow">Step 1 · Shipping</p>
                <h2>Delivery Address</h2>
              </div>
              {addresses.length > 0 && !showForm && (
                <button
                  type="button"
                  className="vOutlineBtn"
                  onClick={openNewAddressForm}
                >
                  <LuPlus /> Add New Address
                </button>
              )}
            </div>

            {addressesLoading ? (
              <div className="vSkeletonStack">
                <div className="vSkeletonBox" />
                <div className="vSkeletonBox" />
              </div>
            ) : (
              <>
                {addresses.length > 0 && !showForm && (
                  <div className="addressList">
                    {addresses.map((addr) => {
                      const active = selectedAddressId === addr._id;
                      return (
                        <div
                          key={addr._id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedAddressId(addr._id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedAddressId(addr._id);
                            }
                          }}
                          className={`addressCard ${active ? "selected" : ""}`}
                        >
                          <div className="addressRadio">
                            {active && <span />}
                          </div>
                          <div className="addressBody">
                            <div className="addressMeta">
                              <span className="addressLabel">
                                <LuMapPin /> {addr.label || "Home"}
                              </span>
                              {addr.isDefault && (
                                <span className="addressDefault">Default</span>
                              )}
                            </div>
                            <h4>
                              {addr.firstName} {addr.lastName}
                            </h4>
                            <p>
                              {addr.street}, {addr.city}, {addr.state} &ndash;{" "}
                              {addr.pinCode}
                            </p>
                            <p className="addressContact">
                              {addr.country || "India"} · +91 {addr.phone} ·{" "}
                              {addr.email}
                            </p>
                          </div>
                          <div
                            className="addressActions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label="Edit address"
                              onClick={() => openEditAddressForm(addr)}
                            >
                              <LuPencil />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete address"
                              onClick={() => handleDeleteAddress(addr._id)}
                            >
                              <LuTrash2 />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <AnimatePresence>
                  {showForm && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="addressFormWrap"
                    >
                      {addresses.length > 0 && (
                        <div className="addressFormHeader">
                          <h3>
                            {editingAddressId
                              ? "Edit Delivery Address"
                              : "Add New Delivery Address"}
                          </h3>
                          <button
                            type="button"
                            className="underline"
                            onClick={() => {
                              setShowForm(false);
                              setEditingAddressId(null);
                              setErrors({});
                            }}
                          >
                            Use saved address
                          </button>
                        </div>
                      )}

                      {hasAttemptedSubmit && Object.keys(errors).length > 0 && (
                        <div className="vErrorBanner">
                          <LuTriangleAlert />
                          <div>
                            <strong>
                              Please complete required delivery details
                            </strong>
                            <p>
                              Missing or invalid:{" "}
                              {Object.keys(errors)
                                .map((k) => FIELD_LABELS[k])
                                .join(", ")}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="vLabelChips">
                        {["Home", "Office", "Other"].map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className={formData.label === tag ? "active" : ""}
                            onClick={() =>
                              setFormData((d) => ({ ...d, label: tag }))
                            }
                          >
                            {tag}
                          </button>
                        ))}
                      </div>

                      <div className="vFormGrid">
                        <div className="vFormRow2">
                          <FormField
                            name="firstName"
                            value={formData.firstName}
                            onChange={onChange}
                            error={errors.firstName}
                          />
                          <FormField
                            name="lastName"
                            value={formData.lastName}
                            onChange={onChange}
                            error={errors.lastName}
                          />
                        </div>
                        <FormField
                          name="email"
                          type="email"
                          value={formData.email}
                          onChange={onChange}
                          error={errors.email}
                        />
                        <FormField
                          name="street"
                          value={formData.street}
                          onChange={onChange}
                          error={errors.street}
                        />
                        <div className="vFormRow2">
                          <FormField
                            name="city"
                            value={formData.city}
                            onChange={onChange}
                            error={errors.city}
                          />
                          <FormField
                            name="state"
                            value={formData.state}
                            onChange={onChange}
                            error={errors.state}
                          />
                        </div>
                        <div className="vFormRow2">
                          <FormField
                            name="pinCode"
                            value={formData.pinCode}
                            onChange={onChange}
                            error={errors.pinCode}
                          />
                          <FormField
                            name="country"
                            value={formData.country}
                            onChange={onChange}
                            error={errors.country}
                          />
                        </div>
                        <FormField
                          name="phone"
                          type="tel"
                          value={formData.phone}
                          onChange={onChange}
                          error={errors.phone}
                          placeholder="10-digit mobile number"
                        />
                      </div>

                      {user && (
                        <div className="vFormFooter">
                          {addresses.length > 0 ? (
                            <>
                              <label className="vCheck">
                                <input
                                  type="checkbox"
                                  name="isDefault"
                                  checked={formData.isDefault}
                                  onChange={onChange}
                                />
                                Set as default delivery address
                              </label>
                              <button
                                type="button"
                                className="vSaveAddrBtn"
                                disabled={savingAddress}
                                onClick={handleSaveAddress}
                              >
                                {savingAddress
                                  ? "Saving..."
                                  : editingAddressId
                                    ? "Update Address"
                                    : "Save & Use Address"}
                              </button>
                            </>
                          ) : (
                            <label className="vCheck">
                              <input
                                type="checkbox"
                                checked={saveToBook}
                                onChange={(e) => setSaveToBook(e.target.checked)}
                              />
                              Save this address for future orders
                            </label>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </section>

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
