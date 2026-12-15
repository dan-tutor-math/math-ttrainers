"""Временные пометки: настоящий редактор, два окна, транспорт сессии из теста доски."""

import io
from PIL import Image
import json
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
import test_prompt11_board_stage as bs
from test_prompt14_keypad_everywhere import new_ctx
from test_prompt_board_solution import add, close_panel, focus_on, open_trainer
from test_prompt_stage_card_answers import SEED, card, field

bs.t11.PORT = 18987 if "webkit" in sys.argv else 18986
bs.BASE = bs.t11.BASE = bs.P.BASE = f"http://127.0.0.1:{bs.t11.PORT}"


def check_bottom_row(teacher, student, viewer, editor):
    dock = editor.locator("#bdDock.pos-bottom").bounding_box()
    left = viewer.locator("#bdNoteMode").bounding_box()
    right = viewer.locator("#bdRefToggle").bounding_box()
    stage_bar = student.locator("#bar").bounding_box()

    def bottom(rect):
        return rect["y"] + rect["height"]

    teacher_offset = bottom(teacher.locator("#boardCv").bounding_box()) - bottom(
        teacher.locator("#bdDock.pos-bottom").bounding_box()
    )
    student_offset = editor.locator("#bdDock").evaluate("e => innerHeight - e.getBoundingClientRect().bottom")
    assert abs(student_offset - teacher_offset) <= 1, (student_offset, teacher_offset)
    for side in (left, right):
        assert min(bottom(dock), bottom(side)) > max(dock["y"], side["y"])
    assert left["x"] + left["width"] < dock["x"] < dock["x"] + dock["width"] < right["x"]
    assert bottom(stage_bar) <= dock["y"] or bottom(dock) <= stage_bar["y"]


