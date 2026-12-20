"""Чат Mathh, локальный мост, stdio MCP и Harness. Настоящий Codex — только с MATHH_LIVE_CODEX=1."""
import contextlib
import json
import os
import subprocess
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from playwright.sync_api import sync_playwright,expect
from test_prompt_ai_agents_everywhere import INIT
from test_prompt_ai_window import ROOT, URL, LITE, setup, menu
from test_prompt_ai_harness import send, action, frame, REQUEST, codes, ids

LIVE=os.getenv('MATHH_LIVE_CODEX')=='1'
GROUP='Внешние агенты'
SERVER=r"""
import {bridge} from './mathh-bridge/server.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const fake={
  async inspect(){
    await delay(400);
    if(process.env.MATHH_TEST_CODEX_MODELS==='1'){
      const standard={efforts:['low','medium','high','xhigh'],defaultEffort:'high'};
      const models=['6.3-astra','6.2-astra','6.2-sol','6.1-terra','6.1-sol','6-astra','6-sol','6-luna','5.6-luna']
        .map(name=>({...standard,model:'gpt-'+name,name:'GPT-'+name.replace(/-(.)/,(m,c)=>'-'+c.toUpperCase())}));
      Object.assign(models[2],{efforts:['low','medium'],defaultEffort:'medium'});
      return {...models[0],models};
    }
    return {model:'codex-test',efforts:['low','medium','high','xhigh'],defaultEffort:'high'};
  },
  async run({messages,profile},client,emit,signal){
    const text=messages.at(-1).content;
    if(text==='Название модели'){emit({text:'Выбрана '+profile.model});return;}
    if(text==='Составь два уравнения'){emit({text:'1. $x^2-1=0$\nКорни: ±1.\n2. $x^2-4=0$\nКорни: ±2.'});return;}
    const tools=await client.list();
    if(text.includes('Остановись')){
      emit({text:'Начало ответа'});
      await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
      return;
    }
    if(!tools.length){
      emit({text:messages.some(m=>m.role==='assistant' && m.content.includes('7531'))?'Я помню 2468':'Метка 7531'});
      return;
    }
    const propose=async(name,args)=>emit({call:(await client.call(name,args)).structuredContent});
    if(text.includes('Подмена'))return propose('new_board',{name:'Ошибка',other:true});
    if(text.includes('Запрещено'))return propose('shell',{});
    if(text.includes('Заново')){
      await propose('new_board',{name:'Повтор'});
      await propose('new_board',{name:'Повтор'});
      return;
    }
    if(text.includes('Создай доску'))return propose('new_board',{name:text.split('«')[1].split('»')[0]});
    if(text.includes('Прочитай доску'))return propose('clarify',{kind:'board_read'});
    if(text.includes('добавь текст'))return propose('clarify',{kind:'board_text',text:'Тест 903'});
    return propose('clarify',{kind:'answer',text:'Обычный ответ 17'});
  }
};
const server=bridge({origin:'URL_ORIGIN',authorize:async()=>true,
  ...(process.env.MATHH_LIVE_CODEX==='1'?{}:{providers:new Map([['codex',fake]])})});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
"""

@contextlib.contextmanager
def serve(models=False):
    with subprocess.Popen(['node','--input-type=module','-e',SERVER.replace('URL_ORIGIN',URL[:-1])],
                          env={**os.environ,'MATHH_TEST_CODEX_MODELS':'1' if models else '0'},
                          cwd=ROOT,stdout=subprocess.PIPE,text=True) as proc:
        try:
            yield 'http://127.0.0.1:'+str(int(proc.stdout.readline()))+'/'
        finally:
            proc.terminate()

def denied(port):
    for origin,path in [('https://example.invalid','connect'),(URL[:-1],'stream')]:
        req=Request(port+path,data=json.dumps(dict(agent='codex',key='0'*64,ticket='other')).encode(),
                    headers={'Content-Type':'application/json','Origin':origin,'X-Mathh-Bridge':'1'})
        try:
            urlopen(req,timeout=4)
        except HTTPError as e:
            assert e.code==403
        else:
            raise AssertionError('Нет проверки разрешения')

