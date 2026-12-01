-- Tablero del equipo: tablas, tiempo real y almacenamiento de evidencias.
-- Se ejecuta una sola vez en el SQL Editor del proyecto Supabase. Es idempotente.
-- Aviso: las políticas son ABIERTAS (sin usuarios) a pedido de Carlos; cuando haya
-- usuarios con clave se reemplazan por políticas "to authenticated".

create table if not exists public.tablero_notes  (id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.tablero_acts   (id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.tablero_config (id text primary key, data jsonb not null, updated_at timestamptz not null default now());

alter table public.tablero_notes  enable row level security;
alter table public.tablero_acts   enable row level security;
alter table public.tablero_config enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='tablero_notes'  and policyname='tablero_abierto') then
    create policy tablero_abierto on public.tablero_notes  for all to anon, authenticated using (true) with check (true); end if;
  if not exists (select 1 from pg_policies where tablename='tablero_acts'   and policyname='tablero_abierto') then
    create policy tablero_abierto on public.tablero_acts   for all to anon, authenticated using (true) with check (true); end if;
  if not exists (select 1 from pg_policies where tablename='tablero_config' and policyname='tablero_abierto') then
    create policy tablero_abierto on public.tablero_config for all to anon, authenticated using (true) with check (true); end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='tablero_notes')  then alter publication supabase_realtime add table public.tablero_notes;  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='tablero_acts')   then alter publication supabase_realtime add table public.tablero_acts;   end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='tablero_config') then alter publication supabase_realtime add table public.tablero_config; end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit)
values ('tablero-evidencias', 'tablero-evidencias', true, 20971520)
on conflict (id) do nothing;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='tablero_evid_leer') then
    create policy tablero_evid_leer on storage.objects for select to anon, authenticated using (bucket_id='tablero-evidencias'); end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='tablero_evid_subir') then
    create policy tablero_evid_subir on storage.objects for insert to anon, authenticated with check (bucket_id='tablero-evidencias'); end if;
end $$;
