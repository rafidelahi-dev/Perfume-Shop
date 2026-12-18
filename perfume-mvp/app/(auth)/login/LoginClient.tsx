"use client";

import PasswordInput from "@/components/auth/PasswordInput";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { AuthError, GoogleButton, OrDivider, authInput, authLabel, authPrimary } from "@/components/auth/AuthShell";
import { supabase } from "@/lib/supabaseClient";
import { signInSmart } from "@/lib/queries/client/auth";
import { withTimeout } from "@/lib/queries/auth";
import { useNextPath } from "@/lib/useNextPath";

export default function LoginClient() {
  const nextPath = useNextPath("/dashboard");
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState<"google" | null>(null);

  // Default landing is the dashboard; admins go to the superadmin panel instead.
  // An explicit deeper destination (?next=/x) is always respected.
  async function landing(userId: string) {
    if (nextPath !== "/dashboard") return nextPath;
    const { data } = await supabase.from("profiles").select("role").eq("id", userId).single();
    return data?.role === "admin" ? "/superadmin" : nextPath;
  }

  useEffect(() => {
    withTimeout(
      supabase.auth.getSession(),
      4000,
      { data: { session: null } } as Awaited<ReturnType<typeof supabase.auth.getSession>>
    ).then(({ data: { session } }) => {
      if (session) landing(session.user.id).then((p) => router.replace(p));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextPath, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await signInSmart(identifier, password);

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    router.replace(userData.user ? await landing(userData.user.id) : nextPath);
    setLoading(false);
  }

  async function signInWithOAuth(provider: "google") {
    try {
      setOauthLoading(provider);
      setError(null);

      const redirectTo =
        typeof window !== "undefined"
          ? `${location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
          : undefined;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });

      if (error) setError(error.message);
    } finally {
      setOauthLoading(null);
    }
  }

  return (
    <AuthShell mode="login" nextPath={nextPath}>
      <GoogleButton onClick={() => signInWithOAuth("google")} busy={oauthLoading === "google"} />
      <OrDivider label="or with your phone or email" />

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="li-id" className={authLabel}>
            Phone or email
          </label>
          <input
            id="li-id"
            className={authInput}
            placeholder="01XXXXXXXXX or you@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            type="text"
            autoComplete="username"
            required
          />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="li-password" className={authLabel}>
              Password
            </label>
            <Link
              rel="nofollow"
              href={`/reset?next=${encodeURIComponent(nextPath)}`}
              className="text-sm text-[#6f675d] underline-offset-4 hover:text-[#1a1a1a] hover:underline"
            >
              Forgot it?
            </Link>
          </div>
          <PasswordInput
            id="li-password"
            className={authInput}
            placeholder="Your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button disabled={loading} className={authPrimary} type="submit">
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-b-transparent" aria-hidden />}
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>

      {error && <AuthError>{error}</AuthError>}
    </AuthShell>
  );
}
