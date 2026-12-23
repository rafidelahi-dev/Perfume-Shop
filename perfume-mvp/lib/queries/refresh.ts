import type { ChangedListing } from "../refreshPages";

/** Fire and forget: tells the server which cached public pages a browser write made old. */
export function refreshPages(change: { listings: ChangedListing[] | null } | { perfumeId: string } | { sellerId: string }) {
  void fetch("/api/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify("listings" in change ? { listings: change.listings ?? [] } : change),
    keepalive: JSON.stringify(change).length < 60_000, // browsers reject larger keepalive bodies
  }).catch(() => {});
}
