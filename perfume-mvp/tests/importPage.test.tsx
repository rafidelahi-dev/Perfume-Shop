// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TEMPLATE_CSV, type Draft } from "@/lib/bulkImport";

const insert = vi.hoisted(() => vi.fn(async (rows: unknown[]) => ({ ok: rows.map((_, i) => `id${i}`), failed: [] as { index: number; message: string }[] })));
const saveDrafts = vi.hoisted(() => vi.fn(async () => {}));
const deleteDrafts = vi.hoisted(() => vi.fn(async () => {}));
const stored = vi.hoisted(() => ({ drafts: [] as Draft[] }));

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => <img src={p.src} alt={p.alt} /> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/hooks/useSessionUserId", () => ({ useSessionUserId: () => "u1" }));
vi.mock("@/lib/queries/storage", () => ({ uploadToBucket: async (_b: string, files: File[]) => files.map((f) => `https://img.test/${f.name}`) }));
vi.mock("@/lib/hooks/usePerfumeAutocomplete", () => ({ usePerfumeAutocomplete: () => ({ knownBrands: () => ["Maison Alhambra", "Dior", "Armaf", "Creed"] }) }));
vi.mock("@/lib/queries/sellerTools", () => ({
  bulkInsertListings: insert, saveDrafts, deleteDrafts, fetchDrafts: async () => stored.drafts,
}));

import ImportPage from "@/app/dashboard/listings/import/page";

const setup = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ImportPage /></QueryClientProvider>);
const para = (t: string) => (_: string, el: Element | null) => el?.tagName === "P" && !!el.textContent?.includes(t);
const jpg = (n: string) => new File(["x"], n, { type: "image/jpeg" });

beforeEach(() => { insert.mockClear(); saveDrafts.mockClear(); deleteDrafts.mockClear(); stored.drafts = []; });
afterEach(cleanup);

describe("Import page", () => {
  it("reads a pasted WhatsApp list, flags missing photos, publishes after photos are added in order", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Dior Sauvage EDP/), "Dior Sauvage EDP 100ml sealed 12500tk\nArmaf Club de Nuit Intense partial 70ml 6500\nCreed Aventus decant 5ml 900 10ml 1700");
    await userEvent.click(screen.getByRole("button", { name: "Turn my list into listings" }));
    expect(await screen.findByText(para("0 of 3 ready"))).toBeTruthy();
    expect(screen.getAllByText(/Needs: photo/)).toHaveLength(3);
    expect((screen.getAllByLabelText("Brand") as HTMLInputElement[]).map((i) => i.value)).toEqual(["Dior", "Armaf", "Creed"]);

    const inputs = document.querySelectorAll('input[type="file"]');
    await userEvent.upload(inputs[0] as HTMLInputElement, [jpg("2.jpg"), jpg("1.jpg"), jpg("10.jpg")]);
    await waitFor(() => expect(screen.getByText(para("3 of 3 ready"))).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Publish 3 listings" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    // numeric filename order: 1, 2, 10 -> rows in order
    expect(rows.map((r) => (r.images as string[])[0])).toEqual(["https://img.test/1.jpg", "https://img.test/2.jpg", "https://img.test/10.jpg"]);
    expect(rows[0]).toMatchObject({ brand: "Dior", perfume_name: "Sauvage EDP", type: "intact", bottle_size_ml: 100, price: 12500 });
    expect(rows[1]).toMatchObject({ type: "partial", partial_left_ml: 70, price: 6500, bottle_size_ml: null });
    expect(rows[2]).toMatchObject({ type: "decant", price: null, decant_options: [{ ml: 5, price: 900 }, { ml: 10, price: 1700 }] });
    expect(await screen.findByText(/3 listings published/)).toBeTruthy();
  });

  it("imports the downloadable template file and fixes a row by hand", async () => {
    setup();
    const file = new File([TEMPLATE_CSV], "perfume-import-template.csv", { type: "text/csv" });
    await userEvent.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file);
    expect(await screen.findByText(para("0 of 3 ready"))).toBeTruthy();
    const price = screen.getAllByLabelText("Price")[0] as HTMLInputElement;
    expect(price.value).toBe("12500");
    await userEvent.clear(price);
    expect(screen.getAllByText(/Needs: photo, price/).length).toBe(1);
  });

  it("saves unfinished rows as drafts", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Dior Sauvage EDP/), "Dior Sauvage EDP 100ml sealed 12500tk");
    await userEvent.click(screen.getByRole("button", { name: "Turn my list into listings" }));
    await userEvent.click(await screen.findByRole("button", { name: /Save 1 for later/ }));
    await waitFor(() => expect(saveDrafts).toHaveBeenCalledTimes(1));
    expect((saveDrafts.mock.calls[0] as unknown[])[0]).toHaveLength(1);
  });

  it("brings saved drafts back and removes them once published", async () => {
    stored.drafts = [{ key: "d1", draftId: "d1", brand: "Dior", perfume_name: "Sauvage", type: "intact", bottle_size_ml: 100, partial_left_ml: null, price: 12000, decant_options: [], images: ["https://img.test/p.jpg"] }];
    setup();
    expect(await screen.findByText(para("1 of 1 ready"))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Publish 1 listing" }));
    await waitFor(() => expect(deleteDrafts).toHaveBeenCalledWith(["d1"]));
    const row = within(document.body);
    expect(row.queryByText(para("1 of 1 ready"))).toBeNull();
  });
});
