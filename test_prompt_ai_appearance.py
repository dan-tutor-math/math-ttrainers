"""Два независимых браузера и один тестовый аккаунт. Рабочие настройки не читаются."""
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from test_prompt_student_board_themes import Cloud, board_page, new_device, site
from test_prompt_board_lesson_schedule import TEACHER

def panel(p):
    p.wait_for_function('window.MathhThemeProfile?.info().ownerId && window.MathhFieldChoices')
    p.evaluate("""async id=>{
        const {mount}=await import('./astra/chat.js');
        const controller=new AbortController();
        const connections={panel:document.createElement('div'),close(){}};
        mount({user:id,key:'appearance-test',workspace:false,signal:controller.signal,
               connections,info:{ready:true,reasoningEfforts:['none','low','high','xhigh']},check:async()=>{}});
    }""", TEACHER['id'])
    expect(p.locator('#mai-panel')).to_be_visible()
    p.click('#mai-opts')
    expect(p.locator('#mai-scope')).to_be_enabled()

def choose(p,key,value):
    p.locator(f'#mai-pref-{key} input[value="{value}"]').check()

def scope(p,value):
    el=p.locator('#mai-scope')
    el.click()
    expect(p.locator('#mathh-select-options')).to_be_visible()
    p.locator('#mathh-select-options [role=option]').filter(has_text=value).click()

