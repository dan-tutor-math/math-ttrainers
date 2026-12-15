"""Ввод и проверка живого задания с двух экранов совместной доски."""
from playwright.sync_api import expect, sync_playwright

from test_prompt11_board_stage import BOOT_JS
from test_prompt11_shared_screen import wait_stage
from test_prompt11_stage_polish import participant
from test_prompt14_keypad_everywhere import local_server, new_ctx, url_of
from test_prompt_board_solution import add, close_panel, focus_on, open_trainer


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
ADD_ANSWER_TYPES = """() => {
    const seed = taskObjById('third');
    const at = (y) => [{x:seed.points[0].x,y}];
    const opts = [{x:0.1,y:0.25,w:0.65,h:0.22},{x:0.1,y:0.53,w:0.65,h:0.22}];
    const check = {x:0.62,y:0.78,w:0.32,h:0.21};
    B.objects.push(
        {...seed,id:'word',points:at(1030), task:{kind:'fields',
            fields:[{id:'word',type:'word',value:'треугольник'}],
            hot:{...seed.task.hot}}},
        {...seed,id:'choice',points:at(1160),task:{kind:'choice',correct:1,hot:{w:270,opts}}},
        {...seed,id:'multi',points:at(1290),task:{kind:'multi',correct:[0,1],hot:{w:270,opts,check}}}
    );
    saveDB(); scheduleRedraw();
}"""


def fields(page):
    return page.locator("#bdTaskLayer .bd-task-in")


def card(page, card_id):
    return page.locator(f'.bd-task[data-id="{card_id}"]')


def field(page, card_id):
    return card(page, card_id).locator(".bd-task-in")


