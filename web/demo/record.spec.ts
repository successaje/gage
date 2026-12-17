import { expect, test, type Locator, type Page } from "@playwright/test";

// Records a walk through Gage: a tour of the Onyx testnet deployment, then a
// full break on a local chain (where the app's dev wallet can sign).
// The captions say which network each part runs on.

const REGISTRY_GNOWEB =
  "https://onyx.testnets.gno.land/r/g19d0542l4vx60axmj5yhune5u2a7tcqaja0ak97/gage";
const BREAKING_INPUT = "2,2";
const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

// A caption bar and a visible pointer, re-created on every page load.
const overlay = () => {
  const mount = () => {
    if (document.getElementById("demo-cap")) return;
    const cap = document.createElement("div");
    cap.id = "demo-cap";
    cap.style.cssText =
      "position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:99999;max-width:1100px;" +
      "padding:14px 26px;border-radius:14px;background:rgba(11,13,16,.92);color:#e8ecf1;" +
      "font:500 22px/1.35 ui-sans-serif,system-ui,sans-serif;text-align:center;" +
      "border:1px solid rgba(255,122,61,.55);box-shadow:0 18px 60px -10px rgba(0,0,0,.8);" +
      "transition:opacity .3s;opacity:0;pointer-events:none";
    const dot = document.createElement("div");
    dot.id = "demo-cur";
    dot.style.cssText =
      "position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;" +
      "background:rgba(255,122,61,.45);border:2px solid #ff7a3d;pointer-events:none;left:-50px;top:-50px;" +
      "transition:transform .12s";
    // Hide the framework's development badge.
    const hide = document.createElement("style");
    hide.textContent = "nextjs-portal{display:none!important}";
    document.documentElement.append(cap, dot, hide);
    document.addEventListener("mousemove", (e) => {
      dot.style.left = e.clientX + "px";
      dot.style.top = e.clientY + "px";
    });
    document.addEventListener("mousedown", () => (dot.style.transform = "scale(.6)"));
    document.addEventListener("mouseup", () => (dot.style.transform = ""));
    const show = (t: string) => {
      cap.textContent = t;
      cap.style.opacity = t ? "1" : "0";
    };
    (window as unknown as { __cap: (t: string) => void }).__cap = show;
    show(sessionStorage.getItem("demo.cap") ?? "");
  };
  if (document.documentElement) mount();
  document.addEventListener("DOMContentLoaded", mount);
};

// DEMO_CAPTIONS=0 records clean footage, for a cut that has a voiceover.
const CAPTIONS = process.env.DEMO_CAPTIONS !== "0";

async function caption(page: Page, shown: string, hold = 0) {
  const text = CAPTIONS ? shown : "";
  await page.evaluate((t) => {
    sessionStorage.setItem("demo.cap", t);
    (window as unknown as { __cap?: (t: string) => void }).__cap?.(t);
  }, text);
  if (hold) await pause(page, hold);
}

/** Moves the pointer to an element, then clicks it. */
async function click(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 28 });
  await pause(page, 250);
  await target.click();
}

async function scroll(page: Page, by: number, ms = 1600) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), by);
  await pause(page, ms);
}

async function useNetwork(page: Page, id: "onyx" | "local") {
  await page.evaluate((n) => {
    localStorage.setItem("gage.network", n);
    localStorage.setItem("gage.theme", "dark");
  }, id);
  await page.reload();
}

/** Waits for something read from the chain; reloads if the RPC is slow. */
async function chain(page: Page, target: Locator, tries = 8) {
  for (let i = 0; i < tries; i++) {
    try {
      await expect(target).toBeVisible({ timeout: 12_000 });
      return;
    } catch {
      await page.reload();
    }
  }
  await expect(target).toBeVisible();
}

const quicksortCard = (page: Page) =>
  page
    .locator('a[href^="/claims/"]', { hasText: "quicksort.Sort returns a sorted permutation" })
    .first();

async function tryInput(page: Page) {
  const input = page.getByLabel("Input");
  await click(page, input);
  await input.pressSequentially(BREAKING_INPUT, { delay: 220 });
  await click(page, page.getByRole("button", { name: "Try it" }));
}

