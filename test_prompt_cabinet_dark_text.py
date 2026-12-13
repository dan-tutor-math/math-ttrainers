"""Контраст текста на настоящих поверхностях пяти разделов кабинета, с тестовой базой."""
import io
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image
from playwright.sync_api import expect, sync_playwright

from test_prompt_cabinet_exam_grid import QuietHandler
from test_prompt_cabinet_payments import B1, FIXED_NOW_JS, STATE, VANYA, seed


def luminance(rgb):
    channels = [v / 255 for v in rgb[:3]]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in channels]
    return sum(value * weight for value, weight in zip(linear, (.2126, .7152, .0722)))


def check_text(page, selector, expected=None):
    item = page.locator(selector).filter(visible=True).first
    expect(item).to_be_visible()
    # Canvas приводит oklch и color-mix к sRGB одинаково в обоих движках.
    rgb = item.evaluate("""el => {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = getComputedStyle(el).color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
    }""")
    if expected:
        assert max(abs(a - b) for a, b in zip(rgb, bytes.fromhex(expected))) <= 3, (selector, rgb, expected)
    # Снимаем фон без букв и пиктограмм, чтобы учесть стекло и градиент.
    background = "*{-webkit-text-fill-color:transparent!important;text-shadow:none!important} svg{visibility:hidden!important}"
    image = Image.open(io.BytesIO(item.screenshot(style=background))).convert("RGB")
    w, h = image.size
    points = [image.getpixel((int(w*x), int(h*.5))) for x in (.25, .5, .75)]
    fg = luminance(rgb)
    worst = min((max(fg, bg) + .05) / (min(fg, bg) + .05) for bg in map(luminance, points))
    assert worst >= 4.5, (selector, rgb, points, round(worst, 2))
    return rgb


def shot(page, name):
    if folder := os.environ.get("MATHH_CONTRAST_SHOTS"):
        path = Path(folder) / (name + ".png")
        path.parent.mkdir(parents=True, exist_ok=True)
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=path, animations="disabled")


def set_accent(page, accent_id, color=None):
    page.wait_for_function("() => window.MathhThemeProfile?.info().canWrite")
    page.evaluate("""([id, color]) => MathhThemeProfile.write(
        MathhThemeProfile.info().mobile ? 'device' : 'section',
        {accent: id ? {id, color} : null}
    )""", [accent_id, color])


def run(browser, base, width):
    data = seed()
    next(p for p in data["lesson_students"] if p["id"] == "v20")["status"] = "move"
    STATE["db"] = json.dumps(data)
    with B1.new_context(browser, bar_open=False) as ctx:
        ctx.add_init_script(FIXED_NOW_JS)
        ctx.add_init_script("localStorage.setItem('cabinet:schedule:view','grid')")
        page = ctx.new_page()
        page.set_viewport_size({"width":width, "height":840})
        page.emulate_media(color_scheme="dark", reduced_motion="reduce")
        page.goto(base + "/cabinet.html#/schedule/2026-11-18")
        set_accent(page, "soc")
        planned = '[data-id="L18"] .sc-pt'
        time_color = check_text(page, planned)
        assert time_color[1] > time_color[0] + 30, time_color
        check_text(page, '[data-id="L17"] .sc-pt', bytes(time_color).hex())
        check_text(page, '[data-id="L20"] .sc-pt', "c6ced5")
        expect(page.locator('[data-id="L20"] .sc-pt')).to_have_css("text-decoration-line", "line-through")
        check_text(page, "#scWeekSum", "87d5a4")
        page.evaluate("ScheduleSync.configure('https://old.example.test', 'fixture')")
        page.locator("#scStepsToggle").click()
        check_text(page, "#scSteps .sc-step.ok", "a7b9ba")
        page.evaluate("ScheduleSync.configure(null, null)")
        check_text(page, "#scUndo:disabled", "91a6a6")
        expect(page.locator("#scUndo")).to_be_disabled()
        expect(page.locator("#scUndo")).to_have_css("opacity", "1")
        if width > 620:
            page.locator(planned).scroll_into_view_if_needed()
            shot(page, "Расписание")
        for palette, custom in ([(None, None)] + [(key, None) for key in ("math", "inf", "phys", "rus", "soc", "eng")]
                                + [("custom", shade) for shade in ("#000000", "#ffffff", "#ffff00", "#902bbd")]):
            set_accent(page, palette, custom)
            check_text(page, planned)
            check_text(page, "#scLook")
            check_text(page, "#scToday[aria-current]")
            check_text(page, "#scViews button.on")
        set_accent(page, "soc")
        page.locator('[data-id="L18"] [data-p]').first.click()
        check_text(page, ".sc-scard .cab-timing-time button", bytes(time_color).hex())
        set_accent(page, "custom", "#ffffff")
        check_text(page, ".sc-av")
        page.locator('.sc-scard [data-openl]').click()
        check_text(page, ".sp-pay a")
        page.keyboard.press("Escape")
        set_accent(page, "soc")
        page.locator('.sc-views [data-v="list"]').click()
        check_text(page, '.rw-row[data-id="L18"] .rw-time', bytes(time_color).hex())
        for mode in ("tpl", "groups"):
            page.locator(f'[data-mode="{mode}"]').click()
            check_text(page, '.sc-modes button:not(.on)', "bdc8c8")

        def visit(tab):
            page.locator(f'.tabs [data-tab="{tab}"]').click()

        visit("students")
        check_text(page, ".cs-tbl th", "b8c5c6")
        check_text(page, ".cs-total b", "87d5a4")
        check_text(page, "#csAdd")
        page.goto(base + "/cabinet.html#/students/" + VANYA)
        check_text(page, 'label[for="cName_in"]', "bdc8c8")
        check_text(page, "#lesBox .cab-timing-time button", bytes(time_color).hex())
        set_accent(page, "custom", "#ffffff")
        check_text(page, "#cArch")
        set_accent(page, "soc")
        visit("payments")
        check_text(page, "#payGot b", "87d5a4")
        check_text(page, ".pay-remind-head small", "b8c5c6")
        if width > 620:
            shot(page, "Оплаты")
        visit("stats")
        check_text(page, "#stIncome small", "b8c5c6")
        check_text(page, "#stIncome .st-d.up", "87d5a4")
        visit("settings")
        check_text(page, "#setBoardHint", "b8c5c6")
        check_text(page, '#segMin button:not(.on)', "bdc8c8")
        page.emulate_media(color_scheme="light")
        expect(page.locator("html")).to_have_attribute("data-theme","light")
        expect(page.locator("#setBoardHint")).to_have_css("color", "rgb(110, 110, 115)")
        page.emulate_media(color_scheme="dark")
        expect(page.locator("html")).to_have_attribute("data-theme","dark")
        check_text(page, "#setBoardHint", "b8c5c6")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=Path(__file__).parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        for engine, width in [(pw.chromium, 1360), (pw.webkit, 390)]:
            with engine.launch() as browser:
                run(browser, f"http://127.0.0.1:{server.server_port}", width)
                print(f"{engine.name}, {width} px — готово")
