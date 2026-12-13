"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { listInstallationRepos, uninstall } from "@/lib/github/app";
import { createAdminClient } from "@/lib/supabase/admin";
import { queueScan } from "@/lib/scans";
import { sendEmail } from "@/lib/email";
import {
  addAppToBundle,
  addedAppEmail,
  canScan,
  CURRENCY_COOKIE,
  customerFor,
  grantFromSession,
  isFreeAccount,
  PLANS,
  protectionBundle,
  removeApp,
  stripe,
  type PlanId,
} from "@/lib/billing";
import { cookies, headers } from "next/headers";
import { verifySite } from "@/lib/site-verify";
import { hostIsPublic, normaliseSiteUrl } from "@/lib/url-safety";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { captureServerEvent } from "@/lib/posthog-server";
import { monitoringCheckoutUrl } from "@/lib/checkout";
import { DISMISS_REASONS } from "@/lib/dismiss-reasons";
import { CUSTOMER_VIEW_COOKIE, customerViewReady, inCustomerView } from "@/lib/customer-view";

// Queues a scan of one repository. The scan server on Railway picks it up.
// Free scans a person can start in 24 hours, across all their apps.
const FREE_SCANS_PER_DAY = 3;

/**
 * The free scan for people who can't run `npx breachflag` themselves (Lovable
 * and Base44 builders, mostly): the same code-only check, run on our servers
 * on a repository they shared with BreachFlag. No Monitoring needed. A recent
 * free result for the same app is reused rather than run again.
 */
export async function startFreeScan(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const installationId = Number(formData.get("installation_id"));
  const repo = String(formData.get("repo") ?? "");
  const { data: installation } = await supabase.from("github_installations").select("id").eq("id", installationId).maybeSingle();
  if (!installation) redirect("/dashboard?scan=error");
  const repos = await listInstallationRepos(installationId).catch(() => []);
  if (!repos.some((r) => r.full_name === repo)) redirect("/dashboard?scan=error");

  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data: recent } = await admin
    .from("scans")
    .select("id, target, status, summary")
    .eq("user_id", user.id)
    .eq("summary->>trigger", "free")
    .gte("created_at", since)
    .order("created_at", { ascending: false });
  const sameApp = (recent ?? []).find((s) => s.target === repo && s.status !== "failed");
  if (sameApp) {
    const resultId = (sameApp.summary as { quickResult?: string } | null)?.quickResult;
    redirect(resultId ? `/r/${resultId}` : `/dashboard/scans/${sameApp.id}`);
  }
  if ((recent ?? []).length >= FREE_SCANS_PER_DAY) redirect("/dashboard?scan=free-limit");

  const scanId = await queueScan(admin, { userId: user.id, installationId, repo, trigger: "free" });
  if (!scanId) redirect("/dashboard?scan=error");
  await captureServerEvent(user.id, "scan_started", { trigger: "free" });
  redirect(`/dashboard/scans/${scanId}`);
}

export async function startScan(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const installationId = Number(formData.get("installation_id"));
  const repo = String(formData.get("repo") ?? "");

  // The installation must be this user's (row level security only returns their own).
  const { data: installation } = await supabase
    .from("github_installations")
    .select("id")
    .eq("id", installationId)
    .maybeSingle();
  if (!installation) redirect("/dashboard?scan=error");

  // And the repository must be one they shared with BreachFlag on GitHub.
  const repos = await listInstallationRepos(installationId).catch(() => []);
  if (!repos.some((r) => r.full_name === repo)) redirect("/dashboard?scan=error");

  const admin = createAdminClient();
  if (!(await canScan(admin, user, repo, await inCustomerView(user)))) redirect(`/dashboard/buy?repo=${encodeURIComponent(repo)}`);
  const scanId = await queueScan(admin, {
    userId: user.id,
    installationId,
    repo,
  });
  if (!scanId) redirect("/dashboard?scan=error");
  await captureServerEvent(user.id, "scan_started", { trigger: "monitoring" });
  redirect(`/dashboard/scans/${scanId}`);
}

// Ticks an issue off (or back on) the to-do list.
export async function toggleResolved(formData: FormData) {
  const supabase = await createClient();
  const findingId = String(formData.get("finding_id") ?? "");
  const scanId = String(formData.get("scan_id") ?? "");
  const resolved = formData.get("resolved") === "1";

  // Row level security only returns findings from the user's own scans.
  const { data: finding } = await supabase
    .from("findings")
    .select("id, scan_id")
    .eq("id", findingId)
    .maybeSingle();
  if (!finding || finding.scan_id !== scanId) redirect("/dashboard");

  await createAdminClient()
    .from("findings")
    .update({ resolved_at: resolved ? new Date().toISOString() : null })
    .eq("id", findingId);
  revalidatePath(`/dashboard/scans/${scanId}`);
  revalidatePath("/dashboard/app", "layout");
}

