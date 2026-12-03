import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FixPanel } from "@/app/dashboard/scans/[id]/fix-panel";
import { scanMyApp } from "@/app/login/actions";
import { LegalPage } from "@/components/legal-page";
import { ReportFindings, SEVERITY } from "@/components/report-findings";
import { TermsNote } from "@/components/terms-note";
import { buildFixPrompt } from "@/lib/fix-prompt";
import { expired, KEEP_DAYS, sortFindings, validResultId, type QuickFinding, type Severity } from "@/lib/quick-results";
import { createAdminClient } from "@/lib/supabase/admin";

// The results page for a free `npx breachflag` check run by an AI assistant.
// The assistant shows a short summary and links here for the full breakdown
// and the fix prompt. Private to people with the link (the id is a long
// random token), never indexed, and deleted after 30 days.

export const metadata: Metadata = {
  title: "Your quick check results | BreachFlag",
  robots: { index: false, follow: false },
};

type Row = {
  id: string;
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
  "rounded-lg bg-white px-4 py-2.5 font-medium text-zinc-900 hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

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

function FullScan({ repo, left }: { repo: string | null; left: number }) {
  return (
    <div className="rounded-xl border border-red-600/40 bg-red-950/20 p-5">
      <p className="text-sm font-medium text-red-400">Not checked yet</p>
      <p className="mt-2 text-lg leading-snug text-zinc-100">
        {left > 0 ? <>{left} more checks</> : <>More checks</>} need your live site, your Git history and an AI review of
        your privacy policy and terms. That&apos;s where deleted keys and what really loads before cookie consent show up.
      </p>
      <form action={scanMyApp} className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {repo && <input type="hidden" name="repo" value={repo} />}
        <button type="submit" className={BUTTON}>
          {repo ? `Run the full scan on ${repo}` : "Run the full scan"}
        </button>
        <span className="text-sm text-zinc-400">
          Sign in with GitHub and start Monitoring, and the full scan begins straight away.{" "}
          <Link href="/#pricing" className="underline underline-offset-4 hover:text-white">See pricing</Link>
        </span>
      </form>
      <TermsNote className="mt-3" />
    </div>
  );
}

async function Results({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validResultId(id)) return <Gone />;
  const { data } = await createAdminClient()
    .from("quick_results")
    .select("id, created_at, repo, files_scanned, checks_run, checks_total, counts, vendors, findings")
    .eq("id", id)
    .maybeSingle<Row>();
  if (!data || expired(data.created_at)) return <Gone />;

  const findings = sortFindings(data.findings ?? []);
  const counts = data.counts;
  const top = findings.find((f) => f.severity === "high") ?? findings[0];
  const name = data.repo?.split("/")[1] ?? "your app";
  const left = Math.max(0, data.checks_total - data.checks_run);
  const prompt = buildFixPrompt({
    repo: data.repo ?? "",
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
              {top.file && <span className="block break-all text-sm text-zinc-500">{top.file}{top.line ? `, line ${top.line}` : ""}</span>}
            </p>
          ) : (
            <p className="mt-5 border-t border-zinc-800 pt-4 text-zinc-300">No issues in the quick checks. Nice.</p>
          )}
        </div>
        {findings.length ? (
          <div className="min-w-0 [&>*:first-child]:mt-0 [&>*:first-child]:h-full">
            <FixPanel count={findings.length} prompt={prompt} />
          </div>
        ) : (
          <FullScan repo={data.repo} left={left} />
        )}
      </div>

      {findings.length > 0 && <FullScan repo={data.repo} left={left} />}

      <ReportFindings findings={findings} />

      <p className="mt-4 max-w-3xl text-sm text-zinc-500">
        Only people with this link can see this page, and it&apos;s deleted after {KEEP_DAYS} days. Automated checks,
        not legal advice.
      </p>
    </>
  );
}
