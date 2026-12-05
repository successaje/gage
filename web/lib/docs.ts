import { readFileSync } from "node:fs";
import path from "node:path";

// The docs navigation. Titles and section headings are read from the MDX
// files themselves so the sidebar and search cannot drift from the content.

const PAGES = [
  ["", "Start here"],
  ["writing-claims", "Start here"],
  ["breaking-claims", "Start here"],
  ["security", "Reference"],
  ["standing", "Reference"],
  ["badges", "Reference"],
  ["contracts", "Reference"],
  ["faq", "Reference"],
] as const;

export interface DocPage {
  href: string;
  group: string;
  title: string;
  description: string;
  headings: { id: string; text: string }[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

let cache: DocPage[] | null = null;

export function docPages(): DocPage[] {
  if (cache) return cache;
  cache = PAGES.map(([dir, group]) => {
    const file = path.join(process.cwd(), "app", "docs", dir, "page.mdx");
    const src = readFileSync(file, "utf8");
    const title = /title:\s*"([^"]+)"/.exec(src)?.[1] ?? dir;
    const description = /description:\s*"([^"]+)"/.exec(src)?.[1] ?? "";
    // Headings inside code fences are not headings.
    const body = src.replace(/```[\s\S]*?```/g, "");
    const headings = [...body.matchAll(/^## (.+)$/gm)].map((m) => {
      const t = m[1]!.replace(/[`*_]/g, "").trim();
      return { id: slug(t), text: t };
    });
    return { href: dir ? `/docs/${dir}` : "/docs", group, title, description, headings };
  });
  return cache;
}
