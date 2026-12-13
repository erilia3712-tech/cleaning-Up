create table if not exists public.cleaning_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_role text not null check (user_role in ('pj', 'ob')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.cleaning_sessions enable row level security;
revoke all on table public.cleaning_sessions from public, anon, authenticated;
grant all on table public.cleaning_sessions to service_role;
