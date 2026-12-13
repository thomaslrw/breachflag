import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/mcp/tokens";

/** The user a BreachFlag connection key (Authorization: Bearer bf_...) belongs to, or null. */
export async function userForKey(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.match(/^Bearer\s+(bf_[A-Za-z0-9_-]{20,})$/)?.[1];
  if (!token) return null;
  const db = createAdminClient();
  const { data } = await db.from("api_tokens").select("id, user_id").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data) return null;
  await db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data.user_id as string;
}
