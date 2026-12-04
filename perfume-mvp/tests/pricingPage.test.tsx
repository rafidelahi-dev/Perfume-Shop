// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const RECIPE = { waste_pct: 10, vials: { "5": 40 }, packaging: 10, margin_type: "pct", margin_value: 15 };
const t = vi.hoisted(() => ({ saveSettings: vi.fn(async (_s: unknown) => {}), hang: false }));

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/hooks/useSessionUserId", () => ({ useSessionUserId: () => "u1" }));
vi.mock("@/lib/queries/listings", () => ({ fetchMyListings: async () => [] }));
vi.mock("@/lib/queries/sellerTools", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries/sellerTools")>("@/lib/queries/sellerTools");
  return {
    ...actual,
    fetchSettings: async () => (t.hang ? new Promise<never>(() => {}) : { default_margin_pct: 20, round_to: 10, per_ml_rate: null, pricing_mode: "detailed", cost_recipe: RECIPE }),
    fetchCosts: async () => ({}), fetchSales: async () => [], deleteSale: vi.fn(), saveCost: vi.fn(), saveSettings: t.saveSettings,
  };
});

import PricingPage from "@/app/dashboard/pricing/page";
const setup = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PricingPage /></QueryClientProvider>);
afterEach(() => { cleanup(); t.hang = false; });

describe("Pricing page tabs", () => {
  it("opens on Detailed for a detailed seller and shows the worked example", async () => {
    setup();
    const tab = await screen.findByRole("tab", { name: /detailed/i });
    await waitFor(() => expect(tab.getAttribute("aria-selected")).toBe("true"));
    expect(await screen.findByText(/5 ml sells for ৳250/)).toBeTruthy();
  });

  it("Simple tab shows the per-ml rate field; saving it keeps mode simple and keeps the recipe", async () => {
    setup();
    await waitFor(() => expect(screen.getByRole("tab", { name: /detailed/i }).getAttribute("aria-selected")).toBe("true"));
    await userEvent.click(screen.getByRole("tab", { name: /simple/i }));
    expect(screen.getByText(/Usual decant price per ml/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^save$/i }));
    expect(t.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ pricing_mode: "simple", cost_recipe: RECIPE }));
  });
});

describe("Pricing page save guard", () => {
  it("disables Save until settings have loaded so defaults never overwrite real values", async () => {
    t.hang = true;
    t.saveSettings.mockClear();
    setup();
    await userEvent.click(await screen.findByRole("tab", { name: /simple/i }));
    expect((screen.getByRole("button", { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole("tab", { name: /detailed/i }));
    expect((screen.getByRole("button", { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
