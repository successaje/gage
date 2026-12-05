import { expect, test, type Page } from "@playwright/test";

// One journey, in order, on a seeded local chain:
//   browse without a wallet → throw down a claim on the buggy sort →
//   try an input → commit and reveal as a second account → see the payout →
//   throw down a short claim on the sound sort and see it Held.

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
let brokenClaimUrl = "";

async function connect(page: Page, who: "author" | "challenger") {
  const account = page.getByRole("button", { name: /^Account g1/ });
  if (await account.isVisible().catch(() => false)) {
    await account.click();
    await page.getByRole("menuitem", { name: "Disconnect" }).click();
  }
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", {
      name: who === "author" ? /Author of the example claims/ : /play the challenger/,
    })
    .click();
  await expect(page.getByRole("button", { name: /^Account g1/ })).toBeVisible();
}

async function throwDown(
  page: Page,
  opts: {
    target: string;
    name: string;
    title: string;
    stake: string;
    blocks: string;
    probe: string;
    probeBreaks: boolean;
  },
) {
  await page.goto("/new");
  await expect(page.getByRole("heading", { name: "What kind of claim?" })).toBeVisible();
  await page.getByRole("radio", { name: /Sorted permutation/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Package under test").fill(opts.target);
  await page.getByLabel("Claim name").fill(opts.name);
  await expect(page.getByText(/Found on chain/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Write the check" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Title").fill(opts.title);
  await page.getByRole("button", { name: "Continue" }).click();

  // Signature 1 of 2: deploy. The dialog explains it before signing.
  await page.getByRole("button", { name: "Deploy the claim" }).click();
  const deploy = page.getByRole("dialog");
  await expect(deploy.getByText("Nothing is at stake yet")).toBeVisible();
  await deploy.getByRole("button", { name: "Deploy", exact: true }).click();

  // Test the deployed, unstaked claim with a free query.
  await expect(page.getByRole("heading", { name: "Test it before you stake" })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByLabel("Input").fill(opts.probe);
  await page.getByRole("button", { name: "Try it" }).click();
  await expect(
    page.getByText(
      opts.probeBreaks ? /This input breaks the claim/ : /The claim holds for this input/,
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // Signature 2 of 2: stake.
  await page.getByLabel("Stake in GNOT").fill(opts.stake);
  await page.getByLabel("Open for how many blocks?").fill(opts.blocks);
  await page.getByRole("button", { name: "Stake and open the claim" }).click();
  const stake = page.getByRole("dialog");
  await expect(stake.getByText(/There is no early withdrawal/)).toBeVisible();
  await stake.getByRole("button", { name: `Stake ${opts.stake} GNOT` }).click();

  await expect(page.getByRole("heading", { name: "Your gage is down" })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole("link", { name: "Open the claim" }).click();
  await expect(page).toHaveURL(/\/claims\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: opts.title })).toBeVisible();
  return page.url();
}

test("browse without a wallet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Stake on your code");
  // The live strip shows numbers read from the chain, not placeholders.
  await expect(page.getByText(/Read from Local \(gnodev\)/)).toBeVisible();

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Explore" })
    .click();
  await expect(page.getByRole("heading", { name: "Explore claims" })).toBeVisible();
  const first = page.locator('a[href^="/claims/"]').first();
  await expect(first).toBeVisible();
  await first.click();

  // The claim's source is fetched from the chain and shown.
  await page.getByRole("tab", { name: "Source" }).click();
  await expect(page.getByText(/Fetched from the chain just now/)).toBeVisible();
  await expect(page.getByText("func check(input string) error").first()).toBeVisible();

  // Trying an input is free and needs no wallet.
  await page.getByLabel("Input").fill("3,1,2");
  await page.getByRole("button", { name: "Try it" }).click();
  await expect(
    page.getByText(/The claim holds for this input|This input breaks the claim/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect", exact: true })).toBeVisible();
});

test("throw down a claim on the buggy sort", async ({ page }) => {
  await page.goto("/");
  await connect(page, "author");
  brokenClaimUrl = await throwDown(page, {
    target: "gno.land/p/gage/examples/quicksort",
    name: `e2ebug${stamp}`,
    title: `E2E buggy sort ${stamp}`,
    stake: "5",
    blocks: "500",
    probe: "3,1,2",
    probeBreaks: false,
  });
  await expect(page.getByText("At stake", { exact: true }).first()).toBeVisible();
});

test("try, commit, reveal and get paid as a second account", async ({ page }) => {
  expect(brokenClaimUrl).not.toBe("");
  await page.goto(brokenClaimUrl);
  await connect(page, "challenger");

  await page.getByLabel("Input").fill("2,2");
  await page.getByRole("button", { name: "Try it" }).click();
  await expect(page.getByText(/This input breaks the claim/)).toBeVisible();

  await page.getByRole("button", { name: "Commit to this input" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Commit", exact: true }).click();

  // The receipt is in this browser, and the reveal opens after the delay.
  const reveal = page.getByRole("button", { name: "Reveal", exact: true });
  await expect(reveal).toBeVisible({ timeout: 60_000 });
  const stored = await page.evaluate(() => localStorage.getItem("gage.receipts.v1") ?? "");
  expect(stored).toContain('"input":"2,2"');

  await reveal.click();
  await page.getByRole("dialog").getByRole("button", { name: "Reveal", exact: true }).click();

  await expect(page.getByText(/You broke this claim/).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("status").getByText("5 GNOT").first()).toBeVisible();
  await expect(page.getByText("Paid to the breaker").first()).toBeVisible();
  await expect(page.getByText("Broken", { exact: true }).first()).toBeVisible();

  // It shows on the breaker's profile and in the Hall.
  await page.goto("/hall?tab=breakers");
  await expect(page.getByRole("table", { name: "Breakers by GNOT earned" })).toBeVisible();
});

test("a claim nobody breaks is Held after expiry", async ({ page }) => {
  await page.goto("/");
  await connect(page, "author");
  await throwDown(page, {
    target: "gno.land/p/gage/examples/sorts",
    name: `e2eheld${stamp}`,
    title: `E2E sound sort ${stamp}`,
    stake: "1",
    blocks: "30",
    probe: "2,2",
    probeBreaks: false,
  });

  // Wait out the 30-block expiry (about 30s on the local chain), then settle.
  const settle = page.getByRole("button", { name: "Settle and return stakes" });
  await expect(settle).toBeVisible({ timeout: 90_000 });
  await settle.click();
  await page.getByRole("dialog").getByRole("button", { name: "Settle", exact: true }).click();

  await expect(page.getByText("Held", { exact: true }).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Returned to backers")).toBeVisible();
  await expect(page.getByText("Standing earned").first()).toBeVisible();
});

// Every page, in both themes and at a phone width: it must render its main
// heading, produce no console errors and never scroll sideways.
const PAGES = [
  "/",
  "/claims",
  "/claims?view=list",
  "/claims/1",
  "/new",
  "/me/breaks",
  "/hall",
  "/hall?tab=pots",
  "/activity",
  "/docs",
  "/docs/writing-claims",
  "/docs/contracts",
  "/badge/1",
  "/settings",
  "/styleguide",
  "/no-such-page",
  "/u/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
];

for (const theme of ["dark", "light"] as const) {
  for (const [label, viewport] of [
    ["desktop", { width: 1280, height: 900 }],
    ["mobile", { width: 375, height: 812 }],
  ] as const) {
    test(`every page renders cleanly (${theme}, ${label})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript((t) => localStorage.setItem("gage.theme", t), theme);
      const errors: string[] = [];
      page.on("console", (m) => {
        // The 404 page is expected to log one failed resource: itself.
        if (m.type() === "error" && !/404 \(Not Found\)/.test(m.text()))
          errors.push(`${page.url()}: ${m.text().slice(0, 300)}`);
      });
      page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));

      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
      }
      // The footer's live block height proves the status query works.
      await expect(page.getByRole("contentinfo").getByText(/block\s+[\d,]+/)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
}
