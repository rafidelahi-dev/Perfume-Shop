"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Flag, Heart, MessageCircle, Facebook } from "lucide-react";
import { toast } from "sonner";
import { useAuthProfile } from "@/lib/hooks/useAuthProfile";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { isFollowingSeller, reportListing, setFollowSeller } from "@/lib/queries/engagement";
import { track } from "@/lib/analytics";

type Props = {
  variant: "share" | "follow" | "report" | "note";
  listingId: string;
  sellerId: string;
  url: string;
  shareText: string;
  returnTo: string;
};

const btn =
  "inline-flex min-h-[44px] items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm font-medium text-[#1a1a1a] transition hover:border-[#d4af37] hover:bg-[#fffaf0] disabled:opacity-60";

export default function ListingActions({ variant, listingId, sellerId, url, shareText, returnTo }: Props) {
  const { isAuthenticated } = useAuthProfile();
  const userId = useSessionUserId();
  const [copied, setCopied] = useState(false);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const isOwnListing = !!userId && userId === sellerId;

  useEffect(() => {
    if (!isAuthenticated || isOwnListing) return;
    let live = true;
    isFollowingSeller(sellerId)
      .then((v) => live && setFollowing(v))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isAuthenticated, isOwnListing, sellerId]);

  const shared = (method: string) => track("share", { method, content_type: "listing", item_id: listingId }, { name: "Share", custom: true, params: { method } });

  async function copyLink() {
    shared("copy_link");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  async function toggleFollow() {
    setBusy(true);
    try {
      await setFollowSeller(sellerId, !following);
      if (!following) track("follow_seller", {}, { name: "FollowSeller", custom: true });
      setFollowing(!following);
      toast.success(following ? "Unfollowed." : "Following. New posts show in your dashboard.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update follow.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReport() {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await reportListing(listingId, reason);
      toast.success("Report sent. Our team will review this post.");
      setReporting(false);
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send the report.");
    } finally {
      setBusy(false);
    }
  }

  async function sendNote() {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/notes-to-seller", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId, note: reason }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Could not send your note.");
      toast.success("Sent. The seller will see it in their notifications.");
      setReporting(false);
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send your note.");
    } finally {
      setBusy(false);
    }
  }

  const encoded = encodeURIComponent(url);
  const login = (path: string) => `${path}?next=${encodeURIComponent(returnTo)}`;

  const icon =
    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white text-gray-600 transition hover:border-[#d4af37] hover:bg-[#fffaf0]";

  if (variant === "share")
    return (
      <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Share this post">
        <a className={icon} onClick={() => shared("whatsapp")} target="_blank" rel="noreferrer" title="Share on WhatsApp" aria-label="Share on WhatsApp"
          href={`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${url}`)}`}>
          <MessageCircle className="h-4 w-4 text-green-600" aria-hidden="true" />
        </a>
        <a className={icon} onClick={() => shared("facebook")} target="_blank" rel="noreferrer" title="Share on Facebook" aria-label="Share on Facebook"
          href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`}>
          <Facebook className="h-4 w-4 text-blue-700" aria-hidden="true" />
        </a>
        <button type="button" className={icon} onClick={copyLink} title="Copy link" aria-label="Copy link">
          {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
    );

  if (isOwnListing) return null;

  if (variant === "follow") {
    const cls = "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-black/10 px-3 text-xs font-medium text-[#1a1a1a] transition hover:border-[#d4af37] hover:bg-[#fffaf0] disabled:opacity-60";
    const heart = <Heart className={`h-3.5 w-3.5 ${following ? "fill-[#d4af37] text-[#d4af37]" : ""}`} aria-hidden="true" />;
    return isAuthenticated ? (
      <button type="button" className={cls} onClick={toggleFollow} disabled={busy} aria-pressed={following}>{heart}{following ? "Following" : "Follow"}</button>
    ) : (
      <Link className={cls} href={login("/login")}>{heart} Follow</Link>
    );
  }

  if (variant === "note") {
    const cls = "mt-2 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#8a6512] hover:underline";
    const label = <><MessageCircle className="h-4 w-4" aria-hidden="true" /> Send the seller a note</>;
    if (!isAuthenticated) return <Link className={cls} href={login("/login")}>{label}</Link>;
    return (
      <div>
        <button type="button" className={cls} onClick={() => setReporting((v) => !v)} aria-expanded={reporting}>{label}</button>
        {reporting && (
          <div className="mt-1 rounded-2xl border border-black/10 p-3">
            <button type="button" onClick={() => setReason("Your WhatsApp number is not working. Can you check it?")}
              className="mb-2 min-h-[36px] rounded-full border border-black/10 px-3 text-xs hover:border-[#d4af37] hover:bg-[#fffaf0]">Number not working</button>
            <textarea aria-label="Note to the seller" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3}
              placeholder="Only the seller sees this, with your username."
              className="w-full rounded-xl border border-black/10 bg-white p-3 text-sm outline-none focus:border-[#d4af37]" />
            <button type="button" onClick={sendNote} disabled={busy || !reason.trim()}
              className="mt-2 min-h-[40px] rounded-full bg-[#1a1a1a] px-4 text-sm font-medium text-white disabled:opacity-50">Send note</button>
          </div>
        )}
      </div>
    );
  }

  const reportCls = "inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-600";
  return (
    <div className="relative">
      {isAuthenticated ? (
        <button type="button" className={reportCls} onClick={() => setReporting((v) => !v)} aria-expanded={reporting}>
          <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report
        </button>
      ) : (
        <Link className={reportCls} href={login("/login")}><Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report</Link>
      )}
      {reporting && (
        <div className="absolute bottom-full right-0 z-10 mb-2 w-72 rounded-2xl border border-red-100 bg-white p-4 shadow-xl">
          <label htmlFor="report-reason" className="block text-sm font-medium text-[#1a1a1a]">What is wrong with this post?</label>
          <textarea id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3}
            placeholder="Fake photos, wrong price, seller unreachable, already sold…"
            className="mt-2 w-full rounded-xl border border-black/10 bg-white p-3 text-sm outline-none focus:border-[#d4af37]" />
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={submitReport} disabled={busy || !reason.trim()}
              className="min-h-[40px] rounded-full bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">Send report</button>
            <button type="button" onClick={() => setReporting(false)} className="min-h-[40px] rounded-full px-3 text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
