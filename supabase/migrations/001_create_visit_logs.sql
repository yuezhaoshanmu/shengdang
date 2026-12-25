create table if not exists public.visit_logs (
  id bigint generated always as identity primary key,
  visited_at timestamptz not null default now(),
  ip_address text not null,
  device_type text not null,
  os text not null default '',
  browser text not null default '',
  screen text not null default '',
  user_agent text not null default '',
  page_path text not null default '/',
  referrer text not null default ''
);

create index if not exists visit_logs_visited_at_idx
  on public.visit_logs (visited_at desc);

alter table public.visit_logs enable row level security;

revoke all on table public.visit_logs from anon, authenticated;
