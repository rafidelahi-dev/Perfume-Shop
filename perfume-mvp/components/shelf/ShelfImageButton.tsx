"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { L, useLang } from "@/lib/lang";

/** Saves the shelf picture. On a phone it opens the share sheet with the picture attached, otherwise it downloads. */
export default function ShelfImageButton({ username }: { username: string }) {
  const bn = useLang() === "bn";
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/shelf/${encodeURIComponent(username)}/image`);
      if (!res.ok) throw new Error("image");
      const file = new File([await res.blob()], `${username}-shelf.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: `${username}'s perfume shelf` }); return; }
        catch (e) { if ((e as Error).name === "AbortError") return; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch {
      toast.error(bn ? "ছবি বানানো গেল না। আবার চেষ্টা করুন।" : "Could not make the picture. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={save} disabled={busy} className="flex min-h-11 items-center gap-2 rounded-full border border-[#d4af37] bg-white px-4 text-sm font-medium text-[#1a1a1a] transition hover:bg-[#fbf3dc] disabled:opacity-60">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      <L en="Save as picture" bn="ছবি হিসেবে সেভ করুন" />
    </button>
  );
}
