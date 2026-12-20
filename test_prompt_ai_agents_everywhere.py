"""Одна политика действий для Qwen4, GigaChat и Nemotron во всех чатах."""
import http.server
import os
import json
from pathlib import Path
import subprocess
import tempfile
import threading
from urllib.parse import urlsplit
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_author_cards import call_event
from test_prompt_ai_window import LITE, URL, bridge, menu, setup

ROOT = Path(__file__).resolve().parent
TRAINER = 'neg_pos.html'
LABEL = 'Подтверждение действий ИИ'
FAKE_TOKEN = 'fake-mathh-session-for-agent'
PROMPT = 'Сохрани конспект '

FAKE_PROVIDER = r"""
import assert from 'node:assert/strict';
import {createGateway} from './astra-gateway/server.mjs';
// Каждый сценарий начинается в новом окне лимита без ожидания реальной минуты.
const realNow=Date.now;
let passed=0;
Date.now=()=>realNow()+(passed+=61000);


const fetcher=async(url,request)=>{
  if(url==='https://test.supabase.co/auth/v1/user'){
    assert.equal(request.headers.authorization,'Bearer fake-mathh-session-for-agent');
    return Response.json({id:'window-test',app_metadata:{is_owner:true}});
  }
  const nemo=url==='https://openrouter.ai/api/v1/chat/completions';
  if(nemo){
    assert.equal(request.headers.Authorization,'Bearer test-nemo');
    const body=JSON.parse(request.body);
    assert(body.model.startsWith('nvidia/nemotron-') && body.model.endsWith(':free'));
    assert.deepEqual(body.provider.max_price,{prompt:0,completion:0});
  }else assert.equal(url,'https://foundation-models.api.cloud.ru/v1/chat/completions');
  const data=JSON.parse(request.body);
  const text=data.messages.at(-1).content;
  if(!data.tools){
    return Response.json({choices:[{finish_reason:'stop',message:{content:'Ответ облачной модели'}}]});
  }
  assert.equal(data.tool_choice,nemo?'required':'auto');
  assert(data.tools.every(tool=>tool.type==='function' && tool.function.parameters.type==='object'));
  const tool=(name,args)=>({name,arguments:JSON.stringify(args)});
  const invoke=(name,args)=>Response.json({choices:[{finish_reason:'tool_calls',message:{content:null,
    tool_calls:[{type:'function',function:tool(name,args)}]}}]});
  const note=title=>tool('clarify',{kind:'notes_new',title,text:'Пример и решение.'});
  const event=(delta,finish_reason=null)=>'data: '+JSON.stringify({choices:[{delta,finish_reason}]})+'\n\n';
  const sse=body=>new Response(body,{headers:{'Content-Type':'text/event-stream'}});
  if(text==='Проверка дедлайна'){
    const encoder=new TextEncoder();
    return sse(new ReadableStream({
      start(controller){
        controller.enqueue(encoder.encode(event({content:'Начало ответа'})));
        request.signal.addEventListener('abort',()=>controller.error(request.signal.reason),{once:true});
      }
    }));
  }
  if(text.startsWith('Два конспекта ') || text==='Карточка и конспект для двух действий'){
    if(!nemo)assert.equal(data.parallel_tool_calls,true);
    assert.equal(data.stream,true);
    const title=text.slice('Два конспекта '.length);
    const calls=text.startsWith('Два конспекта ')
      ?[note(title+' первый'),title==='Некорректный'?{name:'clarify',arguments:'{}'}:note(title+' второй')]
      :[tool('author_cards',{items:[{prompt:'На столе 6 стопок по 4 книги. Сколько книг на столе?',answer:'24'}]}),
        note('Ключ к карточке')];
    const head=calls.map(({name,arguments:args},index)=>({index,function:{name,arguments:args.slice(0,11)}}));
    const tail=calls.map(({arguments:args},index)=>({index,function:{arguments:args.slice(11)}}));
    const encoder=new TextEncoder();
    return sse(new ReadableStream({
      async start(controller){
        await new Promise(resolve=>setTimeout(resolve,300));
        controller.enqueue(encoder.encode(event({content:'Сначала подготовлю конспекты.'})));
        await new Promise(resolve=>setTimeout(resolve,600));
        const fragments=event({tool_calls:head})+event({tool_calls:tail})+event({},'tool_calls')+'data: [DONE]\n\n';
        controller.enqueue(encoder.encode(fragments.slice(0,90)));
        controller.enqueue(encoder.encode(fragments.slice(90)));
        controller.close();
      }
    }));
  }
  if(data.tools.length===1 && data.tools[0].function.name==='review_author_cards'){
    return invoke('review_author_cards',{items:JSON.parse(text).map(()=>({answer:'24'}))});
  }
  if(text==='Неизвестный ответ'){
    return invoke('unsupported',{});
  }
  if(text.startsWith('Добавь карточку')){
    const target=text.includes('Личная доска')?{target:'Личная доска'}:{};
    return invoke('author_cards',{...target,items:[{prompt:'В коробке 4 ряда по 6 карандашей. Сколько карандашей в коробке?',answer:'24'}]});
  }
  if(text.startsWith('Поставь урок')){
    return invoke('clarify',{kind:'lesson_new',student:'Лена',day:'2026-12-17',time:'13:00',minutes:60});
  }
  assert(text.startsWith('Сохрани конспект '),text);
  return invoke('clarify',{kind:'notes_new',title:text.slice('Сохрани конспект '.length),text:'Пример и решение.'});
};
const config={authUrl:'https://test.supabase.co/auth/v1/user',publicKey:'public-test',
  providerKey:'provider-test',openrouterKey:'test-nemo',origins:['http://127.0.0.1:19813'],fetcher,
  log:entry=>{
    assert.deepEqual(Object.keys(entry).sort(),['code','elapsedMs','event','firstOutputMs','id','phase','providerStatus']);
    if(entry.code==='timeout')assert(entry.elapsedMs>=100 && entry.firstOutputMs<entry.elapsedMs);
  }};
const listen=async options=>{
  const server=createGateway({...config,...options});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return server.address().port;
};
console.log(await listen({}),await listen({timeoutMs:150}));
"""

