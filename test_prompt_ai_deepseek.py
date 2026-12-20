"""Два чата и реальный локальный Worker. Ответы PlusVibeAPI и Supabase имитируются."""
from urllib.parse import unquote, urlsplit
from hashlib import sha256
import json

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_agents_everywhere import INIT
from test_prompt_ai_harness import action, create, frame, ids
from test_prompt_ai_lesson_prep import fixture, saved, selected
from test_prompt_ai_window import LITE, ROOT, URL, menu, setup
from test_prompt_ai_worker import site, worker

FREE='deepseek-0731'
PAID='deepseek-1214'
OPTIONS={FREE:'DeepSeek V4 Flash 0731', PAID:'DeepSeek V4.1 Flash 1214'}


def prepare(ctx, api, requests, owner=True):
    ctx.add_init_script(INIT if owner else INIT.replace('value.app_metadata.is_owner=true;', ''))
    def html(route):
        name=urlsplit(route.request.url).path.strip('/')
        source=(ROOT/name).read_text()
        source=source.replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat',URL+'v1/chat')
        if 'name="mathh-gigachat-endpoint"' not in source:
            source=source.replace('<head>',f'<head><meta name="mathh-gigachat-endpoint" content="{URL}v1/chat">',1)
        route.fulfill(content_type='text/html',body=source)
    for name in ('index.html','boards.html'):
        ctx.route(URL+name+'*',html)
    fixture(ctx)

    def deepseek(route):
        path=urlsplit(route.request.url).path
        data=route.request.post_data_json
        auth=route.request.headers.get('authorization')
        assert auth=='Bearer fake-mathh-session-for-agent'
        if not path.endswith('/usage'):
            requests.append((path,data))
            assert 'PRIVATE_NAME' not in route.request.post_data
            assert data.get('paid') is True if path.endswith(PAID) else 'paid' not in data
        response=api.post(path,data=data,headers={'Origin':site,'Authorization':auth,'Accept':'application/x-ndjson'})
        route.fulfill(status=response.status,content_type=response.headers['content-type'],body=response.body())
    ctx.route(URL+'v1/deepseek**',deepseek)


def choose(page,model):
    if not page.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
        page.locator('#aiModel').click()
    expect(page.locator('#aiModelChoice')).to_be_enabled()
    page.locator('#aiModelChoice').press('Space')
    root=page.get_by_role('listbox',name='Варианты поля «Модель»')
    root.get_by_role('option',name='DeepSeek',exact=True).hover()
    submenu=page.get_by_role('listbox',name='DeepSeek',exact=True)
    expect(submenu).to_be_visible()
    submenu.get_by_role('option',name=OPTIONS[model],exact=True).click()
    page.keyboard.press('Escape')
    expect(page.locator('#aiModel')).to_have_attribute('aria-busy','false')
    expect(page.locator('#homeConnect')).to_be_hidden()
    expect(page.locator('#aiModelChoice')).to_have_value(model)
    expect(page.locator('#aiModel')).to_have_text(OPTIONS[model])


def check_usage(notice, text):
    ring=notice.get_by_role('button',name='Расход DeepSeek')
    panel=notice.locator('.deepseek-usage')
    expect(panel).to_be_hidden()
    ring.click()
    expect(panel).to_contain_text(text)
    ring.press('Escape')
    expect(panel).to_be_hidden()


def check_million(page):
    state=page.evaluate("""async()=>{
      const {mountDeepSeekMeter}=await import('./astra/deepseek.js');
      const host=document.createElement('div');
      host.id='test-meter';
      const life=new AbortController();
      const render=mountDeepSeekMeter(host,life.signal);
      const ring=host.querySelector('.deepseek-ring');
      const values=[];
      for(const freeTokens of [0,999999,1000000,1250000,30000000]){
        render('deepseek-0731',{freeTokens,paidRub:0});
        values.push([ring.textContent.trim(),parseFloat(ring.style.getPropertyValue('--token-progress'))]);
      }
      life.abort();
      return values;
    }""")
    assert state==[['0',0],['0',.999999],['1',0],['1',.25],['30',0]],state


def theme(page,selector):
    page.set_viewport_size(dict(width=390,height=844))
    elements=[]
    for mode,palette in [('light',{'id':'phys'}),('dark',{'id':'custom','color':'#8c3265'})]:
        page.evaluate('''([mode,palette])=>{
          document.documentElement.dataset.theme=mode;MathhAccent.preview(palette);
        }''',[mode,palette])
        element=page.locator(selector)
        expect(element).to_be_visible()
        assert element.evaluate('''el=>{const box=el.getBoundingClientRect();
          return el.scrollWidth<=el.clientWidth+1 && box.left>=0 && box.right<=innerWidth+1;
        }'''),element.bounding_box()
        elements.append(element.evaluate("el=>getComputedStyle(el).color"))
    assert elements[0]!=elements[1],elements


