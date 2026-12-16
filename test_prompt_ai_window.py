"""Окно ИИ и реальный переход доска — главная с изолированной службой Mac."""
import http.server
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import urllib.request
import urllib.error
import mimetypes
from urllib.parse import urlsplit,unquote
from test_prompt53_cloud_stale_versions import FAKE_LIB
from test_prompt66_board_live_tasks import LITE
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
PROJECT = Path(os.environ.get('MATHH_PROJECT', Path.home() / 'Desktop/папка'))
sys.path.insert(0, str(PROJECT / 'output/Астра — живая проверка'))
import bridge

URL='http://127.0.0.1:19813/'
LOCAL='http://127.0.0.1:18642/'

def setup(browser,path,prepare_context=None):
    ctx=browser.new_context(viewport={'width':1230,'height':845},has_touch=True,locale='ru-RU')
    if browser.browser_type.name=='chromium':
        ctx.grant_permissions(['local-network-access'],origin=URL[:-1])
    page=ctx.new_page()
    page.set_default_timeout(10000)
    requests,errors,launches=[],[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    user={'id':'window-test','email':'window@example.invalid','app_metadata':{'mathh_role':'teacher'},
          'user_metadata':{'display_name':'Учитель','has_password':True}}
    fake=FAKE_LIB.replace('const auth = new Proxy({','''const testUser=window.testUser='''+json.dumps(user)+''';
    const listeners=window.authListeners=[];
    const auth = new Proxy({
    getUser:async()=>({data:{user:testUser}}),
    getSession:async()=>({data:{session:{user:testUser}}}),''').replace('onAuthStateChange(){ return','onAuthStateChange(fn){listeners.push(fn);setTimeout(()=>fn("INITIAL_SESSION",{user:testUser}),30);return')
    fake=fake.replace('upsert(rows){', 'gte(){return b;},lte(){return b;},gt(){return b;},lt(){return b;},neq(){return b;},limit(){return b;},range(){return b;},update(row){q.op="update";q.rows=row;return b;}, upsert(rows){').replace("if (table !== 'board_objects')", "if(table==='teacher_settings'){if(q.op==='insert'||q.op==='update') F.settings=q.rows;return {data:F.settings||null,error:null};} if (table !== 'board_objects')")
    def launch(tag):
        assert bridge.grant(tag)
        launches.append(tag)
    ctx.expose_function('launchTest',launch)
    port=f'http://127.0.0.1:{bridge.PORT}/'
    def route(r):
        u=r.request.url
        if u.startswith(port):
            if r.request.method=='POST':requests.append((urlsplit(u).path[1:],r.request.post_data_json))
            return r.continue_()
        if not u.startswith(URL):return r.abort()
        name=unquote(urlsplit(u).path).lstrip('/') or 'index.html'
        file=ROOT/name
        if name=='supabase-js.umd.js':return r.fulfill(content_type='application/javascript',body=fake)
        if name=='astra/connect.js':
            source=file.read_text().replace(LOCAL,port).replace("location.href='mathh-local-ai://connect/'+proof;",
                'await window.launchTest(proof);')
            return r.fulfill(content_type='application/javascript',body=source)
        if not file.is_file() or ROOT not in file.resolve().parents:return r.fulfill(status=404,body='')
        r.fulfill(path=file,content_type='application/javascript' if name.endswith('.js') else mimetypes.guess_type(name)[0] or 'application/octet-stream')
    ctx.route('**/*',route)
    if prepare_context:
        prepare_context(ctx)
    page.goto(URL+path,wait_until='load')
    return page,requests,errors,launches

def settle(p):
    p.evaluate("async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1 && a.effect.getTiming().duration<=720).map(a=>a.finished.catch(()=>{}))) }")

def menu(p):
    expect(p.locator('#menuAI')).to_have_count(1,timeout=6500)
    button=p.locator('#menuAI')
    # Во время анимации закрытия список ещё виден, но уже не интерактивен.
    toggle=p.locator('#lgMenuToggle:visible,.trainer-tools-toggle:visible,#mai-tools>button:visible').first
    if toggle.get_attribute('aria-expanded')!='true':toggle.click()
    if not p.locator('#mai-launch').is_visible():button.click()
    expect(p.locator('#mai-launch')).to_be_visible()


def call(action, data):
    request = urllib.request.Request(f'http://127.0.0.1:{bridge.PORT}/'+action,
        json.dumps(data).encode(), headers={'Origin':bridge.ORIGIN,
        'Content-Type':'application/json','X-Mathh-Astra':'1'})
    try:
        with urllib.request.urlopen(request) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code

def exercise(browser):
    p,events,errors,starts = setup(browser,'boards.html')
    def enter_board():
        p.evaluate("""b=>{if(!boardByRef(b.id))DB.boards.push(b);openBoard(b.id)}""",
                   dict(LITE,id='window-board',name='Пробная',objects=[],imageLib=[]))
        p.wait_for_function('boardActive && viewReady')
    def send(text):
        p.fill('#mai-prompt',text)
        p.click('#mai-send')
        # Поле теперь доступно во время ответа, историю сохраняем до разблокировки меню.
        expect(p.locator('#mai-new')).to_be_enabled()
        expect(p.locator('.mai-chaterror')).to_have_count(0)
    def drag(x,y,dx,dy):
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+dx,y+dy,steps=6)
        p.mouse.up()
    try:
        menu(p)
        expect(p.locator('#mai-bubble')).to_have_count(0)
        p.click('#mai-launch')
        enter_board()
        expect(p.locator('.mai-context')).to_contain_text('Пробная')
        p.locator('#mai-mode').select_option('chat',force=True)
        send('Объясни дроби')
        p.fill('#mai-prompt','Черновик про дроби')
        settle(p)
        panel=p.locator('#mai-panel')
        before=panel.bounding_box()
        drag(before['x']+50,before['y']+25,-135,0)
        moved=panel.bounding_box()
        assert moved['x'] < before['x']-110
        drag(moved['x']+2,moved['y']+moved['height']/2,-85,0)
        larger=panel.bounding_box()
        assert larger['width']>before['width']+65
        drag(larger['x']+larger['width']-5,larger['y']+larger['height']-5,-10,-110)
        final=panel.bounding_box()
        assert final['height']<before['height']-85
        out=Path(os.environ['MATHH_WINDOW_PICTURES']) if 'MATHH_WINDOW_PICTURES' in os.environ else None
        p.click('#mai-opts')
        p.locator('#mai-pref-chatStyle input[value="codex"]').check()
        p.click('#mai-pref-back')
        before_streams=sum(action=='stream' for action,_ in events)
        p.click('#mai-model-choice')
        p.locator('#mai-effort-range').press('ArrowRight')
        expect(p.locator('#mai-effort-name')).to_have_text('Низкое')
        if out and browser.browser_type.name=='chromium':
            panel.screenshot(path=out/'Размер текста и усилие.png',animations='disabled')
        p.keyboard.press('Escape')
        assert sum(action=='stream' for action,_ in events)==before_streams
        if out and browser.browser_type.name=='chromium':
            p.screenshot(path=out/'Окно на доске.png',animations='disabled')
        p.click('#mai-minimize')
        bubble=p.locator('#mai-bubble')
        expect(bubble).to_be_visible()
        rect=bubble.bounding_box()
        assert rect['y']+rect['height']<=p.locator('#bdRefToggle').bounding_box()['y']-5
        if out and browser.browser_type.name=='chromium':
            p.screenshot(path=out/'Кнопка над шпаргалкой.png',animations='disabled')
        p.locator('#screenBoard a[data-board-home]').first.click()
        expect(bubble).to_be_visible(timeout=12000)
        assert not panel.is_visible()
        bubble.click()
        expect(p.locator('.mai-context')).to_contain_text('Главная')
        expect(p.locator('#mai-prompt')).to_have_value('Черновик про дроби')
        expect(p.locator('.mai-user')).to_have_text('Объясни дроби')
        first=next(d for a,d in events if a=='pair')
        migrated=next(d for a,d in events if a=='rejoin')
        assert call('check',first)==403 and call('history',migrated)==403
        assert call('rejoin',migrated)==403
        assert abs(panel.bounding_box()['width']-final['width'])<=1
        p.click('#mai-model-choice')
        p.locator('#mai-effort-range').press('Home')
        p.locator('#mai-effort-range').press('ArrowRight')
        expect(p.locator('#mai-effort-name')).to_have_text('Низкое')
        p.keyboard.press('Escape')
        send('Продолжи объяснение')
        last=[d for a,d in events if a=='stream'][-1]
        assert any(m['content']=='Объясни дроби' for m in last['messages'])
        assert last['reasoning_effort']==generated[-1]['reasoning_effort']=='low'
        assert call('stream',{**last,'reasoning_effort':'medium'})==400
        p.click('#mai-hide')
        expect(bubble).to_be_hidden()
        p.go_back(wait_until='load')
        expect(p.locator('#mai-hide')).to_be_attached(timeout=12000)
        expect(panel).to_be_hidden()
        expect(bubble).to_be_hidden()
        menu(p);p.click('#mai-launch')
        enter_board()
        expect(p.locator('.mai-user')).to_have_count(2)
        assert len(starts)==1
        assert call('history',[d for a,d in events if a=='rejoin'][-1])==200
        p.set_viewport_size({'width':350,'height':520})
        p.wait_for_function("document.getElementById('mai-panel').getBoundingClientRect().right<=innerWidth+1")
        expect(p.locator('#mai-send')).to_be_in_viewport()
        colors=set()
        p.click('#mai-minimize')
        for theme in ['dark','light']:
            p.evaluate("t=>document.documentElement.dataset.theme=t",theme)
            for accent in [{'id':'phys'},{'id':'custom','color':'#893f9a'}]:
                p.evaluate("c=>MathhAccent.preview(c)",accent)
                color=bubble.evaluate('async el=>{getComputedStyle(el).color;await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));return getComputedStyle(el).color}')
                colors.add(color)
        assert len(colors)>=2, colors
        bubble.tap()
        expect(panel).to_be_visible()
        p.click('#mai-opts')
        p.click('#mai-off')
        expect(panel).to_have_count(0)
        p.goto(URL+'cabinet.html')
        expect(p.locator('#menuAI')).to_be_attached()
        expect(bubble).to_have_count(0)
        assert len(starts)==1 and not errors, errors
        menu(p);p.click('#mai-launch')
        expect(p.locator('.mai-context')).to_contain_text('Кабинет')
        expect(p.locator('.mai-user')).to_have_count(0)
        send('Начало в кабинете')
        server_model['reasoning']={'thinks':None,'efforts':[]}
        try:
            p.reload()
            expect(p.locator('.mai-user')).to_have_text('Начало в кабинете')
            expect(p.locator('#mai-model-choice')).to_be_disabled()
            expect(p.locator('#mai-effort-name')).to_have_text('Усилие недоступно')
            send('Ответ без управления усилием')
            last=[d for a,d in events if a=='stream'][-1]
            assert 'reasoning_effort' not in last and 'reasoning_effort' not in generated[-1]
            assert call('stream',{**last,'reasoning_effort':'xhigh'})==400
        finally:
            server_model['reasoning']={'thinks':False,'efforts':['low','high','xhigh']}
        assert len(starts)==2
        p.evaluate("window.authListeners.forEach(f=>f('SIGNED_OUT',null))")
        expect(p.locator('#mai-chat')).to_have_count(0)
        print(browser.browser_type.name,'— маршрут, история, окно, темы и отключение проверены',flush=True)
    finally:
        p.context.close()

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        server_model={'id':bridge.MODEL,'reasoning':{'thinks':False,'efforts':['low','high','xhigh']}}
        bridge.runtime.get=lambda path:{'data':[server_model]} if path=='/v1/models' else {'weights':{'released':False}}
        generated=[]
        def generate(d):
            generated.append(d)
            yield {'text':'Доля целого.'}
            yield {'done':True,'model':bridge.MODEL}
        bridge.generate=generate
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in [pw.chromium,pw.webkit]:
                with engine.launch() as browser:exercise(browser)
        finally:server.shutdown()
    print('Готово')
