"""Списки геометрии, утверждений и перенос точных экземпляров на доску."""
import math
import os
from playwright.sync_api import sync_playwright, expect
import test_prompt66_board_live_tasks as fixture
import test_prompt54_trainer_sync_and_cards as session
from test_prompt_oge_list_6_9 import check_board_errors

fixture.PORT = int(os.getenv('LIST_PORT', '18758'))
fixture.BASE = f'http://127.0.0.1:{fixture.PORT}'
MODES = {15: 'random15', 16: 'random16', 17: 'random17', 18: 'fipi18_trapezoid_area', 19: 'fipi'}


def trainer(n):
    return 'oge19' if n == 19 else 'oge15_18'


def select(frame, mode):
    frame.locator(f'.mode-card[data-id="{mode}"]').click()
    frame.locator('#tlView button').last.click()
    frame.locator('.tl-pager').first.get_by_label('Страница 1', exact=True).click()


def new_page(ctx, n):
    page = ctx.new_page()
    page.set_viewport_size({'width': 1280, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'{fixture.BASE}/{trainer(n)}.html')
    return page, errors


def rows(frame):
    return frame.evaluate('()=>__trainerList.rows().map(r=>r.task)')


def answer(card, task, correct=True):
    if 'statements' in task:
        indices = [i for i, st in enumerate(task['statements']) if st['isTrue'] == correct]
        for i in indices:
            card.locator(f'.stmt[data-i="{i}"]').click()
    else:
        value = task['correctValue'] if correct else task['correctValue'] + 100000
        card.locator('.tl-input').fill(str(value).replace('.', ','))
    card.locator('.tl-check').click()


def all_types(ctx, n):
    page, errors = new_page(ctx, n)
    results = page.evaluate('''async()=>{
      const modes=await __trainerCatalog.list();const result=[];
      for(const m of modes){
        document.querySelector(`.mode-card[data-id="${m.id}"]`).click();
        document.querySelector('#tlView button:last-child').click();
        const rows=__trainerList.rows();
        if(JSON.stringify(rows.slice(0,m.fipi.length).map(r=>r.task.fipi))!==JSON.stringify(m.fipi)) throw Error(m.id+' банк');
        if(!m.fipi.length && rows.length!==10)throw Error(m.id+' генератор');
        if(rows.some(r=>!r.task.prompt || r.task.genKind!==m.id))throw Error(m.id+' условие/тип');
        if(document.querySelectorAll('.tl-card').length!==Math.min(10,rows.length-__trainerList.snapshot().page*10))throw Error(m.id+' страница');
        result.push([m.id,m.fipi.length]);
        document.querySelector('#backBtn').click();
      }
      for(const demo of document.querySelectorAll('.mode-card.demo')){
        document.querySelector(`.mode-card[data-id="${demo.dataset.id}"]`).click();
        document.querySelector('#tlView button:last-child').click();
        if(__trainerList.rows().length!==1 || document.querySelector('.tl-more')) throw Error(demo.dataset.id+' демо');
        document.querySelector('#backBtn').click();
      }
      return result;
    }''')
    if n != 19:
        assert len(results) == 90 and sum(x[1] for x in results) == 1044, results
        for mode, count in [('random15', 252), ('random16', 322), ('random17', 316), ('random', 1044)]:
            select(page, mode)
            tasks = rows(page)
            assert len([t for t in tasks if t.get('fipi')]) == count
            assert len({t['fipi'] for t in tasks if t.get('fipi')}) == count
            assert page.locator('.tl-source').first.inner_text().startswith('ОГЭ №')
            if mode != 'random':
                assert all(t['genKind'] in page.evaluate(f'RANDOM_POOLS.{mode}.map(m=>m.id)') for t in tasks)
            page.locator('#cornerTypesBtn').click()
        page.locator('#fipiFilter .fm-btn').click()
        page.locator('.fm-pop input[data-k="own"]').uncheck()
        page.locator('#fipiFilter .fm-btn').click()
        select(page,'fipi18_trapezoid_area')
        page.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(len(rows(page))/10)}',exact=True).click()
        expect(page.locator('.tl-more')).to_have_count(0)
        page.locator('#cornerTypesBtn').click()
        page.locator('#fipiFilter .fm-btn').click()
        page.locator('.fm-pop input[data-k="own"]').check()
        page.locator('.fm-pop input[data-k="fipi"]').uncheck()
        page.locator('#fipiFilter .fm-btn').click()
        select(page,'fipi18_trapezoid_area')
        assert len(rows(page))==10 and all(not t.get('fipi') for t in rows(page))
        expect(page.locator('.tl-more')).to_be_visible()
    else:
        assert results == [['geom', 0], ['fipi', 150]], results
    assert not errors, errors
    print('типы', len(results), 'банк', sum(x[1] for x in results), flush=True)
    page.close()


