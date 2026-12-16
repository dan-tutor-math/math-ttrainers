"""Авторские карточки через штатный чат, мост и движок личной доски."""
import http.server
import json
from pathlib import Path
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright
from test_prompt_student_board_themes import Cloud, board_page, new_device, site
from test_prompt_board_lesson_schedule import TEACHER
from test_prompt_ai_window import setup, menu, LITE, URL, bridge

FIVE = [
    ('Поезд за 2 часа проехал 180 км. Сколько километров он проедет за 5 часов?', '450'),
    ('8 садовников выполняют работу за 6 дней. За сколько дней её выполнят 12 садовников?', '4'),
    ('Из 4 кг яблок получают 3 кг сушёных. Сколько свежих нужно для 15 кг сушёных?', '20'),
    ('За 3 тетради заплатили 45 рублей. Сколько стоят 7 таких тетрадей?', '105'),
    ('За 6 минут насос наполнил 48 литров. Сколько литров он подаст за 9 минут?', '72'),
]
WORKERS = 'Пять рабочих выполняют заказ за 12 дней. За сколько дней его выполнят десять рабочих?'
AMBIGUOUS = 'Автомобиль расходует 8 литров бензина. Сколько литров уйдёт на 300 км?'
FIXED = 'Автомобиль расходует 8 литров на каждые 100 км. Сколько литров уйдёт на 300 км?'
CHAT = [('Сколько углов у треугольника?', '3'), ('Как называется треугольник с тремя равными сторонами?', 'Равносторонний')]
keys = dict([*FIVE, *CHAT, (WORKERS, '6'), (FIXED, '24')])
review_sizes = []

def call_event(name, args):
    return {'call': {'name': name, 'arguments': json.dumps(args, ensure_ascii=False)}}

def model(request):
    tools = {t['function']['name'] for t in request.get('tools', ())}
    text = request['messages'][-1]['content']
    if tools == {'review_author_cards'}:
        conditions = json.loads(text)
        assert all(isinstance(item,str) for item in conditions)
        review_sizes.append(len(conditions))
        yield call_event('review_author_cards', {'items': [
            {'answer': keys.get(q,''), 'issue': 'Не указано расстояние для расхода 8 литров.' if q==AMBIGUOUS else ''}
            for q in conditions
        ]})
    elif not tools:
        yield {'text': '\n'.join(q+' Ответ '+a for q,a in CHAT)}
    elif CHAT[0][0] in text and 'Добавь их' not in text:
        assert tools=={'author_cards'},tools
        yield call_event('author_cards', {'items':[{'prompt': CHAT[0][0]}]})
    else:
        assert 'author_cards' in tools and 'board_fill_answers' not in tools
        if 'Пропорциональность' in text:
            tasks = FIVE
        elif 'Вставь' in text:
            assert WORKERS in text and AMBIGUOUS in text
            tasks = [(WORKERS,'12'),(AMBIGUOUS,'40')]
        else:
            assert all(any(q in message['content'] for message in request['messages'][:-1]) for q,_ in CHAT)
            tasks = CHAT
        yield call_event('author_cards', {'items': [{'prompt':q,'answer':a} for q,a in tasks],
                                         'integerAnswers': tasks is FIVE})
    yield {'done': True,'model': bridge.MODEL}

