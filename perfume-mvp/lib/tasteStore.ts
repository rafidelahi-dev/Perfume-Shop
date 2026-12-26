"use client";

import { useSyncExternalStore } from "react";
import { cleanTaste, NO_TASTE, type Taste } from "@/lib/taste";

// --- Saved on this device only: no login, nothing leaves the browser except the anonymous events we already log.
const KEY = "taste.v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null | undefined; value: Taste } = { raw: undefined, value: NO_TASTE };

function read(): Taste {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked: taste lasts until the page closes */ }
  if (raw !== cache.raw) {
    let value = NO_TASTE;
    try { value = raw ? cleanTaste(JSON.parse(raw)) : NO_TASTE; } catch { /* corrupt value: start fresh */ }
    cache = { raw, value };
  }
  return cache.value;
}
export function saveTaste(t: Taste) {
  const value = cleanTaste(t);
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { cache = { raw: undefined, value }; }
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
}
export const useSavedTaste = (): Taste => useSyncExternalStore(subscribe, read, () => NO_TASTE);
