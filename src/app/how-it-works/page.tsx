import type { Metadata } from "next";
import Link from "next/link";
import { CONTAINER } from "@/components/container";
import { SiteNav } from "@/components/site-nav";
import { HeroScan } from "@/components/landing/hero-scan";
import { AgentChat } from "@/components/landing/agent-chat";
import { McpSetup } from "@/components/landing/mcp-setup";
import { QuickCheck } from "@/components/landing/quick-check";
import { CATALOG, PILLARS } from "@/lib/catalog";
import { scanMyApp } from "../login/actions";

export const metadata: Metadata = {
  title: "How BreachFlag works",
  description:
    "Connect your app once. BreachFlag checks your code and live app, shows what's wrong and how to fix it, then keeps watching every change.",
};

// The long version of "How it works": the landing page sells, this page
// explains, step by step, in the order someone actually uses BreachFlag.

const H2 = "text-2xl leading-tight font-semibold tracking-tight sm:text-3xl";
const LEAD = "mt-3 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg";
const CARD = "rounded-xl p-5 glass";

function Step({ n, id, title, lead, children }: { n: number; id: string; title: string; lead: string; children?: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-white/10 py-12 sm:py-16">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="step-glow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-red-600/70 font-semibold text-red-500"
        >
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={H2}>{title}</h2>
          <p className={LEAD}>{lead}</p>
        </div>
      </div>
      {children && <div className="mt-8 sm:pl-[3.25rem]">{children}</div>}
    </section>
  );
}

function Bullets({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.title} className="flex gap-3">
          <span aria-hidden="true" className="beacon mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
          <div>
            <h3 className="font-semibold">{i.title}</h3>
            <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">{i.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const FIRST_CHECK = [
  { title: "Your code", text: `${CATALOG.length} checks: ${PILLARS[0].count} compliance rules and ${PILLARS[1].count} security checks, each with a clear result and the reason.` },
  { title: "Your Git history", text: "Keys and passwords you deleted can still be in old commits. We search them too." },
  { title: "Your live app, as a stranger", text: "Whether anyone can read your database, list your files or open your Firebase data, using only what your site gives every visitor." },
  { title: "Your live pages", text: "The cookies and trackers that really load, whether your banner works, security settings and an accessibility audit." },
  { title: "Public records", text: "Your domain, ICO registration and app store listings." },
  { title: "Your privacy policy and terms", text: "An AI review reads them against what your app actually does, and flags anything missing or untrue." },
];

const WHEN = [
  { title: "After every merge", text: "We wait about ten minutes so changes can settle and go live. Several merges close together become one check." },
  { title: "Every day", text: "Catches what your code never shows: settings changed in a dashboard, new rules and newly found package flaws." },
  { title: "Whenever you ask", text: "Press Check now in your dashboard, or ask your coding agent." },
];

const WHY = [
  { title: "Fixes come back", text: "AI builders rewrite whole files. A database rule or key you fixed last week can quietly return." },
  { title: "Rules change", text: "Privacy law, AI rules and store policies are updated through the year. New checks run on your app automatically." },
  { title: "Packages break", text: "New flaws are found in popular packages every week. Safe on Monday can be vulnerable by Friday." },
];

const ALERTS = [
  { title: "Phone and browser", text: "A notification when something new or worse appears, and nothing when all is well." },
  { title: "Slack or Discord", text: "Results posted to the channel your team already watches." },
  { title: "Claude Code", text: "One line after each task, like “BreachFlag: 2 open issues (1 high)”." },
  { title: "Weekly email", text: "An optional summary, off unless you turn it on." },
];

const EXTRAS = [
  { title: "Live site testing", text: "Verify your site once to unlock the stranger test, real cookie and tracker checks and an accessibility audit." },
  { title: "Supabase connection", text: "A read-only key catches risky settings changed in your Supabase dashboard." },
  { title: "Stripe connection", text: "A read-only key checks refunds, cancelling and tax match the law and your terms." },
  { title: "Check before you merge", text: "Your coding agent checks new code before it goes live." },
];

const SAFE = [
  { title: "Read-only, always", text: "BreachFlag never changes your code, database or settings. Fixes are prompts you choose to use." },
  { title: "You choose what we see", text: "GitHub access covers only the repositories you pick, and you can remove them any time." },
  { title: "Your code isn't kept", text: "We download a copy for each check and delete it straight away. We never use your code to train AI." },
  { title: "Stranger tests never take data", text: "They only count rows or list file names, on sites you've verified and authorised us to test." },
];

