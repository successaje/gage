"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink } from "lucide-react";
import { GageIcon, SealIcon } from "@/components/brand/icons";
import { BadgeSnippet, useOrigin } from "@/components/claim/panels";
import { TryConsole } from "@/components/claim/try-console";
import { Amount, CopyButton, Skeleton } from "@/components/ui/basics";
import { BlockSpan } from "@/components/ui/block-countdown";
import { Button } from "@/components/ui/button";
import { buttonClass } from "@/components/ui/button-class";
import { CodeEditor } from "@/components/ui/code-editor";
import { CodeViewer } from "@/components/ui/code-viewer";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ChainError, PageHeader } from "@/components/ui/states";
import { TxExplainer } from "@/components/ui/tx-explainer";
import { cn } from "@/lib/cn";
import { formatGnot, formatInt, parseGnot } from "@/lib/format";
import {
  claimFile,
  claimPath,
  gagePackage,
  LIMITS,
  packageFiles,
  standingFor,
  TEMPLATES,
  validateDraft,
  type ClaimDraft,
  type TemplateId,
} from "@/lib/claims/templates";
import { gnowebUrl } from "@/lib/gno/networks";
import { NotDeployedError, registry } from "@/lib/gno/registry";
import { abciQuery, RpcError } from "@/lib/gno/rpc";
import { useBalance, useClaim, useProtocol, useSource } from "@/lib/hooks/chain";
import { useNetwork } from "@/lib/hooks/settings";
import { useWallet } from "@/lib/hooks/wallet";

const STEPS = ["Template", "Target", "Write", "Describe", "Deploy", "Test", "Stake"] as const;
const DRAFT_KEY = "gage.draft.v1";
const EXPIRY_MARGIN = 3;

const empty: ClaimDraft = {
  template: "sort",
  name: "",
  namespace: "",
  target: "",
  title: "",
  property: "",
  whatBreaks: "",
  inputFormat: "",
  check: "",
};