def toggle_tools(teacher, viewer, enable):
    uid = viewer.evaluate("TrainerSession.clientId()")
    share = teacher.locator(".ts-share-btn")
    share.evaluate("el => el.click()")
    button = teacher.locator(f'#tsDevList [data-device="{uid}"] .ts-note-grant')
    expect(button).to_have_attribute("aria-pressed", "false" if enable else "true", timeout=15000)
    button.click()
    share.evaluate("el => el.click()")
    mode = viewer.locator("#bdNoteMode")
    if enable:
        mode.get_by_role("button", name="Ответы").click(timeout=15000)
    else:
        expect(mode).to_be_hidden()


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
        expect(field(viewer, FIRST)).not_to_be_editable()
        expect(field(viewer, SECOND)).not_to_be_editable()
        expect(field(viewer, THIRD)).not_to_be_editable()
        expect(card(viewer, THIRD).locator(".bd-task-btn")).to_be_disabled()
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

        # Ученик вводит ответ в свою строку у копии, включая Enter из поля.
        toggle_tools(teacher, viewer, True)
        expect(field(viewer, FIRST)).not_to_be_editable()
        first_copy_field = field(viewer, copy_id).nth(0)
        first_copy_field.click()
        expect(viewer.locator('#bdAnsPad [data-k="mode"]')).to_be_visible()
        first_copy_field.press_sequentially("(1;-5)")
        expect(field(teacher, copy_id).nth(0)).to_have_value("(1;-5)")
        expect(field(teacher, copy_id).nth(1)).to_have_value("(14/9;0)")
        viewer.evaluate("""() => {
            const send = TrainerSession.broadcastEvent;
            TrainerSession.broadcastEvent = (name, data) => {
                send(name, data);
                if (name === 'bd_session_answer' && data.action === 'check') send(name, data);
            };
        }""")
        first_copy_field.press("Enter")
        expect(card(teacher, copy_id).locator(".bd-task-in.bad")).to_have_count(2)
        expect(card(viewer, copy_id).locator(".bd-task-in.bad")).to_have_count(2)
        assert teacher.evaluate("id => taskObjById(id).task.st.tries", copy_id) == 1
        expect(field(viewer, THIRD)).to_have_value("(1;-5)")
        first_copy_field.fill("(-1;5)")
        expect(field(teacher, copy_id).nth(0)).to_have_value("(-1;5)")
        first_copy_field.fill("(1;-5);(14/9;0)")
        field(viewer, copy_id).nth(1).fill("(1;-5);(14/9;0)")
        card(viewer, copy_id).locator(".bd-task-btn").click()
        expect(card(viewer, copy_id).locator(".bd-task-in.good")).to_have_count(2)
        assert teacher.evaluate("id => taskObjById(id).task.st.tries", copy_id) == 2
        expect(first_copy_field).not_to_be_editable()

        # После входа заново видны и результат проверки, и недописанный ответ.
        field(viewer, THIRD).fill("(14/9;0)")
        expect(field(teacher, THIRD)).to_have_value("(14/9;0)")
        student.reload()
        viewer = wait_stage(student)
        expect(field(viewer, THIRD)).not_to_be_editable(timeout=15000)
        expect(field(viewer, THIRD)).to_have_value("(14/9;0)")
        expect(card(viewer, copy_id).locator(".bd-task-in.good")).to_have_count(2)
        card(teacher, THIRD).locator(".bd-task-btn").click()
        expect(card(viewer, THIRD).locator(".bd-task-in.bad")).to_have_count(1)
        expect(field(viewer, FIRST)).to_have_value(SAVED)

        teacher.evaluate(ADD_ANSWER_TYPES)
        word = field(viewer, "word")
        single = card(viewer, "choice").locator(".bd-task-opt").nth(1)
        multi = card(viewer, "multi").locator(".bd-task-opt").first
        expect(single).to_be_disabled()
        expect(multi).to_be_disabled()
        expect(word).not_to_be_editable()
        toggle_tools(teacher, viewer, True)
        expect(single).to_be_enabled()
        expect(multi).to_be_enabled()
        word.click()
        expect(word).to_be_focused()
        # Задерживаем даже последнее нажатие до отзыва и повторной выдачи.
        viewer.evaluate("""() => {
            const send = TrainerSession.broadcastEvent;
            TrainerSession.broadcastEvent = (name, data) => {
                if (name === 'bd_session_answer' && data.action === 'edit') {
                    window.lateEdit = () => send(name, data);
                    TrainerSession.broadcastEvent = send;
                } else send(name, data);
            };
        }""")
        word.fill("опоздал")
        toggle_tools(teacher, viewer, False)
        expect(word).not_to_be_focused()
        expect(word).not_to_be_editable()
        expect(single).to_be_disabled()
        expect(multi).to_be_disabled()
        expect(card(viewer, "multi").locator(".bd-task-btn")).to_be_disabled()
        teacher.evaluate("""() => TrainerSession.onEvent('after_late', n => window.delivered = n)""")
        for attempt in (1, 2):
            if attempt == 2:
                toggle_tools(teacher, viewer, True)
            viewer.evaluate("""n => { lateEdit(); TrainerSession.broadcastEvent('after_late', n); }""", attempt)
            teacher.wait_for_function("n => window.delivered === n", arg=attempt)
            expect(field(teacher, "word")).to_have_value("")
            if attempt == 1:
                field(teacher, "word").fill("пример")
                expect(word).to_have_value("пример")
                field(teacher, "word").fill("")
                expect(word).to_have_value("")
        expect(word).to_be_editable()
        word.click()
        assert word.get_attribute("inputmode") == "text"
        word.press("Enter")
        expect(card(viewer, "word").locator(".bd-task-msg")).to_have_text("Сначала впишите ответ")
        assert teacher.evaluate("taskObjById('word').task.st == null")
        word.fill("треугольник")
        expect(field(teacher, "word")).to_have_value("треугольник")
        word.press("Enter")
        expect(card(teacher, "word").locator(".bd-task-in.good")).to_have_count(1)
        card(viewer, "choice").locator(".bd-task-opt").nth(1).click()
        expect(card(teacher, "choice").locator(".bd-task-opt.good")).to_have_count(1)
        card(viewer, "multi").locator(".bd-task-opt").first.click()
        expect(card(teacher, "multi").locator(".bd-task-opt.picked")).to_have_count(1)
        card(viewer, "multi").locator(".bd-task-opt").nth(1).click()
        expect(card(teacher, "multi").locator(".bd-task-opt.picked")).to_have_count(2)
        card(viewer, "multi").locator(".bd-task-btn").click()
        expect(card(viewer, "multi").locator(".bd-task-opt.good")).to_have_count(2)

        # Даже совпавшие ID полей не дают старому сообщению изменить другую доску.
        teacher.wait_for_function("() => bdAnswerStageContext()?.bid === 'stage-card-test'")
        scope = teacher.evaluate("bdAnswerStageContext()")
        teacher.evaluate("""() => {
            const fresh = {...taskObjById('third')};
            fresh.task = {...fresh.task}; delete fresh.task.st;
            B = {...B,id:'another-board',objects:[fresh]};
            taskDrafts.clear();
            taskEls.get(fresh.id).sig = null;
            scheduleRedraw();
        }""")
        expect(fields(viewer)).to_have_count(1)
        expect(field(viewer, THIRD)).not_to_be_editable()
        expect(field(viewer, THIRD)).to_have_value("")
        toggle_tools(teacher, viewer, True)
        teacher.evaluate("""() => TrainerSession.onEvent('old_board_edit_sent', () => window.oldBoardEditSent = true)""")
        viewer.evaluate("""scope => {
            TrainerSession.broadcastEvent('bd_session_answer', {...scope, action:'edit',
                id:'third',task:'fipi:oge:C73C78',tries:0,seq:Date.now()*1000,field:'ans',value:'123'});
            TrainerSession.broadcastEvent('old_board_edit_sent', {});
        }""", scope)
        teacher.wait_for_function("window.oldBoardEditSent === true")
        expect(field(teacher, THIRD)).to_have_value("")


