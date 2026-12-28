"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { L } from "@/lib/lang";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { qk } from "@/lib/queries/key";
import { addToMyShelf, fetchMyPerfumes, sameBottle } from "@/lib/queries/userPerfumes";

export default function AddToShelf({ slug, brand, name }: { slug: string; brand: string; name: string }) {
  const userId = useSessionUserId();
  const router = useRouter();
  const qc = useQueryClient();
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  // The shelf decides the button: a catalogue link, or a hand-typed entry with the same brand and name, counts as owned.
  const shelf = useQuery({ queryKey: qk.userPerfumes(userId), queryFn: fetchMyPerfumes, enabled: !!userId });
  const owned = (shelf.data ?? []).some(
    (r) => r.perfumes?.slug === slug || (!r.perfume_id && sameBottle(r.brand, r.name, brand, name))
  );

  const add = useCallback(async () => {
    setState("saving");
    try {
      await addToMyShelf(slug);
      setState("done");
      void qc.invalidateQueries({ queryKey: qk.userPerfumes(userId) });
    } catch (e) {
      setState("idle");
      toast.error((e as { message?: string })?.message || "Could not add it. Please try again.");
    }
  }, [slug, qc, userId]);

  // Back from login with ?ask=shelf: finish what they pressed before signing in.
  useEffect(() => {
    if (!userId || new URLSearchParams(window.location.search).get("ask") !== "shelf") return;
    window.history.replaceState(null, "", window.location.pathname);
    void (async () => add())();
  }, [userId, add]);

  const look = "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d4af37] px-4 text-sm font-medium text-[#1a1a1a]";
  if (state === "done" || owned) {
    return (
      <Link href="/dashboard/perfumes" className={`${look} bg-[#fbf3dc]`}>
        <Check className="h-4 w-4" /> <L en="On your shelf. See it" bn="আপনার শেলফে আছে। দেখুন" />
      </Link>
    );
  }
  return (
    <button
      type="button" disabled={state === "saving" || userId === undefined || (!!userId && shelf.isPending)} className={`${look} bg-white hover:bg-[#fbf3dc] disabled:opacity-60`}
      onClick={() => (userId ? add() : router.push(`/login?next=${encodeURIComponent(`/fragrance/${slug}?ask=shelf`)}`))}
    >
      <Plus className="h-4 w-4" /> <L en="Add to my shelf" bn="আমার শেলফে রাখুন" />
    </button>
  );
}
