import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { ScanCta } from "@/components/scan-cta";
import { FixPanel } from "@/app/dashboard/scans/[id]/fix-panel";
import { ReportFindings, SEVERITY } from "@/components/report-findings";
import { buildFixPrompt } from "@/lib/fix-prompt";
import sample from "@/lib/sample-report.json";

// A real report from scanning a small demo app (test/fixtures/leaky-app), so
// people can see what they get before connecting GitHub. Regenerate the data
// with `npm run sample-report`.

export const metadata: Metadata = {
  title: "Sample report | BreachFlag",
  description: "See a real BreachFlag report: leaked keys, open Supabase tables, cookie consent and payment issues found in a demo AI-built app, each with a fix.",
  alternates: { canonical: "https://breachflag.com/sample-report" },
};

type Severity = "high" | "med" | "low";
type Finding = (typeof sample.findings)[number] & { severity: Severity; file?: string; line?: number; evidence?: string };

export default function SampleReportPage() {
  const findings = sample.findings as Finding[];
  const counts = sample.counts as Record<Severity, number>;
  const prompt = buildFixPrompt({
    repo: `you/${sample.app}`,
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
    <LegalPage title="Sample report" dated={false} wide>
      <p className="max-w-3xl">
        This is a real BreachFlag report from scanning <strong>{sample.app}</strong>, a small demo app with the kinds
        of mistakes AI builders often make. The keys in it are fake. Your report looks the same, with your own code,
        files and line numbers.
      </p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="rounded-xl p-5 glass">
        <p className="text-sm text-zinc-400">
          {sample.checksRun} checks on {sample.filesScanned} files. Services found: {sample.vendors.join(", ")}.
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-4">
          {(["high", "med", "low"] as const).map((s) => (
            <div key={s}>
              <dt className="text-sm text-zinc-500">{SEVERITY[s].label}</dt>
              <dd className={`text-3xl font-semibold ${counts[s] ? SEVERITY[s].className : "text-zinc-600"}`}>{counts[s]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="min-w-0 [&>*:first-child]:mt-0 [&>*:first-child]:h-full">
        <FixPanel count={findings.length} prompt={prompt} />
      </div>
      </div>

      <ReportFindings findings={findings} />

      <p className="max-w-3xl text-sm text-zinc-500">
        This sample is the free code check. The full scan also checks your Git history, visits your live site like a
        real visitor, reviews your privacy policy and terms, and can watch your app every day.
      </p>
      <ScanCta />
    </LegalPage>
  );
}