def launch(browser,port,owner=False):
    events=[]
    def prepare(ctx):
        ctx.add_init_script(INIT if owner else INIT.replace('value.app_metadata.is_owner=true;',''))
        def source(route):
            s=(ROOT/'astra/external-agent.js').read_text().replace('http://127.0.0.1:19875',URL[:-1]).replace('http://127.0.0.1:19876/',port)
            route.fulfill(content_type='application/javascript',body=s)
        def record(route):
            r=route.request
            if r.method=='POST':
                assert 'fake-mathh-session' not in r.post_data and 'window-test' not in r.post_data
                events.append((r.url[len(port):],r.post_data_json))
            route.continue_()
        if owner:
            def html(route):
                name=route.request.url.split('/')[-1].split('?')[0]
                text=(ROOT/name).read_text().replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat',URL+'v1/chat')
                if 'name="mathh-gigachat-endpoint"' not in text:
                    text=text.replace('<head>',f'<head><meta name="mathh-gigachat-endpoint" content="{URL}v1/chat">',1)
                route.fulfill(content_type='text/html',body=text)
            def giga(route):
                if route.request.method=='GET':
                    route.fulfill(json={'agent':True,'stream':True})
                else:
                    assert '7531' not in route.request.post_data
                    route.fulfill(json={'answer':'Проверка другой модели'})
            for name in ['index.html','boards.html']:
                ctx.route(URL+name+'*',html)
            ctx.route(URL+'v1/chat',giga)
        ctx.route(URL+'astra/external-agent.js*',source)
        ctx.route(port+'**',record)
    p,_,errors,_=setup(browser,'index.html',prepare)
    p.set_default_timeout(60000 if LIVE else 16000)
    p.emulate_media(reduced_motion='reduce')
    p.locator('#returnAI').click()
    return p,events,errors

def choose(p,cancel=False):
    if not p.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
        p.locator('#aiModel').click()
    p.locator('#aiModelChoice').press('Space')
    p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=GROUP,exact=True).hover()
    p.get_by_role('listbox',name=GROUP,exact=True).get_by_role('option',name='Codex',exact=True).click()
    p.keyboard.press('Escape')
    expect(p.locator('#aiModel')).to_have_text('Codex')
    if cancel:
        p.locator('#modelLoading').click()
        expect(p.locator('#homeConnect')).to_contain_text('отменено')
        p.locator('#retryHome').click()
    expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false',timeout=20000)
    assert not p.locator('#homeConnect').is_visible(),p.locator('#homeConnect').inner_text()

def board_chat(p):
    b=p.context.new_page()
    b.goto(URL+'boards.html')
    # При загрузке второго окна индекс из первого может ещё обновляться.
    # Создаём доску кнопкой редактора и проверяем её сохранение перед чатом.
    b.evaluate('async()=>await window.boardsBootReady')
    b.locator('#blCreateBoard').click()
    b.wait_for_function('boardActive && viewReady && !!getCurrentBoard()')
    b.evaluate("""async()=>{
      const board=getCurrentBoard(),name=document.getElementById('bdName');
      name.value='Тестовая доска';
      name.dispatchEvent(new Event('input',{bubbles:true}));
      await idbSaveDB();
      const saved=await idbGet(IDB_BOARD_PREFIX+board.id);
      if(!saved||saved.objects.length||!liveBoards().some(b=>b.id===board.id&&b.name===name.value))
        throw Error('Не сохранена доска для проверки');
    }""")
    menu(b)
    b.locator('#mai-external').hover()
    b.locator('#mai-codex').click()
    if not LIVE:
        expect(b.locator('#mai-external')).to_have_attribute('aria-busy','true')
    expect(b.locator('#mai-model-state')).to_have_text('Codex',timeout=20000)
    return b

