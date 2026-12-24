import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import {
  LuCircleAlert,
  LuTriangleAlert,
  LuMapPin,
  LuPlus,
  LuPencil,
  LuTrash2,
  LuStar,
} from "react-icons/lu";
import { addressService } from "../services/addressService";

export const FIELD_LABELS = {
  label: "Address Type",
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

export const INITIAL_ADDRESS_FORM = {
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

export function validateAddressForm(data) {
  const errs = {};
  if (!["Home", "Office", "Other"].includes(data.label)) {
    errs.label = "Choose Home, Office, or Other";
  }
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

export default function AddressBook({
  user,
  mode = "profile",
  onSelectAddress,
  onFormStateChange,
  externalErrors,
  externalAttempted,
}) {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saveToBook, setSaveToBook] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [formData, setFormData] = useState(INITIAL_ADDRESS_FORM);
  const [errors, setErrors] = useState({});
  const [attempted, setAttempted] = useState(false);

  const activeErrors = externalErrors || errors;
  const activeAttempted = externalAttempted || attempted;

  useEffect(() => {
    if (!user) {
      setLoading(false);
      setShowForm(mode === "checkout");
      return;
    }

    let active = true;
    setLoading(true);
    addressService
      .getAddresses()
      .then((list) => {
        if (!active) return;
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedId(def._id);
          setShowForm(false);
          onSelectAddress?.(def);
        } else {
          setSelectedId(null);
          onSelectAddress?.(null);
          if (mode === "checkout") setShowForm(true);
        }
      })
      .catch(() => {
        if (active && mode === "checkout") setShowForm(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, mode]);

  useEffect(() => {
    if (!user) return;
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
  }, [user]);

  useEffect(() => {
    onFormStateChange?.({
      showForm,
      editingId,
      saveToBook,
      formData,
      hasAddresses: addresses.length > 0,
    });
  }, [showForm, editingId, saveToBook, formData, addresses.length, onFormStateChange]);

  const selectCard = (addr) => {
    setSelectedId(addr._id);
    onSelectAddress?.(addr);
  };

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

  const openNewForm = () => {
    setEditingId(null);
    setErrors({});
    setAttempted(false);
    setFormData({
      ...INITIAL_ADDRESS_FORM,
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

  const openEditForm = (addr) => {
    setEditingId(addr._id);
    setErrors({});
    setAttempted(false);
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

  const handleSave = async () => {
    setAttempted(true);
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

    setSaving(true);
    try {
      const cleanedPhone = formData.phone
        .trim()
        .replace(/^(\+91|0)/, "")
        .replace(/[\s-]/g, "");
      const payload = { ...formData, phone: cleanedPhone };

      const res = editingId
        ? await addressService.updateAddress(editingId, payload)
        : await addressService.addAddress(payload);

      const list = res.addresses || [];
      setAddresses(list);
      const chosen =
        res.address || list.find((a) => a.isDefault) || list[0] || null;
      if (chosen) {
        setSelectedId(chosen._id);
        onSelectAddress?.(chosen);
      }
      setShowForm(false);
      setEditingId(null);
      setAttempted(false);
      toast.success(editingId ? "Address updated" : "Address saved");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save address");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addressId) => {
    setBusyId(addressId);
    try {
      const res = await addressService.setDefaultAddress(addressId);
      const list = res.addresses || [];
      setAddresses(list);
      const chosen = list.find((a) => a._id === addressId) || null;
      if (mode === "checkout" && chosen) {
        setSelectedId(chosen._id);
        onSelectAddress?.(chosen);
      }
      toast.success("Default address updated");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not update default address",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (addressId) => {
    setBusyId(addressId);
    try {
      const res = await addressService.deleteAddress(addressId);
      const next = res.addresses || [];
      setAddresses(next);
      if (selectedId === addressId) {
        const def = next.find((a) => a.isDefault) || next[0] || null;
        setSelectedId(def?._id || null);
        onSelectAddress?.(def);
      }
      if (next.length === 0 && mode === "checkout") setShowForm(true);
      toast.success("Address removed");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not remove address");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="vCard" id="delivery-section">
      <div className="vCardHead">
        <div>
          <p className="vEyebrow">
            {mode === "checkout" ? "Step 1 · Shipping" : "Saved Locations"}
          </p>
          <h2>
            {mode === "checkout"
              ? "Delivery Address"
              : "Saved Delivery Addresses"}
          </h2>
        </div>
        {!showForm && (
          <button type="button" className="vOutlineBtn" onClick={openNewForm}>
            <LuPlus /> Add New Address
          </button>
        )}
      </div>

      {loading ? (
        <div className="vSkeletonStack">
          <div className="vSkeletonBox" />
          <div className="vSkeletonBox" />
        </div>
      ) : (
        <>
          {!showForm && addresses.length === 0 && mode === "profile" && (
            <div className="vEmptyInline">
              <LuMapPin />
              <p>You have no saved delivery addresses yet.</p>
              <button
                type="button"
                className="vSaveAddrBtn"
                onClick={openNewForm}
              >
                <LuPlus /> Add your first address
              </button>
            </div>
          )}

          {addresses.length > 0 && !showForm && (
            <div className="addressList">
              {addresses.map((addr) => {
                const active = mode === "checkout" && selectedId === addr._id;
                const isBusy = busyId === addr._id;
                return (
                  <div
                    key={addr._id}
                    role={mode === "checkout" ? "button" : undefined}
                    tabIndex={mode === "checkout" ? 0 : undefined}
                    onClick={
                      mode === "checkout" ? () => selectCard(addr) : undefined
                    }
                    onKeyDown={
                      mode === "checkout"
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              selectCard(addr);
                            }
                          }
                        : undefined
                    }
                    className={`addressCard ${active ? "selected" : ""} ${mode === "profile" ? "profileCard" : ""}`}
                  >
                    {mode === "checkout" && (
                      <div className="addressRadio">
                        {active && <span />}
                      </div>
                    )}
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
                      {!addr.isDefault && (
                        <button
                          type="button"
                          className="setDefaultBtn"
                          title="Set as default"
                          aria-label="Set as default address"
                          disabled={isBusy}
                          onClick={() => handleSetDefault(addr._id)}
                        >
                          <LuStar />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Edit address"
                        disabled={isBusy}
                        onClick={() => openEditForm(addr)}
                      >
                        <LuPencil />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete address"
                        disabled={isBusy}
                        onClick={() => handleDelete(addr._id)}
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
                {(addresses.length > 0 || mode === "profile") && (
                  <div className="addressFormHeader">
                    <h3>
                      {editingId
                        ? "Edit Delivery Address"
                        : "Add New Delivery Address"}
                    </h3>
                    {(addresses.length > 0 || mode === "profile") && (
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setShowForm(false);
                          setEditingId(null);
                          setErrors({});
                        }}
                      >
                        {mode === "checkout" ? "Use saved address" : "Cancel"}
                      </button>
                    )}
                  </div>
                )}

                {activeAttempted && Object.keys(activeErrors).length > 0 && (
                  <div className="vErrorBanner">
                    <LuTriangleAlert />
                    <div>
                      <strong>Please complete required delivery details</strong>
                      <p>
                        Missing or invalid:{" "}
                        {Object.keys(activeErrors)
                          .map((k) => FIELD_LABELS[k])
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                )}

                <div
                  className="vLabelChips"
                  role="group"
                  aria-label="Address type"
                >
                  {["Home", "Office", "Other"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={formData.label === tag ? "active" : ""}
                      onClick={() => setFormData((d) => ({ ...d, label: tag }))}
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
                      error={activeErrors.firstName}
                    />
                    <FormField
                      name="lastName"
                      value={formData.lastName}
                      onChange={onChange}
                      error={activeErrors.lastName}
                    />
                  </div>
                  <FormField
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={onChange}
                    error={activeErrors.email}
                  />
                  <FormField
                    name="street"
                    value={formData.street}
                    onChange={onChange}
                    error={activeErrors.street}
                  />
                  <div className="vFormRow2">
                    <FormField
                      name="city"
                      value={formData.city}
                      onChange={onChange}
                      error={activeErrors.city}
                    />
                    <FormField
                      name="state"
                      value={formData.state}
                      onChange={onChange}
                      error={activeErrors.state}
                    />
                  </div>
                  <div className="vFormRow2">
                    <FormField
                      name="pinCode"
                      value={formData.pinCode}
                      onChange={onChange}
                      error={activeErrors.pinCode}
                    />
                    <FormField
                      name="country"
                      value={formData.country}
                      onChange={onChange}
                      error={activeErrors.country}
                    />
                  </div>
                  <FormField
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={onChange}
                    error={activeErrors.phone}
                    placeholder="10-digit mobile number"
                  />
                </div>

                {user && (
                  <div className="vFormFooter">
                    {addresses.length > 0 || mode === "profile" ? (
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
                          disabled={saving}
                          onClick={handleSave}
                        >
                          {saving
                            ? "Saving..."
                            : editingId
                              ? "Update Address"
                              : mode === "checkout"
                                ? "Save & Use Address"
                                : "Save Address"}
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
  );
}
