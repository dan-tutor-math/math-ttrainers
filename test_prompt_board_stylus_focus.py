"""Фокус после касания пером без сопутствующего события мыши."""

import sys

from playwright.sync_api import expect, sync_playwright

import test_prompt69_board_tools as env
from test_prompt89_image_store import PNG

env.PORT = 19780 if "--webkit" in sys.argv else 19779
env.BASE = f"http://127.0.0.1:{env.PORT}"


def pen_drag(page, surface, y_offset=0):
    x, y = surface.evaluate("""(canvas, offset) => {
        const r = canvas.getBoundingClientRect();
        const y = Math.round(r.top + r.height / 2 + offset);
        for (let x = Math.round(r.left + r.width / 2); x > r.left + 20; x -= 30) {
            if ([x, x + 24].every(px => document.elementFromPoint(px, y) === canvas)) return [x, y];
        }
        throw new Error('Нет свободной точки на холсте');
    }""", y_offset)
    if page.context.browser.browser_type.name == "webkit":
        # Проверяем также случай, когда драйвер передаёт касание как нажатие мыши.
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 24, y, steps=3)
        page.mouse.up()
        return
    cdp = page.context.new_cdp_session(page)
    try:
        for event, dx, buttons in (
            ("mousePressed", 0, 1),
            ("mouseMoved", 12, 1),
            ("mouseMoved", 24, 1),
            ("mouseReleased", 24, 0),
        ):
            cdp.send("Input.dispatchMouseEvent", {
                "type": event, "x": x + dx, "y": y, "pointerType": "pen",
                "button": "none" if event == "mouseMoved" else "left",
                "buttons": buttons, "clickCount": int(event != "mouseMoved"),
                "force": 0.5 if buttons else 0,
            })
    finally:
        cdp.detach()


def run(browser, engine):
    errors = []
    page = env.open_board(browser.new_context(), errors=errors)
    page.locator("#imageFileInput").set_input_files({
        "name": "photo.png", "mimeType": "image/png", "buffer": PNG,
    })
    page.locator("#imgModalInsert").click()
    page.wait_for_function("B.objects.length === 1 && B.objects[0].type === 'image'")
    image = page.evaluate("B.objects[0].id")
    env.pick_tool(page, "pen")

    page.evaluate("""() => {
        const frame = Object.assign(document.createElement('iframe'), {
            id: 'previousFocus', srcdoc: '<input aria-label="Другое поле">',
        });
        frame.style.cssText = 'position:fixed;top:185px;left:370px;width:210px;height:75px;z-index:3000';
        document.body.append(frame);
        document.addEventListener('pointerdown', e => {
            if (['boardCv', 'bdRefDrawCanvas'].includes(e.target.id)) e.preventDefault();
        }, true);
    }""")
    previous = page.frame_locator("#previousFocus").get_by_role("textbox")
    board = page.locator("#boardCv")
    previous.focus()
    expect(previous).to_be_focused()
    # Имитируем окно, которое принимает запрос только при отпускании пера.
    page.evaluate("""() => {
        const hasFocus = document.hasFocus.bind(document), focus = window.focus;
        const attempts = window.penFocusAttempts = [];
        let released = false;
        canvas.addEventListener('pointerup', () => { released = true; }, {capture:true, once:true});
        document.hasFocus = () => false;
        window.focus = () => {
            attempts.push(released ? 'up' : 'down');
            if (released){
                document.hasFocus = hasFocus;
                window.focus = focus;
            }
        };
    }""")
    pen_drag(page, board)
    expect(board).to_be_focused()
    assert page.evaluate("penFocusAttempts") == ["down", "up"]
    pen_drag(page, board, 15)
    page.wait_for_function("B.objects.filter(o => o.type === 'pen').length === 2")
    objects = page.evaluate("B.objects.map(o => o.id)")
    for undo in ("Meta+z", "Control+z"):
        page.keyboard.press(undo)
        assert page.evaluate("B.objects.map(o => o.id)") == [image, objects[1]]
        page.keyboard.press("Meta+Shift+z")
        assert page.evaluate("B.objects.map(o => o.id)") == objects
    page.keyboard.press("4")
    assert page.evaluate("tool") == "eraser"

    # В заметках та же клавиша должна управлять отдельной историей.
    page.locator("#bdRefToggle").click()
    page.evaluate("""() => {
        B.refPanel.mode = 'text'; B.refPanel.textMode = 'draw';
        applyRefPanel(); rfResizeCanvas();
    }""")
    env.pick_tool(page, "pen")
    previous.focus()
    notes = page.locator("#bdRefDrawCanvas")
    pen_drag(page, notes)
    expect(notes).to_be_focused()
    assert page.evaluate("rfObjects().length") == 1
    page.keyboard.press("Meta+z")
    assert page.evaluate("rfObjects().length") == 0
    assert page.evaluate("B.objects.map(o => o.id)") == objects
    page.locator("#bdRefToggle").click()

    env.pick_tool(page, "text")
    pen_drag(page, board, -110)
    editor = page.locator(".bd-text-editor textarea")
    expect(editor).to_be_focused()
    page.keyboard.type("Текст")
    page.keyboard.press("Meta+z")
    expect(editor).to_be_focused()
    assert page.evaluate("B.objects.map(o => o.id)") == objects
    page.keyboard.type("Черновик")
    pen_drag(page, board, 150)
    expect(editor).to_have_count(0)
    expect(board).to_be_focused()
    assert page.evaluate("B.objects.at(-1).type") == "text"
    assert not errors, errors
    print(f"{engine} — перо возвращает фокус, отмена сохраняет фото, ввод текста работает")


if __name__ == "__main__":
    engine = "webkit" if "--webkit" in sys.argv else "chromium"
    with env.local_server(), sync_playwright() as pw:
        browser = getattr(pw, engine).launch()
        try:
            run(browser, engine)
        finally:
            browser.close()
