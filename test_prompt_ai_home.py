"""Полноэкранный чат на главной. Изолированные учётная запись и мост Mac."""
from hashlib import sha256
import http.server
import json
from pathlib import Path
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright, expect
from test_prompt_ai_window import setup, bridge, URL, settle


def check_heading(browser):
    p,_,errors,_ = setup(browser,'index.html')
    p.emulate_media(reduced_motion='reduce')
    open_chat = p.locator('#returnAI')
    heading = p.locator('#aiHeading')
    size = p.get_by_role('slider',name='Размер заголовка')
    theme = p.get_by_role('radiogroup',name='Тема')
    palette = p.get_by_role('radiogroup',name='Цвет оформления')

    def check_font(px):
        p.wait_for_function(
            "px => Math.abs(parseFloat(getComputedStyle(document.querySelector('#aiHeading')).fontSize) - px) < .02",
            arg=px,
        )

    def open_settings():
        p.click('#lgMenuToggle')
        p.click('#menuFieldSettings')
        expect(size).to_be_visible()

    try:
        open_chat.click()
        expect(heading).to_be_visible()
        check_font(43.296)
        open_settings()
        expect(size).to_have_value('88')
        text_size = p.locator('#aiTextSize')
        text_size.press('End')
        expect(p.locator('#question')).to_have_css('font-size','24px')
        expect(p.locator('#dialogLog')).to_have_css('font-size','24px')
        p.wait_for_function('window.MathhThemeProfile.aiWindow().textSize===24')
        text_size.press('Home')
        expect(p.locator('#dialogLog')).to_have_css('font-size','14px')
        size.focus()
        size.press('Home')
        check_font(34.44)
        expect(size).to_have_attribute('aria-valuetext','70%')
        expect(p.locator('#aiHeadingSizeValue')).to_have_text('70%')
        theme.get_by_role('radio',name='Тёмная').check()
        expect(p.locator('html')).to_have_attribute('data-theme','dark')
        palette.get_by_role('radio',name='Физика').check()
        expect(p.locator('html')).to_have_attribute('data-mathh-accent','phys')
        theme.get_by_role('radio',name='Светлая').check()
        expect(p.locator('html')).to_have_attribute('data-theme','light')
        palette.get_by_role('radio',name='Свой цвет').click()
        p.get_by_label('Выбрать свой оттенок').fill('#852f73')
        expect(p.locator('html')).to_have_attribute('data-mathh-accent','custom')
        expect(size).to_have_value('70')

        p.reload()
        p.set_viewport_size(dict(width=320,height=700))
        open_chat.tap()
        check_font(24.5)
        open_settings()
        expect(size).to_have_value('70')
        size.focus()
        size.press('End')
        check_font(38.5)
        expect(size).to_have_attribute('aria-valuetext','110%')
        box = size.bounding_box()
        assert 0 <= box['x'] and box['x'] + box['width'] <= 320
        p.click('#lgMenuToggle')
        expect(size).to_be_hidden()
        phrases = {heading.inner_text()}
        for _ in range(5):
            p.locator('#chooseSubjects').tap()
            open_chat.tap()
            expect(heading).to_be_visible()
            assert heading.inner_text() not in phrases
            phrases.add(heading.inner_text())
            assert heading.evaluate('element => element.scrollWidth === element.clientWidth')
        assert not errors,errors
        print(browser.browser_type.name,'— размер, сохранение, две темы, палитры и шесть фраз на 320 px проверены')
    finally:
        p.context.close()


