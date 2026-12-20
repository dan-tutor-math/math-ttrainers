"""Локальные Supabase Auth и PostgREST, сессии трёх вымышленных аккаунтов.

PGBIN/PATH, AUTH_BIN и POSTGREST_BIN указывают на локальные официальные сборки.
Используются временная база и только loopback. Storage нужен лишь как схема.
"""
import base64
import functools
import hashlib
import hmac
import http.client
import http.server
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from playwright.sync_api import expect, sync_playwright
from test_prompt15_works_schema import PG, SUPABASE_STUB

ROOT = Path(__file__).resolve().parent
BUILD = Path.home()/'.local/share/mathh-harness/assignments-test'
AUTH_BIN = Path(os.environ.get('AUTH_BIN', BUILD/'auth'))
REST_BIN = Path(os.environ.get('POSTGREST_BIN', BUILD/'postgrest'))
JWT_SECRET = secrets.token_urlsafe(48)
TITLE = 'Учебная домашняя · живой стенд'


def port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def jwt_anon():
    def b64(raw): return base64.urlsafe_b64encode(raw).decode().rstrip('=')
    head = b64(b'{"alg":"HS256","typ":"JWT"}')
    body = b64(json.dumps({'role':'anon','exp':int(time.time())+600}).encode())
    value = f'{head}.{body}'
    return value+'.'+b64(hmac.new(JWT_SECRET.encode(), value.encode(), hashlib.sha256).digest())


def json_http(url, data=None, token=None):
    headers = {'Content-Type':'application/json'}
    if token: headers['Authorization'] = 'Bearer '+token
    req = urllib.request.Request(url, json.dumps(data).encode() if data is not None else None, headers)
    with urllib.request.urlopen(req,timeout=12) as res:
        return json.load(res)


def wait_for_api(proc,url,log):
    stop=time.monotonic()+22
    while time.monotonic()<stop:
        if proc.poll() is not None: break
        try:
            with urllib.request.urlopen(url,timeout=1) as r:
                if r.status==200: return
        except (OSError,urllib.error.URLError): time.sleep(.15)
    lines=log.read_text().splitlines()[-9:]
    raise RuntimeError(f'Локальный API не запустился: {lines}')


def bootstrap(pg):
    # Auth создаёт собственные таблицы и миграции. Роли и storage — из
    # принятой в проекте установки базы перед загрузкой SQL Mathh.
    fixture=SUPABASE_STUB
    storage=fixture[fixture.index('create schema storage;'):]
    pg.ok('''create role anon nologin;
      create role authenticated nologin;
      create role postgres nologin;
      create role service_role nologin;
      create role authenticator login noinherit;
      grant anon, authenticated to authenticator;
      create schema auth;
      create table public.profiles (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable set search_path='' as
        $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
          nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
      grant usage on schema auth,public to anon,authenticated;
      grant execute on function auth.uid() to anon,authenticated;'''+storage)


def serve_web(auth_port,rest_port,anon):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*_): pass
        def do_GET(self):
            if self.path.split('?',1)[0]=='/supabase-config.js':
                body = ('window.SUPABASE_CONFIG='+json.dumps({'url':self.origin,'anonKey':anon})).encode()
                self.send_response(200)
                self.send_header('Content-Type','application/javascript')
                self.end_headers(); self.wfile.write(body); return
            if self.path.startswith(('/rest/v1/','/auth/v1/')): return self.proxy()
            return super().do_GET()
        def proxy(self):
            prefix, target = ('/rest/v1',rest_port) if self.path.startswith('/rest/v1/') else ('/auth/v1',auth_port)
            if not self.path.startswith(prefix+'/'): return self.send_error(404)
            headers={k:v for k,v in self.headers.items() if k.lower() not in ('host','connection','accept-encoding')}
            data=self.rfile.read(int(self.headers.get('Content-Length',0))) or None
            conn=http.client.HTTPConnection('127.0.0.1',target,timeout=18)
            try:
                conn.request(self.command,self.path[len(prefix):],body=data,headers=headers)
                result=conn.getresponse(); payload=result.read()
                self.send_response(result.status)
                for name,val in result.getheaders():
                    if name.lower() in ('content-type','content-range','range-unit','www-authenticate','location','preference-applied'):
                        self.send_header(name,val)
                self.send_header('Content-Length',str(len(payload))); self.end_headers()
                if self.command!='HEAD': self.wfile.write(payload)
            finally: conn.close()
        do_POST=do_PATCH=do_DELETE=do_HEAD=proxy
    class Server(http.server.ThreadingHTTPServer):
        # Кабинет одновременно загружает много собственных модулей.
        request_queue_size=128
    server=Server(('127.0.0.1',0),functools.partial(Handler,directory=ROOT))
    Handler.origin=f'http://127.0.0.1:{server.server_port}'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server,Handler.origin


