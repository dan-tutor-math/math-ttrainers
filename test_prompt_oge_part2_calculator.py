"""Обычный и расширенный калькуляторы в реальных полях второй части ОГЭ."""
import json

from playwright.sync_api import sync_playwright

from test_prompt14_keypad_everywhere import local_server, new_ctx, url_of
from test_prompt_keypad_mobile_landscape import geometry_issues


PAD = "#bdAnsPad.open"
FIELD = "#answerArea .answer-input"
SYMBOLS = {"[", "]", "(", ")", "√", "±", "/", "+", ";", "∞", "-∞", "+∞", "∪", "∩", "π"}


def check_symbol_rows(pad):
    boxes = pad.locator("[data-k]").evaluate_all("""buttons => Object.fromEntries(buttons.map(b => {
        const {left, top, right, width} = b.getBoundingClientRect();
        return [b.dataset.k, {left, top, right, width}];
    }))""")
    for row in [("/", "π"), ("(", ")", "[", "]"), ("∞", "+∞", "-∞", "∪", "∩")]:
        for left, right in zip(row, row[1:]):
            a, b = boxes[left], boxes[right]
            assert abs(a["top"] - b["top"]) <= 1, (left, right, "перенос строки")
            assert 0 < b["left"] - a["right"] <= 5, (left, right, "зазор")
            assert abs(a["width"] - b["width"]) <= 1, (left, right, "разная ширина")
    if pad.get_attribute("data-fit") != "wide":
        assert abs(boxes["("]["left"] - boxes["∞"]["left"]) <= 1
        assert abs(boxes["]"]["right"] - boxes["∩"]["right"]) <= 1


def exercise(page, touch):
    def activate(locator):
        if touch:
            locator.tap()
        else:
            locator.click()

    pad = page.locator(PAD)

    def press(*keys):
        for key in keys:
            activate(pad.locator(f'[data-k={json.dumps(key, ensure_ascii=False)}]'))

    page.goto(url_of("oge_part2.html?n=20&t=20.0"))
    field = page.locator(FIELD)
    field.wait_for()
    assert not pad.is_visible()
    activate(field)
    assert pad.get_by_role("button", name="Расширенный калькулятор").is_visible()
    assert not pad.locator('[data-k="["]').count()
    press("1", "3")
    field.evaluate("e => e.setSelectionRange(1,2)")
    press("mode", "[", "]", "mode")
    assert field.input_value() == "1[]"
    assert field.evaluate("e => document.activeElement === e && e.selectionStart === 3")
    press("mode", "close")
    activate(field)
    assert not pad.locator('[data-k="√"]').count()
    press("mode")
    assert SYMBOLS <= set(pad.locator("[data-k]").evaluate_all("bs => bs.map(b => b.dataset.k)"))
    check_symbol_rows(pad)
    if touch:
        page.set_viewport_size({"width": 667, "height": 375})
        page.wait_for_function("() => document.querySelector('#bdAnsPad[data-fit]')")
        assert not (issues := geometry_issues(field, SYMBOLS | {"mode"})), issues
        check_symbol_rows(pad)
    field.fill("")
    press("(", "-∞", ";", "-", "3", "]", "∪", "[", "0", ";", "3", "]", "∩", "(", "0", ";", "+∞", ")", "check")
    assert page.evaluate("S.correct"), "Не засчитано объединение с пересечением промежутков"

    page.goto(url_of("oge_part2.html?n=20&t=20.fipi.CC11F7"))
    activate(field)
    press("mode", "4", "±", "√", "7", "check")
    assert page.evaluate("S.correct"), "Не засчитаны два корня в записи с ±"

    page.goto(url_of("oge_part2.html?n=22&t=22.0"))
    activate(field)
    press("mode", "m", "=", "0")
    assert field.input_value() == "m=0"
    if touch:
        field.evaluate("e => e.setSelectionRange(0,1)")
        press("kbd")
        pad.wait_for(state="hidden")
        assert field.evaluate("e => e === document.activeElement && e.inputMode === 'text' && e.selectionEnd === 1")
    else:
        press("close")
        page.locator("#addRailToggle").click()
        page.locator('.add-qty-btn[data-n="1"]').click()
        extra_field = page.locator(".added-task-card .answer-input").first
        activate(extra_field)
        press("mode", "[", "]")
        assert extra_field.input_value() == "[]" and field.input_value() == "m=0"

    page.goto(url_of("ege_prof.html?n=7&t=8.1"))
    activate(field.first)
    assert pad.is_visible() and not pad.locator('[data-k="mode"]').count()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine, touch in (("chromium", False), ("webkit", True)):
            browser = getattr(pw, engine).launch()
            device = pw.devices["iPhone SE"] if touch else {"viewport": {"width": 1440, "height": 900}}
            ctx = new_ctx(browser, **device)
            ctx.route("**/supabase-js.umd.js", lambda route: route.fulfill(content_type="application/javascript", body=""))
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                exercise(page, touch)
                # WebKit откладывает следующее измерение при анимации высоты карточки.
                assert not [e for e in errors if e != "ResizeObserver loop completed with undelivered notifications."], errors
                print("OK", engine, flush=True)
            finally:
                browser.close()
    print("Готово")
