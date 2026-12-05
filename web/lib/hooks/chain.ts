"use client";

import { useSyncExternalStore } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { balance, chainStatus } from "@/lib/gno/rpc";
import { DEFAULT_NETWORK } from "@/lib/gno/networks";
import { packageSource, registry, type Claim } from "@/lib/gno/registry";
import { receipts } from "@/lib/gno/receipts";
import { useNetwork } from "./settings";

/** Latest block height, polled once per block. */
export function useHeight() {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "status"],
    queryFn: ({ signal }) => chainStatus(net, signal),
    refetchInterval: Math.max(1000, net.blockSeconds * 1000),
    staleTime: 0,
    select: (s) => s.height,
    retry: false,
  });
}

const live = (seconds: number) => ({
  staleTime: seconds * 1000,
  refetchInterval: seconds * 1000,
  placeholderData: keepPreviousData,
});

export function useStats() {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "stats"],
    queryFn: ({ signal }) => registry.stats(net, signal),
    ...live(net.blockSeconds * 3),
  });
}

export function useProtocol() {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "params"],
    queryFn: ({ signal }) => registry.params(net, signal),
    staleTime: Infinity,
  });
}

export function useClaims(state = "") {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "claims", state],
    queryFn: ({ signal }) => registry.claims(net, state, signal),
    ...live(net.blockSeconds * 4),
  });
}

/**
 * One claim. `initial` is a copy the server already read from the default
 * network; it is used for the first paint and refreshed straight away.
 */
export function useClaim(id: number, initial?: Claim | null) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "claim", id],
    queryFn: ({ signal }) => registry.claim(net, id, signal),
    enabled: Number.isInteger(id) && id > 0,
    ...live(net.blockSeconds * 2),
    initialData: initial && net.id === DEFAULT_NETWORK ? initial : undefined,
    initialDataUpdatedAt: 0,
    retry: false,
  });
}

export function useCommits(id: number) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "commits", id],
    queryFn: ({ signal }) => registry.commits(net, id, signal),
    ...live(net.blockSeconds * 3),
  });
}

export function useClaimActivity(id: number) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "claimActivity", id],
    queryFn: ({ signal }) => registry.claimActivity(net, id, signal),
    ...live(net.blockSeconds * 3),
  });
}

export function useSource(pkgPath: string | undefined) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "source", pkgPath],
    queryFn: ({ signal }) => packageSource(net, pkgPath!, signal),
    enabled: !!pkgPath,
    staleTime: Infinity, // deployed code never changes
    retry: false,
  });
}

export function useProfile(address: string | null | undefined) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "profile", address],
    queryFn: ({ signal }) => registry.profile(net, address!, signal),
    enabled: !!address,
    ...live(net.blockSeconds * 4),
  });
}

export function useBalance(address: string | null | undefined) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "balance", address],
    queryFn: ({ signal }) => balance(net, address!, signal),
    enabled: !!address,
    ...live(net.blockSeconds * 3),
  });
}

export function useActivity(limit: number) {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "activity", limit],
    queryFn: ({ signal }) => registry.activity(net, 0, limit, signal),
    ...live(net.blockSeconds * 3),
  });
}

export function useTopAuthors() {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "topAuthors"],
    queryFn: ({ signal }) => registry.topAuthors(net, signal),
    ...live(net.blockSeconds * 6),
  });
}

export function useTopBreakers() {
  const net = useNetwork();
  return useQuery({
    queryKey: [net.id, "topBreakers"],
    queryFn: ({ signal }) => registry.topBreakers(net, signal),
    ...live(net.blockSeconds * 6),
  });
}

/** Every receipt stored in this browser. */
export function useAllReceipts() {
  return useSyncExternalStore(receipts.subscribe, receipts.all, () => EMPTY);
}

/** Receipts stored in this browser for the current chain and registry. */
export function useReceipts() {
  const net = useNetwork();
  const all = useAllReceipts();
  return all.filter((r) => r.chainId === net.chainId && r.registry === net.registry);
}
const EMPTY: never[] = [];
