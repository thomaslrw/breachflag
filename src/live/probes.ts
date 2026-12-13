import { resolveMx, resolveTxt } from "node:dns/promises";
import { safeFetch } from "@/lib/url-safety";
import type { Finding } from "@/scanner/types";
import { SHARED_HOSTS } from "./vendors";

// Checks done with plain HTTP requests and DNS, no browser needed.

export type ProbeOptions = { allowPrivate?: boolean };

async function get(url: string, opts: ProbeOptions, init: RequestInit = {}) {
  try {
    const res = await safeFetch(url, { ...init, allowPrivate: opts.allowPrivate, timeoutMs: 8000 });
    const text = res.status === 200 ? (await res.text()).slice(0, 200_000) : "";
    return { res, text };
  } catch {
    return null;
  }
}

/** HTTPS, security headers, CORS, exposed files and security.txt. */
export async function headerAndFileProbes(site: URL, opts: ProbeOptions): Promise<Finding[]> {
  const findings: Finding[] = [];
  const home = await get(site.href, opts);
  if (!home) return findings;
  const h = home.res.headers;
  const isHttps = site.protocol === "https:";

  // SEC-09: HTTPS, redirect from http, HSTS.
  const problems: string[] = [];
  if (!isHttps) problems.push("the site is served over plain http");
  else {
    const plain = await get(`http://${site.host}/`, opts, { redirect: "manual" });
    if (plain && plain.res.status === 200) problems.push("http:// pages load without redirecting to https://");
    if (!h.get("strict-transport-security")) problems.push("no Strict-Transport-Security header");
  }
  if (/<(script|img|iframe|link)[^>]+(src|href)=["']http:\/\//i.test(home.text)) problems.push("some files load over plain http (mixed content)");
  if (problems.length > 0) {
    findings.push({
      checkId: "SEC-09",
      severity: isHttps ? "med" : "high",
      title: "HTTPS isn't fully enforced",
      detail: `On your live site, ${problems.join("; ")}. Without these, logins and personal data can be intercepted on public Wi-Fi.`,
      fix: "Redirect every http:// request to https://, and send Strict-Transport-Security: max-age=31536000; includeSubDomains. Most hosts have a setting for both.",
      file: site.href,
    });
  }

  // SEC-10: security headers.
  const csp = h.get("content-security-policy") ?? "";
  const missing: string[] = [];
  if (!csp) missing.push("Content-Security-Policy");
  if (!h.get("x-frame-options") && !/frame-ancestors/i.test(csp)) missing.push("X-Frame-Options (or frame-ancestors)");
  if (!/nosniff/i.test(h.get("x-content-type-options") ?? "")) missing.push("X-Content-Type-Options");
  if (!h.get("referrer-policy")) missing.push("Referrer-Policy");
  if (missing.length >= 2) {
    findings.push({
      checkId: "SEC-10",
      severity: "med",
      title: `${missing.length} security headers missing`,
      detail: `Your site doesn't send ${missing.join(", ")}. These stop other sites framing yours to trick users, and limit the damage if a script is injected.`,
      fix: "Add the headers in your host's config (vercel.json, netlify.toml, _headers) or your framework's headers setting. Start with X-Frame-Options: DENY, X-Content-Type-Options: nosniff and Referrer-Policy: strict-origin-when-cross-origin.",
      file: site.href,
    });
  }

  // ABU-08: framing protection on its own.
  if (!h.get("x-frame-options") && !/frame-ancestors/i.test(csp)) {
    findings.push({
      checkId: "ABU-08",
      severity: "low",
      title: "Your pages can be framed by other sites",
      detail: "Without X-Frame-Options or a frame-ancestors rule, another site can load yours invisibly and trick visitors into clicking buttons (clickjacking).",
      fix: "Send X-Frame-Options: DENY, or Content-Security-Policy: frame-ancestors 'self'.",
      file: site.href,
    });
  }

  // SEC-12: CORS that lets any site make signed-in requests.
  const evil = "https://evil.example";
  for (const path of ["/", "/api", "/api/me", "/api/user"]) {
    const r = await get(new URL(path, site).href, opts, { headers: { Origin: evil } });
    if (!r) continue;
    const allow = r.res.headers.get("access-control-allow-origin");
    const creds = r.res.headers.get("access-control-allow-credentials");
    if (allow === evil && creds === "true") {
      findings.push({
        checkId: "SEC-12",
        severity: "med",
        title: "Any website can make signed-in requests to your API",
        detail: `${path} copies whatever site asks into Access-Control-Allow-Origin and allows credentials. A malicious page could read a signed-in user's data from your API.`,
        fix: "Only allow your own domains in CORS, never echo the Origin header back, and don't combine a wildcard with credentials.",
        file: new URL(path, site).href,
      });
      break;
    }
  }

  // SEC-14: files that should never be public.
  const exposed: string[] = [];
  const checks: [string, RegExp][] = [
    ["/.env", /^\s*[A-Z][A-Z0-9_]*\s*=/m],
    ["/.env.local", /^\s*[A-Z][A-Z0-9_]*\s*=/m],
    ["/.env.production", /^\s*[A-Z][A-Z0-9_]*\s*=/m],
    ["/.git/config", /\[core\]/],
    ["/.DS_Store", /Bud1/],
  ];
  for (const [path, looksReal] of checks) {
    const r = await get(new URL(path, site).href, opts);
    if (r && r.res.status === 200 && looksReal.test(r.text) && !/<html/i.test(r.text.slice(0, 500))) exposed.push(path);
  }
  if (exposed.length > 0) {
    findings.push({
      checkId: "SEC-14",
      severity: "high",
      title: `${exposed.join(", ")} can be downloaded by anyone`,
      detail:
        "Files that hold secrets or your source code history are public on your live site. Attackers scan for these constantly.",
      fix: "Remove them from the published folder now, block dotfiles in your host's settings, and revoke every key that was in them.",
      file: new URL(exposed[0], site).href,
    });
  }

  // SEC-28: security.txt.
  const sec = await get(new URL("/.well-known/security.txt", site).href, opts);
  if (!sec || sec.res.status !== 200 || !/^contact:/im.test(sec.text)) {
    findings.push({
      checkId: "SEC-28",
      severity: "low",
      title: "No security contact (security.txt)",
      detail: "There's no /.well-known/security.txt, so people who find a security problem don't know how to tell you privately.",
      fix: 'Add public/.well-known/security.txt containing "Contact: mailto:you@yourdomain.com" and "Expires:" with a date within a year.',
      file: new URL("/.well-known/security.txt", site).href,
    });
  }

  return findings;
}

/** Source maps for the site's own scripts that anyone can download. */
export async function sourceMapProbe(scriptUrls: string[], opts: ProbeOptions): Promise<Finding[]> {
  for (const src of scriptUrls.slice(0, 5)) {
    const r = await get(`${src}.map`, opts);
    if (r && r.res.status === 200 && /"sources"\s*:/.test(r.text.slice(0, 2000))) {
      return [
        {
          checkId: "SEC-15",
          severity: "med",
          title: "Source maps are public on your live site",
          detail:
            "Source maps let anyone rebuild your original front-end code, including comments and file structure, which makes finding weaknesses much easier.",
          fix: "Turn off production source maps (productionBrowserSourceMaps: false in Next.js, build.sourcemap: false in Vite), or upload them privately to your error tracker instead.",
          file: `${src}.map`,
        },
      ];
    }
  }
  return [];
}

// Column names that mean a table holds personal or sensitive data, with the
// plain words we use in the result ("email addresses", not "email").
const SENSITIVE: [RegExp, string][] = [
  [/e_?mail/i, "email addresses"],
  [/phone|mobile/i, "phone numbers"],
  [/^(full_?name|first_?name|last_?name|name|display_?name)$/i, "names"],
  [/address|postcode|zip/i, "home addresses"],
  [/birth|^dob$/i, "dates of birth"],
  [/password|pass_?hash/i, "passwords"],
  [/token|secret|api_?key/i, "keys and tokens"],
  [/card|iban|account_number|sort_?code/i, "payment details"],
  [/ip_?address/i, "IP addresses"],
  [/message|content|body|note/i, "messages"],
];

/** Plain-word labels for the sensitive columns in a table, from the database's own description of it. */
export function sensitiveLabels(columns: string[]): string[] {
  const out: string[] = [];
  for (const [re, label] of SENSITIVE) if (columns.some((c) => re.test(c)) && !out.includes(label)) out.push(label);
  return out;
}

/** Writes "a, b and c". */
function listWords(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The Supabase address and public key a site sends to every visitor, if it uses Supabase. */
export function supabaseCredentials(bundles: string[]): { url: string; key: string } | null {
  const all = bundles.join("\n");
  const url = /https:\/\/[a-z0-9]{20}\.supabase\.co/.exec(all)?.[0];
  const key =
    /\bsb_publishable_[A-Za-z0-9_-]{20,}/.exec(all)?.[0] ??
    [...all.matchAll(/\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)].find((m) => {
      try {
        return JSON.parse(Buffer.from(m[1], "base64url").toString()).role === "anon";
      } catch {
        return false;
      }
    })?.[0];
  return url && key ? { url, key } : null;
}

function supabaseHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  return headers;
}

/**
 * SEC-01: tables readable with the public Supabase key. This is the test a
 * stranger could run: it uses only the key the site sends to every visitor,
 * and asks only for a row count (HEAD with Prefer: count=exact), so no
 * customer data is ever downloaded. Tables come from the database's own list
 * and, when that's closed, from the table names in the repository's SQL.
 */
export async function supabaseProbe(
  bundles: string[],
  opts: ProbeOptions,
  tableHints: string[] = [],
): Promise<{ findings: Finding[]; ran: boolean }> {
  const creds = supabaseCredentials(bundles);
  if (!creds) return { findings: [], ran: false };
  const { url, key } = creds;

  const headers = supabaseHeaders(key);

  // The database's own list of tables and their columns, when it shares it.
  const columns = new Map<string, string[]>();
  const spec = await get(`${url}/rest/v1/`, opts, { headers });
  if (spec && spec.res.status === 200) {
    try {
      const json = JSON.parse(spec.text) as {
        paths?: Record<string, unknown>;
        definitions?: Record<string, { properties?: Record<string, unknown> }>;
      };
      for (const p of Object.keys(json.paths ?? {})) {
        const t = p.replace(/^\//, "");
        if (t && !t.startsWith("rpc/")) columns.set(t, Object.keys(json.definitions?.[t]?.properties ?? {}));
      }
    } catch {
      // fall back to the repository's table names
    }
  }
  for (const t of tableHints) if (/^[a-z_]\w*$/i.test(t) && !columns.has(t)) columns.set(t, []);
  if (columns.size === 0) return { findings: [], ran: Boolean(spec) };
  const tables = [...columns.keys()].slice(0, 50);

  const open: { table: string; rows: number; labels: string[] }[] = [];
  for (const table of tables) {
    try {
      const res = await safeFetch(`${url}/rest/v1/${encodeURIComponent(table)}?select=*`, {
        method: "HEAD",
        headers: { ...headers, Prefer: "count=exact", Range: "0-0" },
        allowPrivate: opts.allowPrivate,
        timeoutMs: 8000,
      });
      const total = Number(/\/(\d+)$/.exec(res.headers.get("content-range") ?? "")?.[1] ?? 0);
      if (res.ok && total > 0) open.push({ table, rows: total, labels: sensitiveLabels(columns.get(table) ?? []) });
    } catch {
      // unreachable table: treat as protected
    }
  }
  if (open.length === 0) return { findings: [], ran: true };

  // Lead with what a stranger can see: personal data first, biggest tables first.
  open.sort((a, b) => b.labels.length - a.labels.length || b.rows - a.rows);
  const labels = [...new Set(open.flatMap((o) => o.labels))];
  const rows = open.reduce((n, o) => n + o.rows, 0).toLocaleString("en-GB");
  const title = labels.length
    ? `Anyone can read ${listWords(labels.slice(0, 3))} from your database`
    : `${open.length} database table${open.length === 1 ? "" : "s"} readable by anyone`;
  return {
    ran: true,
    findings: [
      {
        checkId: "SEC-01",
        severity: "high",
        title,
        detail: `We tested your live app as a logged-out stranger, using only the public key your site sends to every visitor, and could read ${rows} row${rows === "1" ? "" : "s"}: ${open
          .slice(0, 8)
          .map((o) => `${o.table} (${o.rows.toLocaleString("en-GB")} row${o.rows === 1 ? "" : "s"}${o.labels.length ? `, with ${listWords(o.labels)}` : ""})`)
          .join("; ")}. We only counted rows and didn't download any data, but anyone else could.`,
        fix: "In Supabase, turn on row level security for each of these tables and add policies so people can only read their own rows. Tables meant to be public (like a product list) are fine once you've confirmed that.",
        file: `${url}/rest/v1/`,
      },
    ],
  };
}

/** Distinct matches of a pattern's first group, in order. */
function names(all: string, re: RegExp, limit = 20): string[] {
  return [...new Set([...all.matchAll(re)].map((m) => m[1]))].slice(0, limit);
}

/**
 * SEC-13: file storage a stranger can list. Bucket names come from the site's
 * own code (storage.from("avatars")) and the bucket list, if it's open. We ask
 * for a list of at most 100 file names: never a file's contents, never a write.
 */
export async function supabaseStorageProbe(bundles: string[], opts: ProbeOptions): Promise<{ findings: Finding[]; ran: boolean }> {
  const creds = supabaseCredentials(bundles);
  if (!creds) return { findings: [], ran: false };
  const headers = supabaseHeaders(creds.key);
  const buckets = new Set(names(bundles.join("\n"), /storage\s*\.from\(\s*["'`]([A-Za-z0-9_.-]{1,63})["'`]\s*\)/g));
  const listed = await get(`${creds.url}/storage/v1/bucket`, opts, { headers });
  if (listed?.res.status === 200) {
    try {
      for (const b of JSON.parse(listed.text) as { id?: string; name?: string }[]) if (b.name ?? b.id) buckets.add(String(b.name ?? b.id));
    } catch {
      // keep the names from the code
    }
  }
  if (buckets.size === 0) return { findings: [], ran: false };

  const open: { bucket: string; files: number }[] = [];
  for (const bucket of [...buckets].slice(0, 15)) {
    try {
      const res = await safeFetch(`${creds.url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: "", limit: 100, offset: 0 }),
        allowPrivate: opts.allowPrivate,
        timeoutMs: 8000,
      });
      if (!res.ok) continue;
      const list = (await res.json().catch(() => [])) as unknown[];
      if (Array.isArray(list) && list.length > 0) open.push({ bucket, files: list.length });
    } catch {
      // unreachable bucket: treat as protected
    }
  }
  if (open.length === 0) return { findings: [], ran: true };
  const count = (n: number) => (n >= 100 ? "100+ files" : `${n} file${n === 1 ? "" : "s"}`);
  return {
    ran: true,
    findings: [
      {
        checkId: "SEC-13",
        severity: "high",
        title: `Anyone can list the files in your storage`,
        detail: `We tested your live app as a logged-out stranger and could list the files in: ${open
          .map((o) => `${o.bucket} (${count(o.files)})`)
          .join(", ")}. We only listed file names and didn't open any files, but anyone else could browse and download them.`,
        fix: "In Supabase Storage, add policies so only signed-in owners can list and read their own files. If a bucket is meant to be public (like product images), keep it public but stop it being listed.",
        file: `${creds.url}/storage/v1/`,
      },
    ],
  };
}

/** The Firebase project settings a site sends to every visitor, if it uses Firebase. */
export function firebaseConfig(bundles: string[]): { projectId: string; apiKey?: string; databaseURL?: string; storageBucket?: string } | null {
  const all = bundles.join("\n");
  const pick = (k: string) => new RegExp(`["']?${k}["']?\\s*:\\s*["'\`]([^"'\`\\s]{3,200})["'\`]`).exec(all)?.[1];
  const projectId = pick("projectId");
  if (!projectId || !/^[a-z0-9-]{4,40}$/.test(projectId) || !/firebase|firestore/i.test(all)) return null;
  const databaseURL = pick("databaseURL");
  const storageBucket = pick("storageBucket");
  return {
    projectId,
    apiKey: pick("apiKey"),
    databaseURL: databaseURL && /^https:\/\/[a-z0-9-]+(-default-rtdb)?\.(firebaseio\.com|[a-z0-9-]+\.firebasedatabase\.app)\/?$/.test(databaseURL) ? databaseURL.replace(/\/$/, "") : undefined,
    storageBucket: storageBucket && /^[a-z0-9.-]+\.(appspot\.com|firebasestorage\.app)$/.test(storageBucket) ? storageBucket : undefined,
  };
}

/**
 * DAT-13 and SEC-13 for Firebase: data a stranger can read. Realtime Database
 * asks for top-level key names only (shallow), Firestore asks for one document's
 * name with no fields, and Storage asks for one file name. Nothing is changed
 * and no records are downloaded.
 */
export async function firebaseProbe(bundles: string[], opts: ProbeOptions): Promise<{ findings: Finding[]; ran: boolean }> {
  const cfg = firebaseConfig(bundles);
  if (!cfg) return { findings: [], ran: false };
  const findings: Finding[] = [];
  const keyParam = cfg.apiKey && /^AIza[0-9A-Za-z_-]{30,}$/.test(cfg.apiKey) ? `&key=${cfg.apiKey}` : "";

  // Realtime Database: the top-level names, never the data under them.
  if (cfg.databaseURL) {
    const res = await get(`${cfg.databaseURL}/.json?shallow=true`, opts);
    if (res?.res.status === 200 && res.text.trim() !== "null") {
      let keys: string[] = [];
      try {
        keys = Object.keys(JSON.parse(res.text) as object).slice(0, 8);
      } catch {
        // not JSON: leave it
      }
      if (keys.length)
        findings.push({
          checkId: "DAT-13",
          severity: "high",
          title: "Anyone can read your Firebase Realtime Database",
          detail: `We tested your live app as a logged-out stranger and the database answered with its contents. We only asked for the top-level names (${keys.join(", ")}) and didn't download any records, but anyone else could.`,
          fix: "In the Firebase console, open Realtime Database rules and replace any \".read\": true with rules that only let signed-in users read their own data.",
          file: cfg.databaseURL,
        });
    }
  }

  // Firestore: collections named in the code, one document name each, no fields.
  const collections = names(bundles.join("\n"), /collection(?:Group)?\(\s*(?:[A-Za-z_$][\w$]*\s*,\s*)?["'`]([A-Za-z0-9_-]{1,60})["'`]/g, 15);
  const openCollections: string[] = [];
  for (const c of collections) {
    const res = await get(
      `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/${encodeURIComponent(c)}?pageSize=1&mask.fieldPaths=__name__${keyParam}`,
      opts,
    );
    if (res?.res.status === 200 && /"documents"\s*:\s*\[/.test(res.text)) openCollections.push(c);
  }
  if (openCollections.length)
    findings.push({
      checkId: "DAT-13",
      severity: "high",
      title: "Anyone can read your Firestore data",
      detail: `We tested your live app as a logged-out stranger and could read documents in: ${openCollections.join(", ")}. We only asked for document names, with no fields, but anyone else could read everything in them.`,
      fix: "In the Firebase console, open Firestore rules. Remove any allow read: if true (or test-mode rules) and only let signed-in users read their own documents.",
      file: `firestore/${cfg.projectId}`,
    });

  // Storage: one file name.
  if (cfg.storageBucket) {
    const res = await get(`https://firebasestorage.googleapis.com/v0/b/${cfg.storageBucket}/o?maxResults=1`, opts);
    if (res?.res.status === 200 && /"items"\s*:\s*\[\s*\{/.test(res.text))
      findings.push({
        checkId: "SEC-13",
        severity: "high",
        title: "Anyone can list the files in your Firebase Storage",
        detail: "We tested your live app as a logged-out stranger and could list files in your storage bucket. We only asked for one file name, but anyone else could browse and download them.",
        fix: "In the Firebase console, open Storage rules and only let signed-in users list and read their own files.",
        file: `gs://${cfg.storageBucket}`,
      });
  }
  return { findings, ran: true };
}

/** MKT-14: SPF and DMARC on the customer's own domain, if it receives email. */
export async function emailDnsProbe(site: URL): Promise<{ findings: Finding[]; ran: boolean }> {
  const host = site.hostname.replace(/^www\./, "");
  if (SHARED_HOSTS.test(`.${host}`) || SHARED_HOSTS.test(host)) return { findings: [], ran: false };
  try {
    const mx = await resolveMx(host).catch(() => []);
    if (mx.length === 0) return { findings: [], ran: false };
    const txt = (await resolveTxt(host).catch(() => [])).map((r) => r.join(""));
    const dmarc = (await resolveTxt(`_dmarc.${host}`).catch(() => [])).map((r) => r.join(""));
    const missing = [
      ...(txt.some((t) => /^v=spf1/i.test(t)) ? [] : ["SPF"]),
      ...(dmarc.some((t) => /^v=DMARC1/i.test(t)) ? [] : ["DMARC"]),
    ];
    if (missing.length === 0) return { findings: [], ran: true };
    return {
      ran: true,
      findings: [
        {
          checkId: "MKT-14",
          severity: "med",
          title: `Email domain has no ${missing.join(" or ")} record`,
          detail: `${host} receives email but has no ${missing.join(" or ")} record. Gmail and Yahoo reject or spam-folder mail from domains without them, and others can send email pretending to be you.`,
          fix: "Add an SPF record listing the services that send your email, and a DMARC record (start with v=DMARC1; p=none; rua=mailto:you@yourdomain.com). Your email provider's setup page gives the exact values.",
          file: host,
        },
      ],
    };
  } catch {
    return { findings: [], ran: false };
  }
}
