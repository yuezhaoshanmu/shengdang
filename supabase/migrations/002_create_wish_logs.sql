create table if not exists public.wish_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  to_name text not null default '',
  from_name text not null default '',
  message text not null default '',
  action text not null default 'preview',
  ip_address text not null default '',
  device_type text not null default '',
  os text not null default '',
  browser text not null default ''
);

create index if not exists wish_logs_created_at_idx
  on public.wish_logs (created_at desc);

alter table public.wish_logs enable row level security;

revoke all on table public.wish_logs from anon, authenticated;
