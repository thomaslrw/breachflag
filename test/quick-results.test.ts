import { test } from "node:test";
import assert from "node:assert/strict";
import { expired, newResultId, parseQuickResult, sortFindings, validResultId } from "../src/lib/quick-results";

test("quick results: ids are long and random", () => {
  const a = newResultId();
  assert.ok(validResultId(a));
  assert.notEqual(a, newResultId());
  assert.equal(validResultId("../etc"), false);
});

test("quick results: only known checks and short text are kept, counts are recomputed", () => {
  const r = parseQuickResult({
    version: "0.7.0",
    repo: "sam/app",
    filesScanned: 12,
    checksRun: 280,
    checksTotal: 442,
    counts: { high: 99, med: 0, low: 0 },
    vendors: ["Stripe", "Stripe", 5],
    findings: [
      { checkId: "KEY-01", severity: "high", title: "Key in code", detail: "x".repeat(5000), fix: "Revoke", file: "a.ts", line: 3, evidence: "sk_…" },
      { checkId: "NOPE-99", severity: "high", title: "Made up", detail: "", fix: "" },
      { checkId: "KEY-01", severity: "critical", title: "Bad severity" },
      { checkId: "KEY-01", severity: "low", title: "" },
    ],
  });
  assert.ok(r);
  assert.equal(r.findings.length, 1);
  assert.deepEqual(r.counts, { high: 1, med: 0, low: 0 });
  assert.deepEqual(r.vendors, ["Stripe"]);
  assert.ok(r.findings[0].detail.length <= 1500);
  assert.equal(parseQuickResult({ version: "nope", findings: [] }), null);
  assert.equal(parseQuickResult({ version: "1.0.0", repo: "not a repo!", findings: [] })?.repo, null);
});

test("quick results: most serious first, and pages expire", () => {
  const s = sortFindings([
    { checkId: "PRV-01", severity: "low" as const },
    { checkId: "AUT-01", severity: "high" as const },
    { checkId: "KEY-01", severity: "high" as const },
  ]);
  assert.deepEqual(s.map((f) => f.checkId), ["KEY-01", "AUT-01", "PRV-01"]);
  assert.equal(expired(new Date().toISOString()), false);
  assert.equal(expired(new Date(Date.now() - 31 * 86_400_000).toISOString()), true);
});

test("quick results: what the free check couldn't see follows what it found", async () => {
  const { blindSpots } = await import("../src/lib/quick-results");
  const a = blindSpots([{ checkId: "KEY-01" }], ["Supabase", "Google Analytics / Tag Manager", "Hotjar", "Stripe"]);
  assert.deepEqual(a.map((b) => b.lead), ["Your Git history.", "Your live database rules.", "Your live site."]);
  assert.match(a[2].text, /Google Analytics and Hotjar/);
  const b = blindSpots([], []);
  assert.equal(b.length, 3, "always three, even with nothing found");
  assert.equal(new Set(b.map((x) => x.lead)).size, 3, "no lead twice");
});
