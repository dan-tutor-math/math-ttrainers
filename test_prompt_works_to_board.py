"""Перенос точного задания из конструктора и проверки в соседнюю вкладку."""
import os

from playwright.sync_api import sync_playwright, expect
import test_prompt15_works_stage1 as env
from test_prompt15_works_stage1 import local_server, new_context, TEACHER
from test_prompt68_board_task_layout import BOOT_JS, LITE, SEED_JS, more

env.PORT = int(os.environ.get("MATHH_WORK_BOARD_TEST_PORT", str(env.PORT)))
BASE = f"http://127.0.0.1:{env.PORT}"


def open_board(page, identity, user):
    page.evaluate("(user) => { window.CURRENT_USER = user; }", user)
    page.evaluate(BOOT_JS)
    page.wait_for_function("(id) => getDB().boards.some(b => b.id === id)", arg=identity)
    page.evaluate("(id) => openBoard(id)", identity)
    page.wait_for_function("(id) => boardActive && viewReady && B.id === id", arg=identity)


def send(page, button, target, *, mobile=False):
    button.click()
    picker = page.locator("#workBoardPicker")
    if mobile:
        expect(picker.locator("#workBoardChoice")).to_contain_text("Урок")
        picker.locator("#workBoardChoice").select_option(target)
        picker.get_by_role("button", name="Добавить", exact=True).click()
    else:
        picker.get_by_role("button", name={"bA": "Урок", "bB": "Урок 2"}[target], exact=True).click()
    expect(picker).to_have_count(0, timeout=20000)

def card_on_board(page, identity, answer):
    page.wait_for_function("() => B.objects.some(o => o.id.startsWith('work-'))")
    task = page.evaluate("""() => {
      const o = B.objects.find(o => o.id.startsWith('work-'));
      const r = taskViewRect(), p = o.points[0];
      return {id:o.id, answer:o.task.fields[0].value, key:o.tkey, gen:o.gen,
        visible:p.x >= r.x && p.y >= r.y && p.x + o.w <= r.x+r.w && p.y + o.h <= r.y+r.h};
    }""")
    assert task["answer"] == answer and task["key"] == f"fipi:oge:{identity}", task
    assert task["visible"] and task["gen"], task
    control = page.locator(f'[data-id="{task["id"]}"] .bd-task-in')
    expect(control).to_have_value("")
    control.fill("0")
    control.press("Enter")
    expect(control).to_have_class("bd-task-in bad")
    control.fill(answer)
    control.press("Enter")
    expect(control).to_have_class("bd-task-in good")
    return task


