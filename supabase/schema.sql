-- Qalam Grammar PWA — Supabase PostgreSQL Schema with Row-Level Security (RLS)
-- Run in Supabase SQL Editor (Dashboard -> SQL Editor -> New query)

create table if not exists public.qalam_user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.qalam_user_state enable row level security;

drop policy if exists "qalam_select_own" on public.qalam_user_state;
create policy "qalam_select_own"
  on public.qalam_user_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "qalam_insert_own" on public.qalam_user_state;
create policy "qalam_insert_own"
  on public.qalam_user_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "qalam_update_own" on public.qalam_user_state;
create policy "qalam_update_own"
  on public.qalam_user_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Normalized attempt log table for future analytics / FSRS parameter optimization
create table if not exists public.qalam_attempt_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lang text not null check (lang in ('en', 'pt-BR', 'arz')),
  rule_id text not null,
  exercise_id text not null,
  mode text not null,
  user_answer text not null,
  status text not null check (status in ('correct', 'partial', 'incorrect')),
  error_tag text,
  rating smallint not null check (rating between 1 and 4),
  created_at timestamptz not null default now()
);

create index if not exists idx_qalam_attempts_user_lang
  on public.qalam_attempt_logs (user_id, lang, created_at desc);

alter table public.qalam_attempt_logs enable row level security;

drop policy if exists "qalam_attempts_own_select" on public.qalam_attempt_logs;
create policy "qalam_attempts_own_select"
  on public.qalam_attempt_logs
  for select
  using (auth.uid() = user_id);

drop policy if exists "qalam_attempts_own_insert" on public.qalam_attempt_logs;
create policy "qalam_attempts_own_insert"
  on public.qalam_attempt_logs
  for insert
  with check (auth.uid() = user_id);

-- Explicit table grants (required on newer Supabase projects with locked-down default privileges)
grant select, insert, update on public.qalam_user_state to authenticated;
grant select, insert on public.qalam_attempt_logs to authenticated;