def layout(page):
    for width in [1280, 900, 650, 430, 390, 375, 320]:
        page.set_viewport_size({'width': width, 'height': 850})
        page.wait_for_timeout(80)
        status = page.evaluate('''()=>{
          const rects=[...document.querySelectorAll('.task-head button,.tl-bar strong')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
          const pager=[...document.querySelectorAll('.tl-bar .tl-pager button,.tl-sizes button')].map(e=>e.getBoundingClientRect());
          return [rects.every((a,i)=>rects.slice(i+1).every(b=>a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right)),pager.every(r=>Math.abs(r.width-r.height)<1),document.documentElement.scrollWidth-innerWidth];
        }''')
        assert status[:2] == [True, True] and status[2] <= 1, (width, status)
    colors=[]
    for theme, accent in [('dark', 'rus'), ('light', 'custom'), ('light', 'math')]:
        page.evaluate("([t,c])=>{document.documentElement.dataset.theme=t; MathhAccent.preview({id:c,color:'#86267a'})}", [theme, accent])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        colors.append(page.locator('.tl-check').first.evaluate('e=>getComputedStyle(e).backgroundColor'))
    assert len(set(colors))==3,colors
    page.set_viewport_size({'width': 1280, 'height': 850})


def list_check(ctx, n):
    page, errors = new_page(ctx, n)
    select(page, MODES[n])
    tasks = rows(page)
    cards = page.locator('.tl-card')
    assert page.evaluate('curSubMode') == 'practice'
    expect(page.locator('.submode-tabs')).to_be_hidden()
    expect(page.locator('#addRail:visible')).to_have_count(0)
    layout(page)
    if n != 19:
        # В банке и в списке один и тот же рисунок, включая сетку №18.
        for i, t in enumerate(tasks[:10]):
            assert cards.nth(i).locator('.prompt').inner_html() == page.evaluate('(h)=>{const d=document.createElement("div");d.innerHTML=h;return d.innerHTML}', t['prompt'])
        diagrams = cards.locator('.prompt :is(img.fipi-fig,svg,.oge18-paper)')
        assert diagrams.count() > 0
        expect(diagrams.first).to_be_visible()
    else:
        assert len(tasks) == 150 and all(len(t['statements']) == 3 for t in tasks)
        assert any(sum(st['isTrue'] for st in t['statements']) > 1 for t in tasks[:10])
    # Подборка получает живое условие с рисунком либо всеми утверждениями.
    card=cards.first if n==19 else cards.filter(has=page.locator('.prompt :is(img.fipi-fig,svg[viewBox])')).first
    card.get_by_role('button',name='В подборку',exact=True).click()
    expect(card.get_by_role('button',name='Добавлено ✓',exact=True)).to_be_visible()
    rich=page.evaluate('Basket.all().at(-1)')
    if n==19:assert all(st['text'] in rich['text'] for st in tasks[0]['statements'])
    else:assert 'data:image/' in rich['html']
    answer(cards.first, tasks[0]); expect(cards.first.locator('.tl-msg')).to_have_text('Верно!')
    answer(cards.nth(1), tasks[1], False); expect(cards.nth(1).locator('.tl-msg')).to_contain_text('Неверно')
    if n == 19:
        expect(cards.nth(1).locator('.stmt.wrong')).not_to_have_count(0)
        expect(cards.nth(1).locator('.stmt.correct')).to_have_count(0)
        cards.nth(1).locator('.tl-choice-change').click()
        answer(cards.nth(1), tasks[1], False)
        expect(cards.nth(1).locator('.tl-msg')).to_have_text('Ответ показан')
        expect(cards.nth(1).locator('.tl-detail')).to_contain_text('Верн')
        cards.nth(2).locator('.stmt').first.click()
        multi=next(i for i,t in enumerate(tasks[:10]) if i>=3 and sum(st['isTrue'] for st in t['statements'])>1)
        answer(cards.nth(multi),tasks[multi]);expect(cards.nth(multi).locator('.tl-msg')).to_have_text('Верно!')
    else:
        answer(cards.nth(1), tasks[1]); expect(cards.nth(1).locator('.tl-msg')).to_have_text('Верно!')
    cards.nth(2).locator('.tl-sol').click(); expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    pager = page.locator('.tl-pager').first
    pager.get_by_label(f'Страница {math.ceil(len(tasks)/10)}', exact=True).click()
    page.get_by_role('button', name='Добавить 10 заданий').click()
    appended = rows(page)
    assert len(appended) == len(tasks)+10 and appended[:len(tasks)] == tasks
    assert all(not t.get('fipi') for t in appended[-10:])
    if n == 19:
        assert all(len(t['statements']) == 5 for t in appended[-10:])
    else:
        assert all(t['genKind'] in {x['genKind'] for x in tasks} for t in appended[-10:])
    pager.get_by_label('Страница 1', exact=True).click()
    expect(cards.first.locator('.tl-msg')).to_have_text('Верно!')
    expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    page.get_by_label('По 15 заданий').click()
    assert rows(page) == appended
    cards.nth(2).locator('.tl-open').click()
    expect(page.locator('.submode-tabs')).to_be_visible()
    expect(page.locator('#showSolutionBtn')).to_be_visible()
    if n == 19:
        expect(page.locator('#stmtList .stmt.picked')).to_have_count(1)
    for width in [1280,390,320]:
        page.set_viewport_size({'width':width,'height':850}); page.wait_for_timeout(100)
        status = page.evaluate('''()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const a=r('.submode-tabs'),b=r('#questionPanel'),c=r('#basketAddBtn'),d=r('#ogePrintAdd');return [Math.abs(a.left-b.left)<1&&Math.abs(a.right-b.right)<1&&a.bottom<=b.top, d.left-c.right>=0&&d.left-c.right<=8&&Math.abs(d.y-c.y)<1,document.documentElement.scrollWidth-innerWidth]}''')
        assert status[:2] == [True, True] and status[2] <= 1,(n,width,status)
    page.set_viewport_size({'width':1280,'height':850})
    page.locator('#tlReturn').click()
    expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    if n == 19: expect(cards.nth(2).locator('.stmt.picked')).to_have_count(1)
    if n!=19:
        cards.nth(3).locator('.tl-open').click()
        for _ in range(2):
            page.locator('#answerInput').fill('999999999');page.locator('#checkAnswerBtn').click()
        page.locator('#tlReturn').click()
        expect(cards.nth(3).locator('.tl-msg')).to_have_text('Ответ показан')
    page.locator('#tlView button').first.click()
    printer=page.get_by_role('button',name='В подборку для печати',exact=True)
    printer.click();printer.click();expect(page.locator('#ogePrintOpen')).to_have_text('Подборка (1)')
    page.locator('#tabExam').click(); assert page.evaluate('curSubMode')=='exam'
    page.locator('#tabLearn').click()
    page.locator('#tlView button').last.click(); assert page.evaluate('curSubMode')=='practice'
    page.locator('#tlView button').first.click();expect(page.locator('#refreshBtn')).to_be_visible()
    expect(page.locator('#comingSoonPanel')).to_be_hidden()
    assert not errors, errors
    page.close()