export default function Wizard() {
  const net = useNetwork();
  const sp = useSearchParams();
  const { address, requestConnect, deploy, call } = useWallet();
  const params = useProtocol();
  const bal = useBalance(address);

  // The wizard is rendered in the browser only (see wizard-loader.tsx), so
  // its starting point can be read straight from the URL and localStorage:
  // ?resume=<id> continues a deployed, unstaked claim; otherwise an unfinished
  // draft is restored.
  const [start] = useState(() => {
    const resume = Number(sp.get("resume"));
    if (resume > 0) return { step: 5, claimId: resume, d: empty, touched: false };
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as {
        d: ClaimDraft;
        step: number;
      } | null;
      if (saved?.d?.name !== undefined) {
        return {
          step: Math.min(saved.step ?? 0, 4),
          claimId: 0,
          d: { ...empty, ...saved.d },
          touched: true,
        };
      }
    } catch {
      /* a corrupt draft is ignored */
    }
    return { step: 0, claimId: 0, d: empty, touched: false };
  });
  const [step, setStep] = useState(start.step);
  const [raw, setD] = useState<ClaimDraft>(start.d);
  const [touchedCheck, setTouchedCheck] = useState(start.touched);
  const [claimId, setClaimId] = useState(start.claimId);
  const [done, setDone] = useState(false);
  const [confirm, setConfirm] = useState<"deploy" | "stake" | null>(null);
  const [tryInput, setTryInput] = useState("");
  const [tries, setTries] = useState({ held: false, broke: false });
  const [amountText, setAmountText] = useState("");
  const [blocksText, setBlocksText] = useState("");

  const set = (patch: Partial<ClaimDraft>) => setD((x) => ({ ...x, ...patch }));

  // The draft as the rest of the wizard sees it: the namespace defaults to
  // the connected address, and check.gno follows the template until the
  // author edits it.
  const tpl = TEMPLATES.find((t) => t.id === raw.template)!;
  const gagePkg = net.registry ? gagePackage(net.registry) : "";
  const d = useMemo<ClaimDraft>(() => {
    const namespace = raw.namespace || address || "";
    const check =
      touchedCheck || !raw.name || !raw.target || !gagePkg
        ? raw.check
        : tpl.check(raw.name, raw.target, gagePkg);
    return { ...raw, namespace, check };
  }, [raw, address, touchedCheck, tpl, gagePkg]);

  useEffect(() => {
    if (claimId === 0 && (d.name || d.target || d.check)) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ d, step }));
    }
  }, [d, step, claimId]);

  const errors = useMemo(() => validateDraft(d), [d]);
  const target = useSource(/^[a-z0-9.]+\/[pr]\/[a-z0-9_/]+$/.test(d.target) ? d.target : undefined);
  const path = claimPath(d);
  const pending = useClaim(claimId);

  const min = params.data?.minStake ?? 1_000_000;
  const minDur = params.data?.minDuration ?? 30;
  const maxDur = params.data?.maxDuration ?? 20_000_000;
  const amount = parseGnot(amountText);
  const blocks = Number(blocksText);
  const amountErr =
    amountText === ""
      ? null
      : amount === null
        ? "Enter an amount in GNOT, for example 10."
        : amount < min
          ? `The minimum stake is ${formatGnot(min)} GNOT.`
          : bal.data !== undefined && BigInt(amount) > bal.data
            ? "That is more than your balance."
            : null;
  const blocksErr =
    blocksText === ""
      ? null
      : !Number.isInteger(blocks) || blocks < minDur
        ? `At least ${minDur} blocks.`
        : blocks > maxDur
          ? `At most ${formatInt(maxDur)} blocks.`
          : null;

  if (!net.registry) return <ChainError error={new NotDeployedError(net)} />;

  const stepOk = [
    true,
    !errors.name && !errors.namespace && !errors.target && !!target.data,
    !errors.check,
    !errors.title && !errors.property && !errors.whatBreaks && !errors.inputFormat,
    claimId > 0,
    true,
    false,
  ];

  if (done && pending.data) {
    return (
      <Success
        id={claimId}
        title={pending.data.title}
        pot={pending.data.pot}
        onAgain={() => {
          setD(empty);
          setTouchedCheck(false);
          setClaimId(0);
          setDone(false);
          setTries({ held: false, broke: false });
          setAmountText("");
          setBlocksText("");
          setStep(0);
        }}
      />
    );
  }

  return (
    <>
      <PageHeader title="Throw down a gage">
        Write a claim about your code, deploy it, check it, then put GNOT behind it. Two signatures:
        one to deploy, one to stake. Nothing is at risk until the second.
      </PageHeader>

      <ol
        aria-label="Steps"
        className="mb-10 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        {STEPS.map((s, i) => {
          const reachable = i <= step || stepOk.slice(0, i).every(Boolean);
          const locked = claimId > 0 && i < 5; // deployed code cannot be edited
          return (
            <li key={s} className="flex-1">
              <button
                type="button"
                disabled={!reachable || locked}
                aria-current={i === step ? "step" : undefined}
                onClick={() => setStep(i)}
                className={cn(
                  "w-full min-w-24 border-t-2 pt-2.5 text-left text-sm transition-colors disabled:cursor-default",
                  i === step
                    ? "border-ember text-text"
                    : i < step
                      ? "border-held text-muted"
                      : "border-border text-muted",
                )}
              >
                <span className="tnum mr-1.5 text-xs">{i + 1}</span>
                {s}
                {i < step && (
                  <Check size={12} className="ml-1 inline text-held-ink" aria-label="done" />
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="max-w-3xl">
        {step === 0 && (
          <section aria-labelledby="s0">
            <h2 id="s0" className="text-xl font-semibold">
              What kind of claim?
            </h2>
            <p className="mt-1 text-muted">
              Pick the closest shape. You can change every line later.
            </p>
            <div role="radiogroup" aria-label="Template" className="mt-6 grid gap-3 sm:grid-cols-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={d.template === t.id}
                  onClick={() => {
                    const patch: Partial<ClaimDraft> = { template: t.id as TemplateId };
                    // Fill the words only if the author has not written their own.
                    if (!d.title || TEMPLATES.some((x) => x.title === d.title))
                      patch.title = t.title;
                    if (!d.property || TEMPLATES.some((x) => x.property === d.property))
                      patch.property = t.property;
                    if (!d.whatBreaks || TEMPLATES.some((x) => x.whatBreaks === d.whatBreaks))
                      patch.whatBreaks = t.whatBreaks;
                    if (!d.inputFormat || TEMPLATES.some((x) => x.inputFormat === d.inputFormat))
                      patch.inputFormat = t.inputFormat;
                    set(patch);
                    setTouchedCheck(false);
                  }}
                  className={cn(
                    "rounded-lg border p-4 text-left transition-colors",
                    d.template === t.id
                      ? "border-ember bg-surface-1"
                      : "border-border hover:border-border-strong",
                  )}
                >
                  <span className="font-medium">{t.name}</span>
                  <span className="mt-1 block text-sm text-muted">{t.blurb}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 1 && (
          <section aria-labelledby="s1" className="space-y-5">
            <h2 id="s1" className="text-xl font-semibold">
              What code is this about?
            </h2>
            <Field
              label="Package under test"
              error={d.target && errors.target ? errors.target : null}
              hint="The import path of a package that is already deployed on this network."
            >
              {(p) => (
                <Input
                  {...p}
                  value={d.target}
                  onChange={(e) => set({ target: e.target.value.trim() })}
                  placeholder="gno.land/p/gage/examples/sorts"
                  className="tnum"
                  spellCheck={false}
                />
              )}
            </Field>
            <div aria-live="polite" className="min-h-6 text-sm">
              {target.isFetching && (
                <span className="text-muted">Looking for the package on {net.name}…</span>
              )}
              {target.isError && d.target && !errors.target && (
                <span className="text-broken-ink">
                  No package at that path on {net.name}. Deploy your code first, or check the
                  spelling.
                </span>
              )}
              {target.data && (
                <span className="text-held-ink">
                  Found on chain: {target.data.map((f) => f.name).join(", ")}.{" "}
                  <a
                    href={gnowebUrl(net, d.target, "$source")}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    View source
                  </a>
                </span>
              )}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Claim name"
                error={d.name && errors.name ? errors.name : null}
                hint="Becomes the realm's package name."
              >
                {(p) => (
                  <Input
                    {...p}
                    value={d.name}
                    onChange={(e) => set({ name: e.target.value.trim() })}
                    placeholder="sortclaim"
                    className="tnum"
                    spellCheck={false}
                  />
                )}
              </Field>
              <Field
                label="Namespace"
                error={d.namespace && errors.namespace ? errors.namespace : null}
                hint="Your address always works. A registered username works too."
              >
                {(p) => (
                  <Input
                    {...p}
                    value={d.namespace}
                    onChange={(e) => set({ namespace: e.target.value.trim() })}
                    placeholder={address ?? "g1…"}
                    className="tnum"
                    spellCheck={false}
                  />
                )}
              </Field>
            </div>
            <p className="text-sm text-muted">
              The claim will live at{" "}
              <span className="tnum text-text">
                {d.name && d.namespace ? path : "gno.land/r/<namespace>/<name>"}
              </span>
              .{!address && " Connect a wallet to fill in your address."}
            </p>
          </section>
        )}

        {step === 2 && (
          <section aria-labelledby="s2" className="space-y-5">
            <div>
              <h2 id="s2" className="text-xl font-semibold">
                Write the check
              </h2>
              <p className="mt-1 text-muted">
                This function is the claim. It gets an input as text and returns nil if your
                property holds, or an error if it does not. An input you cannot decode is not a
                counterexample: return nil for it.
              </p>
            </div>
            <CodeEditor
              label="check.gno"
              value={d.check}
              onChange={(v) => {
                setTouchedCheck(true);
                set({ check: v });
              }}
            />
            {errors.check && (
              <p role="alert" className="text-sm text-broken-ink">
                {errors.check}
              </p>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <button
                type="button"
                className="text-ember-ink hover:underline"
                onClick={() => {
                  setTouchedCheck(false);
                }}
              >
                Reset to the template
              </button>
              <Link
                href="/docs/writing-claims"
                target="_blank"
                className="text-muted hover:text-text"
              >
                How to write a good claim
              </Link>
            </div>
            <AskTarget target={d.target} />
          </section>
        )}

        {step === 3 && (
          <section aria-labelledby="s3" className="space-y-5">
            <div>
              <h2 id="s3" className="text-xl font-semibold">
                Say it in words
              </h2>
              <p className="mt-1 text-muted">
                These are stored on chain with the claim and cannot be edited later. They should say
                exactly what the code checks, no more.
              </p>
            </div>
            <Field
              label="Title"
              error={errors.title && d.title !== "" ? errors.title : null}
              hint={`${d.title.length}/${LIMITS.title}`}
            >
              {(p) => (
                <Input
                  {...p}
                  value={d.title}
                  onChange={(e) => set({ title: e.target.value })}
                  placeholder="Sort returns a sorted permutation"
                />
              )}
            </Field>
            <Field
              label="Property"
              error={errors.property && d.property !== "" ? errors.property : null}
              hint="The property in plain English, as precise as the code."
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={3}
                  value={d.property}
                  onChange={(e) => set({ property: e.target.value })}
                />
              )}
            </Field>
            <Field
              label="What would break this?"
              error={errors.whatBreaks && d.whatBreaks !== "" ? errors.whatBreaks : null}
              hint="Describe a counterexample. If you cannot imagine one, the claim may be trivially true, and a claim that cannot fail tells nobody anything."
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={3}
                  value={d.whatBreaks}
                  onChange={(e) => set({ whatBreaks: e.target.value })}
                />
              )}
            </Field>
            <Field
              label="Input format"
              error={errors.inputFormat ?? null}
              hint="How a breaker should write an input, with an example."
            >
              {(p) => (
                <Input
                  {...p}
                  value={d.inputFormat}
                  onChange={(e) => set({ inputFormat: e.target.value })}
                  placeholder="Comma-separated integers, for example 3,1,2"
                />
              )}
            </Field>
          </section>
        )}

        {step === 4 && (
          <section aria-labelledby="s4" className="space-y-5">
            <div>
              <h2 id="s4" className="text-xl font-semibold">
                Review and deploy
              </h2>
              <p className="mt-1 text-muted">
                This is everything that goes on chain. Deploying registers the claim as{" "}
                <strong className="font-medium text-text">not staked</strong>: nobody can win
                anything from it yet, and you can test it for free before you decide to stake.
              </p>
            </div>
            <dl className="grid gap-x-8 gap-y-3 rounded-lg border border-border bg-surface-1 p-5 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-muted">Realm path</dt>
              <dd className="tnum break-all">{path}</dd>
              <dt className="text-muted">Tests</dt>
              <dd className="tnum break-all">{d.target}</dd>
              <dt className="text-muted">Author</dt>
              <dd className="tnum break-all">{address ?? "Connect a wallet"}</dd>
              <dt className="text-muted">Title</dt>
              <dd>{d.title}</dd>
            </dl>
            <CodeViewer code={d.check} filename="check.gno" maxHeight={320} />
            {address && (
              <CodeViewer
                code={claimFile(d, net.registry, address)}
                filename="claim.gno (generated)"
                maxHeight={320}
              />
            )}
            {Object.keys(errors).length > 0 && (
              <p role="alert" className="text-sm text-broken-ink">
                Some earlier steps need attention: {Object.values(errors)[0]}
              </p>
            )}
            {address ? (
              <Button
                size="lg"
                disabled={Object.keys(errors).length > 0 || claimId > 0}
                onClick={() => setConfirm("deploy")}
              >
                <GageIcon size={18} /> Deploy the claim
              </Button>
            ) : (
              <Button size="lg" onClick={requestConnect}>
                Connect a wallet to deploy
              </Button>
            )}
          </section>
        )}

        {step === 5 && (
          <section aria-labelledby="s5" className="space-y-5">
            <div>
              <h2 id="s5" className="text-xl font-semibold">
                Test it before you stake
              </h2>
              <p className="mt-1 text-muted">
                The claim is on chain as #{claimId}, with nothing behind it. Run inputs against it
                exactly as a breaker will. Try at least one that should hold and a few that you
                think might break it. If it is wrong, do not stake: deploy a corrected claim under
                another name.
              </p>
            </div>
            {pending.isError ? (
              <ChainError error={pending.error} retry={() => pending.refetch()} />
            ) : !pending.data ? (
              <Skeleton className="h-48 w-full" />
            ) : pending.data.state !== "pending" ? (
              <p className="rounded-md border border-border p-4 text-sm">
                Claim #{claimId} is already staked.{" "}
                <Link href={`/claims/${claimId}`} className="text-ember-ink hover:underline">
                  Open it
                </Link>
              </p>
            ) : (
              <>
                <div className="rounded-lg border border-border bg-surface-1 p-5">
                  <TryConsole
                    claimId={claimId}
                    inputFormat={pending.data.inputFormat}
                    input={tryInput}
                    onInput={setTryInput}
                    onOutcome={(o) => {
                      if (o?.kind === "result")
                        setTries((t) =>
                          o.result.broken ? { ...t, broke: true } : { ...t, held: true },
                        );
                    }}
                  />
                </div>
                <ul className="space-y-1.5 text-sm">
                  <li className={tries.held ? "text-held-ink" : "text-muted"}>
                    {tries.held ? "✓" : "○"} An input for which the claim holds
                  </li>
                  <li className={tries.broke ? "text-expiring-ink" : "text-muted"}>
                    {tries.broke
                      ? "! You found an input that breaks your own claim. Fix the code or the claim before staking."
                      : "○ No breaking input found so far (that is what you want)"}
                  </li>
                </ul>
                <a
                  href={gnowebUrl(net, pending.data.path, "$source")}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
                >
                  See the deployed source on gnoweb <ExternalLink size={12} aria-hidden="true" />
                </a>
              </>
            )}
          </section>
        )}

        {step === 6 && pending.data && (
          <section aria-labelledby="s6" className="space-y-5">
            <div>
              <h2 id="s6" className="text-xl font-semibold">
                Stake and choose the expiry
              </h2>
              <p className="mt-1 text-muted">
                The stake is locked until the expiry. If anyone breaks the claim before then, they
                get all of it. If nobody does, you get it back and earn Standing.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Stake in GNOT"
                error={amountErr}
                hint={bal.data !== undefined ? `Balance: ${formatGnot(bal.data)} GNOT` : undefined}
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    placeholder="10"
                    className="tnum"
                  />
                )}
              </Field>
              <Field
                label="Open for how many blocks?"
                error={blocksErr}
                hint={
                  !blocksErr && blocks > 0 ? (
                    <BlockSpan blocks={blocks} />
                  ) : (
                    `Between ${minDur} and ${formatInt(maxDur)}.`
                  )
                }
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={blocksText}
                    onChange={(e) => setBlocksText(e.target.value)}
                    placeholder="100000"
                    className="tnum"
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ["1 day", 86400],
                ["1 week", 604800],
                ["30 days", 2592000],
              ].map(([label, secs]) => (
                <button
                  key={label}
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() =>
                    setBlocksText(String(Math.round((secs as number) / net.blockSeconds)))
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-border bg-surface-1 p-5">
              <p className="text-xs uppercase tracking-wide text-muted">Standing this can earn</p>
              <p className="tnum mt-1 text-3xl font-medium">
                {amount !== null && !amountErr && !blocksErr && blocks > 0
                  ? formatInt(standingFor(amount, blocks))
                  : "–"}
              </p>
              <p className="mt-1 text-sm text-muted">
                GNOT at stake multiplied by blocks held, counted only if the claim reaches its
                expiry unbroken.{" "}
                <Link
                  href="/docs/standing"
                  target="_blank"
                  className="text-ember-ink hover:underline"
                >
                  The formula
                </Link>
              </p>
            </div>
            {address !== pending.data.author ? (
              <p role="alert" className="text-sm text-broken-ink">
                Only the author named in the claim ({pending.data.author}) can stake.{" "}
                {address ? "You are connected with another account." : "Connect that account."}
              </p>
            ) : (
              <Button
                size="lg"
                disabled={amount === null || !!amountErr || !!blocksErr || !(blocks > 0)}
                onClick={() => setConfirm("stake")}
              >
                <SealIcon size={18} /> Stake and open the claim
              </Button>
            )}
          </section>
        )}

        <div className="mt-10 flex items-center justify-between border-t border-border pt-5">
          <Button
            variant="ghost"
            disabled={step === 0 || (claimId > 0 && step <= 5)}
            onClick={() => setStep(step - 1)}
          >
            Back
          </Button>
          {step < 6 && step !== 4 && (
            <Button variant="secondary" disabled={!stepOk[step]} onClick={() => setStep(step + 1)}>
              Continue
            </Button>
          )}
        </div>
      </div>

      <TxExplainer
        open={confirm === "deploy"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Deploy the claim (1 of 2)"
        confirmLabel="Deploy"
        explanation={{
          send: "The claim's source code. No GNOT besides the network costs.",
          to: <span className="tnum break-all">{path}</span>,
          get: "A claim registered in Gage as not staked. You can test it for free before putting money behind it.",
          risk: "Nothing is at stake yet. Nobody can win anything from an unstaked claim.",
          undo: "No. Deployed code and its description are permanent and public. If it is wrong, leave it unstaked and deploy a corrected claim under another name.",
        }}
        onConfirm={async () => {
          await deploy({ name: d.name, path, files: packageFiles(d, net.registry, address!) });
          const id = await registry.claimIdByPath(net, path);
          if (!id)
            throw new Error(
              "The package deployed, but it did not register a claim. Check that claim.gno was not changed.",
            );
          localStorage.removeItem(DRAFT_KEY);
          setClaimId(id);
          setStep(5);
        }}
      />
      <TxExplainer
        open={confirm === "stake"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Stake behind the claim (2 of 2)"
        confirmLabel={`Stake ${formatGnot(amount ?? 0)} GNOT`}
        explanation={{
          send: <Amount ugnot={amount ?? 0} />,
          to: "The Gage registry realm, which holds it in this claim's pot.",
          get: (
            <>
              An open claim for at least <BlockSpan blocks={blocks || 0} />, and about{" "}
              {formatInt(standingFor(amount ?? 0, blocks || 0))} Standing if it holds.
            </>
          ),
          risk: "Anyone who reveals an input that fails your check gets the whole pot at once. That includes inputs you did not think of, and inputs that make your check panic.",
          undo: "No. There is no early withdrawal. You can move the expiry later, never earlier.",
        }}
        onConfirm={async () => {
          // The registry takes an absolute block height. The transaction lands
          // a block or two after this read, so a small margin keeps the claim
          // open for at least the number of blocks asked for.
          const h = (await registry.stats(net)).height;
          await call({
            func: "Stake",
            args: [String(claimId), String(h + blocks + EXPIRY_MARGIN)],
            send: amount!,
          });
          await pending.refetch();
          setDone(true);
        }}
      />
    </>
  );
}

/** Evaluate an expression in the target package: a free way to poke at it. */
function AskTarget({ target }: { target: string }) {
  const net = useNetwork();
  const [expr, setExpr] = useState("");
  const q = useQuery({
    queryKey: [net.id, "ask", target, expr],
    queryFn: ({ signal }) => abciQuery(net, "vm/qeval", `${target}.${expr}`, signal),
    enabled: false,
    retry: false,
  });
  return (
    <form
      className="rounded-lg border border-border bg-surface-1 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (expr.trim()) void q.refetch();
      }}
    >
      <label htmlFor="ask" className="text-sm font-medium">
        Ask the target package
      </label>
      <p className="mt-0.5 text-xs text-muted">
        Evaluate an expression inside <span className="tnum">{target}</span> as a free query, for
        example{" "}
        <span className="tnum">
          Sort([]int64{"{"}3, 1, 2{"}"})
        </span>
        .
      </p>
      <div className="mt-2 flex gap-2">
        <Input
          id="ask"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          className="tnum"
          spellCheck={false}
          placeholder="Function(args)"
        />
        <Button type="submit" variant="secondary" loading={q.isFetching}>
          Run
        </Button>
      </div>
      <div aria-live="polite">
        {q.data !== undefined && !q.isFetching && (
          <pre
            className="tnum mt-3 overflow-x-auto rounded-md border border-border bg-bg p-3 text-xs"
            tabIndex={0}
          >
            {q.data || "(no result)"}
          </pre>
        )}
        {q.isError && !q.isFetching && (
          <p className="mt-3 text-sm text-broken-ink">
            {q.error instanceof RpcError ? q.error.message : "The query failed."}
          </p>
        )}
      </div>
    </form>
  );
}

