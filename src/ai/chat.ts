import { aiProvider } from "./review";
import { captureAiGeneration, newAiTraceId } from "./observability";

// A small JSON-in, JSON-out AI call, using the same provider and key as the
// AI review (OpenAI when OPENAI_API_KEY is set, otherwise Anthropic).

const DEFAULT_MODEL = { anthropic: "claude-haiku-5-5", openai: "gpt-5.4-mini" } as const;

export async function aiJson<T>(
  system: string,
  user: string,
  opts: {
    fetch?: typeof fetch;
    maxTokens?: number;
    env?: Record<string, string | undefined>;
    /** Groups calls for PostHog AI Observability: one trace per unit of work, one session per run. */
    trace?: { name: string; traceId?: string; sessionId?: string; distinctId?: string };
  } = {},
): Promise<T | null> {
  const chosen = aiProvider(opts.env);
  if (!chosen) return null;
  const { provider, apiKey } = chosen;
  const model = (opts.env ?? process.env).BREACHFLAG_AI_MODEL ?? DEFAULT_MODEL[provider];
  const f = opts.fetch ?? fetch;
  const max = opts.maxTokens ?? 4000;
  const startedAt = Date.now();
  let recorded = false;
  const t = { distinctId: opts.trace?.distinctId, traceId: opts.trace?.traceId ?? newAiTraceId(), sessionId: opts.trace?.sessionId, spanName: opts.trace?.name ?? "ai_json", provider, model, system, user, maxTokens: max, startedAt };
  try {
    const res =
      provider === "openai"
        ? await f("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({
              model,
              max_completion_tokens: max,
              response_format: { type: "json_object" },
              messages: [
                { role: "system", content: system },
                { role: "user", content: user },
              ],
            }),
            signal: AbortSignal.timeout(120_000),
          })
        : await f("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
            body: JSON.stringify({ model, max_tokens: max, system, messages: [{ role: "user", content: user }] }),
            signal: AbortSignal.timeout(120_000),
          });
    if (!res.ok) {
      captureAiGeneration({ ...t, httpStatus: res.status, error: `HTTP ${res.status}` });
      return null;
    }
    let text = "";
    if (provider === "openai") {
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
      text = data.choices?.[0]?.message?.content ?? "";
      recorded = true;
      captureAiGeneration({ ...t, output: text, httpStatus: res.status, inputTokens: data.usage?.prompt_tokens, outputTokens: data.usage?.completion_tokens });
    } else {
      const data = (await res.json()) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } };
      text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
      recorded = true;
      captureAiGeneration({ ...t, output: text, httpStatus: res.status, inputTokens: data.usage?.input_tokens, outputTokens: data.usage?.output_tokens });
    }
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch (e) {
    if (!recorded) captureAiGeneration({ ...t, error: e instanceof Error ? e.name : "Error" });
    return null;
  }
}
