import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_BODY, newResultId, parseQuickResult } from "@/lib/quick-results";

// Saves the results of a free `npx breachflag` check run by an AI assistant
// and returns the private link to its results page (see src/lib/quick-results.ts).

const SITE = "https://breachflag.com";

// At most 20 saves a minute from one address. Addresses are hashed with a
// random salt that only lives in this server instance's memory and the
// counts are thrown away after a minute (the same approach as the telemetry route).
const LIMIT = 20;
const WINDOW_MS = 60_000;
const SALT = crypto.randomUUID();
let windowStart = 0;
let seen = new Map<string, number>();

async function overLimit(ip: string, now = Date.now()): Promise<boolean> {
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    seen = new Map();
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SALT + ip));
  const key = Buffer.from(digest).toString("base64").slice(0, 16);
  const n = (seen.get(key) ?? 0) + 1;
  seen.set(key, n);
  return n > LIMIT;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (ip && (await overLimit(ip))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return NextResponse.json({ error: "Too large" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const result = parseQuickResult(body);
  if (!result) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const id = newResultId();
  const { error } = await createAdminClient().from("quick_results").insert({
    id,
    version: result.version,
    repo: result.repo,
    files_scanned: result.filesScanned,
    checks_run: result.checksRun,
    checks_total: result.checksTotal,
    counts: result.counts,
    vendors: result.vendors,
    findings: result.findings,
  });
  if (error) return NextResponse.json({ error: "Couldn't save" }, { status: 503 });
  return NextResponse.json({ id, url: `${SITE}/r/${id}` }, { status: 201 });
}
