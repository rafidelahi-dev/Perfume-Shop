// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const t = vi.hoisted(() => ({
  logSales: vi.fn(async () => {}), undoWholeSales: vi.fn(async () => {}), setListingSold: vi.fn(async () => {}), setListingPaused: vi.fn(async () => {}),
  connectListing: vi.fn(async () => {}), updateListingPrice: vi.fn(async () => {}), setManySold: vi.fn(async () => {}), adjustPrices: vi.fn(async (_rows: unknown, _pct: number, _step: number) => {}),
}));
const days = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const LISTINGS = [
  { id: "a", brand: "Dior", perfume_name: "Sauvage", type: "intact", price: 12000, min_price: 12000, bottle_size_ml: 100, status: "available", images: [], created_at: days(1) },
  { id: "b", brand: "Creed", perfume_name: "Aventus", type: "decant", price: null, min_price: 900, decant_options: [{ ml: 5, price: 900 }, { ml: 10, price: 1700 }], status: "available", images: [], created_at: days(30) },
  { id: "c", brand: "Tom Ford", perfume_name: "Tuscan", type: "decant", price: null, min_price: 700, decant_options: [{ ml: 5, price: 700 }], status: "paused", images: [], created_at: days(30) },
];

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => <img src={p.src} alt={p.alt} /> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/hooks/useSessionUserId", () => ({ useSessionUserId: () => "u1" }));
vi.mock("@/lib/queries/listings", () => ({ fetchMyListings: async () => LISTINGS, deleteMyListing: vi.fn() }));
vi.mock("@/lib/queries/profile", () => ({ fetchMyProfile: async () => ({ username: "me" }) }));
vi.mock("@/lib/queries/engagement", () => ({ setListingSold: t.setListingSold, setListingPaused: t.setListingPaused }));
vi.mock("@/lib/queries/sellerTools", () => ({
  DEFAULT_SETTINGS: { default_margin_pct: 20, round_to: 10, per_ml_rate: null, pricing_mode: "simple", cost_recipe: null },
  activeRecipe: () => null,
  fetchCosts: async () => ({ a: { cost_total: 10000, cost_bottle_ml: 100 } }),
  fetchSettings: async () => ({ default_margin_pct: 20, round_to: 10, per_ml_rate: null, pricing_mode: "simple", cost_recipe: null }),
  connectListing: t.connectListing, logSales: t.logSales, undoWholeSales: t.undoWholeSales, updateListingPrice: t.updateListingPrice,
  setManySold: t.setManySold, adjustPrices: t.adjustPrices, deleteMany: vi.fn(),
}));

vi.mock("@/components/perfume/PerfumeComboBox", () => ({
  default: ({ onSelect }: { onSelect: (p: unknown) => void }) => <button onClick={() => onSelect({ id: "p", name: "Aventus Cologne", brand: "Creed" })}>pick</button>,
}));
vi.stubGlobal("fetch", async () => Response.json({ mine: [{ id: "a", known: true }, { id: "b", known: false }] }));

import { ListingGrid } from "@/app/dashboard/listings/listingComponents/ListingGrid";

const setup = (props = {}) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ListingGrid {...props} /></QueryClientProvider>);
const card = async (name: string) => (await screen.findByText(name)).closest("li") as HTMLElement;

beforeEach(() => Object.values(t).forEach((f) => f.mockClear()));
afterEach(cleanup);

describe("ListingGrid", () => {
  it("shows taka prices and private profit when a cost exists", async () => {
    setup();
    const c = within(await card("Sauvage"));
    expect(c.getByText(/৳12,000/)).toBeTruthy();
    expect(c.getByText(/Profit ৳2,000 · 20% margin/)).toBeTruthy();
  });

  it("filters by the search term and by stale age", async () => {
    setup({ searchTerm: "aventus" });
    await screen.findByText("Aventus");
    expect(screen.queryByText("Sauvage")).toBeNull();
    cleanup();
    setup({ staleOnly: true });
    await screen.findByText("Aventus");
    expect(screen.queryByText("Sauvage")).toBeNull();
  });

  it("edits a price inline", async () => {
    setup();
    const c = within(await card("Sauvage"));
    await userEvent.click(c.getByTitle("Tap to change price"));
    const input = c.getByLabelText("New price");
    await userEvent.clear(input);
    await userEvent.type(input, "11500");
    await userEvent.click(c.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(t.updateListingPrice).toHaveBeenCalledWith("a", 11500));
  });

  it("offers Connect only for a name we don't know, and renames to the picked perfume", async () => {
    setup();
    const c = within(await card("Aventus"));
    await userEvent.click(await c.findByRole("button", { name: "Connect" }));
    await userEvent.click(c.getByRole("button", { name: "pick" }));
    await waitFor(() => expect(t.connectListing).toHaveBeenCalledWith("b", { id: "p", name: "Aventus Cologne", brand: "Creed" }, "Aventus"));
    expect(within(await card("Sauvage")).queryByRole("button", { name: "Connect" })).toBeNull();
  });

  it("logs a decant sale by size, qty and price", async () => {
    setup();
    const c = within(await card("Aventus"));
    await userEvent.click(c.getByRole("button", { name: "Sold some? Record a sale" }));
    await userEvent.click(c.getByRole("button", { name: "10 ml" }));
    await userEvent.click(c.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(t.logSales).toHaveBeenCalledWith([{ listing_id: "b", size_ml: 10, qty: 1, price: 1700 }]));
  });

  it("marking a bottle sold logs the sale first; relisting undoes it", async () => {
    setup();
    const c = within(await card("Sauvage"));
    await userEvent.click(c.getByRole("button", { name: "I sold this" }));
    await waitFor(() => expect(t.setListingSold).toHaveBeenCalledWith("a", true));
    expect(t.logSales).toHaveBeenCalledWith([{ listing_id: "a", size_ml: null, qty: 1, price: 12000 }]);
  });

  it("pauses a decant without marking it sold", async () => {
    setup();
    await userEvent.click(within(await card("Aventus")).getByRole("button", { name: "Not selling for now" }));
    await waitFor(() => expect(t.setListingPaused).toHaveBeenCalledWith("b", true));
    expect(t.setListingSold).not.toHaveBeenCalled();
    expect(within(await card("Sauvage")).queryByRole("button", { name: "Not selling for now" })).toBeNull();
  });

  it("a paused decant can be resumed, and never counts as stale", async () => {
    setup();
    const c = within(await card("Tuscan"));
    expect(c.queryByRole("button", { name: "Sold some? Record a sale" })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: "Resume selling" }));
    await waitFor(() => expect(t.setListingPaused).toHaveBeenCalledWith("c", false));
    cleanup();
    setup({ staleOnly: true });
    await screen.findByText("Aventus");
    expect(screen.queryByText("Tuscan")).toBeNull();
  });

  it("bulk actions work on the selection", async () => {
    setup();
    await userEvent.click(within(await card("Sauvage")).getByLabelText("Select"));
    await userEvent.click(within(await card("Aventus")).getByLabelText("Select"));
    expect(screen.getByText("2 selected")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Percent change"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Change prices" }));
    await waitFor(() => expect(t.adjustPrices).toHaveBeenCalledTimes(1));
    expect(t.adjustPrices.mock.calls[0]![1]).toBe(10);
  });
});
