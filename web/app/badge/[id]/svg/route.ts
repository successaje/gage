import { DEFAULT_NETWORK, NETWORKS, type NetworkId } from "@/lib/gno/networks";
import { registry } from "@/lib/gno/registry";

// A stable URL for README badges. The SVG is rendered by the registry realm
// itself (Render("badge/<id>")); this route only passes it through.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const want = new URL(req.url).searchParams.get("network") as NetworkId | null;
  const net = NETWORKS[want && want in NETWORKS && NETWORKS[want].enabled ? want : DEFAULT_NETWORK];
  let svg: string;
  try {
    svg = await registry.badgeSvg(net, Number(id) || 0, AbortSignal.timeout(4000));
    if (!svg.startsWith("<svg")) throw new Error("not an svg");
  } catch {
    svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="20" role="img" aria-label="Gage: unavailable">' +
      '<rect width="128" height="20" rx="4" fill="#12151A"/>' +
      '<text x="64" y="14" fill="#8A94A3" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">gage · unavailable</text></svg>';
  }
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
