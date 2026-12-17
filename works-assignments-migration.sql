-- После works-schema.sql, cabinet-schema.sql и access-schema.sql.
-- Личное назначение создаёт отдельную работу и один вариант в одной транзакции.
-- Обычная ссылка сохраняет прежний договор. Для личной работы одного кода мало.
begin;

create schema if not exists mathh_work_private;
revoke all on schema mathh_work_private from public, anon, authenticated;

create table if not exists mathh_work_private.assignments (
  id uuid primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  recipient uuid not null references auth.users(id) on delete restrict,
  work_id uuid not null unique references public.works(id) on delete cascade,
  source_type text not null check (source_type in ('draft','work')),
  source_id uuid not null,
  source_hash text not null,
  source_versions jsonb not null,
  due_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (owner, student_id, source_type, source_id)
);
create index if not exists assignments_recipient_due on mathh_work_private.assignments(recipient, due_at, id);
alter table mathh_work_private.assignments enable row level security;
revoke all on table mathh_work_private.assignments from public, anon, authenticated;

do $$
begin
  if to_regprocedure('mathh_work_private.work_open(text)') is null then
    alter function public.work_open(text) set schema mathh_work_private;
    alter function public.work_start(text, text) set schema mathh_work_private;
    alter function public.work_resume(uuid, uuid) set schema mathh_work_private;
    alter function public.work_save_answer(uuid, uuid, jsonb, bigint) set schema mathh_work_private;
    alter function public.work_finish(uuid, uuid, bigint) set schema mathh_work_private;
  end if;
end $$;
revoke all on all functions in schema mathh_work_private from public, anon, authenticated;

create or replace function mathh_work_private.is_teacher(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_user and (u.banned_until is null or u.banned_until <= statement_timestamp())
      and (u.raw_app_meta_data ->> 'is_owner' = 'true' or exists (
      select 1 from public.access_emails a where a.user_id = u.id and a.email = lower(u.email) and a.role = 'teacher'
    ))
  )
$$;

create or replace function mathh_work_private.recipient_for(p_student uuid, p_owner uuid)
returns uuid language sql stable set search_path = '' as $$
  select u.id from public.students s
  join public.access_emails a on a.email = s.account_email and a.role = 'student'
  join auth.users u on u.id = a.user_id and lower(u.email) = a.email
  where s.id = p_student and s.owner = p_owner and s.archived_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until <= statement_timestamp())
$$;

create or replace function mathh_work_private.receipt(a mathh_work_private.assignments)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'work_id', a.work_id, 'student_id', a.student_id,
    'source_type', a.source_type, 'source_id', a.source_id, 'due_at', a.due_at,
    'created_at', a.created_at, 'title', w.title, 'source_versions', a.source_versions, 'blocks', v.blocks,
    'tasks', coalesce((select jsonb_agg(b->>'id' order by n)
      from jsonb_array_elements(v.blocks) with ordinality as x(b,n)
      where b->>'type' in ('task','card')), '[]'::jsonb))
  from public.works w join public.work_variants v on v.work_id = w.id and v.num = 1
  where w.id = a.work_id
$$;

