-- Reconstruction app — Supabase schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Mirrors the app's DataStore: one table per collection. Each row holds the record as JSONB.
-- The app keeps a full copy on every device (works offline) and syncs changes both ways.
-- Deletes are soft (deleted = true) so other devices learn about them.

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

grant usage on schema public to authenticated;

do $$
declare t text;
begin
  foreach t in array array['settings','projects','phases','logs','tasks','photos','customers','activity','events','contacts','documents'] loop
    execute format('create table if not exists public.%I (
      id text primary key,
      data jsonb,
      deleted boolean not null default false,
      updated_at timestamptz not null default clock_timestamp(),
      project_id text generated always as (data->>''projectId'') stored
    )', t);
    execute format('create index if not exists %I on public.%I (updated_at)', t || '_updated_idx', t);
    execute format('create index if not exists %I on public.%I (project_id)', t || '_project_idx', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch_updated_at()', t);

    -- Private: only a signed-in user can read or write. Sign-ups are disabled in the dashboard,
    -- so the only account is the owner's.
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
    -- Newer Supabase projects don't auto-grant table access to the API roles.
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    -- Live updates between devices.
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Private bucket for original photos, thumbnails and documents.
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict (id) do nothing;

drop policy if exists "files owner read" on storage.objects;
drop policy if exists "files owner write" on storage.objects;
drop policy if exists "files owner update" on storage.objects;
drop policy if exists "files owner delete" on storage.objects;
create policy "files owner read"   on storage.objects for select to authenticated using (bucket_id = 'files');
create policy "files owner write"  on storage.objects for insert to authenticated with check (bucket_id = 'files');
create policy "files owner update" on storage.objects for update to authenticated using (bucket_id = 'files');
create policy "files owner delete" on storage.objects for delete to authenticated using (bucket_id = 'files');