// ---- Part 1: the testnet deployment ----
test("testnet", async ({ page }) => {
  await page.addInitScript(overlay);
  await page.goto("/");
  await useNetwork(page, "onyx");

  await caption(
    page,
    "Gage: stake GNOT on a claim about your code. The chain pays whoever breaks it.",
  );
  await chain(page, page.getByText(/Read from Onyx testnet/));
  await pause(page, 9000);
  await caption(
    page,
    "This is live on the Gno.land Onyx testnet. Every number is read from the chain.",
  );
  await scroll(page, 520, 3500);
  await caption(
    page,
    "An author stakes behind a claim. Anyone can try inputs for free. A break pays the whole pot.",
  );
  await scroll(page, 520, 5000);
  await scroll(page, -1100, 1500);

  await click(
    page,
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Explore" }),
  );
  await caption(page, "Five example claims are deployed and staked on testnet.");
  await chain(page, quicksortCard(page));
  await pause(page, 4000);

  await click(page, quicksortCard(page));
  await caption(
    page,
    "A claim is a small Gno function. The app fetches its source from the chain.",
  );
  await chain(page, page.getByRole("tab", { name: "Source" }));
  await pause(page, 2500);
  await click(page, page.getByRole("tab", { name: "Source" }));
  await chain(page, page.getByText("func check(input string) error").first());
  await pause(page, 5000);

  await caption(page, "Trying an input is a free read-only query: no wallet, no gas.");
  await tryInput(page);
  await chain(page, page.getByText(/This input breaks the claim/), 3);
  await caption(
    page,
    "This input breaks the claim. Revealing it on chain would pay the pot.",
    5000,
  );

  await caption(page, "");
  try {
    await page.goto(REGISTRY_GNOWEB, { timeout: 40_000 });
    await caption(
      page,
      "The registry realm also renders its own pages in gnoweb, with no frontend at all.",
      6000,
    );
  } catch {
    // gnoweb is not answering; the tour continues without it.
  }
});

// ---- Part 2: a full break on a local chain ----
test("local", async ({ page }) => {
  await page.addInitScript(overlay);
  await page.goto("/");
  await useNetwork(page, "local");
  await caption(
    page,
    "Now the full break. This part runs on a local chain, where a dev wallet can sign.",
  );
  await chain(page, page.getByText(/Read from/));
  await pause(page, 4500);

  await click(
    page,
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Explore" }),
  );
  await chain(page, quicksortCard(page));
  await click(page, quicksortCard(page));
  await chain(page, page.getByLabel("Input"));

  await caption(page, "Connect as a challenger, a different account from the author.");
  await click(page, page.getByRole("button", { name: "Connect", exact: true }));
  await pause(page, 1200);
  await click(page, page.getByRole("dialog").getByRole("button", { name: /play the challenger/ }));
  await expect(page.getByRole("button", { name: /^Account g1/ })).toBeVisible();
  await pause(page, 1500);

  await caption(page, "Find a breaking input.");
  await tryInput(page);
  await expect(page.getByText(/This input breaks the claim/)).toBeVisible();
  await pause(page, 2500);

  await caption(page, "Commit: only a hash of the input goes on chain, so nobody can copy it.");
  await click(page, page.getByRole("button", { name: "Commit to this input" }));
  await pause(page, 3500);
  await click(page, page.getByRole("dialog").getByRole("button", { name: "Commit", exact: true }));

  const reveal = page.getByRole("button", { name: "Reveal", exact: true });
  await expect(reveal).toBeVisible({ timeout: 90_000 });
  await caption(page, "Two blocks later, reveal the input.");
  await pause(page, 1500);
  await click(page, reveal);
  await pause(page, 3500);
  await click(page, page.getByRole("dialog").getByRole("button", { name: "Reveal", exact: true }));

  await expect(page.getByText(/You broke this claim/).first()).toBeVisible({ timeout: 90_000 });
  await caption(
    page,
    "The registry ran the claim, it failed, and the whole pot was paid in that same transaction.",
    7000,
  );
  await scroll(page, 500, 3500);

  await page.goto("/hall?tab=breakers");
  await caption(page, "Breaks and held claims build a public record for breakers and authors.");
  await chain(page, page.getByRole("table", { name: "Breakers by GNOT earned" }));
  await pause(page, 5000);

  await page.goto("/");
  await caption(page, "Gage. Open source: github.com/successaje/gage", 6000);
});