export default function HowItWorksPage() {
  return (
    <main className="flex-1 font-sans">
      <SiteNav />
      <div className={`${CONTAINER} pb-20`}>
        <header className="pt-10 pb-10 sm:pt-16 sm:pb-14">
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
            How BreachFlag <span className="text-red-500">works</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-snug text-zinc-300 sm:text-xl">
            Connect your app once. BreachFlag checks it, shows you exactly what&apos;s wrong and how to fix
            it, then keeps watching every change.
          </p>
        </header>

        <Step n={1} id="connect" title="Connect your app" lead="Three ways in, depending on how you build. All of them are read-only.">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className={`${CARD} border border-red-600/60`}>
              <h3 className="font-semibold">Connect your GitHub</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                Read-only access to the repositories you choose. This turns on always-on monitoring.
              </p>
              <form action={scanMyApp} className="mt-4">
                <button
                  type="submit"
                  className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  Connect my GitHub
                </button>
              </form>
            </div>
            <div className={CARD}>
              <h3 className="font-semibold">Built in Lovable or Base44</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                Both can link your app to GitHub in a couple of minutes. We walk you through it.
              </p>
              <Link
                href="/login?guide=open"
                className="mt-4 inline-flex rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Set up in 3 steps
              </Link>
            </div>
            <div className={CARD}>
              <h3 className="font-semibold">Free scan</h3>
              <p className="mt-1 mb-3 text-sm leading-relaxed text-zinc-400">
                A one-off check of your code on your own computer. No sign-up.
              </p>
              <QuickCheck />
            </div>
          </div>
        </Step>

        <Step
          n={2}
          id="first-check"
          title="Your first full check"
          lead="It usually takes one to four minutes, and you can watch every step as it happens. Here's what it looks at."
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <Bullets items={FIRST_CHECK} />
            <div className="hidden min-w-0 lg:block">
              <HeroScan />
            </div>
          </div>
        </Step>

        <Step
          n={3}
          id="results"
          title="See what's wrong, and why it matters"
          lead="Every issue says what's wrong, why it matters and how serious it is: high, medium or low. Every check ends with a clear result, so you also see what passed."
        >
          <figure className="max-w-xl rounded-2xl p-4 glass sm:p-6" aria-label="Example result">
            <figcaption className="flex items-center justify-between text-xs text-zinc-500">
              <span>Live test, logged out</span>
              <span>Example</span>
            </figcaption>
            <p className="mt-4 flex items-start gap-2 font-semibold sm:text-lg">
              <span aria-hidden="true" className="mt-0.5 text-red-500">&#9873;</span>
              Anyone can read email addresses and phone numbers from your database
            </p>
            <p className="mt-1 text-xs text-red-500">High / Security</p>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              <strong className="text-zinc-200">Why it matters:</strong> anyone with your site&apos;s public key could
              copy 1,240 people&apos;s details. That&apos;s a data breach you may have to report.
            </p>
          </figure>
        </Step>

        <Step
          n={4}
          id="fix"
          title="Fix it with one prompt"
          lead="Copy one prompt into Claude, Cursor, Lovable or Bolt and it makes the changes. BreachFlag never touches your code itself. Your next check confirms what's fixed."
        >
          <div className="max-w-xl rounded-xl p-4 glass-inset">
            <p className="text-xs text-zinc-500">Fix prompt</p>
            <p className="mt-2 font-mono text-sm leading-relaxed text-zinc-300">
              Turn on row level security for the profiles table and add a policy so users can only read their own
              row. Then add a per-user rate limit to the AI chat endpoint.
            </p>
          </div>
        </Step>

        <Step
          n={5}
          id="monitoring"
          title="Always-on monitoring"
          lead="Your app changes every day, and so do the risks. Monitoring checks again automatically and only tells you when there's something new."
        >
          <h3 className="text-sm font-semibold tracking-widest text-red-500 uppercase">When it checks</h3>
          <div className="mt-4">
            <Bullets items={WHEN} />
          </div>
          <h3 className="mt-10 text-sm font-semibold tracking-widest text-red-500 uppercase">Why checking once isn&apos;t enough</h3>
          <div className="mt-4">
            <Bullets items={WHY} />
          </div>
          <h3 className="mt-10 text-sm font-semibold tracking-widest text-red-500 uppercase">How you hear about it</h3>
          <div className="mt-4">
            <Bullets items={ALERTS} />
          </div>
        </Step>

        <Step
          n={6}
          id="go-deeper"
          title="Go deeper with Extra checks"
          lead="Optional set-ups in your dashboard, a few minutes each, that let BreachFlag see more. None of them are needed to get started."
        >
          <Bullets items={EXTRAS} />
        </Step>

        <Step
          n={7}
          id="coding-agent"
          title="Use it inside your coding agent"
          lead="BreachFlag has an MCP server. MCP is the standard way coding agents like Claude Code and Cursor plug into other tools. Add it once, and you can ask your agent about your results and have it fix issues, without leaving your editor."
        >
          <div className="hidden h-[28rem] max-w-3xl sm:block">
            <AgentChat />
          </div>
          <McpSetup />
        </Step>

        <Step n={8} id="safe" title="Safe by design" lead="Built to look, never to touch.">
          <Bullets items={SAFE} />
          <p className="mt-6 text-sm text-zinc-500">
            More detail in our{" "}
            <Link href="/privacy" className="text-zinc-300 underline underline-offset-4 hover:text-white">
              privacy notice
            </Link>
            .
          </p>
        </Step>

        <section className="mt-4 rounded-2xl border border-red-600/70 bg-zinc-950/80 p-6 shadow-[0_0_48px_-14px_rgba(220,38,38,0.6)] sm:p-10">
          <h2 className={H2}>Start monitoring your app</h2>
          <p className="mt-2 max-w-xl text-zinc-400">Connect once. BreachFlag does the watching from there.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <form action={scanMyApp}>
              <button
                type="submit"
                className="rounded-lg bg-white px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Connect my GitHub
              </button>
            </form>
            <Link href="/#pricing" className="text-sm text-zinc-300 underline decoration-red-600 decoration-2 underline-offset-4 hover:decoration-white">
              See pricing
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