-- Узнаём состояние после потери ответа по тому же материалу и ученику.
create or replace function public.work_assignment_receipt(p_student uuid, p_source_type text, p_source_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select mathh_work_private.receipt(a) from mathh_work_private.assignments a
  where a.owner = auth.uid() and mathh_work_private.is_teacher(auth.uid())
    and a.student_id = p_student and a.source_type = p_source_type and a.source_id = p_source_id
$$;

create or replace function public.work_assign_homework(
  p_id uuid, p_student uuid, p_student_version timestamptz, p_due timestamptz, p_source jsonb
)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  teacher uuid := auth.uid();
  recipient_id uuid;
  material_type text := p_source->>'type';
  material_id uuid := (p_source->>'id')::uuid;
  material_hash text := encode(sha256(convert_to(p_source::text, 'UTF8')), 'hex');
  student public.students%rowtype;
  source_work public.works%rowtype;
  source_variant public.work_variants%rowtype;
  saved mathh_work_private.assignments%rowtype;
  body jsonb;
  options jsonb;
  title text;
  assigned_work uuid;
begin
  if not mathh_work_private.is_teacher(teacher) then raise exception 'assignment_access'; end if;
  if p_id is null or p_student is null or material_id is null or p_due is null
    or not isfinite(p_due) or material_type is null or material_type not in ('work','draft') then
    raise exception 'assignment_invalid';
  end if;
  select s.* into student from public.students s where s.owner = teacher and s.id = p_student for share;
  if not found or student.archived_at is not null or student.updated_at is distinct from p_student_version then
    raise exception 'assignment_student_changed';
  end if;
  -- Блокируются только строки получателя и этого материала до конца транзакции.
  select u.id into recipient_id from public.access_emails a join auth.users u on u.id = a.user_id
  where a.email = student.account_email and a.role = 'student' and lower(u.email) = a.email
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= statement_timestamp())
    for share of a, u;
  if not found then raise exception 'assignment_no_account'; end if;
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('/', teacher, p_student, material_type, material_id), 0));
  select a.* into saved from mathh_work_private.assignments a
    where a.owner = teacher and a.student_id = p_student and a.source_type = material_type and a.source_id = material_id;
  if found then
    if saved.recipient is distinct from recipient_id or saved.due_at is distinct from p_due or saved.source_hash is distinct from material_hash then
      raise exception 'assignment_exists';
    end if;
    return mathh_work_private.receipt(saved);
  end if;
  if p_due <= clock_timestamp() then raise exception 'assignment_due'; end if;
  if material_type = 'work' then
    select w.* into source_work from public.works w where w.owner = teacher and w.id = (p_source->>'work_id')::uuid for share;
    if not found or source_work.kind <> 'hw' or source_work.updated_at is distinct from (p_source->>'work_version')::timestamptz
      or exists (select 1 from mathh_work_private.assignments a where a.work_id = source_work.id) then
      raise exception 'assignment_work_changed';
    end if;
    select v.* into source_variant from public.work_variants v where v.work_id = source_work.id and v.id = material_id for share;
    if not found or source_variant.updated_at is distinct from (p_source->>'version')::timestamptz then
      raise exception 'assignment_work_changed';
    end if;
    title := source_work.title;
    options := source_work.settings;
    body := source_variant.blocks;
  else
    title := btrim(p_source->>'title');
    options := p_source->'settings';
    body := p_source->'blocks';
  end if;
  if title is null or char_length(title) not between 1 and 200 or jsonb_typeof(options) is distinct from 'object'
    or jsonb_typeof(body) is distinct from 'array' or octet_length(body::text) > 3000000 then
    raise exception 'assignment_invalid';
  end if;
  if not exists (select 1 from jsonb_array_elements(body) b where b->>'type' in ('task','card'))
    or exists (select 1 from jsonb_array_elements(body) b where b->>'type' in ('task','card')
      and (b->>'id' is null or char_length(b->>'id') not between 1 and 64))
    or (select count(*) <> count(distinct b->>'id') from jsonb_array_elements(body) b where b->>'type' in ('task','card')) then
    raise exception 'assignment_invalid';
  end if;
  insert into public.works (owner, title, kind, settings)
  values (teacher, title, 'hw', (options - array['issuedTo','pickFor']) || '{"personalAssignment":true}'::jsonb) returning id into assigned_work;
  insert into public.work_variants (work_id, num, blocks) values (assigned_work, 1, body);
  insert into mathh_work_private.assignments (id, owner, student_id, recipient, work_id, source_type, source_id, source_hash, source_versions, due_at)
  values (p_id, teacher, p_student, recipient_id, assigned_work, material_type, material_id, material_hash, jsonb_build_array(p_source->'version',p_source->'work_version'), p_due)
  returning * into saved;
  return mathh_work_private.receipt(saved);
end $$;

create or replace function public.work_my_assignments()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', w.title, 'code', v.code, 'due_at', a.due_at,
    'status', case when t.finished_at is not null then 'finished' when w.closed then 'closed'
      when a.due_at <= statement_timestamp() then 'overdue' when t.id is not null then 'started' else 'new' end)
    order by a.due_at, a.id), '[]'::jsonb)
  from mathh_work_private.assignments a
  join public.works w on w.id = a.work_id
  join public.work_variants v on v.work_id = a.work_id and v.num = 1
  left join lateral (select x.id,x.finished_at from public.work_attempts x where x.variant_id = v.id order by x.started_at limit 1) t on true
  where a.recipient = auth.uid() and mathh_work_private.recipient_for(a.student_id, a.owner) = auth.uid()
$$;

