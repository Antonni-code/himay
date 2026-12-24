/** Safe to run on every start. */
export const TABLES = `
create table if not exists scans (
  id text primary key,
  reader text not null,
  who text not null,
  url text not null,
  target text,
  status text not null default 'queued',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  expires_at timestamptz not null
);
create index if not exists scans_who on scans (who, created_at);
create index if not exists scans_expires on scans (expires_at);
create table if not exists scan_events (
  scan_id text not null references scans on delete cascade,
  seq integer not null,
  event jsonb not null,
  primary key (scan_id, seq)
);
create table if not exists reports (
  scan_id text primary key references scans on delete cascade,
  schema text not null,
  report jsonb not null
);
create table if not exists salts (
  day date primary key,
  salt text not null
);
`;
