"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useStore } from "@/lib/store";

/** The store lives in localStorage, so render nothing until the browser copy is loaded. */
export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}

export function Hydrated({ children }: { children: ReactNode }) {
  const ok = useHydrated();
  if (!ok) return <div className="grid min-h-dvh place-items-center text-sm text-ink-3">Loading…</div>;
  return <>{children}</>;
}
