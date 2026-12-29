-- Публичная функция возвращает только безопасные поля и не раскрывает answer.
-- Выполнять в Supabase SQL Editor после существующей настройки таблиц gifts/admin_users.
create or replace function public.get_public_gifts()
returns table (
  day integer,
  title text,
  riddle text,
  image_path text,
  active boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select g.day, g.title, g.riddle, g.image_path, g.active
  from public.gifts g
  where g.active = true
  order by g.day;
$$;

revoke all on function public.get_public_gifts() from public;
grant execute on function public.get_public_gifts() to anon, authenticated;

-- Проверка ответа. Результат — boolean.
create or replace function public.check_gift_answer(p_day integer, p_answer text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.gifts g
    where g.day = p_day
      and g.active = true
      and lower(regexp_replace(trim(coalesce(g.answer,'')), '\s+', ' ', 'g'))
          = lower(regexp_replace(trim(coalesce(p_answer,'')), '\s+', ' ', 'g'))
  );
$$;

revoke all on function public.check_gift_answer(integer, text) from public;
grant execute on function public.check_gift_answer(integer, text) to anon, authenticated;


-- Общая настройка количества дней календаря.
create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  total_days integer not null default 14 check (total_days between 1 and 60)
);
insert into public.site_settings (id, total_days)
values (1, 14)
on conflict (id) do nothing;
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select, insert, update on public.site_settings to authenticated;
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create or replace function public.get_public_settings()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select s.total_days from public.site_settings s where s.id = 1), 14);
$$;
revoke all on function public.get_public_settings() from public;
grant execute on function public.get_public_settings() to anon, authenticated;