def exercise(browser,port):
    p,events,errors=launch(browser,port)
    b=None
    try:
        assert not events
        choose(p,not LIVE)
        p.locator('#aiModel').click()
        effort=p.locator('#aiRange')
        expect(effort).to_have_attribute('max','3')
        effort.press('Home')
        p.keyboard.press('Escape')
        mode=p.get_by_role('combobox',name='Режим работы ИИ')
        mode.select_option('chat')
        log=p.locator('#dialogLog')
        send(p,'Ответь только числом 7531')
        expect(log).to_contain_text('7531',timeout=60000)
        expect(p.locator('#aiModelChoice')).to_be_enabled(timeout=60000)
        send(p,'Какое число ты назвал? Прибавь к нему 1 и ответь только числом.')
        expect(log).to_contain_text('7532' if LIVE else 'Я помню 2468',timeout=60000)
        expect(p.locator('#aiModelChoice')).to_be_enabled(timeout=60000)
        data=[v for k,v in events if k=='stream']
        assert len(data)==2 and not data[0]['tools'] and data[0]['reasoning_effort']=='low'
        assert data[1]['messages'][-2]['role']=='assistant' and '7531' in data[1]['messages'][-2]['content']
        print('Диалог с продолжением прошёл',flush=True)
        if not LIVE:
            send(p,'Остановись')
            expect(log).to_contain_text('Начало ответа')
            p.get_by_role('button',name='Остановить ответ').click()
            expect(p.locator('#aiModelChoice')).to_be_enabled()
        if not LIVE:
            mode.select_option('plan')
            send(p,'Обсудим план')
            expect(log).to_contain_text('Обычный ответ 17')
            schema=[v for k,v in events if k=='stream'][-1]['tools']
            assert len(schema)==1 and schema[0]['name']=='clarify'
            assert 'board_text' not in schema[0]['parameters']['properties']['kind']['enum']
            expect(p.locator('#aiModelChoice')).to_be_enabled()
        mode.select_option('agent')
        if not LIVE:
            for text in ('Подмена','Запрещено','Заново'):
                send(p,text)
                if text=='Запрещено':
                    expect(log).to_contain_text('прошёл проверку')
                else:
                    expect(log.get_by_text('MCP отклонил команду.',exact=False)).to_have_count(2 if text=='Заново' else 1)
                expect(action(log,'Подтвердить')).to_have_count(0)
                expect(p.locator('#aiModelChoice')).to_be_enabled()
        result=send(p,'Создай доску «Тест 367»')
        action(result,'Подтвердить').click(timeout=60000)
        expect(result).to_contain_text('Создана личная доска',timeout=24000)
        assert frame(p).evaluate("getCurrentBoard().name")=='Тест 367'
        print('Harness создал одну доску после подтверждения',flush=True)
        if LIVE:
            result=send(p,REQUEST)
            action(result,'Подтвердить').wait_for(timeout=90000)
            assert len([1 for k,v in events if k=='stream' and len(v['tools'])==1])>=2
            cards=codes(result)
            assert len(set(cards))==5 and not ids(frame(p))
            action(result,'Подтвердить').click()
            expect(result).to_contain_text('Сохранено в браузере',timeout=30000)
            assert ids(frame(p))==cards
            print('Два шага Harness с Codex и сверка пяти карточек ФИПИ по ID прошли',flush=True)
        if not LIVE:
            result=send(p,'Создай доску «Отказ»')
            action(result,'Отмена').click()
            assert frame(p).evaluate("DB.boards.every(b=>b.name!=='Отказ') && DB.boards.filter(b=>b.name==='Тест 367').length===1")
        b=board_chat(p)
        b.on('pageerror',lambda error:errors.append(str(error)))
        def prompt(text):
            b.locator('#mai-prompt').fill(text)
            b.locator('#mai-prompt').press('Enter')
        if not LIVE:
            prompt('Остановись')
            b.get_by_role('button',name='Остановить ответ').click()
            expect(b.locator('#mai-new')).to_be_enabled()
        prompt('На этой доске добавь текст «Тест 903»')
        controls=b.locator('#mai-messages')
        action(controls,'Подтвердить').wait_for(timeout=60000)
        assert not b.evaluate('getCurrentBoard().objects.length')
        action(controls,'Подтвердить').click()
        b.wait_for_function('getCurrentBoard().objects.length===1',timeout=8000)
        # Второй редактор считает видимую доску закрытой и может начать её перенос в облако.
        assert not any('agent_workspace=' in f.url for f in b.frames), 'Открылся второй редактор доски'
        assert 'Тест 903' in b.evaluate('JSON.stringify(getCurrentBoard().objects)')
        if not LIVE:
            prompt('Прочитай доску')
            expect(controls).to_contain_text('Тестовая доска · лист')
            assert not any('agent_workspace=' in f.url for f in b.frames)
            prompt('Снова добавь текст «Тест 903»')
            action(controls,'Подтвердить').wait_for()
            ticket=next(v for k,v in reversed(events) if k=='check')
            revoke(port,ticket)
            action(controls,'Подтвердить').click()
            expect(controls).to_contain_text('Доступ к Codex истёк')
            assert b.evaluate('getCurrentBoard().objects.length')==1
            assert not b.evaluate('val=>JSON.stringify([localStorage,sessionStorage]).includes(val)',ticket['ticket'])
        assert not errors,errors
        print('Команда на доске с подтверждением прошла',flush=True)
    except Exception:
        print('Главная',p.locator('#dialogLog').inner_text()[-500:],p.locator('#homeConnect').inner_text(),errors)
        print('Запросы',[k for k,v in events])
        if b:
            print('Доска',b.locator('#mai-messages').inner_text()[-450:])
        raise
    finally:
        p.context.close()

