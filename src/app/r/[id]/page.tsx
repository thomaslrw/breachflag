import type { Metadata } from "next";
import Link from "next/link";
import { headers, cookies } from "next/headers";
import { Suspense } from "react";
import { FixPanel } from "@/app/dashboard/scans/[id]/fix-panel";
import { scanMyApp } from "@/app/login/actions";
import { LegalPage } from "@/components/legal-page";
import { ReportFindings, SEVERITY } from "@/components/report-findings";
import { TermsNote } from "@/components/terms-note";
import { CATALOG } from "@/lib/catalog";
import { buildFixPrompt } from "@/lib/fix-prompt";
import { CURRENCY_COOKIE, priceLabel, visitorCurrency } from "@/lib/prices";
import {
  blindSpots,
  DEMO_ID,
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
  repo: string | null;
  files_scanned: number;
  checks_run: number;
  checks_total: number;
  counts: Record<Severity, number>;
  vendors: string[];
  findings: QuickFinding[];
};

const BUTTON =
  "rounded-lg bg-white px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

export default function QuickResultsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <LegalPage title="Your quick check results" dated={false} wide>
      <Suspense fallback={<p className="text-zinc-400">Loading your results…</p>}>
        <Results params={params} />
      </Suspense>
    </LegalPage>
  );
}

