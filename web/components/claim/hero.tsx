"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import { formatGnot } from "@/lib/format";
import { useSettings } from "@/lib/hooks/settings";

export type HeroEffect = "seal" | "break" | "held" | null;

// The crack runs top to bottom through the card, in a 0..100 box.
const CRACK = "M82 0 L76 22 L85 38 L73 58 L81 72 L74 100";
const LEFT = "polygon(0 0, 82% 0, 76% 22%, 85% 38%, 73% 58%, 81% 72%, 74% 100%, 0 100%)";
const RIGHT = "polygon(82% 0, 100% 0, 100% 100%, 74% 100%, 81% 72%, 73% 58%, 85% 38%, 76% 22%)";

/** A number that counts up to `ugnot` once, with tabular figures. */
export function CountUp({
  ugnot,
  play,
  className,
}: {
  ugnot: number;
  play: boolean;
  className?: string;
}) {
  const { reducedMotion } = useSettings();
  const v = useMotionValue(play && !reducedMotion ? 0 : ugnot);
  const text = useTransform(v, (x) => formatGnot(Math.round(x)));
  useEffect(() => {
    if (!play || reducedMotion) {
      v.set(ugnot);
      return;
    }
    const c = animate(v, ugnot, { duration: 0.7, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [ugnot, play, reducedMotion, v]);
  return <motion.span className={cn("tnum", className)}>{text}</motion.span>;
}

/**
 * The card at the top of a claim page. It carries the three moments:
 *   seal  – a stake landed: a short press and one ember ring
 *   break – the claim broke: a crack draws across and the card parts by 2px
 *   held  – the claim held: a green line traces the border once
 * With reduced motion each becomes a plain state change.
 */
export function ClaimHero({
  effect,
  onEffectEnd,
  staked,
  broken,
  children,
}: {
  effect: HeroEffect;
  onEffectEnd(): void;
  staked: boolean;
  broken: boolean;
  children: React.ReactNode;
}) {
  const { reducedMotion } = useSettings();
  const [split, setSplit] = useState(false);
  const done = useEffectEvent(onEffectEnd);

  useEffect(() => {
    if (!effect) return;
    let t2: ReturnType<typeof setTimeout> | undefined;
    if (effect === "break" && !reducedMotion) {
      t2 = setTimeout(() => setSplit(true), 350);
    }
    const t = setTimeout(() => {
      setSplit(false);
      done();
    }, 950);
    return () => {
      clearTimeout(t);
      if (t2) clearTimeout(t2);
    };
  }, [effect, reducedMotion]);

  const base = cn(
    "relative rounded-lg border border-border bg-surface-1 p-6 sm:p-8",
    staked ? "staked" : "shadow-card",
  );
  const breaking = effect === "break" && !reducedMotion;

  return (
    <motion.div
      className="relative"
      animate={effect === "seal" && !reducedMotion ? { scale: [1.04, 1] } : { scale: 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
    >
      {breaking ? (
        // Two clipped copies of the card that move 1px apart: a 2px split.
        <>
          <div
            className={base}
            style={{
              clipPath: LEFT,
              translate: split ? "-1px 0" : "0 0",
              transition: "translate 180ms ease-out",
            }}
          >
            {children}
          </div>
          <div
            aria-hidden="true"
            inert
            className={cn(base, "absolute inset-0")}
            style={{
              clipPath: RIGHT,
              translate: split ? "1px 0" : "0 0",
              transition: "translate 180ms ease-out",
            }}
          >
            {children}
          </div>
        </>
      ) : (
        <div className={base}>{children}</div>
      )}

      {(broken || effect === "break") && (
        <svg
          className="pointer-events-none absolute inset-0 size-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <motion.path
            d={CRACK}
            fill="none"
            stroke="var(--broken)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            initial={breaking ? { pathLength: 0, opacity: 1 } : { pathLength: 1, opacity: 0.55 }}
            animate={{ pathLength: 1, opacity: breaking ? 1 : 0.55 }}
            transition={{ duration: breaking ? 0.35 : 0, ease: "easeOut" }}
          />
        </svg>
      )}

      {effect === "seal" && !reducedMotion && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-lg"
          initial={{ boxShadow: "0 0 0 0 rgb(255 122 61 / 0.55)" }}
          animate={{ boxShadow: "0 0 0 18px rgb(255 122 61 / 0)" }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      )}

      {effect === "held" && !reducedMotion && (
        <svg
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          <motion.rect
            x="0.75"
            y="0.75"
            rx="15"
            style={{ width: "calc(100% - 1.5px)", height: "calc(100% - 1.5px)" }}
            fill="none"
            stroke="var(--held)"
            strokeWidth="1.5"
            pathLength={1}
            strokeDasharray="1"
            initial={{ strokeDashoffset: 1, opacity: 1 }}
            animate={{ strokeDashoffset: 0, opacity: [1, 1, 0] }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
          />
        </svg>
      )}
    </motion.div>
  );
}
