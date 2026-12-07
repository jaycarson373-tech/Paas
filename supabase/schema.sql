-- PaaS Supabase schema. Run in the Supabase SQL editor (or `supabase db push`).
-- All app writes use the service-role key from server code only (never NEXT_PUBLIC_). RLS is enabled on every
-- table with no anon policies, so the public anon key can read/write nothing until you add policies on purpose.

create extension if not exists pgcrypto;

-- Waitlist (landing). Upsert on email = idempotent sign-ups.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (position('@' in email) > 1),
  interests text[] not null default '{}',
  handle text,
  source text not null default 'landing',
  created_at timestamptz not null default now()
);

-- Users: mirrors auth.users once Supabase Auth is wired in. Placeholder for now.
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique,
  display_name text,
  jurisdiction text, -- self-declared, used for availability rules (e.g. CA-ON)
  created_at timestamptz not null default now()
);

-- Subscriptions: placeholder. Written ONLY by the Stripe webhook handler (not implemented; BILLING_ENABLED=false).
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  tier text not null check (tier in ('free', 'arb', 'desk')),
  status text not null check (status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete')),
  provider text not null default 'stripe',
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Points tracker rows (mm). One row per user/week/venue/account.
create table if not exists public.points_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade, -- null until auth is wired in
  week date not null,
  venue text not null,
  account text not null default 'main',
  volume_usd numeric not null default 0,
  maker_volume_usd numeric not null default 0,
  avg_open_interest_usd numeric not null default 0,
  fees_usd numeric not null default 0,
  pnl_usd numeric not null default 0,
  trade_count integer not null default 0,
  active_days smallint not null default 0 check (active_days between 0 and 7),
  points numeric not null default 0,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, week, venue, account)
);

-- Realized funding samples (arb cron). Per-HOUR funding, never raw.
create table if not exists public.funding_samples (
  venue text not null,
  symbol text not null,
  ts timestamptz not null,
  funding_hourly double precision not null,
  interval_hours real not null,
  mark_px double precision,
  primary key (venue, symbol, ts)
);
create index if not exists funding_samples_lookup on public.funding_samples (venue, symbol, ts desc);

-- Idempotency + audit: required before any fund-moving or order-placing action.
create table if not exists public.idempotency_keys (
  key text not null,
  scope text not null,
  created_at timestamptz not null default now(),
  primary key (scope, key)
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  idempotency_key text not null,
  payload jsonb,
  outcome text not null check (outcome in ('requested', 'rejected', 'accepted', 'failed')),
  reason text
);
create index if not exists audit_log_actor_at on public.audit_log (actor, at desc);

-- Audit log is append-only, even for the service role via the API.
create or replace function public.audit_log_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only';
end $$;
drop trigger if exists audit_log_no_update on public.audit_log;
create trigger audit_log_no_update before update or delete on public.audit_log for each row execute function public.audit_log_immutable();

alter table public.waitlist enable row level security;
alter table public.users enable row level security;
alter table public.subscriptions enable row level security;
alter table public.points_entries enable row level security;
alter table public.funding_samples enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.audit_log enable row level security;

-- When auth ships, add owner policies, e.g.:
-- create policy "own points" on public.points_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