def board_check(ctx,n,remote=False):
    board,errors=fixture.open_board(ctx)
    name=trainer(n)
    if remote:
        board.evaluate("()=>{boardLink.linkLocalPanel();setTrainersPanel('collapsed');}")
        panel=ctx.new_page();panel.goto(f'{fixture.BASE}/boards-panel.html')
        panel.wait_for_function("()=>document.getElementById('bpStatusText').textContent.includes('Подключено')")
        panel.evaluate(f"()=>__boardPanel.openTrainer('{name}','{name}.html','№{n}')")
        panel.wait_for_function("()=>[...document.querySelectorAll('iframe')].some(f=>f.contentWindow.__trainerList?.panel)")
    else:
        panel=board
        fixture.open_trainer(board,name,name+'.html')
    frame=next(f for f in panel.frames if name+'.html' in f.url)
    select(frame,MODES[n]); tasks=rows(frame)
    cards=frame.locator('.tl-card')
    cards.first.locator('.tl-add').click();board.wait_for_function('()=>B.objects.length===1',timeout=20000)
    result=board.evaluate('()=>{const o=B.objects[0];return {task:o.task,gen:o.gen,sol:!!o.sol,tkey:o.tkey}}')
    assert result['gen']['snap']['curTask']==tasks[0] and result['sol'] and result['task']['hot'],(n,result)
    assert result['tkey']=='fipi:oge:'+tasks[0]['fipi']
    if n==19:
        assert result['task']['kind']=='multi' and result['task']['correct']==[i for i,x in enumerate(tasks[0]['statements']) if x['isTrue']]
        assert len(result['task']['hot']['opts'])==3
    else:
        assert result['task']['kind']=='fields' and float(result['task']['fields'][0]['value'])==tasks[0]['correctValue']
        assert result['gen']['snap']['curMode']==tasks[0]['genKind']
    cards.nth(1).locator('.tl-manual').click()
    board.locator('.bd-ghost-pin').click();board.wait_for_function('()=>B.objects.length===2',timeout=20000)
    assert board.evaluate('()=>B.objects[1].gen.snap.curTask')==tasks[1]
    if not remote:
        cards.nth(2).locator('input[type=checkbox]').check()
        frame.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(len(tasks)/10)}',exact=True).click()
        frame.get_by_role('button',name='Добавить 10 заданий').click()
        newest=rows(frame)[len(tasks)]
        frame.locator(f'.tl-card[data-key="{newest["listId"]}"] input[type=checkbox]').check()
        board.locator('#bdTrainersAddBtn').click();board.wait_for_function('()=>B.objects.length===4',timeout=25000)
        assert board.evaluate('()=>B.objects[3].gen.snap.curTask')==newest
    check_board_errors(n,errors);board.close()
    if remote:panel.close()


