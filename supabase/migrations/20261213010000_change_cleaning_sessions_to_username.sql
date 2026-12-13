alter table public.cleaning_sessions
  add column if not exists username text;

update public.cleaning_sessions
set username = 'ppsdm'
where username is null;

alter table public.cleaning_sessions
  alter column username set not null;

alter table public.cleaning_sessions
  drop constraint if exists cleaning_sessions_user_role_check,
  drop column if exists user_role;
