// Browser start-up hook. Without it NEXT_PUBLIC_SENTRY_DSN did nothing: no browser error ever reached Sentry.
import { browserSentry } from "./lib/obs/sentry-browser";

void browserSentry();
