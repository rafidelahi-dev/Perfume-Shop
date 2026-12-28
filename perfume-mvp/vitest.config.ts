import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      // server-only throws outside a Next server build
      "server-only": path.resolve(__dirname, "tests/server-only-stub.ts"),
    },
  },
  esbuild: { jsx: "automatic" },
  test: { include: ["tests/**/*.test.{ts,tsx,mjs}"], testTimeout: 20000 },
});
