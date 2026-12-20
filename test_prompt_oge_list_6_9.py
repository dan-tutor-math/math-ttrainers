"""Родной список ОГЭ №6–9 и №11–14: общая пагинация и точные экземпляры на доске."""
import os
import math
from playwright.sync_api import sync_playwright, expect
import test_prompt66_board_live_tasks as fixture
import test_prompt54_trainer_sync_and_cards as session

fixture.PORT = int(os.getenv('LIST_PORT','18746'))
fixture.BASE = f'http://127.0.0.1:{fixture.PORT}'
NUMBERS = [6, 7, 8, 9, 11, 12, 13, 14]


def select_type(page, n):
    groups = page.evaluate('()=>__trainerCatalog.list()')
    m = max((x for x in groups if x['hasGen']), key=lambda x:len(x['fipi']))
    page.locator(f'.mode-card[data-id="{m["id"]}"]').click()
    page.locator('#tlView button').last.click()
    page.locator('.tl-pager').first.get_by_label('Страница 1',exact=True).click()
    expect(page.locator('.tl-card')).to_have_count(min(10,len(m['fipi']) or 10))
    assert page.evaluate('()=>__trainerList.rows().slice(0,'+str(len(m['fipi']))+').map(r=>r.id)')==m['fipi']
    return m


def answer(frame, n, card, task, correct=True):
    if task.get('options'):
        idx=task['correctIndex'] if correct else (task['correctIndex']+1)%len(task['options'])
        card.locator(f'.tl-options button[data-i="{idx}"]').click()
    else:
        value=task['correctValue'] if correct else float(task['correctValue'])+9999
        card.locator('.tl-input').fill(str(value).replace('.',','))
        card.locator('.tl-check').click()


def list_check(context,n):
    page=context.new_page();page.set_viewport_size({'width':1280,'height':850});errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)));page.goto(f'{fixture.BASE}/oge{n}.html')
    m=select_type(page,n);bank=m['fipi'];initial_ids=page.evaluate('()=>__trainerList.rows().map(r=>r.id)');cards=page.locator('.tl-card');pgr=page.locator('.tl-pager').first
    expect(page.locator('.submode-tabs')).to_be_hidden()
    assert page.evaluate('curSubMode')=='practice'
    expect(page.locator('#addRail:visible')).to_have_count(0)
    for width in [1440,1024,895,820,650,450,390,375,320]:
        page.set_viewport_size({'width':width,'height':850})
        page.wait_for_timeout(100)
        boxes=page.evaluate('''()=>{
            const all=[...document.querySelectorAll('.tl-pager .tl-btn,.tl-sizes .tl-btn')].map(e=>e.getBoundingClientRect());
            const buttons=[...document.querySelectorAll('.task-head button,.tl-bar strong')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
            return [all.every(r=>Math.abs(r.width-r.height)<1),buttons.every((a,i)=>buttons.slice(i+1).every(b=>a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right)),document.documentElement.scrollWidth-innerWidth];
        }''')
        assert boxes[0] and boxes[1] and boxes[2]<=1,(n,width,boxes)
    for theme,accent in [('dark','rus'),('light','custom'),('light','math')]:
        page.evaluate("([t,c])=>{document.documentElement.dataset.theme=t; MathhAccent.preview({id:c,color:'#86267a'})}",[theme,accent])
        assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1')
    page.set_viewport_size({'width':1280,'height':850})
    task=page.evaluate('()=>__trainerList.visible()[0].task')
    cards.first.get_by_role('button',name='В подборку',exact=True).click()
    expect(cards.first.get_by_role('button',name='Добавлено ✓',exact=True)).to_be_visible()
    assert page.evaluate('()=>!!Basket.all().at(-1)?.text')
    answer(page,n,cards.first,task)
    expect(cards.first.locator('.tl-msg')).to_have_text('Верно!')
    second=cards.nth(1);t2=page.evaluate('()=>__trainerList.visible()[1].task')
    answer(page,n,second,t2,False)
    expect(second.locator('.tl-msg')).to_contain_text('Неверно')
    if t2.get('options'):
        expect(second.locator('.tl-choice-change')).to_be_visible()
        second.locator('.tl-choice-change').click()
    answer(page,n,second,t2)
    expect(second.locator('.tl-msg')).to_have_text('Верно!')
    cards.nth(2).locator('.tl-sol').click()
    expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    # Проверяем выбранный код, количество добавленных экземпляров и возврат к банку.
    page_count=math.ceil(len(initial_ids)/10)
    pgr.get_by_label(f'Страница {page_count}',exact=True).click()
    page.get_by_role('button',name='Добавить 10 заданий').click()
    assert page.evaluate('()=>__trainerList.rows().length')==len(initial_ids)+10
    ids=page.evaluate('()=>__trainerList.rows().map(r=>r.id)');assert ids[:len(initial_ids)]==initial_ids and ids[:len(bank)]==bank
    pgr.get_by_label('Страница 1',exact=True).click()
    expect(cards.first.locator('.tl-msg')).to_have_text('Верно!')
    expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    page.get_by_label('По 15 заданий').click()
    assert page.evaluate('()=>__trainerList.rows().map(r=>r.id)')==ids
    # На отдельной карточке открывается классический интерфейс и возвращается разбор.
    row=cards.nth(2);row.locator('.tl-open').click()
    expect(page.locator('.submode-tabs')).to_be_visible()
    expect(page.locator('#showSolutionBtn')).to_be_visible()
    expect(page.locator('#tlReturn')).to_be_visible()
    printer=page.get_by_role('button',name='В подборку для печати',exact=True)
    expect(printer).to_be_visible();expect(printer.locator('svg')).to_have_count(1)
    printer.click();printer.click()
    expect(page.locator('#ogePrintOpen')).to_have_text('Подборка (1)')
    page.locator('#basketAddBtn').click()
    assert page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('mathh:oge-print:v1:')).length")==1
    for width in [1280,390,320]:
        page.set_viewport_size({'width':width,'height':850});page.wait_for_timeout(100)
        metrics=page.evaluate('''()=>{
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const a=rect('#prevTypeBtn'),b=rect('#nextTypeBtn');
            const buttons=[...document.querySelectorAll('.task-head button')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
            const modes=rect('.submode-tabs'),card=rect('#questionPanel');
            const fullWidth=Math.abs(modes.left-card.left)<1 && Math.abs(modes.right-card.right)<1 && modes.bottom<=card.top;
            const basket=rect('#basketAddBtn'),print=rect('#ogePrintAdd');
            const adjacent=print.left-basket.right>=0 && print.left-basket.right<=8 && Math.abs(print.y-basket.y)<1;
            return [Math.abs(a.y-b.y)<1,buttons.every((a,i)=>buttons.slice(i+1).every(b=>a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right)),document.documentElement.scrollWidth-innerWidth,fullWidth,adjacent];
        }''')
        assert metrics[0] and metrics[1] and metrics[2]<=1 and metrics[3] and metrics[4],(n,width,metrics)
    page.set_viewport_size({'width':1280,'height':850})
    page.locator('#tlReturn').click()
    expect(row.locator('.tl-detail')).to_be_visible()
    page.locator('#tlView button').first.click();expect(page.locator('.submode-tabs')).to_be_visible()
    page.locator('#tabExam').click();assert page.evaluate('curSubMode')=='exam'
    page.locator('#tlView button').last.click();expect(page.locator('.submode-tabs')).to_be_hidden()
    assert page.evaluate('curSubMode')=='practice'
    assert not errors, (n,errors)
    page.close()


