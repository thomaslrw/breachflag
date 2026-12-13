"use client";

import { useEffect, useRef, useState } from "react";

type Builder = "lovable" | "base44";

const STEP_TWO: Record<Builder, { body: string; note?: string; docs: string }> = {
  lovable: {
    body: "Open your project in Lovable and click Connect GitHub, then authorise the Lovable GitHub App. Lovable creates a private repo and keeps it in sync every time you make a change.",
    docs: "https://docs.lovable.dev/integrations/github",
  },
  base44: {
    body: "Open your app in Base44, go to the Code tab and click GitHub, then follow the prompts. Base44 keeps the repo in sync from then on.",
    note: "GitHub sync needs the Base44 Builder plan or higher, and Base44 says the connection can't be undone once it's set up.",
    docs: "https://docs.base44.com/developers/app-code/local-development/github",
  },
};

export function SetupGuide({
  children,
  defaultOpen = false,
}: {
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [builder, setBuilder] = useState<Builder>("lovable");
  const step = STEP_TWO[builder];
  const ref = useRef<HTMLDivElement>(null);

  // The landing page links here with ?guide=open, so bring the open guide into view.
  useEffect(() => {
    if (defaultOpen) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [defaultOpen]);

  return (
    <div ref={ref} className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="setup-guide"
        className="flex w-full items-center justify-center rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        Built in Lovable or Base44? Set up in 3 steps
      </button>

      {open && (
        <div
          id="setup-guide"
          className="mt-3 rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800"
        >
          <div role="tablist" aria-label="Where you built your app" className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
            {(["lovable", "base44"] as const).map((b) => (
              <button
                key={b}
                type="button"
                role="tab"
                aria-selected={builder === b}
                onClick={() => setBuilder(b)}
                className={`flex-1 rounded-md px-3 py-1.5 font-medium ${
                  builder === b
                    ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {b === "lovable" ? "Lovable" : "Base44"}
              </button>
            ))}
          </div>

          <ol className="mt-4 space-y-4">
            <li>
              <p className="font-medium">1. Get a GitHub account</p>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                It&apos;s free and takes a minute. Skip this if you already have one.{" "}
                <a
                  href="https://github.com/signup"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-zinc-900 dark:hover:text-white"
                >
                  Create an account
                </a>
              </p>
            </li>
            <li>
              <p className="font-medium">2. Connect your app to GitHub</p>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">{step.body}</p>
              {step.note && (
                <p className="mt-2 text-xs text-zinc-500">{step.note}</p>
              )}
              <a
                href={step.docs}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-xs text-zinc-500 underline hover:text-zinc-900 dark:hover:text-white"
              >
                {builder === "lovable" ? "Lovable" : "Base44"}&apos;s guide
              </a>
            </li>
            <li>
              <p className="font-medium">3. Sign in to BreachFlag</p>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                Sign in with the same GitHub account, then pick your app&apos;s
                repo and we&apos;ll scan it.
              </p>
            </li>
          </ol>

          <div className="mt-4">{children}</div>
        </div>
      )}
    </div>
  );
}
