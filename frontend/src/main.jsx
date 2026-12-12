import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./index.css";
import { preview } from "./boutique/catalog";
import App from "./App.jsx";
import AuthContext from "./context/AuthContext.jsx";
import UserContext from "./context/UserContext.jsx";
import ShopContext from "./context/ShopContext.jsx";

// Handle automatic recovery if a newly deployed version purged previous dynamic chunks
window.addEventListener("vite:preloadError", () => {
  window.location.reload();
});

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const AuthProvider = preview ? ({ children }) => children : GoogleOAuthProvider;
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider clientId={googleClientId}>
      <BrowserRouter>
        <AuthContext>
          <UserContext>
            <ShopContext>
              <App />
            </ShopContext>
          </UserContext>
        </AuthContext>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
