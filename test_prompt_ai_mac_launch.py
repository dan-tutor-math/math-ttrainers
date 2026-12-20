"""Запуск Mathh Side из обоих чатов. На стенде ссылка не покидает браузер."""
import os
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_external import serve,launch,URL,GROUP,menu

OUT=os.environ.get('MATHH_LAUNCH_PROOF')
DIALOG='Подключить Codex'

def home(p,label='Codex'):
    if not p.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
        p.locator('#aiModel').click()
    p.locator('#aiModelChoice').press('Space')
    p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=GROUP,exact=True).click()
    p.get_by_role('listbox',name=GROUP,exact=True).get_by_role('option',name=label,exact=True).click()

def exercise(browser,port):
    p,events,errors=launch(browser,port,True)
    ctx=p.context
    opened=[]
    attempts=[]
    probes=[]
    def network(route):
        path=route.request.url[len(port):]
        if path=='ready':
            assert not route.request.post_data
            probes.append(path)
        if path=='connect':
            attempts.append(path)
        if not opened or (path=='ready' and len(probes)==1):
            return route.abort('connectionrefused')
        if path=='ready':return route.continue_()
        route.fallback()
    ctx.route(port+'**',network)
    def intercept(page):
        page.expose_function('captureApp',lambda url:opened.append(url))
        page.evaluate("""()=>document.addEventListener('click',e=>{
          const a=e.target.closest('a[href^="mathh-side:"]');
          if(a){e.preventDefault();window.captureApp(a.href)}
        },true)""")
    try:
        intercept(p)
        assert not attempts and not opened
        home(p)
        dlg=p.get_by_role('dialog',name=DIALOG)
        expect(dlg).to_be_visible()
        assert not opened and len(attempts)==1
        dlg.get_by_text('Установка и обновление').click()
        link=dlg.get_by_role('link',name='Скачать Mathh Side для Mac')
        expect(link).to_have_attribute('href',URL+'downloads/Mathh-Side-mac.zip')
        expect(link).to_have_attribute('download','Mathh-Side-mac.zip')
        for theme,palette in [('light','#82471e'),('dark','#a0e9fa')]:
            p.set_viewport_size(dict(width=320,height=660))
            p.evaluate("""([theme,palette])=>{
              const r=document.documentElement;
              r.dataset.theme=theme;r.style.setProperty('--mathh-accent-text',palette);
              r.style.setProperty('--pencil',theme==='dark'?'#f4f4f4':'#222');
              r.style.setProperty('--cab-window',theme==='dark'?'#20232a':'#fafafa');
            }""",[theme,palette])
            assert dlg.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth')
            assert link.evaluate('e=>getComputedStyle(e).color')==('rgb(130, 71, 30)' if theme=='light' else 'rgb(160, 233, 250)')
            if OUT:dlg.screenshot(path=str(Path(OUT)/(browser.browser_type.name+'-'+theme+'.png')))
        p.keyboard.press('Escape')
        expect(dlg).to_have_count(0)
        expect(p.locator('#homeConnect')).to_contain_text('отменено')
        assert not opened and not events
        probes.clear()
        p.set_viewport_size(dict(width=1230,height=845))
        p.locator('#retryHome').click()
        expect(dlg).to_be_visible()
        dlg.get_by_role('link',name='Открыть Mathh Side').click()
        expect(dlg).to_have_count(0,timeout=10000)
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(p.locator('#homeConnect')).not_to_be_visible()
        assert opened==['mathh-side://agents/site'] and len(probes)==2 and len(attempts)==3,(opened,probes,attempts)
        assert len([e for e in events if e[0]=='connect'])==1
        opened.clear()
        b=ctx.new_page()
        b.goto(URL+'boards.html')
        b.evaluate('async()=>await window.boardsBootReady')
        b.locator('#blCreateBoard').click()
        b.wait_for_function('boardActive && viewReady && !!getCurrentBoard()')
        intercept(b)
        menu(b)
        b.locator('#mai-external').hover()
        b.locator('#mai-codex').click()
        modal=b.get_by_role('dialog',name=DIALOG)
        expect(modal).to_be_visible()
        if OUT:modal.screenshot(path=str(Path(OUT)/(browser.browser_type.name+'-board.png')))
        modal.get_by_role('link',name='Открыть Mathh Side').click()
        expect(b.locator('#mai-model-state')).to_have_text('Codex',timeout=12000)
        assert len(opened)==1 and len(attempts)==5
        # Отказ в приложении не должен запускать новое подключение или другой агент.
        requests=[]
        def decline(route):
            assert route.request.post_data_json['agent']=='claude-code'
            requests.append('claude-code')
            if len(requests)==1:return route.abort('connectionrefused')
            route.fulfill(status=400,json={'error':'Подключение отменено на Mac.'},
                headers={'Access-Control-Allow-Origin':URL[:-1]})
        ctx.route(port+'connect',decline)
        p.bring_to_front()
        home(p,'Claude Code')
        claude=p.get_by_role('dialog',name='Подключить Claude Code')
        expect(claude).to_be_visible()
        expect(claude.get_by_role('button',name='Проверить ещё раз')).to_have_count(0)
        expect(claude).to_have_count(0)
        expect(p.locator('#homeConnect')).to_contain_text('Подключение отменено на Mac.')
        assert len(requests)==2 and len(opened)==1
        assert not errors,errors
        print(browser.browser_type.name,'главная, отмена, повтор, установка, две темы, 320 px, доска и отказ Claude Code OK',flush=True)
    finally:
        ctx.close()

