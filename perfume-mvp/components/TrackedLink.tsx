"use client";

import type { AnchorHTMLAttributes } from "react";
import { track } from "@/lib/analytics";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { event: Parameters<typeof track> };

/** Plain <a> that records an analytics event on click (usable from server components). */
export default function TrackedLink({ event, onClick, ...a }: Props) {
  return <a {...a} onClick={(e) => { track(...event); onClick?.(e); }} />;
}
