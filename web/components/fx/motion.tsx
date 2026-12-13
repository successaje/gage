"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useInView } from "motion/react";
import { cn } from "@/lib/cn";
import { useSettings } from "@/lib/hooks/settings";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Sets --mx / --my on the element under the pointer, for the .spot styles. */
export function trackPointer(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/** A card that lights up under the pointer. */
export function Spotlight({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("spot", className)} onPointerMove={trackPointer} {...p} />;
}

/** Fades and lifts its children into place the first time they scroll into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 24,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "li" | "section";
}) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </Tag>
  );
}

/** Words that rise into place one after another. Reads as plain text. */
export function RiseWords({
  text,
  delay = 0,
  className,
  wordClassName,
}: {
  text: string;
  delay?: number;
  className?: string;
  wordClassName?: string;
}) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className={cn("inline-block", wordClassName)}
            initial={{ y: "105%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.055 }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/**
 * Counts up to a value the first time it is on screen, then follows later
 * changes. The final text is always the exact formatted value.
 */
export function CountUp({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const inView = useInView(ref, { once: true });
  const { reducedMotion } = useSettings();

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    if (reducedMotion) {
      el.textContent = format(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 1.4,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = format(Math.round(v));
      },
      onComplete: () => {
        el.textContent = format(value);
      },
    });
    from.current = value;
    return () => controls.stop();
  }, [value, inView, reducedMotion, format]);

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