def revoke(port,data):
    r=Request(port+'revoke',data=json.dumps(data).encode(),headers={'Origin':URL[:-1],
              'Content-Type':'application/json','X-Mathh-Bridge':'1'})
    assert urlopen(r,timeout=4).status==200

def strict_local(browser,port):
    p,events,errors=launch(browser,port,True)
    try:
        # Даже мост на том же Mac может отправлять текст внешнему провайдеру.
        p.click('#aiModel')
        p.click('#deskSettings')
        box=p.locator('dialog.ai-desk')
        box.get_by_text('Где обрабатывать запросы',exact=True).click()
        box.get_by_role('combobox',name='Обработка запросов').press('Space')
        p.get_by_role('listbox').get_by_role('option',name='Только локально',exact=True).click()
        box.get_by_role('button',name='Применить режим',exact=True).click()
        p.locator('#aiModel').click()
        p.locator('#aiModelChoice').press('Space')
        p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=GROUP,exact=True).hover()
        p.get_by_role('listbox',name=GROUP,exact=True).get_by_role('option',name='Codex',exact=True).click()
        expect(p.locator('#homeConnect')).to_contain_text('Только локально')
        expect(p.locator('#aiModel')).to_contain_text('Qwen')
        b=p.context.new_page()
        b.goto(URL+'boards.html')
        b.evaluate("""async template=>{
          DB.boards.push({...template,id:'local-test',name:'Проверка',objects:[],imageLib:[]});
          await openBoard('local-test');
        }""", LITE)
        menu(b)
        b.locator('#mai-external').hover()
        b.locator('#mai-codex').click()
        expect(b.get_by_text('Доступна только локальная модель.',exact=False).first).to_be_visible()
        assert not errors and not events,(errors,events)
        print('Внешний агент заблокирован на главной и доске до подключения',flush=True)
    finally:
        p.context.close()

