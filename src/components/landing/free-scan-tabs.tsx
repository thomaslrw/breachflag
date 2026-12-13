"use client";

// The /free-scan hero: three ways to run the free scan, one per tab, each
// with numbered steps. Lovable and Base44 builders can't run commands, so
// their tab sends them to link GitHub and press Free scan in the dashboard.
import Link from "next/link";
import { useState } from "react";

type Tab = "agent" | "terminal" | "builder";

const TABS: { id: Tab; label: string }[] = [
  { id: "agent", label: "Claude Code / Cursor" },
  { id: "terminal", label: "Terminal" },
  { id: "builder", label: "Lovable / Base44" },
];

const PROMPT = "Run npx breachflag on my app";

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          // Clipboard blocked: the text is on screen to copy by hand.
        }
      }}
      className="shrink-0 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 glass-button"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Command({ children, copy, label }: { children: React.ReactNode; copy: string; label: string }) {
  return (
    <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-black px-3 py-2.5">
      <code className="min-w-0 break-words text-[12px] text-zinc-100 sm:text-sm">{children}</code>
      <Copy text={copy} label={label} />
    </div>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3.5">
          <span
            aria-hidden="true"
            className="step-glow mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-600/70 text-sm font-semibold text-red-500"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-zinc-300">{item}</div>
        </li>
      ))}
    </ol>
  );
}

export function FreeScanTabs() {
  const [tab, setTab] = useState<Tab>("agent");
  return (
    <div className="rounded-2xl border border-red-600/70 bg-zinc-950/80 p-4 shadow-[0_0_48px_-14px_rgba(220,38,38,0.6)] sm:p-6">
      <div role="tablist" aria-label="How you build" className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-900 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-2 py-2 text-xs font-medium sm:text-sm ${
              tab === t.id ? "bg-white text-zinc-900" : "text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6">
        {tab === "agent" && (
          <Steps
            items={[
              <>Open your app&apos;s project in Claude Code, Cursor or any AI coding agent.</>,
              <>
                Paste this in and send it:
                <Command copy={PROMPT} label="Copy the prompt">
                  Run npx breachflag on <span className="text-red-400">[my app]</span>
                </Command>
              </>,
              <>Your agent replies with a summary and a link to your own private results page, with every issue and a prompt that fixes them.</>,
            ]}
          />
        )}
        {tab === "terminal" && (
          <Steps
            items={[
              <>Open a terminal in your app&apos;s folder, the one with package.json.</>,
              <>
                Run:
                <Command copy="npx breachflag" label="Copy the command">
                  npx breachflag
                </Command>
              </>,
              <>
                Results show in your terminal. For a private results page with a fix prompt, run{" "}
                <code className="rounded bg-zinc-900 px-1.5 text-zinc-200">npx breachflag --agent</code> instead.
              </>,
            ]}
          />
        )}
        {tab === "builder" && (
          <Steps
            items={[
              <>
                Link your app to GitHub. It takes a couple of minutes, and we show you how.{" "}
                <Link href="/login?guide=open" className="font-medium text-zinc-100 underline decoration-red-600 decoration-2 underline-offset-4 hover:decoration-white">
                  Set up in 3 steps &rarr;
                </Link>
              </>,
              <>Sign in to BreachFlag with GitHub and pick your app.</>,
              <>Press <strong className="text-white">Free scan</strong>. We check your code on our servers and send you to your private results page. No card needed.</>,
            ]}
          />
        )}
      </div>

      <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-relaxed text-zinc-500">
        {tab === "builder"
          ? "Read-only access to the repositories you choose. We delete our copy of your code straight after the scan. 3 free scans a day."
          : "Runs on your computer, and your code stays there. Needs Node.js: see below if you don't have it."}
      </p>
    </div>
  );
}
