import InlineLoader from "./InlineLoader";
import { useContext, useEffect, useState } from "react";
import { GoogleLogin, useGoogleOAuth } from "@react-oauth/google";
import toast from "react-hot-toast";
import { authDataContext } from "../context/AuthContext";
import { userDataContext } from "../context/UserContext";

export default function GoogleSignIn({ signup = false }) {
  const { googleLoginUser } = useContext(authDataContext);
  const { getCurrentUser } = useContext(userDataContext);
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [pending, setPending] = useState(null);
  const [proof, setProof] = useState("");
  const [error, setError] = useState("");
  const password = pending?.challenge === "password";
  const sendCode = pending?.challenge === "sendCode";

  useEffect(() => {
    if (!clientId || scriptLoadedSuccessfully) return;
    const timer = setTimeout(() => setLoadTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, [clientId, scriptLoadedSuccessfully]);

  const reset = () => {
    setPending(null);
    setProof("");
    setError("");
  };

  const signIn = async (idToken, confirmation = {}) => {
    if (authLoading) return;
    setAuthLoading(true);
    setError("");
    try {
      const data = await googleLoginUser({ idToken, ...confirmation });
      if (data.challenge) {
        setPending({ idToken, challenge: data.challenge, email: data.email });
        setProof("");
        return;
      }
      reset();
      // GuestRoute handles the original destination and admin redirects.
      if (data.token && await getCurrentUser()) {
        toast.success("Signed in with Google.");
      } else {
        setError("Could not load your account. Please try signing in again.");
      }
    } catch (err) {
      if (err.response?.status === 401) reset();
      setError(err.response?.data?.message || "Google sign-in failed. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  };

  const confirm = (event) => {
    event.preventDefault();
    const confirmation = sendCode ? { sendCode: true } : password ? { password: proof } : { code: proof };
    signIn(pending.idToken, confirmation);
  };

  if (!clientId || !scriptLoadedSuccessfully) {
    return (
      <div className="text-center text-sm">
        {!clientId || loadTimedOut
          ? "Google sign-in is unavailable. Refresh the page or use email."
          : <InlineLoader>Loading Google sign-in</InlineLoader>}
      </div>
    );
  }

  return (
    <div className="text-sm" aria-busy={authLoading}>
      {pending ? (
        <form onSubmit={confirm} className="space-y-3">
          <p className="break-words">
            Confirm that you want to link this Google sign-in to {pending.email}.
            {" "}This replaces any previous Google sign-in for that Vastra account.
          </p>
          {!sendCode && (
            <label className="block">
              {password ? "Your Vastra password" : "Code sent to your Gmail inbox (valid for 10 minutes)"}
              <input
                required
                type={password ? "password" : "text"}
                autoComplete={password ? "current-password" : "one-time-code"}
                value={proof}
                onChange={(event) => setProof(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#e6dfd3] p-3"
              />
            </label>
          )}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={authLoading} className="rounded-xl bg-[#30231e] p-3 text-white disabled:opacity-60">
              {authLoading ? <InlineLoader>{sendCode ? "Sending code" : "Verifying"}</InlineLoader> : sendCode ? "Email me a code" : "Link and sign in"}
            </button>
            <button type="button" disabled={authLoading} onClick={reset}>Cancel</button>
          </div>
          {pending.challenge === "code" && (
            <button type="button" disabled={authLoading} onClick={() => signIn(pending.idToken, { sendCode: true })}>
              Send another code
            </button>
          )}
        </form>
      ) : authLoading ? (
        <div className="flex h-10 items-center justify-center">
          <InlineLoader>Signing in with Google</InlineLoader>
        </div>
      ) : (
        <div className="flex justify-center">
          <GoogleLogin
            use_fedcm_for_button
            text={signup ? "signup_with" : "continue_with"}
            shape="pill"
            onSuccess={({ credential }) => signIn(credential)}
            onError={() => setError("Google sign-in was cancelled or failed. Please try again.")}
          />
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </div>
  );
}
