"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getSession } from "@/lib/queries/auth";

/**
 * Lightweight hook to expose the current session user id.
 * Centralises the getSession + onAuthStateChange pattern so
 * we don't spin up duplicate listeners in each dashboard page.
 */
export function useSessionUserId() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const session = await getSession();
      // The listener below may have answered first; its answer is newer.
      if (!cancelled) setUserId((prev) => (prev === undefined ? session?.user?.id ?? null : prev));
    };

    void load();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!cancelled) {
          setUserId(session?.user?.id ?? null);
        }
      }
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  return userId;
}

