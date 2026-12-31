import { describe, expect, it } from "vitest";
import { waUrl } from "@/lib/listingUtils";

describe("waUrl", () => {
  it("adds the Bangladesh country code however the number was typed", () => {
    for (const n of ["01712345678", "01712-345678", "+8801712345678", "8801712345678", "008801712345678", "+88001712345678"]) {
      expect(waUrl(n)).toBe("https://wa.me/8801712345678");
    }
  });
  it("leaves foreign numbers alone", () => {
    expect(waUrl("+65 9123 4567")).toBe("https://wa.me/6591234567");
  });
});
