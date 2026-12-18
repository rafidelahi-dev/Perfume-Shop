"use client";

import { useSearchParams } from "next/navigation";

/** Safe post-login destination from ?next=. Read client-side so /login, /signup and /join stay static (one cached page for every ?next= variant, which crawlers otherwise render one by one). */
export function useNextPath(fallback: string): string {
  const raw = useSearchParams().get("next");
  return raw && raw.startsWith("/") && !raw.startsWith("//") && raw !== "/" ? raw : fallback;
}
