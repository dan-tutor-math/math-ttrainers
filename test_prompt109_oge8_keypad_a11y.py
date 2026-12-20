"""Поле, клавиатура и типы ОГЭ №8 доступны на телефоне, с мышью и с аппаратной клавиатуры."""
import contextlib
import http.client
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 9198
BASE = f"http://127.0.0.1:{PORT}"
URL = f"{BASE}/oge8.html"
HERE = os.path.dirname(os.path.abspath(__file__))


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT)], cwd=HERE,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/index.html")
                conn.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        else:
            raise RuntimeError("локальный сервер не поднялся")
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


results = []


def check(name, ok, extra=""):
    results.append((name, ok))
    print(f"[{'OK' if ok else 'FAIL'}] {name}" + (f": {extra}" if extra and not ok else ""))


def new_page(browser, width, height, touch=False):
    ctx = browser.new_context(viewport={"width": width, "height": height},
                              has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://**/*", lambda route: route.abort())
    page.goto(URL)
    page.wait_for_timeout(700)
    return ctx, page, errors


def back_to_list(page):
    page.click("#cornerTypesBtn:visible,#backBtn:visible")
    page.wait_for_timeout(400)


def test_field(browser, width, height, touch):
    ctx, page, errors = new_page(browser, width, height, touch)
    ids = page.locator("#modesGrid .mode-card").evaluate_all("es => es.map(e => e.dataset.id)")
    for mode in [ids[0], ids[4], ids[-1]]:
        page.locator(f'#modesGrid .mode-card[data-id="{mode}"]').click()
        field = page.locator("#answerInput")
        check(f"{width} {mode}: панель скрыта при открытии задания", not page.is_visible("#bdAnsPad.open"))
        if not touch:
            check(f"{width}: открытие задания не прокрутило страницу", page.evaluate("window.scrollY") == 0)
        field.click()
        pad = page.locator("#bdAnsPad.open")
        pad.wait_for()
        page.wait_for_timeout(250)
        k, f = pad.bounding_box(), field.bounding_box()
        check(f"{width} {mode}: клавиатура отделена от поля",
              k["y"] + k["height"] <= f["y"] or f["y"] + f["height"] <= k["y"], str((k, f)))
        check(f"{width} {mode}: кнопка проверки доступна в панели",
              page.locator('#bdAnsPad.open [data-k="check"]').is_visible())
        page.keyboard.press("Escape")
        check(f"{width} {mode}: Escape закрыл панель", not pad.is_visible())
        back_to_list(page)
    check(f"{width}: без ошибок JS", not errors, str(errors))
    ctx.close()


# ─── 5. карточки типов с клавиатуры ───
def test_keyboard(browser):
    ctx, page, errors = new_page(browser, 1300, 1000)
    attrs = page.eval_on_selector_all(
        "#pickerArea .mode-card", "es => es.map(e => [e.getAttribute('role'), e.getAttribute('tabindex')])")
    check("у всех карточек role=button и tabindex=0",
          len(attrs) > 5 and all(a == ["button", "0"] for a in attrs), str(attrs[:3]))

    reached = False
    for _ in range(60):
        page.keyboard.press("Tab")
        if page.evaluate("() => document.activeElement.classList.contains('mode-card')"):
            reached = True
            break
    check("Tab доходит до карточки типа", reached)
    ring = page.evaluate("() => getComputedStyle(document.activeElement).outlineStyle")
    check("у карточки в фокусе видна рамка", ring not in ("none", ""), ring)
    page.keyboard.press("Enter")
    page.wait_for_timeout(600)
    check("Enter открывает задание", page.is_visible("#questionPanel"))

    back_to_list(page)
    ids = page.eval_on_selector_all("#modesGrid .mode-card", "es => es.map(e => e.dataset.id)")
    page.focus(f'#modesGrid .mode-card[data-id="{ids[2]}"]')
    page.keyboard.press(" ")
    page.wait_for_timeout(600)
    check("пробел открывает задание", page.is_visible("#questionPanel"))
    cur = page.evaluate("() => typeof curMode !== 'undefined' ? curMode : null")
    check("открылся именно выбранный тип", cur == ids[2], f"{cur} != {ids[2]}")
    check("без ошибок JS", not errors, "; ".join(errors))
    ctx.close()


def main():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        test_field(browser, 375, 812, True)
        test_field(browser, 320, 568, True)
        test_field(browser, 1300, 1000, False)
        test_keyboard(browser)
        browser.close()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} проверок прошло")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