def main():
    with local_server(), sync_playwright() as pw:
        engine = os.environ.get("MATHH_TEST_BROWSER", "chromium")
        browser = getattr(pw, engine).launch()
        ctx = new_context(browser, cards=True, viewport={"width": 1200, "height": 800})
        errors = []
        ctx.on("page", lambda page: page.on("pageerror", lambda error: errors.append(str(error))))
        board = ctx.new_page()
        board.goto(BASE + "/boards.html")
        boards = [LITE, {**LITE, "id": "bB", "name": "Урок 2", "view": {"x": 4000, "y": 2500, "zoom": 1.4}},
                  {**LITE, "id": "bTrash", "name": "Корзина", "trashedAt": 1},
                  {**LITE, "id": "bDeck", "name": "Презентация", "kind": "deck"}]
        board.evaluate(SEED_JS, [boards, {b["id"]: {"objects": [], "imageLib": []} for b in boards}])
        board.reload()
        open_board(board, "bA", TEACHER)
        board.evaluate("""() => {
          cam.x = 7000; cam.y = 5000; cam.zoom = 1.8;
          updateZoomLabel(); scheduleRedraw();
        }""")
        works = ctx.new_page()
        works.goto(BASE + "/works.html")
        works.wait_for_selector("#scrAuth:not([hidden])")
        data = works.evaluate("""async user => {
          const cards = (await fetch('cards/oge15_18.json').then(r => r.json())).cards;
          const primary = cards[0], alternative = cards.find(c =>
            c.proto === primary.proto && c.id !== primary.id && c.answer.fields[0].value !== primary.answer.fields[0].value);
          const block = (card,id,src) => ({ id, src, type:'card', slug: card.slug, card:card.id,
            tid:'oge15_18', href:'oge15_18.html', name:'Геометрия', mode:'exam',
            task:card.answer,tkey:'fipi:oge:'+card.id.slice(5) });
          const work = {id:'w1', title:'Работа', kind:'hw', settings:{}, work_variants:[
            {id:'v1', num:1, code:'AAA', blocks:[block(primary,'t1')]},
            {id:'v2', num:2, code:'BBB', blocks:[block(alternative,'t2','t1')]} ]};
          WorksCloud.currentUser = async () => user;
          WorksCloud.getWork = async () => work;
          WorksCloud.results = async () => [{ id:'attempt', variant_id:'v2', student_name:'Ученик',
            started_at: new Date().toISOString(), work_answers:[
              {task_id:'t2',status:'ok',value:{vals:{a:alternative.answer.fields[0].value}}}] }];
          await __works.openResults('w1');
          return [primary,alternative].map(c => [c.id.slice(5),String(c.answer.fields[0].value)]);
        }""", TEACHER)
        works.locator('#rsTable .cell[data-t="0"]').click()
        works.locator("#rvAll").click()
        expect(works.locator("#rvBody .work-board-add")).to_have_count(1)
        works.locator("#rvOne").click()
        trigger = works.locator("#rvBody .work-board-add")
        trigger.click()
        picker = works.locator(".work-board-pop")
        expect(picker.get_by_role("button")).to_have_count(2)
        assert not works.locator("dialog[open]").count()
        anchor, box = trigger.bounding_box(), picker.bounding_box()
        assert abs(box["y"] - anchor["y"] - anchor["height"]) <= 8
        light_color = picker.evaluate("(el) => getComputedStyle(el).backgroundColor")
        works.evaluate("() => document.documentElement.dataset.theme = 'dark'")
        assert picker.evaluate("(el) => getComputedStyle(el).backgroundColor") != light_color
        works.evaluate("() => document.documentElement.dataset.theme = 'light'")
        works.locator("#rvName").click()
        expect(picker).to_have_count(0)
        trigger.click()
        works.keyboard.press("Escape")
        expect(works.locator("#rv")).to_be_visible()
        expect(trigger).to_be_focused()
        send(works, trigger, "bA")
        received = card_on_board(board, *data[1])
        assert board.evaluate("() => cam.x > 6900 && cam.zoom === 1.8")
        original_card = board.locator(f'[data-id="{received["id"]}"]')
        solution = original_card.locator(".bd-task-solbtn")
        expect(solution).to_have_count(1)
        solution.click()
        expect(original_card.locator(".bd-task-sol.open img")).to_be_visible()
        solution.click()
        successor = more(board, received, "down")
        assert successor["gen"]["tid"] == received["gen"]["tid"]
        assert successor["gen"]["snap"]["curMode"] == received["gen"]["snap"]["curMode"]
        shortcut = works.locator('#rvBody .work-board-recent[data-recent-board="bA"]')
        expect(shortcut).to_have_text("Урок")
        shortcut.click()
        board.wait_for_function("() => B.objects.filter(o => o.id.startsWith('work-')).length === 2")
        assert board.evaluate("""([identity,answer]) => B.objects.filter(o => o.id.startsWith('work-')).every(o =>
          o.tkey === 'fipi:oge:'+identity && o.task.fields[0].value === answer)""", data[1])
        expect(shortcut).to_be_enabled()
        expect(works.locator('#rvBody .work-board-recent')).to_have_count(1)
        print("Проверка ученика → открытая доска: точный вариант, проверка, разбор и плюс", flush=True)

        works.keyboard.press("Escape")
        works.evaluate("() => { location.hash = '#/edit/w1'; }")
        works.locator("#auEmail").fill(TEACHER["email"])
        works.locator("#auPass").fill(TEACHER["password"])
        works.locator("#auGo").click()
        works.wait_for_selector("#scrEdit:not([hidden]) .work-board-add")
        works.locator("#scrEdit .work-board-add").click()
        expect(works.locator(".work-board-pop button")).to_have_count(2)
        works.keyboard.press("Escape")
        works.set_viewport_size({"width": 390, "height": 780})
        works.evaluate("() => document.documentElement.dataset.theme = 'dark'")
        works.locator("#scrEdit .work-board-add").click()
        expect(works.locator("#workBoardChoice option")).to_have_count(3)
        picker = works.locator("dialog.work-board-picker")
        assert picker.bounding_box()["width"] <= 390
        assert picker.evaluate("(el) => getComputedStyle(el).colorScheme") == "dark"
        works.evaluate("() => MathhAccent.preview({id:'phys',color:MathhAccent.colors.phys})")
        subject_color = picker.evaluate("(el) => getComputedStyle(el).backgroundColor")
        works.evaluate("() => MathhAccent.preview({id:'custom',color:'#7052a8'})")
        assert picker.evaluate("(el) => getComputedStyle(el).backgroundColor") != subject_color
        works.evaluate("() => document.documentElement.dataset.theme = 'light'")
        assert picker.evaluate("(el) => getComputedStyle(el).colorScheme") == "light"
        works.keyboard.press("Escape")
        send(works, works.locator("#scrEdit .work-board-add"), "bB", mobile=True)
        assert board.evaluate("() => B.objects.filter(o => o.id.startsWith('work-')).length") == 2
        closed = ctx.new_page()
        closed.goto(BASE + "/boards.html")
        open_board(closed, "bB", TEACHER)
        card_on_board(closed, *data[0])
        assert closed.evaluate("() => Math.abs(cam.x - 4000) < 100 && cam.zoom === 1.4")
        closed.reload()
        open_board(closed, "bB", TEACHER)
        assert closed.evaluate("() => B.objects.filter(o => o.id.startsWith('work-')).length") == 1
        print("Конструктор → закрытая доска: сохранённый вид, одна карточка после перезагрузки", flush=True)

        works.evaluate("""(gen) => {
          const canvas = document.createElement('canvas');
          canvas.width = 480; canvas.height = 200;
          const c = canvas.getContext('2d');
          c.fillStyle = '#fff'; c.fillRect(0,0,480,200);
          c.fillStyle = '#000'; c.font = '20px sans-serif'; c.fillText('Сохранённое условие', 20, 40);
          const block = {id:'old',name:'Сохранённый снимок',type:'task',gen,
            img:{light:{url:canvas.toDataURL()}},css:{w:480,h:200},
            task:{kind:'fields',fields:[{id:'a',value:'23'}]},
            hot:{w:480,h:200,fields:[{x:.22,y:.65,w:.26,h:.18}],check:{x:.5,y:.65,w:.26,h:.18}}};
          __works.E.variants[0].blocks.push(block);
          __works.renderTasks();
        }""", received["gen"])
        send(works, works.locator("#scrEdit .work-board-add").nth(1), "bA", mobile=True)
        board.wait_for_function("() => B.objects.filter(o => o.id.startsWith('work-')).length === 3")
        assert board.evaluate("""() => B.objects.some(o => o.id.startsWith('work-')
          && o.task.fields[0].value === '23' && o.gen?.snap?.curMode && o.task.hot.check && o.sol?.hot)""")
        # WebKit выдаёт это уведомление при захвате карточек и на прежней доске.
        if engine == "webkit":
            errors = [e for e in errors if e != "ResizeObserver loop completed with undelivered notifications."]
        assert not errors, errors
        print("Старая работа: сохранённый снимок, живой ответ и прежний тип", flush=True)


if __name__ == "__main__":
    main()
