type Params = Record<string, unknown>;
type W = { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; dataLayer?: unknown[] };

/**
 * Send one event to GA4 and, when `meta` is given, to the Meta Pixel too.
 * No-ops when a tag isn't loaded (local dev, ad blockers), so callers never need to guard.
 * Never pass names, emails or phone numbers here.
 */
export function track(event: string, params: Params = {}, meta?: { name: string; custom?: boolean; params?: Params }) {
  if (typeof window === "undefined") return;
  const w = window as unknown as W;
  // Queue via dataLayer even if gtag.js hasn't loaded yet (gtag only reads Arguments objects, hence `arguments`).
  if (!w.gtag) { w.dataLayer = w.dataLayer || []; w.gtag = function () { w.dataLayer!.push(arguments); }; }
  w.gtag("event", event, params);
  if (meta) w.fbq?.(meta.custom ? "trackCustom" : "track", meta.name, meta.params ?? params);
}
