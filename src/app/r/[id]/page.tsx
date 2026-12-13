import type { Metadata } from "next";
import Link from "next/link";
import { headers, cookies } from "next/headers";
import { Suspense } from "react";
import { FixPanel, FixPromptPreview } from "@/app/dashboard/scans/[id]/fix-panel";
import { scanMyApp } from "@/app/login/actions";
import { LegalPage } from "@/components/legal-page";
import { findingAnchor, ReportFindings, SEVERITY } from "@/components/report-findings";
import { TermsNote } from "@/components/terms-note";
import { CATALOG } from "@/lib/catalog";
import { buildFixPrompt } from "@/lib/fix-prompt";
import { CURRENCY_COOKIE, priceLabel, visitorCurrency } from "@/lib/prices";
import {
  blindSpots,
  DEMO_ID,
  SERVER_SCAN_VERSION,
  expired,
  KEEP_DAYS,
  sortFindings,
  validResultId,
  type QuickFinding,
  type Severity,
} from "@/lib/quick-results";
import sample from "@/lib/sample-report.json";
import { createAdminClient } from "@/lib/supabase/admin";

// The results page for a free `npx breachflag` check run by an AI assistant.
// The assistant shows a short summary and links here. The page gives them
// everything the free check found, free, and shows exactly what Monitoring
// adds and what it costs, with one button that takes them through GitHub
// straight to payment. Private to people with the link (a long random id),
// never indexed, deleted after 30 days. /r/demo shows the sample report.

export const metadata: Metadata = {
  title: "Your quick check results | BreachFlag",
  robots: { index: false, follow: false },
};

type Row = {
  created_at: string;
  version?: string;
  repo: string | null;
  files_scanned: number;
  checks_run: number;
  checks_total: number;
  counts: Record<Severity, number>;
  vendors: string[];
  findings: QuickFinding[];
};

export default function QuickResultsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <LegalPage dated={false} wide minimalNav>
      <Suspense fallback={<h1 className="text-3xl font-semibold tracking-tight">Loading your results…</h1>}>
        <Results params={params} />
      </Suspense>
    </LegalPage>
  );
}

function Gone() {
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Your quick check results</h1>
      <p>
        These results aren&apos;t here any more. Results pages are kept for {KEEP_DAYS} days, so run the check again
        to get a fresh link: ask Claude, Cursor or your AI assistant to <strong>run npx breachflag</strong>.
      </p>
      <p className="mt-4">
        <Link href="/" className="underline underline-offset-4 hover:text-white">Go to BreachFlag</Link>
      </p>
    </div>
  );
}

async function load(id: string): Promise<Row | null> {
  if (id === DEMO_ID) {
    return {
      created_at: "2026-01-01T00:00:00Z", // never checked for the demo; a fixed value keeps the page prerenderable
      repo: `you/${sample.app}`,
      files_scanned: sample.filesScanned,
      checks_run: sample.checksRun,
      checks_total: CATALOG.length,
      counts: sample.counts as Record<Severity, number>,
      vendors: sample.vendors,
      findings: sample.findings as QuickFinding[],
    };
  }
  if (!validResultId(id)) return null;
  const { data } = await createAdminClient()
    .from("quick_results")
    .select("created_at, version, repo, files_scanned, checks_run, checks_total, counts, vendors, findings")
    .eq("id", id)
    .maybeSingle<Row>();
  return data && !expired(data.created_at) ? data : null;
}

