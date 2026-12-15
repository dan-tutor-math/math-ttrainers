// Проверка той же функции PostgreSQL, которую вызывает клиент, без сетевого доступа.
const {PGlite}=require('@electric-sql/pglite');
const {readFileSync}=require('node:fs');
const {createInterface}=require('node:readline');
const assert=require('node:assert/strict');
const db=new PGlite();
const teacher='00000000-0000-4000-8000-000000000001', student='00000000-0000-4000-8000-000000000002';
const id=n=>'10000000-0000-4000-8000-00000000000'+n;
const rpc=async(uid,p)=>{
  await db.query("select set_config('app.uid',$1,false)",[uid||'']);
  return (await db.query('select public.mathh_lesson($1) as r',[JSON.stringify(p)])).rows[0].r;
};
(async()=>{
  await db.exec(`create role anon; create role authenticated;
  create schema realtime;
  create table realtime.messages(topic text,extension text);
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable as $$select current_setting('realtime.topic', true)$$;
  grant usage on schema realtime to anon, authenticated;
  grant select,insert on realtime.messages to anon, authenticated;
  create schema auth;
  create table auth.users(id uuid primary key,email text);
  create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
  create table public.students(id uuid primary key,owner uuid,account_email text,archived_at timestamptz,name text default 'Петя');
  create table public.access_emails(user_id uuid,role text);`);
  await db.query("insert into auth.users values ($1,'teach@test'),($2,'pupil@test')",[teacher,student]);
  await db.query("insert into public.access_emails values ($1,'teacher'),($2,'student')",[teacher,student]);
  for(let n=1;n<5;n++)await db.query('insert into public.students(id,owner,account_email,archived_at) values($1,$2,$3,null)',[id(n),n===4?student:teacher,n===1?'pupil@test':null]);
  await db.exec(readFileSync('group-lessons.sql','utf8'));
  await assert.rejects(rpc(null,{op:'create'}));
  await assert.rejects(rpc(student,{op:'info'}));
  const {link}=await rpc(teacher,{op:'create'});
  const args={run:crypto.randomUUID(),host:crypto.randomUUID(),roster:[id(1),id(2)],page:'oge8'};
  await assert.rejects(rpc(teacher,{op:'start',...args,roster:[id(4)]}));
  await rpc(teacher,{op:'start',...args});
  const guest={op:'enter',link,device:crypto.randomUUID(),name:'Гость'};
  assert.equal((await rpc(null,guest)).status,'waiting');
  const visit=(await rpc(teacher,{op:'tick',...args})).people[0].id;
  await assert.rejects(rpc(null,{op:'allow',...args,visit,student:id(1)}));
  await rpc(teacher,{op:'allow',...args,visit,student:id(1)});
  const {ticket}=await rpc(null,guest);
  assert.ok(ticket);
  const channelAccess=async (key,allowed)=>{
    const topic='lesson:'+key;
    await db.query("select set_config('realtime.topic',$1,false)",[topic]);
    await db.exec("set role anon");
    try{
      const publish=()=>db.query("insert into realtime.messages values($1,'broadcast')",[topic]);
      if(allowed) await publish();
      else await assert.rejects(publish(), /row-level security/);
      assert.equal((await db.query("select * from realtime.messages")).rows.length,allowed?1:0);
    }finally{await db.exec('reset role');}
  };
  await channelAccess(ticket,true);
  await channelAccess(visit,false);
  await channelAccess(link,false);
  assert.ok(!(await rpc(null,{...guest,device:crypto.randomUUID()})).ticket);
  await rpc(teacher,{op:'tick',...args,roster:[id(2)]});
  await channelAccess(ticket,false);
  assert.equal((await rpc(null,guest)).status,'ended');
  await rpc(teacher,{op:'end',...args});
  await rpc(teacher,{op:'rotate'});
  assert.equal((await rpc(null,guest)).status,'invalid');
  await db.exec('truncate mathh_lessons.rooms cascade');
  console.log('ready');
  for await(const line of createInterface({input:process.stdin})){
    try{const [who,p]=JSON.parse(line);console.log(JSON.stringify({data:await rpc(who,p)}));}
    catch(e){console.log(JSON.stringify({error:e.message}));}
  }
  await db.close();
})().catch(err=>{console.error(err);process.exit(1)});
