"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import * as T from "@radix-ui/react-toast";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

type Kind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: Kind;
  title: string;
  body?: string;
}

const Ctx = createContext<(t: Omit<Toast, "id">) => void>(() => {});

/** toast({ kind, title, body }) — errors stay until dismissed, others fade. */
export const useToast = () => useContext(Ctx);

const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };
const tones = { success: "text-held-ink", error: "text-broken-ink", info: "text-muted" };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    setToasts((list) => [...list.slice(-3), { ...t, id: Date.now() + Math.random() }]);
  }, []);
  const api = useMemo(() => push, [push]);
  return (
    <Ctx.Provider value={api}>
      <T.Provider swipeDirection="right">
        {children}
        {toasts.map((t) => {
          const Icon = icons[t.kind];
          return (
            <T.Root
              key={t.id}
              duration={t.kind === "error" ? 600_000 : 5000}
              onOpenChange={(open) => {
                if (!open) setToasts((list) => list.filter((x) => x.id !== t.id));
              }}
              className="flex items-start gap-3 rounded-md border border-border-strong bg-surface-1 p-3.5 shadow-card data-[state=open]:animate-[rise-in_180ms_var(--ease-out)] data-[state=closed]:animate-[fade-out_120ms_ease-in]"
            >
              <Icon size={18} className={cn("mt-0.5 shrink-0", tones[t.kind])} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <T.Title className="text-sm font-medium">{t.title}</T.Title>
                {t.body && (
                  <T.Description className="mt-0.5 text-sm text-muted">{t.body}</T.Description>
                )}
              </div>
              <T.Close aria-label="Dismiss" className="rounded p-1 text-muted hover:text-text">
                <X size={14} aria-hidden="true" />
              </T.Close>
            </T.Root>
          );
        })}
        <T.Viewport className="fixed bottom-4 right-4 z-[70] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 outline-none" />
      </T.Provider>
    </Ctx.Provider>
  );
}
