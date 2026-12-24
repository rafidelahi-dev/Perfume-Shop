"use client";

import PasswordInput from "@/components/auth/PasswordInput";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell, { AuthError, GoogleButton, OrDivider, authInput, authLabel, authPrimary } from "@/components/auth/AuthShell";
import { supabase } from "@/lib/supabaseClient";
import { normalizeBdPhone, isValidBdPhone } from "@/lib/queries/client/auth";
import { withTimeout } from "@/lib/queries/auth";
import { fireCompleteRegistration } from "@/lib/trackRegistration";
import { logEvent } from "@/lib/analytics";
import { friendlyAuthError, isStrongPassword } from "@/lib/passwordRules";
import PasswordChecklist from "@/components/auth/PasswordChecklist";
import { useNextPath } from "@/lib/useNextPath";

type Mode = "phone" | "email";

/**
 * Sign up with Google, or a phone/email plus password. The phone/email is
 * verified with a one-time code before the account is usable, then the
 * password is what they log in with from then on.
 */
export default function SignupClient() {
  const nextPath = useNextPath("/dashboard");
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"form" | "code">("form");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    withTimeout(
      supabase.auth.getSession(),
      4000,
      { data: { session: null } } as Awaited<ReturnType<typeof supabase.auth.getSession>>
    ).then(({ data: { session } }) => {
      if (session) router.replace(nextPath);
    });
  }, [nextPath, router]);

  const target = mode === "phone" ? normalizeBdPhone(phone) : email.trim();

  async function google() {
    logEvent("signup_google_click");
    setGoogleBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` },
    });
    if (error) {
      setError(error.message);
      setGoogleBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNote(null);
    if (mode === "phone" && !isValidBdPhone(phone)) {
      setError("Enter a valid phone number (01XXXXXXXXX).");
      logEvent("signup_error", { step: "form", mode, reason: "bad_phone" });
      return;
    }
    if (!isStrongPassword(password)) {
      setError("Your password needs a lowercase letter, an uppercase letter, a number and a symbol.");
      logEvent("signup_error", { step: "form", mode, reason: "weak_password" });
      return;
    }
    logEvent("signup_submit", { mode });
    setBusy(true);
    const { error } =
      mode === "phone"
        ? await supabase.auth.signUp({ phone: target, password })
        : await supabase.auth.signUp({ email: target, password });
    setBusy(false);
    if (error) {
      setError(friendlyAuthError(error.message));
      logEvent("signup_error", { step: "form", mode, reason: error.message });
      return;
    }
    logEvent("signup_code_sent", { mode });
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } =
      mode === "phone"
        ? await supabase.auth.verifyOtp({ phone: target, token: code, type: "sms" })
        : await supabase.auth.verifyOtp({ email: target, token: code, type: "signup" });
    if (error) {
      setError(error.message);
      setBusy(false);
      logEvent("signup_error", { step: "code", mode, reason: error.message });
      return;
    }
    logEvent("signup_verified", { mode });
    fireCompleteRegistration(mode === "phone" ? { phone: target } : { email: target });
    router.replace(nextPath);
  }

  async function resend() {
    setError(null);
    setNote(null);
    const { error } =
      mode === "phone"
        ? await supabase.auth.resend({ type: "sms", phone: target })
        : await supabase.auth.resend({ type: "signup", email: target });
    if (error) setError(error.message);
    else setNote("New code sent.");
  }

  return (
    <AuthShell mode="signup" nextPath={nextPath} step={step === "form" ? 0 : 1}>
      {step === "form" ? (
        <>
          <GoogleButton onClick={google} busy={googleBusy} />
          <OrDivider />

          {/* Phone / Email switch with a sliding thumb */}
          <div className="relative mb-5 grid grid-cols-2 rounded-xl bg-[#efe8dc] p-1" role="tablist" aria-label="Sign up with">
            <span
              aria-hidden
              className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-out ${
                mode === "email" ? "translate-x-full" : ""
              }`}
            />
            {(["phone", "email"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`relative h-10 rounded-lg text-sm font-medium transition-colors ${mode === m ? "text-[#1a1a1a]" : "text-[#8a8178]"}`}
              >
                {m === "phone" ? "Phone" : "Email"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "phone" ? (
              <div>
                <label htmlFor="su-phone" className={authLabel}>
                  Phone number
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[15px] text-[#8a8178]">+88</span>
                  <input
                    id="su-phone"
                    className={`${authInput} pl-14`}
                    placeholder="01XXXXXXXXX"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="su-email" className={authLabel}>
                  Email
                </label>
                <input
                  id="su-email"
                  className={authInput}
                  placeholder="you@example.com"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            )}
            <div>
              <label htmlFor="su-password" className={authLabel}>
                Password
              </label>
              <PasswordInput
                id="su-password"
                className={authInput}
                placeholder="Create a password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {password && (
                <div className="mt-3">
                  <PasswordChecklist password={password} />
                </div>
              )}
            </div>
            <button disabled={busy || !isStrongPassword(password)} className={authPrimary} type="submit">
              {busy ? "Sending code…" : `Send code to my ${mode}`}
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-[15px] leading-relaxed text-[#3a342d]">
            We sent a 6-digit code to <strong className="break-all">{target}</strong>. Enter it to finish.
          </p>
          <input
            className={`${authInput} h-14 text-center font-serif text-3xl tracking-[0.5em]`}
            placeholder="······"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="6-digit code"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          <button disabled={busy || code.length < 6} className={authPrimary} type="submit">
            {busy ? "Checking…" : "Verify and create account"}
          </button>
          <div className="flex justify-between text-sm text-[#6f675d]">
            <button type="button" onClick={resend} className="underline-offset-4 hover:text-[#1a1a1a] hover:underline">
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("form");
                setCode("");
                setError(null);
                setNote(null);
              }}
              className="underline-offset-4 hover:text-[#1a1a1a] hover:underline"
            >
              Change {mode}
            </button>
          </div>
        </form>
      )}

      {note && <p className="mt-4 text-sm text-emerald-700">{note}</p>}
      {error && <AuthError>{error}</AuthError>}
    </AuthShell>
  );
}
