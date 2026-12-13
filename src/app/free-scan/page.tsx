import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CONTAINER } from "@/components/container";
import { SiteNav } from "@/components/site-nav";
import { FreeScanTabs } from "@/components/landing/free-scan-tabs";
import { FromPrice, Pricing, PricingCards } from "@/components/landing/pricing";
import { CATALOG } from "@/lib/catalog";
import { scanMyApp } from "../login/actions";

export const metadata: Metadata = {
  title: "Free security scan for your app | BreachFlag",
  description:
    "Check your app's code for leaked keys, open databases and privacy gaps in under a minute. Free, no sign-up. Works with Claude Code, Cursor, Lovable and Base44.",
};

// The page ads and posts point to: the free scan first, then what Monitoring
// adds, so people who try it free know what the paid plan is for.

const H2 = "text-3xl leading-tight font-semibold tracking-tight sm:text-4xl";
const LEAD = "mt-3 max-w-2xl text-base leading-relaxed text-zinc-400 sm:mt-4 sm:text-lg";

const FINDS = [
  { title: "Leaked keys", text: "API keys and passwords sitting in your code where anyone could find them." },
  { title: "Open databases", text: "Database rules that let strangers read your users' data." },
  { title: "Privacy gaps", text: "Trackers without consent, missing privacy policy details and more." },
  { title: "Surprise bills", text: "AI and payment endpoints anyone could run up costs on." },
];

// Free scan vs Monitoring, row by row.
const COMPARE: [string, string, string][] = [
  ["What's checked", "Your code, once", "Your code, every change, every day"],
  ["Live app stranger test", "No", "Database, files and Firebase, as a logged-out visitor"],
  ["Git history", "No", "Old keys still sitting in past commits"],
  ["Privacy policy and terms", "No", "AI review against what your app really does"],
  ["Cookies and trackers", "From the code", "What really loads on your live site"],
  ["Alerts", "No", "Phone, Slack, Discord or Claude Code"],
  ["Checks", "Code checks", `All ${CATALOG.length}`],
];

const FAQ = [
  {
    q: "Is it really free?",
    a: "Yes. No sign-up and no card for the scan in your coding agent or terminal. Lovable and Base44 builders sign in with GitHub to run it, still free.",
  },
  {
    q: "Does my code leave my computer?",
    a: "Not with npx breachflag: it runs on your computer. Your results page holds issue titles, file paths and short redacted snippets, never your code or a secret. If you run the free scan from your dashboard, we read your code from GitHub and delete our copy straight after.",
  },
  {
    q: "What does the free scan miss?",
    a: "Anything outside your code: what strangers can see in your live app, keys in your Git history, the AI review of your policies, and new issues after you ship. That's what Monitoring adds.",
  },
  {
    q: "Will it change my code?",
    a: "Never. It only reads. Fixes come as a prompt you choose to give your AI builder.",
  },
];

function NodeHelp() {
  return (
    <details className="group rounded-xl p-5 glass" id="node">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 [&::-webkit-details-marker]:hidden">
        Don&apos;t have Node.js? Set it up in 2 minutes
        <span aria-hidden="true" className="text-xl text-zinc-500 transition-transform group-open:rotate-45">+</span>
      </summary>
      <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-zinc-300">
        <li>
          <strong className="text-white">Check if you have it.</strong> In a terminal, run{" "}
          <code className="rounded bg-zinc-900 px-1.5 text-zinc-200">node -v</code>. Version 18 or newer is all you need.
        </li>
        <li>
          <strong className="text-white">Easiest: ask your agent.</strong> In Claude Code or Cursor, say &ldquo;install Node.js for
          me&rdquo;.
        </li>
        <li>
          <strong className="text-white">Or install it yourself.</strong> Download the version marked LTS from{" "}
          <a href="https://nodejs.org" target="_blank" rel="noopener noreferrer" className="text-white underline decoration-red-600 underline-offset-4">
            nodejs.org
          </a>{" "}
          and run the installer for Mac or Windows.
        </li>
        <li>
          <strong className="text-white">Close and reopen your terminal or agent,</strong> then run the free scan.
        </li>
      </ol>
    </details>
  );
}