INIT = """(() => {
  Object.defineProperty(window,'testUser',{
    configurable:true,
    set(value){
      value.app_metadata.is_owner=true;
      Object.defineProperty(window,'testUser',{value,configurable:true});
    }
  });
  Object.defineProperty(window,'supabase',{
    configurable:true,
    set(value){
      const create=value.createClient;
      value.createClient=(...args)=>{
        const client=create.apply(value,args);
        const getSession=client.auth.getSession;
        client.auth.getSession=async()=>{
          const result=await getSession();
          if(result.data?.session)result.data.session.access_token='fake-mathh-session-for-agent';
          return result;
        };
        return client;
      };
      Object.defineProperty(window,'supabase',{value,configurable:true});
    }
  });
  Object.defineProperty(window,'__fake',{configurable:true,set(table){
    Object.defineProperty(table,'settings',{
      get:()=>JSON.parse(localStorage.getItem('agents-test-settings')||'null'),
      set:row=>localStorage.setItem('agents-test-settings',JSON.stringify(row))
    });
    Object.defineProperty(window,'__fake',{value:table,configurable:true});
  }});
})()"""


def check_gateway(endpoint, short_endpoint):
    headers={'Origin':URL[:-1],'Authorization':f'Bearer {FAKE_TOKEN}','Content-Type':'application/json'}
    template={'messages':[{'role':'system','content':'Тест инструментов Mathh.'},
                          {'role':'user','content':'Неизвестный ответ'}]}
    nemo=endpoint.removesuffix('chat')+'nemotron'
    for extra,meta,status in [
        ({'variant':'paid'},headers,400),
        ({'variant':'lightning','image':'data:image/jpeg;base64,/9j/2Q=='},headers,400),
        ({'variant':'vl','image':'https://example.invalid/image'},headers,400),
        ({'variant':'ultra'},{**headers,'Origin':'https://example.invalid'},403),
        ({'variant':'vl'},{'Origin':URL[:-1]},401)
    ]:
        try:
            urlopen(Request(nemo,headers=meta,data=json.dumps(dict(template,**extra)).encode()),timeout=5)
        except HTTPError as error:
            assert error.code==status,error.read()
        else:
            raise AssertionError('Шлюз принял недопустимый запрос Nemotron')
    with urlopen(Request(nemo+'/usage',headers=headers,data=b'{}'),timeout=5) as meter:
        assert json.load(meter)['used']==0
    for name,status in (('unsupported',400),('clarify',502)):
        tool={'name':name,'description':'Тест','parameters':{'type':'object','properties':{},'required':[]}}
        request=Request(endpoint,headers=headers,data=json.dumps(dict(template,tools=[tool])).encode())
        try:
            urlopen(request,timeout=10)
        except HTTPError as error:
            assert error.code==status,error.read()
        else:
            raise AssertionError('Шлюз принял неподдерживаемый инструмент')

    tool={'name':'clarify','description':'Тест','parameters':{'type':'object','properties':{},'required':[]}}
    messages=[template['messages'][0],{'role':'user','content':'Проверка дедлайна'}]
    request=Request(short_endpoint,headers={**headers,'Accept':'application/x-ndjson'},
                    data=json.dumps(dict(messages=messages,tools=[tool])).encode())
    with urlopen(request,timeout=10) as response:
        events=[json.loads(line) for line in response if line.strip()]
    assert events[:3]==[{'stage':'waiting'},{'stage':'generating'},{'text':'Начало ответа'}],events
    assert 'не завершил ответ' in events[-1]['error'] and events[-1]['requestId'],events


