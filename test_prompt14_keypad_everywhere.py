"""Поле открывает панель Mathh. Проверки проходят через страницы каждого семейства тренажёров."""
import contextlib
import functools
import http.server
import json
import os
import sys
import threading

from playwright.sync_api import sync_playwright

BASE = None
HERE = os.path.dirname(os.path.abspath(__file__))

PAGES = {
    **dict.fromkeys(("addition", "subtraction", "multiplication", "division", "addition_embed",
                     "subtraction_embed", "multiplication_embed", "division_embed", "fraction_multiply",
                     "fraction_divide", "linear", "quadratic", "gcd", "lcm"), "intro"),
    **dict.fromkeys(("oge1_5", "oge6", "oge7", "oge8", "oge10", "oge12", "oge14", "powers",
                     "oge9", "oge15_18", "ege_prof.html?n=7", "ege_prof.html?n=15",
                     "ege_base.html?n=7", "oge_part2.html?n=20"), "cards"),
    "neg_pos": "worksheet", "sostav": "worksheet",
    "percent": "tile", "logarithms": "tile", "trig_equations": "tile:egeArg",
}
CHOICE_ONLY = ["oge11", "oge13", "oge19"]

CARDS = "#modesGrid .mode-card:not(.soon), #protoList .mode-card, #pickerArea .modes .mode-card"
PAD = "#bdAnsPad.open"
# Выбираем поле по разметке страницы, независимо от распознавания в самой клавиатуре.
FIELDS = ("input.qa-input, input.answer-input, input.num, input.frac-cell, .leaf input.ans, "
          "#answerInput, #stepInput, #finalInput, input.mixed-box, #inputRow #ans, #inputArea input[type=text]")


def answer_fields(page):
    return [el for el in page.locator(FIELDS).all() if el.is_visible() and el.is_editable()]


FAILS = []


def new_ctx(browser, **kw):
    # Всё наружу обрывается: открытая «как есть» страница из песочницы идёт в
    # настоящую базу и заводит там сессию (раздел 8 HANDOFF). Клавиатуре
    # сеть не нужна
    ctx = browser.new_context(**kw)
    ctx.route("https://**/*", lambda route: route.abort())
    return ctx


def check(name, ok, info=""):
    print(("[OK] " if ok else "[FAIL] ") + name + ("" if ok else f" — {info}"))
    if not ok:
        FAILS.append(name)


@contextlib.contextmanager
def local_server():
    global BASE
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass

    handler = functools.partial(QuietHandler, directory=HERE)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        BASE = "http://127.0.0.1:" + str(server.server_port)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield
        finally:
            server.shutdown()
            thread.join()


def url_of(key):
    slug = key.split('#')[0]
    return f"{BASE}/{slug}" if '.html' in slug else f"{BASE}/{slug}.html"


def kp_visible(page):
    return page.locator(PAD).is_visible()


def open_task(page, key, how):
    page.goto(url_of(key))
    page.wait_for_timeout(350)
    if how == "intro":
        if key.endswith("_embed"):
            first, second = (("#customDividend", "#customDivisor") if key == "division_embed"
                             else ("#customTop", "#customBottom"))
            page.locator(first).fill("18")
            page.locator(second).fill("3")
            page.locator("#customGoBtn").click()
            if key != "division_embed":
                page.locator("#goBtn").click()
            if key == "subtraction_embed":
                page.locator("#ansYes").click()
        else:
            page.locator(".qa-panel input").first.wait_for(timeout=4000)
    elif key == "oge7":
        # В случайной задаче первый учебный шаг иногда требует слово «да».
        # У демоверсии первый шаг всегда просит число.
        page.locator('.mode-card[data-id="demo2027"]').click()
        page.locator("#tabLearn").click()
        page.locator("#stepInput").wait_for()
        page.wait_for_timeout(450)
    elif how == "worksheet":
        if key == "sostav":
            # «Пары» гарантируют окна для ввода. Другие упражнения могут предлагать только выбор.
            for mode in page.locator("[data-mode][aria-pressed=true]:not([data-mode=pair])").all():
                mode.click()
            pair = page.locator("[data-mode=pair][aria-pressed=false]")
            if pair.count():
                pair.click()
        page.click("#start")
    elif how.startswith("tile"):
        sel = ".tile[data-pid='" + how.split(':')[1] + "']" if ':' in how else ".tile:not(.mix)"
        page.locator(sel).first.click()
        if page.locator("#pkStart").is_visible():
            page.click("#pkStart")
        for _ in range(15):
            if answer_fields(page) or not page.evaluate("typeof newTask === 'function'"):
                break
            page.evaluate("newTask()")
            page.wait_for_timeout(100)
    else:
        for index in range(page.locator(CARDS).count()):
            if index:
                page.goto(url_of(key))
            page.locator(CARDS).nth(index).evaluate("e => e.click()")
            page.wait_for_timeout(250)
            if answer_fields(page):
                break
            if page.locator("#tabLearn").is_visible():
                page.click("#tabLearn")
                page.wait_for_timeout(350)
                if answer_fields(page):
                    break
    fields = answer_fields(page)
    assert fields, f"{key}: после выбора задания отсутствует поле"
    return fields[0]


