import { supabase } from "@/lib/supabaseClient";

export type Notification = {
  id: string;
  kind: "review" | "note";
  body: string;
  href: string;
  read_at: string | null;
  created_at: string;
};

// RLS limits every query to the signed-in user's own rows.
export async function fetchUnreadCount(): Promise<number> {
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchNotifications(): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, body, href, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as Notification[];
}

/** upTo = newest one on screen, so something arriving meanwhile stays unread. */
export async function markRead(upTo: string): Promise<void> {
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null).lte("created_at", upTo);
  if (error) throw error;
}