// Marks an issue "Not relevant" for an app, so it stays out of the to-do list,
// the counts and the fix prompt on this and later scans. Undone with restoreIssue.
export async function dismissIssue(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  const checkId = String(formData.get("check_id") ?? "").slice(0, 40);
  const file = String(formData.get("file") ?? "").slice(0, 500);
  const reason = String(formData.get("reason") ?? "");
  if (!checkId || !(await ownsRepo(repo))) redirect("/dashboard");
  await createAdminClient()
    .from("dismissed_issues")
    .upsert(
      { user_id: user.id, repo, check_id: checkId, file, reason: DISMISS_REASONS.includes(reason) ? reason : null },
      { onConflict: "user_id,repo,check_id,file" },
    );
  await captureServerEvent(user.id, "issue_dismissed", {
    check_id: checkId,
    reason: DISMISS_REASONS.includes(reason) ? reason : null,
  });
  revalidatePath("/dashboard/app", "layout");
}

export async function restoreIssue(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  const checkId = String(formData.get("check_id") ?? "");
  const file = String(formData.get("file") ?? "");
  if (!(await ownsRepo(repo))) redirect("/dashboard");
  await createAdminClient()
    .from("dismissed_issues")
    .delete()
    .eq("user_id", user.id)
    .eq("repo", repo)
    .eq("check_id", checkId)
    .eq("file", file);
  revalidatePath("/dashboard/app", "layout");
}

// Deletes the account: removes BreachFlag from their GitHub account, then
// deletes the user, which also deletes their connections, scans and findings.
export async function deleteAccount(formData: FormData) {
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== "delete") {
    redirect("/dashboard/settings?error=confirm");
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: installations } = await admin
    .from("github_installations")
    .select("id")
    .eq("user_id", user.id);
  for (const i of installations ?? []) {
    await uninstall(i.id as number).catch(() => undefined);
  }

  const { data: subs } = await admin
    .from("entitlements")
    .select("stripe_subscription_id, livemode")
    .eq("user_id", user.id)
    .not("stripe_subscription_id", "is", null);
  for (const s of subs ?? []) {
    await stripe(s.livemode === false)
      .subscriptions.cancel(s.stripe_subscription_id as string)
      .catch(() => undefined);
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) redirect("/dashboard/settings?error=delete");
  await captureServerEvent(user.id, "account_deleted");
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}

/** True if the repository is shared with BreachFlag on one of the user's GitHub connections. */
async function ownsRepo(repo: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: installations } = await supabase.from("github_installations").select("id").is("suspended_at", null);
  for (const i of installations ?? []) {
    const repos = await listInstallationRepos(i.id as number).catch(() => []);
    if (repos.some((r) => r.full_name === repo)) return true;
  }
  return false;
}

function sitePage(repo: string, status?: string) {
  return `/dashboard/site?repo=${encodeURIComponent(repo)}${status ? `&status=${status}` : ""}`;
}

// Saves the live site address for an app and issues a fresh verification code.
export async function saveSite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  if (!(await ownsRepo(repo))) redirect("/dashboard");

  const url = normaliseSiteUrl(String(formData.get("url") ?? ""));
  if (!url) redirect(sitePage(repo, "badurl"));
  if (!(await hostIsPublic(url.hostname))) redirect(sitePage(repo, "unreachable"));

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("sites")
    .select("url, token")
    .eq("user_id", user.id)
    .eq("repo", repo)
    .maybeSingle();
  const same = existing?.url === url.href;
  const { error } = await admin.from("sites").upsert(
    {
      user_id: user.id,
      repo,
      url: url.href,
      token: same ? existing.token : `bf-${randomBytes(18).toString("base64url")}`,
      verified_at: same ? undefined : null,
    },
    { onConflict: "user_id,repo" },
  );
  if (error) redirect(sitePage(repo, "error"));
  redirect(sitePage(repo, same ? "saved" : "added"));
}

// Checks the verification file or tag is live on the site.
export async function checkSite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  // The owner's authorisation to test the site; verified_at records when they gave it.
  if (formData.get("authorise") !== "yes") redirect(sitePage(repo, "authorise"));
  const { data: site } = await supabase
    .from("sites")
    .select("id, url, token")
    .eq("repo", repo)
    .maybeSingle();
  if (!site) redirect(sitePage(repo));
  const ok = await verifySite(site.url as string, site.token as string);
  if (!ok) redirect(sitePage(repo, "notfound"));
  await createAdminClient().from("sites").update({ verified_at: new Date().toISOString() }).eq("id", site.id);
  await captureServerEvent(user.id, "site_verified");
  redirect(sitePage(repo, "verified"));
}

// Removes the live site from an app.
export async function removeSite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  await createAdminClient().from("sites").delete().eq("user_id", user.id).eq("repo", repo);
  redirect(sitePage(repo, "removed"));
}

