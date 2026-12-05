import { AlertTriangle, Info } from "lucide-react";
import type { SourceFile } from "@/lib/gno/registry";

export interface Signal {
  level: "info" | "warn";
  text: string;
}

/**
 * Things a reader should notice in a claim's source before trusting it.
 * These are plain text checks, not proofs: they point at lines worth reading.
 */
export function sourceSignals(
  files: SourceFile[],
  registryPath: string,
  panicsPass: boolean,
): Signal[] {
  const src = files.map((f) => f.body).join("\n");
  const out: Signal[] = [];
  const imports = [...src.matchAll(/"((?:gno\.land\/|chain|time|math\/rand)[^"]*)"/g)].map(
    (m) => m[1]!,
  );

  if (panicsPass)
    out.push({
      level: "warn",
      text: "This claim opted out of panics-count-as-breaks. An input that makes the check panic does not win the pot.",
    });
  if (
    imports.some(
      (i) =>
        i === "chain/runtime" ||
        i === "time" ||
        i === "math/rand" ||
        i.startsWith("chain/runtime/"),
    )
  )
    out.push({
      level: "warn",
      text: "The source imports chain state, time or randomness. The check may answer differently when you reveal than when you tried it.",
    });
  const crossing = [...src.matchAll(/func\s+([A-Z]\w*)\s*\(\s*cur\s+realm/g)].map((m) => m[1]!);
  if (crossing.length > 0)
    out.push({
      level: "warn",
      text: `The claim realm has functions that can change its own state after deployment (${crossing.join(", ")}). Check whether the check reads that state.`,
    });
  const realms = imports.filter((i) => i.startsWith("gno.land/r/") && i !== registryPath);
  if (realms.length > 0)
    out.push({
      level: "warn",
      text: `The check calls into another realm (${realms.join(", ")}). A panic raised there aborts the reveal instead of counting as a break, and that realm's state can change.`,
    });
  if (!/NewClaim\s*\(/.test(src))
    out.push({
      level: "warn",
      text: "Could not find the gage.NewClaim call in this realm's files. Read the source carefully.",
    });
  if (out.length === 0)
    out.push({
      level: "info",
      text: "No state, time, randomness or other realms are involved, as far as a text scan can tell. The check should behave the same every time. Still read it: a claim can be trivially true.",
    });
  return out;
}

export function Signals({ signals }: { signals: Signal[] }) {
  return (
    <ul className="space-y-2">
      {signals.map((s) => (
        <li key={s.text} className="flex gap-2.5 rounded-md border border-border bg-bg p-3 text-sm">
          {s.level === "warn" ? (
            <AlertTriangle
              size={16}
              className="mt-0.5 shrink-0 text-expiring-ink"
              aria-label="Warning"
            />
          ) : (
            <Info size={16} className="mt-0.5 shrink-0 text-muted" aria-label="Note" />
          )}
          <span className="text-muted">{s.text}</span>
        </li>
      ))}
    </ul>
  );
}
