"""Изолированное меню в двух стилях. Подменяем только ответ шлюза."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright,expect
from test_prompt_ai_window import setup,URL
from test_prompt_ai_agents_everywhere import INIT
ROOT=Path(__file__).parent.resolve()

def run(browser):
    def prepare(ctx):
        page=(ROOT/'index.html').read_text().replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat','/v1/chat')
        calls=[]
        def router(route):
            request=route.request
            assert request.headers.get('authorization')=='Bearer fake-mathh-session-for-agent'
            if request.url.endswith('/usage'):
                return route.fulfill(json=dict(used=len(calls),limit=50,day='2026-12-17'))
            data=request.post_data_json
            calls.append(data)
            assert 'PRIVATE_NAME' not in request.post_data
            variant=data['variant']
            if 'image' in data:
                assert variant=='vl' and data['image'].startswith('data:image/jpeg;base64,')
            text='Выбрана модель Nemotron '+dict(ultra='3 Ultra',lightning='3.5 Lightning',vl='3.5 Super VL')[variant]
            item=dict(call=dict(name='clarify',arguments=json.dumps(dict(kind='answer',text=text)))) if data['tools'] else dict(text=text)
            return route.fulfill(content_type='application/x-ndjson',
                headers={'X-Mathh-Quota':json.dumps(dict(used=len(calls),limit=50,day='2026-12-17'))},
                body=json.dumps(item)+'\n'+json.dumps(dict(done=True,model='nemotron'))+'\n')
        ctx.route(URL+'v1/nemotron**',router)
        ctx.route(URL+'index.html',lambda r:r.fulfill(content_type='text/html',body=page))
        ctx.route(URL+'v1/chat',lambda r:r.fulfill(json={'agent':False}))
        ctx.add_init_script(INIT)
    p,events,errors,starts=setup(browser,'index.html',prepare)
    outgoing=[]
    p.on('request',lambda r:outgoing.append(r.url) if r.method=='POST' else None)
    p.emulate_media(reduced_motion='reduce')
    p.set_viewport_size(dict(width=1440,height=900))
    p.set_default_timeout(4500)
    def shot(name):
        p.wait_for_timeout(210)
        if 'NEMO_OUTPUT' in os.environ and browser.browser_type.name=='chromium':
            p.screenshot(path=str(Path(os.environ['NEMO_OUTPUT'])/(name+'.png')))
    def choose(name):
        p.locator('#aiModelChoice').press('Space')
        p.get_by_role('listbox').get_by_role('option',name=name,exact=True).click()
    def glass(**values):
        p.evaluate("""settings=>{for(const [option,value] of Object.entries(settings)){
          const key='mathh:experimental-landscape'+(option==='enabled'?'':':'+option);
          localStorage.setItem(key,value);window.dispatchEvent(new StorageEvent('storage',{key}));
        }}""",values)
    def visible():
        p.wait_for_timeout(140)
        box=p.locator('#nemoPicker').bounding_box()
        main=p.locator('#aiSettings').bounding_box()
        side=p.locator('#aiSettings').get_attribute('data-nemo-side')
        if side=='over':assert p.viewport_size['width']<760
        elif side=='right':assert main['x']+main['width']<box['x'],(main,box)
        elif side=='left':assert box['x']+box['width']<main['x'],(main,box)
        else:raise AssertionError(side)
        assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=p.viewport_size['width']+1 and box['y']+box['height']<=p.viewport_size['height']+1,box
        assert p.evaluate("""()=>['aiForm','nemoBar','nemoPicker','aiSettings','nemoInfo'].every(id=>{
           const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+1})""")
    def submit(text,match,used):
        p.fill('#question',text)
        p.press('#question','Enter')
        expect(p.locator('#dialogLog')).to_contain_text(match,timeout=6500)
        expect(p.locator('#nemoCount')).to_have_text(f'{used} из 50')
        expect(p.locator('#aiModelChoice')).to_be_enabled()
    try:
        p.click('#returnAI')
        p.click('#aiModel')
        expect(p.locator('#nemoBar')).to_be_hidden()
        expect(p.locator('#effortTrack')).to_be_visible()
        choose('Nemotron')
        expect(p.locator('#nemoUsed')).to_have_text('0 из 50')
        expect(p.locator('#nemoPicker')).to_be_visible()
        expect(p.locator('#effortTrack')).to_be_hidden()
        visible()
        expect(p.locator('#aiSettings')).to_have_attribute('data-nemo-side','right')
        shot('Codex')
        p.click('#nemoAbout')
        expect(p.locator('#nemoInfo')).to_contain_text('50 запросов')
        visible()
        shot('Лимит')
        p.keyboard.press('Escape')
        expect(p.locator('#nemoInfo')).to_be_hidden()
        expect(p.locator('#nemoPicker')).to_be_visible()
        choose('Qwen4 35B')
        expect(p.locator('#nemoPicker')).to_be_hidden()
        expect(p.locator('#effortTrack')).to_be_visible()
        p.keyboard.press('Escape')
        p.evaluate("document.querySelector('#chatStyle input[value=claude]').click()")
        p.click('#aiModel')
        expect(p.locator('.effort-row')).to_be_visible()
        p.click('#aiNemoOption input')
        expect(p.locator('.effort-row')).to_be_hidden()
        expect(p.locator('#nemoUsed')).to_have_text('0 из 50')
        shot('Claude')
        p.click('#nemoAbout')
        glass(enabled='on',**{'light-glass':'tinted','transparency':'68','blur':'2'})
        expect(p.locator('html')).to_have_attribute('data-home-landscape','')
        def surface():
            visible()
            return p.evaluate("""()=>{const e=document.getElementById('nemoPicker'),s=getComputedStyle(e);
             return [s.backgroundColor,s.color,s.getPropertyValue('--menu-tint'),s.getPropertyValue('--effort-ink'),s.backdropFilter||s.webkitBackdropFilter,s.getPropertyValue('--landscape-blur'),s.getPropertyValue('--menu-filter')]}""")
        p.evaluate("MathhAccent.preview({id:'phys'})")
        tinted=surface()
        p.evaluate("MathhAccent.preview({id:'custom',color:'#a2385f'})")
        custom=surface()
        assert custom!=tinted,(tinted,custom)
        glass(**{'light-glass':'clear'})
        expect(p.locator('html')).to_have_attribute('data-home-colorless-glass','')
        clear=surface()
        assert custom!=clear,(custom,clear)
        glass(transparency='24')
        dense=surface()
        assert dense!=clear,(dense,clear)
        glass(blur='9')
        matte=surface()
        assert dense!=matte,(dense,matte)
        print('Стекло',custom,clear,dense,matte,flush=True)
        shot('Стекло')
        for w,h in [(390,844),(320,568)]:
            p.set_viewport_size(dict(width=w,height=h))
            visible()
            shot(str(w))
        p.evaluate("document.documentElement.dataset.theme='dark'")
        visible()
        shot('Тёмная')
        p.click('#nemoBack')
        p.click('#nemoParent')
        expect(p.locator('#nemoPicker')).to_be_hidden()
        p.click('#aiNemoOption input')
        expect(p.locator('#nemoPicker')).to_be_visible()
        p.click('#nemoParent')
        p.click('#aiGigaOption input')
        expect(p.locator('#nemoBar')).to_be_hidden()
        expect(p.locator('.effort-row')).to_be_visible()
        p.click('#aiNemoOption input')
        p.keyboard.press('Escape')
        expect(p.locator('#nemoPicker')).to_be_hidden()
        p.set_viewport_size(dict(width=1280,height=820))
        expect(p.locator('#homeConnect')).to_be_hidden()
        submit('Составь 3 уравнения','Выбрана модель Nemotron 3 Ultra',1)
        submit('Как проверить корень?','Выбрана модель Nemotron 3.5 Lightning',2)
        p.click('#aiModel')
        p.click('input[name=nemoVariant][value=ultra]')
        p.keyboard.press('Escape')
        submit('Что такое корень?', 'Выбрана модель Nemotron 3 Ultra',3)
        p.locator('#chatFile').set_input_files(dict(name='PRIVATE_NAME.txt',mimeType='text/plain',buffer=b'Example'))
        submit('Что такое катет?', 'Выбрана модель Nemotron 3 Ultra',4)
        png=p.locator('#aiModel').screenshot()
        p.locator('#chatFile').set_input_files(dict(name='PRIVATE_NAME.png',mimeType='image/png',buffer=png))
        expect(p.locator('#nemoRoute')).to_contain_text('Super VL')
        submit('Составь задачу по картинке','Выбрана модель Nemotron 3.5 Super VL',5)
        assert not p.evaluate("JSON.stringify(localStorage).includes('data:image/jpeg;base64,')")
        p.locator('#chatFile').set_input_files(dict(name='PRIVATE_NAME.png',mimeType='image/png',buffer=png))
        expect(p.locator('#aiForm .send')).to_be_enabled()
        p.click('#aiForm .send')
        expect(p.locator('#nemoCount')).to_have_text('6 из 50')
        expect(p.locator('#aiModelChoice')).to_be_enabled()
        expect(p.locator('#dialogLog')).not_to_contain_text('Не удалось')
        submit('Что такое катет?', 'Выбрана модель Nemotron 3.5 Lightning',7)
        p.click('#nemoQuota')
        visible()
        expect(p.locator('#aiSettings')).to_have_attribute('data-nemo-side','left')
        expect(p.locator('#nemoMeter')).to_have_attribute('aria-valuenow','7')
        expect(p.locator('#nemoInfo')).to_be_visible()
        p.keyboard.press('Escape')
        p.keyboard.press('Escape')
        assert not events and outgoing.count(URL+'v1/nemotron')==7 and set(outgoing)<={URL+'v1/nemotron',URL+'v1/nemotron/usage'},outgoing
        assert not starts and not errors,(starts,errors)
        print(browser.browser_type.name,'OK',flush=True)
    except Exception:
        shot('Ошибка')
        print(p.locator('body').inner_text()[-850:],errors,flush=True)
        raise
    finally:
        p.context.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            with engine.launch() as browser:
                run(browser)
