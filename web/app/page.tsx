import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui/button-class";
import { BreakOrStandIllo, ThrowDownIllo, TryIllo } from "@/components/landing/illustrations";
import { FeaturedClaim, LiveStrip } from "@/components/landing/live";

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

export default function Home() {
  return (
    <div className="space-y-28 pb-8">
      <section className="pt-10 sm:pt-16">
        <p className="text-sm font-medium text-ember-ink">Claims with stakes, on Gno</p>
        <h1 className="display mt-4 max-w-4xl text-4xl sm:text-5xl">
          Stake on your code. The chain pays whoever breaks it.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Back a claim about your Gno code with GNOT. Anyone who finds an input that breaks the
          claim is paid automatically by the chain. No judge, no committee, no appeal.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/new" className={buttonClass("primary", "lg")}>
            Throw down a gage
          </Link>
          <Link href="/claims?state=open&sort=stake" className={buttonClass("secondary", "lg")}>
            Find something to break <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <LiveStrip />
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="display text-3xl">
          How it works
        </h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title}>
              <div className="flex h-36 items-center justify-center rounded-lg border border-border bg-surface-1">
                {s.illo}
              </div>
              <h3 className="mt-5 text-lg font-semibold">
                <span className="tnum mr-2 text-muted">{i + 1}</span>
                {s.title}
              </h3>
              <p className="mt-2 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <FeaturedClaim />

      <section aria-labelledby="why">
        <h2 id="why" className="display text-3xl">
          Why this works on Gno
        </h2>
        <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4 text-muted">
            <p>
              The idea is not new. In 2017 OpenZeppelin shipped a bounty contract for Ethereum: you
              deployed a target, declared an invariant, and funded a reward for anyone who could
              violate it. It was later dropped from the library.
            </p>
            <p>
              The mechanism was sound. A bounty like that is only as good as a stranger&apos;s
              ability to see exactly what they are being asked to break, and Gno makes three things
              true that help with that.
            </p>
          </div>
          <dl className="divide-y divide-border rounded-lg border border-border bg-surface-1">
            {compare.map(([k, v]) => (
              <div key={k} className="p-5">
                <dt className="font-medium">{k}</dt>
                <dd className="mt-1 text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-label="Who Gage is for" className="grid gap-6 md:grid-cols-3">
        {audiences.map((a) => (
          <div
            key={a.title}
            className="flex flex-col rounded-lg border border-border bg-surface-1 p-6"
          >
            <h2 className="text-lg font-semibold">{a.title}</h2>
            <p className="mt-2 flex-1 text-muted">{a.body}</p>
            <Link
              href={a.cta[1]}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ember-ink hover:underline"
            >
              {a.cta[0]} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        ))}
      </section>

      <section className="rounded-lg border border-border bg-surface-1 px-6 py-14 text-center">
        <h2 className="display mx-auto max-w-2xl text-3xl">
          If you stand behind it, say how much.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          Writing a claim takes a few minutes. The wizard gives you a template, tests it against
          your package, and explains both transactions before you sign.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/new" className={buttonClass("primary", "lg")}>
            Throw down a gage
          </Link>
          <Link href="/docs" className={buttonClass("ghost", "lg")}>
            Read how it works
          </Link>
        </div>
      </section>
    </div>
  );
}
