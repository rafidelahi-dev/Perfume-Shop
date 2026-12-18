import { Suspense } from "react";
import type { Metadata } from "next";
import JoinClient from "./JoinClient";

export const metadata: Metadata = {
  title: "Join Cloud PerfumeBD",
  robots: { index: false, follow: false },
};

// Static on purpose: ?next= is read in the client so crawlers can't force a server render per URL.
export default function JoinPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-10">Loading…</div>}>
      <JoinClient />
    </Suspense>
  );
}