def run(browser):
    context = browser.new_context()
    teacher, _ = bs.teacher_boards(context)
    code = teacher.evaluate("TrainerSession.getCode()")
    student = bs.P.participant(context, "S", 1100, 740)
    errors = []
    for page in [teacher, student]:
        page.on("pageerror", lambda e: errors.append(getattr(e, "stack", None) or str(e)))
    student.add_init_script(bs.COUNT_PUTS)
    teacher.evaluate("openBoard('bA')")
    teacher.wait_for_function("getCurrentBoard()?.id === 'bA'")
    original = teacher.evaluate("JSON.stringify(B.objects)")
    student.goto(bs.BASE + "/boards.html?s=" + code)
    bs.t11.wait_stage(student)
    student.wait_for_function(
        "() => window.__stageActiveFrame()?.contentWindow?.document.documentElement.classList.contains('bd-viewer-on')",
        timeout=20000,
    )
    f = bs.frame(student)
    device_id = f.evaluate("TrainerSession.clientId()")
    student.evaluate("window.__idbWrites=0")
    # Одна потерянная посылка имитирует обычный обрыв. Должна дойти одна копия.
    f.evaluate("""() => {
        const original=TrainerSession.broadcastEvent;
        TrainerSession.broadcastEvent=(name,data)=>{
            if (name==='board_notes_v1' && data.kind==='mark' && !window.skippedNote) {
                window.skippedNote=true; return;
            }
            return original(name,data);
        };
    }""")
    teacher.locator(".ts-share-btn").evaluate("e=>e.click()")
    button = teacher.locator('#tsDevList [data-device="' + device_id + '"] .ts-note-grant')
    expect(button.first).to_be_visible(timeout=20000)
    button.first.click()
    f = bs.frame(student)
    nested = f.frame_locator('iframe[title="Временные пометки ученика"]')
    pen = nested.locator('[data-tool="pen"]')
    expect(pen).to_be_visible(timeout=15000)
    check_bottom_row(teacher, student, f, nested)
    student.locator("#leaveBtn").click()
    expect(student.locator("#leaveAsk")).to_be_visible()
    assert student.locator("#leaveAsk").bounding_box()["y"] >= (
        student.locator("#bar").bounding_box()["y"] + student.locator("#bar").bounding_box()["height"]
    )
    student.locator("#leaveNo").click()
    capsule = teacher.locator(".ts-share-btn")
    capsule.evaluate("e=>e.click()")
    editor = next(frame for frame in student.frames if frame.url.startswith("about:srcdoc"))
    assert editor.evaluate("Object.getOwnPropertyDescriptor(window,'indexedDB').value===undefined")
    assert set(
        teacher.locator("#bdDockTools [data-tool]").evaluate_all("els=>els.map(e=>e.dataset.tool)")
    ) == set(nested.locator("#bdDockTools [data-tool]").evaluate_all("els=>els.map(e=>e.dataset.tool)"))
    assert (
        editor.evaluate("getComputedStyle(document.getElementById('boardCv')).backgroundColor")
        == "rgba(0, 0, 0, 0)"
    )
    editor.wait_for_function("guidedView && boardActive")
    assert editor.evaluate("B.objects.length") == 0
    pen.click()
    canvas = nested.locator("#boardCv")
    rect = canvas.bounding_box()
    x, y = rect["x"] + rect["width"] * 0.45, rect["y"] + rect["height"] * 0.42
    student.mouse.move(x, y)
    student.mouse.down()
    student.mouse.move(x + 55, y + 34, steps=10)
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(1, timeout=8000)
    student.mouse.up()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(1, timeout=10000)
    assert teacher.evaluate("JSON.stringify(B.objects)") == original

    mode = f.locator("#bdNoteMode")
    mode.get_by_role("button", name="Ответы").click()
    expect(pen).to_be_hidden()
    expect(student.locator("#bar.notes-open")).to_have_count(0)
    expect(f.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_be_visible()
    mode.get_by_role("button", name="Пометки").click()
    expect(pen).to_be_visible()
    assert editor.evaluate("B.objects.length") == 1
    editor.wait_for_function("B.objects.length===1")
    expect(teacher.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_have_count(1)
    assert f.evaluate("!!window.skippedNote")
    nested.locator("#undoBtn").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(0)
    nested.locator("#redoBtn").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(1)
    # Смена масштаба учителя и его собственный штрих не попадают в историю отмены ученика.
    middle = editor.evaluate("() => {const a=B.objects[0].points;return a[Math.floor(a.length/2)]}")
    teacher.evaluate("p=>boardsSetGuidedView({x:p.x,y:p.y,zoom:1.25})", middle)
    desired = teacher.evaluate("({x:cam.x-boardInset/cam.zoom,y:cam.y,z:cam.zoom})")
    editor.wait_for_function(
        "v=>Math.abs(cam.x-v.x)<.2 && Math.abs(cam.y-v.y)<.2 && Math.abs(cam.zoom-v.z)<.001", arg=desired
    )
    a = f.evaluate("({x:cam.x,y:cam.y,z:cam.zoom})")
    b = editor.evaluate("({x:cam.x,y:cam.y,z:cam.zoom})")
    assert abs(a["x"] - b["x"]) < 0.2 and abs(a["y"] - b["y"]) < 0.2 and abs(a["z"] - b["z"]) < 0.001, (a, b)
    teacher.locator('[data-tool="pen"]').first.dispatch_event("click")
    teacher.mouse.move(530, 250)
    teacher.mouse.down()
    teacher.mouse.move(573, 290, steps=7)
    teacher.mouse.up()
    teacher.wait_for_function("n=>B.objects.length>n", arg=len(json.loads(original)))
    saved = teacher.evaluate("JSON.stringify(B.objects)")
    assert saved != original and editor.evaluate("B.objects.length") == 1

    # Обычный ластик ученика действует на его слой. Сначала выбираем центр собственного штриха.
    nested.locator('[data-tool="eraser"]').click()
    pt = editor.evaluate("""() => {const a=B.objects[0].points; const p=a[Math.floor(a.length/2)];
          return {x:(p.x-cam.x)*cam.zoom,y:(p.y-cam.y)*cam.zoom};}""")
    # Playwright переводит координаты и через масштабированный кадр сцены.
    size = editor.evaluate("({w:cssW,h:cssH})")
    rect = canvas.bounding_box()
    student.mouse.click(
        rect["x"] + pt["x"] * rect["width"] / size["w"], rect["y"] + pt["y"] * rect["height"] / size["h"]
    )
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(0)
    assert teacher.evaluate("JSON.stringify(B.objects)") == saved
    nested.locator("#undoBtn").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(1)

    nested.locator('[data-tool="ellipse"]').click()
    student.mouse.click(x - 100, y - 85)
    student.mouse.click(x - 22, y - 45)
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(2)
    nested.locator('[data-tool="text"]').click()
    student.mouse.click(x + 45, y + 48)
    nested.locator(".bd-text-editor-input").fill("Проверка ученика")
    nested.locator(".bd-text-editor .bd-text-editor-ok").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(3)

    nested.locator("#figBtn").click()
    nested.locator("#bdFigGrid button").first.click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(4)
    nested.locator("#figBtn").click()
    nested.locator("#bdFig3dBtn").click()
    expect(nested.locator("#s3dRoot")).to_be_visible(timeout=9000)
    nested.locator("#s3dRoot button").filter(has_text="На доску").first.click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(5)

    image = io.BytesIO()
    Image.new("RGB", (32, 24), (180, 70, 30)).save(image, format="PNG")
    png = image.getvalue()
    nested.locator("#imageFileInput").set_input_files(
        {"name": "метка.png", "mimeType": "image/png", "buffer": png}
    )
    nested.locator("#imgModalInsert").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(6, timeout=8000)
    assert teacher.evaluate("JSON.stringify(B.objects)") == saved
    # Второе устройство в том же уроке остаётся зрителем.
    observer = bs.P.participant(context, "Q", 950, 680)
    observer.goto(bs.BASE + "/boards.html?s=" + code)
    bs.t11.wait_stage(observer)
    observer.wait_for_function(
        "() => window.__stageActiveFrame()?.contentWindow?.document.documentElement.classList.contains('bd-viewer-on')",
        timeout=20000,
    )
    teacher.wait_for_function("TrainerSession.studentDevices().length >= 2")
    spectator = bs.frame(observer)
    expect(spectator.locator('iframe[title="Временные пометки ученика"]')).to_have_count(0)
    spectator_marks = spectator.locator('.bd-temporary-marks [data-phase="confirmed"]')
    expect(spectator_marks).to_have_count(6, timeout=10000)
    capsule.evaluate("e=>e.click()")
    theme_switch = teacher.locator('#tsNoteTheme')
    teacher.evaluate("""() => {
        document.documentElement.dataset.theme = 'dark';
        localStorage.setItem('boards:paper', '#243244');
        localStorage.setItem('boards:paper:tasks', 'light');
        document.documentElement.dataset.boardPaper = '#243244';
        document.documentElement.style.setProperty('--custom-sheet', '#243244');
        document.documentElement.dataset.taskTheme = 'light';
    }""")
    for participant in (f, spectator):
        expect(participant.locator("html")).to_have_attribute("data-theme", "dark", timeout=7000)
        expect(participant.locator("html")).to_have_attribute("data-board-paper", "#243244")
        expect(participant.locator("html")).to_have_attribute("data-task-theme", "light")
        assert participant.evaluate("boardPaperColor()") == "#243244"
    expect(editor.locator("html")).to_have_attribute("data-theme", "dark")
    theme_switch.click()
    for participant in (f, spectator):
        expect(participant.locator("html")).to_have_attribute("data-theme", "light")
        assert participant.locator("html").get_attribute("data-board-paper") is None
    theme_switch.click()
    expect(spectator.locator("html")).to_have_attribute("data-theme", "dark")
    # Последнее сообщение реально отправлено учеником. Даём учителю отозвать
    # право, пока браузер ещё проверяет подпись этой правки.
    teacher.evaluate("""() => {
      const verify=crypto.subtle.verify.bind(crypto.subtle);
      window.notesWait=new Promise(done=>window.releaseNotes=done);
      crypto.subtle.verify=async(...args)=>{window.notesChecking=true;await window.notesWait;return verify(...args)};
    }""")
    nested.locator('[data-tool="pen"]').click()
    student.mouse.move(x, y)
    student.mouse.down()
    student.mouse.move(x + 18, y + 28, steps=6)
    student.mouse.up()
    teacher.wait_for_function("window.notesChecking")
    teacher.get_by_role("button", name="Забрать инструменты").click()
    teacher.evaluate("releaseNotes()")
    expect(pen).to_be_hidden()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(6)
    expect(spectator_marks).to_have_count(6)

    # Второй ученик видит прежние записи и с собственным пером.
    # Первый восстанавливает новый штрих, даже если его рассылку потеряли.
    observer_id = spectator.evaluate("TrainerSession.clientId()")
    grant_observer = teacher.locator(f'#tsDevList [data-device="{observer_id}"] .ts-note-grant')
    grant_observer.click()
    observer_editor = spectator.frame_locator('iframe[title="Временные пометки ученика"]')
    observer_editor.locator('[data-tool="pen"]').click()
    expect(spectator_marks).to_have_count(6)
    assert all(mark.is_visible() for mark in spectator_marks.all())
    teacher.evaluate("""() => {
        const send = TrainerSession.broadcastEvent;
        TrainerSession.broadcastEvent = (name, data) => {
            if (name === 'board_notes_v1' && data.kind === 'visible_mark' && !window.skippedVisibleMark) {
                window.skippedVisibleMark = true;
                return;
            }
            send(name, data);
        };
    }""")
    area = observer_editor.locator('#boardCv').bounding_box()
    ox, oy = area["x"] + area["width"] * .43, area["y"] + area["height"] * .37
    observer.mouse.move(ox, oy)
    observer.mouse.down()
    observer.mouse.move(ox + 45, oy + 18, steps=8)
    observer.mouse.up()
    first_marks = f.locator('.bd-temporary-marks [data-phase="confirmed"]')
    expect(first_marks).to_have_count(7, timeout=10000)
    assert teacher.evaluate("window.skippedVisibleMark") is True
    observer_editor.locator('#undoBtn').click()
    expect(first_marks).to_have_count(6)
    expect(teacher.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_have_count(6)
    grant_observer.click()

    # Обновление доски посреди того же урока возвращает пометки, разрешение выдаётся заново.
    teacher.reload()
    teacher.evaluate(bs.BOOT_JS)
    teacher.evaluate("openBoard('bA')")
    teacher.wait_for_function("boardActive && B?.id==='bA'")
    expect(teacher.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_have_count(6, timeout=10000)
    if not teacher.locator(".ts-share-pop").is_visible():
        capsule.evaluate("e=>e.click()")
    button.click()
    expect(pen).to_be_visible(timeout=10000)
    editor = next(frame for frame in student.frames if frame.url.startswith("about:srcdoc"))
    editor.wait_for_function("B.objects.length===6")
    previous_editor = editor.frame_element()

    teacher.get_by_role("button", name="Очистить временные пометки").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(0)
    expect(spectator_marks).to_have_count(0)
    # Сначала закрывается старый редактор, потом открывается чистый.
    previous_editor.wait_for_element_state("hidden", timeout=10000)
    expect(pen).to_be_visible(timeout=10000)
    # Пишем стилусом в текущей точке экрана и завершаем урок с незакрытой панелью.
    editor = next(frame for frame in student.frames if frame.url.startswith("about:srcdoc"))
    editor.wait_for_function("typeof guidedView!=='undefined' && guidedView && B.objects.length===0")
    nested.locator('[data-tool="pen"]').click()
    student.mouse.move(x - 40, y - 50)
    student.mouse.down()
    student.mouse.move(x + 8, y - 22, steps=6)
    teacher.evaluate("() => { const v=boardsViewCenter(); boardsSetGuidedView({...v,x:v.x+1200}); }")
    desired = teacher.evaluate("cam.x-boardInset/cam.zoom")
    editor.wait_for_function("v=>Math.abs(cam.x-v)<.2", arg=desired)
    student.mouse.move(x + 28, y - 15, steps=4)
    student.mouse.up()
    editor.wait_for_function("B.objects.length===1")
    span = editor.evaluate(
        "() => {const a=B.objects[0].points.map(p=>p.x);return Math.max(...a)-Math.min(...a)}"
    )
    assert 0 < span < 160, span
    expect(teacher.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_have_count(1)
    if browser.browser_type.name == "chromium":
        device = context.new_cdp_session(student)
        for kind, dx, dy in [("mousePressed", 0, 0), ("mouseMoved", 30, 12), ("mouseReleased", 30, 12)]:
            device.send(
                "Input.dispatchMouseEvent",
                {
                    "type": kind,
                    "x": x + dx,
                    "y": y + dy,
                    "button": "left",
                    "buttons": 0 if kind == "mouseReleased" else 1,
                    "clickCount": 1,
                    "pointerType": "pen",
                    "force": 0.55,
                },
            )
        device.detach()
    else:
        student.mouse.move(x, y)
        student.mouse.down()
        student.mouse.move(x + 30, y + 12, steps=6)
        student.mouse.up()
    expect(teacher.locator('.bd-temporary-marks [data-phase="confirmed"]')).to_have_count(2)
    expect(spectator_marks).to_have_count(2)
    assert teacher.evaluate("JSON.stringify(B.objects)") == saved
    teacher.locator("#tsEnd").click()
    teacher.locator("#tsEndYes").click()
    expect(teacher.locator(".bd-temporary-marks img")).to_have_count(0, timeout=10000)
    expect(student.locator("#ended")).to_contain_text("Занятие завершено")
    teacher.reload()
    teacher.evaluate(bs.BOOT_JS)
    teacher.evaluate("openBoard('bA')")
    teacher.wait_for_function("boardActive && B?.id==='bA'")
    assert teacher.evaluate("JSON.stringify(B.objects)") == saved
    assert student.evaluate("window.__idbWrites||0") == 0
    assert not teacher.evaluate("code=>sessionStorage.getItem('tsBoardNotes:v1:'+code)", code)
    assert not errors, errors
    context.close()


def exercise_group(browser):
    context = browser.new_context()
    errors = []
    teacher, _ = bs.teacher_boards(context)
    teacher.on("pageerror", lambda e: errors.append(str(e)))
    code = teacher.evaluate("TrainerSession.getCode()")
    teacher.evaluate("openBoard('bA')")
    teacher.wait_for_function("boardActive && B?.id === 'bA'")
    original = teacher.evaluate("JSON.stringify(B.objects)")
    teacher.locator(".ts-share-btn").evaluate("e => e.click()")
    group = teacher.locator("#tsNoteAll")
    pages, viewers, pens, buttons = [], [], [], []
    retries = []

    def join(tag, width, height):
        page = bs.P.participant(context, tag, width, height)
        page.on("pageerror", lambda e: errors.append(str(e)))
        if tag == 'R':
            # Один устаревший файл ломает запуск. Следующая попытка должна запросить свежую копию.
            page.route(re.compile(r"/board-note-editor\.js\?tools=2$"), lambda route: route.fulfill(
                content_type="application/javascript",
                body=Path("board-note-editor.js").read_text().replace(
                    "await openBoard(B.id);", "throw Error('пробный сбой');")))
            page.on("request", lambda r: retries.append(r.url) if "board-note-editor.js?tools=2&notes=" in r.url else None)
        if tag == 'Q':
            page.goto(bs.BASE + "/oge8.html")
            page.wait_for_function("window.TrainerSession?.getCode()")
            page.locator(".ts-share-btn").evaluate("e => e.click()")
            page.locator("#tsJoinName").fill("Даша")
            page.locator("#tsJoinInput").fill(code)
            page.locator("#tsJoinInput").press("Enter")
        else:
            page.goto(bs.BASE + "/boards.html?s=" + code)
        viewer = bs.t11.wait_stage(page)
        page.wait_for_function("window.__stageActiveFrame()?.contentWindow?.document.documentElement.classList.contains('bd-viewer-on')")
        viewer = bs.frame(page)
        uid = viewer.evaluate("TrainerSession.clientId()")
        button = teacher.locator(f'#tsDevList [data-device="{uid}"] .ts-note-grant')
        expect(button).to_be_visible(timeout=12000)
        # Шаблон уже запрошен, но до разрешения открывать редактор нельзя.
        viewer.wait_for_function("performance.getEntriesByType('resource').some(r => r.initiatorType==='fetch' && r.name.endsWith('/boards.html'))")
        expect(viewer.locator('iframe.bd-notes-editor')).to_have_count(0)
        pages.append(page)
        viewers.append(viewer)
        pens.append(viewer.frame_locator('iframe.bd-notes-editor').locator('[data-tool="pen"]'))
        buttons.append(button)

    def name(index, value):
        page = pages[index]
        page.locator("#nameBtn").click()
        page.locator("#studentName").fill(value)
        page.locator("#nameSave").click()
        expect(page.locator("#nameBtn")).to_have_text(value.strip() or "Имя")
        label = buttons[index].locator("xpath=ancestor::div[@data-device]").locator(".ts-dev-name")
        expect(label).to_contain_text(value.strip() or 'Устройство')
        assert page.evaluate("localStorage.getItem('tsStage:studentName')") == value.strip()

    join('S', 1100, 740)
    name(0, " Саша ")
    expect(group).to_be_hidden()
    join('Q', 390, 844)
    expect(group).to_have_text("Разрешить пометки всем")
    expect(pages[1].locator("#nameBtn")).to_have_text("Даша")
    expect(teacher.locator(".ts-dev-name").nth(1)).to_contain_text("Даша", timeout=9000)
    # Движок второго редактора запускается, но режим рисования ещё не применён.
    viewers[1].evaluate('''() => {
        const Channel = window.MessageChannel;
        window.MessageChannel = class extends Channel {
            constructor() {
                super();
                const post = this.port1.postMessage.bind(this.port1);
                this.port1.postMessage = data => {
                    if (data.editable === true && !window.releaseMode) {
                        window.releaseMode = () => post(data);
                        return;
                    }
                    post(data);
                };
            }
        };
    }''')
    # После загрузки тоже держим подтверждение: преподаватель ждёт отчёт устройства.
    viewers[1].evaluate('''() => {
        const send = TrainerSession.broadcastEvent;
        TrainerSession.broadcastEvent = (type, data) => {
            if (type === 'board_notes_v1' && data.kind === 'hello' && data.tools === 'ready' &&
                (!window.released || window.pauseReports)) {
                window.releaseReady = () => {
                    window.released = true;
                    window.pauseReports = false;
                    send(type, data);
                };
                return;
            }
            return send(type, data);
        };
    }''')
    start = time.monotonic()
    group.click()
    expect(pens[0]).to_be_visible(timeout=8000)
    viewers[1].wait_for_function("!!window.releaseMode")
    expect(pens[1]).to_be_hidden()
    expect(viewers[1].locator('#bdNoteMode')).to_be_hidden()
    states = teacher.locator('.ts-note-state')
    partial = ['Инструменты готовы', 'Инструменты загружаются у ученика…']
    expect(states).to_have_text(partial)
    expect(group).to_contain_text('готово 1 из 2')
    viewers[1].evaluate('window.releaseMode()')
    expect(pens[1]).to_be_visible(timeout=8000)
    print("Оба пера видны через %.2f с" % (time.monotonic() - start), flush=True)
    expect(states).to_have_text(partial)
    expect(buttons[1]).to_have_text("Отменить выдачу")
    viewers[1].wait_for_function("!!window.releaseReady")
    viewers[1].evaluate("window.releaseReady()")
    expect(states).to_have_text(['Инструменты готовы'] * 2)
    expect(group).to_have_text("Забрать у всех")
    # Устройство остаётся в уроке, но без новых отчётов зелёный статус устаревает.
    viewers[1].evaluate('window.pauseReports = true')
    expect(states).to_have_text(
        ['Инструменты готовы', 'Нет подтверждения от устройства. Нажмите «Обновить».'], timeout=14000)
    expect(group).to_contain_text('готово 1 из 2')
    expect(pens[1]).to_be_visible()
    viewers[1].evaluate('window.releaseReady()')
    expect(states).to_have_text(['Инструменты готовы'] * 2)
    # Два незавершённых штриха видны одновременно. Один ученик не стирает чужой слой.
    for i, (page, pen) in enumerate(zip(pages, pens)):
        pen.click()
        rect = viewers[i].frame_locator("iframe.bd-notes-editor").locator("#boardCv").bounding_box()
        x, y = rect["x"] + rect["width"] * (.35 + .2 * i), rect["y"] + rect["height"] * .43
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 35, y + 20, steps=6)
    expect(teacher.locator('.bd-temporary-marks [data-phase="preview"]')).to_have_count(2)
    for page in pages:
        page.mouse.up()
    confirmed = '.bd-temporary-marks [data-phase="confirmed"]'
    for target in [teacher, *viewers]:
        expect(target.locator(confirmed)).to_have_count(2)
    for viewer in viewers:
        expect(viewer.locator(confirmed + ":visible")).to_have_count(1)
    # Имена могут совпадать. После очистки чужая история отмены и открытое перо сохраняются.
    name(1, "Саша")
    expect(teacher.locator(".ts-dev-name").filter(has_text="Саша")).to_have_count(2)
    second = viewers[1].locator("iframe.bd-notes-editor").element_handle()
    first = viewers[0].locator("iframe.bd-notes-editor").element_handle()
    clear_one = teacher.locator('.ts-note-clear')
    expect(clear_one).to_have_count(2)
    clear_one.first.click()
    first.wait_for_element_state("hidden")
    expect(pens[0]).to_be_visible()
    assert second.is_visible()
    for target in [teacher, *viewers]:
        expect(target.locator(confirmed)).to_have_count(1)
    expect(viewers[0].locator(confirmed + ":visible")).to_have_count(1)
    expect(viewers[1].locator(confirmed + ":visible")).to_have_count(0)
    expect(clear_one.first).to_be_hidden()
    assert next(f for f in pages[0].frames if f.url.startswith("about:srcdoc")).evaluate("B.objects.length") == 0
    buttons[0].click()
    expect(pens[0]).to_be_hidden()
    expect(pens[1]).to_be_visible()
    viewers[1].frame_locator("iframe.bd-notes-editor").locator("#undoBtn").click()
    expect(teacher.locator(confirmed)).to_have_count(0)
    viewers[1].frame_locator("iframe.bd-notes-editor").locator("#redoBtn").click()
    expect(teacher.locator(confirmed)).to_have_count(1)
    buttons[0].click()
    expect(pens[0]).to_be_visible()
    expect(pens[1]).to_be_visible()
    # Поздний вход не даёт прав. Выдача всем не перезагружает уже работающие редакторы.
    editors = [v.locator("iframe.bd-notes-editor").element_handle() for v in viewers]
    join('R', 920, 680)
    expect(group).to_have_text("Разрешить пометки всем")
    group.click()
    expect(pens[2]).to_be_visible(timeout=9000)
    assert retries
    assert all(frame.is_visible() for frame in editors)
    expect(states).to_have_text(['Инструменты готовы'] * 3)
    teacher.locator("#tsNoteClear").click()
    for viewer, pen in zip(viewers, pens):
        expect(viewer.locator(confirmed)).to_have_count(0)
        expect(pen).to_be_visible()
    group.click()
    for viewer in viewers:
        expect(viewer.locator("iframe.bd-notes-editor")).to_have_count(0)
    assert teacher.evaluate("JSON.stringify(B.objects)") == original
    # Повторный вход в том же браузере, изменение и сброс подписи на узком экране.
    pages[1].reload()
    bs.t11.wait_stage(pages[1])
    expect(pages[1].locator("#nameBtn")).to_have_text("Саша")
    pages[1].set_viewport_size({"width": 320, "height": 640})
    name(1, "Мария")
    name(1, "")
    assert pages[1].locator("#bar").evaluate("e => e.getBoundingClientRect().left >= 0 && e.getBoundingClientRect().right <= innerWidth")
    teacher.set_viewport_size({"width": 320, "height": 720})
    colors = set()
    for mode, accent in [('light', 'math'), ('dark', 'phys'), ('light', 'custom')]:
        teacher.evaluate("""([mode, accent]) => {
            document.documentElement.dataset.theme = mode;
            MathhAccent.preview({id:accent, color:'#86539a'});
        }""", [mode, accent])
        expect(group).to_be_visible()
        colors.add(group.evaluate("el => getComputedStyle(el).backgroundColor"))
        assert teacher.locator(".ts-share-scroll").evaluate("""el => {
            const rect = el.getBoundingClientRect();
            return rect.left >= -1 && rect.right <= innerWidth+1 &&
              [...el.querySelectorAll('#tsDevList button:not([hidden]),.ts-dev-name,#tsNoteAll')].every(b => {
                const r = b.getBoundingClientRect();
                return r.left >= rect.left && r.right <= rect.right && b.scrollWidth <= b.clientWidth+1;
              });
        }""")
    assert len(colors) == 3, colors
    assert not errors, errors
    context.close()


def exercise_touch(browser, landscape=False):
    with new_ctx(browser, has_touch=True, is_mobile=True) as ctx:
        teacher_size = (900, 440) if landscape else (1100, 800)
        student_size = (844, 390) if landscape else (390, 844)
        teacher = bs.P.participant(ctx, "T", *teacher_size)
        teacher.goto(bs.BASE + "/boards.html?tsnew=RTYXABCD")
        teacher.wait_for_function("() => TrainerSession.getCode()")
        teacher.evaluate(bs.BOOT_JS)
        teacher.evaluate("() => window.boardsBootReady")
        teacher.evaluate(SEED)
        # Настоящая карточка №12 с формулой перевода градусов Фаренгейта.
        open_trainer(teacher, "oge12", "oge12.html",
                     "__trainerCatalog.openAt('f1',0); curTask=task_f1(-25); renderCurrentTask()")
        ident = add(teacher)[0]["id"]
        close_panel(teacher)
        focus_on(teacher, ident)

        student = bs.P.participant(ctx, "S", *student_size)
        student.goto(bs.BASE + "/boards.html?s=" + teacher.evaluate("TrainerSession.getCode()"))
        viewer = bs.t11.wait_stage(student)
        student.locator("#nameBtn").tap()
        student.locator("#studentName").fill("Лиза")
        student.locator("#nameSave").tap()
        expect(student.locator("#nameBtn")).to_have_text("Лиза")
        answer = field(viewer, ident)
        expect(answer).not_to_be_editable(timeout=15000)
        teacher.locator(".ts-share-btn").evaluate("e => e.click()")
        grant = teacher.locator(".ts-note-grant").first
        expect(grant).to_be_enabled(timeout=15000)
        grant.click()
        writing = viewer.frame_locator('iframe[title="Временные пометки ученика"]')
        expect(writing.locator('[data-tool="pen"]')).to_be_visible(timeout=15000)
        mode = viewer.locator("#bdNoteMode")
        mode.get_by_role("button", name="Ответы").tap()
        expect(answer).to_be_editable()
        answer.tap()
        pad = viewer.locator("#bdAnsPad")
        expect(pad).to_be_visible()
        if landscape:
            viewer.wait_for_function("document.getElementById('bdAnsPad')?.hasAttribute('data-fit')")
        keys = pad.locator(".bap-actions [data-k]")
        expect(keys).to_have_count(2)
        assert keys.evaluate_all("""buttons => buttons.every(button => {
            const bounds = button.getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(button);
            return [...text.getClientRects()].every(r => r.left >= bounds.left - 1 &&
                r.right <= bounds.right + 1 && r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1);
        })"""), "Подпись клавиши выходит за её границы"
        pad.locator('[data-k="-"]').tap()
        pad.locator('[data-k="2"]').tap()
        expect(field(teacher, ident)).to_have_value("-2")
        mode.get_by_role("button", name="Пометки").tap()
        for tool in ("select", "hand"):
            writing.locator(f'[data-tool="{tool}"]').tap()
            expect(answer).to_be_editable()
            answer.tap()
            expect(pad).to_be_visible()
            expect(answer).to_have_value("-2")
            expect(mode.get_by_role("button", name="Ответы")).to_have_attribute("aria-pressed", "true")
            mode.get_by_role("button", name="Пометки").tap()
            expect(writing.locator(f'[data-tool="{tool}"]')).to_be_visible()
        mode.get_by_role("button", name="Ответы").tap()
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
        grant.click()
        expect(mode).not_to_be_visible()


if __name__ == "__main__":
    with bs.t11.local_server(), sync_playwright() as pw:
        with getattr(pw, sys.argv[1] if len(sys.argv) > 1 else "chromium").launch() as browser:
            exercise_group(browser)
            print("Одновременные пометки, отзыв и повторный запуск — готовы", flush=True)
            run(browser)
            print("Пометки и тема в трёх окнах — готовы", flush=True)
            exercise_touch(browser)
            exercise_touch(browser, landscape=True)
            print("Переход к ответу и подписи клавиш в двух ориентациях — готовы", flush=True)
    print("готово")
