-- Одно приглашение преподавателя. Личный адрес канала выдаётся только после допуска.
begin;
create schema if not exists mathh_lessons;
revoke all on schema mathh_lessons from public, anon, authenticated;
create table if not exists mathh_lessons.rooms (
  owner uuid primary key references auth.users on delete cascade,
  link uuid unique not null default gen_random_uuid(),
  invite uuid unique, run uuid, host uuid, roster uuid[] not null default '{}', page text, live timestamptz
);
create table if not exists mathh_lessons.visits (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references mathh_lessons.rooms on delete cascade,
  run uuid not null, device bytea not null, account uuid, label text not null, permanent boolean not null,
  student uuid references public.students on delete cascade,
  ticket uuid not null default gen_random_uuid(), state text not null default 'waiting',
  seen timestamptz not null default now(), unique(owner,run,device)
);
-- В кабинете остаются только подтверждённые постоянные приглашения.
create table if not exists mathh_lessons.saved (
  owner uuid not null references mathh_lessons.rooms on delete cascade,
  account uuid not null references auth.users on delete cascade,
  student uuid not null references public.students on delete cascade,
  primary key(owner,account)
);
alter table mathh_lessons.saved enable row level security;
create unique index if not exists one_participant on mathh_lessons.visits(owner,run,student)
  where state='in';
revoke all on all tables in schema mathh_lessons from public, anon, authenticated;
alter table mathh_lessons.rooms enable row level security;
alter table mathh_lessons.visits enable row level security;

create or replace function public.mathh_lesson(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, mathh_lessons as $$
declare
  me uuid := auth.uid();
  op text := p->>'op';
  r rooms%rowtype;
  v visits%rowtype;
  dev bytea;
  ids uuid[];
  sid uuid;
  people jsonb;
  linked uuid;
begin
  if op='mine' and me is not null then
    select coalesce(jsonb_agg(jsonb_build_object('link',r0.link,'name',s.name) order by s.name),'[]') into people
      from saved a join rooms r0 on r0.owner=a.owner
      join public.students s on s.owner=a.owner and s.id=a.student
      where a.account=me and s.archived_at is null;
    return jsonb_build_object('links',people);
  end if;
  if op = 'enter' then
    select * into r from rooms where link=(p->>'link')::uuid or invite=(p->>'link')::uuid for share;
    if not found then return '{"status":"invalid"}'; end if;
    if r.run is null or r.live < now()-interval '30 seconds' then return '{"status":"idle"}'; end if;
    if coalesce(p->>'run','')<>'' and (p->>'run')::uuid <> r.run then return '{"status":"ended"}'; end if;
    if (p->>'device') is null then raise exception 'device'; end if;
    dev := sha256(convert_to((p->>'device')::uuid::text || r.link::text, 'UTF8'));
    if p->>'mode'='account' then
      if me is null then return '{"status":"login"}'; end if;
      select s.id into linked from public.students s join auth.users u on lower(u.email)=s.account_email
        where u.id=me and s.owner=r.owner and s.id=any(r.roster) and s.archived_at is null limit 1;
    else me := null; end if;
    select * into v from visits where owner=r.owner and run=r.run and device=dev for update;
    if not found then
      if linked is null and nullif(btrim(p->>'name'),'') is null then return '{"status":"name"}'; end if;
      if (select count(*) from visits where owner=r.owner and run=r.run and state='waiting')>=80 then return '{"status":"busy"}'; end if;
      insert into visits(owner,run,device,account,label,student,permanent)
        values(r.owner,r.run,dev,me,coalesce(nullif(left(btrim(p->>'name'),40),''),'Ученик'),linked,r.link=(p->>'link')::uuid)
        on conflict(owner,run,device) do update set seen=now() returning * into v;
    end if;
    if v.account is distinct from me then return '{"status":"denied"}'; end if;
    if v.state='in' and v.student=any(r.roster) and exists(select from public.students where id=v.student and owner=r.owner and archived_at is null) then
      return jsonb_build_object('status','in','run',r.run,'ticket',v.ticket,'page',r.page);
    end if;
    return jsonb_build_object('status',case when v.state='waiting' then 'waiting' else 'ended' end,'run',r.run);
  end if;
  if me is null or not exists(select from public.access_emails where user_id=me and role='teacher') then
    raise exception 'teacher only' using errcode='42501';
  end if;
  if op='create' then insert into rooms(owner) values(me) on conflict do nothing; end if;
  select * into r from rooms where owner=me for update;
  if not found then return '{"status":"off"}'; end if;
  if op in ('create','info') then return jsonb_build_object('link',r.link); end if;
  if op='rotate' then
    update rooms set link=gen_random_uuid(),invite=null,run=null,host=null,roster='{}',live=null where owner=me returning * into r;
    delete from visits where owner=me;
    delete from saved where owner=me;
    return jsonb_build_object('link',r.link);
  end if;
  if (p->>'run') is null or (p->>'host') is null then raise exception 'missing run'; end if;
  if op='start' and (r.run is null or r.live < now()-interval '30 seconds') then
    delete from visits where owner=me;
    update rooms set invite=gen_random_uuid(),run=(p->>'run')::uuid,host=(p->>'host')::uuid where owner=me returning * into r;
  end if;
  if r.run is distinct from (p->>'run')::uuid or r.host is distinct from (p->>'host')::uuid then
    return '{"status":"conflict"}';
  end if;
  if op='end' then
    update rooms set invite=null,run=null,host=null,roster='{}',live=null where owner=me;
    delete from visits where owner=me;
    return '{"status":"ended"}';
  elsif op in ('start','tick') then
    select array_agg(distinct x::uuid) into ids from jsonb_array_elements_text(p->'roster') x;
    if ids is null or cardinality(ids)>100 or cardinality(ids)<>(select count(*) from public.students where owner=me and id=any(ids) and archived_at is null)
      or coalesce(p->>'page','') !~ '^[A-Za-z0-9_-]{1,120}$' then raise exception 'invalid roster or page'; end if;
    update rooms set roster=ids,page=p->>'page',live=clock_timestamp() where owner=me returning * into r;
    update visits set state='ended',ticket=gen_random_uuid() where owner=me and state='in' and not(student=any(ids));
  elsif op='allow' then
    sid := (p->>'student')::uuid;
    if sid is null or not(sid=any(r.roster)) or not exists(select from public.students where id=sid and owner=me and archived_at is null) then raise exception 'invalid student'; end if;
    update visits set student=sid,state='in',ticket=gen_random_uuid()
      where owner=me and run=r.run and id=(p->>'visit')::uuid and state='waiting' returning * into v;
    if found and v.permanent and v.account is not null then
      insert into saved(owner,account,student) values(me,v.account,sid)
        on conflict(owner,account) do update set student=excluded.student;
    end if;
  elsif op='deny' then
    update visits set state='ended',ticket=gen_random_uuid() where owner=me and run=r.run and id=(p->>'visit')::uuid returning * into v;
    if found and v.account is not null then delete from saved where owner=me and account=v.account; end if;
  else raise exception 'invalid operation'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',label,'student',student,'account',account is not null,
    'state',state,'ticket',case when state='in' then ticket end) order by seen),'[]') into people
    from visits where owner=me and run=r.run and state in ('waiting','in');
  return jsonb_build_object('status','ready','invite',r.invite,'people',people);
