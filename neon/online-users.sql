-- Optional admin presence. Created on first use; no browsing history is retained.
-- Expired entries are excluded after two minutes and pruned opportunistically.
create table if not exists online_users (
  user_id text primary key,
  login text not null,
  name text,
  photo text,
  path text not null,
  seen_at timestamptz not null default now()
);
