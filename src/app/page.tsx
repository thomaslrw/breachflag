import Link from "next/link";
import { CONTAINER } from "@/components/container";
import { Suspense } from "react";
import { CliWelcome } from "@/components/cli-welcome";
import { QuickCheck } from "@/components/landing/quick-check";
import { HeroScan } from "@/components/landing/hero-scan";
import { FromPrice, Pricing, PricingCards } from "@/components/landing/pricing";
import { SiteNav } from "@/components/site-nav";
import { EverythingSection, FaqSection, FinalCta, GitHubButton, H2, HowItWorksSection, LiveTestSection } from "@/components/landing/sections";

// Black, white and greys, with red kept for high-severity issues and small accents.

const OPTION_LABEL = "text-base font-semibold text-zinc-900 dark:text-zinc-100";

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
    a: "Yes. Both can link your app to GitHub in a couple of minutes, then BreachFlag monitors it like any other repository. We walk you through it when you sign in.",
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
                <p className="mt-2.5 text-xs text-zinc-500">
                  New to this, or on Lovable or Base44?{" "}
                  <Link href="/free-scan" className="text-zinc-300 underline underline-offset-2 hover:text-white">
                    Step-by-step free scan guide
                  </Link>
                </p>
              </div>
            </div>
            <div className="min-w-0">
              <HeroScan />
            </div>
          </div>
        </div>
      </section>

      <LiveTestSection />
      <EverythingSection />
      <HowItWorksSection />
      <FaqSection items={FAQ} />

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

      <FinalCta />
    </main>
  );
}
