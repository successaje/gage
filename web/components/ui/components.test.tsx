import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { ClaimCard, cleanTitle, isExample } from "@/components/claim/claim-card";
import { SettingsProvider } from "@/lib/hooks/settings";
import type { ClaimSummary } from "@/lib/gno/registry";
import { Amount, EmptyState, Pagination, StatePill } from "./basics";
import { BlockCountdown } from "./block-countdown";
import { Field, Input } from "./input";

const wrap = (ui: React.ReactNode) =>
  render(
    <SettingsProvider>
      <TooltipProvider>{ui}</TooltipProvider>
    </SettingsProvider>,
  );

const claim = (over: Partial<ClaimSummary> = {}): ClaimSummary => ({
  id: 7,
  path: "gno.land/r/x/c",
  author: "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
  title: "Example: Sort is sorted",
  target: "gno.land/p/x/sorts",
  state: "open",
  pot: 25_000_000,
  createdHeight: 1,
  openedHeight: 2,
  openedTime: 0,
  expiry: 1562,
  backers: 1,
  commits: 1,
  failedTries: 0,
  panicsPass: false,
  payout: 0,
  brokenBy: "",
  brokenHeight: 0,
  heldHeight: 0,
  standing: 39,
  height: 2,
  ...over,
});

describe("StatePill", () => {
  it("names every state in words, not colour alone", () => {
    for (const [state, label] of [
      ["open", "Open"],
      ["expiring", "Expiring"],
      ["broken", "Broken"],
      ["held", "Held"],
      ["pending", "Not staked"],
    ] as const) {
      const { unmount } = render(<StatePill state={state} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    }
  });
});

describe("Amount", () => {
  it("shows GNOT and is focusable so the exact ugnot tooltip is reachable by keyboard", () => {
    wrap(<Amount ugnot={1_500_000} />);
    const el = screen.getByText("1.5");
    expect(el).toHaveAttribute("tabindex", "0");
    expect(el).toHaveTextContent("1.5GNOT");
  });
});

describe("BlockCountdown", () => {
  it("always shows time and blocks together", () => {
    wrap(<BlockCountdown from={0} to={1560} height={0} label="until expiry" />);
    // The local network estimates 1s per block.
    expect(screen.getByText("~26m · 1,560 blocks")).toBeInTheDocument();
    expect(screen.getByText("until expiry")).toBeInTheDocument();
  });
  it("says now when the target height is reached", () => {
    wrap(<BlockCountdown from={0} to={10} height={12} />);
    expect(screen.getByText("now")).toBeInTheDocument();
  });
});

describe("ClaimCard", () => {
  it("labels example claims and links to the claim", () => {
    wrap(<ClaimCard claim={claim()} />);
    expect(screen.getByText("Example")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/claims/7");
    expect(screen.getByText("Sort is sorted")).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();
  });
  it("shows what was paid for a broken claim and Standing for a held one", () => {
    const { unmount } = wrap(
      <ClaimCard claim={claim({ state: "broken", pot: 0, payout: 5_000_000, brokenHeight: 99 })} />,
    );
    expect(screen.getByText("Paid to breaker")).toBeInTheDocument();
    unmount();
    wrap(<ClaimCard claim={claim({ state: "held", pot: 0, standing: 1234 })} />);
    expect(screen.getByText("Standing earned")).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
  });
  it("recognises the Example prefix only at the start", () => {
    expect(isExample("Example: x")).toBe(true);
    expect(isExample("An example of x")).toBe(false);
    expect(cleanTitle("Example: x")).toBe("x");
  });
});

describe("Field", () => {
  it("wires the error to the input for screen readers", () => {
    render(
      <Field label="Stake" error="The minimum stake is 1 GNOT.">
        {(p) => <Input {...p} />}
      </Field>,
    );
    const input = screen.getByLabelText("Stake");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("The minimum stake is 1 GNOT.");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });
});

describe("EmptyState and Pagination", () => {
  it("renders a titled empty state with its action", () => {
    render(
      <EmptyState title="Nothing yet" action={<button>Do it</button>}>
        Explained.
      </EmptyState>,
    );
    expect(screen.getByRole("heading", { name: "Nothing yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Do it" })).toBeInTheDocument();
  });
  it("hides pagination for a single page and disables the ends", () => {
    const { container, rerender } = render(<Pagination page={1} pages={1} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Pagination page={1} pages={3} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  });
});
