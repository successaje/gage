"use client";

/**
 * A script that runs while the HTML is parsed, before first paint. On the
 * client it is rendered as inert text so React does not warn about script
 * tags (see the Next.js guide "Preventing flash before hydration").
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
