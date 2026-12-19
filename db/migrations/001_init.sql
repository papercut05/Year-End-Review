-- Year-in-Review Analyst: initial schema.
-- Run once in the Supabase SQL editor (or psql "$DATABASE_URL" -f db/migrations/001_init.sql).
--
-- Security model: the app talks to Postgres only from the server through DATABASE_URL.
-- RLS is enabled on every table with NO policies, so Supabase's public anon/authenticated
-- roles can read and write nothing. Ownership is enforced in every server query (user_id scope).

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  password_hash text not null,
  name          text check (char_length(name) <= 80),
  created_at    timestamptz not null default now()
);

create table if not exists reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  year         int  not null check (year between 1900 and 2100),
  sources_hash text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists reviews_user_id_idx on reviews(user_id);

create table if not exists sources (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references reviews(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 160),
  kind       text not null check (kind in ('paste', 'txt', 'md', 'csv', 'ics')),
  content    text not null check (octet_length(content) <= 204800),
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sources_review_id_idx on sources(review_id);

create table if not exists insights (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references reviews(id) on delete cascade,
  payload    jsonb not null,
  is_private boolean not null default false,
  position   int not null default 0
);
create index if not exists insights_review_id_idx on insights(review_id, position);

create table if not exists messages (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references reviews(id) on delete cascade,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_review_id_idx on messages(review_id, created_at);

create table if not exists chat_summaries (
  review_id  uuid primary key references reviews(id) on delete cascade,
  summary    text not null,
  updated_at timestamptz not null default now()
);

create table if not exists plans (
  review_id  uuid primary key references reviews(id) on delete cascade,
  payload    jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists stories (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references reviews(id) on delete cascade,
  title      text not null,
  body       text not null,
  tone       text not null,
  share_slug text unique,
  created_at timestamptz not null default now()
);
create index if not exists stories_review_id_idx on stories(review_id);

-- Rate limiting and brute-force protection.
-- subject is "user:<uuid>" for AI calls or "login:<email>" for failed logins.
create table if not exists usage_events (
  id         bigint generated always as identity primary key,
  subject    text not null,
  kind       text not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_lookup_idx on usage_events(subject, kind, created_at desc);

alter table users          enable row level security;
alter table reviews        enable row level security;
alter table sources        enable row level security;
alter table insights       enable row level security;
alter table messages       enable row level security;
alter table chat_summaries enable row level security;
alter table plans          enable row level security;
alter table stories        enable row level security;
alter table usage_events   enable row level security;