def all_types(context,n):
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'{fixture.BASE}/oge{n}.html')
    groups=page.evaluate('()=>__trainerCatalog.list()')
    for m in groups:
        page.locator(f'.mode-card[data-id="{m["id"]}"]').click()
        page.locator('#tlView button').last.click()
        expect(page.locator('.tl-card').first).to_be_visible()
        ids=page.evaluate('()=>__trainerList.rows().map(r=>r.id)')
        assert ids[:len(m['fipi'])]==m['fipi'],(n,m['id'],ids)
        if not m['fipi'] and m['hasGen']:assert len(ids)==10,(n,m['id'],ids)
        if not m['hasGen']:
            page.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(len(ids)/10)}',exact=True).click()
            expect(page.locator('.tl-more')).to_have_count(0)
        page.locator('#cornerTypesBtn').click();expect(page.locator('#tlList')).to_be_hidden()
    assert not errors,(n,errors);page.close()
    print(n,'типы',len(groups),'банк',sum(len(m['fipi']) for m in groups),flush=True)


def check_board_errors(n,errors):
    # WebKit может сообщить об отменённом запросе к realtime: стенд намеренно без сети.
    app_errors=[e for e in errors if not ('.supabase.co/' in e and 'access control checks' in e)]
    assert not app_errors,(n,app_errors)


