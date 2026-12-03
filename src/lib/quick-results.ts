// Results pages for the free `npx breachflag` check (breachflag.com/r/<id>).
// When an AI assistant runs the check, the CLI sends its results here and
// prints a short summary with a private link, so the full breakdown and the
// fix prompt live on the website. Everything sent is checked and trimmed
// here before it's saved: only known check IDs, known severities and short
// text. Evidence is already redacted by the scanner, so no secret is stored.
import { randomBytes } from "node:crypto";
import { CATALOG } from "@/lib/catalog";
import { cleanRepo } from "@/lib/wanted-repo";

export type Severity = "high" | "med" | "low";

export type QuickFinding = {
  checkId: string;
  severity: Severity;
  title: string;
  detail: string;
  fix: string;
  file?: string;
  line?: number;
  evidence?: string;
};

export type QuickResult = {
  version: string;
  repo: string | null;
  filesScanned: number;
  checksRun: number;
  checksTotal: number;
  counts: Record<Severity, number>;
  vendors: string[];
  findings: QuickFinding[];
};

/** How long a results page lasts before it's deleted. */
export const KEEP_DAYS = 30;
export const MAX_BODY = 600_000;
const MAX_FINDINGS = 500;
const KNOWN = new Set(CATALOG.map((c) => c.id));
const SEVERITIES = new Set<Severity>(["high", "med", "low"]);

/** A random, unguessable id for the results link (128 bits). */
export function newResultId(): string {
  return randomBytes(16).toString("base64url");
}

export const validResultId = (id: string) => /^[A-Za-z0-9_-]{22}$/.test(id);

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
  if (!t) return undefined;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const int = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max ? (v as number) : 0);

/** Checks and trims what the CLI sent. Returns null if it doesn't look right. */
export function parseQuickResult(body: unknown): QuickResult | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const version = typeof b.version === "string" && /^\d+\.\d+\.\d+$/.test(b.version) ? b.version : null;
  if (!version || !Array.isArray(b.findings)) return null;

  const findings: QuickFinding[] = [];
  for (const raw of b.findings.slice(0, MAX_FINDINGS)) {
    if (!raw || typeof raw !== "object") continue;
    const f = raw as Record<string, unknown>;
    const checkId = typeof f.checkId === "string" && KNOWN.has(f.checkId) ? f.checkId : null;
    const severity = SEVERITIES.has(f.severity as Severity) ? (f.severity as Severity) : null;
    const title = text(f.title, 200);
    if (!checkId || !severity || !title) continue;
    const line = int(f.line, 1_000_000);
    findings.push({
      checkId,
      severity,
      title,
      detail: text(f.detail, 1500) ?? "",
      fix: text(f.fix, 1500) ?? "",
      ...(text(f.file, 300) ? { file: text(f.file, 300) } : {}),
      ...(line ? { line } : {}),
      ...(text(f.evidence, 300) ? { evidence: text(f.evidence, 300) } : {}),
    });
  }

  // Counts always match what's on the page.
  const counts: Record<Severity, number> = { high: 0, med: 0, low: 0 };
  for (const f of findings) counts[f.severity]++;
  const vendors = Array.isArray(b.vendors)
    ? [...new Set(b.vendors.map((v) => text(v, 40)).filter((v): v is string => Boolean(v)))].slice(0, 30)
    : [];

  return {
    version,
    repo: cleanRepo(b.repo),
    filesScanned: int(b.filesScanned, 1_000_000),
    checksRun: int(b.checksRun, 2000),
    checksTotal: int(b.checksTotal, 2000) || CATALOG.length,
    counts,
    vendors,
    findings,
  };
}

const ORDER: Record<Severity, number> = { high: 0, med: 1, low: 2 };
// Within a severity, the most urgent kinds first (the same order the CLI uses).
const URGENT = ["KEY", "DAT", "PMT", "CST", "AUT"];
const urgency = (id: string) => {
  const i = URGENT.indexOf(id.split("-")[0]);
  return i === -1 ? URGENT.length : i;
};

/** Most serious first. */
export function sortFindings<T extends { checkId: string; severity: Severity }>(findings: T[]): T[] {
  return [...findings].sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || urgency(a.checkId) - urgency(b.checkId));
}

export const expired = (createdAt: string, now = Date.now()) => now - new Date(createdAt).getTime() > KEEP_DAYS * 86_400_000;