export default function FreeScanPage() {
  return (
    <main className="flex-1 font-sans">
      <SiteNav />

      <section>
        <div className={`${CONTAINER} pt-8 pb-12 sm:pt-14 sm:pb-20`}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-16 lg:gap-y-0">
            <div className="lg:col-start-1 lg:row-start-1">
              <h1 className="text-[2.4rem] leading-[1.05] font-semibold tracking-tight sm:text-6xl lg:text-[3.4rem]">
                <span className="text-red-500">Free</span> security scan for your app
              </h1>
              <p className="mt-4 max-w-xl text-lg leading-snug text-zinc-300 sm:text-xl">
                See what&apos;s wrong in your code in under a minute, with one prompt that fixes it. No sign-up.
              </p>
            </div>
            <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <FreeScanTabs />
              <NodeHelp />
            </div>
            <div className="lg:col-start-1 lg:row-start-2">
              <ul className="grid grid-cols-2 lg:mt-8 gap-x-6 gap-y-4">
                {FINDS.map((f) => (
                  <li key={f.title} className="flex gap-2.5">
                    <span aria-hidden="true" className="beacon mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                    <div>
                      <p className="text-sm font-semibold sm:text-base">{f.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">{f.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-8 text-sm text-zinc-500">
                <Link href="/r/demo" className="text-zinc-200 underline decoration-red-600 decoration-2 underline-offset-4 hover:decoration-white">
                  See an example results page
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} py-12 sm:py-20`}>
          <h2 className={H2}>
            The free scan checks your code. <span className="text-red-500">Monitoring</span> watches everything.
          </h2>
          <p className={LEAD}>
            Your code is only part of the picture. Most of what gets apps hacked or fined happens on the live app,
            and after you ship.
          </p>
          <div className="mt-8 overflow-hidden rounded-2xl glass">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-zinc-500">
                  <th className="px-4 py-3 font-normal sm:px-6"> </th>
                  <th className="px-3 py-3 font-semibold text-zinc-300 sm:px-6">Free scan</th>
                  <th className="px-3 py-3 font-semibold text-red-500 sm:px-6">Monitoring</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {COMPARE.map(([what, free, paid]) => (
                  <tr key={what}>
                    <th scope="row" className="px-4 py-3 align-top font-medium text-zinc-200 sm:px-6">{what}</th>
                    <td className={`px-3 py-3 align-top sm:px-6 ${free === "No" ? "text-zinc-600" : "text-zinc-400"}`}>{free}</td>
                    <td className="px-3 py-3 align-top text-zinc-100 sm:px-6">{paid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <form action={scanMyApp}>
              <button
                type="submit"
                className="rounded-lg bg-white px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Connect my GitHub
              </button>
            </form>
            <p className="text-sm text-zinc-400">
              Always-on monitoring from{" "}
              <Suspense fallback="£4.99">
                <FromPrice />
              </Suspense>
              /month.{" "}
              <Link href="/how-it-works" className="text-zinc-200 underline underline-offset-4 hover:text-white">
                How it works
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section>
        <div className={`${CONTAINER} py-12 sm:py-20`}>
          <h2 className={H2}>Questions</h2>
          <div className="mt-6 max-w-3xl divide-y divide-zinc-800 border-y border-zinc-800">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-medium sm:text-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden="true" className="shrink-0 text-xl text-zinc-500 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-zinc-400">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-8">
        <div className={`${CONTAINER} py-12 sm:py-20`}>
          <h2 className={H2}>Pricing</h2>
          <p className={LEAD}>The free scan stays free. Monitoring is one simple plan.</p>
          <div className="mt-8">
            <Suspense fallback={<PricingCards initial="gbp" />}>
              <Pricing />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
