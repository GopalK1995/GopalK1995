import { defineConfig } from "cypress";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";

/** Every static page route (no dynamic segment) found under src/app (page.tsx files); route groups (x) are not part of the URL. */
function appRoutes(): string[] {
  const root = path.resolve(__dirname, "src/app");
  const out: string[] = [];
  const walk = (dir: string, url: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (e.name.startsWith("[") || e.name === "api") continue;
        walk(path.join(dir, e.name), e.name.startsWith("(") ? url : `${url}/${e.name}`);
      } else if (e.name === "page.tsx") out.push(url || "/");
    }
  };
  walk(root, "");
  return [...new Set(out)].sort();
}

const baseUrl = process.env.CYPRESS_BASE_URL ?? "http://localhost:3202";

export default defineConfig({
  // Read by cy.loginReal via Cypress.expose(); values come from the shell, never from files.
  expose: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    PROD_SUPABASE_REF: process.env.PROD_SUPABASE_REF ?? "evybdanqxgkjoybrvzru",
    ALLOW_PROD: process.env.CYPRESS_ALLOW_PROD ?? "",
    A11Y_HUE: process.env.A11Y_HUE ?? "",
  },
  e2e: {
    baseUrl,
    specPattern: "cypress/e2e/**/*.cy.ts",
    supportFile: "cypress/support/e2e.ts",
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
    pageLoadTimeout: 90000,
  },
  component: {
    specPattern: ["cypress/component/**/*.cy.{ts,tsx}", "cypress/support/ct/**/*.cy.{ts,tsx}"],
    supportFile: "cypress/support/component.ts",
    indexHtmlFile: "cypress/support/component-index.html",
    video: false,
    devServer: { framework: "react", bundler: "vite", viteConfig: { plugins: [react()], resolve: { alias: { "@": path.resolve(__dirname, "src") } } } },
  },
});