create or replace function public.work_open(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  a mathh_work_private.assignments%rowtype;
  result jsonb;
  attempt jsonb;
begin
  select q.* into a from mathh_work_private.assignments q join public.work_variants v on v.work_id = q.work_id
  where v.code = upper(btrim(coalesce(p_code, '')));
  if not found then return mathh_work_private.work_open(p_code); end if;
  if a.recipient is distinct from auth.uid() or mathh_work_private.recipient_for(a.student_id, a.owner) is distinct from auth.uid() then return null; end if;
  result := mathh_work_private.work_open(p_code);
  select jsonb_build_object('attempt', x.id, 'secret', x.secret, 'name', x.student_name) into attempt
    from public.work_attempts x join public.work_variants v on v.id = x.variant_id
    where x.work_id = a.work_id and v.code = upper(btrim(p_code)) order by x.started_at limit 1;
  return result || jsonb_build_object('assigned', true, 'due_at', a.due_at, 'overdue', a.due_at <= statement_timestamp(), 'attempt_ref', attempt);
end $$;

create or replace function public.work_start(p_code text, p_name text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  a mathh_work_private.assignments%rowtype;
  name text;
  attempt jsonb;
begin
  select q.* into a from mathh_work_private.assignments q join public.work_variants v on v.work_id = q.work_id
  where v.code = upper(btrim(coalesce(p_code, ''))) for update of q;
  if not found then return mathh_work_private.work_start(p_code, p_name); end if;
  if a.recipient is distinct from auth.uid() or mathh_work_private.recipient_for(a.student_id, a.owner) is distinct from auth.uid() then raise exception 'work_not_found'; end if;
  if a.due_at <= clock_timestamp() then raise exception 'assignment_due'; end if;
  if exists (select 1 from public.works w where w.id = a.work_id and w.closed) then raise exception 'work_closed'; end if;
  select jsonb_build_object('attempt', x.id, 'secret', x.secret, 'name', x.student_name, 'started_at', x.started_at) into attempt
    from public.work_attempts x join public.work_variants v on v.id = x.variant_id
    where x.work_id = a.work_id and v.code = upper(btrim(p_code)) order by x.started_at limit 1;
  if found then return attempt || jsonb_build_object('existing',true); end if;
  select left(btrim(s.name), 60) into name from public.students s where s.id = a.student_id;
  return mathh_work_private.work_start(p_code, name);
end $$;

create or replace function mathh_work_private.guard_attempt(p_attempt uuid, p_secret uuid, p_write boolean)
returns void language plpgsql volatile set search_path = '' as $$
declare
  row record;
begin
  select a.recipient, a.student_id, a.owner, a.due_at, x.finished_at, w.closed into row
    from public.work_attempts x join public.works w on w.id = x.work_id
    left join mathh_work_private.assignments a on a.work_id = x.work_id
    where x.id = p_attempt and x.secret = p_secret;
  if not found then raise exception 'attempt_not_found'; end if;
  if row.recipient is null then return; end if;
  if row.recipient is distinct from auth.uid() or mathh_work_private.recipient_for(row.student_id, row.owner) is distinct from auth.uid() then raise exception 'attempt_not_found'; end if;
  if p_write and row.finished_at is null and row.closed then raise exception 'work_closed'; end if;
  if p_write and row.finished_at is null and row.due_at <= clock_timestamp() then raise exception 'assignment_due'; end if;
end $$;

create or replace function public.work_resume(p_attempt uuid, p_secret uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform mathh_work_private.guard_attempt(p_attempt, p_secret, false);
  return mathh_work_private.work_resume(p_attempt, p_secret);
end $$;

create or replace function public.work_save_answer(p_attempt uuid, p_secret uuid, p_answer jsonb, p_active_ms bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mathh_work_private.guard_attempt(p_attempt, p_secret, true);
  return mathh_work_private.work_save_answer(p_attempt, p_secret, p_answer, p_active_ms);
end $$;

create or replace function public.work_finish(p_attempt uuid, p_secret uuid, p_active_ms bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mathh_work_private.guard_attempt(p_attempt, p_secret, true);
  return mathh_work_private.work_finish(p_attempt, p_secret, p_active_ms);
end $$;

revoke all on all functions in schema mathh_work_private from public, anon, authenticated;
revoke all on function public.work_assignment_receipt(uuid,text,uuid), public.work_assign_homework(uuid,uuid,timestamptz,timestamptz,jsonb), public.work_my_assignments() from public, anon, authenticated;
grant execute on function public.work_assignment_receipt(uuid,text,uuid), public.work_assign_homework(uuid,uuid,timestamptz,timestamptz,jsonb), public.work_my_assignments() to authenticated;
revoke all on function public.work_open(text), public.work_start(text,text), public.work_resume(uuid,uuid), public.work_save_answer(uuid,uuid,jsonb,bigint), public.work_finish(uuid,uuid,bigint) from public;
grant execute on function public.work_open(text), public.work_start(text,text), public.work_resume(uuid,uuid), public.work_save_answer(uuid,uuid,jsonb,bigint), public.work_finish(uuid,uuid,bigint) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
