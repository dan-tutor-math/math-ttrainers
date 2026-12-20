"""Изолированное меню в двух стилях. Подменяем только ответ шлюза."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright,expect
from test_prompt_ai_window import setup,URL
from test_prompt_ai_agents_everywhere import INIT
ROOT=Path(__file__).parent.resolve()

def run(browser):
    from test_prompt_ai_window import LITE, menu
    calls=[]
    quota_override={}
    def prepare(ctx):
        def html(route):
            source=(ROOT/route.request.url.split('/')[-1]).read_text()
            source=source.replace('https://mathh-gigachat-pilot.containerapps.ru/v1/chat',URL+'v1/chat')
            if 'name="mathh-gigachat-endpoint"' not in source:
                source=source.replace('<head>',f'<head><meta name="mathh-gigachat-endpoint" content="{URL}v1/chat">',1)
            route.fulfill(content_type='text/html',body=source)
        def router(route):
            request=route.request
            assert request.headers.get('authorization')=='Bearer fake-mathh-session-for-agent'
            quota=dict(used=len(calls),limit=50,day='2026-12-17') | quota_override
            if request.url.endswith('/usage'):
                return route.fulfill(json=quota)
            data=request.post_data_json
            calls.append(data)
            assert 'PRIVATE_NAME' not in request.post_data
            variant=data['variant']
            if 'image' in data:
                assert variant=='vl' and data['image'].startswith('data:image/jpeg;base64,')
            text='Ответ '+variant+' '+str(len(calls))
            if 'image' in data and '345–346' in data['messages'][-1]['content']:
                assert not data['tools']
                text='345. x + □ = 4\n346. x² = 9'
            item=dict(call=dict(name='clarify',arguments=json.dumps(dict(kind='answer',text=text)))) if data['tools'] else dict(text=text)
            if 'Создай доску «Фото»' in data['messages'][-1]['content']:
                item=dict(call=dict(name='new_board',arguments=json.dumps(dict(name='Фото'))))
            if data['tools'] and data['tools'][0].get('name')=='review_author_cards':
                item=dict(call=dict(name='review_author_cards',arguments=json.dumps({'items':[{'answer':'3','issue':''}]*2})))
            return route.fulfill(content_type='application/x-ndjson',
                headers={'X-Mathh-Quota':json.dumps({**quota,'used':len(calls)})},
                body=json.dumps(item)+'\n'+json.dumps(dict(done=True,model='nemotron'))+'\n')
        ctx.route(URL+'v1/nemotron**',router)
        for name in ('index.html','boards.html'):
            ctx.route(URL+name,html)
        ctx.route(URL+'v1/chat',lambda r:r.fulfill(json={'agent':False}))
        ctx.add_init_script(INIT)
    p,events,errors,starts=setup(browser,'index.html',prepare)
    p.emulate_media(reduced_motion='reduce')
    p.set_viewport_size(dict(width=1440,height=900))
    field=p.locator('#aiModelChoice')
    family=p.get_by_role('option',name='Nemotron',exact=True)
    branches=p.get_by_role('listbox',name='Nemotron',exact=True)
    effort=p.locator('#aiRange')
    def open_list(touch=False):
        if not p.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
            p.locator('#aiModel').click()
        expect(field).to_be_enabled()
        field.tap() if touch else field.press('Space')
    def choose(name,touch=False):
        open_list(touch)
        family.tap() if touch else family.hover()
        expect(branches).to_be_visible()
        option=branches.get_by_role('option',name='Nemotron '+name,exact=True)
        option.tap() if touch else option.click()
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(p.locator('#homeConnect')).to_be_hidden()
    def bounds():
        parent=p.get_by_role('listbox',name='Варианты поля «Модель»').bounding_box()
        submenu=branches.bounding_box()
        side=branches.get_attribute('data-side')
        assert submenu and 0<=submenu['x'] and 0<=submenu['y']
        assert submenu['x']+submenu['width']<=p.viewport_size['width']+1
        assert submenu['y']+submenu['height']<=p.viewport_size['height']+1
        if side=='right':assert submenu['x']>=parent['x']+parent['width']-2,(parent,submenu)
        elif side=='left':assert submenu['x']+submenu['width']<=parent['x']+2,(parent,submenu)
        else:assert p.viewport_size['width']<550
        return side
    def send(text,variant,level=None):
        p.keyboard.press('Escape')
        number=len(calls)+1
        p.locator('#question').fill(text)
        p.locator('#question').press('Enter')
        expect(p.locator('#dialogLog')).to_contain_text(f'Ответ {variant} {number}')
        remaining=50-number
        expect(p.locator('#nemoCount')).to_have_text(str(remaining))
        expect(p.locator('#nemoQuota')).to_have_attribute('aria-label',f'Расход и условия Nemotron · осталось {remaining} из 50')
        assert p.locator('#nemoQuota').evaluate("el=>parseFloat(el.style.getPropertyValue('--token-progress'))")==remaining/50
        assert calls[-1]['variant']==variant and calls[-1].get('reasoning_effort')==level
    try:
        p.locator('#returnAI').click()
        open_list()
        expect(branches).to_have_count(0)
        family.hover()
        expect(branches).to_be_visible()
        assert bounds() in ('left','right')
        expect(p.locator('#nemoBar')).to_be_hidden()
        p.keyboard.press('Escape')
        expect(branches).to_have_count(0)
        p.keyboard.press('Escape')

        choose('3 Ultra')
        counter=p.locator('#nemoQuota')
        expect(p.locator('#nemoCount')).to_have_text('50')
        assert counter.evaluate("el=>el.style.getPropertyValue('--token-progress')")=='1turn'
        assert p.locator('#aiForm .controls > #nemoBar').count()==1
        expect(counter).to_have_css('width','36px')
        expect(counter).to_have_css('height','36px')
        expect(counter).to_have_css('border-radius','50%')
        expect(p.locator('#nemoRoute')).to_be_hidden()
        assert 'OpenRouter · без данных учеников' not in p.locator('#aiForm').inner_text()
        expect(effort).to_have_attribute('max','2')
        expect(effort).to_have_attribute('aria-valuetext','Высокое')
        effort.press('ArrowLeft')
        expect(effort).to_have_attribute('aria-valuetext','Среднее')
        send('Реши пример','ultra','medium')

        choose('3.5 Lightning')
        expect(effort).to_have_attribute('max','1')
        effort.press('End')
        expect(effort).to_have_attribute('aria-valuetext','Включено')
        send('Что такое катет?','lightning','on')

        p.set_viewport_size(dict(width=320,height=660))
        open_list(True)
        family.tap()
        expect(branches).to_be_visible()
        assert bounds()=='over'
        branches.get_by_role('option',name='Nemotron 3.5 Super VL',exact=True).tap()
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(p.locator('#homeConnect')).to_be_hidden()
        expect(effort).to_have_attribute('max','1')
        effort.press('Home')
        expect(effort).to_have_attribute('aria-valuetext','Отключено')
        p.keyboard.press('Escape')
        picture=p.locator('#aiModel').screenshot()
        p.locator('#chatFile').set_input_files([dict(name='PRIVATE_NAME.png',mimeType='image/png',buffer=picture),
            dict(name='PRIVATE_NAME_2.png',mimeType='image/png',buffer=picture),
            dict(name='PRIVATE_NAME_3.txt',mimeType='text/plain',buffer='Проверь знак минус'.encode())])
        send('Разбери рисунок','vl','none')
        assert 'Проверь знак минус' in calls[-1]['messages'][-1]['content'] and not calls[-1]['tools']

        p.set_viewport_size(dict(width=1440,height=900))
        choose('Авто')
        expect(effort).to_be_hidden()
        send('Составь 3 задания ОГЭ','ultra')
        p.locator('#nemoQuota').click()
        expect(p.locator('#nemoPicker')).to_be_visible()
        expect(p.locator('#nemoMeter')).to_have_attribute('aria-valuenow','46')
        expect(p.locator('#nemoUsed')).to_have_text('46 из 50')
        expect(p.locator('#nemoInfo')).to_contain_text('Не передавайте личные данные учеников.')
        p.keyboard.press('Escape')
        expect(p.locator('#nemoPicker')).to_be_hidden()

        p.evaluate("document.querySelector('#chatStyle input[value=claude]').click()")
        choose('3 Ultra')
        expect(effort).to_have_attribute('aria-valuetext','Среднее')
        open_list()
        family.hover()
        for theme,accent in [('dark',{'id':'phys'}),('light',{'id':'custom','color':'#a2385f'})]:
            p.evaluate("([theme,accent])=>{document.documentElement.dataset.theme=theme;MathhAccent.preview(accent)}",[theme,accent])
            expect(branches).to_be_visible()
            bounds()
        p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name='GigaChat 4',exact=True).click()
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(p.locator('#homeConnect')).to_be_hidden()
        expect(effort).to_be_hidden()

        board=p.context.new_page()
        board.on('pageerror',lambda error:errors.append(str(error)))
        board.emulate_media(reduced_motion='reduce')
        board.goto(URL+'boards.html')
        board.evaluate("""async template=>{
          DB.boards.push({...template,id:'nemo-test',name:'Тестовая',objects:[],imageLib:[]});
          await openBoard('nemo-test');
        }""", LITE)
        menu(board)
        board.locator('#mai-nemotron').press('ArrowRight')
        board.locator('#mai-nemotron-ultra').click()
        expect(board.locator('#mai-model-state')).to_have_text('Nemotron 3 Ultra')
        board.locator('#mai-model-choice').click()
        slider=board.locator('#mai-effort-range')
        expect(slider).to_have_attribute('max','2')
        slider.press('Home')
        board.keyboard.press('Escape')
        board.locator('#mai-prompt').fill('Проверь пример')
        board.locator('#mai-prompt').press('Enter')
        expect(board.locator('#mai-messages')).to_contain_text('Ответ ultra 5')
        assert calls[-1]['reasoning_effort']=='none'
        board.locator('#mai-connection-choice').click()
        board.locator('#mai-nemotron').tap()
        board.locator('#mai-nemotron-vl').tap()
        expect(board.locator('#mai-model-state')).to_have_text('Nemotron 3.5 Super VL')
        board.locator('#mai-model-choice').click()
        expect(slider).to_have_attribute('max','1')
        expect(board.locator('#mai-image-pick')).to_be_visible()
        quota_override.update(used=50)
        choose('3 Ultra')
        p.keyboard.press('Escape')
        expect(p.locator('#nemoCount')).to_have_text('0')
        assert counter.evaluate("el=>el.style.getPropertyValue('--token-progress')")=='0turn'
        counter.click()
        expect(p.locator('#nemoRoute')).to_have_text('Лимит на сегодня исчерпан')
        expect(p.locator('#nemoUsed')).to_have_text('0 из 50')
        p.keyboard.press('Escape')
        quota_override.update(used=0,day='2026-12-18')
        counter.click()
        expect(p.locator('#nemoCount')).to_have_text('50')
        expect(p.locator('#nemoUsed')).to_have_text('50 из 50')
        assert counter.evaluate("el=>el.style.getPropertyValue('--token-progress')")=='1turn'
        p.keyboard.press('Escape')
        choose('3.5 Super VL')
        p.keyboard.press('Escape')
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('agent')
        from test_prompt_ai_harness import create
        editor=create(p,'Фото')
        p.locator('#chatFile').set_input_files(dict(name='PRIVATE_NAME.png',mimeType='image/png',buffer=picture))
        p.locator('#question').fill('Из фото сделай карточки №345–346')
        p.locator('#question').press('Enter')
        cards=p.locator('#dialogLog .mai-author-cards fieldset')
        try:expect(cards).to_have_count(2,timeout=11000)
        except Exception:
            print(p.locator('#dialogLog').inner_text()[-480:],p.locator('#homeConnect').inner_text(),errors)
            print([(d['variant'],bool(d.get('image')),len(d.get('tools',[]))) for d in calls])
            raise
        expect(cards.first).to_contain_text('□')
        expect(cards.last).to_contain_text('Фото · №346')
        prompt=cards.first.locator('textarea').first
        if not prompt.is_visible():cards.first.locator('summary').click()
        prompt.fill('Фото · №345\nx + 1 = 4')
        assert p.locator('#dialogLog .mai-author-cards').count()==1
        assert not editor.evaluate('getCurrentBoard().objects.length')
        assert not starts and not errors,(starts,errors)
        print(browser.browser_type.name,'OK — подменю, сенсорный ввод, клавиатура, три версии Nemotron и GigaChat',flush=True)
    finally:
        p.context.close()


def check_mac(browser):
    """Проверяем раздельные пропуска Mac и сайта и возврат к облаку."""
    site='https://dan-tutor-math.github.io/math-ttrainers/'
    mac='http://127.0.0.1:19954'
    cloud='https://mathh-agent-free.dan-kolesnikovshops.workers.dev'
    token='a'*64
    calls=[]
    with browser.new_context() as ctx:
        if browser.browser_type.name=='chromium':
            ctx.grant_permissions(['local-network-access'],origin='https://dan-tutor-math.github.io')
        def route(r):
            url=r.request.url
            if url.startswith(site):
                if url.split('?')[0].endswith('index.html'):
                    return r.fulfill(content_type='text/html',body='<html lang="ru"><script src="mathh-accent.js?v=74"></script><body>Mathh</body></html>')
                if 'mathh-accent.js' in r.request.url:
                    return r.fulfill(path=Path.cwd()/'mathh-accent.js',content_type='application/javascript')
                if 'connect.js' in r.request.url:
                    return r.fulfill(content_type='application/javascript',body="export {acceptMacInvite} from './nemotron.js?v=74'; export function offer(){window.offered=true}")
                if url.split('?')[0].endswith(('nemotron.js','model-profile.js')):
                    return r.fulfill(path=ROOT/'astra'/url.split('?')[0].split('/')[-1],content_type='application/javascript')
            if url.startswith((mac+'/v1/nemotron',cloud+'/v1/nemotron')):
                headers={'Access-Control-Allow-Origin':site.split('/math-')[0],
                   'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, Authorization',
                   'Access-Control-Allow-Private-Network':'true'}
                if r.request.method=='OPTIONS':
                    return r.fulfill(status=204,headers=headers)
                calls.append((url,r.request.headers.get('authorization')))
                if url.endswith('/usage'):
                    return r.fulfill(json=dict(used=0,limit=50,day='2026-12-17'),headers=headers)
                return r.fulfill(content_type='application/x-ndjson',body='{}\n',headers=headers)
            r.abort()
        ctx.route('**/*',route)
        p=ctx.new_page()
        for suffix,key,local in [('#nemo-mac='+token,'owner',True),('','owner',True),('','other',False),('#nemo-mac=off','owner',False)]:
            p.goto(site+'index.html?step='+str(len(calls))+suffix)
            try:
                p.wait_for_function('window.offered===true',timeout=4500)
                result=p.evaluate("""async key=>{
                  const {openNemoSession}=await import('./astra/nemotron.js?v=74');
                  const session=await openNemoSession({endpoint:new URL('https://mathh-gigachat-pilot.containerapps.ru/v1/chat'),
                    user:'test',key,signal:new AbortController().signal,guard(){},accessToken:async()=>'website-only'});
                  await session.post('stream',{messages:[{role:'user',content:'Пример'}]});
                  return [session.info.viaMac,location.hash];
                }""",key)
            except Exception as e:
                if browser.browser_type.name!='webkit' or 'Нет связи с Nemotron на Mac' not in str(e):
                    raise
                # WebKit блокирует переход с HTTPS на локальный HTTP до обращения к серверу.
                assert local and not calls
                print('WebKit заблокировал HTTP. Проверяем, что запрос не ушёл в облако.',flush=True)
                continue
            assert result==[local,'']
            assert calls[-2:]==[((mac if local else cloud)+'/v1/nemotron'+path,'Bearer '+(token if local else 'website-only')) for path in ['/usage','']],calls
        print(browser.browser_type.name,'Mac и сайт разделены',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            with engine.launch() as browser:
                check_mac(browser)
                run(browser)
