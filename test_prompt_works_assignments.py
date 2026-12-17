"""Назначение через серверную схему, затем те же RPC из браузера под разными ролями."""
import json
from pathlib import Path
from uuid import uuid4

from test_prompt15_works_schema import PG, SUPABASE_STUB, T1, T2

ROOT = Path(__file__).resolve().parent
STUDENT = '33333333-3333-4333-8333-333333333333'
OTHER = '44444444-4444-4444-8444-444444444444'
CARD = '55555555-5555-4555-8555-555555555555'
TITLE = 'Домашняя для тестового ученика'


def init(pg):
    pg.ok(SUPABASE_STUB)
    pg.ok(f"""
        alter table auth.users add column email text,
          add column email_confirmed_at timestamptz, add column raw_app_meta_data jsonb, add column created_at timestamptz,
          add column banned_until timestamptz;
        create table public.profiles(id uuid primary key, email text);
        insert into auth.users (id,email,email_confirmed_at) values
          ('{STUDENT}','mathh-assigned@example.invalid',now()), ('{OTHER}','mathh-other@example.invalid',now());
        update auth.users set email='mathh-teacher@example.invalid',raw_app_meta_data='{{"is_owner":true}}',email_confirmed_at=now() where id='{T1}';
        update auth.users set email='mathh-teacher2@example.invalid',raw_app_meta_data='{{"is_owner":true}}',email_confirmed_at=now() where id='{T2}';
        create role service_role nologin;
    """)
    for name in ('access-schema.sql','cabinet-schema.sql','works-schema.sql','works-assignments-migration.sql'):
        pg.ok((ROOT/name).read_text())
    pg.ok(f"""
        insert into public.access_emails(email,role,user_id) values
          ('mathh-assigned@example.invalid','student','{STUDENT}'), ('mathh-other@example.invalid','student','{OTHER}') on conflict(email) do nothing;
        insert into public.students(id,owner,name,account_email) values
          ('{CARD}','{T1}','Учебный Ученик','mathh-assigned@example.invalid');
    """)


def lit(value):
    return "'" + str(value).replace("'", "''") + "'"


def scenario(pg):
    A = 'authenticated'
    card_ver = pg.ok(f"select updated_at from public.students where id='{CARD}'")
    deadline = pg.ok("select clock_timestamp() + interval '1 hour'")
    source_id, operation = uuid4(), uuid4()
    blocks = [{'type':'task','id':'first','name':'Учебное задание','task':{'kind':'number','correct':'4'}},
              {'type':'task','id':'second','name':'Ещё задание','task':{'kind':'number','correct':'7'}}]
    source = {'type':'draft','id':str(source_id),'version':1,'title':TITLE,'blocks':blocks,'settings':{'attempts':2}}
    create = f"select public.work_assign_homework('{operation}','{CARD}',{lit(card_ver)},{lit(deadline)},{lit(json.dumps(source))})"
    bad = lambda query, role, uid, code: code in (pg.fails(query,role,uid) or '')
    assert bad(create,'anon',None,'permission denied') and bad(create,A,OTHER,'assignment_access')
    assert bad(create,A,T2,'assignment_student_changed')
    assert bad(create.replace(lit(card_ver),"'2000-01-01'"),A,T1,'assignment_student_changed')
    assert bad(create.replace(lit(deadline),"'2000-01-01'"),A,T1,'assignment_due')
    legal = json.loads(pg.ok(create,A,T1))
    assert legal['student_id']==CARD and legal['tasks']==['first','second'] and legal['source_id']==str(source_id)
    assert json.loads(pg.ok(create.replace(str(operation),str(uuid4())),A,T1))==legal
    assert bad(create.replace(lit(deadline),"'2099-01-01'"),A,T1,'assignment_exists')
    receipt=f"select public.work_assignment_receipt('{CARD}','draft','{source_id}')"
    assert json.loads(pg.ok(receipt,A,T1))==legal and pg.ok(receipt,A,OTHER)==''
    code = pg.ok(f"select code from public.work_variants where work_id='{legal['work_id']}'",A,T1)
    assert pg.ok(f"select count(*) from public.works where id='{legal['work_id']}'",A,STUDENT)=='0'
    assert pg.ok('select public.work_my_assignments()',A,OTHER)=='[]'
    assert json.loads(pg.ok('select public.work_my_assignments()',A,STUDENT))[0]['code']==code
    assert bad(f"select mathh_work_private.work_open('{code}')",A,OTHER,'permission denied')
    assert pg.ok(f"select public.work_open('{code}')",'anon')==''
    assert pg.ok(f"select public.work_open('{code}')",A,OTHER)==''
    data = json.loads(pg.ok(f"select public.work_open('{code}')",A,STUDENT))
    assert data['assigned'] and not data['overdue'] and data['variant']['blocks']==blocks
    begin = f"select public.work_start('{code}','Чужое имя')"
    assert bad(begin,A,OTHER,'work_not_found')
    attempt = json.loads(pg.ok(begin,A,STUDENT))
    again = json.loads(pg.ok(begin,A,STUDENT))
    assert attempt['name']=='Учебный Ученик' and again['existing'] and again['attempt']==attempt['attempt']
    q = "'%s','%s'" % (attempt['attempt'],attempt['secret'])
    answer = f"select public.work_save_answer({q},'{{\"task_id\":\"first\",\"status\":\"ok\",\"value\":4,\"tries\":1}}',0)"
    assert bad(answer,A,OTHER,'attempt_not_found')
    assert json.loads(pg.ok(answer,A,STUDENT))['ok']
    assert json.loads(pg.ok(f"select public.work_resume({q})",A,STUDENT))['answers'][0]['task_id']=='first'
    pg.ok(f"update auth.users set banned_until=now()+interval '1 day' where id='{STUDENT}'")
    assert pg.ok(f"select public.work_open('{code}')",A,STUDENT)==''
    assert bad(answer,A,STUDENT,'attempt_not_found')
    pg.ok(f"update auth.users set banned_until=null where id='{STUDENT}'")
    pg.ok(f"update public.works set closed=true where id='{legal['work_id']}'")
    assert bad(f"select public.work_finish({q},0)",A,STUDENT,'work_closed')
    pg.ok(f"update public.works set closed=false where id='{legal['work_id']}'")
    pg.ok(f"update mathh_work_private.assignments set due_at=now()-interval '1 minute' where id='{operation}'")
    assert bad(begin,A,STUDENT,'assignment_due') and bad(answer,A,STUDENT,'assignment_due')
    assert bad(f"select public.work_finish({q},0)",A,STUDENT,'assignment_due')
    assert len(json.loads(pg.ok(f"select public.work_resume({q})",A,STUDENT))['answers'])==1
    assert json.loads(pg.ok('select public.work_my_assignments()',A,STUDENT))[0]['status']=='overdue'
    pg.ok(f"update public.students set account_email='mathh-other@example.invalid' where id='{CARD}'")
    assert pg.ok(f"select public.work_open('{code}')",A,STUDENT)==''
    assert pg.ok(f"select public.work_open('{code}')",A,OTHER)==''
    print('PostgreSQL: назначение, две роли ученика, аноним, идемпотентность, закрытие срока и смена привязки',flush=True)


def main():
    pg=PG()
    try:
        init(pg)
        pg.ok((ROOT/'works-assignments-migration.sql').read_text())
        scenario(pg)
    finally:
        pg.stop()


if __name__=='__main__':
    main()
