import { Suspense } from "react";
import LoginClient from "./LoginClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log In",
  robots: { index: false, follow: false },
};

// Static on purpose: ?next= is read in the client so crawlers can't force a server render per URL.
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-10">Loading…</div>}>
      <LoginClient />
    </Suspense>
  );
}
