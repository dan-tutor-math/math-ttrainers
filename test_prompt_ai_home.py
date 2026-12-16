"""Полноэкранный чат на главной. Изолированные учётная запись и мост Mac."""
import http.server
from pathlib import Path
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright, expect
from test_prompt_ai_window import setup, bridge, URL, settle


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
                with engine.launch() as browser:run(browser)
        finally:server.shutdown()
    print('Готово')
