import { cn } from "@/lib/cn";

export type Variant = "primary" | "secondary" | "ghost" | "danger";
export type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ember text-on-accent hover:brightness-110 font-semibold",
  secondary:
    "bg-surface-2 text-text border border-border-strong hover:border-muted hover:bg-surface-1",
  ghost: "text-muted hover:text-text hover:bg-surface-2",
  danger: "bg-broken text-on-accent hover:brightness-110 font-semibold",
};

// On touch screens every size grows to at least 44px tall.
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm gap-1.5 pointer-coarse:h-11",
  md: "h-10 px-4 text-sm gap-2 pointer-coarse:h-11",
  lg: "h-12 px-6 text-base gap-2",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "inline-flex select-none items-center justify-center whitespace-nowrap rounded-md font-medium",
    "transition-[transform,filter,background-color,border-color,color] duration-150 ease-out",
    "active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );

