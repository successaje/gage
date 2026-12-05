"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { NETWORKS, type NetworkId } from "@/lib/gno/networks";
import { downloadText, receipts } from "@/lib/gno/receipts";
import { useAllReceipts, useHeight, useReceipts } from "@/lib/hooks/chain";
import { useSettings } from "@/lib/hooks/settings";

function Section({
  title,
  children,
  hint,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-border py-8 md:grid-cols-[16rem_1fr]">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

function Choice({
  checked,
  onSelect,
  title,
  body,
  disabled,
}: {
  checked: boolean;
  onSelect(): void;
  title: string;
  body?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-md border p-3.5 text-left transition-colors disabled:opacity-50",
        checked ? "border-ember bg-surface-1" : "border-border hover:border-border-strong",
      )}
    >
      <span
        className={cn(
          "mt-1 grid size-4 shrink-0 place-items-center rounded-full border",
          checked ? "border-ember" : "border-border-strong",
        )}
        aria-hidden="true"
      >
        {checked && <span className="size-2 rounded-full bg-ember" />}
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {body && <span className="mt-0.5 block text-sm text-muted">{body}</span>}
      </span>
    </button>
  );
}

export function SettingsView() {
  const { network, setNetwork, theme, setTheme, motion, setMotion } = useSettings();
  const height = useHeight();
  const mine = useReceipts();
  const all = useAllReceipts();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [importErr, setImportErr] = useState<string | null>(null);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings">Stored in this browser only.</PageHeader>

      <Section title="Network" hint="Which chain the site reads from and sends transactions to.">
        <div role="radiogroup" aria-label="Network" className="space-y-2.5">
          {(Object.keys(NETWORKS) as NetworkId[]).map((id) => {
            const n = NETWORKS[id];
            return (
              <Choice
                key={id}
                checked={network.id === id}
                disabled={!n.enabled}
                onSelect={() => setNetwork(id)}
                title={`${n.name} · ${n.chainId}`}
                body={n.note ?? (n.registry ? n.rpc : `${n.rpc} · Gage is not deployed here yet`)}
              />
            );
          })}
        </div>
        <p className="mt-3 text-sm text-muted" aria-live="polite">
          {height.isError
            ? `${network.name} is not answering at ${network.rpc}.`
            : height.data
              ? `Connected. Latest block: ${height.data.toLocaleString("en-US")}.`
              : "Connecting…"}
        </p>
      </Section>

      <Section title="Theme">
        <div role="radiogroup" aria-label="Theme" className="grid gap-2.5 sm:grid-cols-2">
          <Choice
            checked={theme === "dark"}
            onSelect={() => setTheme("dark")}
            title="Dark"
            body="Iron and ember."
          />
          <Choice
            checked={theme === "light"}
            onSelect={() => setTheme("light")}
            title="Light"
            body="Paper and ember."
          />
        </div>
      </Section>

      <Section
        title="Motion"
        hint="Animations show cause and effect. With reduced motion they become plain fades."
      >
        <div role="radiogroup" aria-label="Motion" className="grid gap-2.5 sm:grid-cols-2">
          <Choice
            checked={motion === "system"}
            onSelect={() => setMotion("system")}
            title="Follow my system"
            body="Uses your operating system's reduce-motion setting."
          />
          <Choice
            checked={motion === "reduced"}
            onSelect={() => setMotion("reduced")}
            title="Reduce motion"
            body="Always, on this site."
          />
        </div>
      </Section>

      <Section
        title="Break receipts"
        hint="A receipt holds the input and salt needed to reveal a commit. Export them to back them up or move to another device. The CLI uses the same file format."
      >
        <p className="text-sm">
          <span className="tnum">{all.length}</span> {all.length === 1 ? "receipt" : "receipts"} in
          this browser
          {all.length !== mine.length && (
            <>
              , <span className="tnum">{mine.length}</span> for {network.name}
            </>
          )}
          .
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={all.length === 0}
            onClick={() => downloadText("gage-receipts.json", receipts.export(all))}
          >
            <Download size={15} aria-hidden="true" /> Export all
          </Button>
          <Button variant="secondary" onClick={() => file.current?.click()}>
            <Upload size={15} aria-hidden="true" /> Import a file
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Receipt file to import"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setImportErr(null);
              try {
                const added = receipts.import(await f.text());
                toast({
                  kind: "success",
                  title:
                    added === 0
                      ? "Already imported"
                      : `Imported ${added} ${added === 1 ? "receipt" : "receipts"}`,
                  body: "Pending commits appear in the break tray once you connect the account that made them.",
                });
              } catch (err) {
                setImportErr(
                  err instanceof SyntaxError
                    ? "That file is not valid JSON."
                    : (err as Error).message,
                );
              }
            }}
          />
        </div>
        {importErr && (
          <p role="alert" className="mt-3 text-sm text-broken-ink">
            {importErr}
          </p>
        )}
      </Section>
    </div>
  );
}
