"""Оба чата: законченный текст агента, перенос исходных условий, отмена и изоляция."""
import json
import os
import subprocess

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_deepseek import FREE, PAID, choose, prepare
from test_prompt_ai_harness import create, frame
from test_prompt_ai_window import LITE, URL, menu, setup
from test_prompt_ai_author_cards import call_event

QUESTION = 'Мне нужны 10 биквадратных уравнений с целыми корнями.'
PLACE = 'добавь на доску Учебная картинкой, но чтобы на картинке не было ответов'
SELECT = 'Добавь их № 10, 2 и 5 на доску «Учебная» картинкой без ответов'
BAD = 'Добавь № 11 на доску «Учебная» картинкой без ответов'
FOLLOW = 'Какие условия ты предложил?'
TOPIC = 'Объясни признаки подобия треугольников.'
CUT = 'Повтори 10 биквадратных уравнений с целыми корнями, поток прервётся.'
STOP = 'Подготовь новый список уравнений, запрос остановлю.'
AMBIGUOUS = 'Добавь № 2 или 5 на доску «Учебная» картинкой без ответов'
ROOTS = [(1, 2), (1, 3), (2, 3), (1, 4), (3, 4), (2, 5), (3, 5), (4, 5), (1, 6), (5, 6)]
CONDITIONS = [f'$x^4-{a*a+b*b}x^2+{a*a*b*b}=0$' for a, b in ROOTS]
ANSWER = 'Вот десять биквадратных уравнений с целыми корнями.\n\n' + '\n\n'.join(
    f'**{i}.** {task}\n**Корни:** $\\pm {a}, \\pm {b}$. Разбор: замена переменной.'
    for i, (task, (a, b)) in enumerate(zip(CONDITIONS, ROOTS), 1)
) + '\n\nКакие номера берём? И подскажите, как оформить: текстом, карточками с проверкой или картинкой.'
MISSING = 'Уточните, какие условия нужно добавить.'
# Фактический ответ 0731 от 20.12.2026 с сайта, корни внутри формулы.
INLINE_QUESTION = 'Привет! Мне нужно пока что 10 биквадратных уравнений, чтобы корни обязательно были целые. Пока выдай их в чате, подберём их. Напиши корни под каждым уравнением.'
INLINE_CONDITIONS = [
    '$x^4-10x^2+9=0$', '$x^4-5x^2+4=0$', '$x^4-13x^2+36=0$', '$x^4-17x^2+16=0$',
    '$x^4-25x^2+144=0$', '$x^4-2x^2+1=0$', '$x^4-20x^2+64=0$', '$x^4-8x^2+16=0$',
    '$x^4-29x^2+100=0$', '$x^4-34x^2+225=0$',
]
INLINE_KEYS = [r'\pm1,\ \pm3',r'\pm1,\ \pm2',r'\pm2,\ \pm3',r'\pm1,\ \pm4',r'\pm3,\ \pm4',
               r'\pm1',r'\pm2,\ \pm4',r'\pm2',r'\pm2,\ \pm5',r'\pm3,\ \pm5']
INLINE_ANSWER = 'Вот 10 биквадратных уравнений с целыми корнями:\n\n'+'\n'.join(
    f'{i}. {task[:-1]} \\Rightarrow x={key}$' for i,(task,key) in enumerate(zip(INLINE_CONDITIONS,INLINE_KEYS),1)
)+'\n\nКакие оставляем, что заменить?'
UNCLEAR = 'Не удалось однозначно выделить условия. Вставьте нужные условия или попросите показать список заново.'



