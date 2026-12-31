"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { fetchUnreadCount } from "@/lib/queries/notifications";

export const unreadKey = (userId: string) => ["notifications-unread", userId];

export default function NotificationBell() {
  const userId = useSessionUserId();
  const { data: count = 0 } = useQuery({
    queryKey: unreadKey(userId ?? ""),
    queryFn: fetchUnreadCount,
    enabled: !!userId,
    refetchInterval: 60_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: false,
  });
  if (!userId) return null;
  return (
    <Link
      href="/dashboard/notifications"
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-700 hover:bg-black/5"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-1 top-1 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-[18px] text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
