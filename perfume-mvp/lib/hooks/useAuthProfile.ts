// lib/hooks/useAuthProfile.ts
"use client";

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getUserProfile } from "@/lib/queries/auth";

type AuthProfile = {
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

const LOADING: AuthProfile = { loading: true, isAuthenticated: false, isAdmin: false, email: null, displayName: null, avatarUrl: null };
const SIGNED_OUT: AuthProfile = { ...LOADING, loading: false };

// One copy for the whole tab. Every page mounts its own Header, so per-component
// state meant a refetch and a flash of the skeleton on each navigation.
let state = LOADING;
let userId: string | null = null;
let profileLoaded = false;
let started = false;
const listeners = new Set<() => void>();

function set(next: AuthProfile) {
  state = next;
  listeners.forEach((l) => l());
}

async function loadProfile() {
  const forUser = userId;
  const { user, profile } = await getUserProfile();
  if (userId !== forUser) return; // signed out or switched while loading
  if (!user) {
    // getSession timed out: stop the skeleton, keep whatever we already show.
    if (state.loading) set(SIGNED_OUT);
    return;
  }
  profileLoaded = !!profile;
  set({
    loading: false,
    isAuthenticated: true,
    isAdmin: profile?.role === "admin",
    email: user.email ?? null,
    displayName: profile?.display_name || profile?.username || "User",
    avatarUrl: profile?.avatar_url || null,
  });
}

/** Call after the signed-in user edits their profile. */
export function reloadAuthProfile() {
  if (userId) void loadProfile();
}

function start() {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((event, session) => {
    const next = session?.user?.id ?? null;
    if (!next) {
      userId = null;
      profileLoaded = false;
      set(SIGNED_OUT);
      return;
    }
    if (next === userId && profileLoaded && event !== "USER_UPDATED") return;
    if (next !== userId) set(LOADING);
    userId = next;
    // Deferred: Supabase holds its auth lock while this callback runs.
    setTimeout(loadProfile, 0);
  });
  // If the auth lock hangs, no event ever arrives; don't leave the header on a skeleton.
  setTimeout(() => { if (state.loading && !userId) set(SIGNED_OUT); }, 4000);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** The signed-in user's info, updated on sign-in and sign-out. */
export function useAuthProfile(): AuthProfile {
  const value = useSyncExternalStore(subscribe, () => state, () => LOADING);
  useEffect(start, []);
  return value;
}
