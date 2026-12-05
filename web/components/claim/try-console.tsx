"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Play } from "lucide-react";
import { CrackIcon, ShieldHeldIcon } from "@/components/brand/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { NotDeployedError, registry, type TryResult } from "@/lib/gno/registry";
import { RpcError } from "@/lib/gno/rpc";
import { useNetwork } from "@/lib/hooks/settings";

export type TryOutcome =
  | { kind: "result"; input: string; result: TryResult; ms: number }
  | { kind: "gas"; input: string }
  | { kind: "error"; input: string; message: string };

/**
 * Runs the claim on an input as a read-only query. It costs nothing and
 * needs no wallet. `onOutcome` lets the break panel offer the next step.
 */
export function TryConsole({
  claimId,
  inputFormat,
  input,
  onInput,
  onOutcome,
  compact,
}: {
  claimId: number;
  inputFormat?: string;
  input: string;
  onInput(v: string): void;
  onOutcome?(o: TryOutcome | null): void;
  compact?: boolean;
}) {
  const net = useNetwork();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<TryOutcome | null>(null);

  const set = (o: TryOutcome | null) => {
    setOutcome(o);
    onOutcome?.(o);
  };

  const run = async () => {
    setBusy(true);
    const started = performance.now();
    try {
      const result = await registry.try(net, claimId, input);
      set({ kind: "result", input, result, ms: Math.round(performance.now() - started) });
    } catch (e) {
      const log = e instanceof RpcError ? `${e.message} ${e.log}` : "";
      if (/out of gas|allocation limit|gas limit/i.test(log)) set({ kind: "gas", input });
      else
        set({
          kind: "error",
          input,
          message:
            e instanceof NotDeployedError
              ? e.message
              : e instanceof RpcError
                ? e.message
                : "The query failed. Check your connection and try again.",
        });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      <label htmlFor={`try-${claimId}`} className="block text-sm font-medium">
        Input
      </label>
      {inputFormat && <p className="mt-0.5 text-xs text-muted">{inputFormat}</p>}
      <Textarea
        id={`try-${claimId}`}
        value={input}
        onChange={(e) => {
          onInput(e.target.value);
          if (outcome) set(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void run();
          }
        }}
        rows={compact ? 2 : 3}
        spellCheck={false}
        className="tnum mt-2"
        placeholder="Type or paste an input"
      />
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">Free. A read-only query, no wallet needed.</p>
        <Button type="submit" variant="secondary" size="sm" loading={busy}>
          {!busy && <Play size={14} aria-hidden="true" />} Try it
        </Button>
      </div>

      <div aria-live="polite" className="mt-3 min-h-[3.25rem]">
        <AnimatePresence mode="wait">
          {outcome && (
            <motion.div
              key={
                outcome.kind + outcome.input + ("result" in outcome ? outcome.result.broken : "")
              }
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-md border border-border bg-bg p-3 text-sm"
            >
              {outcome.kind === "result" && outcome.result.broken && (
                <div className="flex gap-2.5">
                  <CrackIcon size={18} className="mt-0.5 shrink-0 text-broken-ink" />
                  <div>
                    <p className="font-medium text-broken-ink">
                      This input breaks the claim{outcome.result.panicked ? " (it panics)" : ""}.
                    </p>
                    <p className="mt-0.5 break-words text-muted">{outcome.result.reason}</p>
                  </div>
                </div>
              )}
              {outcome.kind === "result" && !outcome.result.broken && (
                <div className="flex gap-2.5">
                  <ShieldHeldIcon size={18} className="mt-0.5 shrink-0 text-held-ink" />
                  <div>
                    <p className="font-medium">The claim holds for this input.</p>
                    <p className="mt-0.5 text-muted">
                      {outcome.result.panicked
                        ? "The check panicked, but this claim does not count panics as breaks."
                        : outcome.result.reason || `Answered in ${outcome.ms} ms.`}
                    </p>
                  </div>
                </div>
              )}
              {outcome.kind === "gas" && (
                <div className="flex gap-2.5">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-expiring-ink" />
                  <div>
                    <p className="font-medium text-expiring-ink">
                      Suspicious: the check ran out of gas.
                    </p>
                    <p className="mt-0.5 text-muted">
                      An input that exhausts gas cannot be proven on chain, because the reveal
                      transaction would abort instead of paying out. This claim may be unbreakable
                      for inputs like this one.
                    </p>
                  </div>
                </div>
              )}
              {outcome.kind === "error" && (
                <p role="alert" className="text-broken-ink">
                  {outcome.message}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}