def routes(requests, baseline=False, held=None):
    def configure(ctx):
        prepare(ctx, None, [])
        if baseline:
            revision='0e40c8d' if baseline is True else baseline
            source = subprocess.check_output(['git', 'show', revision+':astra/agent.js'])
            # Новый план импортирует уже существовавший в старой версии контракт.
            source = source.replace(b"const authorCards=spec(", b"export const authorCards=spec(", 1)
            ctx.route(URL+'astra/agent.js*', lambda r: r.fulfill(content_type='application/javascript', body=source))

        def reply(route):
            if route.request.url.endswith('usage'):
                return route.fulfill(json=dict(day='2026-12-20', freeTokens=0, freeUnknown=0, paidRub=0, paidUnknown=0))
            data = route.request.post_data_json
            requests.append(data)
            text = data['messages'][-1]['content']
            model = PAID if route.request.url.endswith(PAID) else FREE
            if text==STOP and held is not None:
                held.append(route)
                return
            if text.startswith('Создай доску'):
                events = [call_event('new_board', {'name': 'Учебная'})]
            elif text in (QUESTION, CUT):
                events = [{'text': ANSWER}]
            elif text==INLINE_QUESTION:
                events = [{'text': INLINE_ANSWER}]
            elif text == FOLLOW:
                events = [{'text': 'Условия выше, можно выбрать номера.'}]
            elif text == TOPIC:
                events = [{'text': 'Треугольники подобны по двум равным углам.'}]
            else:
                events = [{'text': MISSING}]
            if text != CUT:
                events.append({'done': True, 'model': model})
            route.fulfill(content_type='application/x-ndjson', body=''.join(json.dumps(e, ensure_ascii=False)+'\n' for e in events))
        ctx.route(URL+'v1/deepseek**', reply)
    return configure


def send_home(page, text, check_empty=True):
    replies=page.locator('#dialogLog .reply')
    count=replies.count()
    page.fill('#question', text)
    page.press('#question', 'Enter')
    expect(replies).to_have_count(count+1)
    expect(replies.last.locator('.typing')).to_have_count(0,timeout=30000)
    if check_empty:expect(page.locator('#question')).to_have_value('')


def prepare_home(browser, requests, baseline=False, held=None):
    page, _, errors, _ = setup(browser, 'index.html', routes(requests, baseline, held))
    page.set_default_timeout(20000)
    page.emulate_media(reduced_motion='reduce')
    page.locator('#returnAI').click()
    choose(page, FREE)
    page.get_by_role('combobox', name='Режим работы ИИ').select_option('agent')
    page.get_by_role('combobox', name='Подтверждение действий ИИ').select_option('ask')
    return page, errors


def snapshot(board):
    return board.evaluate('''async()=>Promise.all(getCurrentBoard().objects.filter(o=>o.type==='image').map(async o=>{
      const c=await MAI.board.fetchCard(o.variantBlock);
      return {id:o.id,src:o.src.startsWith('data:image/'),task:!!o.task,blocks:c.blocks,answer:c.answer||'',kind:c.kind};
    }))''')


def check_images(board, conditions):
    rows = snapshot(board)
    assert len(rows) == len(conditions), rows
    assert len(set(row['id'] for row in rows)) == len(rows)
    assert all(row['src'] and not row['task'] and not row['answer'] and row['kind']=='note' for row in rows), rows
    for row, prompt in zip(rows, conditions):
        assert row['blocks'] == [{'type': 'text', 'value': prompt}], (row, prompt)
    return rows


