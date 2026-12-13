import { randomUUID } from "node:crypto";
import { getPostHogServer } from "@/lib/posthog-server";

// PostHog AI Observability for the app's model calls. The calls go straight to
// the OpenAI and Anthropic REST APIs with fetch, so there is no SDK wrapper to
// swap in. Each call is recorded as an `$ai_generation` event instead.
//
// Privacy mode is ON: prompts and replies hold users' code, so they never leave for PostHog.
// Only model, tokens, cost, latency and errors are sent (no `$ai_input` or `$ai_output_choices`).
// See https://posthog.com/docs/ai-observability/privacy-mode
const PRIVACY_MODE = true;

const BASE_URL = { openai: "https://api.openai.com/v1", anthropic: "https://api.anthropic.com/v1" } as const;
const REQUEST_URL = { openai: `${BASE_URL.openai}/chat/completions`, anthropic: `${BASE_URL.anthropic}/messages` } as const;

export type AiProviderName = keyof typeof BASE_URL;

/** One trace id per unit of work (one AI review, one rule-change pipeline). Every call in it shares the id. */
export const newAiTraceId = (): string => randomUUID();

export type AiGeneration = {
  /** The Supabase user id when the work is for one user. Left out for background jobs, so the events stay anonymous. */
  distinctId?: string;
  traceId: string;
  /** The scan id for scan work, or the run id for a background run. */
  sessionId?: string;
  spanName: string;
  provider: AiProviderName;
  model: string;
  system: string;
  user: string;
  output?: string;
  inputTokens?: number;
  outputTokens?: number;
  maxTokens?: number;
  startedAt: number;
  httpStatus?: number;
  error?: string;
};

/** Records one model call. Queues in the background, never throws and never waits on PostHog. */
export function captureAiGeneration(g: AiGeneration): void {
  try {
    const client = getPostHogServer();
    if (!client) return;
    const isError = g.error !== undefined;
    client.captureAi({
      distinctId: g.distinctId,
      event: "$ai_generation",
      properties: {
        $ai_trace_id: g.traceId,
        $ai_session_id: g.sessionId ?? null,
        $ai_span_name: g.spanName,
        $ai_model: g.model,
        $ai_provider: g.provider,
        ...(PRIVACY_MODE
          ? {}
          : {
              $ai_input: [
                { role: "system", content: g.system },
                { role: "user", content: g.user },
              ],
              $ai_output_choices: g.output === undefined ? [] : [{ role: "assistant", content: g.output }],
            }),
        $ai_input_tokens: g.inputTokens,
        $ai_output_tokens: g.outputTokens,
        $ai_max_tokens: g.maxTokens,
        $ai_latency: (Date.now() - g.startedAt) / 1000,
        $ai_stream: false,
        $ai_http_status: g.httpStatus,
        $ai_base_url: BASE_URL[g.provider],
        $ai_request_url: REQUEST_URL[g.provider],
        $ai_is_error: isError,
        ...(isError ? { $ai_error: g.error } : {}),
      },
    });
  } catch {
    // Analytics must never fail the model call that triggered it.
  }
}
