// app/dashboard/layout.tsx
import type { Metadata } from "next";
import { ReactNode } from "react";
import NotificationBell from "@/components/NotificationBell";
import { DashboardSidebar } from "@/components/DashboardSidebar";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// No server auth call here: proxy.ts already guards /dashboard, and staying static keeps tab switches instant.
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex">
      <DashboardSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 min-h-screen p-4 lg:p-6 pt-20 lg:pt-6">
        <div className="hidden justify-end lg:flex"><NotificationBell /></div>
        {children}
      </main>
    </div>
  );
}