def capture_images(board, name):
    output=os.environ.get('MATHH_MATERIAL_OUTPUT')
    if not output:return
    from base64 import b64decode
    from io import BytesIO
    from pathlib import Path
    from PIL import Image
    urls=board.evaluate("getCurrentBoard().objects.filter(o=>o.type==='image').map(o=>o.src)")
    sheet=Image.new('RGB',(960, 5*180),'white')
    for i,url in enumerate(urls):
        with Image.open(BytesIO(b64decode(url.split(',',1)[1]))) as source:
            picture=source.convert('RGBA')
            picture.thumbnail((460,160))
            sheet.paste(picture,(10+i%2*480,10+i//2*180),picture)
    sheet.save(Path(output)/name)


def check_fields(container, conditions):
    fields = container.locator('.mai-author-cards fieldset')
    expect(fields).to_have_count(len(conditions))
    assert fields.locator('textarea').evaluate_all('els=>els.map(e=>e.value)') == conditions
    assert fields.locator('input[placeholder],input[type=text],input:not([type])').evaluate_all('els=>els.map(e=>e.value)') in ([], ['']*len(conditions))
    expect(container.get_by_role('combobox', name='Формат на доске')).to_have_value('image')
    assert fields.locator('.mai-key:visible').count() == 0


def check_input_after_error(browser, old_behavior=False):
    requests=[]
    page,errors=prepare_home(browser,requests)
    try:
        field=page.locator('#question')
        send_home(page,CUT,check_empty=not old_behavior)
        expect(page.locator('#dialogLog .reply').last).to_contain_text('Нет однозначного ответа модели')
        expect(field).to_have_value(CUT if old_behavior else '')
        # Повторное открытие того же чата не должно восстанавливать отправленную реплику.
        page.locator('#startChat').click()
        page.locator('#resumeChat').click()
        expect(field).to_have_value(CUT if old_behavior else '')
        assert not errors,errors
    finally:
        page.context.close()


def check_home(browser):
    requests, held = [], []
    page, errors = prepare_home(browser, requests, held=held)
    log = page.locator('#dialogLog .reply .answer').last
    out = page.locator('.home-agent-result').last
    try:
        board = create(page, 'Учебная')
        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        expect(log).not_to_contain_text('Не удалось подготовить черновик')
        expect(log).to_contain_text('Изменений в Mathh нет.')
        assert not snapshot(board)
        before = len(requests)
        send_home(page, PLACE)
        check_fields(out, CONDITIONS)
        assert len(requests)==before, requests[-1]
        assert not snapshot(board)
        out.get_by_role('button', name='Проверить карточки', exact=True).click()
        confirm = out.get_by_role('button', name='Подтвердить', exact=True)
        expect(confirm).to_be_visible(timeout=45000)
        assert not snapshot(board)
        confirm.evaluate('el=>{el.click();el.click()}')
        expect(out).to_contain_text('Добавлено на доску', timeout=45000)
        rows = check_images(board, CONDITIONS)
        capture_images(board,browser.browser_type.name+'-home.png')

        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        send_home(page, AMBIGUOUS)
        expect(log).to_contain_text('Укажите номера из списка от 1 до 10')
        send_home(page, BAD)
        expect(log).to_contain_text('Укажите номера из списка от 1 до 10')
        assert snapshot(board)==rows
        send_home(page, SELECT)
        check_fields(out, [CONDITIONS[i-1] for i in (2,5,10)])
        out.get_by_role('button', name='Проверить карточки', exact=True).click()
        expect(out.get_by_role('button', name='Подтвердить', exact=True)).to_be_visible(timeout=45000)
        old = out.get_by_role('button', name='Подтвердить', exact=True).element_handle()
        out.get_by_role('button', name='Отмена', exact=True).click()
        old.evaluate('el=>el.click()')
        assert snapshot(board)==rows

        # Полный ответ также остаётся обычным контекстом следующего запроса.
        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        send_home(page, FOLLOW)
        expect(log).to_contain_text('Условия выше, можно выбрать номера.')
        assert any(m['role']=='assistant' and m['content']==ANSWER for m in requests[-1]['messages']),requests[-1]
        send_home(page, TOPIC)
        expect(log).to_contain_text('Треугольники подобны')
        send_home(page, PLACE)
        expect(log).to_contain_text(MISSING)
        assert snapshot(board)==rows
        assert not any(CONDITIONS[0] in m['content'] for m in requests[-1]['messages'])

        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        choose(page, PAID)  # тот же локальный стенд, никаких запросов к провайдерам
        before=len(requests)
        send_home(page, PLACE)
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        choose(page, FREE)
        page.locator('#startChat').click()
        before=len(requests)
        send_home(page, PLACE)
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        send_home(page, CUT)
        expect(log).to_contain_text('Нет однозначного ответа модели')
        before=len(requests)
        send_home(page, PLACE)
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        send_home(page, QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        page.fill('#question', STOP)
        page.press('#question', 'Enter')
        stop=page.get_by_role('button',name='Остановить ответ',exact=True)
        expect(stop).to_be_visible()
        for _ in range(100):
            if held:break
            page.wait_for_timeout(20)
        assert held
        stop.click()
        expect(log).to_contain_text('Ответ остановлен')
        held.pop().abort()
        before=len(requests)
        send_home(page, PLACE)
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        assert not errors, errors
    finally:
        page.context.close()


def check_board(browser):
    requests = []
    page, _, errors, _ = setup(browser, 'boards.html', routes(requests))
    page.set_default_timeout(20000)
    try:
        page.emulate_media(reduced_motion='reduce')
        page.evaluate('''async b=>{DB.boards.push(b);await openBoard(b.id)}''',
                      dict(LITE, id='material-test', name='Учебная', objects=[], imageLib=[]))
        page.wait_for_function('boardActive && viewReady')
        menu(page)
        page.locator('#mai-deepseek').hover()
        page.locator('#mai-'+FREE).click()
        page.get_by_role('combobox',name='Подтверждение действий ИИ').select_option('ask')
        page.locator('#mai-mode').select_option('agent')
        log = page.locator('.mai-assistant').last
        out = page.locator('.mai-assistant').last
        def send(text):
            page.fill('#mai-prompt',text)
            page.click('#mai-send')
            expect(page.locator('#mai-mode')).to_be_enabled(timeout=30000)
            expect(page.locator('#mai-prompt')).to_have_value('')
        send(QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        expect(log).not_to_contain_text('Не удалось подготовить черновик')
        expect(log).to_contain_text('Изменений в Mathh нет.')
        before = len(requests)
        send('Добавь их картинкой без ответов')
        check_fields(out, CONDITIONS)
        assert len(requests)==before
        assert not snapshot(page)
        out.get_by_role('button',name='Добавить на доску',exact=True).click()
        confirm = page.locator('.mai-actions').last.get_by_role('button',name='Подтвердить',exact=True)
        expect(confirm).to_be_visible(timeout=45000)
        assert not snapshot(page)
        old=confirm.element_handle()
        confirm.click()
        old.evaluate('el=>el.click()')
        expect(out.locator('.mai-outcome')).to_contain_text('Добавлено на доску',timeout=45000)
        rows = check_images(page, CONDITIONS)
        capture_images(page,browser.browser_type.name+'-board.png')
        send(QUESTION)
        send(SELECT)
        check_fields(out,[CONDITIONS[i-1] for i in (2,5,10)])
        out.get_by_role('button',name='Отмена',exact=True).click()
        assert snapshot(page)==rows
        page.locator('#mai-new').click()
        before=len(requests)
        send('Добавь их картинкой без ответов')
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        send(QUESTION)
        expect(log).to_contain_text('Какие номера берём?')
        send(CUT)
        expect(log).to_contain_text('Нет однозначного ответа модели')
        before=len(requests)
        send('Добавь их картинкой без ответов')
        expect(log).to_contain_text(MISSING)
        assert len(requests)==before
        assert snapshot(page)==rows
        assert not errors,errors
    finally:
        page.context.close()


def check_inline_recovery(browser):
    requests=[]
    page,errors=prepare_home(browser,requests,baseline='659a4bb')
    try:
        board=create(page,'Учебная')
        send_home(page,INLINE_QUESTION)
        expect(page.locator('#dialogLog .reply').last).to_contain_text('Какие оставляем, что заменить?')
        send_home(page,PLACE)
        expect(page.locator('#dialogLog .reply').last).to_contain_text(UNCLEAR)
        assert not snapshot(board)
        before=len(requests)
        # Обновляем страницу до исправленной версии, сохраняя исходный ответ.
        page.context.unroute(URL+'astra/agent.js*')
        page.reload()
        page.locator('#returnAI').click()
        choose(page,FREE)
        page.locator('#resumeChat').click()
        expect(page.locator('#dialogLog .reply').last).to_contain_text(UNCLEAR)
        page.get_by_role('combobox',name='Режим работы ИИ').select_option('agent')
        page.get_by_role('combobox',name='Подтверждение действий ИИ').select_option('ask')
        send_home(page,PLACE)
        out=page.locator('.home-agent-result').last
        check_fields(out,INLINE_CONDITIONS)
        assert len(requests)==before
        board=frame(page)
        assert not snapshot(board)
        out.get_by_role('button',name='Проверить карточки',exact=True).click()
        confirm=out.get_by_role('button',name='Подтвердить',exact=True)
        expect(confirm).to_be_visible(timeout=45000)
        assert not snapshot(board)
        confirm.evaluate('el=>{el.click();el.click()}')
        expect(out).to_contain_text('Добавлено на доску',timeout=45000)
        check_images(board,INLINE_CONDITIONS)
        capture_images(board,browser.browser_type.name+'-inline.png')
        assert not errors,errors
    finally:
        page.context.close()


def check_local_text(browser):
    page, _, errors, _ = setup(browser, 'index.html')
    separate='\n'.join(f'{i}. {task}' for i,task in enumerate(CONDITIONS,1))+'\n\n**Ответы:**\n'+\
        '\n'.join(f'{i}. $\\pm {a}, \\pm {b}$' for i,(a,b) in enumerate(ROOTS,1))
    mixed='1. '+CONDITIONS[0]+'\nУсловие неизвестно.\n2. '+CONDITIONS[1]
    try:
        result=page.evaluate('''async answers=>{
          const {ask}=await import('./astra/agent.js?v=111');
          const info={model:'synthetic-local',authorCards:true,tools:true};
          const output=[];
          for(const answer of answers){
            let calls=0,displayed='';
            const session={info,guard(){},async post(){
              calls++;
              return new Response(JSON.stringify({text:answer})+'\\n'+JSON.stringify({done:true,model:info.model})+'\\n');
            }};
            const context={board:{name:'Учебная'}},text='Составь 10 уравнений.';
            const prior=await ask(session,context,[],text,true,value=>displayed=value);
            const next=await ask(session,context,[{...prior,text,agent:true,continuation:true}],'Добавь все 10 картинкой без ответов',true,()=>{});
            output.push({displayed,calls,items:next.call?.args.items,question:next.question,answer:next.answer});
          }
          return output;
        }''',[separate,mixed,'Ответы:\n1. $x=1$',INLINE_ANSWER])
        assert result[0]['displayed']==separate and result[0]['calls']==1,result
        assert result[0]['items']==[{'prompt':q} for q in CONDITIONS],result
        assert all(r['calls']==1 and r['question'] and 'выделить условия' in r['answer'] for r in result[1:3]),result
        assert result[3]['displayed']==INLINE_ANSWER and result[3]['calls']==1,result
        assert result[3]['items']==[{'prompt':q} for q in INLINE_CONDITIONS],result
        assert not errors,errors
    finally:
        page.context.close()


def check_baseline(browser):
    requests = []
    page, errors = prepare_home(browser, requests, baseline=True)
    try:
        send_home(page, QUESTION)
        expect(page.locator('#dialogLog .reply .answer').last).to_contain_text('Не удалось подготовить черновик')
        send_home(page, PLACE)
        expect(page.locator('#dialogLog .reply .answer').last).to_contain_text(MISSING)
        assert not any(CONDITIONS[0] in m['content'] for m in requests[-1]['messages'])
        assert not errors,errors
    finally:
        page.context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                if os.environ.get('MATHH_MATERIAL_BASELINE'):
                    check_baseline(browser)
                    print(engine.name, '— дефект выпуска 106 воспроизведён',flush=True)
                check_input_after_error(browser)
                print(engine.name, '— поле ввода после сбоя первой реплики и повторного открытия чата',flush=True)
                check_home(browser)
                print(engine.name, '— главный чат, исходные условия, подтверждение, отмена, остановка, смена темы, модели и чата',flush=True)
                check_board(browser)
                print(engine.name, '— чат доски, исходные условия, подтверждение, отмена, смена чата и оборванный поток',flush=True)
                check_local_text(browser)
                print(engine.name, '— локальный транспорт, отдельная секция ключей, неоднозначное условие и выбор всех 10',flush=True)
                check_inline_recovery(browser)
                print(engine.name,'— исходный ответ 0731 со стрелками, восстановление сохранённого чата и десять изображений',flush=True)
