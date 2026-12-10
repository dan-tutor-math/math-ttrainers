"""Временные пометки: настоящий редактор, два окна, транспорт сессии из теста доски."""

import io
from PIL import Image
import json
import sys

from playwright.sync_api import sync_playwright, expect
import test_prompt11_board_stage as bs

bs.t11.PORT = 18987 if "webkit" in sys.argv else 18986
bs.BASE = bs.t11.BASE = bs.P.BASE = f"http://127.0.0.1:{bs.t11.PORT}"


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
    capsule.evaluate("e=>e.click()")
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


if __name__ == "__main__":
    with bs.t11.local_server(), sync_playwright() as pw:
        with getattr(pw, sys.argv[1] if len(sys.argv) > 1 else "chromium").launch() as browser:
            run(browser)
    print("готово")
