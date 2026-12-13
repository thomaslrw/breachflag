import Link from "next/link";
import { CONTAINER } from "@/components/container";
import { scanMyApp } from "./login/actions";
import { TermsNote } from "@/components/terms-note";
import { Suspense } from "react";
import { CliWelcome } from "@/components/cli-welcome";
import { QuickCheck } from "@/components/landing/quick-check";
import { AREAS } from "@/lib/areas";
import { CATALOG, PILLARS } from "@/lib/catalog";
import { HeroScan } from "@/components/landing/hero-scan";
import { AgentChat } from "@/components/landing/agent-chat";
import { FromPrice, Pricing, PricingCards } from "@/components/landing/pricing";
import { SiteNav } from "@/components/site-nav";
import { RecentRuleChanges } from "@/components/landing/rule-changes";
import { McpSetup } from "@/components/landing/mcp-setup";

// Black, white and greys, with red kept for high-severity issues and small accents.

const EXAMPLES: Record<string, string[]> = {
  compliance: [
    "A privacy policy that matches what your app really collects",
    "Trackers that run before anyone clicks Accept",
    "A way for users to delete their account and data",
    "Subscription, renewal and refund wording",
    "Telling users when they\u2019re talking to AI",
    "Screen reader and keyboard access",
  ],
  security: [
    "Database tables anyone can read with your public key",
    "API and payment keys in your code or Git history",
    "AI endpoints strangers can use to run up your bill",
    "Other users\u2019 data reachable by changing an ID",
    "Paid features unlocked in the browser",
    "Packages with known flaws, or that don\u2019t exist",
  ],
};

const STEPS = [
  {
    title: "Connect GitHub",
    text: "Sign in, choose the repository your code lives in and start Monitoring. Access is read-only, and you pick exactly which repositories we see.",
  },
  {
    title: "We run every check",
    text: "BreachFlag reads your code and its history, visits your live site, and checks public records. You watch each step as it happens.",
  },
  {
    title: "Fix it with your AI",
    text: "Each issue says why it matters and how to fix it. Copy one prompt into Claude, Cursor, Lovable or Bolt and it makes the changes. Scan again to confirm.",
  },
];

// Why a one-off scan isn't enough: what keeps changing after it.
const WHY_ONGOING = [
  {
    title: "Every prompt can undo a fix",
    text: "AI builders rewrite whole files. A fix from last week can quietly come back.",
  },
  {
    title: "Laws and store rules change",
    text: "Privacy law, AI rules and store policies change. New checks run on your app automatically.",
  },
  {
    title: "Packages get new flaws",
    text: "New flaws are found in popular packages every week. Safe on Monday, vulnerable by Friday.",
  },
];

function GitHubButton({ full = false, label = "Connect my GitHub" }: { full?: boolean; label?: string }) {
  return (
    <form action={scanMyApp}>
      <button
        type="submit"
        className={`${full ? "flex w-full justify-center py-3.5 text-lg" : "inline-flex"} items-center gap-2.5 rounded-lg bg-zinc-900 px-5 ${full ? "" : "py-3 text-base"} font-medium text-white hover:bg-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 dark:focus-visible:ring-offset-zinc-950`}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width="18" height="18" fill="currentColor">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
        </svg>
        {label}
      </button>
    </form>
  );
}

const MCP_STEPS = [
  { title: "Add the BreachFlag MCP", text: "Paste the setup below into Claude Code, Cursor or any agent that supports MCP. No key needed." },
  { title: "Ask for a free quick check", text: "Ask your agent to check your project. It runs the free quick check on the code on your computer." },
  { title: "Add your key for full results", text: "With Monitoring, your agent can read your full scan results from your GitHub-connected scans, get fix prompts and check code before you merge. It only changes code when you ask." },
];

