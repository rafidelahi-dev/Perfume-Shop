/** Meta pixel + server-side CAPI CompleteRegistration, deduped by eventId. */
export function fireCompleteRegistration(userData: { email?: string; phone?: string }) {
  const eventId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`;

  const fbq = (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq;
  fbq?.("track", "CompleteRegistration", {}, { eventID: eventId });
  // GA4 only: Meta already got CompleteRegistration above (browser + CAPI, deduped)
  (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", "sign_up", { method: userData.phone ? "phone" : "email" });

  fetch("/api/capi/complete-registration", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId,
      email: userData.email,
      phone: userData.phone,
      sourceUrl: window.location.href,
    }),
  }).catch(() => {});
}
