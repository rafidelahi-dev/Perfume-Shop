"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import GuestNotify from "@/components/engagement/GuestNotify";

type Kind = "notify" | "decant";
type Props = { perfumeId: string; only?: Kind };

export default function DemandRequestButtons({ perfumeId, only }: Props) {
  const [pending, setPending] = useState<Kind | null>(null);
  const [sent, setSent] = useState<Partial<Record<Kind, string>>>({});

  const [guest, setGuest] = useState<Kind | null>(null);

  const request = useCallback(async (type: Kind, email?: string) => {
    setPending(type);
    try {
      const res = await fetch("/api/demand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ perfumeId, type, email }),
      });
      if (res.status === 401) {
        setGuest(type); // not logged in: offer an account or just an email
        return;
      }
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      const how = body.via === "sms" ? `an SMS to ${body.to}` : `an email to ${body.to}`;
      setGuest(null);
      setSent((prev) => ({ ...prev, [type]: how }));
      toast.success(`Saved. You'll get ${how} as soon as a seller lists it.`);
    } catch (e) {
      toast.error((e instanceof Error && e.message) || "Something went wrong. Please try again.");
    } finally {
      setPending(null);
    }
  }, [perfumeId]);

  // Back from login with ?ask=notify: finish the request they pressed before signing in.
  useEffect(() => {
    const ask = new URLSearchParams(window.location.search).get("ask");
    if ((ask !== "notify" && ask !== "decant") || (only && ask !== only)) return;
    window.history.replaceState(null, "", window.location.pathname);
    void (async () => request(ask))();
  }, [only, request]);

  const kinds = only ? [only] : (["notify", "decant"] as const);
  return (
    <div className="mt-4 text-center">
      <div className="flex flex-wrap justify-center gap-3">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => request(k)}
            disabled={pending !== null || k in sent}
            className={`min-h-[44px] rounded-xl border border-[#1a1a1a] px-5 text-sm disabled:opacity-50 ${
              k === "notify" ? "bg-[#1a1a1a] text-[#f8f7f3] hover:opacity-90" : "text-[#1a1a1a] hover:bg-[#1a1a1a] hover:text-[#f8f7f3]"
            }`}
          >
            {pending === k ? "Saving…" : k === "notify" ? (sent[k] ? "We'll notify you" : "Notify Me") : sent[k] ? "Decant request sent" : "Request a Decant"}
          </button>
        ))}
      </div>
      {guest && (
        <GuestNotify returnTo={`${window.location.pathname}?ask=${guest}`} busy={pending !== null} onEmail={(email) => request(guest, email)} />
      )}
      {Object.values(sent)[0] && <p role="status" className="mt-3 text-xs text-gray-500">You&apos;ll get {Object.values(sent)[0]}.</p>}
    </div>
  );
}
