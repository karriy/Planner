create table public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, m bigint not null, data jsonb not null,
  primary key (user_id, id));
alter table public.items enable row level security;
create policy "own rows" on public.items for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.items to authenticated;
-- an older edit never overwrites a newer one
create function public.keep_newest() returns trigger language plpgsql as $$
begin if new.m < old.m then return null; end if; return new; end $$;
create trigger keep_newest before update on public.items
  for each row execute function public.keep_newest();
