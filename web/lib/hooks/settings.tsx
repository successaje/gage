"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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

function stored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof localStorage === "undefined") return fallback;
  const v = localStorage.getItem(key) as T | null;
  return v && allowed.includes(v) ? v : fallback;
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  // Start from the defaults so server and first client render agree, then
  // read the stored choices.
  const [networkId, setNetworkId] = useState<NetworkId>(DEFAULT_NETWORK);
  const [theme, setThemeState] = useState<Theme>("dark");
  const [motion, setMotionState] = useState<Motion>("system");
  const [osReduced, setOsReduced] = useState(false);

  useEffect(() => {
    const id = stored<NetworkId>("gage.network", ["local", "onyx"], DEFAULT_NETWORK);
    setNetworkId(id);
    setThemeState(stored<Theme>("gage.theme", ["dark", "light"], "dark"));
    setMotionState(stored<Motion>("gage.motion", ["system", "reduced"], "system"));
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduced(mq.matches);
    const on = () => setOsReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const setNetwork = useCallback((id: NetworkId) => {
    if (!NETWORKS[id].enabled) return;
    localStorage.setItem("gage.network", id);
    setNetworkId(id);
  }, []);
  const setTheme = useCallback((t: Theme) => {
    localStorage.setItem("gage.theme", t);
    document.documentElement.dataset.theme = t;
    setThemeState(t);
  }, []);
  const setMotion = useCallback((m: Motion) => {
    localStorage.setItem("gage.motion", m);
    if (m === "reduced") document.documentElement.dataset.motion = "reduced";
    else delete document.documentElement.dataset.motion;
    setMotionState(m);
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
