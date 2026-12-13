import { createAdminClient } from "@/lib/supabase/admin";
import { userForKey } from "@/lib/mcp/auth";
import { hasMonitoring } from "@/lib/mcp/access";
import { statusLine } from "@/lib/mcp/tools";

// GET /api/status?repo=<git remote>&format=claude
// One line on where an app stands, for coding agents to show after each task
// (Settings > Your coding agent). It only reads saved results and never starts
// a scan. format=claude answers as a Claude Code hook: one JSON object whose
// systemMessage Claude Code shows to the user. An app that isn't in BreachFlag
// gets an empty answer, so the hook stays quiet in other projects.

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const claude = url.searchParams.get("format") === "claude";
  const reply = (message: string | null, status = 200) =>
    claude
      ? Response.json(message ? { systemMessage: message } : {}, { status: 200, headers: NO_STORE })
      : new Response(message ?? "", { status, headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" } });

  const userId = await userForKey(req);
  if (!userId) return reply("BreachFlag: connection key not recognised. Create one in BreachFlag Settings.", 401);
  const db = createAdminClient();
  if (!(await hasMonitoring(db, userId))) return reply("BreachFlag: add Monitoring to see your results here.", 402);
  const line = await statusLine(db, userId, url.searchParams.get("repo") ?? "").catch(() => null);
  return reply(line, line ? 200 : 404);
}
