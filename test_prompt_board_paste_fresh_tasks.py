"""Копирование заданий на другую доску во время урока.

Запуск: python3 test_prompt_board_paste_fresh_tasks.py
Сеть Supabase здесь заглушена; совместный режим нужно проверить на сайте.
"""
import json

from playwright.sync_api import expect, sync_playwright

from test_prompt11_shared_screen import participant, wait_stage
from test_prompt14_keypad_everywhere import local_server, url_of
from test_prompt54_trainer_sync_and_cards import FAKE_LIB
from test_prompt_b1_student_memory import FAKE_SB_JS, STATE, VANYA, fresh_db, new_context
from test_prompt_lesson_reports import report_panel, start
from test_prompt_paste_hand_view import BOOT_JS, SEED_JS, back, lite, open_b


# Объединяем существующие заглушки: канал сцены и хранилище отчёта.
SUPABASE = FAKE_SB_JS + "\nconst createReportClient = window.supabase.createClient;\n" + FAKE_LIB + """
const createStageClient = window.supabase.createClient;
window.supabase.createClient = () => {
    const report = createReportClient();
    const stage = createStageClient();
    return {
        ...report,
        channel: stage.channel,
        removeChannel: stage.removeChannel,
        from(table){ return table === 'trainer_sessions' ? stage.from(table) : report.from(table); }
    };
};
"""


def task_ui(page, object_id):
    return page.locator(f'.bd-task[data-id="{object_id}"]')


def run(browser):
    STATE['db'] = json.dumps(fresh_db())
    ctx = new_context(browser, bind='browser')
    page = participant(ctx, 'T', 1400, 900)
    page.route('**/supabase-js.umd.js', lambda route: route.fulfill(
        content_type='application/javascript', body=SUPABASE))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url_of('boards.html'))
    page.evaluate(SEED_JS, [[lite('bA', 'Урок'), lite('bB', 'Урок')],
                            {bid: {'objects': [], 'imageLib': []} for bid in ('bA', 'bB')}])
    # WebKit отменяет незавершённый импорт при немедленном переходе в сессию.
    page.evaluate("async()=>{await window.boardsBootReady; await import('./astra/connect.js');}")
    page.goto(url_of('boards.html?tsnew=QZXYABCD'))
    page.wait_for_function('() => window.TrainerSession?.getCode()')
    page.evaluate(BOOT_JS)
    page.wait_for_function('() => window.getDB().boards.length === 2')
    open_b(page, 'bA')
    page.evaluate('''() => {
      const cv = document.createElement('canvas'); cv.width=270; cv.height=100;
      cv.getContext('2d').fillText('Условие задания', 10, 20);
      const src = cv.toDataURL();
      B.objects = ['correct','wrong','draft'].map((id,i) => {
        const task = {kind:'fields', fields:[{id:'ans',type:'num',value:String(i+2)}],
          hot:{w:270,fields:[{x:0.1,y:0.5,w:0.4,h:0.3}],check:{x:0.6,y:0.5,w:0.3,h:0.3}}};
        if(i<2) task.st = {res:i?'bad':'ok',vals:{ans:i?'9':'2'},marks:{ans:!i},tries:1};
        return {id,type:'image',tkey:'gen:oge'+(i+6)+':test',task,src,locked:true,
          sol:{open:true,src,hot:{x:0,y:0.8,w:1,h:0.2},css:{w:270,h:100}},
          points:[{x:200+i*290,y:250}],w:270,h:100};
      });
      taskDrafts.set('draft',{vals:{ans:'13'},picks:null});
      Object.assign(cam,{x:100,y:100,zoom:1}); saveDB(); scheduleRedraw();
      selectedId=null; multiSelectIds=['correct','wrong','draft']; updateContextMenu();
    }''')
    expect(task_ui(page, 'draft').locator('.bd-task-in')).to_have_value('13')
    original = page.evaluate('() => JSON.parse(JSON.stringify(B.objects))')
    # Вставка должна работать через штатные команды доски.
    page.locator('#bdCtxMenu [data-act="copy"]').dispatch_event('click')
    assert page.evaluate('() => clipboardObjs.length') == 3
    page.wait_for_function("async () => (await idbGet(CLIP_KEY))?.boardId === 'bA'")
    back(page)
    open_b(page, 'bB')
    start(page, VANYA)
    assert page.evaluate('() => StudentMemory.reportContext().studentId') == VANYA
    student = participant(ctx, 'S', 1040, 700)
    student.on('pageerror', lambda e: errors.append(str(e)))
    code = page.evaluate('() => TrainerSession.getCode()')
    student.goto(url_of('boards.html?s=' + code))
    viewer = wait_stage(student)
    viewer.wait_for_function("() => getCurrentBoard()?.name === 'Урок' && boardActive")
    expect(viewer.locator('.bd-task')).to_have_count(0)
    page.locator('#railPaste').click()
    page.wait_for_function('() => B.objects.length === 3')
    copies = page.evaluate('() => JSON.parse(JSON.stringify(B.objects))')
    assert len({o['id'] for o in copies}) == 3
    assert not ({o['id'] for o in copies} & {o['id'] for o in original})
    for axis in ('x', 'y'):
        shift = copies[0]['points'][0][axis] - original[0]['points'][0][axis]
        assert all(abs(copy['points'][0][axis] - src['points'][0][axis] - shift) < 0.001
                   for src, copy in zip(original, copies))
    for src, copy in zip(original, copies):
        assert copy['src'] == src['src'] and copy['tkey'] == src['tkey']
        assert copy['task']['fields'] == src['task']['fields']
        assert copy['task']['hot'] == src['task']['hot']
        assert not copy['task'].get('st'), copy
        assert not copy['sol'].get('open'), copy
        assert copy['sol']['src'] == src['sol']['src']
    for o in copies:
        for participant_page in (page, viewer):
            field = task_ui(participant_page, o['id']).locator('.bd-task-in')
            expect(field).to_have_value('')
            expect(task_ui(participant_page, o['id']).locator('.bd-task-in.good, .bd-task-in.bad')).to_have_count(0)

    report_button = page.locator('#smBar [data-sm="report"]')
    report_button.click()
    report = report_panel(page)
    numbers = report.locator('.lr-bank-numbers')
    expect(numbers).to_have_text('Без верного ответа · ОГЭ №6, 7, 8')
    report.get_by_role('button', name='Закрыть', exact=True).click()

    first = copies[0]['id']
    task_ui(page, first).locator('.bd-task-in').fill('2')
    task_ui(page, first).locator('.bd-task-btn').click()
    expect(task_ui(viewer, first).locator('.bd-task-in.good')).to_have_value('2')
    report_button.click()
    expect(numbers.locator('div')).to_have_text(['Решены · ОГЭ №6', 'Без верного ответа · ОГЭ №7, 8'])
    report.get_by_role('button', name='Закрыть', exact=True).click()
    back(page)
    open_b(page, 'bA')
    assert page.evaluate('() => JSON.parse(JSON.stringify(B.objects))') == original
    expect(task_ui(page, 'correct').locator('.bd-task-in')).to_have_value('2')
    expect(task_ui(page, 'wrong').locator('.bd-task-in')).to_have_value('9')
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    with local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                run(browser)
            print(engine.name, '— готово', flush=True)
