"""Открытие чата из доски и главной, локально и в изолированном телефоне."""
from collections import defaultdict
import http.server
import json
from pathlib import Path
import tempfile
import threading
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from test_prompt_ai_home_agent import EXAMPLE, model
from test_prompt_ai_window import LITE, URL, bridge, menu, setup, settle


class Realtime:
    """Передаёт сообщения между контекстами без доступа к рабочему Supabase."""

    def __init__(self):
        self.packets = defaultdict(list)

    def install(self, context):
        context.add_init_script("""(() => {
          window.__bdLinkSupabase = () => ({
            removeChannel(channel){ channel.closed=true;clearTimeout(channel.timer); },
            channel(name){
              let listener, cursor=0, queue=Promise.resolve();
              const base='/test-ai-relay?name='+encodeURIComponent(name);
              return {
                on(type,options,fn){listener=fn;},
                subscribe(fn){
                  const poll=async()=>{
                    try{
                      const rows=await (await fetch(base+'&after='+cursor)).json();
                      for(const row of rows){cursor++;listener(row);}
                    } finally {if(!this.closed)this.timer=setTimeout(poll,45);}
                  };
                  poll();fn('SUBSCRIBED');
                },
                send(payload){
                  queue=queue.then(()=>fetch(base,{method:'POST',body:JSON.stringify(payload)}));
                  return queue;
                }
              };
            }
          });
        })()""")

        def route(r):
            args = parse_qs(urlsplit(r.request.url).query)
            rows = self.packets[args['name'][0]]
            if r.request.method == 'POST':
                data = r.request.post_data_json
                assert data['payload']['t'] == 'cipher'
                assert set(data['payload']) == {'mid', 't', 'body'}
                assert 'Черновик' not in str(data) and 'Конспект' not in str(data)
                rows.append(dict(payload=data['payload']))
                r.fulfill(json={})
            else:
                r.fulfill(json=rows[int(args['after'][0]):])

        context.route('**/test-ai-relay?*', route)


def ask(page, text):
    field = page.locator('#question')
    field.fill(text)
    expect(page.get_by_role('button',name='Отправить запрос')).to_be_enabled()
    field.press('Enter')


def approve(page, message):
    result = page.locator('.home-agent-result').last
    result.get_by_role('button', name='Подтвердить', exact=True).click()
    expect(result).to_contain_text(message, timeout=22000)


def detached_dialog(page):
    page.get_by_role('button', name='Открыть чат отдельно').click()
    dialog = page.get_by_role('dialog', name='Открыть чат отдельно')
    expect(dialog).to_be_visible()
    return dialog


def desktop(browser):
    source, _, errors, _ = setup(browser, 'boards.html')
    try:
        source.evaluate("""async b=>{
          if (!boardByRef(b.id)) DB.boards.push(b);
          await openBoard(b.id);
          await idbSaveDB();
        }""", dict(LITE, id='detach-test', name='Алгебра', objects=[], imageLib=[]))
        menu(source)
        source.click('#mai-launch')
        expect(source.locator('#mai-prompt')).to_be_enabled()
        source.locator('#mai-mode').select_option('chat', force=True)
        source.fill('#mai-prompt', 'Обсудим пример')
        source.click('#mai-send')
        expect(source.locator('#mai-messages')).to_contain_text('Действия в режиме чата недоступны.')
        expect(source.locator('#mai-prompt')).to_be_enabled()
        source.fill('#mai-prompt', 'Черновик с доски')
        for label in ('В новой вкладке', 'В отдельном окне'):
            dialog = detached_dialog(source)
            with source.context.expect_page() as target_page:
                dialog.get_by_role('button', name=label, exact=True).click()
            target = target_page.value
            expect(target.locator('#question')).to_have_value('Черновик с доски', timeout=15000)
            expect(target.locator('#dialogLog')).to_contain_text('Обсудим пример')
            expect(target.locator('#dialogLog')).to_contain_text('Действия в режиме чата недоступны.')
            expect(target.locator('#subjectScreen')).to_be_hidden()
            assert '#connect' not in target.url
            if label == 'В новой вкладке':
                target.get_by_role('combobox', name='Режим работы ИИ').select_option('chat')
                ask(target,'Из какой доски открыто это окно?')
                expect(target.locator('#dialogLog')).to_contain_text('Получено только название «Алгебра»')
            target.get_by_role('combobox', name='Режим работы ИИ').select_option('agent')
            expect(target.get_by_role('button', name='Алгебра', exact=True)).to_be_visible()
            if label == 'В новой вкладке':
                # Сдвиг после переноса чата должен попасть в предпросмотр новой вкладки.
                source.evaluate('''()=>{
                  cam.x=104.5*sheetWpx()-cssW/2/cam.zoom;
                  cam.y=98.5*sheetHpx()-cssH/2/cam.zoom;
                }''')
                ask(target, 'Добавь карточку на доску «Алгебра»')
                result=target.locator('.home-agent-result').last
                expect(result.locator('.mai-author-cards fieldset summary')).to_contain_text(EXAMPLE, timeout=20000)
                result.get_by_role('button',name='Проверить карточки').click()
                expect(result.locator('.mai-place summary')).to_contain_text('(4, 2)')
                approve(target, 'Добавлено на доску «Алгебра»')
                ask(target, 'Сохрани конспект')
                approve(target, 'Сохранён конспект')
            else:
                source.close()
                expect(target.locator('#aiModel')).to_be_disabled(timeout=26000)
                expect(target.locator('#question')).to_have_value('Черновик с доски')
                target.get_by_role('button',name='Подключить',exact=True).click()
                expect(target.locator('#aiModel')).to_be_enabled()
                target.get_by_role('combobox',name='Режим работы ИИ').select_option('chat')
                ask(target, 'Продолжим без исходного окна')
                expect(target.locator('.reply').last).to_contain_text('Действия в режиме чата недоступны.')
            target.close()
        assert not errors, errors
    finally:
        source.context.close()


