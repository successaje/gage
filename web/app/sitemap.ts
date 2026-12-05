import type { MetadataRoute } from "next";
import { docPages } from "@/lib/docs";
import { DEFAULT_NETWORK, NETWORKS } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";

const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ["", "/claims", "/new", "/hall", "/activity", ...docPages().map((p) => p.href)];
  let claims: string[] = [];
  try {
    const list = await registry.claims(NETWORKS[DEFAULT_NETWORK], "", AbortSignal.timeout(4000));
    claims = list.map((c) => `/claims/${c.id}`);
  } catch {
    // The chain being unreachable must not break the sitemap.
  }
  return [...fixed, ...claims].map((p) => ({ url: site + p }));
}
