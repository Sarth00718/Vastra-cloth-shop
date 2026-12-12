import { createHash, randomBytes } from "node:crypto";
import { sendGoogleLinkCode } from "../utils/sendEmail.js";
import { OAuth2Client } from "google-auth-library";
import { User } from "../models/userModel.js";
import bcrypt from "bcryptjs";
import validator from "validator";
import { genToken } from "../config/token.js";
import { asyncHandler } from "../middlewares/errorHandler.js";

/**
 * Helper function to format clean user object without sensitive data
 */
const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  authProviders: user.authProviders || [],
  cartData: user.cartData || {},
  wishlist: user.wishlist || [],
});

/**
 * Standard cookie configuration for authentication
 */
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});

/**
 * @desc    Register new user
 * @route   POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({
        success: false,
        message: "Name, email and password are required",
      });
  }

  const normalizedName = String(name).trim();
  const normalizedEmail = String(email).trim().toLowerCase();

  if (normalizedName.length < 2) {
    return res
      .status(400)
      .json({ success: false, message: "Name must be at least 2 characters" });
  }

  if (!validator.isEmail(normalizedEmail)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid email address" });
  }

  if (String(password).length < 6) {
    return res
      .status(400)
      .json({
        success: false,
        message: "Password must be at least 6 characters",
      });
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    if (!existingUser.password) {
      return res.status(400).json({
        success: false,
        message:
          "An account with this email was created via Google Sign-In. Please sign in with Google.",
      });
    }
    return res
      .status(400)
      .json({
        success: false,
        message: "An account with this email already exists",
      });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const role = "user";

  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    password: hashedPassword,
    authProviders: ["credentials"],
    role,
  });

  const token = await genToken(user._id);

  res.cookie("token", token, getCookieOptions());
  return res.status(201).json({
    success: true,
    message: "Account created successfully!",
    user: sanitizeUser(user),
    token,
  });
});

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res
      .status(400)
      .json({ success: false, message: "Email and password are required" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid email or password" });
  }

  if (!user.password) {
    return res.status(400).json({
      success: false,
      message:
        "This account was created via Google Sign-In. Please sign in with Google or register a password.",
    });
  }

  const isValidPassword = await bcrypt.compare(password, user.password);
  if (!isValidPassword) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid email or password" });
  }

  const token = await genToken(user._id);

  return res
    .cookie("token", token, getCookieOptions())
    .status(200)
    .json({
      success: true,
      message: "Login successful!",
      user: sanitizeUser(user),
      token,
    });
});

/**
 * @desc    Logout user & clear cookie
 * @route   GET /api/auth/logout
 */
export const logout = asyncHandler(async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
  });
  return res
    .status(200)
    .json({ success: true, message: "Logged out successfully" });
});

const google = new OAuth2Client();

async function googleProfile({ idToken, accessToken }, audience) {
  if (typeof idToken === "string" && idToken) {
    const ticket = await google.verifyIdToken({ idToken, audience });
    return ticket.getPayload();
  }
  // Keep existing access-token clients working during the rollout.
  if (typeof accessToken !== "string" || !accessToken) throw Error("Missing token");
  const info = await google.getTokenInfo(accessToken);
  if (info.aud !== audience) throw Error("Invalid client");
  const result = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + accessToken },
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error("Invalid Google account");
  return result.json();
}

const linkHash = (googleId, code) =>
  createHash("sha256").update(JSON.stringify([googleId, code])).digest("hex");

// An email match alone cannot replace an existing Google identity.
async function linkGoogleAccount(user, googleId, body, res) {
  const filter = {
    _id: user._id,
    email: user.email,
    googleId: user.googleId ?? null,
    password: user.password ?? null,
    role: user.role,
  };
  if (user.password) {
    if (typeof body.password !== "string" || !body.password) {
      res.status(202).json({ challenge: "password", email: user.email });
      return;
    }
    if (!(await bcrypt.compare(body.password, user.password))) {
      res.status(403).json({ message: "Incorrect Vastra password. Try again." });
      return;
    }
  } else if (user.role === "user" && user.email.endsWith("@gmail.com")) {
    // Only offer mailbox recovery to personal Gmail accounts without a password.
    if (body.sendCode === true) {
      const code = randomBytes(6).toString("hex").toUpperCase();
      const now = Date.now();
      const change = await User.updateOne({
        ...filter,
        $or: [
          { googleLinkExpires: null },
          { googleLinkExpires: { $lte: new Date(now + 9 * 60000) } },
        ],
      }, { $set: {
        googleLinkHash: linkHash(googleId, code),
        googleLinkExpires: new Date(now + 10 * 60000),
      } });
      if (!change.matchedCount) {
        res.status(429).json({ message: "Wait one minute before requesting another code." });
        return;
      }
      try {
        await sendGoogleLinkCode(user.email, code);
      } catch {
        await User.updateOne({ _id: user._id, googleLinkHash: linkHash(googleId, code) },
          { $unset: { googleLinkHash: 1, googleLinkExpires: 1 } });
        res.status(503).json({ message: "Could not send a verification code. Please contact Vastra support." });
        return;
      }
      res.status(202).json({ challenge: "code", email: user.email });
      return;
    }
    if (typeof body.code !== "string" || !body.code) {
      res.status(202).json({ challenge: "sendCode", email: user.email });
      return;
    }
    filter.googleLinkHash = linkHash(googleId, body.code.trim().toUpperCase());
    filter.googleLinkExpires = { $gt: new Date() };
  } else {
    res.status(403).json({
      message: "This email is linked to a different account. Use the original sign-in or contact Vastra support.",
    });
    return;
  }

  // Check the original binding and consume any code in the same write.
  const linked = await User.findOneAndUpdate(filter, {
    $set: { googleId },
    $addToSet: { authProviders: "google" },
    $unset: { googleLinkHash: 1, googleLinkExpires: 1 },
  }, { new: true });
  if (!linked) res.status(403).json({ message: "Verification failed or expired. Please try again." });
  return linked;
}

/**
 * @route   POST /api/auth/googlelogin
 */
export const googleLogin = asyncHandler(async (req, res) => {
  const audience = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!audience) return res.status(503).json({ message: "Google sign-in is unavailable." });

  let profile;
  try {
    profile = await googleProfile(req.body, audience);
    if (profile.email_verified !== true || typeof profile.email !== "string" ||
        !validator.isEmail(profile.email.trim()) || typeof profile.sub !== "string" || !profile.sub.trim()) {
      throw Error("Invalid Google account");
    }
  } catch {
    return res.status(401).json({ message: "Google verification failed. Please sign in again." });
  }

  const googleId = profile.sub;
  const email = profile.email.trim().toLowerCase();
  // Google's subject is stable even if the user's primary address changes.
  let user = await User.findOne({ googleId });
  if (!user) {
    const existing = await User.findOne({ email });
    if (existing) {
      user = await linkGoogleAccount(existing, googleId, req.body, res);
      if (!user) return;
    } else {
      user = await User.create({
        name: profile.name || "Google User",
        email,
        googleId,
        authProviders: ["google"],
        role: "user",
      });
    }
  }

  const token = await genToken(user._id);
  if (!token) return res.status(500).json({ message: "Could not start a session." });

  return res
    .cookie("token", token, getCookieOptions())
    .status(200)
    .json({
      success: true,
      message: "Google login successful!",
      user: sanitizeUser(user),
      token,
    });
});

/**
 * @desc    Get currently authenticated user
 * @route   GET /api/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  return res.status(200).json({
    success: true,
    user: sanitizeUser(user),
  });
});
