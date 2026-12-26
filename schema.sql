-- Run once in the Supabase SQL Editor.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;  -- no policies: only the dashboard edits it

create function public.is_admin() returns boolean
language sql security definer stable set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '',
  category text not null default '',
  language text not null default '',
  description text not null default '',
  kind text not null check (kind in ('epub','pdf','txt','md')),
  file_path text not null,
  cover_path text,
  created_at timestamptz not null default now()
);
create table public.shelf (
  user_id uuid not null references auth.users on delete cascade,
  book_id uuid not null references public.books on delete cascade,
  liked boolean not null default false,
  later boolean not null default false,
  done boolean not null default false,
  primary key (user_id, book_id)
);
create table public.messages (
  id bigint generated always as identity primary key,
  type text not null check (type in ('request','copyright','problem')),
  title text not null check (char_length(title) between 1 and 200),
  text text not null default '' check (char_length(text) <= 1000),
  created_at timestamptz not null default now()
);
create table public.settings (key text primary key, value text not null);

alter table public.books enable row level security;
alter table public.shelf enable row level security;
alter table public.messages enable row level security;
alter table public.settings enable row level security;

create policy "anyone reads books" on public.books for select using (true);
create policy "admin writes books" on public.books for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "own shelf" on public.shelf for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "anyone sends a message" on public.messages for insert with check (true);
create policy "admin reads messages" on public.messages for select to authenticated using (public.is_admin());
create policy "anyone reads settings" on public.settings for select using (true);
create policy "admin writes settings" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.books, public.settings to anon, authenticated;
grant insert, update, delete on public.books, public.settings to authenticated;
grant select, insert, update, delete on public.shelf to authenticated;
grant insert on public.messages to anon, authenticated;
grant select on public.messages to authenticated;

-- File storage: public to read, only admins can add or remove.
insert into storage.buckets (id, name, public) values ('books','books',true), ('covers','covers',true);
create policy "admin adds files" on storage.objects for insert to authenticated with check (bucket_id in ('books','covers') and public.is_admin());
create policy "admin sees files" on storage.objects for select to authenticated using (bucket_id in ('books','covers') and public.is_admin());
create policy "admin removes files" on storage.objects for delete to authenticated using (bucket_id in ('books','covers') and public.is_admin());

-- After you sign in to your site once, make yourself the owner:
-- insert into public.admins select id from auth.users where email = 'you@example.com';

-- saved books that are not uploaded here (Gutenberg, textbooks, Open Library)
create table public.saved_books (
  user_id uuid not null references auth.users on delete cascade,
  key text not null check (char_length(key) between 1 and 100),
  info jsonb not null check (pg_column_size(info) < 3000),
  liked boolean not null default false,
  later boolean not null default false,
  done boolean not null default false,
  primary key (user_id, key)
);
alter table public.saved_books enable row level security;
create policy "own saved books" on public.saved_books for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.saved_books to authenticated;
