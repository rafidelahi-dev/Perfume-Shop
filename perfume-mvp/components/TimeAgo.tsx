"use client";

import { useEffect, useState } from "react";
import { timeAgo } from "@/lib/listingUtils";

/** The page is cached, so the age is worked out again in the browser. */
export default function TimeAgo({ date, initial }: { date: string; initial: string | null }) {
  const [text, setText] = useState(initial);
  useEffect(() => setText(timeAgo(date)), [date]);
  return <>{text}</>;
}
