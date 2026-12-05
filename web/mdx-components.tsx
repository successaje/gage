import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { AlertTriangle, Info } from "lucide-react";

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function text(children: React.ReactNode): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(text).join("");
  if (children && typeof children === "object" && "props" in children) {
    return text((children as { props: { children?: React.ReactNode } }).props.children);
  }
  return "";
}

function Callout({
  type = "note",
  children,
}: {
  type?: "note" | "warn";
  children: React.ReactNode;
}) {
  const warn = type === "warn";
  const Icon = warn ? AlertTriangle : Info;
  return (
    <div
      role="note"
      className={`flex gap-3 rounded-md border bg-surface-1 p-4 ${warn ? "border-expiring-ink/40" : "border-border-strong"}`}
    >
      <Icon
        size={18}
        className={`mt-1 shrink-0 ${warn ? "text-expiring-ink" : "text-muted"}`}
        aria-label={warn ? "Warning" : "Note"}
      />
      <div className="min-w-0 [&>*+*]:mt-2">{children}</div>
    </div>
  );
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h2: ({ children }) => <h2 id={slug(text(children))}>{children}</h2>,
    h3: ({ children }) => <h3 id={slug(text(children))}>{children}</h3>,
    a: ({ href = "", children }) =>
      href.startsWith("/") || href.startsWith("#") ? (
        <Link href={href}>{children}</Link>
      ) : (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ),
    pre: (p) => <pre tabIndex={0} {...p} />,
    Callout,
    ...components,
  };
}
