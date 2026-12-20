"""Два чата на главной с мостом, который обслуживает только один поток."""
import http.server
from pathlib import Path
import tempfile
import threading

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_home_agent import model, EXAMPLE
from test_prompt_ai_window import bridge, setup, URL


def exercise(browser):
    gates = {name: threading.Event() for name in ('Первый', 'Второй', 'Стоп', 'Сохрани конспект', 'Добавь как картинку', 'Перед выходом', 'Ошибка', 'Ошибка с черновиком')}
    def generate(data):
        text = data['messages'][-1]['content']
        if not data.get('tools'):
            yield {'text': 'Начало ' + text}
            if text in gates:
                assert gates[text].wait(20)
            if text in ('Ошибка','Ошибка с черновиком'):
                yield {'error':'Не удалось сформировать ответ'}
                return
            yield {'text': ' — готово'}
            yield {'done': True, 'model': bridge.MODEL}
        else:
            if text in gates:
                assert gates[text].wait(20)
            yield from model(data)
    bridge.generate = generate
    p, events, errors, _ = setup(browser, 'index.html')
    p.emulate_media(reduced_motion='reduce')
    p.set_default_timeout(10000)
    field = p.locator('#question')
    log = p.locator('#dialogLog')
    mode = p.get_by_role('combobox', name='Режим работы ИИ')
    result = log.locator('.home-agent-result').last

    def send(text):
        field.fill(text)
        field.press('Enter')

    def switch(text):
        p.locator('#chatList button').filter(has_text=text).click()

    def calls():
        return [d['messages'] for a,d in events if a == 'stream']

    def confirm(text):
        result.get_by_role('button', name='Подтвердить', exact=True).click()
        expect(result).to_contain_text(text, timeout=16000)

    try:
        p.click('#returnAI')
        expect(p.locator('#aiModel')).to_be_enabled()
        mode.select_option('chat')
        send('Первый')
        expect(log).to_contain_text('Начало Первый')
        field.fill('Черновик первого')
        p.set_input_files('#chatFile', {'name':'only-a.txt', 'mimeType':'text/plain', 'buffer':b'AAAA'})
        p.click('#startChat')
        expect(p.locator('#attachment')).to_be_hidden()
        send('Второй')
        switch('Первый')
        expect(log).to_have_attribute('aria-busy', 'true', timeout=2000)
        expect(log).to_contain_text('Начало Первый')
        expect(field).to_have_value('Черновик первого')
        expect(p.locator('#attachment')).to_contain_text('only-a.txt')
        p.click('#attachment')
        switch('Второй')
        expect(log).to_contain_text('В очереди')
        assert len(calls()) == 1
        gates['Первый'].set()
        expect(log).to_contain_text('Начало Второй')
        field.fill('Черновик второго')
        switch('Первый')
        expect(log).to_contain_text('Начало Первый — готово')
        expect(log).not_to_contain_text('Второй')
        expect(field).to_have_value('Черновик первого')
        send('Отмени только это')
        p.click('#aiForm .send')
        expect(log).to_contain_text('Ответ остановлен')
        gates['Второй'].set()
        p.wait_for_function("""() => Object.keys(localStorage).some(k=>k.startsWith('mathh:ai-home:v1:') &&
            localStorage[k].includes('Начало Второй — готово'))""")
        assert len(calls()) == 2 and len(calls()[1]) == 2
        switch('Второй')
        expect(field).to_have_value('Черновик второго')
        expect(log).not_to_contain_text('остановлен')
        send('Стоп')
        expect(log).to_contain_text('Начало Стоп')
        switch('Первый')
        send('Продолжение')
        send('Ещё в первом')
        expect(p.locator('#aiForm .mai-queue')).to_contain_text('Ещё в первом')
        field.fill('Не потерять')
        switch('Второй')
        expect(p.locator('#aiForm .mai-queue')).to_be_hidden()
        # Mac ещё занят прошлым ответом, хотя браузер уже закрыл поток.
        with p.expect_response(lambda r: r.url.endswith('/stream') and r.status == 409):
            p.click('#aiForm .send')
        gates['Стоп'].set()
        p.wait_for_function("""() => Object.keys(localStorage).some(k=>k.startsWith('mathh:ai-home:v1:') &&
            localStorage[k].includes('Начало Ещё в первом — готово'))""")
        expect(log).not_to_contain_text('Ещё в первом')
        switch('Первый')
        expect(field).to_have_value('Не потерять')
        expect(log).to_contain_text('Начало Ещё в первом — готово')
        expect(log).to_contain_text('Начало Продолжение — готово')
        assert calls()[-1][1]['content'] == 'Первый'
        assert all('Второй' not in t['content'] for t in calls()[-1])

        p.click('#startChat')
        mode.select_option('agent')
        send('Сохрани конспект')
        p.click('#startChat')
        send('Создай доску «Алгебра»')
        gates['Сохрани конспект'].set()
        expect(result).to_contain_text('Новая личная доска', timeout=18000)
        switch('Сохрани конспект')
        expect(result).to_contain_text('Мой конспект')
        confirm('Сохранён конспект')
        switch('Создай доску')
        confirm('Создана личная доска «Алгебра»')
        send('Добавь карточку на доску Алгебра')
        result.locator('fieldset summary').click()
        card = result.get_by_role('textbox', name='Условие')
        expect(card).to_have_value(EXAMPLE)
        card.fill(EXAMPLE + ' ')
        p.click('#startChat')
        send('Создай доску «Геометрия»')
        confirm('Создана личная доска «Геометрия»')
        switch('Создай доску «Алгебра»')
        expect(card).to_have_value(EXAMPLE + ' ')
        result.get_by_role('button', name='Проверить карточки').click()
        switch('Создай доску «Геометрия»')
        send('Добавь как картинку ещё раз')
        expect(result.locator('fieldset summary')).to_be_visible(timeout=16000)
        result.get_by_role('button',name='Отмена',exact=True).click()
        switch('Создай доску «Алгебра»')
        result.locator('.mai-place summary').click()
        expect(result.locator('.mai-place canvas')).to_be_visible()
        result.get_by_role('button',name='Лист правее').click()
        expect(result.locator('.mai-place summary')).to_contain_text('(1, 0)')
        confirm('Добавлено на доску «Алгебра»')
        frame = next(f for f in p.frames if 'agent_workspace' in f.url)
        assert frame.evaluate("getCurrentBoard().name==='Алгебра' && getCurrentBoard().objects.filter(o=>o.task).length===1")
        switch('Создай доску «Геометрия»')
        expect(p.locator('.home-workspace')).to_contain_text('Геометрия')
        expect(log).not_to_contain_text('Алгебра')
        p.click('#startChat')
        send('Добавь как картинку')
        switch('Первый')
        expect(mode).to_have_value('chat')
        gates['Добавь как картинку'].set()
        expect(p.locator('#chatList button').filter(has_text='Добавь как картинку')).to_contain_text('Выбрать')
        expect(p.locator('.home-target-dialog')).to_be_hidden()
        switch('Добавь как картинку')
        result.get_by_role('button', name='Отмена',exact=True).click()
        expect(result).to_contain_text('Черновик закрыт')
        switch('Первый')
        send('Ошибка')
        expect(log).to_contain_text('Начало Ошибка')
        switch('Второй')
        field.fill('Оставь это здесь')
        gates['Ошибка'].set()
        expect(p.locator('#chatList button').filter(has_text='Первый').locator('small')).to_be_hidden()
        expect(field).to_have_value('Оставь это здесь')
        expect(log).not_to_contain_text('Не удалось сформировать ответ')
        switch('Первый')
        expect(field).to_have_value('')
        expect(log).to_contain_text('Не удалось сформировать ответ')

        send('Ошибка с черновиком')
        expect(log).to_contain_text('Начало Ошибка с черновиком')
        expect(field).to_have_value('')
        field.fill('Новый черновик')
        gates['Ошибка с черновиком'].set()
        expect(log.locator('.reply').last).to_contain_text('Не удалось сформировать ответ')
        expect(field).to_have_value('Новый черновик')

        p.set_viewport_size(dict(width=320,height=700))
        p.evaluate("document.documentElement.dataset.theme='dark';MathhAccent.preview({id:'phys'})")
        send('Перед выходом')
        expect(log).to_contain_text('Начало Перед выходом')
        p.click('#showHistory')
        p.evaluate("document.documentElement.dataset.theme='light';MathhAccent.preview({id:'custom',color:'#a2385f'})")
        expect(p.locator('#chatList button').filter(has_text='Первый')).to_contain_text('Готовлю ответ…')
        assert p.evaluate("document.documentElement.scrollWidth===320 && chatList.scrollWidth<=chatList.clientWidth")
        switch('Второй')
        send('Не отправлять после выхода')
        expect(log).to_contain_text('В очереди')
        p.evaluate("testUser.app_metadata.mathh_role='student';authListeners.forEach(fn=>fn('SIGNED_OUT',null))")
        expect(p.locator('#aiScreen')).to_have_count(0)
        gates['Перед выходом'].set()
        p.wait_for_function("() => Object.keys(localStorage).some(k=>k.startsWith('mathh:ai-home:v1:') && JSON.parse(localStorage[k]).chats.slice(0,2).every(c=>c.turns.at(-1).stopped))")
        assert calls()[-1][-1]['content'] == 'Перед выходом'
        assert not errors, errors
        print(browser.browser_type.name, '— фон, очередь, остановка, история, черновики агента и две доски', flush=True)
    except Exception:
        print(errors, log.inner_text()[-600:] if log.count() else 'Экран закрыт', flush=True)
        raise
    finally:
        for gate in gates.values():
            gate.set()
        p.context.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0), bridge.Handler) as server, sync_playwright() as pw:
        bridge.PORT = server.server_port
        bridge.ORIGIN = bridge.SITE = URL[:-1]
        bridge.HOME = Path(tmp)
        bridge.runtime.STATUS['state'] = 'ready'
        bridge.runtime.get = lambda path: {'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium, pw.webkit):
                with engine.launch() as browser:
                    exercise(browser)
        finally:
            server.shutdown()