def switch(browser,port):
    p,events,errors=launch(browser,port,True)
    try:
        choose(p)
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('chat')
        send(p,'Первая реплика')
        expect(p.locator('#dialogLog')).to_contain_text('Метка 7531')
        p.locator('#aiModel').click()
        p.locator('#aiModelChoice').press('Space')
        p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name='GigaChat 4',exact=True).click()
        p.keyboard.press('Escape')
        expect(p.locator('#aiModel')).to_have_text('GigaChat 4')
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        send(p,'Вторая реплика')
        expect(p.locator('#dialogLog')).to_contain_text('Проверка другой модели')
        expect(p.locator('#dialogLog')).to_contain_text('Метка 7531')
        choose(p)
        send(p,'Третья реплика')
        expect(p.locator('#dialogLog')).to_contain_text('Я помню 2468')
        last=[v for k,v in events if k=='stream'][-1]
        assert 'Вторая реплика' not in str(last)
        assert any(k=='revoke' for k,v in events)
        b=board_chat(p)
        b.locator('#mai-mode').select_option('chat')
        b.locator('#mai-prompt').fill('Первая реплика')
        b.locator('#mai-prompt').press('Enter')
        expect(b.locator('#mai-messages')).to_contain_text('Метка 7531')
        b.locator('#mai-connection-choice').click()
        b.locator('#mai-gigachat').click()
        expect(b.locator('#mai-model-state')).to_have_text('GigaChat 4')
        expect(b.locator('#mai-messages')).to_contain_text('Метка 7531')
        b.locator('#mai-prompt').fill('Вторая реплика')
        b.locator('#mai-prompt').press('Enter')
        expect(b.locator('#mai-messages')).to_contain_text('Проверка другой модели')
        for page in [p,b]:
            page.bring_to_front()
            page.set_viewport_size(dict(width=320,height=700))
            page.emulate_media(reduced_motion='reduce')
            page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
            if page==p:
                if not p.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
                    p.locator('#aiModel').tap()
                expect(p.locator('#aiModelChoice')).to_be_enabled()
                p.locator('#aiModelChoice').tap()
                p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=GROUP,exact=True).tap()
                option=p.get_by_role('listbox',name=GROUP,exact=True).get_by_role('option',name='Codex',exact=True)
            else:
                b.locator('#mai-connection-choice').click()
                b.locator('#mai-external').press('ArrowRight')
                option=b.locator('#mai-codex')
            for theme,palette in [('light',{'id':'phys'}),('dark',{'id':'custom','color':'#8c3265'})]:
                page.evaluate("""([mode,palette])=>{
                  document.documentElement.dataset.theme=mode;MathhAccent.preview(palette);
                }""",[theme,palette])
                expect(option).to_be_visible()
                box=option.bounding_box()
                assert box['x']>=-1 and box['x']+box['width']<=321 and box['y']>=-1 and box['y']+box['height']<=701,box
                if folder:=os.getenv('MATHH_SHOTS'):
                    page.screenshot(path=f"{folder}/{'Доска' if page==b else 'Главная'}-{theme}.png")
            page.keyboard.press('Escape')
            expect(option).to_be_hidden()
        assert not errors,errors
        print('Смена модели в обоих чатах, отдельная история, темы и 320 px прошли',flush=True)
    finally:
        p.context.close()

