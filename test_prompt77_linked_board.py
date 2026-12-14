"""Задача 77: комплект ФИПИ из открытого №3 и действия на доске.

Запуск: ~/.venvs/trainers/bin/python test_prompt77_linked_board.py
"""
import json
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T

T.PORT = 9137
T.BASE = f'http://127.0.0.1:{T.PORT}'
FRAME = T.FRAME


def run():
    with T.local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': 1440, 'height': 950})
        page, errors = T.open_board(ctx)
        T.open_panel(page)
        T.open_trainer(page, 'oge1_5', 'oge1_5.html')
        frame = page.frame_locator('#bdTrainersIframe')
        frame.locator('.mode-card[data-id="tire_fipi"]').click()
        page.evaluate(f"() => {FRAME}.contentWindow.eval(\"selectStory(OgeStories.forSet(currentStory().set).findIndex(s => s.complete))\")")
        frame.locator('#nextTaskBtn').click()
        frame.locator('#nextTaskBtn').click()
        page.wait_for_timeout(300)
        ids = page.evaluate(f"() => {FRAME}.contentWindow.eval('currentStory().ids')")
        assert len(ids) == 5 and all(ids), ids
        before = page.evaluate(f"() => {FRAME}.contentWindow.eval('curTask.fipi')")
        assert before == ids[2], (before, ids)
        T.add_to_board(page)
        single = T.obj(page)
        assert single.get('task', {}).get('hot'), 'одиночная карточка без ответа'
        print('[OK] открытый №3 добавлен поштучно и содержит поля ответа', flush=True)
        single_sel = f'.bd-task[data-id="{single["id"]}"]'
        page.wait_for_selector(single_sel + ' .bd-story-toggle', state='attached', timeout=15000)
        page.evaluate('(s) => document.querySelector(s + " .bd-story-toggle").click()', single_sel)
        page.wait_for_function('(s) => {const e=document.querySelector(s + " .bd-story-panel"); return e && !e.hidden && e.textContent.trim().length > 30}', arg=single_sel, timeout=30000)
        text = page.locator(single_sel + ' .bd-story-panel').inner_text()
        page.keyboard.press('Escape')
        page.wait_for_function('(s) => document.querySelector(s + " .bd-story-panel").hidden', arg=single_sel)
        print('[OK] теория одиночной карточки открывается и закрывается по Esc', flush=True)
        btn = page.locator('[data-linked-set-add]')
        if btn.count() == 0:
            btn = frame.locator('[data-linked-set-add]')
        btn.wait_for(state='visible', timeout=15000)
        page.evaluate("() => {window.__savedLinkedItems = ttLinkedItems; ttLinkedItems = async () => { throw Error('Проверочный сбой подготовки'); };}")
        btn.click()
        page.wait_for_function("() => !document.querySelector('[data-linked-set-add]').disabled")
        assert page.evaluate('() => getCurrentBoard().objects.length') == 1
        assert 'Проверочный сбой подготовки' in page.locator('body').inner_text()
        page.evaluate('() => {ttLinkedItems = window.__savedLinkedItems;}')
        print('[OK] сбой подготовки оставляет доску без частичной вставки', flush=True)
        btn.click()
        page.wait_for_function('() => getCurrentBoard().objects.length === 6', timeout=90000)
        objects = page.evaluate('() => getCurrentBoard().objects')
        group = objects[1:]
        assert [o.get('variantNumber') for o in group] == [1, 2, 3, 4, 5]
        assert all(o.get('task', {}).get('hot') for o in group)
        assert len({o.get('variantBatch') for o in group}) == 1
        assert [o.get('variantSource', {}).get('id') for o in group] == ['fipi:' + x for x in ids], (ids, [o.get('variantSource') for o in group])
        assert len({json.dumps(o['variantSource']['story'], sort_keys=True) for o in group}) == 1
        for o in group:
            sel = f'.bd-task[data-id="{o["id"]}"]'
            page.evaluate('(id) => {const o=getCurrentBoard().objects.find(x=>x.id===id); revealWorldRect({x:o.points[0].x,y:o.points[0].y,w:o.w,h:o.h})}', o['id'])
            page.wait_for_selector(sel + ' .bd-story-toggle', state='attached')
            page.evaluate('(s) => document.querySelector(s + " .bd-story-toggle").click()', sel)
            page.wait_for_function('(s) => {const e=document.querySelector(s + " .bd-story-panel"); return e && !e.hidden && e.textContent.trim().length > 30}', arg=sel, timeout=30000)
            assert text == page.locator(sel + ' .bd-story-panel').inner_text()
            page.evaluate('(s) => document.querySelector(s + " .bd-story-close").click()', sel)
            page.wait_for_function('(s) => document.querySelector(s + " .bd-story-panel").hidden', arg=sel)
        print('[OK] номера и источники совпадают с комплектом, теория общая', flush=True)
        print('[OK] пакет: пять интерактивных карточек по порядку, единый batch', flush=True)
        page.evaluate('() => doUndo()')
        page.wait_for_function('() => getCurrentBoard().objects.length === 1', timeout=5000)
        print('[OK] одна отмена убрала пакет после закрытия теории', flush=True)
        page.evaluate('(id) => {const o=getCurrentBoard().objects.find(x=>x.id===id); revealWorldRect({x:o.points[0].x,y:o.points[0].y,w:o.w,h:o.h})}', single['id'])
        alt = T.more(page, single, dir_key='down')
        assert alt.get('task', {}).get('hot')
        assert alt.get('variantSource', {}).get('id') != single.get('variantSource', {}).get('id'), (single, alt)
        assert alt.get('variantSource', {}).get('story')
        print('[OK] плюс добавляет другой вопрос с ответом и собственным материалом', flush=True)
        sel = f'.bd-task[data-id="{alt["id"]}"]'
        correct = alt['task']['fields'][0]['value']
        page.fill(sel + ' .bd-task-in', str(correct).replace('.', ','))
        page.click(sel + ' .bd-task-btn')
        page.wait_for_function('(id) => getCurrentBoard().objects.find(o=>o.id===id).task.st?.res === "ok"', arg=alt['id'], timeout=5000)
        print('[OK] правильный ответ альтернативы проверяется', flush=True)
        order = page.evaluate("""([original, solved]) => {
          const board = getCurrentBoard();
          const priority = plusPriority(board);
          const fresh = 'fipi:oge:NEWTEST';
          return priority.linked([solved, original, fresh], key => key);
        }""", [single['tkey'], alt['tkey']])
        assert order == ['fipi:oge:NEWTEST', single['tkey'], alt['tkey']], order
        print('[OK] среди связанных вопросов первыми идут новые, затем нерешённые и решённые', flush=True)
        assert not errors, errors[:5]
        browser.close()


if __name__ == '__main__':
    run()
