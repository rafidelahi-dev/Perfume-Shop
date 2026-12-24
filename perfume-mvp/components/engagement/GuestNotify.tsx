"use client";

import { useId } from "react";
import Link from "next/link";
import { L } from "@/lib/lang";

/** For visitors who are not logged in: use an account, or leave an email. Never asks for a phone number. */
export default function GuestNotify({ returnTo, busy, onEmail, promise = { en: "One email when it is listed. Nothing else.", bn: "লিস্ট হলে একটি ইমেইল। আর কিছু না।" } }: {
  returnTo: string; busy: boolean; onEmail: (email: string) => void; promise?: { en: string; bn: string };
}) {
  const id = useId();
  const next = encodeURIComponent(returnTo);
  const link = "inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-black/15 bg-white px-4 text-sm font-medium text-[#1a1a1a] hover:border-[#d4af37]";
  return (
    <div className="mx-auto mt-4 max-w-sm rounded-2xl border border-black/10 bg-[#faf8f3] p-4 text-left">
      <p className="text-sm font-medium text-[#1a1a1a]"><L en="Have an account?" bn="অ্যাকাউন্ট আছে?" /></p>
      <div className="mt-2 flex gap-2">
        <Link rel="nofollow" href={`/login?next=${next}`} className={link}><L en="Log in" bn="লগ ইন" /></Link>
        <Link rel="nofollow" href={`/signup?next=${next}`} className={link}><L en="Sign up" bn="সাইন আপ" /></Link>
      </div>
      <p className="mt-1.5 text-xs text-gray-600"><L en="You'll come straight back here." bn="এরপর সরাসরি এখানেই ফিরে আসবেন।" /></p>
      <form
        className="mt-4 border-t border-black/10 pt-4"
        onSubmit={(e) => { e.preventDefault(); onEmail(String(new FormData(e.currentTarget).get("email"))); }}
      >
        <label htmlFor={id} className="text-sm font-medium text-[#1a1a1a]">
          <L en="Or just leave your email" bn="অথবা শুধু ইমেইল দিন" />
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id={id} name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"
            className="min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 text-base text-[#1a1a1a]"
          />
          <button type="submit" disabled={busy} className="min-h-[44px] shrink-0 rounded-xl bg-[#1a1a1a] px-4 text-sm font-medium text-white disabled:opacity-50">
            {busy ? <L en="Saving…" bn="সেভ হচ্ছে…" /> : <L en="Email me" bn="ইমেইল করুন" />}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-gray-600"><L {...promise} /></p>
      </form>
    </div>
  );
}
