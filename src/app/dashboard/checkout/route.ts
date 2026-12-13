import { NextResponse, type NextRequest } from "next/server";
import { canScan, CURRENCY_COOKIE, PLANS, protectionBundle, type PlanId } from "@/lib/billing";
import { monitoringCheckoutUrl } from "@/lib/checkout";
import { inCustomerView } from "@/lib/customer-view";
import { listInstallationRepos } from "@/lib/github/app";
import { appPath } from "@/lib/dashboard-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { captureServerEvent } from "@/lib/posthog-server";

// Straight to payment. People who chose Monitoring on the free check's results
// page come here after GitHub, so there's no extra plan page in between.
// Anything unusual (they already have Monitoring, Stripe is down) falls back
// to the plan page, which handles every case.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const repo = searchParams.get("repo") ?? "";
  const plan = searchParams.get("plan") as PlanId;
  const planPage = (extra = "") => NextResponse.redirect(`${origin}/dashboard/buy?repo=${encodeURIComponent(repo)}${extra}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !(plan in PLANS)) return NextResponse.redirect(`${origin}/dashboard`);

  // Only repositories they've shared with BreachFlag.
  const { data: installations } = await supabase.from("github_installations").select("id").is("suspended_at", null);
  let owned = false;
  for (const i of installations ?? []) {
    const repos = await listInstallationRepos(i.id as number).catch(() => []);
    if (repos.some((r) => r.full_name === repo)) {
      owned = true;
      break;
    }
  }
  if (!owned) return NextResponse.redirect(`${origin}/dashboard`);

  const admin = createAdminClient();
  const test = await inCustomerView(user);
  if (await canScan(admin, user, repo, test)) return NextResponse.redirect(`${origin}${appPath(repo)}`);
  // Already on Monitoring: adding an app goes on the same bill, from the plan page.
  if (await protectionBundle(admin, user.id, test).catch(() => null)) return planPage();

  const url = await monitoringCheckoutUrl(admin, user, {
    repo,
    plan,
    base: origin,
    country: request.headers.get("x-vercel-ip-country"),
    chosenCurrency: request.cookies.get(CURRENCY_COOKIE)?.value,
    test,
  });
  if (url) await captureServerEvent(user.id, "monitoring_checkout_started", { plan, test_mode: test });
  return url ? NextResponse.redirect(url, 303) : planPage("&error=checkout");
}