def press(page, key):
    # Горизонтальные пробелы, кавычки и скобки в значениях CSS-селектора экранирует JSON.
    page.locator(f'{PAD} [data-k={json.dumps(key, ensure_ascii=False)}]').click(timeout=3000)


def test_all(browser):
    for key, how in PAGES.items():
        ctx = new_ctx(browser, viewport={"width": 1400, "height": 900})
        try:
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            field = open_task(page, key, how)
            check(f"{key}: выбор задания не открыл панель", not kp_visible(page))
            field.click()
            page.locator(PAD).wait_for(timeout=3000)
            keys = page.locator(PAD + " [data-k]").evaluate_all("bs => bs.map(b => b.dataset.k)")
            check(f"{key}: есть цифры, минус, запятая, удаление и проверка",
                  set("0123456789-").union({"back", "check"}) <= set(keys)
                  and any(k in keys for k in (",", ", ")), str(keys))
            field.evaluate("e => { window.__events = 0; e.addEventListener('input', () => ++window.__events); }")
            old = field.input_value()
            press(page, "7")
            check(f"{key}: клавиша пишет в выбранное поле", "7" in field.input_value() and page.evaluate("__events") == 1)
            press(page, "back")
            check(f"{key}: стирание возвращает исходное значение", field.input_value() == old)
            check(f"{key}: без ошибок JS", not errors, str(errors))
        except Exception as exc:
            check(f"{key}: взаимодействие с клавиатурой", False, str(exc))
        finally:
            ctx.close()


