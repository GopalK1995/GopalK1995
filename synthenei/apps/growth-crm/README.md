# Growth CRM (white-label, multi-workspace)

Sales + marketing CRM built for LAWSOME (legal practice software for Indian law firms) and designed to be white-labelled
per tenant. Campaigns (LinkedIn, Meta, Google Ads, WhatsApp, email), web analytics, leads, law firms, pipeline and revenue
in one place. Spec: `../../03-projects/growth-crm/03-product-spec.md`. Database: `supabase/` (BACKEND).

```
nvm use                             # Node 22 (.nvmrc); engines.node is >=22
npm ci
npm run dev                         # http://localhost:3100
npm run build && npm start          # production build on :3201 (use this for demos)
npm run typecheck
npm run lint
npm run test:unit                   # Vitest, see Testing below
NEXT_DIST_DIR=.next-<name> npx next dev -p <port>   # parallel dev servers
```

## Modes
- **Demo** (no Supabase env, or `DEMO_MODE=1`): `/login` shows personas (Owner, Sales Manager, Sales Rep, Marketing,
  Kaveri owner, Super admin). Demo sessions only ever read the seeded mock data and never call Supabase.
- **Real**: email + password via `@supabase/ssr`; memberships from `rpc('my_workspaces')`; RLS is the authority.
  `SESSION_SECRET` is required. **Turn `DEMO_MODE` off for client production.**

## Model
Tenant (brand: name, monogram, hue) → workspaces (isolated data) → memberships (role per workspace). Platform admins
(Synthan) use `/admin` and can enter a workspace only through a reasoned, time-boxed, logged support session
(amber banner; exports, erasure, integrations, branding, invites and AI toggles stay disabled).

## Code map
- `src/styles/tokens.css` design tokens (60/30/10, hue rationale, validated chart palette) → Tailwind v4 theme in `app/globals.css`.
- `src/lib/data/` types, metrics (metric IDs from the spec), workspace-scoped `DataSource` (mock + Supabase), seeded
  generator (`mock/`), backup adapter. `src/lib/auth/` session, roles + `can()`, middleware context, server actions.
- `src/components/ui|charts|shell` shared primitives; pages in `src/app/(app)` and `src/app/admin`.

All people, firms and numbers are fictional (`.example` domains, masked phones).

## Testing
All commands run from this folder (`apps/growth-crm`) on **Node 22** (`nvm use`; Node 20 gives confusing runner failures). Install with `npm ci`.
Demo mode needs no Supabase variables and no secrets.

| What | Command | Notes |
| --- | --- | --- |
| Types, lint | `npm run typecheck`, `npm run lint` | lint errors fail; warnings are legacy debt |
| Unit + component | `npm run test:unit` (CI: `npm run test:unit:ci`) | Vitest, default `jsdom` (do not force `--environment node`: component tests need it; node-only files opt in with `// @vitest-environment node`). One file: `npx vitest run src/lib/import` |
| Config checks | `npm run test:config` | needs a POSIX shell (Git Bash on Windows) |
| E2E smoke (Cypress) | `npm run build` then `npm run ci:smoke` | starts `next start -p 3202` in demo mode and runs `cypress/e2e/smoke` (personas + one visit per static route) |
| One Cypress spec | `npm run build && npx start-server-and-test "next start -p 3202" http://localhost:3202/login "cypress run --e2e --spec cypress/e2e/leads/**/*.cy.ts"` | or `npm run cy:open` against a running server on 3202 (`CYPRESS_BASE_URL` overrides) |
| Accessibility sweep | `npm run ci:a11y` | axe-core WCAG 2.2 AA over the shell routes; `A11Y_HUE=200` re-tints the brand |
| Database (pgTAP) | `SUPABASE_DB_URL=<BRANCH url> npm run test:pgtap -- supabase/tests/0037_invite_apikey_support_rules.test.sql` | needs `psql` on PATH; runs in a rolled-back transaction; refuses the production ref when `SUPABASE_PROD_REF` is set. Use a Supabase branch database that has the migration under test applied, never production |

**Vitest under load.** The config uses the `forks` pool, at most 4 workers (`VITEST_MAX_WORKERS=8 npm run test:unit` on a bigger machine) and 30 s test/hook timeouts. A cold jsdom worker spends seconds starting and a test that does a dynamic `import()` counts that time, so the default 5 s limit timed out when many files started at once. Assertions are unchanged. If a file still times out, run it alone first; a real hang fails alone too.

**Cypress browser.** Cypress 16.2 cannot drive current system Chrome (CDP "is not a valid URL" error, QA-040), so use the bundled Electron (the default; it prints a deprecation notice) or a Chrome for Testing build installed for that purpose. Do not point `--browser chrome` at your everyday Chrome. In CI install Chrome for Testing at a fixed version and pass `--browser <path>`; the version has not been chosen or verified yet (UNVERIFIED), so CI stays on Electron until it is.

**Real-mode specs** (`cy.loginReal`) read `NEXT_PUBLIC_SUPABASE_URL` from your shell (export it before running Cypress) and sign in with the email and password the spec supplies, against a staging project only. `loginReal` refuses the production project unless `CYPRESS_ALLOW_PROD` is set for an approved production smoke; never set it for routine runs.

The retired `npm run e2e` (Playwright matrix, hard-coded `/opt` path) is gone; its persona and 403 checks live in `cypress/e2e/smoke` and `cypress/e2e/authz-matrix`.
