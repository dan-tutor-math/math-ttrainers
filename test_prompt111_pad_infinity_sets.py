"""
Профиль для ответа промежутками: подписи клавиш, размер, вставка знаков
и проверка пересечений в заданиях. Обычная панель доски содержит только цифры.
"""
import contextlib
import http.client
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 8994
HERE = os.path.dirname(os.path.abspath(__file__))
HARNESS = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="liquid-glass.css">
<body style="margin:0;padding:200px 40px"><input id="a" style="width:260px;height:40px">
<script src="trainer-tasks.js"></script>
<script src="board-answer-pad.js"></script>
<script>
  BoardAnswerPad.attach(document.getElementById('a'), { extras: ['(', ')', ';', '∞', '+∞', '-∞', '∪', '∩'] });
</script>"""


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "-d", HERE],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2).request("GET", "/")
                break
            except Exception:
                time.sleep(0.1)
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


fails = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok:
        fails.append(name)


NEW = ["∞", "+∞", "-∞", "∪", "∩"]


def keys(page):
    return page.evaluate("() => [...document.querySelectorAll('#bdAnsPad.open .bap-grid [data-k]')].map(b => b.dataset.k)")


def tap(page, k):
    page.click(f'#bdAnsPad.open [data-k="{k}"]')


with local_server(), sync_playwright() as p:
    br = p.chromium.launch()
    page = br.new_page(viewport={"width": 900, "height": 700})
    page.route("**/__harness.html", lambda r: r.fulfill(body=HARNESS, content_type="text/html"))
    page.goto(f"http://127.0.0.1:{PORT}/__harness.html")

    page.click("#a")
    ks = keys(page)
    check("1. раскладка содержит знаки интервалов", set(ks) == set("0123456789") |
          set(NEW) | {"(", ")", ";", "check", "back", "close"})
    w = page.evaluate("""() => { const r = k => document.querySelector('#bdAnsPad button[data-k="' + k + '"]').getBoundingClientRect().width;
        return { zero: Math.round(r('0')), inf: Math.round(r('∞')), plus: Math.round(r('+∞')), minus: Math.round(r('-∞')), cup: Math.round(r('∪')) }; }""")
    check(f"1. кнопки ряда шириной с «0» ({w})", w["inf"] == w["zero"] == w["plus"] == w["minus"] == w["cup"])
    label = page.evaluate("() => document.querySelector('#bdAnsPad button[data-k=\"-∞\"]').textContent")
    check("3. подпись у кнопки «−∞» — настоящий минус", label == "−∞")

    f = page.evaluate("""() => ['∪', '∩'].map(k => { const c = getComputedStyle(document.querySelector('#bdAnsPad button[data-k="' + k + '"]'));
        return c.fontFamily + '|' + c.fontWeight + '|' + c.fontSize; })""")
    check(f"3. ∪ и ∩ одного шрифта, толщины и размера ({f[0]})", f[0] == f[1] and "STIX" in f[0])

    # 3. что вставляет каждая кнопка
    for k, want in zip(NEW, ["∞", "+∞", "-∞", "∪", "∩"]):
        page.fill("#a", "")
        page.click("#a")
        tap(page, k)
        check(f"3. «{k}» вставляет {want}", page.input_value("#a") == want)

    page.fill("#a", "")
    page.click("#a")
    for k in ["(", "-∞", ";"]:
        tap(page, k)
    page.keyboard.type("3")
    tap(page, ")")
    tap(page, "∪")
    check("2. кнопки и физическая клавиатура пишут в одно поле", page.input_value("#a") == "(-∞;3)∪")

    # 4. строки «Читается так» нет, как бы ни выглядел ответ
    page.fill("#a", "(-∞;3)∪(5;+∞)")
    page.dispatch_event("#a", "input")
    page.wait_for_timeout(120)
    check("4. над кнопками нет строки «Читается так»",
          page.evaluate("() => !document.querySelector('#bdAnsPad .bap-prev') && !/Читается/.test(document.getElementById('bdAnsPad').textContent)"))

    # 5. проверка ответа
    def chk(value, answer):
        return page.evaluate("([v, a]) => taCheckField({ type: 'set', value: v }, a)", [value, answer])
    A = "(-∞;3)∪(5;+∞)"
    check("5. (−∞; 3) ∪ (5; +∞) засчитан", chk(A, "(−∞; 3) ∪ (5; +∞)") is True)
    check("5. +∞ и ∞ — одно и то же", chk(A, "(-∞;3)∪(5;∞)") is True)
    check("5. закрытая скобка у 3 — неверно", chk(A, "(-∞;3]∪(5;+∞)") is False)
    check("5. (−∞; 5) ∩ (−∞; 3) = (−∞; 3)", chk("(-∞;3)", "(-∞;5)∩(-∞;3)") is True)
    check("5. (1; 5) ∩ (3; 8) = (3; 5)", chk("(3;5)", "(1;5)∩(3;8)") is True)
    check("5. [1; 5] ∩ [5; 8] = {5}", chk("{5}", "[1;5]∩[5;8]") is True)
    check("5. (1; 5) ∩ (3; 8) ∪ (10; 12)", chk("(3;5)∪(10;12)", "(1;5)∩(3;8)∪(10;12)") is True)
    check("5. неверное пересечение — неверно", chk("(3;5)", "(1;5)∩(4;8)") is False)
    check("5. пересечение без второй части — «запишите иначе», не «неверно»", chk("(3;5)", "(1;5)∩") is None)

    br.close()

print("\nОК" if not fails else f"\nПровалено: {len(fails)}")
sys.exit(1 if fails else 0)
