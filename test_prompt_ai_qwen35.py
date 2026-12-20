"""Приглашение второго моста действительно для одного подключения с проверкой модели."""

from test_prompt_ai_harness import adapters,Provider,INIT,bridge,URL,ROOT,expect,sync_playwright,send,REQUEST,action,ids,create
from test_prompt_ai_window import setup

MODEL='mlx-community/Qwen3.5-9B-4bit'

def check(browser,wrong=False):
    key=bridge.ticket()
    calls=[]
    pending=[]
    held=False
    def routes(ctx):
        ctx.add_init_script(INIT)
        def local_js(r):
            source=(ROOT/'astra/connect.js').read_text()
            source=source.replace('http://127.0.0.1:19898/',f'http://127.0.0.1:{bridge.PORT}/')
            r.fulfill(content_type='application/javascript',body=source)
        ctx.route(URL+'astra/connect.js*',local_js)
        def delay_pair(route):
            nonlocal held
            if route.request.method=='POST' and not held:
                held=True
                pending.append(route)
            else:route.fallback()
        ctx.route(f'http://127.0.0.1:{bridge.PORT}/pair',delay_pair)
        ctx.on('request',lambda r:calls.append(r.url) if '/v1/chat' in r.url or ':18642/' in r.url else None)
    if not wrong:bridge.runtime.MODEL=bridge.MODEL=MODEL
    p,events,errors,launch=setup(browser,'index.html#qwen35='+key,routes)
    try:
        p.click('#returnAI')
        button=p.get_by_role('button',name='Подключить Qwen3.5 9B',exact=True)
        expect(button).to_be_visible()
        assert '#' not in p.url and not events and not launch
        button.click()
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','true')
        expect(p.locator('#modelLoading')).to_be_visible()
        expect(p.locator('#homeConnect')).to_be_hidden()
        for _ in range(250):
            if pending:break
            p.wait_for_timeout(20)
        assert pending
        pending.pop().fallback()
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false')
        expect(p.locator('#modelLoading')).to_be_hidden()
        if wrong:
            expect(p.locator('#homeConnect')).to_contain_text('Профиль локальной модели изменился')
        else:
            expect(p.locator('#modelName')).to_contain_text('Qwen3.5 9B')
            expect(p.locator('#homeConnect')).to_be_hidden()
            f=create(p)
            p.get_by_role('combobox',name='Режим работы ИИ').select_option('plan')
            result=send(p,REQUEST)
            expect(action(result,'Передать агенту')).to_be_visible(timeout=22000)
            assert not ids(f)
            action(result,'Передать агенту').click()
            expect(action(result,'Подтвердить')).to_be_visible(timeout=16000)
            assert not ids(f)
            action(result,'Отменить').click()
            assert not ids(f)
        assert events and events[0][0]=='pair' and events[0][1].get('ticket')==key and not bridge.TICKET
        assert not calls and not errors and not launch
        print(browser.browser_type.name,'отклонена другая модель' if wrong else 'проверены одноразовое приглашение, 9B и план до отмены, без перехода к 35B или в облако')
    finally:
        for route in pending:route.abort()
        p.context.close()
        with bridge.ACCESS:bridge.PAIR=bridge.TICKET=None

if __name__=='__main__':
    initial=bridge.MODEL
    with adapters(Provider()),sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            with engine.launch() as browser:
                bridge.runtime.MODEL=bridge.MODEL=initial
                check(browser,True)
                check(browser)