def check_local_loading(browser):
    pending=[]
    held=False
    def prepare(context):
        def delay_pair(route):
            nonlocal held
            if route.request.method=='POST' and not held:
                held=True
                pending.append(route)
            else:
                route.continue_()
        context.route(f'http://127.0.0.1:{bridge.PORT}/pair',delay_pair)
    page,_,errors,_=setup(browser,'index.html',prepare)
    try:
        page.emulate_media(reduced_motion='reduce')
        page.locator('#returnAI').click()
        model=page.locator('#aiModel')
        spinner=page.locator('#modelLoading')
        expect(model).to_have_attribute('aria-busy','true')
        expect(spinner).to_be_visible()
        expect(page.locator('#homeConnect')).to_be_hidden()
        expect(page.locator('#homeDetach')).to_be_visible()
        expect(page.locator('#homeDetach')).to_be_disabled()
        page.locator('#question').fill('Проверка соединения')
        expect(page.locator('#aiForm .send')).to_be_disabled()
        for _ in range(250):
            if pending:break
            page.wait_for_timeout(20)
        assert pending,'Не получен запрос подключения Qwen'
        elements=('#aiForm','#aiStart .examples','#homeDetach','#aiHeading','#aiModel','#aiForm .send')
        before=[page.locator(selector).bounding_box() for selector in elements]
        pending.pop().continue_()
        expect(model).to_have_attribute('aria-busy','false',timeout=20000)
        expect(spinner).to_be_hidden()
        expect(page.locator('#homeConnect')).to_be_hidden()
        expect(page.locator('#homeDetach')).to_be_enabled()
        expect(page.locator('#aiForm .send')).to_be_enabled()
        for previous,after in zip(before,[page.locator(selector).bounding_box() for selector in elements]):
            assert all(abs(previous[key]-after[key])<1 for key in ('x','y','width','height')),(previous,after)
        assert not errors,errors
    finally:
        for route in pending:route.abort()
        page.context.close()
    print(browser.browser_type.name,'— единый индикатор при подключении локальной Qwen и постоянная геометрия',flush=True)


def run(browser):
    p,events,errors,starts = setup(browser,'index.html')
    open_chat = p.locator('#returnAI')
    field = p.locator('#question')
    log = p.locator('#dialogLog')
    picker = p.locator('#aiModel')
    subjects = p.locator('#subjBar')
    try:
        expect(subjects).to_be_visible()
        expect(open_chat).to_be_visible()
        expect(field).to_be_hidden()
        assert not starts and not events
        expect(p.locator('#chatStyle')).to_have_count(1)
        p.screenshot(path='/tmp/47-'+browser.browser_type.name+'-home.png')
        open_chat.click()
        expect(picker).to_be_enabled()
        expect(p.locator('#aiModelChoice option[value="gigachat-4"]')).to_have_count(0)
        expect(subjects).to_be_hidden()
        expect(p.locator('#mai-panel')).to_be_hidden()
        assert len(starts)==1
        mode = p.get_by_role('combobox', name='Режим работы ИИ')
        if mode.is_visible():
            mode.select_option('chat')
        picker.click()
        slider=p.locator('#aiRange')
        expect(slider).to_have_attribute('max','3')
        slider.press('ArrowRight')
        expect(slider).to_have_attribute('aria-valuetext','Низкое')
        p.keyboard.press('Escape')
        field.fill('Первый вопрос')
        field.press('Enter')
        expect(log.locator('.answer .katex')).to_have_count(1)
        settle(p)
        expect(p.locator('.lg-side')).to_have_css('flex-direction','row')
        expect(p.locator('#chatHistory')).to_be_visible()
        expect(p.locator('#aiThread .thread-head > #showHistory + #homeDetach + #dialogTitle')).to_have_count(1)
        expect(p.locator('#homeDetach')).to_be_visible()
        expect(p.locator('#showHistory')).to_be_hidden()
        p.screenshot(path='/tmp/47-'+browser.browser_type.name+'-chat.png')
        field.fill('И ещё')
        field.press('Enter')
        expect(log.locator('.answer .katex')).to_have_count(2)
        calls=[d for a,d in events if a=='stream']
        assert len(calls)==2 and all(d['reasoning_effort']=='low' and not d.get('tools') for d in calls)
        assert calls[-1]['messages'][1]['content']=='Первый вопрос'
        field.fill('Черновик')
        p.click('#startChat')
        field.fill('Второй вопрос')
        field.press('Enter')
        expect(log.locator('.answer .katex')).to_have_count(1)
        expect(p.locator('#chatList .chat-history-row')).to_have_count(2)
        assert len([d for a,d in events if a=='stream'][-1]['messages'])==2
        p.click('#searchChats')
        p.fill('#findChat','первый')
        p.click('#chatList .chat-history-row button:first-child')
        expect(field).to_have_value('Черновик')
        p.click('#hideHistory')
        expect(p.locator('#chatHistory')).to_be_hidden()
        expect(p.locator('#showHistory')).to_be_visible()
        expect(p.locator('#homeDetach')).to_be_visible()
        expect(p.locator('#aiThread .thread-head > #showHistory + #homeDetach + #dialogTitle')).to_have_count(1)
        assert p.locator('#aiForm').bounding_box()['width']>=1198
        p.set_viewport_size(dict(width=390,height=844))
        p.click('#showHistory')
        expect(log.locator('.katex').first).to_be_hidden()
        p.keyboard.press('Escape')
        p.click('#leaveChat')
        p.click('#chooseSubjects')
        expect(subjects).to_be_visible()
        expect(field).to_be_hidden()
        p.screenshot(path='/tmp/47-'+browser.browser_type.name+'-small.png')
        open_chat.click()
        p.click('#resumeChat')
        expect(log.locator('.reply')).to_have_count(2)
        assert len(starts)==1
        field.fill('Остановить')
        field.press('Enter')
        expect(log.locator('.reply').last).to_contain_text('Начало')
        p.click('#aiForm .send')
        expect(log.locator('.stopped')).to_have_text('Ответ остановлен')
        p.evaluate("""() => {
          window.previousSession=TrainerSession;
          window.TrainerSession={...previousSession,isLeader:()=>true,isShared:()=>true,getCode:()=>'lesson'};
        }""")
        expect(p.locator('#aiScreen')).to_have_count(0)
        expect(open_chat).to_be_hidden()
        expect(subjects).to_be_visible()
        p.evaluate('window.TrainerSession=window.previousSession')
        expect(open_chat).to_be_visible()
        open_chat.click()
        expect(picker).to_be_enabled()
        p.click('#resumeChat')
        expect(log.locator('.stopped')).to_have_text('Ответ остановлен')
        p.evaluate("""() => {
          testUser.app_metadata.mathh_role='student';
          authListeners.forEach(fn=>fn('SIGNED_OUT',null));
        }""")
        expect(subjects).to_be_visible()
        expect(open_chat).to_be_hidden()
        expect(p.locator('#aiScreen')).to_have_count(0)
        expect(p.locator('#chatStyle')).to_have_count(0)
        expect(p.locator('.lg-side')).to_have_css('flex-direction','row')
        p.set_viewport_size(dict(width=1280,height=800))
        expect(p.locator('.lg-side')).to_have_css('flex-direction','column')
        p.locator('#subjBar [data-id=math]').click()
        expect(p.locator('#mainTabs')).to_be_visible()
        assert not errors,errors
        print(browser.browser_type.name,'— предметы, подключение, история, остановка, смена роли проверены')
    finally:
        p.context.close()


