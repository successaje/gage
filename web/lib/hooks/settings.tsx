"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_NETWORK, NETWORKS, type Network, type NetworkId } from "@/lib/gno/networks";

export type Theme = "dark" | "light";
export type Motion = "system" | "reduced";

interface Settings {
  network: Network;
  setNetwork(id: NetworkId): void;
  theme: Theme;
  setTheme(t: Theme): void;
  motion: Motion;
  setMotion(m: Motion): void;
  /** True when animations that move things should be replaced by fades. */
  reducedMotion: boolean;
}

const Ctx = createContext<Settings | null>(null);

// Settings live in localStorage. Components read them through
// useSyncExternalStore, so the server render and the first client render
// agree (both use the fallback) and the stored value applies right after.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

function useStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  return useSyncExternalStore(
    subscribe,
    () => {
      const v = localStorage.getItem(key) as T | null;
      return v && allowed.includes(v) ? v : fallback;
    },
    () => fallback,
  );
}

function write(key: string, value: string) {
  localStorage.setItem(key, value);
  notify();
}

function subscribeMotion(l: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", l);
  return () => mq.removeEventListener("change", l);
}

const NETWORK_IDS = ["local", "onyx"] as const;
const THEMES = ["dark", "light"] as const;
const MOTIONS = ["system", "reduced"] as const;

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const networkId = useStored<NetworkId>("gage.network", NETWORK_IDS, DEFAULT_NETWORK);
  const theme = useStored<Theme>("gage.theme", THEMES, "dark");
  const motion = useStored<Motion>("gage.motion", MOTIONS, "system");
  const osReduced = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const setNetwork = useCallback((id: NetworkId) => {
    if (NETWORKS[id].enabled) write("gage.network", id);
  }, []);
  const setTheme = useCallback((t: Theme) => {
    document.documentElement.dataset.theme = t;
    write("gage.theme", t);
  }, []);
  const setMotion = useCallback((m: Motion) => {
    if (m === "reduced") document.documentElement.dataset.motion = "reduced";
    else delete document.documentElement.dataset.motion;
    write("gage.motion", m);
  }, []);

  const value = useMemo<Settings>(
    () => ({
      network: NETWORKS[networkId],
      setNetwork,
      theme,
      setTheme,
      motion,
      setMotion,
      reducedMotion: motion === "reduced" || osReduced,
    }),
    [networkId, setNetwork, theme, setTheme, motion, setMotion, osReduced],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): Settings {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSettings outside SettingsProvider");
  return v;
}

export const useNetwork = () => useSettings().network;
