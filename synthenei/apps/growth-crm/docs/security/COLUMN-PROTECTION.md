# Column protection for phone and email (AUD-085 / PRIV-046) - decision record

Date: 1 Dec 2026. Status: attestation plus app-side controls. No column-level encryption is installed.

## What was checked (read-only, live project evybdanqxgkjoybrvzru)
`pg_available_extensions`: pgsodium 3.1.8 is AVAILABLE but NOT installed; supabase_vault 0.3.1 and pgcrypto 1.3 are installed.
So transparent column encryption (pgsodium TCE) could be enabled technically. It was not, for these reasons:
1. Supabase has deprecated pgsodium's transparent column encryption and advises against starting new uses; Vault (already used for connector tokens and consent peppers) is the supported path for secrets.
2. Encrypting `leads.phone`, `leads.email`, `contacts.phone`, `contacts.email` would break what the product does with them: duplicate detection (match keys), `ILIKE` search, unique indexes, CSV import dedupe and the masked views (`right(phone, 4)`). A blind-index (HMAC) column per field would be needed first, and that is a data-model change across leads, contacts, import, search and erasure.
3. Installing an extension and re-keying live columns is a schema change that needs a branch rehearsal and a key-custody decision (who holds the root key, how it is backed up). The current plan is the Supabase Free tier, which has no point-in-time recovery to fall back on.

## Attestation (what is true today)
- Data is encrypted at rest by the platform: Supabase/AWS disk encryption (AES-256) and TLS in transit. UNVERIFIED by us: this is the provider's published position, not something we measured.
- Access to the columns is restricted by RLS on every public table, by role (pii.read gates the base tables, masked views serve everyone else), and every export is audited.
- Secrets are kept in Vault, never in plain columns: connector tokens, webhook signing secrets, AI keys, consent subject peppers.
- Logs and error reports carry no phone, email or query secrets (central console scrubber, Sentry beforeSend, date ranges preserved): `src/lib/obs/scrub.ts`, `console-scrub.ts`.
- Masked views (migration file 0045, not yet applied) now hide firm and role as well as raw email and phone.

## If column encryption is required later (trigger: a customer contract, DPA or audit asks for it)
1. Add `phone_hash` / `email_hash` blind-index columns (HMAC-SHA256 with a Vault key) and move match keys and unique indexes to them.
2. Move display and search to the hashes plus the masked views, or encrypt in the application with envelope keys (per-tenant data key wrapped by a Vault root key), not pgsodium TCE.
3. Rehearse on a Supabase branch, add a rollback and a re-key runbook, then apply.
