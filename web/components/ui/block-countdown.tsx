"use client";

import { cn } from "@/lib/cn";
import { formatBlocks } from "@/lib/format";
import { useNetwork } from "@/lib/hooks/settings";
import { Tooltip } from "./tooltip";

/**
 * A ring that fills as blocks pass from `from` to `to`, with the remaining
 * time and blocks. The ring moves once per block.
 */
export function BlockCountdown({
  from,
  to,
  height,
  size = 36,
  label,
  tone = "ember",
  className,
}: {
  from: number;
  to: number;
  height: number;
  size?: number;
  /** What the countdown is for, e.g. "until expiry". */
  label?: string;
  tone?: "ember" | "expiring" | "held";
  className?: string;
}) {
  const net = useNetwork();
  const total = Math.max(1, to - from);
  const left = Math.max(0, to - height);
  const done = Math.min(1, Math.max(0, 1 - left / total));
  const r = (size - 5) / 2;
  const c = 2 * Math.PI * r;
  const stroke = { ember: "var(--ember)", expiring: "var(--expiring)", held: "var(--held)" }[tone];
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="2.5"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - done)}
          style={{ transition: "stroke-dashoffset 400ms cubic-bezier(0.16,1,0.3,1)" }}
        />
      </svg>
      <Tooltip
        content={`Estimated from about ${net.blockSeconds}s per block on ${net.name}. Block times vary, so treat the time as approximate; the block count is exact.`}
      >
        <span tabIndex={0} className="text-sm">
          <span className="tnum">{left === 0 ? "now" : formatBlocks(left, net.blockSeconds)}</span>
          {label && <span className="text-muted"> {label}</span>}
        </span>
      </Tooltip>
    </div>
  );
}

/** Text-only variant: "~2h 10m · 1,560 blocks" with the basis in a tooltip. */
export function BlockSpan({ blocks, className }: { blocks: number; className?: string }) {
  const net = useNetwork();
  return (
    <Tooltip
      content={`Estimated from about ${net.blockSeconds}s per block on ${net.name}. The block count is exact; the time is approximate.`}
    >
      <span tabIndex={0} className={cn("tnum whitespace-nowrap", className)}>
        {formatBlocks(blocks, net.blockSeconds)}
      </span>
    </Tooltip>
  );
}
