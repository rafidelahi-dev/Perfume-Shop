type Params = Record<string, unknown>;

/** First-party copy of every event for the superadmin live feed. Anonymous per-tab id, no personal data. */
export function logEvent(event: string, params: Params = {}) {
  if (typeof window === "undefined" || window.location.pathname.startsWith("/superadmin")) return;
  // Headless/bot browsers run JS too; skip them so they never cost a server call.
  if (navigator.webdriver || /bot|crawl|spider|headless|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent)) return;
  try {
    let sid = sessionStorage.getItem("cp_sid");
    if (!sid) { sid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); sessionStorage.setItem("cp_sid", sid); }
    // Only small scalar params; anything else (objects, arrays like GA ecommerce items) is dropped.
    const meta: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(params)) if (["string", "number", "boolean"].includes(typeof v)) meta[k] = v as string | number | boolean;
    const body = JSON.stringify({ event, path: window.location.pathname, sid, meta, ref: document.referrer });
    if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) {
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  } catch { /* never break the page for analytics */ }
}
type W = { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; dataLayer?: unknown[] };

/**
 * Send one event to GA4 and, when `meta` is given, to the Meta Pixel too.
 * No-ops when a tag isn't loaded (local dev, ad blockers), so callers never need to guard.
 * Never pass names, emails or phone numbers here.
 */
export function track(event: string, params: Params = {}, meta?: { name: string; custom?: boolean; params?: Params }) {
  if (typeof window === "undefined") return;
  logEvent(event, params);
  const w = window as unknown as W;
  // Queue via dataLayer even if gtag.js hasn't loaded yet (gtag only reads Arguments objects, hence `arguments`).
  if (!w.gtag) { w.dataLayer = w.dataLayer || []; w.gtag = function () { w.dataLayer!.push(arguments); }; }
  w.gtag("event", event, params);
  if (meta) w.fbq?.(meta.custom ? "trackCustom" : "track", meta.name, meta.params ?? params);
}
