"""Полноэкранный чат на главной. Изолированные учётная запись и мост Mac."""
import http.server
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
        expect(picker).to_contain_text('Низкое')
        p.keyboard.press('Escape')
        field.fill('Первый вопрос')
        field.press('Enter')
        expect(log.locator('.answer .katex')).to_have_count(1)
        settle(p)
        expect(p.locator('.lg-side')).to_have_css('flex-direction','row')
        expect(p.locator('#chatHistory')).to_be_visible()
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
        expect(p.locator('#chatList button')).to_have_count(2)
        assert len([d for a,d in events if a=='stream'][-1]['messages'])==2
        p.click('#searchChats')
        p.fill('#findChat','первый')
        p.click('#chatList button')
        expect(field).to_have_value('Черновик')
        p.click('#hideHistory')
        expect(p.locator('#chatHistory')).to_be_hidden()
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
        assert not starts and not events
        choose_model('GigaChat 4')
        expect(picker).to_contain_text('GigaChat 4')
        expect(p.locator('#homeConnect')).to_contain_text('Cloud.ru')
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
        mode.select_option('chat')
        expect(field).to_have_value('Личный черновик для Qwen')
        field.press('Enter')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(3)
        assert len(starts)==1
        local = [data for action,data in events if action=='stream'][-1]
        assert len(local['messages'])==2

        choose_model('GigaChat 4')
        field.fill('Продолжи облачный диалог')
        field.press('Enter')
        expect(p.locator('#dialogLog .answer .katex')).to_have_count(4)
        assert len(starts)==1 and len(calls)==3 and not errors
        assert 'Личный черновик для Qwen' not in [x['content'] for x in calls[-1]]
        check_landscape_rim(p)
        print(browser.browser_type.name,'— выбор обеих моделей, черновик, история, темы и чат без Mac проверены')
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
                    check_heading(browser)
                    run(browser)
                    check_gigachat(browser)
        finally:server.shutdown()
    print('Готово')
