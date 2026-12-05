"use client";

import { Highlight, type PrismTheme } from "prism-react-renderer";
import { cn } from "@/lib/cn";
import { CopyButton } from "./basics";

// Colours come from the design tokens so the viewer follows the theme.
export const codeTheme: PrismTheme = {
  plain: { color: "var(--text)", backgroundColor: "transparent" },
  styles: [
    { types: ["comment"], style: { color: "var(--text-muted)", fontStyle: "italic" } },
    { types: ["keyword", "builtin"], style: { color: "var(--ember-ink)" } },
    { types: ["string", "char"], style: { color: "var(--held-ink)" } },
    { types: ["number", "boolean", "constant"], style: { color: "var(--expiring-ink)" } },
    { types: ["function"], style: { color: "var(--gold-ink)" } },
    { types: ["operator", "punctuation"], style: { color: "var(--text-muted)" } },
  ],
};

export function CodeViewer({
  code,
  language = "go",
  filename,
  maxHeight = 560,
  className,
}: {
  code: string;
  language?: string;
  filename?: string;
  maxHeight?: number;
  className?: string;
}) {
  const text = code.replace(/\n$/, "");
  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-surface-1", className)}>
      <div className="flex h-10 items-center justify-between border-b border-border px-3">
        <span className="tnum text-xs text-muted">{filename ?? language}</span>
        <CopyButton text={code} label="Copy code" />
      </div>
      <Highlight code={text} language={language} theme={codeTheme}>
        {({ tokens, getLineProps, getTokenProps }) => (
          <pre
            className="overflow-auto py-3 font-mono text-[0.8125rem] leading-6"
            style={{ maxHeight }}
            tabIndex={0}
            aria-label={filename ? `Source of ${filename}` : "Source code"}
          >
            {tokens.map((line, i) => (
              <div key={i} {...getLineProps({ line })} className="flex px-3">
                <span
                  className="mr-4 w-8 shrink-0 select-none text-right text-muted/60"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="whitespace-pre">
                  {line.map((token, k) => (
                    <span key={k} {...getTokenProps({ token })} />
                  ))}
                </span>
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    </div>
  );
}