# ─── 3, 4. «ответ сразу» и свои клавиши ───
def test_quick_answer(browser):
    ctx = new_ctx(browser, viewport={"width": 1400, "height": 900})
    page = ctx.new_page()
    page.goto(f"{BASE}/addition.html")
    page.wait_for_timeout(700)
    check("Сложение: до касания поле «ответ сразу» без клавиатуры", not kp_visible(page))
    field = page.locator(".qa-panel .qa-input")
    field.click()
    for ch in ("-", "2", ",", "5"):
        press(page, ch)
    check("Сложение: в поле с целым ответом кнопками вводится −2,5", field.input_value() == "-2,5")
    field.fill("")
    ans = page.evaluate("String(P.topVal + P.bottomVal)")
    for ch in ans:
        press(page, ch)
    v = page.evaluate("document.querySelector('.qa-panel .qa-input').value")
    check("Сложение: цифры ушли в поле «ответ сразу»", v == ans, f"{v!r} ≠ {ans!r}")
    press(page, 'check')
    page.wait_for_timeout(300)
    check("Сложение: «Ввод» проверяет ответ сразу — засчитан", page.evaluate("S.quick && S.quick.res") == 'ok',
          str(page.evaluate("S.quick")))
    page.wait_for_timeout(500)
    check("Сложение: ответ засчитан, полей нет — клавиатура спряталась", not kp_visible(page))

    # после «Начать» клавиатура пишет в поле шага, даже если курсор был в «ответ сразу».
    # Новый контекст: решённый пример страница помнит и после перезагрузки
    ctx.close()
    ctx = new_ctx(browser, viewport={"width": 1400, "height": 900})
    page = ctx.new_page()
    page.goto(f"{BASE}/addition.html")
    page.wait_for_timeout(700)
    page.click('.qa-panel .qa-input')
    page.click('#goBtn')
    page.wait_for_timeout(400)
    check("Сложение: автопереход к шагу не открывает панель", not kp_visible(page))
    page.locator("#inputArea input").first.click()
    press(page, '3')
    st = page.evaluate("""() => ({ qa: document.querySelector('.qa-panel .qa-input').value,
        step: [...document.querySelectorAll('.panel input')].filter(i => !i.classList.contains('qa-input') && i.offsetParent).map(i => i.value) })""")
    check("Сложение: после «Начать» «3» — в поле шага, а не в «ответ сразу»", st["qa"] == '' and '3' in st["step"], str(st))

    # дроби: «/» и пробел
    page.goto(f"{BASE}/fraction_multiply.html")
    page.wait_for_timeout(700)
    page.click(".qa-panel .qa-input")
    for ch in ['1', ' ', '3', '/', '4']:
        press(page, ch)
    v = page.evaluate("document.querySelector('.qa-panel .qa-input').value")
    check("Умножение дробей: «1 3/4» набирается с клавиатуры", v == '1 3/4', repr(v))

    # квадратные: «;» и «нет»
    page.goto(f"{BASE}/quadratic.html")
    page.wait_for_timeout(700)
    page.click(".qa-panel .qa-input")
    for ch in ['2', ';', '-', '5']:
        press(page, ch)
    v = page.evaluate("document.querySelector('.qa-panel .qa-input').value")
    check("Квадратные: корни через «;»", v == '2;-5', repr(v))
    press(page, 'нет корней')
    v = page.evaluate("document.querySelector('.qa-panel .qa-input').value")
    check("Квадратные: «нет» пишет «нет корней» вместо набранного", v == 'нет корней', repr(v))

    # НОД: запятая по-прежнему разделяет делители «, »
    page.goto(f"{BASE}/gcd.html")
    page.wait_for_timeout(700)
    page.click('#levels .lvl[data-id="1"]')
    field = page.locator("#ans")
    field.click()
    field.fill("")
    for ch in ["1", ", ", "2"]:
        press(page, ch)
    check("НОД: запятая разделяет введённые делители", field.input_value() == "1, 2", field.input_value())
    ctx.close()


# ─── 5. ввод в место курсора и maxlength ───
def test_caret(browser):
    ctx = new_ctx(browser, viewport={"width": 1400, "height": 900})
    page = ctx.new_page()
    open_task(page, "oge8", "cards").click()
    page.evaluate("() => { const i = document.getElementById('answerInput'); i.value = '12'; i.focus(); i.setSelectionRange(1, 1); }")
    press(page, '5')
    v = page.evaluate("document.getElementById('answerInput').value")
    check("ОГЭ №8: цифра встаёт в место курсора (1|2 → 152)", v == '152', repr(v))
    page.evaluate("() => document.getElementById('answerInput').setSelectionRange(2, 2)")
    press(page, 'back')
    v = page.evaluate("document.getElementById('answerInput').value")
    check("ОГЭ №8: «Стереть» убирает символ перед курсором (15|2 → 12)", v == '12', repr(v))
    field = page.locator("#answerInput")
    field.evaluate("e => { e.maxLength=3; e.value='123'; e.setSelectionRange(3,3); }")
    press(page, '4')
    check("maxlength соблюдается", field.input_value() == '123')
    ctx.close()


# ─── 6. тренажёры с выбором ответа: полей ввода нет ───
def test_choice_only(browser):
    ctx = new_ctx(browser, viewport={"width": 1400, "height": 900})
    page = ctx.new_page()
    for slug in CHOICE_ONLY:
        page.goto(f"{BASE}/{slug}.html")
        page.wait_for_timeout(600)
        n = len(page.query_selector_all(CARDS))
        found = []
        for k in range(n):
            page.goto(f"{BASE}/{slug}.html")
            page.wait_for_timeout(400)
            cards = page.query_selector_all(CARDS)
            if len(cards) <= k:
                break
            # после перезагрузки страница открывает последний тип, и список
            # типов скрыт — жмём карточку из кода, обработчик тот же
            cards[k].evaluate("e => e.click()")
            page.wait_for_timeout(400)
            found += page.evaluate("""() => [...document.querySelectorAll('input, textarea')].filter(i =>
                i.offsetParent && !/^cp[RGB]$/.test(i.id) && !i.closest('.ts-share-pop, .board-toolbar')).map(i => i.id || i.className)""")
        check(f"{slug}: во всех {n} типах ответ выбирают кнопками — полей ввода нет", n > 0 and not found, str(found[:5]))
    ctx.close()


