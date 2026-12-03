import Link from "next/link";
import { areaOf, areaOrder } from "@/lib/areas";
import { PILLARS, pillarOf } from "@/lib/catalog";
import { checkPath } from "@/lib/check-guides";

// The list of issues on the public report pages (the sample report and the
// free check's results pages), grouped by pillar and area, most serious first.

type Severity = "high" | "med" | "low";
export type ReportFinding = {
  checkId: string;
  severity: Severity;
  title: string;
  detail: string;
  fix: string;
  file?: string;
  line?: number;
  evidence?: string;
};

export const SEVERITY: Record<Severity, { label: string; className: string }> = {
  high: { label: "High", className: "text-red-500" },
  med: { label: "Medium", className: "text-zinc-200" },
  low: { label: "Low", className: "text-zinc-400" },
};
const ORDER: Record<Severity, number> = { high: 0, med: 1, low: 2 };

/** The page anchor for a finding, so other parts of the page can link to it. */
export const findingAnchor = (f: { checkId: string }) => `issue-${f.checkId}`;

function Body({ f }: { f: ReportFinding }) {
  return (
    <>
      {f.file && (
        <p className="mt-1 break-all text-sm text-zinc-500">
          {f.file}
          {f.line ? `, line ${f.line}` : ""}
        </p>
      )}
      {f.detail && <p className="mt-3">{f.detail}</p>}
      {f.evidence && <p className="mt-3 overflow-x-auto rounded bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-300">{f.evidence}</p>}
      {f.fix && (
        <p className="mt-3">
          <span className="font-semibold text-white">How to fix: </span>
          {f.fix}
        </p>
      )}
    </>
  );
}

/**
 * `collapse`: on phones, medium and low issues show only their title and
 * open on tap, so the page isn't endless. Desktop always shows everything.
 */
export function ReportFindings({ findings, collapse = false }: { findings: ReportFinding[]; collapse?: boolean }) {
  const linked = new Set<string>();
  const groups = new Map<string, ReportFinding[]>();
  for (const f of findings) groups.set(areaOf(f.checkId), [...(groups.get(areaOf(f.checkId)) ?? []), f]);
  const sorted = [...groups.entries()]
    .map(([area, list]) => [area, list.sort((a, b) => ORDER[a.severity] - ORDER[b.severity])] as const)
    .sort((a, b) => Math.min(...a[1].map((f) => ORDER[f.severity])) - Math.min(...b[1].map((f) => ORDER[f.severity])) || areaOrder(a[0]) - areaOrder(b[0]));

  return PILLARS.map((pillar) => {
    const pillarGroups = sorted.filter(([, list]) => pillarOf(list[0].checkId) === pillar.id);
    if (!pillarGroups.length) return null;
    return (
      <section key={pillar.id} className="mt-8 border-t border-zinc-800 pt-6">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">{pillar.name}</h2>
        {pillarGroups.map(([area, list]) => (
          <section key={area} className="mt-6">
            <h3 className="text-lg font-semibold text-zinc-100">
              {area}
              <span className="ml-2 text-sm font-normal text-zinc-500">{list.length}</span>
            </h3>
            <ol className="mt-3 grid gap-3 xl:grid-cols-2">
              {list.map((f, i) => (
                <li
                  key={`${f.checkId}-${i}`}
                  id={linked.has(f.checkId) ? undefined : (linked.add(f.checkId), findingAnchor(f))}
                  className="min-w-0 scroll-mt-6 rounded-xl border border-zinc-800 p-5 [overflow-wrap:anywhere]"
                >
                  <p className="text-sm">
                    <span className={`font-semibold ${SEVERITY[f.severity].className}`}>{SEVERITY[f.severity].label}</span>
                    <span className="px-2 text-zinc-600" aria-hidden="true">/</span>
                    <Link href={checkPath(f.checkId)} className="text-zinc-500 underline-offset-4 hover:underline">
                      {f.checkId}
                    </Link>
                  </p>
                  {collapse && f.severity !== "high" ? (
                    <>
                      <details className="group md:hidden">
                        <summary className="mt-1 cursor-pointer list-none text-lg font-semibold text-zinc-100 [&::-webkit-details-marker]:hidden">
                          {f.title}
                          <span className="ml-2 text-sm font-normal text-zinc-500 group-open:hidden">Show</span>
                        </summary>
                        <Body f={f} />
                      </details>
                      <div className="hidden md:block">
                        <h4 className="mt-1 text-lg font-semibold text-zinc-100">{f.title}</h4>
                        <Body f={f} />
                      </div>
                    </>
                  ) : (
                    <>
                      <h4 className="mt-1 text-lg font-semibold text-zinc-100">{f.title}</h4>
                      <Body f={f} />
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </section>
    );
  });
}
