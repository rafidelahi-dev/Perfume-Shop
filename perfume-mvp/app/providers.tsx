"use client";

import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Toaster } from "sonner";
import { ensureProfile } from "@/lib/ensureProfile";

// ------------------------------
// 🔁 AuthWatcher component
// ------------------------------
function AuthWatcher() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let current: string | null = null;
    // Subscribe to Supabase auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user.id ?? null;
      // SIGNED_IN also fires on every tab focus; only a different user needs work.
      if (next === current) return;
      const first = event === "INITIAL_SESSION";
      const hadUser = current !== null;
      current = next;
      if (!next) {
        queryClient.clear(); // Clears all cached queries + mutations
        return;
      }
      if (hadUser) queryClient.clear(); // never show one account's data to another
      // Supabase holds its auth lock while this callback runs, so an auth call awaited
      // here would block every other one. Run it after the callback returns.
      setTimeout(async () => {
        await ensureProfile();
        if (!first) queryClient.invalidateQueries();
      }, 0);
    });

    // Cleanup subscription when component unmounts
    return () => subscription.unsubscribe();
  }, [queryClient]);

  return null;
}

// ------------------------------
// 🌐 Main Provider Wrapper
// ------------------------------
export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes
            gcTime: 60 * 60 * 1000,   // 1 hour
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={client}>
      {/* 👇 This listens to login/logout and clears cache */}
      <AuthWatcher />

      {children}

      {/* Toast notifications */}
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  );
}
