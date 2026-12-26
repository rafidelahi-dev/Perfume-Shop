"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import ShareButton from "@/components/ui/ShareButton";
import ShelfImageButton from "@/components/shelf/ShelfImageButton";
import { L } from "@/lib/lang";
import { qk } from "@/lib/queries/key";
import { fetchShelfSharing, setShelfSharing } from "@/lib/queries/userPerfumes";

export default function ShelfSharing({ userId }: { userId?: string | null }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: qk.shelfSharing(userId), queryFn: fetchShelfSharing, enabled: !!userId });
  const toggle = useMutation<void, Error, boolean>({
    mutationFn: setShelfSharing,
    onSettled: () => qc.invalidateQueries({ queryKey: qk.shelfSharing(userId) }),
    onError: (e) => toast.error(e.message || "Could not change sharing"),
  });
  const on = toggle.isPending ? toggle.variables : !!data?.shelf_public;
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5">
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-semibold text-[#1a1a1a]"><L en="Let others see my shelf" bn="অন্যদের আমার শেলফ দেখতে দিন" /></span>
          <span className="block text-xs text-gray-600">
            {on
              ? <L en="Anyone with the link can see it. Only the bottles, never your notes." bn="লিংক থাকলে যে কেউ দেখতে পাবে। শুধু বোতল, আপনার নোট নয়।" />
              : <L en="Only you can see it now." bn="এখন শুধু আপনি দেখতে পান।" />}
          </span>
        </span>
        <input
          type="checkbox" role="switch" checked={on} disabled={!data || toggle.isPending} onChange={(e) => toggle.mutate(e.target.checked)}
          className="h-6 w-6 shrink-0 accent-[#8a6d00]"
        />
      </label>
      {data?.shelf_public && (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <ShareButton title={`${data.display_name || data.username}'s perfume shelf`} path={`/shelf/${data.username}`} />
          <ShelfImageButton username={data.username} />
          <Link href={`/shelf/${data.username}`} className="inline-flex min-h-[44px] items-center text-sm underline hover:text-[#8a6d00]"><L en="See what others see" bn="অন্যরা যা দেখবে" /></Link>
        </div>
      )}
    </div>
  );
}
