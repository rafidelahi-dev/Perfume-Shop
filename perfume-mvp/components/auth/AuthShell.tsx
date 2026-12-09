"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";

type Mode = "login" | "signup";

/** Shared input look for the auth forms. */
export const authInput =
  "w-full h-12 rounded-xl border border-[#e4dccd] bg-white px-4 text-[15px] text-[#1a1a1a] placeholder:text-[#a59d92] transition focus:border-[#d4af37] focus:outline-none focus:ring-4 focus:ring-[#d4af37]/15";
export const authLabel = "mb-1.5 block text-sm font-medium text-[#3a342d]";
export const authPrimary =
  "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1a1a1a] text-[15px] font-medium text-white transition hover:bg-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d4af37]/30 disabled:cursor-not-allowed disabled:bg-[#cfc7ba]";

const COPY: Record<Mode, { title: string; sub: string; switchText: string; switchLink: string; switchHref: string }> = {
  signup: {
    title: "Start selling your perfumes",
    sub: "One account is all it takes. You can post your first bottle right after.",
    switchText: "Already have an account?",
    switchLink: "Log in",
    switchHref: "/login",
  },
  login: {
    title: "Welcome back",
    sub: "Log in to manage your sell posts and collection.",
    switchText: "New here?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
};

const STEPS = ["Your account", "Confirm code", "First sell post"];

/**
 * Split layout for /login and /signup: Remotion loop (public/videos/auth.*) on one side,
 * form on the other. On phones the video is a band at the top and the form sheet overlaps it.
 */
export default function AuthShell({
  mode,
  nextPath,
  step,
  children,
}: {
  mode: Mode;
  nextPath: string;
  /** Signup only: 0 = details, 1 = code. Shows the step rail. */
  step?: 0 | 1;
  children: React.ReactNode;
}) {
  const c = COPY[mode];
  const switchHref = `${c.switchHref}?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="min-h-[100svh] bg-[#faf7f1] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative overflow-hidden bg-[#14100c] pb-6 pt-14 sm:pt-16 lg:sticky lg:top-0 lg:h-[100svh] lg:p-0">
        <AuthVideo />
        <div className="absolute inset-x-0 bottom-0 hidden h-[38%] bg-gradient-to-t from-black/85 to-transparent lg:block" />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 sm:p-5 lg:p-8">
          <Link href="/" className="flex items-center gap-2 rounded-full text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]">
            <Image src="/logo.png" alt="" width={40} height={40} className="h-8 w-8 rounded-full lg:h-10 lg:w-10" priority />
            <span className="font-serif text-lg lg:text-xl">Cloud PerfumeBD</span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white backdrop-blur hover:bg-white/20 lg:hidden"
          >
            <ChevronLeft size={16} aria-hidden />
            Home
          </Link>
        </div>

        <div className="absolute inset-x-0 bottom-0 hidden p-10 lg:block xl:p-14">
          <p className="max-w-md font-serif text-4xl leading-tight text-white xl:text-5xl">List a bottle tonight. Be found tomorrow.</p>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">
            Every sell post gets its own page, written for searches like &ldquo;Hawas Black price in Bangladesh&rdquo;. Buyers
            message you directly.
          </p>
        </div>
      </aside>

      <main className="relative -mt-7 rounded-t-[28px] bg-[#faf7f1] px-5 pb-10 pt-8 motion-safe:animate-[authRise_.7s_cubic-bezier(.2,.8,.2,1)_both] sm:px-8 lg:mt-0 lg:flex lg:flex-col lg:rounded-none lg:px-14 lg:py-8">
        <div className="hidden items-center justify-between text-sm lg:flex">
          <Link href="/" className="flex items-center gap-1 text-[#6f675d] hover:text-[#1a1a1a]">
            <ChevronLeft size={16} aria-hidden />
            Back to home
          </Link>
          <span className="text-[#6f675d]">
            {c.switchText}{" "}
            <Link href={switchHref} className="font-medium text-[#1a1a1a] underline-offset-4 hover:underline">
              {c.switchLink}
            </Link>
          </span>
        </div>

        <div className="mx-auto w-full max-w-[400px] lg:my-auto lg:py-10">
          <h1 className="font-serif text-[2.4rem] leading-[1.05] text-[#1a1a1a] sm:text-5xl">{c.title}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#6f675d]">{c.sub}</p>

          {step !== undefined && (
            <ol className="mt-6 flex items-center gap-2" aria-label="Sign-up steps">
              {STEPS.map((s, i) => {
                const state = i < step ? "done" : i === step ? "now" : "next";
                return (
                  <li key={s} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={state === "now" ? "step" : undefined}>
                    <span className={`h-1 rounded-full transition-colors duration-500 ${state === "next" ? "bg-[#e4dccd]" : "bg-[#d4af37]"}`} />
                    <span className={`truncate text-xs ${state === "next" ? "text-[#a59d92]" : "text-[#3a342d]"}`}>{s}</span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="mt-7">{children}</div>

          <p className="mt-8 text-center text-sm text-[#6f675d] lg:hidden">
            {c.switchText}{" "}
            <Link href={switchHref} className="font-medium text-[#1a1a1a] underline underline-offset-4">
              {c.switchLink}
            </Link>
          </p>
          <p className="mt-6 text-center text-xs text-[#a59d92]">
            By continuing you agree to the{" "}
            <Link href="/terms" className="underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy-policy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}

/** The video is ~250KB, so it plays on mobile data too; only reduced-motion and Save-Data get the still. */
function AuthVideo() {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setPlay(!saveData && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  return (
    // Phones: a 4:3 frame cropped to the part of the square loop where the action is. Desktop: fills the panel.
    <div className="relative aspect-[4/3] w-full lg:absolute lg:inset-0 lg:aspect-auto [&>*]:object-[50%_22%] lg:[&>*]:object-center" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/videos/auth-poster.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      {play && (
        <video
          // React doesn't reliably set the muted attribute, which blocks autoplay; force it and start playback.
          ref={(v) => {
            if (!v) return;
            v.muted = true;
            v.play().catch(() => {});
          }}
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          poster="/videos/auth-poster.jpg"
        >
          <source src="/videos/auth.mp4" type="video/mp4" />
        </video>
      )}
      {/* H.264 shifts the dark tones slightly; fade the frame's edges into the panel colour so no seam shows */}
      <div className="absolute inset-0 bg-[linear-gradient(#14100c,transparent_7%,transparent_93%,#14100c)] lg:hidden" />
    </div>
  );
}

export function GoogleButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#e4dccd] bg-white text-[15px] font-medium text-[#1a1a1a] transition hover:border-[#cfc5b3] hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d4af37]/25 disabled:opacity-60"
    >
      {busy ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#1a1a1a] border-b-transparent" aria-hidden />
      ) : (
        <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
      )}
      {busy ? "Connecting…" : "Continue with Google"}
    </button>
  );
}

export function OrDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-[#a59d92]">
      <span className="h-px flex-1 bg-[#e4dccd]" />
      {label}
      <span className="h-px flex-1 bg-[#e4dccd]" />
    </div>
  );
}

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {children}
    </p>
  );
}
