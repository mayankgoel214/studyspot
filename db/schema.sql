-- StudySpot schema, for Neon Postgres.
--
-- Run by `pnpm db:push`, followed by seed.sql. Neon Auth must be switched on for
-- the database first, because profiles point at its neon_auth."user" table.
--
-- Idempotent on purpose, so re-running it against a partially built database is
-- safe rather than a decision about how brave you feel.
--
-- There are no row-level security policies here. Only the server talks to this
-- database, never the browser, so who may see or change a row is decided in
-- src/lib/queries.ts and src/app/app/actions.ts: every private query is filtered
-- by the signed-in user's id. Do not switch on Neon's Data API without adding
-- policies first, because that would open these tables to the browser.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.booking_status as enum ('upcoming', 'past', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('open', 'fill', 'full');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per signed-in person, created by the app when they first sign in.
create table if not exists public.profiles (
  id           uuid primary key references neon_auth."user" (id) on delete cascade,
  display_name text        not null,
  year         text,
  major        text,
  avatar_color text        not null default '#7a9659',
  created_at   timestamptz not null default now()
);

-- Study spaces. Filled by seed.sql; nothing in the app writes here.
create table if not exists public.spots (
  id              text        primary key,
  name            text        not null,
  type            text        not null,
  initial         text        not null,
  walk_min        integer     not null,
  hours           text        not null,
  open_now        boolean     not null default true,
  description     text        not null,
  amenities       jsonb       not null default '{"quiet":false,"outlets":false,"wifi":true,"group":false}'::jsonb,
  -- Percentages over the campus map, not pixels — MapListView positions markers
  -- with left/top in %, so the map can be resized without touching the data.
  pos             jsonb       not null default '{"x":50,"y":50}'::jsonb,
  has_group_rooms boolean     not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.rooms (
  id         text        primary key,
  spot_id    text        not null references public.spots (id) on delete cascade,
  name       text        not null,
  floor      text        not null,
  capacity   integer     not null check (capacity > 0),
  created_at timestamptz not null default now()
);

create index if not exists rooms_spot_id_idx on public.rooms (spot_id);

-- Crowdsourced occupancy. Occupancy is never stored: it is derived in the
-- application from a recency-weighted average of the last 45 minutes of
-- reports, so there is no percentage column here to drift out of date.
create table if not exists public.reports (
  id         uuid        primary key default gen_random_uuid(),
  spot_id    text        not null references public.spots (id) on delete cascade,
  -- Nullable, and that is the point. A signed-out visitor can report occupancy;
  -- their row simply carries no author. Requiring an account to answer "is this
  -- room busy right now" would make the crowdsourced picture worse for the sake
  -- of attribution nobody asked for.
  user_id    uuid        references public.profiles (id) on delete set null,
  status     public.report_status not null,
  created_at timestamptz not null default now()
);

-- The hot query is "reports for these spots in the last hour", newest first.
create index if not exists reports_spot_created_idx
  on public.reports (spot_id, created_at desc);
create index if not exists reports_created_idx
  on public.reports (created_at desc);

create table if not exists public.bookings (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references public.profiles (id) on delete cascade,
  spot_id      text        not null references public.spots (id) on delete cascade,
  room_id      text        not null references public.rooms (id) on delete cascade,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null check (ends_at > starts_at),
  status       public.booking_status not null default 'upcoming',
  created_at   timestamptz not null default now(),
  -- Two people cannot hold the same room at overlapping times. The database
  -- enforces it, so two taps at the same instant cannot both succeed.
  constraint bookings_no_overlap exclude using gist (
    room_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'upcoming')
);

create index if not exists bookings_user_starts_idx
  on public.bookings (user_id, starts_at desc);
create index if not exists bookings_room_starts_idx
  on public.bookings (room_id, starts_at);

create table if not exists public.saved_spots (
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  spot_id    text        not null references public.spots (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