function Success({
  id,
  title,
  pot,
  onAgain,
}: {
  id: number;
  title: string;
  pot: number;
  onAgain(): void;
}) {
  const url = `${useOrigin()}/claims/${id}`;
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="staked rounded-lg border border-border bg-surface-1 p-8 text-center">
        <SealIcon size={40} className="mx-auto text-ember-ink" />
        <h1 className="display mt-4 text-3xl">Your gage is down</h1>
        <p className="mt-2 text-muted">
          {title} is open with <Amount ugnot={pot} /> behind it. Anyone may try it now.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/claims/${id}`} className={buttonClass("primary")}>
            Open the claim
          </Link>
          <Button variant="ghost" onClick={onAgain}>
            Throw down another
          </Button>
        </div>
      </div>
      <section className="mt-8 rounded-lg border border-border bg-surface-1 p-6">
        <h2 className="font-semibold">Share it</h2>
        <div className="mt-3 flex items-center gap-1 rounded-md border border-border bg-bg pl-3">
          <code className="tnum min-w-0 flex-1 truncate py-2 text-xs">{url}</code>
          <CopyButton text={url} label="Copy link" />
        </div>
        <h2 className="mt-6 font-semibold">Put the badge in your README</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          It updates itself from the chain as the pot and state change.
        </p>
        <BadgeSnippet id={id} />
      </section>
    </div>
  );
}