def check_landscape_rim(page):
    page.locator('#lgMenuToggle').click()
    page.locator('#homeLandscapeToggle').click()
    expect(page.locator('html')).to_have_attribute('data-home-landscape', '')
    page.locator('#lgMenuToggle').click()
    for selector in ('#aiForm', '#aiThread', '#chatHistory', '.lg-side > .lg-glass'):
        surface = page.locator(selector)
        expect(surface).to_be_visible()
        rim = surface.evaluate("""el => {
            const s = getComputedStyle(el), a = getComputedStyle(el,'::after');
            return [s.borderTopWidth, a.paddingTop, a.maskComposite, a.pointerEvents,
                    s.borderTopLeftRadius === a.borderTopLeftRadius];
        }""")
        assert rim == ['1px', '2px', 'exclude, add', 'none', True], (selector, rim)
    page.locator('#question').click()
    expect(page.locator('#question')).to_be_focused()


def check_gigachat(browser):
    calls = []

    def prepare(context):
        source = (Path(__file__).parent / 'index.html').read_text()
        source = source.replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat','/v1/chat')
        context.route(URL+'index.html', lambda route: route.fulfill(content_type='text/html',body=source))

        def answer(route):
            if route.request.method=='GET':
                return route.fulfill(json={'agent':False})
            assert route.request.headers['authorization']=='Bearer fake-mathh-session'
            calls.append(route.request.post_data_json['messages'])
            route.fulfill(json={'answer':'Облачный ответ $x=5$'})

        context.route(URL+'v1/chat',answer)
        context.add_init_script("""Object.defineProperty(window,'testUser',{
            configurable:true,
            set(value){
              value.app_metadata.is_owner=true;
              Object.defineProperty(window,'testUser',{value,configurable:true});
            }
          });""")

    p,events,errors,starts = setup(browser,'index.html',prepare)
    try:
        p.evaluate("""() => {
          const clients=[window.SB,window.__mathhSb,window.CabinetCloud?.client(),
                         window.WorksCloud?.client(),window.StudentMemory?.lessonClient?.()];
          for (const client of clients.filter(Boolean)) client.auth.getSession=async()=>({
            data:{session:{user:window.testUser,access_token:'fake-mathh-session'}}
          });
        }""")
        p.locator('#returnAI').click()
        field = p.locator('#question')
        picker = p.locator('#aiModel')
        connect_qwen = p.get_by_role('button',name='Подключить Qwen4',exact=True)

        def choose_model(name):
            picker.click()
            select = p.get_by_role('combobox',name='Модель',exact=True)
            select.press('Space')
            p.get_by_role('listbox').get_by_role('option',name=name,exact=True).click()
            p.keyboard.press('Escape')
            expect(picker).to_contain_text(name)

        expect(picker).to_contain_text('Qwen4 35B')
        expect(connect_qwen).to_be_visible()
        expect(p.locator('#homeConnect span')).to_be_empty()
        assert not starts and not events
        choose_model('GigaChat 4')
        expect(picker).to_contain_text('GigaChat 4')
        expect(picker).to_have_attribute('aria-busy','false')
        expect(p.locator('#homeConnect')).to_be_hidden()
        expect(p.get_by_role('combobox',name='Режим работы ИИ')).to_be_hidden()
        for theme,palette in (('light','math'),('dark','phys')):
            p.evaluate("""([theme,palette]) => {
              document.documentElement.dataset.theme=theme;
              document.documentElement.dataset.mathhAccent=palette;
            }""",[theme,palette])
            picker.click()
            select = p.get_by_role('combobox',name='Модель',exact=True)
            expect(select).to_have_value('gigachat-4')
            select.press('Space')
            expect(p.get_by_role('listbox')).to_be_visible()
            p.keyboard.press('Escape')
            expect(p.get_by_role('listbox')).to_be_hidden()
            p.keyboard.press('Escape')
        p.set_viewport_size(dict(width=375,height=800))
        field.fill('Реши уравнение')
        field.press('Enter')
        expect(p.locator('#dialogLog .answer')).to_contain_text('Облачный ответ')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(1)
        field.fill('Проверь ответ')
        field.press('Enter')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(2)
        assert [x['role'] for x in calls[1]]==['system','user','assistant','user']
        assert calls[1][1]['content']=='Реши уравнение'
        assert not starts and not events and not errors,(starts,events,errors)

        p.set_viewport_size(dict(width=1230,height=845))
        field.fill('Личный черновик для Qwen')
        choose_model('Qwen4 35B')
        expect(connect_qwen).to_be_visible()
        assert not starts and not events
        connect_qwen.click()
        mode = p.get_by_role('combobox',name='Режим работы ИИ')
        expect(mode).to_be_visible()
        expect(p.locator('#homeConnect')).to_be_hidden()
        mode.select_option('chat')
        expect(field).to_have_value('Личный черновик для Qwen')
        field.press('Enter')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(3)
        assert len(starts)==1
        local = [data for action,data in events if action=='stream'][-1]
        assert len(local['messages'])==2

        choose_model('GigaChat 4')
        field.fill('Продолжи облачный диалог')
        expect(p.locator('#aiForm .send')).to_be_enabled()
        field.press('Enter')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(4)
        assert len(starts)==1 and len(calls)==3 and not errors
        assert 'Личный черновик для Qwen' not in [x['content'] for x in calls[-1]]
        check_landscape_rim(p)
        print(browser.browser_type.name,'— выбор обеих моделей, черновик, история, темы и чат без Mac проверены')
    finally:
        p.context.close()


