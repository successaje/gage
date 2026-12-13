"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { CommitLockIcon, CrackIcon, RevealKeyIcon } from "@/components/brand/icons";
import { cn } from "@/lib/cn";
import { formatGnot } from "@/lib/format";
import { useClaims } from "@/lib/hooks/chain";
import { useSettings } from "@/lib/hooks/settings";

const EASE = [0.16, 1, 0.3, 1] as const;

// The steps of one break, in order, with how long each stays on screen.
const PHASES = [
  ["open", 1700],
  ["typing", 1300],
  ["tried", 1500],
  ["commit", 1500],
  ["reveal", 1300],
  ["paid", 3200],
] as const;
type Phase = (typeof PHASES)[number][0];
const INPUT = "0,0";

const k = "text-expiring-ink"; // keyword
const f = "text-held-ink"; // function
const s = "text-ember-ink"; // string
const c = "text-muted"; // comment

// The check function of the example quicksort claim, as deployed.
const CODE: React.ReactNode[] = [
  <>
    <span className={k}>func</span> <span className={f}>check</span>(input{" "}
    <span className={k}>string</span>) <span className={k}>error</span> {"{"}
  </>,
  <>
    {"  "}xs, err := pg.<span className={f}>Ints</span>(input)
  </>,
  <>
    {"  "}
    <span className={k}>if</span> err != <span className={k}>nil</span> {"{"}{" "}
    <span className={k}>return</span> <span className={k}>nil</span> {"}"}
  </>,
  <>
    {"  "}out := quicksort.<span className={f}>Sort</span>(xs)
  </>,
  <>
    {"  "}
    <span className={k}>if</span> <span className={f}>len</span>(out) !={" "}
    <span className={f}>len</span>(xs) {"{"}
  </>,
  <>
    {"    "}
    <span className={k}>return</span> errors.<span className={f}>New</span>(
    <span className={s}>&quot;different length&quot;</span>)
  </>,
  <>{"  }"}</>,
  <>
    {"  "}
    <span className={c}>{"// ...sorted, and a permutation"}</span>
  </>,
  <>
    {"  "}
    <span className={k}>return</span> <span className={k}>nil</span>
  </>,
  <>{"}"}</>,
];

function Chip({
  className,
  z,
  children,
}: {
  className?: string;
  z: number;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "glass absolute rounded-xl shadow-[0_18px_50px_-18px_rgb(0_0_0/0.7)]",
        className,
      )}
      style={{ transform: `translateZ(${z}px)` }}
    >
      {children}
    </div>
  );
}

/**
 * A replay of how a break plays out, built from the example quicksort claim.
 * It is an illustration: nothing here is sent to the chain. The pot shown is
 * the real pot of the largest open claim when one exists.
 */
