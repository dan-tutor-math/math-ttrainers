"""Поле ответа остаётся у своей карточки на экране ученика при разном порядке отрисовки."""
from playwright.sync_api import expect, sync_playwright

from test_prompt11_board_stage import BOOT_JS
from test_prompt11_shared_screen import wait_stage
from test_prompt11_stage_polish import participant
from test_prompt14_keypad_everywhere import local_server, new_ctx, url_of


FIRST, SECOND, THIRD = "first", "second", "third"
SAVED = "(3;4);(3;-4)"
DRAFT = "(2;10)"
SEED = """() => {
    const ids = ['first', 'second', 'third'];
    const fipi = ['11667F', 'EC6ABC', 'C73C78'];
    const answers = ['(3;-4);(3;4)', '(3/4;0);(2;10)', '(1;-5);(14/9;0)'];
    const objects = ids.map((id, i) => {
        const cv = document.createElement('canvas');
        cv.width = 270; cv.height = 100;
        cv.getContext('2d').fillText(fipi[i], 10, 20);
        const task = {kind:'fields', fields:[{id:'ans', type:'pairs', value:answers[i]}],
            hot:{w:270, fields:[{x:0.1,y:0.5,w:0.45,h:0.3}], check:{x:0.61,y:0.5,w:0.3,h:0.3}}};
        if (i === 0) task.st = {res:'ok', vals:{ans:'(3;4);(3;-4)'}, marks:{ans:true}};
        return {id, type:'image', tkey:'fipi:oge:' + fipi[i], task,
            points:[{x:1000+360*i,y:900}], w:270,h:100,src:cv.toDataURL()};
    });
    B = {id:'stage-card-test', name:'Системы', cellSize:24, sheetCols:100, sheetRows:54,
        pageOrder:'h', imageLib:[], refPanel:defaultRefPanel(), objects};
    screenBoard.style.display = 'block'; screenList.style.display = 'none'; boardActive = true;
    resizeCanvas(); Object.assign(cam,{x:1700,y:790,zoom:1}); scheduleRedraw();
}"""


def fields(page):
    return page.locator("#bdTaskLayer .bd-task-in")


def card(page, card_id):
    return page.locator(f'.bd-task[data-id="{card_id}"]')


def field(page, card_id):
    return card(page, card_id).locator(".bd-task-in")


def order(page):
    return fields(page).evaluate_all("els => els.map(el => el.closest('.bd-task').dataset.id)")


def exercise(engine):
    with engine.launch() as browser:
        ctx = new_ctx(browser)
        teacher = participant(ctx, "T", 1300, 820)
        teacher.goto(url_of("boards.html?tsnew=QZXYABCD"))
        teacher.wait_for_function("() => window.TrainerSession?.getCode()")
        teacher.evaluate(BOOT_JS)
        teacher.evaluate("() => window.boardsBootReady")
        teacher.evaluate(SEED)
        expect(fields(teacher)).to_have_count(1)
        teacher.evaluate("() => {cam.x = 960; scheduleRedraw()}")
        expect(fields(teacher)).to_have_count(3)
        assert order(teacher) == [THIRD, FIRST, SECOND]
        field(teacher, SECOND).fill(DRAFT)

        code = teacher.evaluate("TrainerSession.getCode()")
        student = participant(ctx, "S", 1040, 700)
        student.goto(url_of("boards.html?s=" + code))
        viewer = wait_stage(student)
        expect(fields(viewer)).to_have_count(3, timeout=15000)
        assert order(viewer) == [FIRST, SECOND, THIRD]

        # Поздний вход: одно задание уже проверено, второе начато, третье пустое.
        expect(field(viewer, SECOND)).to_have_value(DRAFT)
        expect(field(viewer, FIRST)).to_have_value(SAVED)
        expect(field(viewer, THIRD)).to_have_value("")
        assert all(el.evaluate("e => e.readOnly") for el in fields(viewer).all())
        expect(field(teacher, SECOND)).to_be_editable()

        # Старая вкладка присылает порядковый адрес. Следующее событие служит
        # отметкой доставки по тому же каналу.
        viewer.evaluate("() => TrainerSession.onEvent('test_after_old_input', () => window.oldInputDelivered = true)")
        teacher.evaluate("""() => {
            TrainerSession.broadcastEvent('gin', {k:'#bdTaskLayer>2>0>0',v:'(9;9)',t:'boards'});
            TrainerSession.broadcastEvent('test_after_old_input', {});
        }""")
        viewer.wait_for_function("window.oldInputDelivered === true")
        expect(field(viewer, THIRD)).to_have_value("")

        # Учитель меняет ответ, проверяет и стирает. Соседи остаются на месте.
        correct = "(3/4;0);(2;10)"
        field(teacher, SECOND).fill(correct)
        expect(field(viewer, SECOND)).to_have_value(correct)
        card(teacher, SECOND).locator(".bd-task-btn").click()
        expect(card(viewer, SECOND).locator(".bd-task-in.good")).to_have_value(correct)
        card(teacher, SECOND).locator(".bd-task-reset").click()
        expect(card(viewer, SECOND).locator(".bd-task-in.good")).to_have_count(0)
        expect(field(viewer, SECOND)).to_have_value("")
        field(teacher, THIRD).fill("(1;-5)")
        expect(field(viewer, THIRD)).to_have_value("(1;-5)")
        expect(field(viewer, SECOND)).to_have_value("")
        expect(field(viewer, FIRST)).to_have_value(SAVED)

        # У двух экземпляров одного задания разные ответы. У второго экземпляра два поля.
        teacher.evaluate("""() => {
            const copy = structuredClone(B.objects.find(o => o.id === 'third'));
            copy.id = 'third:copy'; copy.points[0].y += 190;
            copy.task.fields.push({...copy.task.fields[0], id:'ans:2'});
            copy.task.hot.fields.push({...copy.task.hot.fields[0], y:0.1});
            B.objects.push(copy); saveDB(); scheduleRedraw();
        }""")
        copy_id = "third:copy"
        expect(field(viewer, copy_id)).to_have_count(2)
        field(teacher, copy_id).nth(1).fill("(14/9;0)")
        expect(field(viewer, copy_id).nth(1)).to_have_value("(14/9;0)")
        expect(field(viewer, copy_id).nth(0)).to_have_value("")
        expect(field(viewer, THIRD)).to_have_value("(1;-5)")


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            exercise(engine)
            print(engine.name, "— готово", flush=True)
