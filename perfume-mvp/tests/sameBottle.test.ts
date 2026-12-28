import { describe, expect, it, vi } from "vitest";

// The shelf module imports the Supabase browser client, which needs env vars; only the pure matcher is under test.
vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("@/lib/queries/auth", () => ({ getSessionUserId: async () => "u" }));

import { sameBottle } from "@/lib/queries/userPerfumes";

describe("sameBottle", () => {
  it("matches a hand-typed shelf entry to the catalogue perfume, ignoring case and extra spaces", () => {
    expect(sameBottle("rayhaan", "ELIXIR", "Rayhaan", "Elixir")).toBe(true);
    expect(sameBottle("  French  avenue ", "Atlantis", "French Avenue", "Atlantis")).toBe(true);
  });

  it("does not match a different perfume from the same brand", () => {
    expect(sameBottle("Rayhaan", "Elixir", "Rayhaan", "Imperia")).toBe(false);
  });

  it("does not match the same name from another brand", () => {
    expect(sameBottle("Lattafa", "Asad", "Lattafa", "Asad Elixir")).toBe(false);
    expect(sameBottle("Armaf", "Elixir", "Rayhaan", "Elixir")).toBe(false);
  });
});