def check_loading(browser, api):
    pending = []
    def delayed(route):
        pending.append(route)
    def prepare_loading(ctx):
        prepare(ctx,api,[])
        owner=sha256(b'mathh:astra:owner:window-test').hexdigest()
        history={'selected':'loading-test','chats':[{'id':'loading-test','title':'Тестовый чат',
            'updated':1700000000000,'turns':[{'question':'Проверка','answer':'Ответ'}]}]}
        ctx.add_init_script(f"localStorage.setItem({json.dumps('mathh:ai-home:v1:'+owner)},{json.dumps(json.dumps(history))})")
        for path in ('v1/chat','v1/nemotron/usage','v1/deepseek/usage'):
            ctx.route(URL+path,delayed)
    page,_,errors,_=setup(browser,'index.html',prepare_loading)
    try:
        page.emulate_media(reduced_motion='no-preference')
        page.locator('#returnAI').click()
        model=page.locator('#aiModel')
        spinner=page.locator('#modelLoading')
        status=page.locator('#homeConnect')
        send=page.locator('#aiForm .send')
        def select(name):
            if not page.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
                model.click()
            page.locator('#aiModelChoice').press('Space')
            options=page.get_by_role('listbox',name='Варианты поля «Модель»')
            if name.startswith(('DeepSeek','Nemotron')):
                family=name.split()[0]
                options.get_by_role('option',name=family,exact=True).hover()
                options=page.get_by_role('listbox',name=family,exact=True)
                expect(options).to_be_visible()
            options.get_by_role('option',name=name,exact=True).click()
            page.keyboard.press('Escape')
            expect(model).to_have_attribute('aria-busy','true')
            expect(model).to_have_text(name)
            expect(spinner).to_be_visible()
            expect(status).to_be_hidden()
            page.locator('#question').fill('Проверка')
            expect(send).to_be_disabled()
            expect(page.locator('#homeDetach')).to_be_visible()
            expect(page.locator('#homeDetach')).to_be_disabled()
            expect(spinner).to_have_css('opacity','1',timeout=2500)
        def take(path):
            for _ in range(100):
                for route in pending:
                    if route.request.url == URL+path:
                        pending.remove(route)
                        return route
                page.wait_for_timeout(20)
            raise AssertionError((path,[route.request.url for route in pending]))
        def layout():
            return [page.locator(selector).bounding_box() for selector in
                    ('#aiForm','#aiStart .examples','#homeDetach','#aiHeading','#aiModel','#aiForm .send','#aiThread .thread-head')]
        def complete(path,payload):
            before=layout()
            take(path).fulfill(json=payload)
            expect(model).to_have_attribute('aria-busy','false')
            expect(spinner).to_be_hidden()
            expect(status).to_be_hidden()
            expect(send).to_be_enabled()
            expect(page.locator('#homeDetach')).to_be_enabled()
            for previous,after in zip(before,layout()):
                if previous is None and after is None:continue
                assert previous and after,(previous,after)
                assert all(abs(previous[key]-after[key])<1 for key in ('x','y','width','height')),(previous,after)
        select(OPTIONS[PAID])
        expect(page.locator('#deepSeekNotice .deepseek-paid')).to_have_count(0)
        complete('v1/deepseek/usage',dict(day='2026-12-19',freeTokens=0,freeUnknown=0,paidRub=0,paidUnknown=0))
        page.locator('#resumeChat').click()
        expect(page.locator('#dialogTitle')).to_have_text('Тестовый чат')
        expect(page.locator('#aiThread .thread-head > #homeDetach')).to_be_visible()
        select('GigaChat 4')
        complete('v1/chat',dict(agent=True,stream=True,multiple=True))
        select('Nemotron 3 Ultra')
        take('v1/nemotron/usage').fulfill(status=503,json={'error':'Временная ошибка подключения'})
        expect(status).to_contain_text('Временная ошибка подключения')
        expect(spinner).to_be_hidden()
        page.get_by_role('button',name='Повторить',exact=True).click()
        expect(spinner).to_be_visible()
        expect(status).to_be_hidden()
        complete('v1/nemotron/usage',dict(day='2026-12-19',used=0,limit=50))
        # Повторный выбор во время ожидания: результат прежней модели не выключает кольцо.
        select('GigaChat 4')
        select(OPTIONS[FREE])
        take('v1/chat').fulfill(json=dict(agent=True))
        expect(model).to_have_attribute('aria-busy','true')
        expect(spinner).to_be_visible()
        complete('v1/deepseek/usage',dict(day='2026-12-19',freeTokens=0,freeUnknown=0,paidRub=0,paidUnknown=0))
        select('GigaChat 4')
        spinner.click()
        expect(status).to_contain_text('Подключение отменено')
        expect(spinner).to_be_hidden()
        take('v1/chat').fulfill(json=dict(agent=True))
        expect(send).to_be_disabled()
        page.set_viewport_size(dict(width=320,height=700))
        page.emulate_media(reduced_motion='reduce')
        page.locator('#retryHome').click()
        for mode,palette in [('light',{'id':'phys'}),('dark',{'id':'custom','color':'#8c3265'})]:
            page.evaluate("""([mode,palette])=>{
              document.documentElement.dataset.theme=mode;MathhAccent.preview(palette);
            }""",[mode,palette])
            expect(spinner).to_be_visible()
            assert spinner.evaluate('e=>getComputedStyle(e,"::after").animationName')=='none'
            assert spinner.evaluate('e=>{const box=e.getBoundingClientRect();return box.left>=0 && box.right<=innerWidth}')
        complete('v1/chat',dict(agent=True))
        assert not errors,errors
    finally:
        for route in pending:
            route.abort()
        page.context.close()
    print(browser.browser_type.name,'— кольцо подключения, ошибка, отмена, быстрая смена, темы и узкий экран',flush=True)



