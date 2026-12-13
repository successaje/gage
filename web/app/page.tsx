import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Coins, FileCode2, Scale, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { EmberField } from "@/components/fx/ember-field";
import { Reveal, RiseWords, Spotlight } from "@/components/fx/motion";
import { HeroScene } from "@/components/landing/hero-scene";
import { buttonClass } from "@/components/ui/button-class";
import { BreakOrStandIllo, ThrowDownIllo, TryIllo } from "@/components/landing/illustrations";
import { ActivityTicker, FeaturedClaim, LiveStrip } from "@/components/landing/live";

export const metadata: Metadata = {
  title: "Gage: stake on your code. The chain pays whoever breaks it.",
};

const steps = [
  {
    illo: <ThrowDownIllo />,
    title: "Throw down",
    body: "Write a claim: a small Gno function that checks one property of your code. Deploy it and lock GNOT behind it until a block height you choose.",
  },
  {
    illo: <TryIllo />,
    title: "Try it",
    body: "Anyone can read the claim's source on chain and test inputs against it for free, in the browser or with the gage fuzzer.",
  },
  {
    illo: <BreakOrStandIllo />,
    title: "Break or stand",
    body: "Reveal an input that fails the claim and the realm sends you the whole pot in that transaction. If nobody does, the stake returns and the claim is recorded as Held.",
  },
];

const compare = [
  [
    "The claim is readable",
    "A claim is plain Go. Any Go engineer can read exactly what is being promised without learning a new language.",
  ],
  [
    "The source is the contract",
    "Gno stores package source on chain. What you read on the claim page is the code the chain will run, fetched from the chain itself.",
  ],
  [
    "The claim imports the code",
    "A claim names the package it tests by import path, and deployed packages never change. The claim and the code are tied together for good.",
  ],
];

const audiences = [
  {
    title: "For authors",
    body: "A README badge says you believe your code is right. A stake says what it costs you if it is not. Held claims add up to a public Standing nobody can buy.",
    cta: ["Throw down a gage", "/new"],
  },
  {
    title: "For breakers",
    body: "Every open claim is a bounty with the rules written in code. Test for free, commit a hash, reveal, and get paid by the realm. No report to file, nobody to convince.",
    cta: ["Find something to break", "/claims?state=open&sort=stake"],
  },
  {
    title: "For sponsors",
    body: "Depend on someone's package? Add to the pot behind its claim. Your stake comes back in full if the claim holds, and makes the code more worth attacking until then.",
    cta: ["Browse claims to back", "/claims?state=open"],
  },
] as const;

const facts = [
  [ShieldCheck, "No owner", "Nobody can pause, drain or change the registry."],
  [Scale, "No judge", "The claim's own code decides. There is no appeal."],
  [Coins, "No fee", "A break pays the whole pot. A held claim returns every stake."],
  [FileCode2, "Source on chain", "What you read is what runs, fetched from the chain."],
] as const;

