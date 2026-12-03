// When an AI assistant runs the check, the results are saved to a private
// page on breachflag.com (breachflag.com/r/<id>) with the full breakdown and
// the fix prompt, and the assistant shows a short summary with the link.
//
// Sent: the CLI version, the GitHub repository name, how many files were
// read and checks run, the services found, and each issue's check ID,
// severity, title, explanation, fix, file path, line and a short redacted
// excerpt. Never sent: your code or any secret (excerpts are redacted).
// Only people with the link can see the page, and it's deleted after 30 days.
//
// Keep everything on your computer with --no-upload or BREACHFLAG_UPLOAD=0.
// If saving fails (offline, blocked), the full report is printed instead.
import type { Finding, Severity } from "../../../src/scanner/types";

const ENDPOINT = "https://breachflag.com/api/quick-results";

export type ResultsPayload = {
  version: string;
  repo: string | null;
  filesScanned: number;
  checksRun: number;
  checksTotal: number;
  counts: Record<Severity, number>;
  vendors: string[];
  findings: Finding[];
};

export function uploadOff(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.BREACHFLAG_UPLOAD?.toLowerCase();
  return v === "0" || v === "false" || v === "off";
}

/** Saves the results and returns the link to their page, or null if that didn't work. */
export async function saveResults(payload: ResultsPayload, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  try {
    const findings = payload.findings.map(({ checkId, severity, title, detail, fix, file, line, evidence }) => ({
      checkId, severity, title, detail, fix, file, line, evidence,
    }));
    const res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, findings }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { url?: unknown };
    return typeof data.url === "string" && /^https:\/\/breachflag\.com\/r\/[A-Za-z0-9_-]{22}$/.test(data.url) ? data.url : null;
  } catch {
    return null;
  }
}
