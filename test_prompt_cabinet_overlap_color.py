"""Заливка и обводка полупараллелок в «Строках» следуют за темой или выбором учителя."""
import json

from playwright.sync_api import expect, sync_playwright

from test_prompt_b1_student_memory import BASE, STATE, local_server
from test_prompt_cabinet_payments import B1, FIXED_NOW_JS, OWNER, PETYA, lesson, person, seed, wait_db


def colors(frame):
    # Браузеры по-разному записывают color-mix в CSSOM, сравниваем реальные RGBA.
    return frame.evaluate("""el => {
      const style = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      return [style.backgroundColor, style.borderTopColor].map(value => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      });
    }""")


def check_color(frame, hex_color):
    rgb = bytes.fromhex(hex_color[1:])
    fill, border = colors(frame)
    assert 0 < fill[3] < border[3] < 255, (fill, border)
    for actual in (fill, border):
        assert all(abs(a - b) < 10 for a, b in zip(actual, rgb)), (actual, hex_color)


def run(browser, width):
    data = seed()
    settings = data["teacher_settings"][0]["settings"]
    settings["planner"] = {"span": "week", "pal": "contrast", "grp": "names", "end": False}
    settings["cabinetPalette"] = {"owner": OWNER, "subject": "math"}
    data["lessons"].append(lesson("overlap", "2026-11-18", 930))
    data["lesson_students"].append(person("overlap-p", "overlap", PETYA, "plan"))
    STATE["db"] = json.dumps(data)
    ctx = B1.new_context(browser, bar_open=False)
    ctx.add_init_script(FIXED_NOW_JS)
    ctx.add_init_script("localStorage.setItem('cabinet:schedule:view','list')")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_viewport_size({"width": width, "height": 850})
    page.emulate_media(color_scheme="light")
    page.goto(f"{BASE}/cabinet.html#/schedule/2026-11-18")
    frame = page.locator(".rw-frame").filter(has=page.locator('[data-id="overlap"]'))
    expect(frame.locator(".rw-row")).to_have_count(2)
    check_color(frame, "#004c99")
    assert not page.locator('.rw-frame [data-id="L20"]').count()

    def palette(subject):
        page.locator('[data-tab="settings"]').click()
        page.locator(f'#cabPalettes [data-palette="{subject}"]').click()
        expect(page.locator("#cabPaletteNote")).to_have_text("Сохранено")
        page.locator('[data-tab="schedule"]').click()
        expect(frame).to_be_visible()

    palette("soc")
    check_color(frame, "#17694f")
    page.locator("#scLook").click()
    menu = page.locator(".gm-look.on")
    picker = menu.get_by_label("Свой цвет", exact=True)
    expect(picker).to_have_value("#17694f")
    picker.fill("#b12985")
    check_color(frame, "#b12985")
    assert wait_db(page, lambda d: d["teacher_settings"][0]["settings"]["planner"].get("overlapColor") == "#b12985")
    page.keyboard.press("Escape")
    palette("rus")
    check_color(frame, "#b12985")

    # Чистая копия вида на устройстве: свой цвет должен прийти с аккаунта.
    page.evaluate("""() => {
      localStorage.removeItem('cabinet:schedule:look');
      localStorage.removeItem('teacher:settings:v1');
    }""")
    page.reload()
    page.wait_for_function("() => TeacherSettings.get().planner?.overlapColor === '#b12985'")
    check_color(frame, "#b12985")
    page.locator("#scLook").click()
    expect(picker).to_have_value("#b12985")
    menu.get_by_text("Как в теме", exact=True).click()
    check_color(frame, "#9e2a47")
    page.keyboard.press("Escape")
    page.locator("#scUndo").click()
    check_color(frame, "#b12985")
    page.locator("#scLook").click()
    menu.get_by_text("Сбросить вид", exact=True).click()
    check_color(frame, "#9e2a47")
    assert wait_db(page, lambda d: d["teacher_settings"][0]["settings"]["planner"]["overlapColor"] is None)
    page.emulate_media(color_scheme="dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    fill, border = colors(frame)
    assert all(red > blue > green for red, green, blue, _ in (fill, border))
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 375)]:
            browser = engine.launch()
            run(browser, width)
            browser.close()
            print(f"[OK] {engine.name}, {width} px — тема, свой цвет, загрузка с аккаунта, сброс и отмена")
