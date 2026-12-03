-- Results pages for the free `npx breachflag` check. When an AI assistant
-- (Claude Code, Cursor and so on) runs the check, the CLI saves its results
-- here and prints a private link to them, breachflag.com/r/<id>, with the
-- full breakdown and the fix prompt. The id is a long random token, so only
-- people with the link can see the page. Rows are deleted after 30 days by
-- the scan server (worker/index.ts). Only the server reads or writes this
-- table: RLS is on with no policies.

create table if not exists public.quick_results (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now(),
  version text not null check (char_length(version) <= 20),
  repo text check (char_length(repo) <= 140),
  files_scanned integer not null default 0,
  checks_run integer not null default 0,
  checks_total integer not null default 0,
  -- { "high": 1, "med": 2, "low": 0 }
  counts jsonb not null,
  vendors text[] not null default '{}',
  -- [{ checkId, severity, title, detail, fix, file, line, evidence }]
  findings jsonb not null default '[]'::jsonb,
  agent boolean not null default true
);

create index if not exists quick_results_created_idx on public.quick_results (created_at);

alter table public.quick_results enable row level security;
