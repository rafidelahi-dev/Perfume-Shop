import "server-only";

/** Any way people type a Bangladeshi mobile number -> "+8801XXXXXXXXX", or null when it isn't one. */
export function normalizeBdPhone(raw: string | null | undefined): string | null {
  const d = (raw ?? "").replace(/\D/g, "").replace(/^88(?=01)/, "");
  return /^01[3-9]\d{8}$/.test(d) ? `+88${d}` : null;
}

/** Sends one SMS. BulkSMSBD answers HTTP 200 even when it refuses, so response_code is the real result. */
export async function sendSms(number: string, message: string): Promise<void> {
  const api_key = process.env.BULKSMSBD_API_KEY;
  if (!api_key) throw new Error("SMS service is not set up.");
  const res = await fetch("https://bulksmsbd.net/api/smsapi", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ api_key, senderid: process.env.BULKSMSBD_SENDER_ID || "Random", number, message }).toString(),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  const code = /"response_code"\s*:\s*"?(\d+)/.exec(text)?.[1];
  if (!res.ok || code !== "202") throw new Error(`SMS refused (${code ?? res.status})`);
}