def phone(browser):
    relay = Realtime()
    source, events, errors, _ = setup(browser, 'index.html', relay.install)
    mobile = None
    try:
        source.locator('#returnAI').click()
        expect(source.locator('#aiModel')).to_be_enabled()
        mode = source.get_by_role('combobox', name='Режим работы ИИ')
        mode.select_option('chat')
        settle(source)
        ask(source, 'Вопрос с главной')
        expect(source.locator('#dialogLog')).to_contain_text('Действия в режиме чата недоступны.')
        source.fill('#question', 'Черновик с главной')
        source.set_viewport_size({'width':320,'height':700})
        source.evaluate("document.documentElement.dataset.theme='dark'")
        source.evaluate("MathhAccent.preview({id:'phys'})")
        dialog = detached_dialog(source)
        dark = dialog.evaluate("el=>getComputedStyle(el).color")
        source.evaluate("document.documentElement.dataset.theme='light'")
        source.evaluate("MathhAccent.preview({id:'custom',color:'#a2385f'})")
        source.wait_for_function(
            "dark=>getComputedStyle(document.querySelector('.mathh-ai-detach')).color!==dark",arg=dark)
        box=dialog.bounding_box()
        assert 0<=box['x'] and box['x']+box['width']<=320
        dialog.get_by_role('button', name='На телефоне', exact=True).click()
        qr = dialog.get_by_role('link', name='Ссылка для подключения телефона')
        expect(qr.locator('svg')).to_be_visible()
        link = qr.get_attribute('href')
        mobile, remote_requests, mobile_errors, _ = setup(browser, link.removeprefix(URL), relay.install)
        mobile.set_viewport_size({'width':320,'height':700})
        expect(mobile.locator('#aiScreen')).to_be_visible()
        expect(mobile.locator('#dialogLog')).not_to_contain_text('Вопрос с главной')
        dialog.get_by_role('button', name='Разрешить подключение').click(timeout=15000)
        expect(mobile.locator('#question')).to_have_value('Черновик с главной', timeout=16000)
        expect(mobile.locator('#dialogLog')).to_contain_text('Вопрос с главной')
        expect(mobile.locator('#dialogLog')).to_contain_text('Действия в режиме чата недоступны.')
        assert mobile.evaluate('document.documentElement.scrollWidth') == 320
        mobile.get_by_role('combobox', name='Режим работы ИИ').select_option('agent')
        ask(mobile, 'Сохрани конспект')
        approve(mobile, 'Сохранён конспект')
        assert not remote_requests
        assert [d for action,d in events if action=='stream'][-1]['messages'][-1]['content'] == 'Сохрани конспект'
        dialog.get_by_role('button', name='Отключить телефон').click()
        expect(mobile.locator('#aiModel')).to_be_disabled(timeout=26000)
        assert not errors and not mobile_errors, (errors,mobile_errors)
    finally:
        if mobile:
            mobile.context.close()
        source.context.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        bridge.runtime.get=lambda path:{'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
        def reply(data):
            if data['messages'][-1]['content']=='Из какой доски открыто это окно?':
                context=json.loads(data['messages'][0]['content'].split('Контекст ')[-1].split('\n')[0])
                assert context=={'board':'Алгебра'} and not data.get('tools'),context
                yield {'text':'Получено только название «'+context['board']+'»'}
                yield {'done':True,'model':bridge.MODEL}
                return
            yield from model(data)
        bridge.generate=reply
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium,pw.webkit):
                with engine.launch() as browser:
                    desktop(browser)
                    print(engine.name,'— два способа открытия, черновик, доска и конспект',flush=True)
                    phone(browser)
                    print(engine.name,'— QR, разрешение, история, поток модели, конспект и отключение на 320 px',flush=True)
        finally:
            server.shutdown()
