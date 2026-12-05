"use client";

import { useId } from "react";
import * as T from "@radix-ui/react-tabs";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

/** Tabs with an underline that slides to the active tab. */
export function Tabs<V extends string>({
  value,
  onChange,
  tabs,
  children,
  className,
  label,
}: {
  value: V;
  onChange: (v: NoInfer<V>) => void;
  tabs: { value: NoInfer<V>; label: string; count?: number }[];
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  const id = useId();
  return (
    <T.Root value={value} onValueChange={(v) => onChange(v as V)} className={className}>
      <T.List
        aria-label={label}
        className="flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]"
      >
        {tabs.map((t) => (
          <T.Trigger
            key={t.value}
            value={t.value}
            className={cn(
              "relative h-11 shrink-0 px-3 text-sm font-medium text-muted transition-colors",
              "hover:text-text data-[state=active]:text-text",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="tnum ml-1.5 text-xs text-muted">{t.count}</span>
            )}
            {value === t.value && (
              <motion.span
                layoutId={`tab-underline-${id}`}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ember"
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
          </T.Trigger>
        ))}
      </T.List>
      {children}
    </T.Root>
  );
}

export function TabPanel({
  value,
  children,
  className,
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <T.Content value={value} className={cn("pt-6 focus-visible:outline-offset-4", className)}>
      {children}
    </T.Content>
  );
}
