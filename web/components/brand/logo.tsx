import { cn } from "@/lib/cn";

/**
 * The Gage mark: a gauntlet folded into a G. The bowl of the G is the hand,
 * the two notches are the gaps between fingers, and the bar that turns down
 * is the thumb. One stroke weight throughout.
 */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M24.2 10.2A10 10 0 1 0 26 16h-7.5v3.6" />
      <path d="M11.6 7v4.6M16.6 6v4.8" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("display text-[1.375rem] leading-none tracking-tight", className)}>
      Gage
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="text-ember-ink" />
      <Wordmark />
    </span>
  );
}
