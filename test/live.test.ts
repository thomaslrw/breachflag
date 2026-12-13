import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";

const root = path.join(import.meta.dirname, "fixtures", "live-site");
let server: Server;
let base = "";

before(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    // Served from code because .env files are (rightly) never committed.
    if (url.pathname === "/.env") return res.writeHead(200, { "content-type": "text/plain" }).end("SECRET_KEY=abc\n");
    let p = path.join(root, decodeURIComponent(url.pathname));
    if (!p.startsWith(root)) return res.writeHead(400).end();
    if (p.endsWith("/")) p += "index.html";
    try {
      const body = await readFile(p);
      const type = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : "text/plain";
      res.writeHead(200, { "content-type": type }).end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain" }).end("not found");
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}/`;
});
after(() => server.close());

const CHROME = process.env.CHROME_PATH || undefined;
const hasBrowser = Boolean(CHROME) || existsSync(chromium.executablePath());

test("live check finds problems on a bad site", { timeout: 120_000, skip: hasBrowser ? false : "no browser installed" }, async () => {
  const { runLiveCheck } = await import("../src/live/index");
  const r = await runLiveCheck(base, { allowPrivate: true, executablePath: CHROME });
  const ids = new Set(r.findings.map((f) => f.checkId));
  for (const id of ["CKS-01", "CKS-03", "KEY-03", "HST-02", "DAT-18", "MON-04", "PAY-14", "PAY-18", "LGL-01", "LGL-06", "LGL-18", "ACC-01", "ACC-06", "ACC-10", "ACC-11"]) {
    assert.ok(ids.has(id), `expected ${id}, got ${[...ids].sort().join(", ")}`);
  }
  assert.ok(r.passed.includes("PRV-01"), "privacy link was found on the live site");
  for (const id of ["ACC-04", "ACC-09", "ACC-13", "ACC-17", "PAY-06", "PAY-25", "PRV-31", "PRV-02"]) {
    assert.ok(ids.has(id), `expected deeper live check ${id}, got ${[...ids].sort().join(", ")}`);
  }
  assert.ok(r.pages.some((p) => p.includes("/pricing/")) && r.pages.some((p) => p.includes("/signup/")), "visits pricing and sign-up");
  assert.ok(r.ran.includes("PRV-02"), "re-runs policy text checks on the live privacy page");
  for (const f of r.findings) {
    assert.ok(!/sk_live_\w{16,}/.test(f.evidence ?? ""), "never shows a full secret");
  }
});

test("Supabase probe counts rows without downloading them", async () => {
  const { supabaseProbe } = await import("../src/live/probes");
  const realFetch = globalThis.fetch;
  const seen: { method: string; url: string }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    seen.push({ method: init?.method ?? "GET", url });
    if (url.endsWith("/rest/v1/")) return new Response(JSON.stringify({ paths: { "/": {}, "/profiles": {}, "/products": {}, "/rpc/do_thing": {} } }));
    if (url.includes("/profiles")) return new Response(null, { status: 206, headers: { "content-range": "0-0/42" } });
    if (url.includes("/products")) return new Response(null, { status: 200, headers: { "content-range": "*/0" } });
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  try {
    const jwt = (o: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(o)).toString("base64url")}.c2lnbmF0dXJlc2lnbmF0dXJl`;
    const bundle = `const u="https://abcdefghijklmnopqrst.supabase.co";const k="${jwt({ role: "anon", iss: "supabase" })}";`;
    const r = await supabaseProbe([bundle], { allowPrivate: true });
    assert.equal(r.findings.length, 1);
    assert.match(r.findings[0].detail, /profiles \(42 rows\)/);
    assert.doesNotMatch(r.findings[0].detail, /products/);
    const tableCalls = seen.filter((s) => s.url.includes("/rest/v1/") && !s.url.endsWith("/rest/v1/"));
    assert.ok(tableCalls.every((s) => s.method === "HEAD"), "only HEAD requests to tables");
    assert.ok(!seen.some((s) => s.url.includes("rpc/")), "never calls functions");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Supabase probe names the personal data a stranger can read", async () => {
  const { supabaseProbe, sensitiveLabels } = await import("../src/live/probes");
  assert.deepEqual(sensitiveLabels(["id", "email", "full_name", "created_at"]), ["email addresses", "names"]);
  assert.deepEqual(sensitiveLabels(["id", "price", "title"]), []);
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/rest/v1/"))
      return new Response(
        JSON.stringify({
          paths: { "/profiles": {}, "/products": {} },
          definitions: { profiles: { properties: { id: {}, email: {}, phone: {} } }, products: { properties: { id: {}, title: {} } } },
        }),
      );
    if (url.includes("/profiles")) return new Response(null, { status: 206, headers: { "content-range": "0-0/1240" } });
    if (url.includes("/products")) return new Response(null, { status: 206, headers: { "content-range": "0-0/12" } });
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  try {
    const jwt = (o: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(o)).toString("base64url")}.c2lnbmF0dXJlc2lnbmF0dXJl`;
    const bundle = `const u="https://abcdefghijklmnopqrst.supabase.co";const k="${jwt({ role: "anon" })}";`;
    const r = await supabaseProbe([bundle], { allowPrivate: true });
    assert.equal(r.findings[0].title, "Anyone can read email addresses and phone numbers from your database");
    assert.match(r.findings[0].detail, /^We tested your live app as a logged-out stranger/);
    assert.match(r.findings[0].detail, /profiles \(1,240 rows, with email addresses and phone numbers\); products \(12 rows\)/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Supabase probe falls back to the repository's table names when the list is closed", async () => {
  const { supabaseProbe } = await import("../src/live/probes");
  const realFetch = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    if (url.endsWith("/rest/v1/")) return new Response("{}", { status: 401 });
    if (url.includes("/orders")) return new Response(null, { status: 206, headers: { "content-range": "0-0/7" } });
    return new Response(null, { status: 401 });
  }) as typeof fetch;
  try {
    const bundle = `const u="https://abcdefghijklmnopqrst.supabase.co";const k="sb_publishable_abcdefghijklmnopqrstuvwx";`;
    const r = await supabaseProbe([bundle], { allowPrivate: true }, ["orders", "bad name;drop"]);
    assert.equal(r.ran, true);
    assert.match(r.findings[0].detail, /orders \(7 rows\)/);
    assert.ok(!seen.some((u) => u.includes("drop")), "ignores table names that aren't plain identifiers");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Supabase storage probe lists file names only and reports open buckets", async () => {
  const { supabaseStorageProbe } = await import("../src/live/probes");
  const realFetch = globalThis.fetch;
  const seen: { method: string; url: string; body?: string }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    seen.push({ method: init?.method ?? "GET", url, body: init?.body as string | undefined });
    if (url.endsWith("/storage/v1/bucket")) return new Response("[]");
    if (url.includes("/object/list/avatars")) return new Response(JSON.stringify([{ name: "a.png" }, { name: "b.png" }]));
    if (url.includes("/object/list/private")) return new Response("[]");
    return new Response(null, { status: 400 });
  }) as typeof fetch;
  try {
    const bundle = `const u="https://abcdefghijklmnopqrst.supabase.co";const k="sb_publishable_abcdefghijklmnopqrstuvwx";s.storage.from("avatars");s.storage.from('private');`;
    const r = await supabaseStorageProbe([bundle], { allowPrivate: true });
    assert.equal(r.findings.length, 1);
    assert.equal(r.findings[0].checkId, "SEC-13");
    assert.match(r.findings[0].detail, /avatars \(2 files\)/);
    assert.doesNotMatch(r.findings[0].detail, /private/);
    assert.ok(seen.every((s) => s.method === "GET" || s.url.includes("/object/list/")), "only reads and file-name lists");
    assert.ok(!seen.some((s) => /\/object\/(?!list)/.test(s.url)), "never opens a file");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Firebase probe reads config from the site and only asks for names", async () => {
  const { firebaseProbe, firebaseConfig } = await import("../src/live/probes");
  const bundle = `import{initializeApp}from"firebase/app";const c={apiKey:"AIzaSyA1234567890abcdefghijklmnopqrstuv",authDomain:"demo-app.firebaseapp.com",projectId:"demo-app",databaseURL:"https://demo-app-default-rtdb.firebaseio.com",storageBucket:"demo-app.appspot.com"};getDocs(collection(db,"users"));collection(db,'posts');`;
  assert.deepEqual(firebaseConfig([bundle]), {
    projectId: "demo-app",
    apiKey: "AIzaSyA1234567890abcdefghijklmnopqrstuv",
    databaseURL: "https://demo-app-default-rtdb.firebaseio.com",
    storageBucket: "demo-app.appspot.com",
  });
  assert.equal(firebaseConfig(["const projectId = 'not-firebase-at-all';"]), null);

  const realFetch = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    if (url.includes("firebaseio.com/.json?shallow=true")) return new Response(JSON.stringify({ users: true, orders: true }));
    if (url.includes("/documents/users")) return new Response(JSON.stringify({ documents: [{ name: "projects/demo-app/databases/(default)/documents/users/abc" }] }));
    if (url.includes("/documents/posts")) return new Response(JSON.stringify({ error: { code: 403 } }), { status: 403 });
    if (url.includes("firebasestorage.googleapis.com")) return new Response(JSON.stringify({ items: [] }));
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  try {
    const r = await firebaseProbe([bundle], { allowPrivate: true });
    assert.equal(r.ran, true);
    const titles = r.findings.map((f) => f.title);
    assert.deepEqual(titles, ["Anyone can read your Firebase Realtime Database", "Anyone can read your Firestore data"]);
    assert.match(r.findings[0].detail, /users, orders/);
    assert.match(r.findings[1].detail, /could read documents in: users\./);
    assert.ok(seen.filter((u) => u.includes("firestore.googleapis.com")).every((u) => u.includes("mask.fieldPaths=__name__") && u.includes("pageSize=1")), "Firestore asks for names only");
  } finally {
    globalThis.fetch = realFetch;
  }
});
