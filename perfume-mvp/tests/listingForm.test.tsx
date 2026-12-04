// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const insert = vi.hoisted(() => vi.fn(async (_rows: Record<string, unknown>[]) => ({ ok: ["new-id"], failed: [] as { index: number; message: string }[] })));
const st = vi.hoisted(() => ({ settings: null as null | Record<string, unknown> }));
const cost = vi.hoisted(() => vi.fn(async (_id: string, _c: unknown) => {}));

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => <img src={p.src} alt={p.alt} /> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/hooks/useSessionUserId", () => ({ useSessionUserId: () => "u1" }));
vi.mock("@/lib/queries/profile", () => ({ fetchMyProfile: async () => ({ id: "u1", whatsapp_number: null, contact_number: null, messenger_link: null }) }));
vi.mock("@/lib/queries/storage", () => ({ uploadToBucket: async () => ["https://img.test/a.jpg"] }));
vi.mock("@/lib/queries/sellerTools", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries/sellerTools")>("@/lib/queries/sellerTools");
  return { ...actual, fetchSettings: async () => st.settings ?? actual.DEFAULT_SETTINGS, bulkInsertListings: insert, saveCost: cost, fetchListingById: async () => null };
});
vi.mock("@/lib/hooks/usePerfumeAutocomplete", () => ({
  usePerfumeAutocomplete: () => ({
    brandSuggestions: () => [], nameSuggestions: () => [], subBrandSuggestions: () => [],
    onNameSelect: (_n: string, b: string) => ({ brand: b, sub_brand: null }), knownBrands: () => ["Dior"],
  }),
}));

import ListingForm from "@/app/dashboard/listings/listingComponents/ListingForm";

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><ListingForm /></QueryClientProvider>);
}
async function addPhoto(container: HTMLElement) {
  const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await screen.findByRole("button", { name: "Remove photo" });
}

beforeEach(() => { st.settings = null; insert.mockClear(); cost.mockClear(); localStorage.clear(); });
afterEach(cleanup);

