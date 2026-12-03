import { connection } from "next/server";
import { BUSINESS } from "@/lib/business";

// Served at /.well-known/security.txt (see next.config.ts) so people who find
// a security problem know how to report it privately.
// Worked out on each request, never at build time, so it can't go stale
// between deploys: always about six months ahead (the standard asks for
// less than a year).
export async function GET() {
  await connection();
  if (!BUSINESS.email) return new Response("Not found", { status: 404 });
  const day = new Date(Date.now() + 182 * 86_400_000).toISOString().slice(0, 10);
  const expires = `${day}T00:00:00.000Z`;
  return new Response(
    `Contact: mailto:${BUSINESS.email}\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: https://breachflag.com/.well-known/security.txt\n`,
    { headers: { "content-type": "text/plain; charset=utf-8" } },
  );
}
