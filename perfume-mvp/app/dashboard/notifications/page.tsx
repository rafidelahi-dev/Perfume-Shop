"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Star } from "lucide-react";
import { unreadKey } from "@/components/NotificationBell";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { fetchNotifications, markRead } from "@/lib/queries/notifications";

export default function NotificationsPage() {
  const userId = useSessionUserId();
  const qc = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ["notifications", userId],
    queryFn: fetchNotifications,
    enabled: !!userId,
    refetchOnMount: "always",
    refetchInterval: 30_000, // anything arriving while the page is open shows up and gets read
  });

  // Opening the page reads them. The list keeps its "New" marks until the next visit.
  useEffect(() => {
    if (!userId || !data?.some((n) => !n.read_at)) return;
    markRead(data[0].created_at)
      .then(() => qc.invalidateQueries({ queryKey: unreadKey(userId) }))
      .catch(() => {}); // stays unread, tried again next visit
  }, [data, userId, qc]);

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="mb-4 font-serif text-3xl font-semibold text-[#1a1a1a]">Notifications</h1>
      {error ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Could not load notifications. Refresh to try again.</p>
      ) : !data ? (
        <div className="h-24 animate-pulse rounded-2xl bg-black/5" aria-busy="true" />
      ) : data.length === 0 ? (
        <p className="rounded-2xl border border-black/5 bg-white p-6 text-sm text-gray-600">Nothing yet. Reviews and buyer notes show up here.</p>
      ) : (
        <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white">
          {data.map((n) => {
            const Icon = n.kind === "review" ? Star : MessageCircle;
            return (
              <li key={n.id}>
                {/* plain <a>: a full load makes the #reviews tab open */}
                <a href={n.href} className={`flex gap-3 p-4 hover:bg-gray-50 ${n.read_at ? "" : "bg-[#fffaf0]"}`}>
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#8a6d00]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm text-[#1a1a1a]">{n.body}</span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {new Date(n.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </span>
                  </span>
                  {!n.read_at && <span className="h-fit rounded-full bg-red-600 px-2 text-xs font-semibold text-white">New</span>}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
