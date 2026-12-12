import mongoose from "mongoose";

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
  }

}, { timestamps: true, minimize: false });

userSchema.index({ googleId: 1 }, {
  unique: true,
  partialFilterExpression: { googleId: { $type: "string", $gt: "" } },
});

export const User = mongoose.model("User", userSchema);