def slow_launch(browser,port):
    p,events,errors=launch(browser,port,True)
    ready=False
    connections=[]
    probes=[]
    def network(route):
        path=route.request.url[len(port):]
        if path=='ready':
            assert not route.request.post_data
            probes.append(path)
            if not ready:return route.abort('connectionrefused')
            return route.continue_()
        if path=='connect':
            connections.append(path)
            if not ready:return route.abort('connectionrefused')
        route.fallback()
    try:
        p.context.route(port+'**',network)
        p.evaluate("""()=>document.addEventListener('click',e=>{
          if(e.target.closest('a[href^="mathh-side:"]'))e.preventDefault()
        },true)""")
        home(p)
        d=p.get_by_role('dialog',name=DIALOG)
        d.get_by_role('link',name='Открыть Mathh Side').click()
        # В старой версии ожидание здесь полностью прекращалось.
        expect(d.get_by_role('status')).to_contain_text('Продолжаю ждать',timeout=20000)
        assert len(connections)==1 and len(probes)>1
        ready=True
        expect(d).to_have_count(0,timeout=6500)
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        assert len(connections)==2 and len([e for e in events if e[0]=='connect'])==1
        assert not errors,errors
        print(browser.browser_type.name,'долгий запуск без ручного повтора, одно разрешение OK',flush=True)
    finally:
        p.context.close()

def protocol(port):
    for origin,expected in [(URL[:-1],200),('https://example.invalid',403)]:
        req=Request(port+'ready',data=b'',headers={'Origin':origin,'X-Mathh-Bridge':'1'})
        try:
            with urlopen(req,timeout=2) as r:
                assert r.status==expected and r.read()==b'{"service":"Mathh Side"}'
        except HTTPError as e:
            assert e.code==expected

def duration(browser,port):
    p,events,errors=launch(browser,port,True)
    try:
        # Подменяем только ответ моста и часы вкладки, системное время Mac не меняется.
        deadlines=iter([None,360,135,'old'])
        def respond(route):
            minutes=next(deadlines)
            body=dict(ticket='a'*43,profile=dict(model='demo',efforts=['high'],defaultEffort='high'))
            if minutes!='old':body['expiresAt']=minutes*60000+1800000000000 if minutes else None
            route.fulfill(json=body,headers={'Access-Control-Allow-Origin':URL[:-1]})
        p.route(port+'connect',respond)
        checks=p.evaluate("""async url=>{
          const {openExternalSession}=await import(url+'astra/external-agent.js?duration');
          const real=Date.now, result=[];
          const start=1800000000000;
          try{
            for(const pair of [[61,600000],[359,360],[134,135],[59,60]]){
              Date.now=()=>start;
              const s=await openExternalSession({model:'codex',user:'teacher',key:'a'.repeat(64),
                signal:new AbortController().signal,guard(){},check:async()=>{},close(){}});
              for(const m of pair){
                Date.now=()=>start+m*60000;
                try{s.guard();result.push(true)}catch(e){if(!/истекло/.test(e.message))throw e;result.push(false)}
              }
            }
          }finally{Date.now=real}
          return result
        }""",URL)
        assert checks==[True,True,True,False,True,False,True,False],checks
        assert not errors,errors
        print(browser.browser_type.name,'без ограничения, 6 часов, свой срок, совместимость со старой панелью OK',flush=True)
    finally:
        p.context.close()

if __name__=='__main__':
    with serve() as port,sync_playwright() as pw:
        protocol(port)
        for engine in (pw.chromium,pw.webkit):
            with engine.launch() as browser:
                exercise(browser,port)
                duration(browser,port)
                slow_launch(browser,port)
