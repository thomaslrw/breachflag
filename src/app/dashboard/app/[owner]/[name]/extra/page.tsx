import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadApp, type AppParams } from "../load";
import { PageHeader } from "../ui";

export const metadata: Metadata = { title: "Extra checks | BreachFlag" };

// Optional set-ups that unlock deeper checks for one app. Each card says what
// it gets the user, whether it's on, and exactly how to set it up. The forms
// themselves live on the Live site, Connections and Settings pages.

type State = "on" | "off" | "problem" | "soon";

type Extra = {
  id: string;
  title: string;
  outcome: string;
  unlocks: string[];
  steps: React.ReactNode[];
  state: State;
  stateNote?: string;
  action?: { href: string; label: string };
};

const BADGE: Record<State, { label: string; className: string }> = {
  on: { label: "On", className: "border-zinc-600 text-zinc-100" },
  off: { label: "Not set up", className: "border-zinc-800 text-zinc-500" },
  problem: { label: "Needs attention", className: "border-red-600 text-red-400" },
  soon: { label: "Coming soon", className: "border-zinc-800 text-zinc-500" },
};

const BUTTON = "inline-flex rounded-lg px-4 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600";

export default function ExtraChecksPage({ params }: { params: AppParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
      <ExtraChecks params={params} />
    </Suspense>
  );
}

const code = (t: string) => <code className="rounded bg-zinc-900 px-1 text-zinc-200">{t}</code>;