def run(first_browser, second_browser, url):
    cloud=Cloud()
    home={'mode':'light','background':'lines','accent':{'id':'math','color':'#1e6fc2'}}
    cloud.settings['themeProfile']={'home':home}
    with new_device(first_browser,cloud,url) as one:
        p=board_page(one,url,'kostya')
        panel(p)
        expect(p.locator('#mai-scope')).to_have_value('page')
        p.locator('#mai-scope').click()
        p.keyboard.press('Escape')
        expect(p.locator('#mathh-select-options')).to_have_count(0)
        choose(p,'chatStyle','codex')
        size=p.locator('#mai-size')
        size.focus();size.press('End')
        expect(p.locator('#mai-prompt')).to_have_css('font-size','24px')
        p.click('#mai-pref-back')
        expect(p.locator('.mai-head .mai-model-state')).to_have_count(0)
        expect(p.locator('#mai-footer .mai-model-state')).to_be_visible()
        p.click('#mai-model-choice')
        p.locator('#mai-effort-range').press('End')
        expect(p.locator('#mai-effort-name')).to_have_text('Максимальное')
        p.keyboard.press('Escape')
        expect(p.locator('#mai-effort-panel')).to_be_hidden()
        p.click('#mai-opts')
        scope(p,'Настроить окно ИИ')
        choose(p,'mode','dark')
        choose(p,'accent','phys')
        choose(p,'background','dots')
        choose(p,'fx','full')
        choose(p,'tone','clear')
        p.locator('#mai-dark summary').click()
        choose(p,'base','black')
        choose(p,'contrast','high')
        folder=os.environ.get('MATHH_WINDOW_PICTURES')
        if folder and first_browser.browser_type.name=='chromium':
            p.locator('.mai-settings').evaluate('el=>el.scrollTop=0')
            p.locator('#mai-panel').screenshot(path=Path(folder)/'Настройки окна ИИ.png',animations='disabled')
            p.screenshot(path=Path(folder)/'Оформление ИИ на светлой доске.png',animations='disabled')
        trans=p.locator('#mai-trans')
        trans.focus()
        trans.press('End')
        blur=p.locator('#mai-blur')
        blur.focus()
        blur.press('Home')
        p.wait_for_function("MathhThemeProfile.aiWindow().blur===0")
        expect(p.locator('html')).to_have_attribute('data-theme','light')
        expect(p.locator('#mai-chat')).to_have_attribute('data-theme','dark')
        expect(p.locator('#mai-chat')).to_have_css('color-scheme','dark')
        expect(p.locator('#mai-messages')).to_have_css('background-image', re.compile('radial-gradient'))
        p.wait_for_function("!Object.keys(sessionStorage).some(k=>k.includes(':pending:'))")
        assert cloud.settings['themeProfile']['home']==home
        assert cloud.settings['sessionBind']=='tab'
        cfg=cloud.settings['themeProfile']['aiWindow']
        assert cfg['tone']=='clear' and cfg['trans']==90 and cfg['blur']==0
        with new_device(second_browser,cloud,url,viewport={'width':390,'height':750},is_mobile=True,
                        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)') as two:
            q=two.new_page()
            q.goto(url+'/index.html')
            panel(q)
            expect(q.locator('#mai-scope')).to_have_value('own')
            expect(q.locator('#mai-chat')).to_have_attribute('data-theme','dark')
            expect(q.locator('#mai-pref-accent input[value=phys]')).to_be_checked()
            expect(q.locator('#mai-trans')).to_have_value('90')
            expect(q.locator('#mai-blur')).to_have_value('0')
            expect(q.locator('#mai-pref-chatStyle input[value=codex]')).to_be_checked()
            expect(q.locator('#mai-size')).to_have_value('24')
            expect(q.locator('#mai-effort-name')).to_have_text('Максимальное')
            for style in ['chatgpt','claude']:
                choose(q,'chatStyle',style)
                expect(q.locator('#mai-chat')).to_have_attribute('data-chat-style',style)
            q.click('#mai-pref-back')
            expect(q.locator('#mai-under #mai-model-choice')).to_be_visible()
            assert q.locator('#mai-panel').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            expect(q.locator('#mai-send')).to_be_in_viewport()
            q.click('#mai-model-choice')
            q.locator('#mai-effort-list').click()
            q.locator('#mathh-select-options [role=option]').filter(has_text='Высокое').click()
            expect(q.locator('#mai-effort-name')).to_have_text('Высокое')
            q.click('#mai-effort-reset')
            expect(q.locator('#mai-effort-name')).to_have_text('Отключено')
            q.keyboard.press('Escape')
            q.click('#mai-opts')
            choose(q,'accent','custom')
            q.locator('#mai-color').fill('#105937')
            q.wait_for_function("MathhThemeProfile.aiWindow().accent.color==='#105937'")
            q.wait_for_function("!Object.keys(sessionStorage).some(k=>k.includes(':pending:'))")
            assert cloud.settings['themeProfile']['aiWindow']['accent']['color']=='#105937'
            p.evaluate("window.dispatchEvent(new Event('focus'))")
            expect(p.locator('#mai-color')).to_have_value('#105937')
            q.emulate_media(color_scheme='dark')
            choose(q,'mode','system')
            expect(q.locator('#mai-chat')).to_have_attribute('data-theme','dark')
            q.emulate_media(color_scheme='light')
            expect(q.locator('#mai-chat')).to_have_attribute('data-theme','light')
            q.locator('#mai-scope').click()
            expect(q.locator('#mathh-select-options')).to_have_css('color-scheme','light')
            q.keyboard.press('Escape')
            q.route('**/rest/v1/teacher_settings?*',lambda r:
                    r.fulfill(status=403,json={'message':'Тест отказа сохранения'},headers={'Access-Control-Allow-Origin':'*'})
                    if r.request.method=='PATCH' else r.fallback())
            scope(q,'Как на странице')
            expect(q.locator('.mai-pref-error')).to_be_visible()
            expect(q.locator('#mai-scope')).to_have_value('own')
            assert cloud.settings['themeProfile']['aiWindow']['enabled']
            q.unroute('**/rest/v1/teacher_settings?*')
            scope(q,'Как на странице')
            expect(q.locator('#mai-own')).to_be_hidden()
            q.wait_for_function("!Object.keys(sessionStorage).some(k=>k.includes(':pending:'))")
            p.evaluate("window.dispatchEvent(new Event('focus'))")
            expect(p.locator('#mai-own')).to_be_hidden()
            expect(p.locator('#mai-chat')).not_to_have_attribute('data-theme','dark')
            assert cloud.settings['themeProfile']['home']==home
    print(first_browser.browser_type.name,'→',second_browser.browser_type.name,'готово',flush=True)

if __name__=='__main__':
    with site() as url,sync_playwright() as pw,pw.chromium.launch() as chrome,pw.webkit.launch() as webkit:
        run(chrome,webkit,url)
        run(webkit,chrome,url)
