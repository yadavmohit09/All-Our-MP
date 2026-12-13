-- Apna Madhya Pradesh — Supabase Database & Auth Schema
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Public Road Damage Reports table
create table if not exists public.road_reports (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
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

-- Safely add user_id & data integrity constraints if migrating from an earlier schema version
alter table public.road_reports
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.road_reports
  drop constraint if exists road_reports_description_len_chk;
alter table public.road_reports
  add constraint road_reports_description_len_chk
  check (char_length(trim(description)) between 1 and 2000) not valid;

alter table public.road_reports
  drop constraint if exists road_reports_photo_data_url_chk;
alter table public.road_reports
  add constraint road_reports_photo_data_url_chk
  check (
    photo_data_url = ''
    or (
      char_length(photo_data_url) <= 450000
      and photo_data_url ~* '^data:image/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$'
    )
  ) not valid;

alter table public.road_reports
  drop constraint if exists road_reports_pin_coords_chk;
alter table public.road_reports
  add constraint road_reports_pin_coords_chk
  check (
    (pin_lat is null or (pin_lat between -90 and 90))
    and (pin_lng is null or (pin_lng between -180 and 180))
  ) not valid;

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
    char_length(trim(description)) between 1 and 2000
    and char_length(district_slug) between 1 and 100
    and (
      photo_data_url = ''
      or (
        char_length(photo_data_url) <= 450000
        and photo_data_url ~* '^data:image/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$'
      )
    )
    and (pin_lat is null or (pin_lat between -90 and 90))
    and (pin_lng is null or (pin_lng between -180 and 180))
    and (user_id is null or auth.uid() = user_id)
  );

drop policy if exists "Authenticated users can delete own road reports" on public.road_reports;
create policy "Authenticated users can delete own road reports"
  on public.road_reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 2. Public Website Feedback & Reviews table
create table if not exists public.feedback_entries (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  category text default '',
  liked jsonb not null default '[]'::jsonb,
  improve jsonb not null default '[]'::jsonb,
  comments text default '',
  visitor_name text default '',
  date_label text not null,
  created_at timestamptz not null default now()
);

alter table public.feedback_entries
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.feedback_entries
  drop constraint if exists feedback_entries_comments_len_chk;
alter table public.feedback_entries
  add constraint feedback_entries_comments_len_chk
  check (char_length(coalesce(comments, '')) <= 2000) not valid;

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
  with check (
    rating between 1 and 5
    and char_length(coalesce(comments, '')) <= 2000
    and (user_id is null or auth.uid() = user_id)
  );

drop policy if exists "Authenticated users can delete own feedback" on public.feedback_entries;
create policy "Authenticated users can delete own feedback"
  on public.feedback_entries
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Authenticated User Favorites table (private per signed-in user)
create table if not exists public.user_favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  item_type text not null,
  title text not null,
  subtitle text default '',
  route text default '#home',
  created_at timestamptz not null default now(),
  unique (user_id, item_id)
);

alter table public.user_favorites
  drop constraint if exists user_favorites_route_chk;
alter table public.user_favorites
  add constraint user_favorites_route_chk
  check (route ~ '^#[a-zA-Z0-9/_=?&-]*$') not valid;

alter table public.user_favorites enable row level security;

drop policy if exists "Users can read own favorites" on public.user_favorites;
create policy "Users can read own favorites"
  on public.user_favorites
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own favorites" on public.user_favorites;
create policy "Users can insert own favorites"
  on public.user_favorites
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and char_length(item_id) between 1 and 200
    and char_length(title) between 1 and 300
    and route ~ '^#[a-zA-Z0-9/_=?&-]*$'
  );

drop policy if exists "Users can delete own favorites" on public.user_favorites;
create policy "Users can delete own favorites"
  on public.user_favorites
  for delete
  to authenticated
  using (auth.uid() = user_id);
