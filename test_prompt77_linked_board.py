"""Задача 77: комплект ФИПИ из открытого №3 и действия на доске.

Запуск: ~/.venvs/trainers/bin/python test_prompt77_linked_board.py
"""
import json
import os
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T

T.PORT = 9137
T.BASE = f'http://127.0.0.1:{T.PORT}'
FRAME = T.FRAME
OBSERVER_NOTICE = 'ResizeObserver loop completed with undelivered notifications.'


def check_errors(browser, errors):
    # Это сообщение воспроизводится в WebKit на исходном выпуске 84.
    unexpected = [e for e in errors if not (browser.browser_type.name == 'webkit' and e == OBSERVER_NOTICE)]
    assert not unexpected, unexpected[:5]


def check_story_anchor(page, task_id):
    root = page.locator(f'.bd-task[data-id="{task_id}"]')
    panel = root.locator('.bd-story-panel')
    button = root.locator('.bd-story-toggle')
    page.evaluate("""id => {
      setTrainersPanel('closed');
      const task = taskObjById(id);
      task.points[0] = {x: 1000, y: 1200};
      setZoom(1, 1000, 1200, 190, 100);
    }""", task_id)
    button.click()
    panel.wait_for()
    card_before, before = root.bounding_box(), panel.bounding_box()
    assert abs(before['x'] - card_before['x']) < 1 and abs(before['width'] - card_before['width']) < 1
    assert before['y'] > card_before['y'] + card_before['height'], (card_before, before)

    page.evaluate('setZoom(1, 1000, 1200, 290, 170)')
    page.wait_for_function("id => parseFloat(taskEls.get(id).root.style.left) === 290", arg=task_id)
    after = panel.bounding_box()
    assert abs(after['x'] - before['x'] - 100) < 1 and abs(after['y'] - before['y'] - 70) < 1
    page.evaluate('setZoom(.75, 1000, 1200, 290, 170)')
    page.wait_for_function("id => Math.abs(parseFloat(taskEls.get(id).root.style.width) - taskObjById(id).w * .75) < 1", arg=task_id)
    scaled = panel.bounding_box()
    assert abs(scaled['width'] - before['width'] * .75) < 1
    page.keyboard.press('Escape')
    panel.wait_for(state='hidden')

    page.evaluate('setZoom(1, 1000, 1200, 190, cssH - 120)')
    button.click()
    panel.wait_for()
    card, above = root.bounding_box(), panel.bounding_box()
    assert abs(above['x'] - card['x']) < 1 and above['y'] + above['height'] < card['y']
    panel.locator('.bd-story-close').click()
    panel.wait_for(state='hidden')
    print('[OK] теория следует за карточкой при панорамировании и масштабе, у нижнего края открывается сверху', flush=True)


CARD_APPEARANCE = """root => {
  const pick = (el, keys) => Object.fromEntries(keys.map(key => [key, getComputedStyle(el)[key]]));
  const note = root.querySelector('.source-note');
  const row = root.querySelector('.input-answer-row');
  return {
    panel: pick(root, ['borderTopLeftRadius', 'paddingLeft', 'paddingRight', 'paddingBottom']),
    prompt: pick(root.querySelector('.prompt'), ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'marginBottom']),
    input: pick(row.querySelector('.answer-input'), ['width', 'borderTopLeftRadius', 'fontFamily', 'fontSize', 'paddingLeft']),
    button: pick(row.querySelector('.check-btn'), ['borderTopLeftRadius', 'fontFamily', 'fontSize', 'fontWeight', 'paddingLeft']),
    answerX: [...row.querySelectorAll('input, button')].map(el => el.getBoundingClientRect().left - root.getBoundingClientRect().left),
    source: note.textContent,
    noteAfterAnswer: row.nextElementSibling === note || row.nextElementSibling?.nextElementSibling === note
  };
}"""


