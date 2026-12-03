import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { canScan } from "@/lib/billing";
import { inCustomerView } from "@/lib/customer-view";
import { listInstallationRepos } from "@/lib/github/app";
import { queueScan } from "@/lib/scans";

/**
 * Starts the full scan on the repository someone arrived to scan, if they've
 * shared it with BreachFlag. Returns where to send them (the running scan, or
 * payment if they need Monitoring), or null if the repository isn't shared yet.
 * With `plan` (they chose Monitoring on the free check's results page) they go
 * straight to Stripe; without it, to the plan page.
 * `installationIds` must already be the user's own active installations.
 */
export async function startWantedScan(
  admin: SupabaseClient,
  user: User,
  repo: string,
  installationIds: number[],
  plan: "monthly" | "yearly" | null = null,
): Promise<string | null> {
  for (const installationId of installationIds) {
    const repos = await listInstallationRepos(installationId).catch(() => []);
    const match = repos.find((r) => r.full_name.toLowerCase() === repo.toLowerCase());
    if (!match) continue;
    if (!(await canScan(admin, user, match.full_name, await inCustomerView(user)))) {
      const repoParam = encodeURIComponent(match.full_name);
      return plan ? `/dashboard/checkout?repo=${repoParam}&plan=${plan}` : `/dashboard/buy?repo=${repoParam}`;
    }
    const scanId = await queueScan(admin, { userId: user.id, installationId, repo: match.full_name });
    return scanId ? `/dashboard/scans/${scanId}` : null;
  }
  return null;
}
