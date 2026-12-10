create table if not exists public.user_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint user_data_key_allowed check (key in (
    'notesnest-exams', 'notesnest-selected-exam', 'notesnest-tasks',
    'notesnest-timer-sessions', 'notesnest-reminders', 'notesnest-files',
    'notesnest-folders', 'notesnest-study-sessions', 'notesnest-settings',
    'notesnest-theme', 'notesnest-display-name', 'notesnest-time-format'
  ))
);

alter table public.user_data enable row level security;

grant select, insert, update, delete on public.user_data to authenticated;

drop policy if exists "Users read their own NotesNest data" on public.user_data;
drop policy if exists "Users create their own NotesNest data" on public.user_data;
drop policy if exists "Users update their own NotesNest data" on public.user_data;
drop policy if exists "Users delete their own NotesNest data" on public.user_data;

create policy "Users read their own NotesNest data"
  on public.user_data for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users create their own NotesNest data"
  on public.user_data for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users update their own NotesNest data"
  on public.user_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users delete their own NotesNest data"
  on public.user_data for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Realtime lets signed-in devices receive changes to this account's data rows.
do $$ begin
  execute 'alter publication supabase_realtime add table public.user_data';
exception when duplicate_object then null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-files', 'study-files', false, 15728640,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users upload their own study files" on storage.objects;
drop policy if exists "Users read their own study files" on storage.objects;
drop policy if exists "Users update their own study files" on storage.objects;
drop policy if exists "Users delete their own study files" on storage.objects;

create policy "Users upload their own study files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users read their own study files"
  on storage.objects for select to authenticated
  using (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users update their own study files"
  on storage.objects for update to authenticated
  using (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users delete their own study files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid()::text));