def test_signed_numbers(browser):
    ctx = new_ctx(browser)
    page = ctx.new_page()
    for decimal in (False, True):
        page.goto(url_of("neg_pos"))
        switch = page.locator("#dec")
        if (switch.get_attribute("aria-checked") == "true") != decimal:
            switch.click()
        page.click("#start")
        field = page.locator(".leaf input.ans").first
        field.click()
        keys = page.locator(PAD + " [data-k]").evaluate_all("bs => bs.map(b => b.dataset.k)")
        mode = "десятичные" if decimal else "целые"
        check(f"Действия с отрицательными, {mode}: доступны минус и запятая",
              "-" in keys and "," in keys, str(keys))
        for key in ("-", "2", ",", "5"):
            press(page, key)
        check(f"Действия с отрицательными, {mode}: набрано −2,5", field.input_value() == "-2,5")
    ctx.close()


def test_device_switch(browser):
    ctx = new_ctx(browser, viewport={"width": 375, "height": 800}, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    page.goto(url_of("eng_oge.html?n=20"))
    page.locator("#protoList .mode-card[data-gid]").first.click()
    word = page.locator("#answerArea input.answer-input").first
    page.wait_for_timeout(450)
    word.tap()
    check("Английский №20: системная клавиатура для слова",
          not kp_visible(page) and word.get_attribute("inputmode") != "none")
    page.keyboard.type("teacher")
    check("Английский №20: аппаратный ввод слова", word.input_value() == "teacher")
    page.goto(url_of("eng_oge.html?n=13"))
    page.locator("#protoList .mode-card[data-gid]").first.click()
    fields = page.locator("#answerArea input.answer-input")
    page.wait_for_timeout(450)
    fields.nth(0).tap()
    keys = page.locator(PAD + " [data-k]").evaluate_all("bs => bs.map(b => b.dataset.k)")
    check("Английский №13: только цифры и действия", set(keys) == set("0123456789") | {"back","check","close","kbd"}, str(keys))
    check("Сенсорный экран: при панели выключена системная клавиатура", fields.nth(0).get_attribute("inputmode") == "none")
    press(page, '1')
    fields.nth(1).tap()
    press(page, '2')
    check("Переход между полями: цифры попали в свои ответы",
          fields.nth(0).input_value() == "1" and fields.nth(1).input_value() == "2")
    page.goto(url_of("addition"))
    field = page.locator(".qa-panel .qa-input").first
    field.tap()
    page.keyboard.type("134")
    field.evaluate("e => e.setSelectionRange(1,2)")
    press(page, "kbd")
    page.locator(PAD).wait_for(state="hidden", timeout=2000)
    check("Кнопка устройства: панель скрылась, фокус, выделение и ответ сохранены",
          not kp_visible(page) and field.get_attribute("inputmode") != "none" and
          field.evaluate("e => document.activeElement===e && e.value==='134' && e.selectionStart===1 && e.selectionEnd===2"))
    page.keyboard.type("2")
    check("Продолжение с аппаратной клавиатуры в том же поле", field.input_value()=="124")
    page.locator("h1").first.tap()
    field.tap()
    check("Новое касание после ухода возвращает панель Mathh", kp_visible(page))
    press(page, "close")
    check("Кнопка закрытия убирает панель", not kp_visible(page))
    ctx.close()


def main():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        test_all(browser)
        test_quick_answer(browser)
        test_caret(browser)
        test_choice_only(browser)
        test_signed_numbers(browser)
        test_device_switch(browser)
        browser.close()
    print()
    if FAILS:
        print(f"ИТОГ: {len(FAILS)} проверок не прошло")
        sys.exit(1)
    print("ИТОГ: всё прошло")


if __name__ == "__main__":
    main()