def exercise(browser):
    p,events,errors,_=setup(browser,'boards.html')
    p.set_default_timeout(16000)
    try:
        p.evaluate("b=>{DB.boards.push(b);openBoard(b.id)}",
                   dict(LITE,id='author-test',name='Авторские задания',objects=[],imageLib=[]))
        p.wait_for_function('boardActive && viewReady')
        menu(p)
        p.click('#mai-launch')
        mode=p.locator('#mai-mode')
        expect(mode).to_have_value('agent')
        def send(text):
            p.fill('#mai-prompt',text)
            p.click('#mai-send')
            expect(p.locator('#mai-mode')).to_be_enabled(timeout=40000)
            expect(p.locator('.mai-chaterror')).to_have_count(0)
        def fields():
            return p.locator('.mai-author-cards fieldset')
        def approve():
            p.locator('.mai-apply').last.click()
            p.get_by_role('button',name='Подтвердить',exact=True).click()
            expect(p.locator('.mai-assistant').last.locator('.mai-outcome')).to_contain_text('Добавлено на доску',timeout=40000)
        def count(n):
            assert p.evaluate("B.objects.filter(o=>o.task).length")==n
        send('Пропорциональность. Подготовь пять задач для 6 класса с целыми ответами и добавь карточками.')
        expect(fields()).to_have_count(5)
        count(0)
        approve()
        count(5)
        assert p.evaluate("""keys=>B.objects.filter(o=>o.task).every((o,i)=>{
          const field=o.task.fields[0];
          return o.task.fields.length===1 && !!o.task.hot.check && taCheckField(field,keys[i]) && !taCheckField(field,'0');
        })""",[a for _,a in FIVE])

        send('Вставь на доску карточками эти два задания:\n'+WORKERS+'\n'+AMBIGUOUS)
        expect(fields()).to_have_count(7)
        active=fields().nth(5)
        expect(active.get_by_role('status')).to_contain_text('«6»')
        expect(fields().last.get_by_role('status')).to_contain_text('Не указано расстояние')
        p.locator('.mai-apply').last.click()
        expect(p.locator('.mai-confirm')).to_have_count(0)
        count(5)
        active.get_by_role('textbox',name='Правильный ответ').fill('6')
        fields().last.locator('summary').click()
        fields().last.get_by_role('textbox',name='Условие').fill(FIXED)
        fields().last.get_by_role('textbox',name='Правильный ответ').fill('24')
        approve()
        count(7)

        mode.select_option('chat')
        send('Дай два задания по треугольникам текстом.')
        expect(p.locator('.mai-assistant .mai-body').last).to_contain_text(CHAT[-1][0])
        mode.select_option('agent')
        send('Добавь их карточками')
        expect(fields()).to_have_count(9)
        count(7)
        approve()
        count(9)
        assert p.evaluate("""()=>{
          const o=B.objects.filter(o=>o.task).at(-1);
          return o.task.fields[0].type==='term' && taCheckField(o.task.fields[0],'Равносторонний') &&
                 !taCheckField(o.task.fields[0],'Равнобедренный');
        }""")
        assert review_sizes[-4:]==[5,2,1,2],review_sizes
        reviews=len(review_sizes)
        send('Добавь обычным текстом на доску:\n'+CHAT[0][0])
        formats=p.get_by_role('combobox',name='Формат на доске',exact=True)
        expect(formats.last).to_have_value('text')
        expect(fields().last.get_by_role('textbox',name='Правильный ответ')).to_be_hidden()
        approve()
        assert p.evaluate("expected=>B.objects.some(o=>o.type==='text' && o.content===expected && !o.task)", CHAT[0][0])
        count(9)

        send('Вставь картинкой на доску:\n'+CHAT[0][0])
        expect(formats.last).to_have_value('image')
        expect(fields().last.get_by_role('textbox',name='Правильный ответ')).to_be_hidden()
        approve()
        assert p.evaluate("B.objects.filter(o=>o.type==='image' && !o.task).length")==1
        assert len(review_sizes)==reviews
        count(9)

        send('Добавь обычным текстом на доску:\n'+CHAT[0][0])
        formats.last.click()
        p.locator('#mathh-select-options').get_by_role('option',name='Интерактивная карточка',exact=True).click()
        fields().last.locator('summary').click()
        expect(fields().last.get_by_role('textbox',name='Правильный ответ')).to_be_visible()
        approve()
        count(10)
        assert len(review_sizes)==reviews+1
        assert p.evaluate("taCheckField(B.objects.filter(o=>o.task).at(-1).task.fields[0],'3')")

        assert not errors,errors
    finally:
        p.context.close()

def sync_mode(chromium,webkit):
    cloud=Cloud()
    cloud.settings['themeProfile']={'home':{'mode':'light','background':'none'}}
    def mount(p):
        p.evaluate("""async user=>{
          const {mount}=await import('./astra/chat.js');
          mount({user,key:'mode-test',workspace:true,signal:new AbortController().signal,
                 connections:{panel:document.createElement('div'),close(){}},info:{ready:true},check:async()=>{}});
        }""", TEACHER['id'])
        return p.locator('#mai-mode')
    with site() as url,new_device(chromium,cloud,url) as one:
        p=board_page(one,url,'kostya')
        mode=mount(p)
        expect(mode).to_have_value('agent')
        mode.select_option('chat')
        p.wait_for_function("!Object.keys(sessionStorage).some(k=>k.includes(':pending:'))")
        assert cloud.settings['themeProfile']['aiWindow']['chatMode']=='chat'
        with new_device(webkit,cloud,url) as two:
            q=board_page(two,url,'kostya')
            second=mount(q)
            expect(second).to_have_value('chat')
            q.click('#mai-new')
            expect(second).to_have_value('chat')
            second.select_option('agent')
            q.wait_for_function("!Object.keys(sessionStorage).some(k=>k.includes(':pending:'))")
            assert cloud.settings['themeProfile']['aiWindow']['chatMode']=='agent'
            p.evaluate("window.dispatchEvent(new Event('focus'))")
            expect(mode).to_have_value('agent')
    print('Режим «Агент» по умолчанию и синхронизация выбора между браузерами проверены',flush=True)

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        bridge.runtime.ready=lambda:True
        bridge.runtime.get=lambda path:{'weights':{'released':False}}
        bridge.generate=model
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in [pw.chromium,pw.webkit]:
                with engine.launch() as browser:
                    exercise(browser)
                    print(engine.name,'— генерация, перенос из чата, три формата и поля на доске',flush=True)
            with pw.chromium.launch() as chromium,pw.webkit.launch() as webkit:
                sync_mode(chromium,webkit)
        finally:server.shutdown()