def check_ui(browser,api):
    requests=[]
    home,_,errors,_=setup(browser,'index.html',lambda ctx:prepare(ctx,api,requests))
    try:
        home.emulate_media(reduced_motion='reduce')
        home.locator('#returnAI').click()
        choose(home,FREE)
        notice=home.locator('#deepSeekNotice')
        home.locator('#aiModel').click()
        effort=home.locator('#aiRange')
        expect(effort).to_have_attribute('max','2')
        expect(effort).to_have_attribute('aria-valuetext','Высокое')
        effort.press('Home')
        expect(effort).to_have_attribute('aria-valuetext','Низкое')
        home.keyboard.press('Escape')
        check_million(home)
        check_usage(notice,'Бесплатных токенов израсходовано — 0')
        expect(notice.locator('.deepseek-paid')).to_be_hidden()
        q=home.locator('#question')
        q.fill('Умножь')
        q.press('Enter')
        expect(home.locator('#dialogLog')).to_contain_text('Ответ 0731')
        assert requests[-1][1]['reasoning_effort']=='low'
        check_usage(notice,'Бесплатных токенов израсходовано — 13')
        before=len(requests)
        q.fill('Квота провайдера')
        q.press('Enter')
        expect(home.locator('#dialogLog')).to_contain_text('лимит PlusVibeAPI')
        check_usage(notice,'запросов без данных — 1')
        assert [path for path,_ in requests[before:]]==['/v1/'+FREE]

        choose(home,PAID)
        expect(notice.locator('.deepseek-paid')).to_have_count(0)
        home.locator('#aiModel').click()
        expect(effort).to_have_attribute('aria-valuetext','Высокое')
        effort.press('End')
        expect(effort).to_have_attribute('aria-valuetext','Максимальное')
        home.keyboard.press('Escape')
        png=home.locator('#aiModel').screenshot()
        image=dict(name='PRIVATE_NAME.png',mimeType='image/png',buffer=png)
        q.fill('Что на рисунке?')
        home.locator('#chatFile').set_input_files(image)
        send=home.get_by_role('button',name='Отправить платный запрос')
        expect(send).to_be_enabled()
        send.click()
        expect(home.locator('#dialogLog')).to_contain_text('Изображение принято')
        check_usage(notice,'0,012345')
        assert requests[-1][1]['reasoning_effort']=='max'
        assert requests[-1][1]['image'].startswith('data:image/jpeg;base64,')
        theme(home,'#deepSeekNotice')
        expect(home.locator('#aiModelChoice')).to_be_enabled()
        home.locator('#aiModel').click()
        home.locator('#aiModelChoice').click()
        family=home.get_by_role('option',name='DeepSeek',exact=True)
        expect(family).to_be_visible()
        expect(home.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=OPTIONS[FREE])).to_have_count(0)
        expect(home.locator('#currentModel')).to_have_text(OPTIONS[PAID])
        expect(home.locator('#effortValue')).to_have_text('Максимальное')
        for selector in ('#aiModelChoice','.codex-top .select-face'):
            expect(home.locator(selector)).to_have_css('outline-style','none')
        home.keyboard.press('ArrowUp')
        expect(home.locator('#aiSettings .ms-option[data-active]')).to_have_css('outline-style','none')
        home.keyboard.press('Escape')
        expect(home.get_by_role('listbox')).to_be_hidden()
        home.keyboard.press('Escape')
        home.reload()
        home.locator('#returnAI').click()
        expect(home.locator('#aiModelChoice')).to_have_value(FREE)
        expect(home.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(home.locator('#homeConnect')).to_be_hidden()
        home.set_viewport_size(dict(width=1230,height=845))

        home.get_by_role('combobox',name='Подтверждение действий ИИ').select_option('ask')
        create(home,'Учебная')
        agent=home.get_by_role('combobox',name='Режим работы ИИ')
        agent.select_option('plan')
        output=selected(home)
        expect(action(output,'Передать агенту')).to_be_visible(timeout=65000)
        assert not ids(frame(home)) and saved(home) is None
        action(output,'Передать агенту').click()
        expect(action(output,'Подтвердить')).to_be_visible()
        assert not ids(frame(home)) and saved(home) is None
        action(output,'Подтвердить').click()
        expect(output).to_contain_text('версия 1',timeout=65000)
        board_ids=ids(frame(home))
        assert len(set(board_ids))==15
        draft=saved(home)
        variant,=draft['editor']['variants']
        assert variant['code'] is None and [f"oge9-{block['card'].split(':')[1]}" for block in variant['blocks']]==board_ids
        assert unquote(output.get_by_role('link',name='Открыть черновик домашней').get_attribute('href')).endswith('works.html#/lesson/m1:r0')
        assert any(path.endswith(FREE) and any(t['name']=='new_board' for t in data['tools']) for path,data in requests)

        board=home.context.new_page()
        board.on('pageerror',lambda error:errors.append(str(error)))
        board.emulate_media(reduced_motion='reduce')
        board.goto(URL+'boards.html')
        board.evaluate("""async template=>{
          DB.boards.push({...template,id:'deepseek-test',name:'Вторая тестовая',objects:[],imageLib:[]});
          await openBoard('deepseek-test');
        }""", LITE)
        menu(board)
        family=board.locator('#mai-deepseek')
        family.hover()
        expect(board.locator('#mai-deepseek-models')).to_be_visible()
        board.locator('#mai-'+FREE).click()
        embedded=board.locator('#mai-deepseek-notice')
        expect(board.locator('#mai-model-state')).to_have_text(OPTIONS[FREE])
        expect(embedded.locator('.deepseek-paid')).to_be_hidden()
        expect(board.locator('#mai-image-pick')).to_be_hidden()
        expect(board.get_by_role('combobox',name='Подтверждение действий ИИ')).to_have_value('ask')
        board.locator('#mai-model-choice').click()
        board_slider=board.locator('#mai-effort-range')
        expect(board_slider).to_have_attribute('max','2')
        board_slider.press('End')
        expect(board_slider).to_have_attribute('aria-valuetext','Максимальное')
        board.keyboard.press('Escape')
        board.locator('#mai-prompt').fill('Отказ провайдера')
        board.locator('#mai-prompt').press('Enter')
        expect(board.locator('#mai-messages')).to_contain_text('PlusVibeAPI отклонил')
        check_usage(embedded,'запросов без данных — 2')
        assert requests[-1][0].endswith(FREE) and requests[-1][1]['reasoning_effort']=='max'
        board.locator('#mai-connection-choice').click()
        family.press('ArrowRight')
        expect(board.locator('#mai-'+PAID)).to_have_text(OPTIONS[PAID])
        board.locator('#mai-'+PAID).click()
        expect(board.locator('#mai-model-state')).to_have_text(OPTIONS[PAID])
        expect(embedded.locator('.deepseek-paid')).to_have_count(0)
        board.locator('#mai-image').set_input_files(image)
        expect(board.get_by_role('button',name='Убрать изображение')).to_be_visible()
        board.get_by_role('button',name='Отправить платный запрос').click()
        expect(board.locator('#mai-messages')).to_contain_text('Изображение принято')
        assert requests[-1][1]['reasoning_effort']=='high'
        check_usage(embedded,'0,02469')
        theme(board,'#mai-deepseek-notice')
        board.locator('#mai-connection-choice').click()
        family.hover()
        expect(board.locator('#mai-'+FREE)).to_be_visible()
        board.keyboard.press('Escape')
        expect(board.locator('#mai-'+FREE)).to_be_hidden()
        board.keyboard.press('Escape')
        expect(board.locator('#mai-connections')).to_be_hidden()
        assert not errors,errors
    finally:
        home.context.close()
    page,_,errors,_=setup(browser,'index.html',lambda ctx:prepare(ctx,api,requests,owner=False))
    try:
        page.locator('#returnAI').click()
        expect(page.locator('#aiModelChoice option[value^="deepseek-"]')).to_have_count(0)
        page.goto(URL+'boards.html')
        menu(page)
        expect(page.locator('#mai-'+FREE)).to_have_count(0)
        expect(page.locator('#mai-'+PAID)).to_have_count(0)
        assert not errors,errors
    finally:
        page.context.close()
    print(browser.browser_type.name,'— два чата, темы, палитры, узкий экран, права, доска и отдельный черновик домашней',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            with worker(pw,plusvibe=True) as api, engine.launch() as browser:
                check_loading(browser,api)
                check_ui(browser,api)