const H2 = "text-3xl leading-tight font-semibold tracking-tight sm:text-4xl";
const OPTION_LABEL = "text-base font-semibold text-zinc-900 dark:text-zinc-100";
// Everything BreachFlag does, for the overview under the hero.
const CAPABILITIES = [
  {
    group: "Scans your code",
    items: [
      { title: `${CATALOG.length} checks`, text: `${PILLARS[0].count} compliance rules and ${PILLARS[1].count} security checks on every scan.` },
      { title: "Leaked keys", text: "Keys in your code, and old ones still sitting in your Git history." },
      { title: "Risky packages", text: "Every package checked against the public vulnerability database." },
      { title: "AI policy review", text: "Your privacy policy and terms read against what your app really does." },
    ],
  },
  {
    group: "Tests your live app",
    items: [
      { title: "Stranger test", text: "Whether anyone can read your database, files or Firebase data." },
      { title: "Cookies and trackers", text: "What really loads, and whether your cookie banner works." },
      { title: "Security and accessibility", text: "HTTPS, security headers, email settings and an audit of real pages." },
      { title: "Public records", text: "Your domain, ICO registration and app store listings." },
    ],
  },
  {
    group: "Watches it for you",
    items: [
      { title: "Every change", text: "Checked again after every merge, and every day." },
      { title: "New rules", text: "Privacy, AI and app store rule changes added as they happen." },
      { title: "Alerts", text: "Phone, Slack, Discord or email, only when something new appears." },
      { title: "Settings outside your code", text: "Optional read-only Supabase and Stripe checks." },
    ],
  },
  {
    group: "Helps you fix it",
    items: [
      { title: "One fix prompt", text: "Paste it into Claude, Cursor, Lovable or Bolt and it makes the changes." },
      { title: "Inside your coding agent", text: "Your agent reads results and checks code before you merge." },
      { title: "Proof it's fixed", text: "Scan again to confirm, with a record of what changed." },
      { title: "Read-only", text: "We never change your code, database or settings." },
    ],
  },
];

// The live database test, told as what it gets people.
const LIVE_OUTCOMES = [
  { title: "Know if your users' data is exposed", text: "See exactly what a stranger could read, like emails, phone numbers, messages and uploaded files." },
  { title: "Catch what your code doesn't show", text: "Changed a rule in your Supabase or Firebase dashboard? Your code won't show it. Your daily test will." },
  { title: "Close it in one prompt", text: "Paste the fix into your AI builder. The next test proves it's locked down." },
];

// Questions that stop people signing up, answered before pricing.
const FAQ = [
  {
    q: "Why not just ask Claude or Cursor to check my code?",
    a: "Claude reads your code and makes an educated guess. BreachFlag tests your live app the way a stranger would and shows proof, like how many users' emails anyone could read. It also catches settings changed outside your code, keeps up with rule changes, and re-checks every time your code changes, without you having to ask.",
  },
  {
    q: "Do you change my code?",
    a: "Never. GitHub access is read-only and you choose which repositories we see. We visit your live site like a normal visitor and never send attack traffic, and optional Supabase or Stripe connections only accept read-only keys. Fixes come as a prompt you give your own AI builder, so every change is yours.",
  },
  {
    q: "Is this a legal guarantee?",
    a: "No. BreachFlag flags issues it finds and explains why they matter, but it isn't legal advice. If you need full assurance, talk to a lawyer.",
  },
  {
    q: "I built my app in Lovable or Base44. Can I use it?",
    a: "Yes. Both can link your app to GitHub in a couple of minutes, then BreachFlag scans it like any other repository. We walk you through it when you sign in.",
  },
  {
    q: "Can I cancel any time?",
    a: "Yes. Monitoring is a monthly or yearly subscription you can cancel from Settings.",
  },
];

