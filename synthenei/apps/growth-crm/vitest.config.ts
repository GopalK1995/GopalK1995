import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    // AUD-075 (QA-042): forks, not threads: jsdom + the Next/Radix import graph is heavy and thread workers timed out under load.
    // A cold file imports a lot (dynamic import() inside a test counts against testTimeout), so 5 s default was flaky on a busy machine;
    // 30 s only widens the wait, assertions are unchanged. maxWorkers caps parallel jsdom spawns (each spends seconds on start-up);
    // override with VITEST_MAX_WORKERS on a bigger box.
    pool: "forks",
    maxWorkers: Number(process.env.VITEST_MAX_WORKERS) || 4,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/__tests__/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "cypress/**", ".next*/**"],
    coverage: { provider: "v8", include: ["src/lib/**"], reporter: ["text-summary", "lcov"] },
  },
});