def check_flat_group(browser):
    with browser.new_context() as ctx:
        page, errors = T.open_board(ctx)
        T.open_panel(page)
        T.open_trainer(page, 'oge1_5', 'oge1_5.html')
        frame = page.frame_locator('#bdTrainersIframe')
        frame.locator('.mode-card[data-id="flat_fipi"]').click()
        page.evaluate(f"() => {FRAME}.contentWindow.eval(\"selectStory(OgeStories.forSet('flat_fipi').findIndex(s => s.ids[2] === '07B5C9'))\")")
        frame.locator('#nextTaskBtn').click()
        frame.locator('#nextTaskBtn').click()
        ids = page.evaluate(f"() => {FRAME}.contentWindow.eval('currentStory().ids')")
        trainer_look = frame.locator('#questionPanel').evaluate(CARD_APPEARANCE)
        page.evaluate("""appearance => {
          window.__linkedLayouts = {};
          const layout = eval('(' + appearance + ')');
          const capture = captureTrainerNode;
          captureTrainerNode = (node, task, options) => {
            const card = node.querySelector('.cr[data-card]');
            if (card) {
              const right = node.getBoundingClientRect().right;
              window.__linkedLayouts[card.dataset.card] = {
                images: [...card.querySelectorAll('img')].map(img => img.src),
                appearance: layout(node),
                numberAtStart: card.querySelector('.cr-num')?.parentElement.textContent.trim(),
                tables: [...card.querySelectorAll('table')].map(table => ({
                  rows: table.rows.length, cols: table.rows[0].cells.length,
                  priceLines: [...table.querySelectorAll('td')].filter(cell => cell.textContent === '28 000').map(cell => {
                    const text = document.createRange();
                    text.selectNodeContents(cell);
                    return text.getClientRects().length;
                  }),
                  fits: table.getBoundingClientRect().right <= right &&
                    [...table.querySelectorAll('td,th')].every(cell => cell.scrollWidth <= cell.clientWidth + 2)
                }))
              };
            }
            return capture(node, task, options);
          };
        }""", CARD_APPEARANCE)
        T.add_to_board(page)
        page.click('#bdTrainersManualBtn')
        page.locator('.bd-ghost-pin').click()
        page.wait_for_function('B.objects.length === 2')
        add_set = page.locator('[data-linked-set-add]')
        add_set.wait_for(timeout=15000)
        add_set.press('Enter')
        page.wait_for_function('() => getCurrentBoard().objects.length === 7', timeout=90000)
        assert page.evaluate('''() => {
          const copies = B.objects.filter(o => o.tkey === 'fipi:oge:07B5C9');
          return copies.length === 3 && copies.every(o => o.src === copies[0].src &&
            JSON.stringify(o.task.hot) === JSON.stringify(copies[0].task.hot));
        }'''), '№3 получил разные снимки при одиночной, ручной и пакетной вставке'
        layouts = page.evaluate('window.__linkedLayouts')
        assert layouts['fipi:07B5C9']['appearance'] == trainer_look, (layouts['fipi:07B5C9']['appearance'], trainer_look)
        assert layouts['fipi:07B5C9']['numberAtStart'].startswith('3.\u00a0Найдите площадь спальни.')
        assert all(not layout['images'] for layout in layouts.values()), layouts
        assert layouts['fipi:' + ids[4]]['tables'] == [{'rows': 11, 'cols': 7, 'priceLines': [1, 1], 'fits': True}], layouts
        assert frame.locator('#questionPromptText img').count() == 0
        print('[OK] общий план только в теории, все семь столбцов №5 помещаются', flush=True)
        card = page.evaluate('getCurrentBoard().objects.find(o => o.variantNumber === 3).id')
        root = page.locator(f'.bd-task[data-id="{card}"]')
        page.evaluate("""id => {
          const o = taskObjById(id);
          revealWorldRect({...o.points[0], w:o.w, h:o.h}, false);
        }""", card)
        toggle = root.locator('.bd-story-toggle')
        toggle.wait_for(state='attached')
        toggle.evaluate('(button) => button.click()')
        box, button = root.bounding_box(), toggle.bounding_box()
        left = button['x'] - box['x']
        right = box['x'] + box['width'] - button['x'] - button['width']
        assert abs(left - right) < 1, (left, right)
        radius = page.evaluate('id => taskObjById(id).card.r * taskObjById(id).css.w', card)
        assert abs(radius - float(trainer_look['panel']['borderTopLeftRadius'].removesuffix('px'))) < .02
        theory = root.locator('.bd-story-panel')
        theory.wait_for()
        assert 'На рисунке изображён план двухкомнатной квартиры' in theory.inner_text()
        assert theory.locator('img[src*="s_flat_1"]').count() == 1
        page.keyboard.press('Escape')
        page.click('#bdTrainersClose')
        page.wait_for_function('taskFollowFrame===0')
        page.evaluate("""() => {
          const direct = B.objects[1], bundled = B.objects.find(o => o.variantNumber === 3);
          for (const o of B.objects) o.points[0] = {x: 4000, y: 1200};
          direct.w = bundled.w; direct.h = bundled.h;
          const k = 420 / bundled.w;
          direct.points[0] = {x: 1200, y: 900};
          bundled.points[0] = {x: 1200 + 445/k, y: 900};
          setZoom(k, 1200, 900, 175, 155);
        }""")
        for mode, accent in [('light', {'id': 'math'}), ('dark', {'id': 'rus'}),
                             ('light', {'id': 'custom', 'color': '#7956ae'})]:
            colors, surface = page.evaluate("""async ([mode, accent]) => {
              document.documentElement.dataset.taskTheme = mode;
              document.documentElement.dataset.theme = mode;
              MathhAccent.preview(accent);
              refreshBoardColors();
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              const scale = canvas.width / canvas.getBoundingClientRect().width;
              const ctx = canvas.getContext('2d');
              const colors = [B.objects[1], B.objects.find(o => o.variantNumber === 3)].map(o => {
                const p = worldToScreen(o.points[0]);
                return Array.from(ctx.getImageData(Math.round((p.x+285)*scale), Math.round((p.y+20)*scale),1,1).data);
              });
              const tint = parseCssColor(flattenColor(cssColorToRgba(taskVar('--glass')), cssColorToRgba(taskVar('--bg'))));
              return [colors, [tint.r, tint.g, tint.b]];
            }""", [mode, accent])
            assert colors[0] == colors[1], (mode, accent, colors)
            assert max(abs(pixel - expected) for pixel, expected in zip(colors[0], surface)) <= 2, (colors, surface)
            assert (min(colors[0][:3]) > 200 if mode == 'light' else max(colors[0][:3]) < 100), colors
            if accent['id'] == 'math' and (preview := os.getenv('MATHH_STORY_PAIR')):
                page.screenshot(path=preview, clip={'x':155,'y':138,'width':892,'height':270})
        print('[OK] на светлой и тёмной досках оттенок ручной и пакетной карточек совпадает', flush=True)
        check_errors(browser, errors)