export default function Home() {
  return (
    <main className="flex-1 font-sans">
      <section>
        <SiteNav />
        <div className={`${CONTAINER} pb-8 sm:pb-12`}>

          <div className="pt-6 lg:pt-14">
            <Suspense fallback={null}>
              <CliWelcome />
            </Suspense>
          </div>
          {/* The graphic runs from the top of the headline's capital letters to the bottom of the quick check card. */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:items-stretch lg:gap-16 xl:gap-20">
            <div className="min-w-0">
              <h1 className="text-[1.75rem] leading-[1.06] font-semibold tracking-tight text-white [text-box:trim-start_cap_alphabetic] min-[375px]:text-[1.85rem] min-[390px]:text-[1.92rem] min-[414px]:text-[2.05rem] min-[430px]:text-[2.12rem] sm:text-[3rem] md:text-[3.65rem] lg:text-[2.25rem] xl:text-[2.9rem]">
                <span className="block whitespace-nowrap">Security and compliance</span>
                <span className="block whitespace-nowrap">
                  <span className="text-red-500">monitoring</span> for
                </span>
                <span className="block whitespace-nowrap">your software.</span>
              </h1>
              <p className="mt-3 max-w-[36rem] text-lg leading-snug text-zinc-300 sm:text-xl lg:text-lg xl:text-xl">
                Uncover and fix vulnerabilities the moment they appear.
              </p>
              <div className="mt-9 max-w-[34rem] rounded-2xl border border-red-600/70 bg-zinc-950/80 p-5 shadow-[0_0_48px_-14px_rgba(220,38,38,0.6)] sm:mt-12 sm:p-6">
                <h2 className="text-xs font-semibold tracking-widest text-red-500 uppercase">Always-on monitoring</h2>
                <p className="mt-1.5 text-base leading-snug text-zinc-200 sm:text-lg">
                  Every check, live app tests and alerts on every change.
                </p>
                <div className="mt-4">
                  <GitHubButton full />
                </div>
                <p className="mt-3 text-sm text-zinc-400">
                  Built in Lovable or Base44?{" "}
                  <Link href="/login?guide=open" className="font-medium text-zinc-100 underline decoration-red-600 decoration-2 underline-offset-4 hover:decoration-white">
                    Set up in 3 steps &rarr;
                  </Link>
                </p>
                <p className="mt-4 border-t border-white/10 pt-3 text-sm text-zinc-100">
                  From{" "}
                  <Suspense fallback="£4.99">
                    <FromPrice />
                  </Suspense>
                  /month <span className="text-zinc-500">&middot; Read-only access</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  By continuing you accept our{" "}
                  <Link href="/terms" className="text-red-500 underline decoration-red-500 underline-offset-2 hover:text-red-400">
                    Terms
                  </Link>{" "}
                  and confirm you&apos;ve read our{" "}
                  <Link href="/privacy" className="text-red-500 underline decoration-red-500 underline-offset-2 hover:text-red-400">
                    Privacy notice
                  </Link>
                  .
                </p>
              </div>
              <div className="mt-7 max-w-[34rem]">
                <div className="flex flex-wrap items-baseline gap-x-2.5">
                  <h2 className={OPTION_LABEL}>Free scan</h2>
                  <span className="text-xs text-zinc-500">Instant, no sign-up</span>
                </div>
                <div className="mt-1">
                  <QuickCheck />
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <HeroScan />
            </div>
          </div>
        </div>
      </section>

      <section id="everything">
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={H2}>Everything BreachFlag does</h2>
          <div className="mt-6 grid gap-x-8 gap-y-7 sm:mt-10 sm:grid-cols-2 sm:gap-y-8 lg:grid-cols-4">
            {CAPABILITIES.map((g) => (
              <div key={g.group}>
                <h3 className="border-b border-red-600/60 pb-2 text-sm font-semibold uppercase tracking-wide text-zinc-300">{g.group}</h3>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-1">
                  {g.items.map((c) => (
                    <li key={c.title}>
                      <p className="text-sm font-semibold sm:text-base">{c.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">{c.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="live-test">
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-16">
            <div>
              <h2 className={H2}>Find out what strangers can see</h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-zinc-600 sm:mt-4 sm:text-lg dark:text-zinc-400">
                BreachFlag tests your live app as a logged-out visitor, with the same public key your site
                gives everyone. If your users&rsquo; data is exposed, you find out first, with proof and the fix.
              </p>
              <ul className="mt-6 space-y-4 sm:mt-8">
                {LIVE_OUTCOMES.map((o) => (
                  <li key={o.title} className="flex gap-3">
                    <span aria-hidden="true" className="beacon mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                    <div>
                      <h3 className="font-semibold">{o.title}</h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-zinc-400 sm:text-base">{o.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <figure className="scan-sweep glass rounded-2xl p-4 sm:p-6" aria-label="Example live test result">
              <figcaption className="flex items-center justify-between gap-3 text-xs text-zinc-500">
                <span>Live test, logged out</span>
                <span>Example</span>
              </figcaption>
              <p className="mt-4 flex items-start gap-2 font-semibold sm:text-lg">
                <span aria-hidden="true" className="mt-0.5 text-red-500">&#9873;</span>
                Anyone can read email addresses and phone numbers from your database
              </p>
              <p className="mt-1 text-xs text-red-500">High / Security</p>
              <dl className="mt-4 divide-y divide-white/10 rounded-lg text-xs glass-inset sm:text-sm">
                {[
                  ["profiles", "1,240 rows", "emails, phones"],
                  ["messages", "8,912 rows", "messages"],
                  ["products", "36 rows", "no personal data"],
                ].map(([table, rows, what]) => (
                  <div key={table} className="flex items-center justify-between gap-3 px-3 py-2">
                    <dt className="font-mono text-zinc-200">{table}</dt>
                    <dd className="text-right text-zinc-400">
                      {rows} <span className="text-zinc-600">&middot;</span> {what}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                We count rows and never download them. Then you get one prompt that locks the tables down,
                and the next test confirms it.
              </p>
            </figure>
          </div>
        </div>
      </section>

      <section id="what-we-check">
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={`max-w-2xl ${H2}`}>{CATALOG.length}-point checks</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600 sm:mt-4 sm:text-lg dark:text-zinc-400">
            Every scan runs every check that applies to your app, and each one
            ends with a clear result and the reason.
          </p>
          <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 lg:grid-cols-2">
            {PILLARS.map((pillar) => (
              <div key={pillar.id} className="glass rounded-2xl p-5 sm:p-8">
                <h3 className="flex items-baseline justify-between gap-4">
                  <span className="text-xl font-semibold sm:text-2xl">{pillar.name}</span>
                  <span className="text-zinc-500">{pillar.count} checks</span>
                </h3>
                <p className="mt-2 text-zinc-600 dark:text-zinc-400">{pillar.blurb}</p>
                <ul className="mt-4 space-y-1.5 text-sm sm:mt-5 sm:space-y-2 sm:text-base">
                  {EXAMPLES[pillar.id].map((item, i) => (
                    <li key={item} className={`flex gap-2.5 leading-snug ${i > 3 ? "max-sm:hidden" : ""}`}>
                      <span aria-hidden="true" className="beacon mt-[0.5rem] h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                      {item}
                    </li>
                  ))}
                </ul>
                <dl className="mt-6 hidden grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid">
                  {AREAS.filter((a) => a.pillar === pillar.id).map((area) => {
                    const n = CATALOG.filter((c) => c.id.startsWith(`${area.prefix}-`)).length;
                    return n ? (
                      <div key={area.prefix} className="flex justify-between gap-3 border-b border-zinc-200 py-1 dark:border-zinc-800">
                        <dt className="text-zinc-600 dark:text-zinc-400">{area.name}</dt>
                        <dd className="tabular-nums text-zinc-500">{n}</dd>
                      </div>
                    ) : null;
                  })}
                </dl>
              </div>
            ))}
          </div>
          <p className="mt-6 sm:mt-10">
            <Link
              href="/checks"
              className="text-base font-medium underline decoration-red-600 decoration-2 underline-offset-[6px] hover:decoration-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:hover:decoration-white"
            >
              See all {CATALOG.length} checks
            </Link>
            <span className="px-3 text-zinc-600" aria-hidden="true">
              ·
            </span>
            <Link
              href="/sample-report"
              className="text-base font-medium underline decoration-red-600 decoration-2 underline-offset-[6px] hover:decoration-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:hover:decoration-white"
            >
              See a sample report
            </Link>
          </p>
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={H2}>How it works</h2>
          <ol className="mt-6 grid gap-5 sm:mt-10 md:grid-cols-3 md:gap-10">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4 md:block">
                <span
                  aria-hidden="true"
                  className="step-glow flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-600/70 text-sm font-semibold text-red-500 md:h-10 md:w-10 md:text-lg"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-base font-semibold md:mt-5 md:text-xl">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-600 md:mt-2 md:text-base dark:text-zinc-400">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-2xl text-sm text-zinc-500 sm:mt-10 sm:text-base">
            Built in Lovable or Base44?{" "}
            <Link href="/login?guide=open" className="underline underline-offset-4 hover:text-zinc-300">
              Link it to GitHub in 3 steps
            </Link>
          </p>
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} py-12 sm:py-24`}>
        {/* The chat runs from the top of the heading to the end of step 3. */}
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-stretch lg:gap-16">
          <div className="min-w-0">
            <h2 className={`${H2} [text-box:trim-start_cap_alphabetic]`}>Use BreachFlag inside your coding agent</h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-zinc-600 sm:mt-5 sm:text-lg dark:text-zinc-400">
              BreachFlag has an MCP server. MCP is the standard way coding agents like Claude Code
              and Cursor plug into other tools. Add it once, and you can ask your agent about your
              BreachFlag results and have it fix issues, without leaving your editor.
            </p>
            <ol className="mt-6 space-y-4 sm:mt-9 sm:space-y-6">
              {MCP_STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="step-glow flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-600/70 text-sm font-semibold text-red-500"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400 sm:text-base">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {/* On wide screens the chat fills the height of the text beside it, never more. */}
          <div className="relative hidden min-w-0 sm:block lg:min-h-0">
            <div className="h-full lg:absolute lg:inset-0">
              <AgentChat />
            </div>
          </div>
        </div>
        <McpSetup />
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={`max-w-2xl ${H2}`}>Your app changes every day. So do the risks.</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600 sm:mt-4 sm:text-lg dark:text-zinc-400">
            A one-off check only covers today. Monitoring checks again whenever
            something changes, and tells you only when there&rsquo;s something new.
          </p>
          <div className="mt-6 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {WHY_ONGOING.map((w) => (
              <div key={w.title} className="glass rounded-2xl p-4 sm:p-6">
                <h3 className="font-semibold">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <RecentRuleChanges />
      </Suspense>

      <section id="faq" className="scroll-mt-8">
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={`max-w-2xl ${H2}`}>Questions</h2>
          <div className="mt-6 max-w-3xl divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-medium sm:text-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden="true" className="shrink-0 text-xl text-zinc-500 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-8">
        <div className={`${CONTAINER} py-12 sm:py-24`}>
          <h2 className={`max-w-2xl ${H2}`}>Pricing</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600 sm:mt-4 sm:text-lg dark:text-zinc-400">
            Start with the free quick check. Monitoring runs every check on
            your apps and keeps watching them, on one subscription.
          </p>
          <Suspense fallback={<PricingCards initial="gbp" />}>
            <Pricing />
          </Suspense>
          <p className="mt-6 text-sm text-zinc-500">
            Prices include VAT where it applies. Full details are in the{" "}
            <Link href="/terms" className="underline underline-offset-4 hover:text-zinc-300">
              terms
            </Link>
            .
          </p>
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} flex flex-col items-start gap-8 py-20 sm:flex-row sm:items-center sm:justify-between`}>
          <h2 className={`max-w-xl ${H2}`}>Find the problems before a regulator, or an attacker, does.</h2>
          <div>
            <GitHubButton />
            <TermsNote className="mt-3" />
          </div>
        </div>
      </section>
    </main>
  );
}
