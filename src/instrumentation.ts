// Runs once when the website's server starts. Sets up Sentry error tracking
// (BreachFlag's Sentry project). See src/lib/sentry-options.ts.
import * as Sentry from "@sentry/nextjs";
import { sentryDsn, sentryOptions } from "@/lib/sentry-options";

export function register() {
  Sentry.init(sentryOptions(sentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)));
}

// Errors from server components, server actions, route handlers and the proxy.
// Reported to Sentry and PostHog. PostHog capture is Node.js only and never blocks or fails the request.
export const onRequestError: typeof Sentry.captureRequestError = async (error, request, context) => {
  Sentry.captureRequestError(error, request, context);
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { getPostHogServer } = await import("@/lib/posthog-server");
    const posthog = getPostHogServer();
    if (!posthog) return;
    await posthog.captureExceptionImmediate(error, {
      properties: {
        route_path: context.routePath,
        route_type: context.routeType,
        router_kind: context.routerKind,
        request_method: request.method,
      },
    });
  } catch {
    // Error reporting must never fail the request.
  }
};
