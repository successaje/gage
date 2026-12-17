// Networks the app can talk to. Facts (chain ids, RPC endpoints) come from
// docs/research.md.

export type NetworkId = "local" | "onyx" | "mainnet";

export interface Network {
  id: NetworkId;
  name: string;
  chainId: string;
  rpc: string;
  /** gnoweb base URL, for links to on-chain source. */
  gnoweb: string;
  /** Registry realm path, or "" when Gage is not deployed there. */
  registry: string;
  /** Seconds per block, used only for time estimates. */
  blockSeconds: number;
  testnet: boolean;
  /** False for networks that are listed but cannot be selected yet. */
  enabled: boolean;
  note?: string;
}

export const NETWORKS: Record<NetworkId, Network> = {
  local: {
    id: "local",
    name: "Local (gnodev)",
    chainId: "dev",
    rpc: process.env.NEXT_PUBLIC_RPC_LOCAL || "http://127.0.0.1:26657",
    gnoweb: "http://127.0.0.1:8888",
    registry: process.env.NEXT_PUBLIC_REGISTRY_LOCAL || "gno.land/r/gage/gage",
    blockSeconds: 1,
    testnet: true,
    enabled: true,
  },
  onyx: {
    id: "onyx",
    name: "Onyx testnet",
    chainId: "onyx-1",
    rpc: "https://rpc.onyx.testnets.gno.land:443",
    gnoweb: "https://onyx.testnets.gno.land",
    registry:
      process.env.NEXT_PUBLIC_REGISTRY_ONYX ||
      "gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage",
    blockSeconds: 5,
    testnet: true,
    enabled: true,
  },
  mainnet: {
    id: "mainnet",
    name: "Gno.land mainnet",
    chainId: "gnoland-1",
    rpc: "https://rpc.gno.land:443",
    gnoweb: "https://gno.land",
    registry:
      process.env.NEXT_PUBLIC_REGISTRY_MAINNET ||
      "gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage",
    blockSeconds: 4,
    testnet: false,
    enabled: false,
    note: "Submitted on mainnet; available once a package approver enables the realm.",
  },
};

export const DEFAULT_NETWORK: NetworkId =
  process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "onyx" ? "onyx" : "local";

/** "gno.land/r/gage/gage" -> "/r/gage/gage" */
export function realmUrlPath(pkgPath: string): string {
  const i = pkgPath.indexOf("/");
  return i < 0 ? "/" + pkgPath : pkgPath.slice(i);
}

export function gnowebUrl(net: Network, pkgPath: string, suffix = ""): string {
  return net.gnoweb + realmUrlPath(pkgPath) + suffix;
}
