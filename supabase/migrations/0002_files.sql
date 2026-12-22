-- Files and resources shown at the storage drive. Links only: the files stay in Drive or wherever they live.
create table public.files (
  id integer generated always as identity primary key,
  title text not null check (length(title) between 1 and 80),
  note text not null default '' check (length(note) <= 160),
  kind text not null default 'Document' check (kind in ('Document', 'Folder', 'Video', 'Code', 'Form', 'Link')),
  href text not null check (href ~ '^https://[^\s]{3,}$' and length(href) <= 500),
  added date not null default current_date
);

alter table public.files enable row level security;
revoke all on public.files from anon, authenticated;
grant select on public.files to anon, authenticated;
grant insert, update, delete on public.files to authenticated;

create policy "Everyone reads files" on public.files for select to anon, authenticated using (true);
create policy "Admins add files" on public.files for insert to authenticated with check ((select private.is_admin()));
create policy "Admins edit files" on public.files for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins remove files" on public.files for delete to authenticated using ((select private.is_admin()));