def board_check(context,n):
    page,errors=fixture.open_board(context)
    fixture.open_trainer(page,f'oge{n}',f'oge{n}.html')
    frame=next(f for f in page.frames if f'oge{n}.html' in f.url)
    m=select_type(frame,n);initial=frame.evaluate('()=>__trainerList.rows().map(r=>r.task)');cards=frame.locator('.tl-card')
    cards.first.locator('.tl-add').click();page.wait_for_function('()=>B.objects.length===1 && !trainersAddBtn.disabled',timeout=20000)
    result=page.evaluate('()=>{const o=B.objects[0];return [o.tkey,o.gen.snap.curTask.fipi||null,o.gen.snap.curTask.prompt,o.task.kind,!!o.task.hot,!!o.sol]}')
    if initial[0].get('fipi'):assert result[0]=='fipi:oge:'+initial[0]['fipi'],(n,result)
    assert result[1:]==[initial[0].get('fipi'),initial[0]['prompt'],'choice' if initial[0].get('options') else 'fields',True,True],(n,result)
    live=page.evaluate('()=>B.objects[0].task')
    if initial[0].get('options'):
        assert live['correct']==initial[0]['correctIndex'] and len(live['hot']['opts'])==len(initial[0]['options']), (n,live)
    else:
        assert float(live['fields'][0]['value'])==float(initial[0]['correctValue']) and len(live['hot']['fields'])==1,(n,live)
    cards.nth(1).locator('input[type=checkbox]').check()
    frame.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(len(initial)/10)}',exact=True).click()
    frame.get_by_role('button',name='Добавить 10 заданий').click()
    # Выбранная строка и новый экземпляр переносятся одной операцией.
    new_id=frame.evaluate('()=>__trainerList.rows()['+str(len(initial))+'].id')
    frame.locator(f'.tl-card[data-key="{new_id}"] input[type=checkbox]').check()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text('(2)')
    page.locator('#bdTrainersAddBtn').click();page.wait_for_function('()=>B.objects.length===3 && !trainersAddBtn.disabled',timeout=25000)
    want=frame.evaluate('()=>__trainerList.rows().find(r=>r.id==='+repr(new_id)+').task.prompt')
    assert page.evaluate('()=>B.objects[2].gen.snap.curTask.prompt')==want
    check_board_errors(n,errors);page.close()


def remote_check(context,n):
    board,errors=fixture.open_board(context);board.evaluate("()=>{boardLink.linkLocalPanel();setTrainersPanel('collapsed');}")
    page=context.new_page();page.goto(f'{fixture.BASE}/boards-panel.html');page.wait_for_function("()=>document.getElementById('bpStatusText').textContent.includes('Подключено')")
    page.evaluate(f"()=>__boardPanel.openTrainer('oge{n}','oge{n}.html','№{n}')")
    page.wait_for_function("()=>[...document.querySelectorAll('iframe')].some(f=>f.contentWindow.__trainerList?.panel)")
    frame=next(f for f in page.frames if f'oge{n}.html' in f.url);select_type(frame,n)
    want=frame.evaluate('()=>__trainerList.rows()[0].task')
    frame.locator('.tl-card').first.locator('.tl-add').click();board.wait_for_function('()=>B.objects.length===1',timeout=20000)
    assert board.evaluate('()=>B.objects[0].gen.snap.curTask.prompt')==want['prompt']
    assert board.evaluate('()=>B.objects[0].gen.snap.curTask.fipi||null')==want.get('fipi')
    second=frame.evaluate('()=>__trainerList.rows()[1].task')
    frame.locator('.tl-card').nth(1).locator('.tl-manual').click()
    board.locator('.bd-ghost-pin').click()
    board.wait_for_function('()=>B.objects.length===2',timeout=20000)
    assert board.evaluate('()=>B.objects[1].gen.snap.curTask.prompt')==second['prompt']
    check_board_errors(n,errors);board.close();page.close()


def lesson_check(context,n):
    errors=[];teacher=session.new_page(context,errors);teacher.goto(f'{fixture.BASE}/oge{n}.html');code=session.wait_code(teacher)
    m=select_type(teacher,n);pupil=session.new_page(context,errors);pupil.goto(f'{fixture.BASE}/oge{n}.html?s={code}');session.wait_code(pupil)
    expect(pupil.locator('.tl-card').first).to_be_visible(timeout=9000)
    task=pupil.evaluate('()=>__trainerList.visible()[0].task');answer(pupil,n,pupil.locator('.tl-card').first,task)
    expect(teacher.locator('.tl-msg').first).to_have_text('Верно!',timeout=9000)
    last=teacher.evaluate('()=>Math.ceil(__trainerList.rows().length/10)')
    teacher.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
    teacher.get_by_role('button',name='Добавить 10 заданий').click()
    expect(pupil.locator('.tl-bar strong')).to_have_text(teacher.locator('.tl-bar strong').inner_text(),timeout=9000)
    assert pupil.locator('.tl-card .prompt').all_text_contents()==teacher.locator('.tl-card .prompt').all_text_contents()
    teacher.locator('#tlView button').first.click();teacher.locator('#tabExam').click()
    expect(pupil.locator('#tlList')).to_be_hidden(timeout=9000)
    pupil.wait_for_function("curSubMode==='exam'",timeout=9000)
    assert not errors,(n,errors);teacher.close();pupil.close()


if __name__=='__main__':
    with fixture.local_server(),sync_playwright() as pw:
        for engine in os.getenv('ENGINES','chromium webkit').split():
            browser=getattr(pw,engine).launch()
            for n in map(int,os.getenv('NUMBERS',' '.join(map(str,NUMBERS))).split()):
                for check in [list_check,all_types,board_check,remote_check,lesson_check]:
                    if os.getenv('CHECK') and check.__name__!=os.getenv('CHECK'): continue
                    context=browser.new_context();context.set_default_timeout(10000);context.route('https://**/*',lambda route:route.abort())
                    check(context,n);context.close();print(engine,n,check.__name__,'OK',flush=True)
            browser.close()
