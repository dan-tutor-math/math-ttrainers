"""
Единый фон (bg-style.js): главная и все тренажёры.

Проверяет:
  1. по умолчанию («по предмету») крупная клетка у математики и физики,
     у русского, обществознания и английского — чистый фон без узора;
  2. на главной переключение предмета на «Русский» убирает клетку, обратно — возвращает;
  3. выбранный пресет (точки, крупная клетка, чистый) одинаково применяется
     на главной и в тренажёрах любого предмета и переживает перезагрузку;
  4. в настройках из меню «⋯» главной доступны все пресеты;
  5. цветные пятна остались при любом пресете; ошибок JavaScript нет.

Запуск: python3 test_prompt_bg_style.py (сервер поднимается сам).
"""
import contextlib, http.client, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8993
BASE = f"http://127.0.0.1:{PORT}"
HERE = os.path.dirname(os.path.abspath(__file__))
fails = []


def check(cond, msg):
    print(("OK   " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


@contextlib.contextmanager
def server():
    p = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                         cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=1)
                c.request("GET", "/index.html")
                c.getresponse()
                break
            except OSError:
                time.sleep(0.1)
        yield
    finally:
        p.terminate()


def img(page):
    return page.evaluate("getComputedStyle(document.body).backgroundImage")


def kind(page):
    """grid / big / dots / lines / none — по атрибуту и по реальному фону."""
    bg = page.evaluate("document.documentElement.getAttribute('data-bg')")
    css = img(page)
    n_lin = css.count("linear-gradient")
    n_rad = css.count("radial-gradient")
    if bg == "none":
        check(n_lin == 0 and n_rad == 2, f"  без узора только пятна ({n_rad} radial, {n_lin} linear)")
    elif bg in ("grid", "big"):
        check(n_lin == 2 and n_rad == 2, f"  клетка в стиле: {n_lin} linear, {n_rad} radial")
        step = "48px 48px" if bg == "big" else "24px 24px"
        size = page.evaluate("getComputedStyle(document.body).backgroundSize")
        check(size.split(", ")[-2:] == [step, step], f"  размер клетки {step}")
    elif bg == "dots":
        check(n_rad == 3 and n_lin == 0, f"  точки в стиле: {n_rad} radial")
    elif bg == "lines":
        check(n_lin == 1 and n_rad == 2, f"  линейка в стиле: {n_lin} linear")
    return bg


with server(), sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1100, "height": 800})
    errs = []
    page = ctx.new_page()
    page.on("pageerror", lambda e: errs.append(str(e)))
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())

    def open_(name):
        page.goto(f"{BASE}/{name}")
        page.wait_for_timeout(300)
        return kind(page)

    print("1. по умолчанию")
    for name, want in [("index.html", "big"), ("lcm.html", "big"), ("oge8.html", "big"), ("oge7.html", "big"),
                       ("rus_oge.html?n=2", "none"), ("soc_oge.html?n=1", "none"), ("eng_oge.html?n=1", "none"),
                       ("phys_oge.html?n=1", "big"), ("inf_oge.html?n=1", "none")]:
        got = open_(name)
        check(got == want, f"{name}: {got} (ждём {want})")

    print("2. предмет на главной")
    page.goto(f"{BASE}/index.html?subject=rus"); page.wait_for_timeout(300)
    check(kind(page) == "none", "index русский — чистый фон")
    page.evaluate("document.documentElement.setAttribute('data-subject','math')"); page.wait_for_timeout(100)
    check(kind(page) == "big", "index → математика: крупная клетка вернулась")
    page.evaluate("document.documentElement.setAttribute('data-subject','soc')"); page.wait_for_timeout(100)
    check(kind(page) == "none", "index → обществознание: клетки нет")
    page.evaluate("document.documentElement.setAttribute('data-subject','phys')"); page.wait_for_timeout(100)
    check(kind(page) == "big", "index → физика: крупная клетка")
    page.evaluate("document.documentElement.setAttribute('data-subject','inf')"); page.wait_for_timeout(100)
    check(kind(page) == "none", "index → информатика: клетки нет")

    print("3. выбранный пресет везде")
    for preset, files in [("dots", ["index.html", "lcm.html", "rus_oge.html?n=2", "eng_oge.html?n=1"]),
                          ("big", ["oge8.html", "soc_oge.html?n=1"]),
                          ("grid", ["lcm.html", "phys_oge.html?n=1"]),
                          ("none", ["lcm.html", "oge7.html"])]:
        page.goto(f"{BASE}/index.html"); page.evaluate(f"MathhBg.set('{preset}')")
        for f in files:
            got = open_(f)
            check(got == preset, f"{preset} → {f}: {got}")
    page.reload(); page.wait_for_timeout(200)
    check(kind(page) == "none", "выбор пережил перезагрузку")

    print("4. меню «⋯»")
    page.goto(f"{BASE}/index.html"); page.evaluate("MathhBg.set('auto')")
    page.click("#lgMenuToggle"); page.wait_for_timeout(500)
    page.click("#menuFieldSettings")
    background = page.get_by_role("radiogroup", name="Фон страницы")
    presets = background.get_by_role("radio").evaluate_all("inputs => inputs.map(input => input.value)")
    check(presets == ["auto", "none", "grid", "big", "dots", "lines"], "в настройках 6 пресетов")
    for preset in presets[1:]:
        background.locator(f'input[value="{preset}"]').check()
        check(kind(page) == preset, f"из настроек применяется {preset}")

    print("5. тёмная тема")
    background.get_by_role("radio", name="Клетка", exact=True).check()
    page.get_by_role("radiogroup", name="Тема", exact=True).get_by_role("radio", name="Тёмная").check()
    line = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bgp-line').trim()")
    check(line.lower() == "#232a44", f"цвет линий в тёмной теме {line}")

    check(not errs, f"ошибок JavaScript нет {errs}")
    b.close()

print("\nГОТОВО" if not fails else f"\nПРОВАЛЕНО: {len(fails)}")
sys.exit(1 if fails else 0)