export default function Home() {
  return (
    <div className="space-y-32 pb-8 sm:space-y-40">
      <EmberField className="absolute inset-x-0 top-0 -z-10 h-[56rem] w-full" />

      <section className="pt-6 sm:pt-12">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0">
            <Reveal y={10}>
              <Link
                href="/claims?state=open&sort=stake"
                className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-sm text-muted transition-colors hover:text-text"
              >
                <span className="rounded-full bg-ember px-2 py-0.5 text-xs font-semibold text-on-accent">
                  Live
                </span>
                Claims with stakes, on Gno
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </Reveal>
            <h1 className="display mt-7 text-[2.75rem] leading-[1.02] tracking-[-0.035em] sm:text-[4rem] xl:text-[4.75rem]">
              <RiseWords text="Stake on your code." delay={0.05} />{" "}
              <RiseWords
                text="The chain pays whoever breaks it."
                delay={0.3}
                wordClassName="molten"
              />
            </h1>
            <Reveal delay={0.55} y={14}>
              <p className="mt-7 max-w-xl text-lg text-muted sm:text-xl sm:leading-8">
                Back a claim about your Gno code with GNOT. Anyone who finds an input that breaks
                the claim is paid automatically by the chain. No judge, no committee, no appeal.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/new" className={buttonClass("primary", "lg")}>
                  Throw down a gage
                </Link>
                <Link
                  href="/claims?state=open&sort=stake"
                  className={buttonClass("secondary", "lg", "glass bg-transparent")}
                >
                  Find something to break <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.35} y={30} className="min-w-0">
            <HeroScene />
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <LiveStrip />
        </Reveal>
      </section>

      <ActivityTicker />

      <section aria-labelledby="how">
        <Reveal>
          <p className="eyebrow">The mechanism</p>
          <h2 id="how" className="display mt-4 text-3xl sm:text-4xl">
            How it works
          </h2>
        </Reveal>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.1}>
              <Spotlight className="h-full overflow-hidden">
                <div className="relative flex h-44 items-center justify-center border-b border-border bg-[radial-gradient(ellipse_at_50%_120%,var(--ember-glow),transparent_70%)]">
                  <span
                    className="display absolute left-5 top-3 text-5xl text-border-strong"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  {s.illo}
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-semibold">
                    <span className="sr-only">{i + 1} </span>
                    {s.title}
                  </h3>
                  <p className="mt-2 text-muted">{s.body}</p>
                </div>
              </Spotlight>
            </Reveal>
          ))}
        </ol>
      </section>

      <Reveal>
        <FeaturedClaim />
      </Reveal>

      <section aria-labelledby="why">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr]">
          <Reveal>
            <p className="eyebrow">Why now</p>
            <h2 id="why" className="display mt-4 text-3xl sm:text-4xl">
              Why this works on Gno
            </h2>
            <div className="mt-6 space-y-4 text-muted">
              <p>
                The idea is not new. In 2017 OpenZeppelin shipped a bounty contract for Ethereum:
                you deployed a target, declared an invariant, and funded a reward for anyone who
                could violate it. It was later dropped from the library.
              </p>
              <p>
                The mechanism was sound. A bounty like that is only as good as a stranger&apos;s
                ability to see exactly what they are being asked to break, and Gno makes three
                things true that help with that.
              </p>
            </div>
          </Reveal>
          <dl className="grid gap-4">
            {compare.map(([k, v], i) => (
              <Reveal key={k} delay={i * 0.08}>
                <Spotlight className="flex gap-5 p-6">
                  <span className="display text-3xl leading-none text-ember-ink" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <dt className="text-lg font-medium">{k}</dt>
                    <dd className="mt-1.5 text-muted">{v}</dd>
                  </div>
                </Spotlight>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section aria-label="What the registry guarantees">
        <ul className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([Icon, title, body]) => (
            <li key={title} className="bg-surface-1 p-6">
              <Icon size={22} className="text-ember-ink" aria-hidden="true" />
              <p className="mt-4 font-medium">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Who Gage is for" className="grid gap-5 md:grid-cols-3">
        {audiences.map((a, i) => (
          <Reveal key={a.title} delay={i * 0.1}>
            <Spotlight className="flex h-full flex-col p-7">
              <h2 className="display text-2xl">{a.title}</h2>
              <p className="mt-3 flex-1 text-muted">{a.body}</p>
              <Link
                href={a.cta[1]}
                className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-ember-ink"
              >
                {a.cta[0]}
                <ArrowRight
                  size={14}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
            </Spotlight>
          </Reveal>
        ))}
      </section>

      <Reveal>
        <section className="relative isolate overflow-hidden rounded-3xl border border-ember/30 bg-surface-1 px-6 py-20 text-center sm:py-24">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_90%_at_50%_120%,color-mix(in_srgb,var(--ember)_32%,transparent),transparent_70%)]"
          />
          <LogoMark
            size={420}
            className="absolute -right-16 -top-20 -z-10 text-ember opacity-[0.07]"
          />
          <h2 className="display mx-auto max-w-3xl text-4xl sm:text-5xl">
            If you stand behind it, say how much.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            Writing a claim takes a few minutes. The wizard gives you a template, tests it against
            your package, and explains both transactions before you sign.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/new" className={buttonClass("primary", "lg")}>
              Throw down a gage
            </Link>
            <Link href="/docs" className={buttonClass("ghost", "lg")}>
              Read how it works
            </Link>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