export function HeroScene() {
  const { reducedMotion } = useSettings();
  const claims = useClaims("open");
  const pot = useMemo(
    () => [...(claims.data ?? [])].sort((a, b) => b.pot - a.pot)[0]?.pot,
    [claims.data],
  );
  const [step, setStep] = useState(0);
  const phase: Phase = reducedMotion ? "paid" : PHASES[step]![0];

  useEffect(() => {
    if (reducedMotion) return;
    const id = setTimeout(() => setStep((n) => (n + 1) % PHASES.length), PHASES[step]![1]);
    return () => clearTimeout(id);
  }, [step, reducedMotion]);

  const at = (p: Phase) => PHASES.findIndex(([n]) => n === p);
  const reached = (p: Phase) => (reducedMotion ? true : step >= at(p));
  const broken = reached("reveal");

  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${x * 10}deg`);
    el.style.setProperty("--ry", `${-y * 8}deg`);
  };
  const untilt = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  return (
    <div
      className="scene relative mx-auto w-full max-w-[34rem] select-none"
      role="img"
      aria-label="Illustration: an input is tried against a claim, committed, revealed, and the pot is paid to the breaker."
      onPointerMove={tilt}
      onPointerLeave={untilt}
    >
      <div className="scene-tilt relative px-3 pb-16 pt-12 sm:px-10">
        {/* The claim's source */}
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border bg-[color-mix(in_srgb,var(--surface-1)_88%,transparent)] shadow-[0_40px_90px_-30px_rgb(0_0_0/0.8)] backdrop-blur-sm transition-[border-color,box-shadow] duration-700",
            broken
              ? "border-broken/60 shadow-[0_40px_90px_-30px_rgb(242_68_94/0.35)]"
              : "border-ember/40 shadow-[0_40px_90px_-30px_rgb(255_122_61/0.35)]",
          )}
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <span className="size-2.5 rounded-full bg-border-strong" />
            <span className="size-2.5 rounded-full bg-border-strong" />
            <span className="size-2.5 rounded-full bg-border-strong" />
            <span className="tnum ml-2 truncate text-xs text-muted">quicksortclaim.gno</span>
            <span
              className={cn(
                "ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors duration-500",
                broken
                  ? "border-broken-ink/50 text-broken-ink"
                  : "border-ember-ink/50 text-ember-ink",
              )}
            >
              <span className="size-1.5 rounded-full bg-current" />
              {broken ? "Broken" : "Open"}
            </span>
          </div>
          <pre className="tnum overflow-hidden px-4 py-4 text-[0.72rem] leading-[1.45rem] sm:text-[0.78rem]">
            {CODE.map((line, i) => (
              <div key={i} className="flex">
                <span className="mr-4 w-4 shrink-0 text-right text-border-strong">{i + 1}</span>
                <span
                  className={cn(
                    "whitespace-pre transition-colors duration-500",
                    reached("tried") &&
                      (i === 4 || i === 5) &&
                      "rounded bg-broken/15 text-broken-ink",
                  )}
                >
                  {line}
                </span>
              </div>
            ))}
          </pre>
          {/* The crack that runs through a broken claim */}
          <svg
            viewBox="0 0 400 300"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            fill="none"
          >
            <motion.path
              d="M262 0 L248 46 L276 88 L236 132 L258 176 L214 214 L232 262 L206 300"
              stroke="var(--broken)"
              strokeWidth="2"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: broken ? 1 : 0, opacity: broken ? 1 : 0 }}
              transition={{ duration: broken ? 0.7 : 0.2, ease: "easeOut" }}
            />
            <motion.path
              d="M276 88 L318 104 M236 132 L196 124 M258 176 L300 196"
              stroke="var(--broken)"
              strokeWidth="1.2"
              initial={false}
              animate={{ pathLength: broken ? 1 : 0, opacity: broken ? 0.7 : 0 }}
              transition={{ duration: broken ? 0.5 : 0.2, delay: broken ? 0.35 : 0 }}
            />
          </svg>
        </div>

        {/* The pot */}
        <Chip
          z={70}
          className="right-0 -top-3 px-4 py-3 [animation:float-y_7s_ease-in-out_infinite]"
        >
          <p className="text-[0.65rem] uppercase tracking-wider text-muted">
            {phase === "paid" ? "Paid to breaker" : "At stake"}
          </p>
          <p
            className={cn(
              "tnum mt-0.5 text-xl font-medium transition-colors duration-500",
              phase === "paid" ? "text-held-ink" : "text-ember-ink",
            )}
          >
            {pot ? `${formatGnot(pot)} GNOT` : "The whole pot"}
          </p>
        </Chip>

        {/* The try console */}
        <Chip
          z={110}
          className="bottom-6 left-0 w-[15.5rem] p-3 [animation:float-y_8s_ease-in-out_-3s_infinite]"
        >
          <p className="text-[0.65rem] uppercase tracking-wider text-muted">Try an input · free</p>
          <div className="tnum mt-2 flex h-8 items-center rounded-md border border-border-strong bg-bg/70 px-2.5 text-sm">
            {phase === "open" ? (
              <span className="text-muted">3,1,2</span>
            ) : phase === "typing" ? (
              <Typed text={INPUT} />
            ) : (
              INPUT
            )}
            {(phase === "open" || phase === "typing") && (
              <span className="ml-0.5 inline-block h-4 w-px bg-ember [animation:caret_1s_steps(1)_infinite]" />
            )}
          </div>
          <div className="mt-2 h-5 text-xs">
            <AnimatePresence mode="wait">
              {reached("tried") && (
                <motion.p
                  key="fail"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="flex items-center gap-1.5 text-broken-ink"
                >
                  <X size={13} aria-hidden="true" /> Fails: different length
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </Chip>

        {/* Commit, reveal, paid */}
        <div
          className="absolute bottom-0 right-0 w-[13.5rem]"
          style={{ transform: "translateZ(150px)", transformStyle: "preserve-3d" }}
        >
          <AnimatePresence mode="wait">
            {(phase === "commit" || phase === "reveal" || phase === "paid") && (
              <motion.div
                key={phase}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.4, ease: EASE }}
                className={cn(
                  "glass flex items-center gap-3 rounded-xl px-3.5 py-3 shadow-[0_18px_50px_-18px_rgb(0_0_0/0.7)]",
                  phase === "paid" && "border-held/50",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg",
                    phase === "paid" ? "bg-held text-on-accent" : "bg-surface-2 text-ember-ink",
                  )}
                >
                  {phase === "commit" ? (
                    <CommitLockIcon size={17} />
                  ) : phase === "reveal" ? (
                    <RevealKeyIcon size={17} />
                  ) : (
                    <Check size={17} strokeWidth={2.5} aria-hidden="true" />
                  )}
                </span>
                <span className="text-xs leading-snug">
                  <span className="block font-medium text-text">
                    {phase === "commit"
                      ? "Commit a hash"
                      : phase === "reveal"
                        ? "Reveal the input"
                        : "Paid by the realm"}
                  </span>
                  <span className="text-muted">
                    {phase === "commit"
                      ? "Nobody can copy it"
                      : phase === "reveal"
                        ? "Two blocks later"
                        : "Same transaction"}
                  </span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {broken && (
          <span
            className="absolute left-1/2 top-1/2 text-broken-ink opacity-0 [animation:pulse-ring_1.2s_ease-out_1]"
            style={{ transform: "translateZ(40px)" }}
            aria-hidden="true"
          >
            <CrackIcon size={64} />
          </span>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        Replay of a break on the example quicksort claim. An illustration, not a live transaction.
      </p>
    </div>
  );
}

/** Types its text one character at a time. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= text.length) return;
    const id = setTimeout(() => setN((v) => v + 1), 260);
    return () => clearTimeout(id);
  }, [n, text]);
  return <>{text.slice(0, n)}</>;
}
