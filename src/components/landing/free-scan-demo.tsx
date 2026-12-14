"use client";

import { LogoMark } from "@/components/logo";
import { useClock, usePrefersReducedMotion } from "./motion";

// The /free-scan hero graphic: the free scan as people really see it. They
// ask their coding agent, it runs npx breachflag and replies with the totals,
// the top issue and a link; the results page then shows every issue and the
// fix prompt. Mirrors agentLinkReport() in packages/cli/src/agent.ts. Loops.

const ASK = "Run npx breachflag on my app";
const TYPE_MS = 38;
const RUN_FROM = 300 + ASK.length * TYPE_MS + 250;
const RUN_TO = RUN_FROM + 1500;
const REPLY_AT = [RUN_TO + 150, RUN_TO + 450, RUN_TO + 750];
const PAGE_AT = RUN_TO + 1500;
const LOOP = 15000;

// What the scan is doing while it runs, one at a time.
const RUNNING = ["Reading package.json", "Keys in the code", "Supabase rules", "AI endpoints", "Cookies and trackers", "Privacy policy"];

const ISSUES: { severity: "High" | "Medium" | "Low"; title: string; where: string }[] = [
  { severity: "High", title: "Profiles table open to anyone", where: "0001.sql:4" },
  { severity: "High", title: "OpenAI key in the browser bundle", where: "lib/ai.ts:3" },
  { severity: "High", title: "Users can\u2019t delete their account", where: "" },
  { severity: "Medium", title: "Tracking runs before consent", where: "layout.tsx:18" },
  { severity: "Medium", title: "AI chat endpoint has no limit", where: "api/chat/route.ts" },
  { severity: "Medium", title: "Sign-up form has no rate limit", where: "api/signup.ts" },
  { severity: "Low", title: "Page language not set", where: "layout.tsx:9" },
  { severity: "Low", title: "Images missing alt text", where: "Hero.tsx:22" },
];

const FIX_PROMPT =
  "Turn on row level security for the profiles table so users can only read their own row, then move the OpenAI key to a server route...";

const DOT: Record<string, string> = { High: "bg-red-500", Medium: "bg-zinc-300", Low: "bg-zinc-600" };

function show(t: number, at: number) {
  return { opacity: t >= at ? 1 : 0, transform: t >= at ? "none" : "translateY(4px)" };
}

export function FreeScanDemo() {
  const reduced = usePrefersReducedMotion();
  const clock = useClock(!reduced, LOOP);
  const t = reduced ? LOOP - 1 : clock;

  const typed = Math.floor(Math.min(1, Math.max(0, (t - 300) / (ASK.length * TYPE_MS))) * ASK.length);
  const running = t >= RUN_FROM && t < RUN_TO;
  const ran = t >= RUN_TO;
  const step = RUNNING[Math.floor(Math.max(0, t - RUN_FROM) / 250) % RUNNING.length];
  const fixTyped = Math.floor(Math.min(1, Math.max(0, (t - PAGE_AT - 900) / 2600)) * FIX_PROMPT.length);

  return (
    <figure className="glass flex h-full flex-col overflow-hidden rounded-2xl text-[13px]" aria-label="Example: the free scan in a coding agent">
      <figcaption className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3 text-[13px] text-zinc-500">
        Your coding agent
        <span className="text-xs">Example</span>
      </figcaption>

      {/* The chat */}
      <div className="space-y-3 px-5 py-4 font-mono leading-relaxed" aria-hidden="true">
        <p className="text-zinc-100">
          <span className="text-zinc-500">&gt; </span>
          {ASK.slice(0, typed)}
          {t > 300 && typed < ASK.length && <span className="ml-px inline-block h-[1.05em] w-[7px] translate-y-[2px] animate-pulse bg-zinc-300" />}
          <span className="invisible">{ASK.slice(typed)}</span>
        </p>
        <p className="flex items-center gap-2 text-zinc-500" style={{ visibility: t >= RUN_FROM ? "visible" : "hidden" }}>
          {ran ? <LogoMark height={9} /> : <span className="inline-block h-[9px] w-[15px] animate-pulse rounded-sm bg-red-500/40" />}
          npx breachflag --agent
          {running && <span className="truncate text-[11px] text-zinc-600">{step}</span>}
        </p>
        <div className="space-y-1 text-zinc-300">
          <p className="transition-all duration-300" style={show(t, REPLY_AT[0])}>
            BreachFlag found <span className="text-red-400">3 high</span>, 3 medium and 2 low issues.
          </p>
          <p className="transition-all duration-300" style={show(t, REPLY_AT[1])}>
            Top priority: <span className="text-zinc-100">Profiles table open to anyone</span>{" "}
            <span className="text-zinc-500">(0001.sql:4)</span>
          </p>
          <p className="transition-all duration-300" style={show(t, REPLY_AT[2])}>
            Full breakdown and fix prompt:{" "}
            <span className="text-zinc-100 underline decoration-red-600 underline-offset-4">breachflag.com/r/k3x9…</span>
          </p>
        </div>
      </div>

      {/* The results page it links to */}
      <div
        className="mx-4 mb-4 flex flex-1 flex-col rounded-xl glass-inset p-4 transition-all duration-500 sm:mx-5 sm:mb-5"
        style={show(t, PAGE_AT)}
        aria-hidden="true"
      >
        <div className="flex items-center justify-between gap-3 text-xs text-zinc-500">
          <span className="flex items-center gap-2">
            <LogoMark height={9} />
            Your results page
          </span>
          <span>Private link</span>
        </div>
        <ul className="mt-3 divide-y divide-white/10">
          {ISSUES.map((issue, i) => (
            <li key={issue.title} className="flex items-center gap-2.5 py-1.5 transition-opacity duration-300" style={{ opacity: t >= PAGE_AT + 150 + i * 90 ? 1 : 0 }}>
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[issue.severity]}`} />
              <span className="w-14 shrink-0 text-[11px] text-zinc-500">{issue.severity}</span>
              <span className="min-w-0 flex-1 truncate text-zinc-200">{issue.title}</span>
              <span className="hidden shrink-0 font-mono text-[11px] text-zinc-600 sm:inline">{issue.where}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4">
          <div className="rounded-lg border border-white/10 bg-black/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">Fix prompt for your AI</span>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-900">Copy</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-zinc-500">
              {FIX_PROMPT.slice(0, fixTyped)}
              <span className="invisible">{FIX_PROMPT.slice(fixTyped)}</span>
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}