function Gone() {
  return (
    <div className="max-w-2xl">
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
      created_at: new Date().toISOString(),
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
    .select("created_at, repo, files_scanned, checks_run, checks_total, counts, vendors, findings")
    .eq("id", id)
    .maybeSingle<Row>();
  return data && !expired(data.created_at) ? data : null;
}

/** Free check vs Monitoring, row by row. */
function Compare({ ran, total }: { ran: number; total: number }) {
  const rows: [string, string, string][] = [
    ["What's checked", "The code on your computer", "Your code, its Git history, your live site, and an AI review of your privacy policy and terms"],
    ["Checks", `${ran} of ${total}`, `All ${total}`],
    ["How often", "Once, when you remember to run it", "Every time your code changes, plus your live site every day"],
    ["New issues", "Found next time you run it, if you do", "An alert on your phone, Slack or Discord the same day"],
    ["New laws and app store rules", "Not covered", "Told when a change affects your app, and what to do"],
    ["Your coding agent", "Sees this one report", "Sees every open issue through MCP and can fix them for you"],
    ["Your results", `This page, deleted after ${KEEP_DAYS} days`, "Every scan kept, with what's new and what's fixed"],
  ];
  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-zinc-800">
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

async function Results({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) return <Gone />;

  const findings = sortFindings(data.findings ?? []);
  const counts = data.counts;
  const top = findings[0];
  const repo = data.repo;
  const name = repo?.split("/")[1] ?? "your app";
  const left = Math.max(0, data.checks_total - data.checks_run);
  const spots = blindSpots(findings, data.vendors);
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
      <p className="max-w-3xl">
        The free check of <strong>{name}</strong> read {data.files_scanned} files on your computer and ran{" "}
        {data.checks_run} of {data.checks_total} checks.
        {data.vendors.length ? <> Services found: {data.vendors.join(", ")}.</> : null}
      </p>

      {/* What it found, and what it couldn't see */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="rounded-xl p-5 glass">
          <dl className="grid grid-cols-3 gap-4">
            {(["high", "med", "low"] as const).map((s) => (
              <div key={s}>
                <dt className="text-sm text-zinc-500">{SEVERITY[s].label}</dt>
                <dd className={`text-3xl font-semibold ${counts[s] ? SEVERITY[s].className : "text-zinc-600"}`}>{counts[s]}</dd>
              </div>
            ))}
          </dl>
          {top ? (
            <p className="mt-5 border-t border-zinc-800 pt-4">
              <span className="text-sm text-zinc-500">Fix first</span>
              <span className="mt-1 block font-semibold text-zinc-100 [overflow-wrap:anywhere]">{top.title}</span>
              {top.file && (
                <span className="block break-all text-sm text-zinc-500">
                  {top.file}
                  {top.line ? `, line ${top.line}` : ""}
                </span>
              )}
            </p>
          ) : (
            <p className="mt-5 border-t border-zinc-800 pt-4 text-zinc-300">No issues in the quick checks of your code.</p>
          )}
        </div>
        <div className="rounded-xl border border-red-600/40 bg-red-950/20 p-5">
          <p className="text-sm font-medium text-red-400">What the free check couldn&apos;t see</p>
          <p className="mt-1 text-zinc-300">
            It only reads the code on your computer, so {left} checks didn&apos;t run. For {name}, that means:
          </p>
          <ul className="mt-3 space-y-2">
            {spots.map((s) => (
              <li key={s} className="flex gap-2 text-zinc-100">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Monitoring: what it is, what it costs, how to start */}
      <section className="mt-10 border-t border-zinc-800 pt-8" aria-labelledby="monitoring">
        <h2 id="monitoring" className="text-2xl font-semibold tracking-tight text-zinc-100">
          The free check is a snapshot. Monitoring keeps watching.
        </h2>
        <p className="mt-2 max-w-3xl text-zinc-400">
          Your AI changes your code every time you build, and every change can add a new issue. Monitoring checks
          everything the free check can&apos;t, then keeps checking {name} for you, so you hear about a problem the day it
          appears instead of when a user, a regulator or your bill finds it.
        </p>

        <Compare ran={data.checks_run} total={data.checks_total} />

        <div className="mt-6 grid gap-6 rounded-xl p-5 glass lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <p className="font-medium text-zinc-100">Start Monitoring {repo ? <>for {repo}</> : null}</p>
            <ol className="mt-3 grid gap-2 text-sm text-zinc-400 sm:grid-cols-3">
              <li>
                <span className="text-zinc-200">1. Connect GitHub.</span> Two quick GitHub screens: sign in, then pick
                which repos BreachFlag can read. Read-only, so it can never change your code.
              </li>
              <li>
                <span className="text-zinc-200">2. Pay securely with Stripe.</span> Cancel any time from your dashboard.
              </li>
              <li>
                <span className="text-zinc-200">3. Your full scan starts.</span> All {data.checks_total} checks, usually done
                in a few minutes. Then Monitoring takes over.
              </li>
            </ol>
          </div>
          <form action={scanMyApp} className="flex flex-col items-start gap-2 lg:items-end">
            {repo && <input type="hidden" name="repo" value={repo} />}
            <input type="hidden" name="plan" value="monthly" />
            <button type="submit" className={BUTTON}>
              Start Monitoring
            </button>
            <span className="text-sm text-zinc-500">
              {price} a month for this app. Cancel any time.
            </span>
          </form>
        </div>
        <TermsNote className="mt-3" />
      </section>

      {/* Everything the free check found, free */}
      <section className="mt-10 border-t border-zinc-800 pt-8" aria-labelledby="fix">
        <h2 id="fix" className="text-2xl font-semibold tracking-tight text-zinc-100">
          {findings.length ? "Fix what the free check found" : "What the free check found"}
        </h2>
        {findings.length ? (
          <>
            <p className="mt-2 max-w-3xl text-zinc-400">
              Free, and yours to keep. This prompt fixes the {findings.length} issue{findings.length === 1 ? "" : "s"} in
              your code. It can&apos;t cover your live site or Git history, because BreachFlag can only see those once
              you connect GitHub.
            </p>
            <div className="max-w-4xl">
              <FixPanel count={findings.length} prompt={prompt} />
            </div>
            <ReportFindings findings={findings} />
          </>
        ) : (
          <p className="mt-2 max-w-3xl text-zinc-400">No issues in your code. The checks above still need Monitoring.</p>
        )}
      </section>

      <p className="mt-6 max-w-3xl text-sm text-zinc-500">
        {id === DEMO_ID
          ? "This is a demo using a sample app with made-up keys. Your page looks the same, with your own results."
          : `Only people with this link can see this page, and it's deleted after ${KEEP_DAYS} days.`}{" "}
        Automated checks, not legal advice.
      </p>
    </>
  );
}
