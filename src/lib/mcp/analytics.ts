import { PostHogMCP } from "@posthog/mcp";

// PostHog MCP analytics for the BreachFlag MCP server. One client for the
// process; every tools/call the dispatcher in rpc.ts answers is captured as
// $mcp_tool_call. A missing token never stops the server: analytics are off.

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;

function create(): PostHogMCP | null {
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
      );
    }
    return null;
  }
  return new PostHogMCP(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    enableExceptionAutocapture: true,
  });
}

export const mcpAnalytics = create();

/** Send queued events. Never throws and never waits long: this runs after the reply. */
export async function flushMcpAnalytics(): Promise<void> {
  try {
    await mcpAnalytics?.flush();
  } catch {
    // Analytics must never break the server.
  }
}
