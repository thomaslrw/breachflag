"use client";

// "Try a quick check first": the free `npx breachflag` check, as a line people
// paste into Claude, Cursor or any AI coding assistant, or run themselves.
// The box shows "[my app]" as a placeholder; the copied text says "my app",
// which works as it is when pasted in the app's own project.
import { useState } from "react";
import posthog from "posthog-js";

const PROMPT = "Run npx breachflag on my app";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          if (posthog.__loaded) posthog.capture("quick_check_prompt_copied");
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          // Clipboard blocked: the text is on screen to copy by hand.
        }
      }}
      aria-label={label}
      className="shrink-0 rounded-md px-2.5 py-1 text-xs text-zinc-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 glass-button"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function QuickCheck() {
  return (
    <div>
      <p className="whitespace-nowrap text-sm text-zinc-400">
        Paste into your coding agent{" "}
        <span className="text-xs text-zinc-500">
          (needs{" "}
          <a
            href="https://nodejs.org"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-white"
          >
            Node.js
          </a>
          )
        </span>
      </p>
      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-black px-3 py-2.5">
        <code className="text-[12px] text-zinc-100 sm:text-[13px]">
          Run npx breachflag on <span className="text-red-400">[my app]</span>
        </code>
        <CopyButton text={PROMPT} label="Copy the prompt" />
      </div>
    </div>
  );
}
