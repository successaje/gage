"use client";

import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import {
  CommitLockIcon,
  CrackIcon,
  EmberIcon,
  GageIcon,
  RevealKeyIcon,
  SealIcon,
  ShieldHeldIcon,
} from "@/components/brand/icons";
import { Logo, LogoMark, Wordmark } from "@/components/brand/logo";
import { ClaimCard } from "@/components/claim/claim-card";
import { ClaimHero, type HeroEffect } from "@/components/claim/hero";
import {
  AddressChip,
  Amount,
  Badge,
  Card,
  EmptyState,
  Pagination,
  Skeleton,
  Stat,
  StatePill,
  Table,
  Timeline,
  TimelineItem,
} from "@/components/ui/basics";
import { BlockCountdown } from "@/components/ui/block-countdown";
import { Button } from "@/components/ui/button";
import { CodeViewer } from "@/components/ui/code-viewer";
import { Dialog, Sheet } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/states";
import { TabPanel, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import type { ClaimState, ClaimSummary } from "@/lib/gno/registry";

const TOKENS = [
  ["bg", "page"],
  ["surface-1", "cards"],
  ["surface-2", "raised, hover"],
  ["border", "hairlines"],
  ["border-strong", "inputs, dividers"],
  ["text", "primary text"],
  ["text-muted", "secondary text"],
  ["ember", "stakes, primary action, focus"],
  ["held", "Held"],
  ["broken", "Broken"],
  ["expiring", "Expiring"],
  ["gold", "top ranks"],
];
const SCALE: [string, string][] = [
  ["text-xs", "12"],
  ["text-sm", "14"],
  ["text-base", "16"],
  ["text-lg", "18"],
  ["text-xl", "22"],
  ["text-2xl", "28"],
  ["text-3xl", "36"],
  ["text-4xl", "48"],
  ["text-5xl", "64"],
];
const ADDR = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";

// Sample data for showing components. It is not chain data and is labelled.
const sample = (state: ClaimState, over: Partial<ClaimSummary> = {}): ClaimSummary => ({
  id: 0,
  path: "gno.land/r/sample/claim",
  author: ADDR,
  title: "Sample: Sort returns a sorted permutation",
  target: "gno.land/p/sample/sorts",
  state,
  pot: state === "open" || state === "expiring" ? 25_000_000 : 0,
  createdHeight: 10,
  openedHeight: 12,
  openedTime: 0,
  expiry: 5000,
  backers: 2,
  commits: 3,
  failedTries: 2,
  panicsPass: false,
  payout: state === "broken" ? 25_000_000 : 0,
  brokenBy: state === "broken" ? ADDR : "",
  brokenHeight: 900,
  heldHeight: 0,
  standing: 1250,
  height: state === "expiring" ? 4800 : 1200,
  ...over,
});

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-10">
      <h2 className="mb-6 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Styleguide() {
  const toast = useToast();
  const [tab, setTab] = useState<"one" | "two" | "three">("one");
  const [sel, setSel] = useState("a");
  const [dialog, setDialog] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [page, setPage] = useState(2);
  const [effect, setEffect] = useState<HeroEffect>(null);
  const [height, setHeight] = useState(40);

  return (
    <>
      <PageHeader title="Style guide">
        The Gage design system: tokens, type, icons and every component, as they are used in the
        app. Sample data on this page is made up and labelled Sample.
      </PageHeader>

      <Block title="Logo">
        <div className="flex flex-wrap items-center gap-10">
          <LogoMark size={64} className="text-ember-ink" />
          <LogoMark size={64} />
          <Logo />
          <div className="flex flex-col items-center gap-2">
            <LogoMark size={40} className="text-ember-ink" />
            <Wordmark />
          </div>
          {[16, 24, 32].map((s) => (
            <LogoMark key={s} size={s} />
          ))}
        </div>
      </Block>

      <Block title="Colour">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {TOKENS.map(([name, use]) => (
            <div key={name}>
              <div
                className="h-16 rounded-md border border-border-strong"
                style={{ background: `var(--${name})` }}
              />
              <p className="tnum mt-2 text-sm">{name}</p>
              <p className="text-xs text-muted">{use}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">
          Accent colours used as text switch to darker inks in the light theme (ember-ink, held-ink,
          broken-ink, expiring-ink, gold-ink). Every text and background pair is tested for WCAG AA.
        </p>
      </Block>

      <Block title="Type">
        <p className="display text-4xl">Fraunces for display</p>
        <p className="mt-3 text-lg">Geist for interface and body text.</p>
        <p className="tnum mt-1">Geist Mono 0123456789 for code, amounts and block counts.</p>
        <div className="mt-6 space-y-1">
          {SCALE.map(([cls, px]) => (
            <p key={cls} className={cls}>
              <span className="tnum mr-4 text-xs text-muted">{px}</span>Stake on your code
            </p>
          ))}
        </div>
      </Block>

      <Block title="Icons">
        <div className="flex flex-wrap gap-8">
          {(
            [
              ["gage", GageIcon],
              ["seal", SealIcon],
              ["crack", CrackIcon],
              ["shield-held", ShieldHeldIcon],
              ["commit-lock", CommitLockIcon],
              ["reveal-key", RevealKeyIcon],
              ["ember", EmberIcon],
            ] as const
          ).map(([name, Icon]) => (
            <div key={name} className="flex flex-col items-center gap-2">
              <Icon size={28} />
              <span className="tnum text-xs text-muted">{name}</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-2">
            <span className="flex gap-3">
              <Search size={28} strokeWidth={1.5} aria-hidden="true" />
              <ArrowRight size={28} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="text-xs text-muted">Lucide (base set)</span>
          </div>
        </div>
      </Block>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </Block>

      <Block title="Form controls">
        <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
          <Field label="Input" hint="A hint under the field.">
            {(p) => <Input {...p} placeholder="Placeholder" />}
          </Field>
          <Field label="Input with an error" error="Say what is wrong and how to fix it.">
            {(p) => <Input {...p} defaultValue="bad value" />}
          </Field>
          <Field label="Textarea" className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={3} placeholder="Longer text" />}
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium">Select</p>
            <Select
              label="Example select"
              value={sel}
              onChange={setSel}
              options={[
                { value: "a", label: "Newest" },
                { value: "b", label: "Largest stake" },
              ]}
              className="w-48"
            />
          </div>
        </div>
      </Block>

      <Block title="Pills, badges, amounts, addresses">
        <div className="flex flex-wrap items-center gap-3">
          {(["open", "expiring", "broken", "held", "pending"] as ClaimState[]).map((s) => (
            <StatePill key={s} state={s} />
          ))}
          <Badge>Example</Badge>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-8">
          <Amount ugnot={1_234_567_890} className="text-2xl" />
          <Amount ugnot={500_000} />
          <AddressChip address={ADDR} link={false} />
          <Tooltip content="Tooltips explain; they never hold the only copy of something important.">
            <Button variant="secondary" size="sm">
              Hover for a tooltip
            </Button>
          </Tooltip>
        </div>
        <dl className="mt-8 flex flex-wrap gap-12">
          <Stat label="Standing" hint="GNOT·blocks">
            <span className="tnum">12,500</span>
          </Stat>
          <Stat label="At stake">
            <Amount ugnot={25_000_000} />
          </Stat>
        </dl>
      </Block>

      <Block title="Block countdown">
        <div className="flex flex-wrap items-center gap-8">
          <BlockCountdown from={0} to={100} height={height} label="until expiry" />
          <BlockCountdown
            from={0}
            to={100}
            height={height}
            tone="expiring"
            label="left to reveal"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setHeight((h) => (h >= 100 ? 0 : h + 10))}
          >
            Advance 10 blocks
          </Button>
        </div>
      </Block>

      <Block title="Claim card and the three moments">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimCard claim={sample("open")} />
          <ClaimCard claim={sample("expiring")} />
          <ClaimCard claim={sample("broken")} />
          <ClaimCard claim={sample("held")} />
        </div>
        <div className="mt-8 max-w-2xl">
          <ClaimHero
            effect={effect}
            onEffectEnd={() => setEffect(null)}
            staked={effect !== "break"}
            broken={false}
          >
            <StatePill state="open" />
            <p className="display mt-3 text-2xl">Sample: a claim hero card</p>
            <p className="mt-4 text-4xl font-medium">
              <span className="tnum">25</span> <span className="text-lg text-muted">GNOT</span>
            </p>
          </ClaimHero>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" onClick={() => setEffect("seal")}>
              Play: stake confirmed
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setEffect("break")}>
              Play: break
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setEffect("held")}>
              Play: held
            </Button>
          </div>
        </div>
      </Block>

      <Block title="Tabs, table, timeline, pagination">
        <Tabs
          label="Example tabs"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "one", label: "Table" },
            { value: "two", label: "Timeline", count: 3 },
            { value: "three", label: "Empty" },
          ]}
        >
          <TabPanel value="one">
            <Table
              caption="Sample table"
              head={[{ label: "Backer" }, { label: "Staked", align: "right" }]}
            >
              <tr>
                <td>
                  <AddressChip address={ADDR} link={false} copy={false} />
                </td>
                <td className="text-right">
                  <Amount ugnot={20_000_000} />
                </td>
              </tr>
              <tr>
                <td>
                  <AddressChip
                    address="g1kcdd3n0d472g2p5l8svyg9t0wq6h5857nq992f"
                    link={false}
                    copy={false}
                  />
                </td>
                <td className="text-right">
                  <Amount ugnot={5_000_000} />
                </td>
              </tr>
            </Table>
            <Pagination page={page} pages={5} onChange={setPage} />
          </TabPanel>
          <TabPanel value="two">
            <Timeline>
              <TimelineItem tone="broken" title="Broke the claim" meta="block 900">
                output has a different length than the input
              </TimelineItem>
              <TimelineItem title="Committed to an input" meta="block 880" />
              <TimelineItem tone="ember" title="Opened the claim with 25 GNOT" meta="block 12" />
            </Timeline>
          </TabPanel>
          <TabPanel value="three">
            <EmptyState
              icon={<GageIcon size={30} />}
              title="An empty state says what would be here"
              action={<Button variant="secondary">And offers the next step</Button>}
            >
              It never shows made-up numbers to look busy.
            </EmptyState>
          </TabPanel>
        </Tabs>
      </Block>

      <Block title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialog(true)}>
            Dialog
          </Button>
          <Button variant="secondary" onClick={() => setSheet(true)}>
            Sheet
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast({ kind: "success", title: "Committed", body: "Reveal opens in 2 blocks." })
            }
          >
            Success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast({
                kind: "error",
                title: "Your reveal window closed 12 blocks ago",
                body: "The claim is still open if you want to try again.",
              })
            }
          >
            Error toast
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted">Press ⌘K anywhere for the command menu.</p>
        <Dialog
          open={dialog}
          onOpenChange={setDialog}
          title="A dialog"
          description="Dialogs always have a title and trap focus."
        >
          <Button onClick={() => setDialog(false)}>Close</Button>
        </Dialog>
        <Sheet
          open={sheet}
          onOpenChange={setSheet}
          title="A sheet"
          description="Used for the break tray and the mobile menu."
        >
          <Button onClick={() => setSheet(false)}>Close</Button>
        </Sheet>
      </Block>

      <Block title="Code and skeleton">
        <div className="grid gap-6 lg:grid-cols-2">
          <CodeViewer
            filename="check.gno"
            code={
              "func check(input string) error {\n\txs, err := pg.Ints(input)\n\tif err != nil {\n\t\treturn nil // not a counterexample\n\t}\n\treturn verify(sorts.Sort(xs), xs)\n}\n"
            }
          />
          <Card className="space-y-3 p-5">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-9 w-32" />
          </Card>
        </div>
      </Block>
    </>
  );
}