async function origin(): Promise<string> {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

// Starts Monitoring: Stripe Checkout for the first app. Users who already
// have Monitoring add apps with addToProtection instead, on the same bill.
export async function startCheckout(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  const plan = String(formData.get("plan") ?? "") as PlanId;
  if (!(plan in PLANS) || !(await ownsRepo(repo))) redirect("/dashboard");

  const admin = createAdminClient();
  const test = await inCustomerView(user);
  if (await protectionBundle(admin, user.id, test)) redirect(`/dashboard/buy?repo=${encodeURIComponent(repo)}`);
  const base = await origin();
  const chosen = String(formData.get("currency") ?? "") || (await cookies()).get(CURRENCY_COOKIE)?.value;
  const url = await monitoringCheckoutUrl(admin, user, {
    repo,
    plan,
    base,
    country: (await headers()).get("x-vercel-ip-country"),
    chosenCurrency: chosen,
    test,
  });
  if (url) await captureServerEvent(user.id, "monitoring_checkout_started", { plan, test_mode: test });
  redirect(url ?? `/dashboard/buy?repo=${encodeURIComponent(repo)}&error=checkout`);
}

// Adds an app to the user's existing Monitoring. The lower extra-app price is
// prorated onto their next bill, so there's no second checkout.
export async function addToProtection(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  if (!(await ownsRepo(repo))) redirect("/dashboard");
  // The customer must ask for it to start straight away (the box isn't ticked for them).
  if (formData.get("consent") !== "yes") redirect(`/dashboard/buy?repo=${encodeURIComponent(repo)}&error=consent`);
  const admin = createAdminClient();
  const bundle = await protectionBundle(admin, user.id, await inCustomerView(user)).catch(() => null);
  if (!bundle) redirect(`/dashboard/buy?repo=${encodeURIComponent(repo)}`);
  let ok = true;
  try {
    await addAppToBundle(admin, user.id, bundle, repo, new Date());
  } catch {
    ok = false;
  }
  if (!ok) redirect(`/dashboard/buy?repo=${encodeURIComponent(repo)}&error=add`);
  await captureServerEvent(user.id, "app_added_to_monitoring", { plan: bundle.plan, apps_after: bundle.repos.length + 1 });
  if (user.email) {
    const mail = addedAppEmail({ repo, bundle, appsAfter: bundle.repos.length + 1, site: await origin() });
    await sendEmail(user.email, mail.subject, mail.text);
  }
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/app/${repo}?billing=added`);
}

// Stops monitoring one app.
export async function stopProtecting(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const repo = String(formData.get("repo") ?? "");
  let result: Awaited<ReturnType<typeof removeApp>> | "error" = "error";
  try {
    result = await removeApp(createAdminClient(), user.id, repo, await inCustomerView(user));
  } catch {
    result = "error";
  }
  if (result !== "error" && result !== "none") await captureServerEvent(user.id, "app_monitoring_stopped", { outcome: result });
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/settings?billing=${result === "none" ? "error" : result}#billing`);
}

// Opens Stripe's billing portal to manage or cancel subscriptions.
export async function openBillingPortal() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  let url: string | null = null;
  try {
    const test = await inCustomerView(user);
    const session = await stripe(test).billingPortal.sessions.create({
      customer: await customerFor(createAdminClient(), user, test),
      return_url: `${await origin()}/dashboard/settings`,
    });
    url = session.url;
  } catch {
    url = null;
  }
  redirect(url ?? "/dashboard/settings?error=billing");
}

/** After Checkout: record the purchase (in case the webhook is slow) and start the scan. */
export async function finishCheckout(sessionId: string): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "/login";
  const test = await inCustomerView(user);
  const session = await stripe(test).checkout.sessions.retrieve(sessionId);
  if (session.client_reference_id !== user.id || !session.metadata?.repo) return "/dashboard";
  const admin = createAdminClient();
  await grantFromSession(admin, session);
  const repo = session.metadata.repo;
  const { data: installations } = await supabase.from("github_installations").select("id").is("suspended_at", null);
  for (const i of installations ?? []) {
    const repos = await listInstallationRepos(i.id as number).catch(() => []);
    if (repos.some((r) => r.full_name === repo) && (await canScan(admin, user, repo, test))) {
      const scanId = await queueScan(admin, { userId: user.id, installationId: i.id as number, repo });
      if (scanId) return `/dashboard/scans/${scanId}`;
    }
  }
  return "/dashboard";
}

// Customer view on or off. Only the owner's free accounts can use it, and only
// once Stripe test keys are set.
export async function setCustomerView(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isFreeAccount(user) || !customerViewReady()) redirect("/dashboard/settings");
  const on = formData.get("on") === "1";
  const jar = await cookies();
  if (on) jar.set(CUSTOMER_VIEW_COOKIE, "1", { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  else jar.delete(CUSTOMER_VIEW_COOKIE);
  revalidatePath("/dashboard", "layout");
  redirect(on ? "/dashboard" : "/dashboard/settings#customer-view");
}
