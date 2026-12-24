"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { timeAgo } from "@/lib/listingUtils";

type Request = {
  id: string; user_id: string | null; request_type: string; created_at: string;
  notified_at: string | null; notified_via: string | null; attempts: number; last_error: string | null;
  perfumes: { name: string; brand: string; slug: string } | null; contact: { via: string; to: string } | null;
  matches: { id: string; title: string; url: string; sure: boolean }[];
};

const small = "min-h-[36px] rounded-lg border border-gray-300 px-3 text-xs font-medium disabled:opacity-50";

export default function RequestsPage() {
  const qc = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["admin-requests"],
    queryFn: async () => {
      const r = await fetch("/api/admin/requests");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load");
      return d.requests as Request[];
    },
  });
  const act = useMutation({
    mutationFn: async (body: { id: string; listingId?: string }) => {
      const r = await fetch("/api/admin/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Did not work");
      return d.via as string;
    },
    onSuccess: (via) => { toast.success(via === "manual" ? "Marked as done." : `Sent by ${via}.`); qc.invalidateQueries({ queryKey: ["admin-requests"] }); },
    onError: (e) => toast.error(e.message),
  });

  const waiting = data?.filter((r) => !r.notified_at) ?? [];
  const done = data?.filter((r) => r.notified_at) ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900">Buyer requests</h1>
      <p className="mt-2 text-sm text-gray-600">When a seller lists a requested perfume, the buyer is messaged automatically within a few minutes: by SMS if their phone is verified, otherwise by email. Use this page when a match needs your eye.</p>
      {isPending && <p className="mt-6 text-sm text-gray-600">Loading…</p>}
      {isError && <p role="alert" className="mt-6 text-sm text-red-700">Could not load the requests. <button onClick={() => refetch()} className="underline">Try again</button></p>}

      {data && (
        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-gray-900">Waiting ({waiting.length})</h2>
          {waiting.length === 0 && <p className="mt-2 text-sm text-gray-600">Nobody is waiting.</p>}
          <ul className="mt-2 divide-y divide-gray-100">
            {waiting.map((r) => (
              <li key={r.id} className="py-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{r.perfumes ? `${r.perfumes.brand} ${r.perfumes.name}` : "Deleted perfume"}{r.request_type === "decant" && " (decant)"}</p>
                    <p className="text-gray-600">{timeAgo(r.created_at)}, {r.contact ? `${r.contact.to}${r.user_id ? "" : " (guest)"}` : r.user_id ? "no verified phone or email" : "left no contact, so cannot be messaged"}</p>
                    {r.last_error && <p className="text-red-700">Last try failed: {r.last_error}</p>}
                  </div>
                  <button className={small} disabled={act.isPending} onClick={() => act.mutate({ id: r.id })}>Mark as done</button>
                </div>
                {r.matches.map((m) => (
                  <div key={m.id} className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2">
                    <span><a href={m.url} target="_blank" rel="noopener noreferrer" className="underline">{m.title}</a> <span className="text-gray-600">{m.sure ? "same perfume" : "maybe the same, please check"}</span></span>
                    {r.contact && <button className={small} disabled={act.isPending} onClick={() => act.mutate({ id: r.id, listingId: m.id })}>Tell buyer now</button>}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-gray-900">Done ({done.length})</h2>
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {done.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-3 py-2">
                <span>{r.perfumes ? `${r.perfumes.brand} ${r.perfumes.name}` : "Deleted perfume"}</span>
                <span className="text-gray-600">{r.notified_via === "manual" ? "by hand" : `by ${r.notified_via}`}, {timeAgo(r.notified_at!)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
