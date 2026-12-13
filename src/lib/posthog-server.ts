// Server-side PostHog client (posthog-node), used to report errors Next.js catches on the server.
// Left uninitialized when the token is not set, so a missing PostHog config never breaks the app.
import { PostHog } from "posthog-node";

let posthogServer: PostHog | null = null;

export function getPostHogServer(): PostHog | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured");
    }
    return null;
  }
  posthogServer ??= new PostHog(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    // Uncaught exceptions and unhandled rejections; the edge runtime cannot register process listeners.
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
  });
  return posthogServer;
}

/**
 * Sends one product event from server code (server actions, route handlers, webhooks).
 * `distinctId` is the Supabase user id, the same id the browser identifies with.
 * Never throws and never waits long: the client's 2 second request timeout bounds the send.
 */
export async function captureServerEvent(distinctId: string, event: string, properties?: Record<string, unknown>): Promise<void> {
  try {
    const client = getPostHogServer();
    if (!client) return;
    await client.captureImmediate({ distinctId, event, properties });
  } catch {
    // Analytics must never fail the action that triggered it.
  }
}
