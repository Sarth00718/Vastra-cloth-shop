import { User } from "../models/userModel.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

const REQUIRED_ADDRESS_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "street",
  "city",
  "state",
  "pinCode",
  "phone",
];

const ADDRESS_TYPES = ["Home", "Office", "Other"];

function sanitizeAddress(body = {}) {
  const cleanedPhone = String(body.phone || "")
    .trim()
    .replace(/^(\+91|0)/, "")
    .replace(/[\s-]/g, "");
  const rawLabel = String(body.label || "Home").trim();
  const normalizedLabel =
    ADDRESS_TYPES.find((t) => t.toLowerCase() === rawLabel.toLowerCase()) ||
    rawLabel;

  return {
    label: normalizedLabel,
    firstName: String(body.firstName || "").trim(),
    lastName: String(body.lastName || "").trim(),
    email: String(body.email || "").trim(),
    street: String(body.street || "").trim(),
    city: String(body.city || "").trim(),
    state: String(body.state || "").trim(),
    pinCode: String(body.pinCode || "").trim(),
    country: String(body.country || "India").trim() || "India",
    phone: cleanedPhone,
    isDefault: Boolean(body.isDefault),
  };
}

function validateAddress(addr) {
  if (!ADDRESS_TYPES.includes(addr.label)) {
    return "Address type must be Home, Office, or Other";
  }
  for (const field of REQUIRED_ADDRESS_FIELDS) {
    if (!addr[field]) return `${field} is required`;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr.email)) {
    return "Please enter a valid email address";
  }
  if (!/^[0-9]{6}$/.test(addr.pinCode)) {
    return "Pin code must be 6 digits";
  }
  if (!/^[0-9]{10}$/.test(addr.phone)) {
    return "Phone number must be 10 digits";
  }
  return null;
}

export const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select("-password");
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.status(200).json(user);
});

export const getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select("addresses").lean();
  if (!user) return sendError(res, "User not found", 404);
  return sendSuccess(res, { addresses: user.addresses || [] });
});

export const addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return sendError(res, "User not found", 404);
  if ((user.addresses?.length || 0) >= 10) {
    return sendError(res, "You can save up to 10 addresses", 400);
  }

  const addr = sanitizeAddress(req.body);
  const error = validateAddress(addr);
  if (error) return sendError(res, error, 400);

  if (addr.isDefault || user.addresses.length === 0) {
    addr.isDefault = true;
    for (const existing of user.addresses) existing.isDefault = false;
  }

  user.addresses.push(addr);
  await user.save();

  const saved = user.addresses[user.addresses.length - 1];
  return sendSuccess(
    res,
    { addresses: user.addresses, address: saved },
    "Address saved",
    201,
  );
});

export const updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return sendError(res, "User not found", 404);

  const existing = user.addresses.id(req.params.addressId);
  if (!existing) return sendError(res, "Address not found", 404);

  const addr = sanitizeAddress({ ...existing.toObject(), ...req.body });
  const error = validateAddress(addr);
  if (error) return sendError(res, error, 400);

  if (addr.isDefault) {
    for (const item of user.addresses) item.isDefault = false;
  }

  Object.assign(existing, addr);
  if (!user.addresses.some((item) => item.isDefault) && user.addresses.length) {
    user.addresses[0].isDefault = true;
  }

  await user.save();
  return sendSuccess(
    res,
    { addresses: user.addresses, address: existing },
    "Address updated",
  );
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return sendError(res, "User not found", 404);

  const existing = user.addresses.id(req.params.addressId);
  if (!existing) return sendError(res, "Address not found", 404);

  const wasDefault = existing.isDefault;
  existing.deleteOne();

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();
  return sendSuccess(res, { addresses: user.addresses }, "Address removed");
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return sendError(res, "User not found", 404);

  const target = user.addresses.id(req.params.addressId);
  if (!target) return sendError(res, "Address not found", 404);

  for (const item of user.addresses) {
    item.isDefault = String(item._id) === String(target._id);
  }

  await user.save();
  return sendSuccess(
    res,
    { addresses: user.addresses, address: target },
    "Default address updated",
  );
});
