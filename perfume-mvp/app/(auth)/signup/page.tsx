// app/(auth)/signup/page.tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import SignupClient from "./SignupClient";

export const metadata: Metadata = {
  title: "Sign Up",
  robots: { index: false, follow: false },
};

// Static on purpose: ?next= is read in the client so crawlers can't force a server render per URL.
export default function SignupPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-10">Loading…</div>}>
      <SignupClient />
    </Suspense>
  );
}
