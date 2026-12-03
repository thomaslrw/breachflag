"use client";

import { Analytics } from "@vercel/analytics/next";

// Cookieless page counts (Vercel Web Analytics). Signed-in pages are left out:
// their addresses contain GitHub usernames and repository names. Free check
// results pages are counted as /r/results, so their private links aren't sent.
const PRIVATE = /^\/(dashboard|auth|login)(\/|$)/;

export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        if (PRIVATE.test(url.pathname)) return null;
        url.search = "";
        // Free check results pages: the id in the address is private.
        if (/^\/r\/(?!demo$)[^/]+$/.test(url.pathname)) url.pathname = "/r/results";
        return { ...event, url: url.toString() };
      }}
    />
  );
}
