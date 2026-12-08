"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Fires one analytics event when the page mounts (e.g. view_item on a sell post). */
export default function TrackView({ event }: { event: Parameters<typeof track> }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => track(...event), []);
  return null;
}
