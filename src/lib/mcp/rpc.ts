import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasMonitoring, upgradeFirst } from "./access";
import { callTool, GUEST_INSTRUCTIONS, SERVER_INSTRUCTIONS, TOOLS } from "./tools";
import { mcpAnalytics } from "./analytics";

// JSON-RPC handling for the BreachFlag MCP server.

export const PROTOCOL = "2025-06-18";
export type RpcRequest = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };
export const error = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

// userId is null when someone connects without a key: they get the tool list,
// and every call answers with the upgrade message plus the free quick check.
// protocolVersion is the MCP-Protocol-Version header of the HTTP request, when the client sent one.
export async function handle(msg: RpcRequest, userId: string | null, db: () => SupabaseClient = createAdminClient, protocolVersion?: string): Promise<unknown | null> {
  const { id, method, params } = msg;
  if (id === undefined) return null; // notifications get no reply
  switch (method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : PROTOCOL,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "breachflag", title: "BreachFlag", version: "1.0.0" },
          instructions: userId && (await hasMonitoring(db(), userId).catch(() => false)) ? SERVER_INSTRUCTIONS : GUEST_INSTRUCTIONS,
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: mcpAnalytics ? mcpAnalytics.prepareToolList(TOOLS) : TOOLS } };
    case "tools/call": {
      const name = String(params?.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return error(id, -32602, `Unknown tool: ${name}`);
      // Analytics: take out the arguments PostHog adds (intent, model, conversation) before the tool sees them.
      const prepared = mcpAnalytics?.prepareToolCall(name, params?.arguments as Record<string, unknown> | undefined, { originalTool: TOOLS.find((t) => t.name === name) });
      const toolArgs = (prepared?.args ?? params?.arguments ?? {}) as Record<string, unknown>;
      const started = Date.now();
      let result: { content: { type: string; text: string }[]; isError: boolean };
      try {
        const monitored = userId ? await hasMonitoring(db(), userId) : false;
        const text = !userId
          ? upgradeFirst("no-key")
          : !monitored
            ? upgradeFirst("no-plan")
            : await callTool(db(), userId, name, toolArgs);
        result = { content: [{ type: "text", text }], isError: false };
      } catch {
        result = { content: [{ type: "text", text: "BreachFlag couldn't answer that just now. Try again in a minute." }], isError: true };
      }
      if (mcpAnalytics && prepared) {
        const final = mcpAnalytics.prepareToolResult(result, prepared);
        mcpAnalytics.captureToolCall({
          toolName: name,
          intent: prepared.intent,
          intentSource: prepared.intentSource,
          llmModel: prepared.llmModel,
          llmModelSource: prepared.llmModelSource,
          parameters: prepared.args,
          response: final.result,
          durationMs: Date.now() - started,
          isError: result.isError,
          sessionId: final.sessionId,
          conversationId: final.conversationId,
          distinctId: userId ?? undefined, // the Supabase user id behind the connection key; guests stay anonymous
          protocolVersion,
        });
        return { jsonrpc: "2.0", id, result: final.result };
      }
      return { jsonrpc: "2.0", id, result };
    }
    default:
      return error(id, -32601, `Method not found: ${method}`);
  }
}

