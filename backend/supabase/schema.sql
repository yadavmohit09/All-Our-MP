-- Apna Madhya Pradesh — Supabase Database Setup
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Public Road Damage Reports table
create table if not exists public.road_reports (
  id text primary key,
  photo_data_url text default '',
  district_slug text not null,
  district_name text not null,
  manual_address text default '',
  pin_lat double precision,
  pin_lng double precision,
  pin_placed boolean not null default false,
  issue_type text not null,
  description text not null,
  reporter_name text default '',
  date_label text not null,
  created_at timestamptz not null default now()
);

alter table public.road_reports enable row level security;

drop policy if exists "Public can read road reports" on public.road_reports;
create policy "Public can read road reports"
  on public.road_reports
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can submit road reports" on public.road_reports;
create policy "Public can submit road reports"
  on public.road_reports
  for insert
  to anon, authenticated
  with check (
    char_length(trim(description)) > 0
    and char_length(district_slug) > 0
  );

-- 2. Public Website Feedback & Reviews table
create table if not exists public.feedback_entries (
  id bigint generated always as identity primary key,
  rating smallint not null check (rating between 1 and 5),
  category text default '',
  liked jsonb not null default '[]'::jsonb,
  improve jsonb not null default '[]'::jsonb,
  comments text default '',
  visitor_name text default '',
  date_label text not null,
  created_at timestamptz not null default now()
);

alter table public.feedback_entries enable row level security;

drop policy if exists "Public can read feedback entries" on public.feedback_entries;
create policy "Public can read feedback entries"
  on public.feedback_entries
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can submit feedback entries" on public.feedback_entries;
create policy "Public can submit feedback entries"
  on public.feedback_entries
  for insert
  to anon, authenticated
  with check (rating between 1 and 5);
