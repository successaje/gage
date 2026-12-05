"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CommitLockIcon, EmberIcon } from "@/components/brand/icons";
import { BreakRow } from "@/components/layout/break-tray";
import { Amount, CopyButton } from "@/components/ui/basics";
import { BlockSpan } from "@/components/ui/block-countdown";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { TxExplainer } from "@/components/ui/tx-explainer";
import { formatGnot, formatInt, parseGnot } from "@/lib/format";
import type { Claim } from "@/lib/gno/registry";
import { useBreakActions, usePendingBreaks } from "@/lib/hooks/breaks";
import { useBalance, useProtocol } from "@/lib/hooks/chain";
import { useWallet } from "@/lib/hooks/wallet";
import { TryConsole, type TryOutcome } from "./try-console";

const live = (c: Claim) => (c.state === "open" || c.state === "expiring") && c.height < c.expiry;

/** Try an input for free; if it breaks the claim, commit to it. */
export function BreakPanel({ claim, onBroke }: { claim: Claim; onBroke(payout: number): void }) {
  const params = useProtocol();
  const { commit } = useBreakActions();
  const { items, height } = usePendingBreaks();
  const toast = useToast();
  const [input, setInput] = useState("");
  const [outcome, setOutcome] = useState<TryOutcome | null>(null);
  const [confirm, setConfirm] = useState(false);

  const mine = items.filter(
    (i) =>
      i.receipt.claimId === claim.id &&
      (i.phase === "waiting" || i.phase === "ready" || i.phase === "unconfirmed"),
  );
  const breaks = outcome?.kind === "result" && outcome.result.broken && outcome.input === input;
  const delay = params.data?.revealDelay ?? 2;
  const window_ = params.data?.revealWindow ?? 300;

  return (
    <section aria-labelledby="break-h" className="rounded-lg border border-border bg-surface-1 p-5">
      <h2 id="break-h" className="text-base font-semibold">
        {live(claim) ? "Try it, then break it" : "Try it"}
      </h2>
      <div className="mt-4">
        <TryConsole
          claimId={claim.id}
          inputFormat={claim.inputFormat}
          input={input}
          onInput={setInput}
          onOutcome={setOutcome}
        />
      </div>

      {live(claim) && (
        <div className="mt-2 border-t border-border pt-4">
          <Button className="w-full" disabled={!breaks} onClick={() => setConfirm(true)}>
            <CommitLockIcon size={17} /> Commit to this input
          </Button>
          <p className="mt-2 text-xs text-muted">
            {breaks
              ? `Committing hides your input behind a hash. After ${delay} blocks you reveal it and, if it still breaks the claim, the pot is yours.`
              : "Find an input that breaks the claim to commit to it. Committing first stops anyone copying your input from a pending transaction."}
          </p>
        </div>
      )}
      {!live(claim) && claim.state !== "pending" && (
        <p className="mt-2 border-t border-border pt-4 text-xs text-muted">
          This claim is{" "}
          {claim.state === "broken"
            ? "already broken"
            : claim.state === "held"
              ? "settled"
              : "past its expiry"}
          , so there is no pot to win. You can still run inputs against it.
        </p>
      )}

      {mine.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-medium">Your commits on this claim</h3>
          <ul className="mt-2 space-y-2.5">
            {mine.map((i) => (
              <BreakRow
                key={i.receipt.hash}
                item={i}
                height={height}
                onRevealed={(r) => r.broke && onBroke(r.payout)}
              />
            ))}
          </ul>
        </div>
      )}

      <TxExplainer
        open={confirm}
        onOpenChange={setConfirm}
        title="Commit to your input"
        confirmLabel="Commit"
        explanation={{
          send: "A hash of your input, a random salt, your address and this claim's number. No GNOT.",
          to: "The Gage registry, which records the hash and the block.",
          get: `The right to reveal this input from ${delay} blocks after the commit, for ${formatInt(window_)} blocks.`,
          risk: "Nothing is at risk but gas. If someone else breaks the claim before you reveal, your commit is worth nothing.",
          undo: "A commit cannot be removed, but you can simply never reveal it. Your salt is saved in this browser before anything is sent; download the receipt to be safe.",
        }}
        onConfirm={async () => {
          await commit(claim.id, claim.title, input);
          setOutcome(null);
          toast({
            kind: "success",
            title: "Committed",
            body: `Reveal opens in ${delay} blocks. Your receipt is in the break tray.`,
          });
        }}
      />
    </section>
  );
}

