-- Камера общей доски. Применить в SQL Editor перед публикацией клиента.
-- Канал одного добавленного ученика: board-camera:<id доски>:<id ученика>.
-- Движение камеры существует только в Realtime, строки урока не меняются.
begin;

create or replace function public.mathh_camera_permission(room text, ext text, sending boolean)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1
    from public.boards b
    join public.board_access a on a.board_id = b.id
    where room = 'board-camera:' || b.id::text || ':' || a.user_id::text
      and b.id::text = split_part(room, ':', 2)
      and a.user_id::text = split_part(room, ':', 3)
      and b.trashed_at is null
      and (
        (b.owner = (select auth.uid())
          and ((select auth.jwt()) -> 'app_metadata' ->> 'mathh_role' = 'teacher'
            or (select auth.jwt()) -> 'app_metadata' ->> 'is_owner' = 'true')
          and (ext = 'broadcast' or (ext = 'presence' and not sending)))
        or
        (a.user_id = (select auth.uid())
          and (select auth.jwt()) -> 'app_metadata' ->> 'mathh_role' = 'student'
          and (ext = 'presence' or (ext = 'broadcast' and not sending)))
      )
  )
$$;

revoke all on function public.mathh_camera_permission(text, text, boolean) from public;
grant execute on function public.mathh_camera_permission(text, text, boolean) to authenticated;

-- Узкое разрешение и ограничение вместе: другая разрешающая политика проекта
-- не сможет случайно дать ученику рассылку команд. Остальные каналы работают
-- по своим прежним правилам. У Realtime проверка идёт при подключении к теме.
drop policy if exists mathh_camera_read on realtime.messages;
create policy mathh_camera_read on realtime.messages for select to authenticated
  using (starts_with((select realtime.topic()), 'board-camera:'));
drop policy if exists mathh_camera_send on realtime.messages;
create policy mathh_camera_send on realtime.messages for insert to authenticated
  with check (starts_with((select realtime.topic()), 'board-camera:'));

drop policy if exists mathh_camera_read_limit on realtime.messages;
create policy mathh_camera_read_limit on realtime.messages as restrictive for select to authenticated
  using (not starts_with(coalesce((select realtime.topic()), ''), 'board-camera:')
    or public.mathh_camera_permission((select realtime.topic()), extension::text, false));
drop policy if exists mathh_camera_send_limit on realtime.messages;
create policy mathh_camera_send_limit on realtime.messages as restrictive for insert to authenticated
  with check (not starts_with(coalesce((select realtime.topic()), ''), 'board-camera:')
    or public.mathh_camera_permission((select realtime.topic()), extension::text, true));

drop policy if exists mathh_camera_no_anon on realtime.messages;
create policy mathh_camera_no_anon on realtime.messages as restrictive for all to anon
  using (not starts_with(coalesce((select realtime.topic()), ''), 'board-camera:'))
  with check (not starts_with(coalesce((select realtime.topic()), ''), 'board-camera:'));

commit;
