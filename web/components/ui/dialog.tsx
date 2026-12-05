"use client";

import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

const overlay =
  "fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out] data-[state=closed]:animate-[fade-out_100ms_ease-in]";

function Close() {
  return (
    <D.Close
      aria-label="Close"
      className="absolute right-3 top-3 grid size-9 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-text pointer-coarse:size-11"
    >
      <X size={18} aria-hidden="true" />
    </D.Close>
  );
}

/** A centred modal. Always give it a title; description is read to screen readers. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content
          aria-describedby={description ? undefined : undefined}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
            "rounded-lg border border-border-strong bg-surface-1 p-6 shadow-card",
            "data-[state=open]:animate-[rise-in_180ms_var(--ease-out)] data-[state=closed]:animate-[fade-out_100ms_ease-in]",
            className,
          )}
        >
          <D.Title className="pr-8 text-lg font-semibold">{title}</D.Title>
          {description ? (
            <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>
          ) : (
            <D.Description className="sr-only">{title}</D.Description>
          )}
          <div className="mt-5">{children}</div>
          <Close />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** A panel that slides in from the right (or up from the bottom on phones). */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = "right",
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  description?: string;
  children: React.ReactNode;
  side?: "right" | "top";
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content
          className={cn(
            "fixed z-50 overflow-y-auto border-border-strong bg-surface-1 p-6 shadow-card",
            "data-[state=open]:animate-[fade-in_180ms_ease-out] data-[state=closed]:animate-[fade-out_100ms_ease-in]",
            side === "right"
              ? "inset-y-0 right-0 w-full max-w-md border-l"
              : "inset-x-0 top-0 max-h-dvh border-b",
          )}
        >
          <D.Title className="pr-8 text-lg font-semibold">{title}</D.Title>
          {description ? (
            <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>
          ) : (
            <D.Description className="sr-only">{title}</D.Description>
          )}
          <div className="mt-5">{children}</div>
          <Close />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