def remote_check(ctx,n):
    board_check(ctx,n,True)


def lesson_check(ctx,n):
    errors=[]; name=trainer(n)
    teacher=session.new_page(ctx,errors);teacher.goto(f'{fixture.BASE}/{name}.html');code=session.wait_code(teacher)
    select(teacher,MODES[n]);pupil=session.new_page(ctx,errors);pupil.goto(f'{fixture.BASE}/{name}.html?s={code}');session.wait_code(pupil)
    expect(pupil.locator('.tl-card').first).to_be_visible(timeout=9000)
    assert rows(pupil)==rows(teacher)
    task=rows(pupil)[0];card=pupil.locator('.tl-card').first
    if n==19:
        card.locator('.stmt').first.click()
        expect(teacher.locator('.tl-card').first.locator('.stmt').first).to_have_class('stmt picked',timeout=9000)
        card.locator('.stmt').first.click()
        expect(teacher.locator('.tl-card').first.locator('.stmt').first).to_have_class('stmt',timeout=9000)
    answer(card,task);expect(teacher.locator('.tl-msg').first).to_have_text('Верно!',timeout=9000)
    last=math.ceil(len(rows(teacher))/10)
    teacher.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
    teacher.get_by_role('button',name='Добавить 10 заданий').click()
    expect(pupil.locator('.tl-bar strong')).to_have_text(teacher.locator('.tl-bar strong').inner_text(),timeout=9000)
    assert rows(teacher)==rows(pupil)
    teacher.locator('#tlView button').first.click();teacher.locator('#tabExam').click()
    expect(pupil.locator('#tlList')).to_be_hidden(timeout=9000)
    pupil.wait_for_function("curSubMode==='exam'",timeout=9000)
    assert not errors,errors
    teacher.close();pupil.close()


if __name__=='__main__':
    with fixture.local_server(),sync_playwright() as pw:
        for engine in os.getenv('ENGINES','chromium webkit').split():
            browser=getattr(pw,engine).launch()
            for n in map(int,os.getenv('NUMBERS','15 16 17 18 19').split()):
                for check in [list_check,all_types,board_check,remote_check,lesson_check]:
                    if os.getenv('CHECK') and check.__name__!=os.getenv('CHECK'):continue
                    if check==all_types and n not in [15,19]:continue
                    if check==lesson_check and n not in [15,18,19]:continue
                    context=browser.new_context();context.set_default_timeout(10000);context.route('https://**/*',lambda route:route.abort())
                    check(context,n);context.close();print(engine,n,check.__name__,'OK',flush=True)
            browser.close()
