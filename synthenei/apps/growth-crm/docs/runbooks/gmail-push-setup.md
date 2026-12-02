# Gmail push setup (one platform endpoint)

Owner note for the Google Cloud console. One topic, one push subscription, for every client. No migration.

**How it works.** Pub/Sub calls `https://synthanai-crm.vercel.app/api/webhooks/gmail` with a Google-signed bearer token. The CRM checks the signature, expiry, audience and that the sender is the service account in `GMAIL_PUBSUB_SERVICE_ACCOUNT`. It then looks up the mailbox address from the notification among the Gmail connections (address recorded from Google when the user connected) and queues the normal Gmail sync for that workspace. Unknown addresses are acknowledged (204) and dropped. The stored row holds only the Gmail history id; addresses, tokens and bodies are never logged.

## Push subscription settings (Pub/Sub, project `heroic-purpose-516404-e1`)

| Field | Value |
| --- | --- |
| Topic | `projects/heroic-purpose-516404-e1/topics/gmail-push` |
| Delivery type | Push |
| Endpoint URL | `https://synthanai-crm.vercel.app/api/webhooks/gmail` |
| Enable authentication | ON |
| Service account | the one whose email is `GMAIL_PUBSUB_SERVICE_ACCOUNT` in Vercel Production |
| Audience | `https://synthanai-crm.vercel.app/api/webhooks/gmail` (type it in, do not leave blank) |
| Enable payload unwrapping | OFF (the CRM expects the normal Pub/Sub envelope) |
| Acknowledgement deadline | 10 seconds or more |
| Retry policy | Exponential backoff (recommended) |

Also needed on the Google side:

- On the **topic**, grant `gmail-api-push@system.gserviceaccount.com` the role **Pub/Sub Publisher**, or Gmail cannot publish to it.
- The account that creates the subscription needs permission to act as the push service account; if the console asks to grant the Pub/Sub service agent the **Service Account Token Creator** role, accept it.
- If a pull subscription exists on the topic, it can stay; it does not feed the CRM.

## Vercel values (names only)

| Name | Used for |
| --- | --- |
| `GMAIL_PUBSUB_SERVICE_ACCOUNT` | required: the only sender accepted (the service account email, not its JSON key) |
| `APP_BASE_URL` | the expected audience is `<APP_BASE_URL>/api/webhooks/gmail`; it must be exactly `https://synthanai-crm.vercel.app` |
| `GMAIL_PUBSUB_AUDIENCE` | optional override, only if the subscription uses a different audience |

## Not built yet

**Nothing in the CRM calls Gmail `users.watch`.** Until a watch is registered for a connected mailbox (topic above, renewed at least every 7 days), Gmail publishes nothing and no push arrives; mail still comes in through the 15-minute poll. This endpoint is ready for the day the watch is added.

Gmail connections made before this endpoint was deployed have no recorded address: disconnect and connect again.

## Checking

| Symptom | Cause |
| --- | --- |
| 401 in logs (`gmail_push_token_rejected`) | authentication off, wrong service account, or audience differs from the expected value |
| 503 (`gmail_push_not_configured`) | `GMAIL_PUBSUB_SERVICE_ACCOUNT` or `APP_BASE_URL` missing |
| 204 and `gmail_push_unrouted` | the mailbox is not recorded on any live Gmail connection |
| 204 and `gmail_push_malformed` | not a Gmail notification (for example a console test message without `emailAddress` and `historyId`) |
| 503 (`gmail_push_lookup_failed`, `gmail_push_enqueue_failed`) | database or queue problem; Pub/Sub redelivers |
