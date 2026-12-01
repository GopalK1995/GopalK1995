# Meta webhook setup (one platform endpoint)

Owner note for the Meta developer console. One Meta app, one callback URL, for every client. Nothing in this file needs a code change or a migration.

**How it works.** Meta calls `https://synthanai-crm.vercel.app/api/webhooks/meta` for every connected client Page and Instagram account. The CRM checks the `X-Hub-Signature-256` header with the platform app secret (`META_APP_SECRET`), then finds which client owns the Page or Instagram id in the delivery (table `meta_assets`) and files the event in that client's workspace only. Ids the CRM does not know are dropped (the call still answers 200, so Meta does not switch the subscription off). The tenant is never read from the payload.

## What to fill in (Meta for Developers, your app)

1. App Dashboard, left menu, **Webhooks** (add the product if it is missing).
2. Pick the **Page** object, press **Subscribe to this object** (or Edit subscription).
   - **Callback URL:** `https://synthanai-crm.vercel.app/api/webhooks/meta`
   - **Verify token:** the exact value of `META_WEBHOOK_VERIFY_TOKEN` in Vercel Production (do not paste it anywhere else).
   - Press **Verify and save**. Meta sends a GET with `hub.challenge`; the CRM answers it. If it fails see Troubleshooting.
   - **Subscribe** to the fields: `leadgen` (lead ads) and `messages` (Page inbox) if the app has that permission.
3. Pick the **Instagram** object and repeat with the same Callback URL and Verify token. Subscribe to `messages`.
4. App Dashboard, **Settings, Basic**: copy nothing; the **App Secret** shown there must equal `META_APP_SECRET` in Vercel (Production). If they differ, every delivery is rejected with 401.
5. Development mode (current): only people added as app roles (admins, developers, testers) generate real events. Add each client's Facebook user as a Tester before they connect. Live data from non-role users needs App Review (Advanced Access) later; the endpoint does not change then.
6. Per Page, the CRM subscribes the app to the Page when a client connects (it calls `subscribed_apps` with the client's own Page token). Nothing to do in the console for that.

The existing data-deletion callback is separate: `https://synthanai-crm.vercel.app/api/meta/data-deletion` (Settings, Basic).

WhatsApp (object `whatsapp_business_account`) is NOT routed by this endpoint yet: such deliveries are acknowledged and ignored. UNVERIFIED how WhatsApp numbers will be mapped; needs a follow-up before WhatsApp goes live.

## Vercel values used (names only, already set)

| Name | Used for |
| --- | --- |
| `META_WEBHOOK_VERIFY_TOKEN` | GET handshake, one token for the whole platform |
| `META_APP_SECRET` | POST signature check |
| `META_APP_SECRET_PREVIOUS` | optional, only during a rotation (below) |

## Rotating META_APP_SECRET with no gap

Per-client connections hold no copy of the app secret, so no client has to reconnect or re-select a Page.

1. Meta console, Settings, Basic: **Reset** the App Secret. Copy the new value; the old one stops signing as soon as Meta applies the reset (whether Meta keeps a grace period is TO CONFIRM).
2. Before resetting: in Vercel Production add `META_APP_SECRET_PREVIOUS` = the CURRENT secret, redeploy. The endpoint now accepts either.
3. Reset in Meta, then set `META_APP_SECRET` = the new value, redeploy.
4. Send a test event (Webhooks, Test) and expect 200. Check Vercel logs for no `meta_platform_signature_failed`.
5. After a day with no failures delete `META_APP_SECRET_PREVIOUS` and redeploy.
If you skip step 2 the only effect is a short window of 401s; Meta retries those deliveries for a while.

Rotating `META_WEBHOOK_VERIFY_TOKEN`: change it in Vercel, redeploy, then press Verify and save again in the console with the new value. Live deliveries are unaffected (the token is only used for the handshake).

## Troubleshooting

| Symptom in the console | Cause |
| --- | --- |
| "Callback URL or verify token couldn't be validated" | token differs from `META_WEBHOOK_VERIFY_TOKEN` (403), the env is missing (503), or the latest deploy is not live |
| Events arrive at Meta's side but nothing in the CRM | the Page is not in `meta_assets` (client not connected or disconnected), or the signature fails (App Secret mismatch, 401 in logs) |
| Event for a client appears nowhere | `meta_assets.integration_id` is empty (released by a disconnect); the client reconnects |

Log names to search (no bodies, ids or secrets are logged): `meta_platform_signature_failed`, `meta_platform_challenge_failed`, `meta_platform_entries_unrouted` (count only), `meta_platform_webhook_not_configured`, `meta_platform_enqueue_failed`.

## Reuse for other push endpoints (Gmail / Pub/Sub, others)

Same pattern: one platform URL, verify with platform credentials first, derive the tenant from a table you own (here `meta_assets`; for Gmail the watched mailbox address on the integration), insert into `webhook_inbox` per tenant with a hash-based event id, enqueue `connector_inbound`. The Gmail/Pub/Sub receiver still uses the per-connection URL and the `GMAIL_PUBSUB_SERVICE_ACCOUNT` pin; moving it is not part of this change.