def check_history_actions(browser):
    owner = sha256(b'mathh:astra:owner:window-test').hexdigest()
    history_key = 'mathh:ai-home:v1:' + owner
    saved = {'selected': 'history-b', 'chats': [
        {'id': 'history-b', 'title': 'Второй чат', 'updated': 1700000000001,
         'turns': [{'question': 'Второй чат', 'answer': 'Ответ второго'}]},
        {'id': 'history-a', 'title': 'Первый чат', 'updated': 1700000000000,
         'turns': [{'question': 'Первый чат', 'answer': 'Ответ первого'}], 'draft': 'Черновик первого'},
    ]}

    def prepare(context):
        context.add_init_script(f"""if (!localStorage.getItem({json.dumps(history_key)})) {{
            localStorage.setItem({json.dumps(history_key)},{json.dumps(json.dumps(saved))});
        }}""")

    p,events,errors,_ = setup(browser,'index.html',prepare)
    p.emulate_media(reduced_motion='reduce')
    chat_list = p.locator('#chatList')
    menu = p.locator('#chatActions')
    archive = p.get_by_role('dialog',name='Архив чатов')
    confirm = p.get_by_role('dialog',name='Удалить чат?')

    def actions(title, root=chat_list):
        return root.get_by_role('button',name=f'Действия с чатом «{title}»',exact=True)

    def action(label):
        return menu.get_by_role('button',name=label,exact=True)

    def glass(**settings):
        p.evaluate("""settings => {
            for (const [option,value] of Object.entries(settings)) {
                const key='mathh:experimental-landscape'+(option==='enabled'?'':':'+option);
                localStorage.setItem(key,value);
                window.dispatchEvent(new StorageEvent('storage',{key}));
            }
        }""",settings)

    def surfaces():
        return p.evaluate("""() => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const pixel = canvas.getContext('2d');
            return ['#chatArchive','#chatActions','#deleteChatDialog'].map(selector=>{
                const style=getComputedStyle(document.querySelector(selector));
                pixel.clearRect(0,0,1,1);
                pixel.fillStyle=style.backgroundColor;
                pixel.fillRect(0,0,1,1);
                const opacity=pixel.getImageData(0,0,1,1).data[3]/255;
                return [style.backgroundColor,style.color,style.backdropFilter||style.webkitBackdropFilter,opacity];
            });
        }""")

    def check_transparency():
        glass(transparency='15')
        dense = surfaces()
        glass(transparency='85')
        clear = surfaces()
        for before,after in zip(dense,clear):
            assert abs(before[3]-.85)<.01 and abs(after[3]-.15)<.01,(before,after)
            assert before[2]==after[2],(before,after)

    try:
        p.click('#returnAI')
        p.click('#resumeChat')
        first = actions('Первый чат')
        first.press('Enter')
        expect(action('Закрепить')).to_be_focused()
        for label in ('Закрепить','Архивировать','Удалить'):
            expect(action(label).locator('svg:visible')).to_have_count(1)
        p.keyboard.press('Escape')
        expect(menu).to_be_hidden()
        expect(first).to_be_focused()
        expect(chat_list).to_be_visible()
        first.click()
        p.locator('#dialogTitle').click()
        expect(menu).to_be_hidden()
        first.click()
        action('Закрепить').click()
        expect(chat_list.locator('.chat-history-row').first).to_contain_text('Первый чат')
        expect(chat_list.get_by_role('heading',name='Закреплённые')).to_be_visible()

        p.reload()
        p.click('#returnAI')
        p.click('#resumeChat')
        expect(chat_list.locator('.chat-history-row').first).to_contain_text('Первый чат')
        first.click()
        expect(action('Открепить').locator('svg.chat-action-alternate')).to_be_visible()
        action('Открепить').click()
        expect(chat_list.get_by_role('heading',name='Закреплённые')).to_have_count(0)
        first.click()
        action('Архивировать').click()
        expect(first).to_have_count(0)
        p.click('#openChatArchive')
        expect(archive).to_be_visible()
        archive.get_by_role('button',name='Первый чат',exact=True).click()
        expect(p.locator('#dialogLog')).to_contain_text('Ответ первого')
        expect(p.locator('#question')).to_have_value('Черновик первого')
        p.click('#openChatArchive')
        actions('Первый чат',archive).click()
        expect(action('Закрепить')).to_be_hidden()
        p.keyboard.press('Escape')
        expect(archive).to_be_visible()
        expect(actions('Первый чат',archive)).to_be_focused()
        actions('Первый чат',archive).click()
        expect(action('Вернуть из архива').locator('svg.chat-action-alternate')).to_be_visible()
        p.evaluate("""() => {
            document.documentElement.dataset.theme='light';
            MathhAccent.preview({id:'phys'});
        }""")
        glass(enabled='on', **{'light-glass':'tinted','transparency':'68','blur':'2'})
        tinted = surfaces()
        assert all('blur(' in surface[2] for surface in tinted),tinted
        p.evaluate("MathhAccent.preview({id:'custom',color:'#a2385f'})")
        accent = surfaces()
        assert all(a[0]!=b[0] for a,b in zip(tinted,accent)),(tinted,accent)
        check_transparency()
        glass(transparency='68')
        glass(**{'light-glass':'clear'})
        expect(p.locator('html')).to_have_attribute('data-home-colorless-glass','')
        clear = surfaces()
        assert all(a[:2]!=b[:2] for a,b in zip(accent,clear)),(accent,clear)
        check_transparency()
        glass(transparency='24')
        denser = surfaces()
        assert all(a[0]!=b[0] for a,b in zip(clear,denser)),(clear,denser)
        glass(blur='9')
        frosted = surfaces()
        assert all(a[2]!=b[2] for a,b in zip(denser,frosted)),(denser,frosted)
        if browser.browser_type.name=='chromium':
            devtools=p.context.new_cdp_session(p)
            devtools.send('Emulation.setEmulatedMedia',{'features':[
                {'name':'prefers-reduced-motion','value':'reduce'},
                {'name':'prefers-reduced-transparency','value':'reduce'},
            ]})
            assert p.evaluate("matchMedia('(prefers-reduced-transparency: reduce)').matches")
            assert all(surface[2]=='none' for surface in surfaces())
            devtools.send('Emulation.setEmulatedMedia',{'features':[
                {'name':'prefers-reduced-motion','value':'reduce'},
            ]})
        expect(archive).to_be_visible()
        expect(menu).to_be_visible()
        action('Вернуть из архива').click()
        expect(archive.get_by_text('Архив пуст')).to_be_visible()
        expect(archive.get_by_role('button',name='Закрыть',exact=True)).to_be_focused()
        archive.get_by_role('button',name='Закрыть',exact=True).click()
        expect(first).to_be_visible()

        p.set_viewport_size(dict(width=320,height=700))
        p.click('#showHistory')
        second = actions('Второй чат')
        second.tap()
        expect(menu).to_be_visible()
        p.evaluate("""() => {
            document.documentElement.dataset.theme='dark';
            MathhAccent.preview({id:'phys'});
        }""")
        expect(menu).to_be_visible()
        check_transparency()
        dark_surface = menu.evaluate('el => getComputedStyle(el).backgroundColor')
        p.evaluate("""() => {
            document.documentElement.dataset.theme='light';
            MathhAccent.preview({id:'custom',color:'#a2385f'});
        }""")
        assert menu.evaluate('el => getComputedStyle(el).backgroundColor') != dark_surface
        bounds = menu.bounding_box()
        assert bounds['x'] >= 0 and bounds['x'] + bounds['width'] <= 320
        action('Удалить').tap()
        expect(confirm.get_by_role('button',name='Отмена')).to_be_focused()
        confirm.get_by_role('button',name='Отмена').tap()
        expect(second).to_be_focused()
        expect(second).to_be_visible()
        second.tap()
        action('Удалить').tap()
        confirm.get_by_role('button',name='Удалить',exact=True).tap()
        expect(second).to_have_count(0)
        assert p.evaluate('(key) => JSON.parse(localStorage[key]).chats.every(c=>c.id!=="history-b")',history_key)
        first.tap()
        action('Архивировать').tap()
        expect(p.locator('#resumeChat')).to_be_hidden()
        expect(p.locator('#resumeChatArchive')).to_be_visible()

        # Имитируем запись старой вкладки, которая ещё держит удалённую переписку.
        p.evaluate("""([key,oldChat])=>{
            const history=JSON.parse(localStorage[key]);
            history.chats.push(oldChat);
            localStorage[key]=JSON.stringify(history);
        }""",[history_key,saved['chats'][0]])
        p.reload()
        p.click('#returnAI')
        expect(p.locator('#resumeChat')).to_be_hidden()
        p.locator('#resumeChatArchive').tap()
        expect(archive.get_by_role('button',name='Первый чат',exact=True)).to_be_visible()
        actions('Первый чат',archive).tap()
        action('Вернуть из архива').tap()
        archive.get_by_role('button',name='Закрыть',exact=True).tap()
        p.locator('#resumeChat').tap()
        expect(p.locator('#dialogLog')).to_contain_text('Ответ первого')
        p.click('#showHistory')
        expect(first).to_be_visible()
        expect(second).to_have_count(0)
        assert not errors and not any(action=='stream' for action,_ in events),(errors,events)
        print(browser.browser_type.name,'— значки, оформление открытых окон, закрепление, архив и меню на 320 px проверены')
    finally:
        p.context.close()


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        model={'id':bridge.MODEL,'reasoning':{'thinks':False,'efforts':['low','high','xhigh']}}
        bridge.runtime.get=lambda path:{'data':[model]} if path=='/v1/models' else {'weights':{'released':False}}
        def generate(data):
            if data['messages'][-1]['content']=='Остановить':
                yield {'text':'Начало'}
                time.sleep(2)
            yield {'text':'**Пример** $$x=9$$'}
            yield {'done':True,'model':bridge.MODEL}
        bridge.generate=generate
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium,pw.webkit):
                with engine.launch() as browser:
                    check_local_loading(browser)
                    check_heading(browser)
                    run(browser)
                    check_gigachat(browser)
                    check_history_actions(browser)
        finally:server.shutdown()
    print('Готово')