/** Add GNOT to someone's claim. */
export function BackPanel({ claim, onStaked }: { claim: Claim; onStaked(): void }) {
  const { address, call } = useWallet();
  const params = useProtocol();
  const bal = useBalance(address);
  const [text, setText] = useState("");
  const [confirm, setConfirm] = useState(false);
  const min = params.data?.minStake ?? 1_000_000;
  const amount = parseGnot(text);
  const error =
    text === ""
      ? null
      : amount === null
        ? "Enter an amount in GNOT, for example 5 or 2.5."
        : amount < min
          ? `The minimum is ${formatGnot(min)} GNOT.`
          : bal.data !== undefined && BigInt(amount) > bal.data
            ? "That is more than your balance."
            : null;

  if (!live(claim)) return null;
  return (
    <section aria-labelledby="back-h" className="rounded-lg border border-border bg-surface-1 p-5">
      <h2 id="back-h" className="text-base font-semibold">
        Back it
      </h2>
      <p className="mt-1 text-sm text-muted">
        Add to the pot to make this claim more worth attacking. You get it all back if the claim
        holds.
      </p>
      <form
        className="mt-4 flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (amount !== null && !error) setConfirm(true);
        }}
      >
        <Field label="Amount in GNOT" error={error} className="flex-1">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              placeholder={formatGnot(min)}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="tnum"
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="secondary"
          className="mt-[1.625rem]"
          disabled={amount === null || !!error}
        >
          <EmberIcon size={16} /> Back
        </Button>
      </form>
      <TxExplainer
        open={confirm}
        onOpenChange={setConfirm}
        title="Back this claim"
        confirmLabel={`Stake ${formatGnot(amount ?? 0)} GNOT`}
        explanation={{
          send: <Amount ugnot={amount ?? 0} />,
          to: "The Gage registry realm, which holds it in this claim's pot.",
          get: "Nothing now. Your stake is returned in full when the claim is settled after its expiry.",
          risk: "If anyone breaks the claim before then, the whole pot, including your stake, goes to them.",
          undo: (
            <>
              No. It stays locked until the claim expires (
              <BlockSpan blocks={claim.expiry - claim.height} />) or is broken. The author can move
              the expiry later, never earlier.
            </>
          ),
        }}
        onConfirm={async () => {
          await call({ func: "TopUp", args: [String(claim.id)], send: amount! });
          setText("");
          onStaked();
        }}
      />
    </section>
  );
}

