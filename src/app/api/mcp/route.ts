import { after } from "next/server";
import { error, handle, type RpcRequest } from "@/lib/mcp/rpc";
import { userForKey as userFor } from "@/lib/mcp/auth";
import { flushMcpAnalytics } from "@/lib/mcp/analytics";

// BreachFlag MCP server (Streamable HTTP, stateless, JSON responses).
// Connect with a key from Settings: Authorization: Bearer bf_...
// Without a key it still connects: every tool answers that Monitoring is
// needed, then hands the agent the free quick check (npx breachflag).

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  after(flushMcpAnalytics); // serverless: send queued analytics events once the reply is out
  const protocolVersion = req.headers.get("mcp-protocol-version") ?? undefined;
  const hasKey = Boolean(req.headers.get("authorization"));
  const userId = hasKey ? await userFor(req) : null;
  // A key that's there but wrong is an error, so people notice; no key at all is a guest.
  if (hasKey && !userId) {
    return new Response(JSON.stringify(error(null, -32001, "Missing or invalid BreachFlag connection key. Create one in BreachFlag Settings.")), {
      status: 401,
      headers: { "Content-Type": "application/json", "WWW-Authenticate": 'Bearer realm="breachflag"' },
    });
  }
  const body = (await req.json().catch(() => null)) as RpcRequest | RpcRequest[] | null;
  if (!body) return json(error(null, -32700, "Parse error"), 400);
  if (Array.isArray(body)) {
    const replies = (await Promise.all(body.map((m) => handle(m, userId, undefined, protocolVersion)))).filter(Boolean);
    return replies.length ? json(replies) : new Response(null, { status: 202 });
  }
  const reply = await handle(body, userId, undefined, protocolVersion);
  return reply ? json(reply) : new Response(null, { status: 202 });
}

export async function GET() {
  // No server-initiated stream: this server only answers requests.
  return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
