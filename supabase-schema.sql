create table if not exists public.sample_ratings (
  session_id text not null,
  sample_id text not null,
  record jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (session_id, sample_id)
);

alter table public.sample_ratings enable row level security;
grant select, insert, update on public.sample_ratings to anon;

drop policy if exists "gaogu rating read" on public.sample_ratings;
drop policy if exists "gaogu rating insert" on public.sample_ratings;
drop policy if exists "gaogu rating update" on public.sample_ratings;

create policy "gaogu rating read" on public.sample_ratings
  for select to anon using (session_id = 'gaogu-1123');
create policy "gaogu rating insert" on public.sample_ratings
  for insert to anon with check (session_id = 'gaogu-1123');
create policy "gaogu rating update" on public.sample_ratings
  for update to anon
  using (session_id = 'gaogu-1123')
  with check (session_id = 'gaogu-1123');