/** Stake (author of a pending claim), extend (author), settle (anyone). */
export function LifecyclePanel({
  claim,
  onStaked,
  onHeld,
}: {
  claim: Claim;
  onStaked(): void;
  onHeld(): void;
}) {
  const { address, call } = useWallet();
  const params = useProtocol();
  const [confirm, setConfirm] = useState<"settle" | "extend" | null>(null);
  const [blocks, setBlocks] = useState("");
  const isAuthor = address === claim.author;
  const settleable =
    (claim.state === "open" || claim.state === "expiring") &&
    claim.height >= claim.settleableAt &&
    claim.settleableAt > 0;
  const waiting =
    (claim.state === "open" || claim.state === "expiring") &&
    claim.height >= claim.expiry &&
    !settleable;
  const extra = Number(blocks);
  const extendOk = Number.isInteger(extra) && extra > 0 && extra <= (params.data?.maxDuration ?? 0);

  if (claim.state === "pending") {
    return (
      <section className="rounded-lg border border-border bg-surface-1 p-5">
        <h2 className="text-base font-semibold">Not staked yet</h2>
        <p className="mt-1 text-sm text-muted">
          {isAuthor
            ? "You registered this claim. Put GNOT behind it to open it."
            : "The author registered this claim but has not put GNOT behind it. It cannot be broken for money until they do."}
        </p>
        {isAuthor && (
          <Link
            href={`/new?resume=${claim.id}`}
            className="mt-4 inline-block text-sm font-medium text-ember-ink hover:underline"
          >
            Continue to stake
          </Link>
        )}
      </section>
    );
  }
  if (!settleable && !waiting && !(isAuthor && live(claim))) return null;

  return (
    <section className="rounded-lg border border-border bg-surface-1 p-5">
      {settleable && (
        <>
          <h2 className="text-base font-semibold">Ready to settle</h2>
          <p className="mt-1 text-sm text-muted">
            This claim reached its expiry unbroken. Settling returns every stake to its backer and
            records the claim as Held. Anyone can do it.
          </p>
          <Button className="mt-4 w-full" onClick={() => setConfirm("settle")}>
            Settle and return stakes
          </Button>
        </>
      )}
      {waiting && (
        <>
          <h2 className="text-base font-semibold">Expired, waiting on a commit</h2>
          <p className="mt-1 text-sm text-muted">
            Someone committed just before the expiry and still has time to reveal. Settling opens in{" "}
            <BlockSpan blocks={claim.settleableAt - claim.height} />.
          </p>
        </>
      )}
      {isAuthor && live(claim) && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (extendOk) setConfirm("extend");
          }}
        >
          <h2 className="text-base font-semibold">Extend the expiry</h2>
          <p className="text-sm text-muted">
            You are the author. You can keep the claim open longer, never shorter.
          </p>
          <div className="flex items-end gap-2">
            <Field
              label="Extra blocks"
              className="flex-1"
              hint={extendOk ? <BlockSpan blocks={extra} /> : undefined}
            >
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={blocks}
                  onChange={(e) => setBlocks(e.target.value)}
                  className="tnum"
                  placeholder="10000"
                />
              )}
            </Field>
            <Button
              type="submit"
              variant="secondary"
              disabled={!extendOk}
              className={extendOk ? "mb-6" : ""}
            >
              Extend
            </Button>
          </div>
        </form>
      )}

      <TxExplainer
        open={confirm === "settle"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Settle this claim"
        confirmLabel="Settle"
        explanation={{
          send: "Nothing but gas.",
          to: "The Gage registry.",
          get: `Every backer gets back exactly what they staked (${formatGnot(claim.pot)} GNOT in total). The author earns ${formatInt(claim.standing)} Standing.`,
          risk: "None. The claim can no longer be broken.",
          undo: "No, and there is nothing to undo: the claim is closed as Held.",
        }}
        onConfirm={async () => {
          await call({ func: "Settle", args: [String(claim.id)] });
          onHeld();
        }}
      />
      <TxExplainer
        open={confirm === "extend"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Extend the expiry"
        confirmLabel="Extend"
        explanation={{
          send: "Nothing but gas.",
          to: "The Gage registry.",
          get: `The claim stays open until block ${formatInt(claim.expiry + (extendOk ? extra : 0))}, and can earn more Standing.`,
          risk: "Every stake in the pot, yours and your sponsors', stays at risk for the extra time.",
          undo: "No. An expiry can only move later.",
        }}
        onConfirm={async () => {
          await call({
            func: "ExtendExpiry",
            args: [String(claim.id), String(claim.expiry + extra)],
          });
          setBlocks("");
          onStaked();
        }}
      />
    </section>
  );
}

const noSubscribe = () => () => {};

/** The site's public origin: the configured URL, or this page's own origin. */
export function useOrigin(): string {
  const here = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
  return (process.env.NEXT_PUBLIC_SITE_URL || here).replace(/\/$/, "");
}

export function badgeUrls(site: string, id: number) {
  const svg = `${site}/badge/${id}/svg`;
  const page = `${site}/claims/${id}`;
  return {
    svg,
    page,
    markdown: `[![Gage](${svg})](${page})`,
    html: `<a href="${page}"><img src="${svg}" alt="Gage claim #${id}" height="20"></a>`,
  };
}

export function BadgeSnippet({ id, compact }: { id: number; compact?: boolean }) {
  const u = badgeUrls(useOrigin(), id);
  const rows: [string, string][] = compact
    ? [["Markdown", u.markdown]]
    : [
        ["Markdown", u.markdown],
        ["HTML", u.html],
        ["Image URL", u.svg],
      ];
  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/badge/${id}/svg`}
        alt={`Gage badge for claim #${id}`}
        width={160}
        height={20}
        className="h-5 w-auto"
      />
      {rows.map(([label, value]) => (
        <div key={label}>
          <p className="text-xs text-muted">{label}</p>
          <div className="mt-1 flex items-center gap-1 rounded-md border border-border bg-bg pl-3">
            <code className="tnum min-w-0 flex-1 truncate py-2 text-xs">{value}</code>
            <CopyButton text={value} label={`Copy ${label}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
