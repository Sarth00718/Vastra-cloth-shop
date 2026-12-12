import InlineLoader from "../components/InlineLoader";
import React, { useState, useContext } from "react";
import Vogo from "../assets/vogo-auth.jpg";
import GoogleSignIn from "../components/GoogleSignIn";
import { useNavigate, useLocation } from "react-router-dom";
import { LuEye, LuEyeOff, LuMail, LuLock, LuArrowRight } from "react-icons/lu";
import { authDataContext } from "../context/AuthContext";
import { userDataContext } from "../context/UserContext";

import toast from "react-hot-toast";
import { motion } from "framer-motion";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginUser } = useContext(authDataContext);
  const { getCurrentUser } = useContext(userDataContext);

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);

    try {
      const data = await loginUser(email, password);
      toast.success("Welcome back! Login successful.");
      
      await getCurrentUser();

      const from = location.state?.from;
      if (data?.user?.role === 'admin') {
        navigate(from || "/admin");
      } else {
        const target = from && !from.startsWith('/admin') ? from : "/";
        navigate(target);
      }
    } catch (error) {
      console.error("Login failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#faf7f0] text-[#30231e] flex flex-col justify-between relative overflow-hidden">
      {/* Subtle Warm Ambient Accents */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#ba934b]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#30231e]/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Top Navbar Header */}
      <header className="w-full px-8 py-6 flex items-center justify-between relative z-20">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-3 cursor-pointer group"
          onClick={() => navigate("/")}
        >
          <img className="w-10 h-10 rounded-full object-cover relative" src={Vogo} alt="Vastra Logo" />
          <span className="text-2xl font-['Cormorant_Garamond',serif] font-semibold text-[#30231e] tracking-tight">
            Vastra
          </span>
        </motion.div>

        <motion.button
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          onClick={() => navigate("/signup", { state: location.state })}
          className="px-5 py-2 rounded-full border border-[#e6dfd3] bg-white hover:border-[#ba934b] hover:text-[#ba934b] text-sm font-medium text-[#30231e] transition-all duration-300"
        >
          Create Account
        </motion.button>
      </header>

      {/* Main Content Area */}
      <main className="w-full flex-1 flex flex-col items-center justify-center px-4 py-8 relative z-20">
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          {/* Main Card */}
          <div className="relative rounded-3xl bg-white border border-[#e6dfd3] p-8 md:p-10 shadow-[0_20px_50px_-15px_rgba(48,35,30,0.08)] overflow-hidden">
            {/* Gold Accent Stripe */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ba934b] via-[#d4b06a] to-[#ba934b]" />

            {/* Header Text */}
            <div className="text-center mb-8">
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-3xl font-['Cormorant_Garamond',serif] font-semibold text-[#30231e] tracking-tight"
              >
                Welcome Back
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-sm text-[#6f6058] mt-2"
              >
                Sign in to manage your orders & shopping bag
              </motion.p>
            </div>

            <GoogleSignIn />

            {/* Divider */}
            <div className="flex items-center my-6 gap-4">
              <div className="flex-1 h-px bg-[#e6dfd3]" />
              <span className="text-xs uppercase tracking-widest text-[#8c7b72] font-semibold">Or email</span>
              <div className="flex-1 h-px bg-[#e6dfd3]" />
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#30231e] tracking-wider uppercase">Email Address</label>
                <div className="relative flex items-center">
                  <LuMail className="absolute left-4 text-[#8c7b72] w-5 h-5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full py-3.5 pl-11 pr-4 rounded-2xl bg-[#faf7f0] border border-[#e6dfd3] focus:border-[#ba934b] focus:ring-2 focus:ring-[#ba934b]/20 text-sm text-[#30231e] placeholder-[#9c8c83] outline-none transition-all duration-200"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#30231e] tracking-wider uppercase">Password</label>
                </div>
                <div className="relative flex items-center">
                  <LuLock className="absolute left-4 text-[#8c7b72] w-5 h-5 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full py-3.5 pl-11 pr-12 rounded-2xl bg-[#faf7f0] border border-[#e6dfd3] focus:border-[#ba934b] focus:ring-2 focus:ring-[#ba934b]/20 text-sm text-[#30231e] placeholder-[#9c8c83] outline-none transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 text-[#8c7b72] hover:text-[#30231e] transition-colors p-1"
                  >
                    {showPassword ? <LuEyeOff className="w-4 h-4" /> : <LuEye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <motion.button
                type="submit"
                whileHover={!isLoading ? { scale: 1.01 } : {}}
                whileTap={!isLoading ? { scale: 0.99 } : {}}
                disabled={isLoading}
                className={`w-full py-3.5 px-6 rounded-2xl bg-[#30231e] hover:bg-[#44332c] text-[#faf7f0] font-semibold text-sm shadow-md shadow-[#30231e]/15 flex items-center justify-center gap-2 transition-all duration-300 mt-2 ${
                  isLoading ? "opacity-70 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                {isLoading ? (
                  <InlineLoader>Signing in</InlineLoader>
                ) : (
                  <>
                    <span>Sign In</span>
                    <LuArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </form>

            {/* Bottom Redirect Link */}
            <div className="text-center mt-8 pt-6 border-t border-[#e6dfd3]">
              <p className="text-sm text-[#6f6058]">
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/signup", { state: location.state })}
                  className="font-semibold text-[#ba934b] hover:text-[#9c7838] hover:underline transition-colors"
                >
                  Sign up now
                </button>
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="w-full py-6 text-center text-xs text-[#8c7b72] relative z-20">
        © {new Date().getFullYear()} Vastra Clothing. All rights reserved.
      </footer>
    </div>
  );
}

export default Login;