def create_user(origin, label, owner=False, pg=None):
    email=f'mathh-{label}-{secrets.token_hex(4)}@example.org'
    data={'email':email,'password':secrets.token_urlsafe(32)}
    user=json_http(origin+'/auth/v1/signup',data)['user']
    uid=user['id']
    app={'is_owner':True,'mathh_role':'teacher'} if owner else {'mathh_role':'student'}
    pg.ok(f"update auth.users set raw_app_meta_data='{json.dumps(app)}' where id='{uid}'")
    session=json_http(origin+'/auth/v1/token?grant_type=password',data)
    return {'uid':uid,'email':email,'tokens':{k:session[k] for k in ('access_token','refresh_token')}}


def browser_case(browser,origin,teacher,pupil,other,pg):
    def client(user=None):
        ctx=browser.new_context(locale='ru-RU',timezone_id='Europe/Moscow',
            viewport={'width':390,'height':800} if browser.browser_type.name=='webkit' else {'width':1280,'height':850},
            color_scheme='dark' if browser.browser_type.name=='webkit' else 'light')
        ctx.route('**/*',lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
        page=ctx.new_page()
        if user:
            page.goto(origin+'/work.html')
            page.evaluate('async tokens=>{const r=await WorksCloud.client().auth.setSession(tokens); if(r.error) throw Error(r.error.message);}',user['tokens'])
        return page
    t=client(teacher)
    source=t.evaluate('''title=>WorksCloud.saveWork({title,kind:'hw',settings:{attempts:2},variants:[{num:1,blocks:[
      {id:'seed',type:'card',card:'fipi:4F57B2',slug:'oge9',name:'Уравнение',mode:'exam',tkey:'fipi:oge:4F57B2',task:{kind:'number',correct:2}}
    ]}]})''',TITLE)
    source_code=source['variants'][0]['code']
    t.goto(origin+'/works.html#/edit/'+source['id'])
    t.locator('#wkAssignTop').click()
    expect(t.locator('#wkAssignment')).to_be_visible()
    def centered():
        box=t.locator('#wkAssignment').bounding_box()
        viewport=t.viewport_size
        assert abs(box['x']+(box['width']/2)-viewport['width']/2)<2, box
        assert abs(box['y']+(box['height']/2)-viewport['height']/2)<2, box
        assert box['width']<viewport['width']
    centered()
    picker=t.locator('#wkAssignStudent')
    expect(picker.locator('option',has_text='Учебный Получатель')).to_have_count(1)
    picker.click()
    menu=t.locator('#mathh-select-options')
    expect(menu).to_be_visible()
    expect(menu.get_by_role('option',name='Учебный Получатель',exact=False)).to_contain_text('аккаунт не привязан')
    original=t.locator('html').get_attribute('data-theme')
    surface=t.locator('#wkAssignment').evaluate('e=>getComputedStyle(e).backgroundColor')
    t.evaluate("theme=>document.documentElement.dataset.theme=theme", 'dark' if original=='light' else 'light')
    assert t.locator('#wkAssignment').evaluate('e=>getComputedStyle(e).backgroundColor')!=surface
    chosen=menu.get_by_role('option',selected=True)
    colors=set()
    for palette in (None,{'id':'rus'},{'id':'custom','color':'#286e43'}):
        t.evaluate('value=>MathhAccent.preview(value)',palette)
        colors.add(chosen.evaluate("e=>getComputedStyle(e,'::after').borderBottomColor"))
    assert len(colors)==3, colors
    t.evaluate("theme=>{MathhAccent.preview();document.documentElement.dataset.theme=theme}",original)
    picker.press('Escape')
    expect(menu).to_be_hidden()
    expect(t.locator('#wkAssignment')).to_be_visible()
    picker.click()
    menu.get_by_role('option',name='Учебный Получатель',exact=False).click()
    expect(picker).to_have_value(pupil['card'])
    expect(t.locator('#wkAssignApply')).to_be_disabled()
    expect(t.locator('#wkAssignStatus')).to_contain_text('Учебный Получатель')
    with t.context.expect_page() as card_tab:
        t.locator('#wkAssignOpenCard').click()
    card=card_tab.value
    card.wait_for_load_state('domcontentloaded')
    email=card.get_by_label('Почта аккаунта Mathh')
    expect(email).to_have_value('',timeout=30000)
    email.fill('incorrect')
    card.locator('#cSave').click()
    expect(card.locator('#cMsg')).to_contain_text('почту')
    email.fill('  '+pupil['email'].upper()+'  ')
    card.locator('#cSave').click()
    expect(card.locator('#cMsg')).to_have_text('Сохранено')
    assert pg.ok(f"select account_email from public.students where id='{pupil['card']}'")==pupil['email']
    card.close()
    t.locator('#wkAssignRefresh').click()
    expect(picker).to_have_value(pupil['card'])
    expect(t.locator('#wkAssignApply')).to_be_enabled()
    centered()
    due=t.evaluate('''()=>{const t=new Date(Date.now()+3600e3); return new Date(t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)}''')
    t.locator('#wkAssignDue').fill(due)
    t.locator('#wkAssignApply').click()
    expect(t.locator('#wkAssignPreview')).to_contain_text('Получатель')
    assert pg.ok('select count(*) from mathh_work_private.assignments')=='0'
    t.locator('#wkAssignApply').click()
    expect(t.locator('#wkAssignment')).to_be_hidden(timeout=12000)
    v = pg.ok("select v.code from public.work_variants v join mathh_work_private.assignments a on a.work_id=v.work_id")
    assert v and v!=source_code
    assert pg.ok('select recipient from mathh_work_private.assignments')==pupil['uid']
    p=client(pupil)
    p.goto(origin+'/works.html')
    expect(p.locator('#wTitle')).to_have_text('Мои домашние работы')
    expect(p.get_by_role('link',name=TITLE)).to_have_count(1)
    p.get_by_role('link',name=TITLE).click()
    expect(p.locator('#wDue')).to_contain_text('Срок сдачи:')
    expect(p.locator('#wName')).to_be_hidden()
    p.locator('#wStart').click()
    expect(p.locator('#scrTask')).to_be_visible()
    assert pg.ok('select student_name from public.work_attempts')=='Учебный Получатель'
    wrong=client(other)
    wrong.goto(origin+'/work.html?mine=1')
    expect(wrong.locator('#assignedList')).to_have_text('Назначенных домашних работ пока нет.')
    wrong.goto(origin+'/work.html?c='+v)
    expect(wrong.locator('#errText')).to_have_text('Работа не найдена')
    anonymous=client()
    anonymous.goto(origin+'/work.html?c='+v)
    expect(anonymous.locator('#errText')).to_have_text('Работа не найдена')
    anonymous.goto(origin+'/work.html?c='+source_code)
    expect(anonymous.locator('#scrStart')).to_be_visible()
    expect(anonymous.locator('#wName')).to_be_visible()
    pg.ok("update mathh_work_private.assignments set due_at=now()-interval '1 minute'")
    p.reload()
    expect(p.locator('#errText')).to_have_text('Срок сдачи прошёл')
    assert pg.ok('select count(*) from mathh_work_private.assignments')=='1'
    # Черновик по уроку остаётся локальной исходной версией. В базе появляется
    # только новое личное назначение, без промежуточного публичного варианта.
    lesson=t.evaluate('''async ({owner,student})=>{
      const report={owner,studentId:student,studentName:'Учебный Получатель',reportId:'live-assignment',
        startedAt:Date.now()-7200e3,endedAt:Date.now()-3600e3,topics:[]};
      localStorage.setItem('lessonReports:v1:'+owner+':lesson:'+student+':live-assignment',JSON.stringify(report));
      const id=encodeURIComponent(LessonHomework.lessonId(report)), key=owner+':'+id;
      await LessonHomework.writeDraft(key,0,{creationId:crypto.randomUUID(),editor:{title:'Итог урока для проверки',
        kind:'hw',settings:{attempts:2},cur:0,variants:[{id:null,code:null,num:1,blocks:[{id:'lesson-card',type:'card',
          card:'fipi:4F57B2',slug:'oge9',name:'Уравнение',mode:'exam',tkey:'fipi:oge:4F57B2',task:{kind:'number',correct:2}}]}]}});
      return {id,key};
    }''',{'owner':teacher['uid'],'student':pupil['card']})
    t.goto(origin+'/works.html#/lesson/'+lesson['id'])
    # Ученик урока виден даже при отсутствии привязки, получатель другого урока
    # не подставляется. После восстановления связи работаем с тем же черновиком.
    pg.ok(f"update public.students set account_email=null where id='{pupil['card']}'")
    t.locator('#wkAssignTop').click()
    expect(t.locator('#wkAssignment')).to_be_visible()
    expect(picker).to_have_value(pupil['card'])
    expect(picker.locator('option')).to_have_count(1)
    expect(t.locator('#wkAssignApply')).to_be_disabled()
    expect(t.locator('#wkAssignStatus')).to_contain_text('Учебный Получатель')
    centered()
    pg.ok(f"update public.students set account_email='{pupil['email']}' where id='{pupil['card']}'")
    t.locator('#wkAssignRefresh').click()
    expect(t.locator('#wkAssignApply')).to_be_enabled()
    expect(picker).to_have_value(pupil['card'])
    t.locator('#wkAssignDue').fill(due)
    t.locator('#wkAssignApply').click()
    expect(t.locator('#wkAssignPreview')).to_contain_text('Итог урока для проверки')
    t.locator('#wkAssignApply').click()
    expect(t.locator('#wkAssignment')).to_be_hidden(timeout=12000)
    assert pg.ok("select count(*) from mathh_work_private.assignments where source_type='draft'")=='1'
    assert pg.ok('select count(*) from public.works')=='3'
    assert t.evaluate('key=>LessonHomework.draft(key).then(d=>!d.workId && !!d.editor)',lesson['key'])
    for page in [t,p,wrong,anonymous]: page.context.close()
    print(f'{browser.browser_type.name}: реальный Supabase Auth и PostgREST, запись работы и черновика урока, назначенный ученик, отказ остальным, срок, обычная ссылка',flush=True)


def main():
    pg=PG()
    processes=[]
    web=None
    auth_port,rest_port=port(),port()
    db=f'host={pg.sock} port=54329 user=tsuper dbname=postgres sslmode=disable'
    url=f'postgresql://tsuper@/postgres?host={urllib.parse.quote(pg.sock,safe="")}&port=54329&sslmode=disable&search_path=auth%2Cpublic'
    def launch(binary, name, env, health):
        log=Path(pg.dir)/(name+'.log')
        with log.open('wb') as stream:
            proc=subprocess.Popen([str(binary)],cwd=AUTH_BIN.parent,env={**os.environ,**env},stdout=stream,stderr=subprocess.STDOUT)
        processes.append(proc)
        wait_for_api(proc,health,log)
    try:
        bootstrap(pg)
        web,origin=serve_web(auth_port,rest_port,jwt_anon())
        launch(AUTH_BIN,'auth',{'API_EXTERNAL_URL':origin+'/auth/v1','GOTRUE_SITE_URL':origin,
            'GOTRUE_API_HOST':'127.0.0.1','PORT':str(auth_port),'GOTRUE_API_PORT':str(auth_port),
            'GOTRUE_DB_DRIVER':'postgres','GOTRUE_DB_DATABASE_URL':url,'GOTRUE_DB_NAMESPACE':'auth',
            'GOTRUE_DB_MIGRATIONS_PATH':str(AUTH_BIN.parent/'migrations'),'GOTRUE_JWT_SECRET':JWT_SECRET,
            'GOTRUE_JWT_EXP':'3600','GOTRUE_EXTERNAL_EMAIL_ENABLED':'true','GOTRUE_MAILER_AUTOCONFIRM':'true',
            'GOTRUE_DISABLE_SIGNUP':'false','GOTRUE_JWT_DEFAULT_GROUP_NAME':'authenticated','GOTRUE_RATE_LIMIT_EMAIL_SENT':'100'},
            f'http://127.0.0.1:{auth_port}/health')
        try:
            teacher=create_user(origin,'teacher',owner=True,pg=pg)
            pupil=create_user(origin,'learner',pg=pg)
            other=create_user(origin,'other',pg=pg)
        except urllib.error.HTTPError as error:
            reason=json.loads(error.read()).get('msg')
            info=[json.loads(line) for line in (Path(pg.dir)/'auth.log').read_text().splitlines() if line.startswith('{')]
            last=next((x for x in reversed(info) if x.get('level')=='error'),{})
            raise RuntimeError(f'Тестовый вход: {error.code}, {reason}, {last.get("error")}') from error
        for file in ('access-schema.sql','cabinet-schema.sql','works-schema.sql','works-assignments-migration.sql'):
            pg.ok((ROOT/file).read_text())
        launch(REST_BIN,'rest',{'PGRST_DB_URI':db.replace('user=tsuper','user=authenticator'),
            'PGRST_DB_SCHEMAS':'public','PGRST_DB_ANON_ROLE':'anon','PGRST_JWT_SECRET':JWT_SECRET,
            'PGRST_SERVER_HOST':'127.0.0.1','PGRST_SERVER_PORT':str(rest_port)},f'http://127.0.0.1:{rest_port}/')
        for name,account in [('Учебный Получатель',pupil),('Учебный Второй',other)]:
            account['card']=pg.ok(f"insert into public.students(owner,name,account_email) values ('{teacher['uid']}','{name}','{account['email']}') returning id")
        with sync_playwright() as pw:
            for engine in (pw.chromium,pw.webkit):
                pg.ok(f"update public.students set account_email=null where id='{pupil['card']}'")
                with engine.launch() as browser:
                    browser_case(browser,origin,teacher,pupil,other,pg)
                # Очищаем только временную учебную базу между движками.
                pg.ok('truncate public.works cascade')
    finally:
        if web:
            web.shutdown(); web.server_close()
        for proc in reversed(processes):
            proc.terminate(); proc.wait(timeout=8)
        pg.stop()


if __name__=='__main__': main()