async function ExtraChecks({ params }: { params: AppParams }) {
  const { user, repo } = await loadApp(params);
  const admin = createAdminClient();
  const [{ data: site }, { data: conns }, { data: keys }] = await Promise.all([
    admin.from("sites").select("url, verified_at").eq("user_id", user.id).eq("repo", repo).maybeSingle(),
    admin.from("provider_connections").select("provider, last_error").eq("user_id", user.id).eq("repo", repo),
    admin.from("api_tokens").select("last_used_at").eq("user_id", user.id),
  ]);
  const conn = (p: string) => (conns ?? []).find((c) => c.provider === p) as { last_error: string | null } | undefined;
  const connState = (p: string): State => (conn(p) ? (conn(p)!.last_error ? "problem" : "on") : "off");
  const agentUsed = (keys ?? []).some((k) => k.last_used_at);
  const enc = encodeURIComponent(repo);

  const extras: Extra[] = [
    {
      id: "live",
      title: "Live site testing",
      outcome: "Find out what strangers can see in your live app, with proof.",
      unlocks: [
        "Whether anyone can read your database, files or Firebase data",
        "The cookies and trackers that really load, and whether your banner works",
        "Security settings and an accessibility audit of your real pages",
      ],
      steps: [
        <>Enter your live site address, for example {code("myapp.lovable.app")}.</>,
        <>Copy the verification prompt into Lovable, Base44 or your AI builder (or add the tag yourself), then publish.</>,
        <>Tick the box to confirm you own the site and authorise the tests.</>,
        <>Press &ldquo;I&apos;ve published it, check now&rdquo;. From then on it&apos;s tested every time we check your app.</>,
      ],
      state: site?.verified_at ? "on" : site ? "problem" : "off",
      stateNote: site?.verified_at ? `Testing ${site.url}` : site ? "Added but not verified yet" : undefined,
      action: { href: `/dashboard/site?repo=${enc}`, label: site?.verified_at ? "Manage live site" : site ? "Finish verifying" : "Add your live site" },
    },
    {
      id: "supabase",
      title: "Supabase connection",
      outcome: "Catch risky settings changed in your Supabase dashboard, which your code never shows.",
      unlocks: ["Supabase's own security warnings", "Sign-up, password and leaked-password settings", "Network rules, SSL and backups"],
      steps: [
        <>In Supabase, open Account, then Access Tokens, then Generate new token.</>,
        <>Limit it to this app&apos;s project and give Read (never Write) on Advisors, Auth Config, Database and Project Settings.</>,
        <>Copy the token (it starts {code("sbp_")}) and your project ref, the letters before {code(".supabase.co")} in your project address.</>,
        <>Paste both into the Connections page and press Connect. BreachFlag only ever reads.</>,
      ],
      state: connState("supabase"),
      stateNote: conn("supabase")?.last_error ? "The last check with this key failed. Replace the key." : undefined,
      action: { href: `/dashboard/connections?repo=${enc}`, label: conn("supabase") ? "Manage Supabase" : "Connect Supabase" },
    },
    {
      id: "stripe",
      title: "Stripe connection",
      outcome: "Make sure refunds, cancelling and tax match the law and your own terms.",
      unlocks: ["Stripe Tax set-up", "Cancellation in the customer portal", "Webhook events and your support details"],
      steps: [
        <>In Stripe, open Developers, then API keys, then Create restricted key.</>,
        <>Name it BreachFlag and set every permission to Read or None. Nothing to Write.</>,
        <>Copy the key (it starts {code("rk_live_")} or {code("rk_test_")}).</>,
        <>Paste it into the Connections page and press Connect.</>,
      ],
      state: connState("stripe"),
      stateNote: conn("stripe")?.last_error ? "The last check with this key failed. Replace the key." : undefined,
      action: { href: `/dashboard/connections?repo=${enc}`, label: conn("stripe") ? "Manage Stripe" : "Connect Stripe" },
    },
    {
      id: "agent",
      title: "Check before you merge",
      outcome: "Your coding agent catches issues before they ever go live, and fixes them when you ask.",
      unlocks: ["Checks on new code before it's merged", "Your results and fix prompts inside Claude Code, Cursor or any agent that supports MCP"],
      steps: [
        <>Open Settings, then Your coding agent, and create a key.</>,
        <>Copy the one-line set-up into Claude Code, or the snippet into your agent&apos;s {code("mcp.json")}.</>,
        <>Ask your agent: &ldquo;check this with BreachFlag before merging&rdquo;.</>,
      ],
      state: agentUsed ? "on" : "off",
      stateNote: agentUsed ? "Your coding agent has used BreachFlag" : (keys ?? []).length ? "Key created, not used yet" : undefined,
      action: { href: "/dashboard/settings#agents", label: agentUsed ? "Manage keys" : "Set up your agent" },
    },
    {
      id: "logged-in",
      title: "Logged-in testing",
      outcome: "Prove whether one user can see another user's data, or unlock paid features for free.",
      unlocks: ["User A trying to read, change or delete user B's data", "Paid features unlocked without paying"],
      steps: [
        <>Create two test accounts on your app.</>,
        <>Enter their logins here and authorise the tests.</>,
        <>BreachFlag tests one against the other every time it checks your app, using only those test accounts.</>,
      ],
      state: "soon",
    },
  ];

  const on = extras.filter((e) => e.state === "on").length;
  const available = extras.filter((e) => e.state !== "soon").length;

  return (
    <div>
      <PageHeader title="Extra checks" sub={`${on} of ${available} set up. Each takes a few minutes and makes your monitoring go deeper.`} />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {extras.map((e) => (
          <section key={e.id} id={e.id} className={`min-w-0 scroll-mt-8 rounded-xl p-5 glass ${e.state === "soon" ? "opacity-70" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold">{e.title}</h2>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${BADGE[e.state].className}`}>{BADGE[e.state].label}</span>
            </div>
            <p className="mt-1 text-sm text-zinc-300">{e.outcome}</p>
            {e.stateNote && <p className={`mt-2 text-xs ${e.state === "problem" ? "text-red-400" : "text-zinc-500"}`}>{e.stateNote}</p>}
            <ul className="mt-3 space-y-1 text-sm text-zinc-400">
              {e.unlocks.map((u) => (
                <li key={u} className="flex gap-2">
                  <span aria-hidden="true" className="beacon mt-[0.45rem] h-1 w-1 shrink-0 rounded-full bg-red-600" />
                  {u}
                </li>
              ))}
            </ul>
            <details className="group mt-4" open={e.state === "off" || e.state === "problem"}>
              <summary className="cursor-pointer list-none text-sm font-medium text-zinc-200 [&::-webkit-details-marker]:hidden">
                How to set it up <span aria-hidden="true" className="text-zinc-500 group-open:hidden">+</span>
              </summary>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-zinc-400">
                {e.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </details>
            {e.action && (
              <Link
                href={e.action.href}
                className={`${BUTTON} mt-4 ${e.state === "on" ? "border border-zinc-700 text-zinc-100 hover:bg-zinc-900" : "bg-white text-zinc-900 hover:bg-zinc-200"}`}
              >
                {e.action.label}
              </Link>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