describe("ListingForm", () => {
  it("warns when the seller has no contact method", async () => {
    setup();
    expect(await screen.findByText(/Where should buyers message you/)).toBeTruthy();
  });

  it("blocks posting without a photo", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText("Dior"), "Dior");
    await userEvent.type(screen.getByPlaceholderText("Sauvage"), "Sauvage");
    await userEvent.click(screen.getByRole("button", { name: "Post listing" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/photo/i);
    expect(insert).not.toHaveBeenCalled();
  });

  it("posts a decant listing: per-ml rate fills the size prices", async () => {
    const { container } = setup();
    await addPhoto(container);
    await userEvent.type(screen.getByPlaceholderText("Dior"), "Creed");
    await userEvent.type(screen.getByPlaceholderText("Sauvage"), "Aventus");
    await userEvent.click(screen.getByRole("radio", { name: /Decants/ }));
    await userEvent.type(screen.getByPlaceholderText("e.g. 120"), "180");
    await userEvent.click(screen.getByRole("button", { name: "5 ml" }));
    await userEvent.click(screen.getByRole("button", { name: "10 ml" }));
    expect((screen.getByLabelText("Price for 5 ml") as HTMLInputElement).value).toBe("900");
    expect((screen.getByLabelText("Price for 10 ml") as HTMLInputElement).value).toBe("1800");
    // editing one price by hand sticks
    fireEvent.change(screen.getByLabelText("Price for 10 ml"), { target: { value: "1700" } });
    await userEvent.click(screen.getByRole("button", { name: "Post listing" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0]![0][0]).toMatchObject({
      brand: "Creed", perfume_name: "Aventus", type: "decant", price: null, images: ["https://img.test/a.jpg"],
      decant_options: [{ ml: 5, price: 900 }, { ml: 10, price: 1700 }],
    });
  });

  it("posts a full bottle and saves the private cost + suggested price", async () => {
    const { container } = setup();
    await addPhoto(container);
    await userEvent.type(screen.getByPlaceholderText("Dior"), "Dior");
    await userEvent.type(screen.getByPlaceholderText("Sauvage"), "Sauvage EDP");
    await userEvent.click(screen.getByRole("button", { name: "100 ml" }));
    await userEvent.click(screen.getByRole("button", { name: /Want to see your profit/ }));
    fireEvent.change(screen.getByLabelText(/What you paid/), { target: { value: "10000" } });
    await userEvent.click(screen.getByRole("button", { name: /Suggest a price/ }));
    expect((screen.getByPlaceholderText("e.g. 12500") as HTMLInputElement).value).toBe("12000");
    await userEvent.click(screen.getByRole("button", { name: "Post listing" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0]![0][0]).toMatchObject({ type: "intact", bottle_size_ml: 100, price: 12000, decant_options: [] });
    await waitFor(() => expect(cost).toHaveBeenCalledWith("new-id", { cost_total: 10000, cost_bottle_ml: 100 }));
  });

  const detailed = { default_margin_pct: 20, round_to: 10, per_ml_rate: null, pricing_mode: "detailed", cost_recipe: { waste_pct: 10, margin_type: "pct", margin_value: 15, lines: [{ id: "bottle", name: "Bottle", default: 0, sizes: { "5": 40 } }, { id: "pack", name: "Packaging", default: 10, whole: true }] } };

  it("detailed mode: cost entered first, then tapping sizes fills prices from the cost lines", async () => {
    st.settings = detailed;
    const { container } = setup();
    await addPhoto(container);
    await userEvent.click(screen.getByRole("radio", { name: /Decants/ }));
    fireEvent.change(await screen.findByLabelText(/What you paid/), { target: { value: "3000" } });
    fireEvent.change(screen.getByLabelText(/Bottle size you bought/), { target: { value: "100" } });
    await userEvent.click(screen.getByRole("button", { name: "5 ml" }));
    expect((screen.getByLabelText("Price for 5 ml") as HTMLInputElement).value).toBe("250");
    // any ml size works, and it uses the line defaults (no bottle line for 7 ml): (30*7*1.1 + 10) * 1.15 = 275.4 -> 280
    const other = screen.getByLabelText(/Other size in ml/);
    fireEvent.change(other, { target: { value: "7" } });
    fireEvent.keyDown(other, { key: "Enter" });
    expect((screen.getByLabelText("Price for 7 ml") as HTMLInputElement).value).toBe("280");
  });

  it("detailed mode: changing a cost line for one size updates only that size's price and is saved with the listing", async () => {
    st.settings = detailed;
    const { container } = setup();
    await addPhoto(container);
    await userEvent.type(screen.getByPlaceholderText("Dior"), "Creed");
    await userEvent.type(screen.getByPlaceholderText("Sauvage"), "Aventus");
    await userEvent.click(screen.getByRole("radio", { name: /Decants/ }));
    fireEvent.change(await screen.findByLabelText(/What you paid/), { target: { value: "3000" } });
    fireEvent.change(screen.getByLabelText(/Bottle size you bought/), { target: { value: "100" } });
    await userEvent.click(screen.getByRole("button", { name: "5 ml" }));
    await userEvent.click(screen.getByRole("button", { name: "10 ml" }));
    await userEvent.click(screen.getAllByRole("button", { name: "See / change costs" })[0]!);
    fireEvent.change(screen.getByLabelText("Bottle for 5 ml"), { target: { value: "60" } }); // (165+60+10)*1.15 = 270.25 -> 270
    expect((screen.getByLabelText("Price for 5 ml") as HTMLInputElement).value).toBe("270");
    expect((screen.getByLabelText("Price for 10 ml") as HTMLInputElement).value).toBe("390"); // (330+10)*1.15 = 391 -> 390
    await userEvent.click(screen.getByRole("button", { name: "Post listing" }));
    await waitFor(() => expect(cost).toHaveBeenCalledWith("new-id", { cost_total: 3000, cost_bottle_ml: 100, line_overrides: { "5": { bottle: 60 } } }));
  });

  it("detailed mode: no bottle ml means no suggestion and no NaN", async () => {
    st.settings = detailed;
    const { container } = setup();
    await addPhoto(container);
    await userEvent.click(screen.getByRole("radio", { name: /Decants/ }));
    await userEvent.click(screen.getByRole("button", { name: "5 ml" }));
    fireEvent.change(await screen.findByLabelText(/What you paid/), { target: { value: "3000" } });
    await userEvent.click(screen.getByRole("button", { name: /Suggest a price/ }));
    expect((screen.getByLabelText("Price for 5 ml") as HTMLInputElement).value).toBe("");
  });

  it("'Post & add another' keeps the details but clears photos", async () => {
    const { container } = setup();
    await addPhoto(container);
    await userEvent.type(screen.getByPlaceholderText("Dior"), "Dior");
    await userEvent.type(screen.getByPlaceholderText("Sauvage"), "Sauvage");
    await userEvent.click(screen.getByRole("button", { name: "100 ml" }));
    await userEvent.type(screen.getByPlaceholderText("e.g. 12500"), "12000");
    await userEvent.click(screen.getByRole("button", { name: /add another/i }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull());
    expect((screen.getByPlaceholderText("Sauvage") as HTMLInputElement).value).toBe("Sauvage");
  });
});
