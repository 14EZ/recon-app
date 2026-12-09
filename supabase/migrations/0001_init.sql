-- Reconstruction app — initial Supabase schema (NOT applied yet; for the Supabase switch).
-- Mirrors the DataStore contract in src/lib/data/store.ts: one table per collection,
-- each row keyed by id with the record stored as JSONB, so the SupabaseStore adapter
-- can be a thin mapping and the local backup file can be imported directly.

create table if not exists settings (id text primary key, data jsonb not null, updated_at timestamptz not null default now());

do $$
declare t text;
begin
  foreach t in array array['projects','phases','logs','tasks','photos','customers','activity','events','contacts','documents'] loop
    execute format('create table if not exists %I (
      id text primary key,
      project_id text generated always as (data->>''projectId'') stored,
      data jsonb not null,
      updated_at timestamptz not null default now()
    )', t);
    execute format('create index if not exists %I on %I (project_id)', t || '_project_idx', t);
  end loop;
end $$;

-- Private bucket for original photos, thumbnails and documents.
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict (id) do nothing;

-- ACCESS: decide before going live (see README "Security decision").
-- Option A (recommended): single owner login, public sign-up disabled in the dashboard:
--   alter table <each table> enable row level security;
--   create policy owner_all on <each table> for all to authenticated using (true) with check (true);
-- Option B: no login — anyone who has the app URL + anon key can read and edit everything.
