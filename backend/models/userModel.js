import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
  label: { type: String, enum: ['Home', 'Office', 'Other'], default: 'Home' },
  firstName: { type: String, trim: true, required: true },
  lastName: { type: String, trim: true, required: true },
  email: { type: String, trim: true, required: true },
  street: { type: String, trim: true, required: true },
  city: { type: String, trim: true, required: true },
  state: { type: String, trim: true, required: true },
  pinCode: { type: String, trim: true, required: true },
  country: { type: String, trim: true, default: 'India' },
  phone: { type: String, trim: true, required: true },
  isDefault: { type: Boolean, default: false }
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String
  },
  googleId: {
    type: String
  },
  googleLinkHash: { type: String, select: false },
  googleLinkExpires: { type: Date, select: false },
  authProviders: {
    type: [String],
    default: ['credentials']
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  cartData: {
    type: Object,
    default: {}
  },
  wishlist: {
    type: [String],
    default: []
  },
  addresses: {
    type: [addressSchema],
    default: []
  }

}, { timestamps: true, minimize: false });

userSchema.index({ googleId: 1 }, {
  unique: true,
  partialFilterExpression: { googleId: { $type: "string", $gt: "" } },
});

export const User = mongoose.model("User", userSchema);
