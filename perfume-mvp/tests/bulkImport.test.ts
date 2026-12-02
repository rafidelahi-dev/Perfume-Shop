import { describe, expect, it } from "vitest";
import { draftFromLine, draftProblems, draftToPayload, draftsFromTable, draftsFromText, parseDecants, parseDelimited, TEMPLATE_CSV } from "@/lib/bulkImport";

describe("bulkImport", () => {
  it("parses CSV with quotes and the template round-trips", () => {
    const rows = parseDelimited(TEMPLATE_CSV);
    expect(rows).toHaveLength(4);
    const d = draftsFromTable(rows);
    expect(d[0]).toMatchObject({ brand: "Dior", perfume_name: "Sauvage EDP", type: "intact", bottle_size_ml: 100, price: 12500 });
    expect(d[1]).toMatchObject({ type: "partial", partial_left_ml: 70, price: 6500 });
    expect(d[2]).toMatchObject({ type: "decant", decant_options: [{ ml: 5, price: 900 }, { ml: 10, price: 1700 }] });
  });
  it("parses TSV pasted from Excel and tolerates headerless data", () => {
    const d = draftsFromTable(parseDelimited("Dior\tSauvage\tintact\t100\t12,500"));
    expect(d[0]).toMatchObject({ brand: "Dior", perfume_name: "Sauvage", bottle_size_ml: 100, price: 12500 });
  });
  it("parses decant strings", () => {
    expect(parseDecants("5ml:500; 10ml=900, 30 ml - 2,500")).toEqual([
      { ml: 5, price: 500 }, { ml: 10, price: 900 }, { ml: 30, price: 2500 },
    ]);
  });
  it("parses free-text intact lines", () => {
    const d = draftFromLine("1) Dior Sauvage EDP 100ml sealed 12500tk")!;
    expect(d).toMatchObject({ type: "intact", bottle_size_ml: 100, price: 12500, perfume_name: "Dior Sauvage EDP" });
  });
  it("parses free-text decant lines", () => {
    const d = draftFromLine("Creed Aventus decant 5ml 900 10ml 1700")!;
    expect(d.type).toBe("decant");
    expect(d.decant_options).toEqual([{ ml: 5, price: 900 }, { ml: 10, price: 1700 }]);
    expect(d.perfume_name).toBe("Creed Aventus");
  });
  it("skips junk lines and flags what is missing", () => {
    expect(draftsFromText("\n\n- \nHi\n")).toHaveLength(0);
    const d = draftFromLine("Armaf Club de Nuit partial 70ml 6500")!;
    expect(d.type).toBe("partial");
    expect(draftProblems(d)).toEqual(["brand", "photo"]);
  });
  it("payload matches the listings table contract", () => {
    const d = draftsFromTable(parseDelimited(TEMPLATE_CSV))[2];
    d.images = ["x"];
    expect(draftToPayload(d)).toMatchObject({ type: "decant", price: null, bottle_size_ml: null, partial_left_ml: null });
  });
});

import { autofillBrand } from "@/lib/bulkImport";
describe("autofillBrand", () => {
  it("splits a known brand off the name and fixes casing", () => {
    const d = draftFromLine("Dior Sauvage EDP 100ml sealed 12500tk")!;
    expect(autofillBrand(d, ["Maison Alhambra", "Dior"])).toMatchObject({ brand: "Dior", perfume_name: "Sauvage EDP" });
    expect(autofillBrand({ ...d, brand: "dior" }, ["Dior"]).brand).toBe("Dior");
  });
});