def exercise_touch(engine):
    with engine.launch() as browser, new_ctx(browser, has_touch=True, is_mobile=True) as ctx:
        teacher = participant(ctx, "T", 1100, 800)
        teacher.goto(url_of("boards.html?tsnew=RTYXABCD"))
        teacher.wait_for_function("() => TrainerSession.getCode()")
        teacher.evaluate(BOOT_JS)
        teacher.evaluate("() => window.boardsBootReady")
        teacher.evaluate(SEED)
        # Настоящая карточка №12 с формулой перевода градусов Фаренгейта.
        open_trainer(teacher, "oge12", "oge12.html",
                     "__trainerCatalog.openAt('f1',0); curTask=task_f1(-25); renderCurrentTask()")
        ident = add(teacher)[0]["id"]
        close_panel(teacher)
        focus_on(teacher, ident)

        student = participant(ctx, "S", 390, 844)
        student.goto(url_of("boards.html?s=" + teacher.evaluate("TrainerSession.getCode()")))
        viewer = wait_stage(student)
        answer = field(viewer, ident)
        expect(answer).not_to_be_editable(timeout=15000)
        toggle_tools(teacher, viewer, True)
        expect(answer).to_be_editable()
        answer.tap()
        pad = viewer.locator("#bdAnsPad")
        expect(pad).to_be_visible()
        pad.locator('[data-k="-"]').tap()
        pad.locator('[data-k="2"]').tap()
        expect(field(teacher, ident)).to_have_value("-2")
        # При отзыве закрываем клавиатуру, уже принятый черновик остаётся.
        toggle_tools(teacher, viewer, False)
        expect(answer).not_to_be_editable()
        expect(answer).not_to_be_focused()
        expect(pad).to_be_hidden()
        toggle_tools(teacher, viewer, True)
        writing = viewer.frame_locator('iframe[title="Временные пометки ученика"]')
        mode = viewer.locator("#bdNoteMode")
        expect(answer).to_have_value("-2")
        expect(writing.locator('[data-tool="pen"]')).not_to_be_visible()
        answer.tap()
        # Нажатие по центру поля ставит курсор внутрь текста в WebKit.
        answer.evaluate("e => e.setSelectionRange(e.value.length, e.value.length)")
        pad.locator('[data-k="5"]').tap()
        expect(field(teacher, ident)).to_have_value("-25")
        pad.locator('[data-k="check"]').tap()
        expect(card(teacher, ident).locator(".bd-task-in.good")).to_have_value("-25")
        expect(card(viewer, ident).locator(".bd-task-in.good")).to_have_value("-25")
        mode.get_by_role("button", name="Пометки").tap()
        expect(writing.locator('[data-tool="pen"]')).to_be_visible()
        toggle_tools(teacher, viewer, False)
        expect(mode).not_to_be_visible()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            exercise(engine)
            print(engine.name, "— два экрана", flush=True)
            exercise_touch(engine)
            print(engine.name, "— касания на узком экране", flush=True)
    print("готово")