def qwen(data):
    text = data['messages'][-1]['content']
    if text.startswith(PROMPT):
        yield call_event('clarify', {'kind':'notes_new','title':text.removeprefix(PROMPT),
                                     'text':'Пример и решение.'})
    else:
        yield {'text':'Ответ Qwen'}
    yield {'done':True,'model':bridge.MODEL}


def run(browser, endpoint):
    nemo=bool(os.environ.get('NEMOTRON'))
    cloud_model='Nemotron' if nemo else 'GigaChat 4'
    failed_probes = [] if nemo else [503]
    cloud_requests=[]
    fail_nemotron=[]

    def prepare(ctx):
        def html(route):
            path = urlsplit(route.request.url).path.strip('/') or 'index.html'
            source = (ROOT/path).read_text()
            if 'name="mathh-gigachat-endpoint"' in source:
                source = source.replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat',endpoint)
            else:
                source = source.replace('<head>',f'<head><meta name="mathh-gigachat-endpoint" content="{endpoint}">',1)
            route.fulfill(content_type='text/html',body=source)

        for path in ('index.html','boards.html','cabinet.html',TRAINER):
            ctx.route(URL+path+'*',html)
        def cloud(route):
            if route.request.method=='POST' and not route.request.url.endswith('/usage'):
                data=route.request.post_data_json
                cloud_requests.append((route.request.url,data.get('messages',[])))
            if route.request.url.endswith('/nemotron/usage') and fail_nemotron:
                fail_nemotron.pop()
                return route.fulfill(status=503,headers={'Access-Control-Allow-Origin':URL[:-1]})
            if (route.request.method=='GET' or route.request.url.endswith('/usage')) and failed_probes:
                status=failed_probes.pop(0)
                return route.fulfill(status=status,headers={'Access-Control-Allow-Origin':URL[:-1]})
            route.continue_()

        ctx.route(endpoint,cloud)
        ctx.route(endpoint.removesuffix('chat')+'nemotron**',cloud)
        ctx.add_init_script(INIT)

    home, _, errors, starts = setup(browser,'index.html',prepare)
    ctx = home.context

    def track(page):
        page.on('pageerror',lambda error:errors.append(str(error)))
        return page

    def choose(page,mode):
        control=page.get_by_role('combobox',name=LABEL)
        expect(control).to_be_enabled()
        control.select_option(mode)
        page.wait_for_function(
            "mode=>MathhThemeProfile.aiApprovalPreferences('window-test')[0]===mode",arg=mode)

    def verify_note(page,key,mode,embedded=False):
        choose(page,mode)
        prompt=page.locator('#mai-prompt' if embedded else '#question')
        prompt.fill(PROMPT+key)
        prompt.press('Enter')
        parent=page.locator('.mai-platform' if embedded else '.home-agent-result').last
        if mode=='ask':
            approve=parent.get_by_role('button',name='Подтвердить',exact=True)
            expect(approve).to_be_visible(timeout=18000)
            assert not page.evaluate(
                'async key=>(await NotesStore.listSessions()).some(n=>n.name===key)',key)
            approve.click()
        expect(parent).to_contain_text('Сохранён конспект «'+key+'»',timeout=20000)
        expect(parent.get_by_role('button',name='Подтвердить',exact=True)).to_have_count(0)
        assert page.evaluate('async key=>(await NotesStore.listSessions()).some(n=>n.name===key)',key)

    def open_popup(page,model):
        menu(page)
        if model=='Nemotron':
            page.locator('#mai-nemotron').hover()
            page.locator('#mai-nemotron-auto').click()
        else:
            page.click('#mai-gigachat' if model=='GigaChat 4' else '#mai-launch')
        expect(page.locator('.mai-model-state')).to_contain_text(model)
        if model==cloud_model:
            expect(page.locator('#mai-model-choice')).to_be_hidden()
        page.get_by_role('combobox',name='Режим',exact=True).select_option('agent')
        expect(page.get_by_role('combobox',name=LABEL)).to_be_visible()

    def batch(page,title,embedded=False,stop_second=False):
        choose(page,'ask' if stop_second else 'review')
        prompt=page.locator('#mai-prompt' if embedded else '#question')
        prompt.fill('Два конспекта '+title)
        prompt.press('Enter')
        status=page.locator('#mai-status' if embedded else '#dialogLog .answer .typing')
        expect(status).to_contain_text('Получаю ответ Nemotron' if nemo else 'Получаю ответ GigaChat…')
        parent=page.locator('.mai-platform' if embedded else '.home-agent-result').last
        if stop_second:
            approve=parent.get_by_role('button',name='Подтвердить',exact=True)
            expect(approve).to_be_visible()
            expect(parent).to_contain_text(title+' первый')
            assert not page.evaluate(
                'async title=>(await NotesStore.listSessions()).some(n=>n.name.startsWith(title))',title)
            approve.click()
            expect(parent).to_contain_text('Действие 2 из 2')
            expect(parent).to_contain_text(title+' второй')
            parent.get_by_role('button',name='Отмена',exact=True).click()
            expect(parent).to_contain_text('Остановлено. Выполнено 1 из 2.')
        else:
            expect(parent).to_contain_text('Выполнено 2 из 2.')
            result=parent.inner_text()
            assert result.index(title+' первый')<result.index(title+' второй'),result
        count=page.evaluate(
            'async title=>(await NotesStore.listSessions()).filter(n=>n.name.startsWith(title)).length',title)
        assert count==(1 if stop_second else 2),count

    try:
        home.click('#returnAI')
        home.click('#aiModel')
        options=home.get_by_role('combobox',name='Модель',exact=True)
        options.press('Space')
        if nemo:
            home.get_by_role('option',name='Nemotron',exact=True).hover()
            home.get_by_role('listbox',name='Nemotron',exact=True).get_by_role('option',name='Nemotron Авто',exact=True).click()
        else:
            home.get_by_role('listbox').get_by_role('option',name=cloud_model,exact=True).click()
        home.keyboard.press('Escape')
        expect(home.get_by_role('combobox',name='Режим работы ИИ')).to_have_value('agent')
        for mode in ('ask','review','full'):
            verify_note(home,'Главная '+mode,mode)
        viewport=home.viewport_size
        home.set_viewport_size(dict(width=390,height=844))
        home.evaluate("document.documentElement.dataset.theme='dark'")
        batch(home,'Подтверждение на главной',stop_second=True)
        home.set_viewport_size(viewport)
        home.evaluate("document.documentElement.dataset.theme='light'")
        home.fill('#question','Два конспекта Некорректный')
        home.press('#question','Enter')
        expect(home.get_by_text('Не удалось проверить состав поручения. Изменений нет.').first).to_be_visible()
        assert not home.evaluate("async ()=>(await NotesStore.listSessions()).some(n=>n.name.startsWith('Некорректный'))")

        board=track(ctx.new_page())
        board.goto(URL+'boards.html')
        board.evaluate("""async b=>{
          if (!boardByRef(b.id)) DB.boards.push(b);
          await openBoard(b.id);
          await idbSaveDB();
        }""", dict(LITE,id='giga-board',name='Личная доска',objects=[],imageLib=[]))
        chat_mode=home.get_by_role('combobox',name='Режим работы ИИ')
        field=home.locator('#question')
        chat_title=home.locator('#dialogTitle').inner_text()
        choose(home,'ask')
        field.fill('Добавь карточку на доску Личная доска')
        field.press('Enter')
        result=home.locator('.home-agent-result').last
        result.get_by_role('button',name='Проверить карточки').click(timeout=15000)
        result.get_by_role('button',name='Подтвердить',exact=True).click(timeout=15000)
        expect(result).to_contain_text('Добавлено на доску «Личная доска»',timeout=25000)
        result.get_by_role('link',name='Открыть в Mathh').click()
        home.wait_for_url('**/boards.html*')
        expect(home.locator('#menuAI')).to_have_count(1)
        home.wait_for_function("getCurrentBoard()?.id==='giga-board' && getCurrentBoard().objects.length>0")
        if not nemo:failed_probes.append(503)
        home.go_back()
        expect(home.locator('#dialogTitle')).to_have_text(chat_title)
        expect(chat_mode).to_be_visible()
        expect(chat_mode).to_have_value('agent')
        expect(home.get_by_role('button',name='Личная доска',exact=True)).to_be_visible()
        verify_note(home,'Продолжение после возврата','review')

        home.click('#startChat')
        field.fill('Проверка обычного чата')
        chat_mode.select_option('chat')
        field.press('Enter')
        expect(home.locator('#dialogLog')).to_contain_text('Ответ облачной модели')
        # Режим должен записываться даже без отправки новой реплики.
        original_chat=home.locator('#chatList').get_by_role('button',name=chat_title,exact=True)
        original_chat.click()
        expect(chat_mode).to_have_value('agent')
        chat_mode.select_option('chat')
        failed_probes[:]=[503] if nemo else [503,503]
        home.reload()
        home.click('#returnAI')
        home.click('#resumeChat')
        expect(home.locator('#homeConnect')).to_be_visible()
        expect(home.locator('#homeConnect')).to_contain_text('Нет связи с Nemotron' if nemo else 'Не удалось проверить возможности GigaChat')
        field.fill('Запрос дождётся подключения')
        expect(home.locator('#aiForm .send')).to_be_disabled()
        home.get_by_role('button',name='Повторить',exact=True).click()
        expect(home.locator('#homeConnect')).to_be_hidden()
        expect(chat_mode).to_have_value('chat')
        expect(home.locator('#dialogTitle')).to_have_text(chat_title)
        chat_mode.select_option('agent')
        home.locator('#chatList').get_by_role('button',name='Проверка обычного чата',exact=True).click()
        expect(chat_mode).to_have_value('chat')
        original_chat.click()
        expect(chat_mode).to_have_value('agent')
        assert not starts
        print(browser.browser_type.name,'— возврат с доски, два режима в истории и восстановление связи с облаком',flush=True)

        open_popup(board,cloud_model)
        for mode in ('ask','review','full'):
            verify_note(board,'Доска '+mode,mode,True)
        batch(board,'Последовательность на доске',embedded=True)

        choose(board,'review')
        board.get_by_role('combobox',name='Задания на выбранной доске').select_option('auto')
        board.wait_for_function(
            "MathhThemeProfile.aiApprovalPreferences('window-test','boardTasksMode').every(value=>value==='auto')")
        board.fill('#mai-prompt','Добавь карточку на эту доску')
        board.press('#mai-prompt','Enter')
        expect(board.locator('.mai-outcome').last).to_contain_text('Добавлено на доску',timeout=20000)
        assert board.evaluate('getCurrentBoard().objects.length') >= 2

        board.fill('#mai-prompt','Карточка и конспект для двух действий')
        board.press('#mai-prompt','Enter')
        mixed=board.locator('.mai-platform').last
        expect(mixed).to_contain_text('Выполнено 2 из 2.',timeout=25000)
        expect(mixed).to_contain_text('Добавлено на доску')
        expect(mixed).to_contain_text('Сохранён конспект «Ключ к карточке»')

        board.evaluate("""() => {
          CabinetCloud.listStudents=async()=>[{id:'test-student', name:'Лена', dur_min:60}];
          window.savedSchedule=[];
          window.ScheduleCloud={listRange:async()=>savedSchedule,
            addLesson:async (slot,people)=>{
              const row={...slot,people,id:crypto.randomUUID()};
              savedSchedule.push(row);
              return row;
            }};
        }""")
        board.fill('#mai-prompt','Поставь урок для Лены на 13:00')
        board.press('#mai-prompt','Enter')
        result=board.locator('.mai-platform').last
        expect(result.get_by_role('button',name='Подтвердить',exact=True)).to_be_visible()
        assert board.evaluate('savedSchedule.length')==0
        result.get_by_role('button',name='Отмена',exact=True).click()
        choose(board,'full')
        board.fill('#mai-prompt','Поставь урок для Лены на 13:00')
        board.press('#mai-prompt','Enter')
        expect(result).to_contain_text('запланирован')
        assert board.evaluate('savedSchedule.length')==1

        board.get_by_role('button',name='Открыть чат отдельно').click()
        with ctx.expect_page() as target_page:
            board.get_by_role('button',name='В отдельном окне',exact=True).click()
        detached=track(target_page.value)
        expect(detached.locator('#aiModel')).to_contain_text(cloud_model,timeout=20000)
        for mode in ('ask','review','full'):
            verify_note(detached,'Отдельное окно '+mode,mode)
        assert detached.locator('.home-agent-result').last.get_by_role('link').is_visible()

        trainer=track(ctx.new_page())
        trainer.goto(URL+TRAINER)
        open_popup(trainer,cloud_model)
        count=len(cloud_requests)
        trainer.fill('#mai-prompt','Объясни текущее задание')
        trainer.press('#mai-prompt','Enter')
        expect(trainer.locator('.mai-assistant').last).to_contain_text('Вставьте условие задания')
        assert len(cloud_requests)==count
        for mode in ('ask','review','full'):
            verify_note(trainer,'Тренажёр '+mode,mode,True)
        trainer.fill('#mai-prompt','Добавь карточку на доску Личная доска')
        trainer.press('#mai-prompt','Enter')
        expect(trainer.locator('.mai-platform').last).to_contain_text('Добавлено на доску «Личная доска»',timeout=25000)
        cabinet=track(ctx.new_page())
        cabinet.goto(URL+'cabinet.html#/schedule')
        open_popup(cabinet,cloud_model)
        verify_note(cabinet,'Кабинет','review',True)
        assert not starts,starts
        trainer.get_by_role('button',name='Закрыть окно',exact=True).click()
        open_popup(trainer,'Qwen4')
        trainer.fill('#mai-prompt','Объясни текущее задание')
        trainer.press('#mai-prompt','Enter')
        expect(trainer.locator('.mai-assistant').last).to_contain_text('Вставьте условие задания')
        verify_note(trainer,'Qwen в тренажёре','review',True)
        assert len(starts)==1,starts

        # Подключения меняются в том же окне, в том числе при отказе одного сервера.
        local_requests=[]
        def mac(route):
            action=urlsplit(route.request.url).path
            if route.request.method!='POST':
                return route.fallback()
            if action=='/external':
                local_requests.append(route.request.post_data_json['request']['kind'])
                return route.fulfill(json={'access':'inactive'},headers={'Access-Control-Allow-Origin':URL[:-1]})
            if action not in ('/pair','/check'):
                return route.fallback()
            response=route.fetch()
            if not response.ok:
                return route.fulfill(response=response)
            route.fulfill(response=response,json={**response.json(),'partner':True})
        ctx.route(f'http://127.0.0.1:{bridge.PORT}/**',mac)

        picker=board.get_by_role('button',name='Сменить модель или подключение AI')
        popup=board.get_by_role('menu',name='Подключение AI')
        mode=board.get_by_role('combobox',name='Режим',exact=True)
        prompt=board.locator('#mai-prompt')
        state=board.locator('.mai-model-state')
        expect(board.locator('#mai-new')).to_be_enabled()
        board.click('#mai-new')
        if nemo:
            picker.click()
            popup.locator('#mai-gigachat').click()
        expect(state).to_contain_text('GigaChat 4')
        mode.select_option('chat')
        prompt.fill('Первое сообщение в GigaChat')
        prompt.press('Enter')
        expect(board.locator('.mai-assistant').last).to_contain_text('Ответ облачной модели')
        expect(board.locator('#mai-new')).to_be_enabled()
        prompt.fill('Черновик при переключении')
        board.set_viewport_size(dict(width=320,height=660))
        picker.press('Enter')
        expect(popup).to_be_visible()
        expect(popup.locator('#mai-gigachat')).to_have_attribute('aria-current','true')
        expect(popup.get_by_role('menuitem',name='MCP')).to_be_enabled()
        assert board.evaluate("""()=>{
          const menu=document.querySelector('#mai-connections').getBoundingClientRect();
          const frame=document.querySelector('#mai-panel').getBoundingClientRect();
          return menu.width>0 && menu.height>0 && menu.left>=frame.left && menu.right<=frame.right && menu.top>=frame.top;
        }""")
        for theme,accent in [('dark','#cc5656'),('light','#176547')]:
            colors=board.evaluate("""([theme,accent])=>{
              const chat=document.querySelector('#mai-chat'),popup=document.querySelector('#mai-connections');
              chat.dataset.theme=theme;
              chat.style.setProperty('--mai-accent',accent);
              const keys=['--mai-base','--mai-accent'];
              return [chat,popup].map(el=>keys.map(key=>getComputedStyle(el).getPropertyValue(key).trim()));
            }""",[theme,accent])
            assert colors[0]==colors[1] and colors[1][1]==accent,colors
        board.keyboard.press('Escape')
        expect(picker).to_be_focused()
        expect(popup).to_be_hidden()

        fail_nemotron.append(True)
        picker.click()
        popup.locator('#mai-nemotron').press('ArrowRight')
        popup.locator('#mai-nemotron-auto').press('Enter')
        # Индикатор загрузки и ошибка используют одну область статуса.
        expect(popup.get_by_role('status')).to_have_attribute('data-failed','true')
        expect(popup.locator('#mai-nemotron')).to_be_enabled()
        expect(state).to_contain_text('GigaChat 4')
        expect(prompt).to_have_value('Черновик при переключении')
        expect(board.get_by_text('Первое сообщение в GigaChat',exact=True)).to_be_visible()
        popup.locator('#mai-nemotron').press('ArrowRight')
        popup.locator('#mai-nemotron-auto').press('Enter')
        expect(state).to_contain_text('Nemotron')
        expect(mode).to_have_value('chat')
        expect(prompt).to_have_value('Черновик при переключении')
        prompt.press('Enter')
        expect(board.locator('.mai-assistant').last).to_contain_text('AI · Nemotron')
        expect(board.locator('.mai-assistant').last).to_contain_text('Ответ облачной модели')
        expect(board.locator('.mai-author').first).to_have_text('AI · GigaChat 4')
        expect(board.locator('#mai-new')).to_be_enabled()
        assert cloud_requests[-1][0].endswith('/v1/nemotron')
        assert [m['content'] for m in cloud_requests[-1][1] if m['role']=='user']==['Черновик при переключении']

        picker.tap()
        popup.get_by_role('menuitem',name='MCP').tap()
        expect(board.get_by_role('region',name='Внешний агент')).to_be_visible(timeout=20000)
        expect(state).to_contain_text('Qwen4')
        assert local_requests==['access'],local_requests
        board.locator('#mx-close').click()
        expect(board.get_by_text('Первое сообщение в GigaChat',exact=True)).to_be_visible()
        prompt.fill('Проверка локального ответа')
        prompt.press('Enter')
        expect(board.locator('.mai-assistant').last).to_contain_text('Ответ Qwen')
        expect(board.locator('#mai-new')).to_be_enabled()
        picker.click()
        popup.locator('#mai-gigachat').click()
        expect(state).to_contain_text('GigaChat 4')
        expect(board.get_by_text('Ответ Qwen',exact=True)).to_be_visible()
        assert len(starts)==2,starts
        assert not errors,errors
        print(browser.browser_type.name,cloud_model,'— на главной, доске, в тренажёре, кабинете и отдельном окне; Qwen в тренажёре',flush=True)
    finally:
        ctx.close()


def check_engine(engine):
    # У браузеров разные тестовые сутки и независимый счётчик запросов.
    with subprocess.Popen(['node','--input-type=module','-e',FAKE_PROVIDER],
                          cwd=ROOT,stdout=subprocess.PIPE,text=True) as gateway:
        try:
            port,short_port=map(int,gateway.stdout.readline().split())
            endpoint=f'http://127.0.0.1:{port}/v1/chat'
            check_gateway(endpoint,f'http://127.0.0.1:{short_port}/v1/chat')
            with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server:
                bridge.PORT=server.server_port
                bridge.ORIGIN=bridge.SITE=URL[:-1]
                bridge.HOME=Path(tmp)
                bridge.runtime.STATUS['state']='ready'
                bridge.runtime.get=lambda path:{'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
                bridge.generate=qwen
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    with engine.launch() as browser:
                        run(browser,endpoint)
                finally:
                    server.shutdown()
        finally:
            gateway.terminate()

if __name__=='__main__':
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            check_engine(engine)