def check_practice_group(browser):
    with browser.new_context() as ctx:
        page, errors = T.open_board(ctx)
        T.open_panel(page)
        T.open_trainer(page, 'oge1_5', 'oge1_5.html')
        frame = page.frame_locator('#bdTrainersIframe')
        frame.locator('.mode-card[data-id="trip_fipi"]').click()
        page.evaluate(f"() => {FRAME}.contentWindow.eval(\"selectStory(OgeStories.forSet('trip_fipi').findIndex(s => s.ids[4] === '1546F7'))\")")
        frame.locator('#tabPractice').click()
        ids = page.evaluate(f"() => {FRAME}.contentWindow.eval('currentStory().ids')")
        T.add_to_board(page)
        page.locator('[data-linked-set-add]').click(timeout=15000)
        page.wait_for_function('() => getCurrentBoard().objects.length === 6', timeout=90000)
        assert page.evaluate("""ids => {
          const [single,...group] = B.objects;
          return group.every((o,i) => o.variantSource.id === 'fipi:'+ids[i] && !!o.sol) &&
            group[0].src === single.src && group[0].sol.src === single.sol.src;
        }""", ids)
        assert page.evaluate("""async () => {
          const first = B.objects[0];
          const updated = await reflowTaskWidth(first.id, first.w * .9, 'ie');
          return updated.task.hot.fields.length > 0 && !!updated.sol.hot &&
            updated.sol.hot.y > updated.task.hot.fields[0].y;
        }""")
        check_errors(browser, errors)
        print('[OK] тренировочный комплект: тот же снимок и разбор, поля и кнопка сохраняются при изменении ширины', flush=True)


def run():
    with T.local_server(), sync_playwright() as p:
        browser = getattr(p, os.getenv("MATHH_BROWSER", "chromium")).launch()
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
        btn.press('Enter')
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
        check_story_anchor(page, single['id'])
        check_errors(browser, errors)
        ctx.close()
        check_flat_group(browser)
        check_practice_group(browser)
        browser.close()


if __name__ == '__main__':
    run()