end $$;
revoke all on function public.mathh_lesson(jsonb) from public;
grant execute on function public.mathh_lesson(jsonb) to anon, authenticated;
-- Канал открывается по отдельному случайному билету после допуска.
-- Обычная ссылка и идентификатор заявки не являются билетами.
create unique index if not exists visit_ticket on mathh_lessons.visits(ticket);
create or replace function mathh_lessons.allowed_topic() returns boolean
language sql stable security definer set search_path = pg_catalog, mathh_lessons as $$
  select exists(
    select 1 from visits v join rooms r on r.owner=v.owner and r.run=v.run
    where v.state='in' and v.student=any(r.roster) and r.live>now()-interval '30 seconds'
      and 'lesson:'||v.ticket::text = realtime.topic()
  )
$$;
revoke all on function mathh_lessons.allowed_topic() from public;
grant execute on function mathh_lessons.allowed_topic() to anon, authenticated;
do $policies$
begin
  if not exists (select from pg_policies where schemaname='realtime' and tablename='messages' and policyname='mathh_lesson_read') then
    create policy mathh_lesson_read on realtime.messages for select to anon, authenticated
      using (extension='broadcast' and topic=(select realtime.topic()) and (select mathh_lessons.allowed_topic()));
  end if;
  if not exists (select from pg_policies where schemaname='realtime' and tablename='messages' and policyname='mathh_lesson_write') then
    create policy mathh_lesson_write on realtime.messages for insert to anon, authenticated
      with check (extension='broadcast' and topic=(select realtime.topic()) and (select mathh_lessons.allowed_topic()));
  end if;
end $policies$;
commit;
