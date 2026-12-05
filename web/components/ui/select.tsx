"use client";

import * as S from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: NoInfer<T>) => void;
  options: { value: NoInfer<T>; label: string; disabled?: boolean }[];
  /** Accessible name. */
  label: string;
  className?: string;
}) {
  return (
    <S.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <S.Trigger
        aria-label={label}
        className={cn(
          "inline-flex h-10 items-center justify-between gap-2 rounded-md border border-border-strong bg-bg px-3 text-sm",
          "hover:border-muted focus:border-ember pointer-coarse:h-11",
          className,
        )}
      >
        <S.Value />
        <S.Icon>
          <ChevronDown size={16} className="text-muted" aria-hidden="true" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-border-strong bg-surface-1 p-1 shadow-card"
        >
          <S.Viewport>
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="flex h-9 cursor-default select-none items-center justify-between gap-6 rounded-sm px-2.5 text-sm outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-surface-2 pointer-coarse:h-11"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator>
                  <Check size={14} className="text-ember-ink" aria-hidden="true" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