def model_picker(browser,port):
    p,events,errors=launch(browser,port,True)
    def check_menu(page,menu,where):
        expect(menu).to_be_visible()
        for theme,palette in [('light',{'id':'phys'}),('dark',{'id':'custom','color':'#8c3265'})]:
            page.evaluate("""([mode,palette])=>{
              document.documentElement.dataset.theme=mode;MathhAccent.preview(palette);
            }""",[theme,palette])
            box=menu.bounding_box()
            assert box['x']>=-1 and box['x']+box['width']<=page.viewport_size['width']+1,box
            assert box['y']>=-1 and box['y']+box['height']<=page.viewport_size['height']+1,box
            if folder:=os.getenv('MATHH_SHOTS'):
                page.screenshot(path=f"{folder}/{browser.browser_type.name}-{where}-{theme}.png")
    try:
        choose(p)
        button=p.locator('#aiModel')
        expect(button).to_have_text('Codex · GPT-6.3 Astra')
        button.click()
        field=p.locator('#aiModelChoice')
        group=p.get_by_role('listbox',name='Варианты поля «Модель»')
        submenu=p.get_by_role('listbox',name='Codex',exact=True)
        for width in [1230,320]:
            p.mouse.move(2,2)
            p.set_viewport_size(dict(width=width,height=720))
            p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
            field.press('Space')
            field.press('ArrowRight')
            check_menu(p,submenu,'home'+str(width))
            expect(submenu.get_by_role('option',name='По умолчанию · GPT-6.3 Astra')).to_have_attribute('aria-selected','true')
            p.keyboard.press('Escape')
            expect(submenu).to_be_hidden()
            if group.is_visible():p.keyboard.press('Escape')
        field.press('Space')
        group.get_by_role('option',name='Codex',exact=True).tap()
        submenu.get_by_role('option',name='GPT-6.2 Sol',exact=True).click()
        expect(field).to_have_value('codex')
        expect(p.locator('#currentModel')).to_have_text('Codex · GPT-6.2 Sol')
        expect(p.locator('#aiRange')).to_have_attribute('max','1')
        p.keyboard.press('Escape')
        p.set_viewport_size(dict(width=1230,height=845))
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('chat')
        send(p,'Название модели')
        expect(p.locator('#dialogLog')).to_contain_text('Выбрана gpt-6.2-sol')
        data=[v for k,v in events if k=='stream']
        assert len(data)==1 and data[0]['codexModel']=='gpt-6.2-sol' and data[0]['reasoning_effort']=='medium'
        assert len([e for e in events if e[0]=='connect'])==1
        def choose_backend(name):
            button.click()
            field.press('Space')
            group.get_by_role('option',name='Codex',exact=True).tap()
            submenu.get_by_role('option',name=name,exact=True).click()
            p.keyboard.press('Escape')
            expect(button).to_have_text('Codex · '+name)
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('agent')
        send(p,'Составь два уравнения')
        expect(p.locator('#dialogLog .reply').last).to_contain_text('Корни: ±2')
        expect(button).to_be_enabled()
        choose_backend('GPT-6.1 Terra')
        before=len([v for k,v in events if k=='stream'])
        send(p,'Добавь их на доску картинкой без ответов')
        expect(p.locator('#dialogLog .reply').last).to_contain_text('Уточните, какие условия нужно добавить.')
        assert len([v for k,v in events if k=='stream'])==before
        expect(button).to_be_enabled()
        choose_backend('GPT-6.2 Sol')
        b=board_chat(p)
        expect(b.locator('#mai-model-name')).to_have_text('Codex · GPT-6.2 Sol')
        b.locator('#mai-connection-choice').click()
        b.locator('#mai-codex-family').tap()
        choices=b.get_by_role('menu',name='Codex',exact=True)
        check_menu(b,choices,'board')
        expect(choices.get_by_role('menuitem',name='GPT-6.2 Sol')).to_have_attribute('aria-current','true')
        b.keyboard.press('Escape')
        expect(choices).to_be_hidden()
        b.set_viewport_size(dict(width=320,height=700))
        b.locator('#mai-codex-family').tap()
        check_menu(b,choices,'board320')
        choices.get_by_role('menuitem',name='GPT-6.1 Terra').click()
        expect(b.locator('#mai-model-name')).to_have_text('Codex · GPT-6.1 Terra')
        expect(b.locator('#mai-effort-range')).to_have_attribute('max','3')
        b.locator('#mai-mode').select_option('chat')
        b.locator('#mai-prompt').fill('Название модели')
        b.locator('#mai-prompt').press('Enter')
        expect(b.locator('#mai-messages')).to_contain_text('Выбрана gpt-6.1-terra')
        expect(b.locator('#mai-new')).to_be_enabled()
        b.locator('#mai-mode').select_option('agent')
        b.locator('#mai-prompt').fill('Составь два уравнения')
        b.locator('#mai-prompt').press('Enter')
        expect(b.locator('.mai-assistant').last).to_contain_text('Корни: ±2')
        expect(b.locator('#mai-new')).to_be_enabled()
        b.locator('#mai-connection-choice').click()
        b.locator('#mai-codex-family').tap()
        choices.get_by_role('menuitem',name='По умолчанию · GPT-6.3 Astra').click()
        expect(b.locator('#mai-model-name')).to_have_text('Codex · GPT-6.3 Astra')
        before=len([v for k,v in events if k=='stream'])
        b.locator('#mai-prompt').fill('Добавь их картинкой без ответов')
        b.locator('#mai-prompt').press('Enter')
        expect(b.locator('.mai-assistant').last).to_contain_text('Уточните, какие условия нужно добавить.')
        assert len([v for k,v in events if k=='stream'])==before
        assert b.evaluate('getCurrentBoard().objects.length')==0
        assert len([e for e in events if e[0]=='connect'])==2
        assert not errors,errors
        print(browser.browser_type.name,'Codex в общем меню, выбор Astra, Sol, Terra, память, усилие и отправка OK',flush=True)
    finally:
        p.context.close()

if __name__=='__main__':
    with serve() as port,sync_playwright() as pw:
        denied(port)
        for engine in ([pw.chromium] if LIVE else [pw.chromium,pw.webkit]):
            with engine.launch() as browser:
                exercise(browser,port)
                if not LIVE:
                    switch(browser,port)
                    with serve(models=True) as catalog:
                        model_picker(browser,catalog)
                    strict_local(browser,port)
                print(engine.name,'OK',flush=True)
