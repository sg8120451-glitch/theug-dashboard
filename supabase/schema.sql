create table if not exists public.guild_settings (
  guild_id text primary key,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.guild_settings enable row level security;
-- No client policies are added yet. The future bot API must authenticate
-- and authorize Discord server managers before reading or writing settings.