/** Free check vs Monitoring, row by row. */
function Compare({ ran, total, server = false }: { ran: number; total: number; server?: boolean }) {
  const rows: [string, string, string][] = [
    ["What's checked", server ? "Your code, once" : "The code on your computer", "Your code, its Git history, your live site, and an AI review of your privacy policy and terms"],
    ["Checks", `${ran} of ${total}`, `All ${total}`],
    ["How often", "Once, when you remember to run it", "Every time your code changes, plus your live site every day"],
    ["New issues", "Found next time you run it, if you do", "An alert on your phone, Slack or Discord the same day"],
    ["New laws and app store rules", "Not covered", "Told when a change affects your app, and what to do"],
    ["Your coding agent", "Sees this one report", "Claude or Cursor can read every open issue and fix them for you"],
    ["Your results", `This page, deleted after ${KEEP_DAYS} days`, "Every scan kept, with what's new and what's fixed"],
  ];
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-zinc-800">
      <div className="hidden grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.3fr)] border-b border-zinc-800 bg-zinc-950 text-sm md:grid">
        <span className="p-4" />
        <span className="p-4 text-zinc-400">Free check (what you just ran)</span>
        <span className="p-4 font-semibold text-white">Monitoring</span>
      </div>
      <dl>
        {rows.map(([label, free, paid]) => (
          <div key={label} className="grid gap-1 border-b border-zinc-800 p-4 last:border-b-0 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.3fr)] md:gap-0 md:p-0">
            <dt className="text-sm font-medium text-zinc-300 md:p-4">{label}</dt>
            <dd className="text-sm text-zinc-500 md:p-4">
              <span className="md:hidden">Free check: </span>
              {free}
            </dd>
            <dd className="text-sm text-zinc-100 md:p-4">
              <span className="font-semibold text-red-400 md:hidden">Monitoring: </span>
              {paid}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const RED_BUTTON =
  "inline-block rounded-lg bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black";

/** The paid button. Every copy of it starts the same path: GitHub, then Stripe. */
function MonitorButton({ repo, label }: { repo: string | null; label: string }) {
  return (
    <form action={scanMyApp}>
      {repo && <input type="hidden" name="repo" value={repo} />}
      <input type="hidden" name="plan" value="monthly" />
      <button type="submit" className={RED_BUTTON}>
        {label}
      </button>
    </form>
  );
}

const Tick = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-1 size-4 shrink-0 text-red-500">
    <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

async function Results({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await load(id);
  const server = data?.version === SERVER_SCAN_VERSION;
  if (!data) return <Gone />;

  const findings = sortFindings(data.findings ?? []);
  const counts = data.counts;
  const top = findings[0];
  const repo = data.repo;
  const name = repo?.split("/")[1] ?? "your app";
  const n = findings.length;
  const issues = `${n} issue${n === 1 ? "" : "s"}`;
  const left = Math.max(0, data.checks_total - data.checks_run);
  const spots = blindSpots(findings, data.vendors);
  const hadKey = findings.some((f) => f.checkId.startsWith("KEY-"));
  const currency = visitorCurrency((await headers()).get("x-vercel-ip-country"), (await cookies()).get(CURRENCY_COOKIE)?.value);
  const price = priceLabel("monthly", currency);
  const prompt = buildFixPrompt({
    repo: repo ?? "",
    findings: findings.map((f) => ({
      check_id: f.checkId,
      severity: f.severity,
      title: f.title,
      detail: f.detail,
      fix: f.fix,
      evidence: f.file || f.evidence ? { file: f.file ?? null, line: f.line ?? null, excerpt: f.evidence ?? null } : null,
      source: "code",
    })),
  });

  return (
    <>
      {/* 1. What they came for: the results and the fix prompt */}
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
        {n ? <>We found {issues} in {name}. Here&apos;s how to fix them.</> : <>No issues in {name}&apos;s code. Here&apos;s what&apos;s left to check.</>}
      </h1>
      <p className="max-w-3xl">
        The free check read {data.files_scanned} files {server ? "from your repository" : "on your computer"} and ran {data.checks_run} of {data.checks_total} checks.
        {data.vendors.length ? <> Services found: {data.vendors.join(", ")}.</> : null}
      </p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col rounded-xl p-5 glass">
          <dl className="grid grid-cols-3 gap-4">
            {(["high", "med", "low"] as const).map((s) => (
              <div key={s}>
                <dt className="text-sm text-zinc-500">{SEVERITY[s].label}</dt>
                <dd className={`text-3xl font-semibold ${counts[s] ? SEVERITY[s].className : "text-zinc-600"}`}>{counts[s]}</dd>
              </div>
            ))}
          </dl>
          {top ? (
            <>
              <p className="mt-5 border-t border-zinc-800 pt-4">
                <span className="text-sm text-zinc-500">Fix first</span>
                <a href={`#${findingAnchor(top)}`} className="mt-1 block font-semibold text-zinc-100 underline-offset-4 hover:underline [overflow-wrap:anywhere]">
                  {top.title}
                </a>
                {top.file && (
                  <span className="block break-all text-sm text-zinc-500">
                    {top.file}
                    {top.line ? `, line ${top.line}` : ""}
                  </span>
                )}
              </p>
              <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-zinc-800 pt-4">
                <FixPromptPreview prompt={prompt} count={n} />
              </div>
            </>
          ) : (
            <p className="mt-5 border-t border-zinc-800 pt-4 text-zinc-300">Nothing to fix in your code.</p>
          )}
        </div>

        <div className="rounded-xl border-2 border-red-600/60 bg-red-950/25 p-5">
          <h2 className="font-semibold text-red-400">
            {left} checks couldn&apos;t run on {name}
          </h2>
          <ul className="mt-3 space-y-3">
            {spots.map((s) => (
              <li key={s.lead} className="flex gap-2 text-zinc-200">
                <span className="beacon mt-2 size-1.5 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                <span>
                  <strong className="text-white">{s.lead}</strong> {s.text}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <MonitorButton repo={repo} label={`Run the other ${left} checks`} />
            <span className="text-sm text-zinc-500">{price} a month for this app. Next: sign in with GitHub.</span>
          </div>
        </div>
      </div>

      {/* 2. The offer: the one panel on the page that looks like this */}
      <section
        id="monitoring"
        aria-labelledby="monitoring-title"
        className="mt-8 scroll-mt-6 rounded-2xl border-2 border-red-600/50 bg-gradient-to-b from-red-950/30 to-transparent p-6 sm:p-8"
      >
        <p className="text-sm font-medium text-red-400">BreachFlag Monitoring</p>
        <h2 id="monitoring-title" className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Finish the check on {name}, then keep it checked
        </h2>
        <p className="mt-2 max-w-3xl text-zinc-300">
          Your AI changes your code every time you build, and any change can add a new issue. Monitoring runs the checks the free
          check can&apos;t, then keeps watching, so you hear about a problem the day it appears.
        </p>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="font-semibold text-zinc-100">Your first full check (usually a few minutes)</h3>
            <ul className="mt-3 space-y-2 text-zinc-300">
              <li className="flex gap-2">
                <Tick />
                <span>Looks through your Git history for keys you deleted{hadKey ? ", including the one this check found" : ""}</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>Visits your live site like a real visitor: trackers before consent, headers, certificate, exposed files</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>An AI review of your privacy policy and terms against what {name} actually does</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>All {data.checks_total} checks, including public records and known-vulnerable packages</span>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-zinc-100">Then, every day</h3>
            <ul className="mt-3 space-y-2 text-zinc-300">
              <li className="flex gap-2">
                <Tick />
                <span>Re-scans every time you push, plus a daily check of your live site</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>An alert on your phone, Slack or Discord when something new appears</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>Tells you when a new law or app store rule affects your app</span>
              </li>
              <li className="flex gap-2">
                <Tick />
                <span>Claude or Cursor can read your open issues and fix them</span>
              </li>
            </ul>
          </div>
        </div>

        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-zinc-400 underline underline-offset-4 hover:text-white">
            Compare the free check and Monitoring
          </summary>
          <Compare ran={data.checks_run} total={data.checks_total} server={server} />
        </details>

        <ol className="mt-6 grid gap-3 border-t border-red-900/50 pt-6 text-sm text-zinc-400 sm:grid-cols-3">
          <li>
            <span className="text-zinc-100">1. Sign in with GitHub</span> and pick the repos BreachFlag can read. Read-only, so it
            can never change your code.
          </li>
          <li>
            <span className="text-zinc-100">2. Pay with Stripe.</span> Cancel any time from your dashboard.
          </li>
          <li>
            <span className="text-zinc-100">3. Your first full check starts</span> straight away, then Monitoring takes over.
          </li>
        </ol>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <MonitorButton repo={repo} label={`Start Monitoring ${name}`} />
          <span className="text-sm text-zinc-400">
            {price} a month for this app. Cancel any time. Cancel within 14 days and we&apos;ll refund your first payment in full.
          </span>
        </div>
        <p className="mt-4 max-w-3xl text-sm text-zinc-500">
          Read-only access to the repos you choose. Each scan uses a temporary copy of your code that&apos;s deleted when it
          finishes, and your code is never used to train AI. Remove access any time in GitHub.{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-white">
            How we handle your code
          </Link>
        </p>
        <TermsNote className="mt-3" />
      </section>

      {/* 3. Everything the free check found, free */}
      <section id="fix" aria-labelledby="fix-title" className="mt-10 scroll-mt-6 border-t border-zinc-800 pt-8">
        <h2 id="fix-title" className="text-2xl font-semibold tracking-tight text-zinc-100">
          {n ? <>Fix the {issues} now, free</> : <>Nothing to fix in your code</>}
        </h2>
        {n ? (
          <>
            <p className="mt-2 max-w-3xl text-zinc-400">
              Free, and yours to keep. This prompt gives your AI every issue, where it is and how to fix it. Some steps, like
              revoking a leaked key, you do yourself.
            </p>
            <div className="max-w-4xl">
              <FixPanel
                count={n}
                prompt={prompt}
                quiet
                steps={
                  <li>
                    <span className="text-zinc-200">3.</span> {server ? "Run a free scan again from your dashboard" : "Run npx breachflag again"} to see what&apos;s fixed.
                  </li>
                }
              />
            </div>
            <ReportFindings findings={findings} collapse />
          </>
        ) : (
          <p className="mt-2 max-w-3xl text-zinc-400">The {left} checks above still need your live site and Git history.</p>
        )}
      </section>

      {/* 4. A second ask for people who read to the end */}
      <section className="mt-10 rounded-xl border border-red-600/40 bg-red-950/20 p-6">
        <p className="text-lg font-semibold text-zinc-100">
          That&apos;s everything in your code. {left} checks on {name} still haven&apos;t run.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <MonitorButton repo={repo} label={`Start Monitoring ${name}`} />
          <span className="text-sm text-zinc-500">{price} a month for this app. Cancel any time.</span>
        </div>
      </section>

      <p className="mt-6 max-w-3xl text-sm text-zinc-500">
        {id === DEMO_ID
          ? "This is a demo using a sample app with made-up keys. Your page looks the same, with your own results."
          : `${server ? "We deleted our copy of your code straight after the scan." : "Your code stayed on your computer."} This page holds issue titles, file paths and short redacted snippets. Only people with this link can see it, and it's deleted after ${KEEP_DAYS} days.`}{" "}
        Automated checks, not legal advice.
      </p>
    </>
  );
}
