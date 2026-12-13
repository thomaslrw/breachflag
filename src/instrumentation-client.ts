// Sentry error tracking in the browser. Errors only: no session replay and nothing stored on the device, so
// it needs no cookie consent. See src/lib/sentry-options.ts.
import * as Sentry from "@sentry/nextjs";
import { sentryDsn, sentryOptions } from "@/lib/sentry-options";
import posthog from "posthog-js";

Sentry.init(sentryOptions(sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)));

// PostHog product analytics. Events go through the /ingest rewrite in next.config.ts. Left uninitialized
// (never an empty key) when the token is not set.
const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.") ? "https://eu.posthog.com" : "https://us.posthog.com",
    defaults: "2026-08-30",
    capture_exceptions: true,
    debug: process.env.NODE_ENV === "development",
  });
} else if (process.env.NODE_ENV === "development") {
  console.error("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured");
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
