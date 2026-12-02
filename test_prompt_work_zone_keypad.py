"""Закрытая клавиатура ответа оставляет рабочей зоне ширину окна."""
import sys

from playwright.sync_api import sync_playwright

from test_prompt53_cloud_stale_versions import BASE, FAKE_LIB, local_server

# третье — как открыть задание, если страница стартует с экрана выбора
PAGES = [
    ("oge8.html", "oge8", None), ("oge12.html", "oge12", None), ("powers.html", "powers", None),
    ("percent.html", "percent", "openProto('parts', 2)"),
    ("logarithms.html", "logarithms", "startRun([LOG_BANK.props[0].id], 1)"),
    ("trig_equations.html", "trig_equations", "startRun(['cos'])"),
    ("oge_part2.html", "oge_part2", None),
    ("ege_base.html?n=1", "ege_base", None), ("ege_prof.html?n=14", "ege_prof", None),
]

fails = []


def check(name, cond, extra=""):
    print(("OK   " if cond else "FAIL ") + name + (f"  {extra}" if extra else ""))
    if not cond:
        fails.append(name)


def open_trainer(browser, url, width, prep=None):
    ctx = browser.new_context(viewport={"width": width, "height": 900})
    page = ctx.new_page()
    page.route("**/supabase-js.umd.js", lambda route: route.fulfill(
        status=200, content_type="application/javascript", body=FAKE_LIB))
    page.goto(f"{BASE}/{url}")
    page.wait_for_timeout(400)
    if prep:
        page.evaluate(f"() => {{ {prep}; }}")
        page.wait_for_timeout(400)
    if not page.is_visible("#workZone"):
        for sel in ["#protoList .mode-card", "#modesGrid .mode-card:not(.random):not(.demo)", ".mode-card"]:
            loc = page.locator(sel)
            if loc.count() and loc.first.is_visible():
                loc.first.click()
                break
        page.wait_for_timeout(400)
    return ctx, page


def zone(page):
    return page.eval_on_selector("#workZone", "e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, w: r.width}; }")


def drag_right(page, dx):
    box = page.eval_on_selector("#workResizeRight", "e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + 30}; }")
    page.mouse.move(box["x"], box["y"])
    page.mouse.down()
    steps = 8
    for i in range(1, steps + 1):
        page.mouse.move(box["x"] + dx * i / steps, box["y"])
    page.mouse.up()
    page.wait_for_timeout(100)


def keypad_shown(page):
    return page.locator("#bdAnsPad.open").is_visible()


with local_server(), sync_playwright() as p:
    browser = p.chromium.launch()
    for url, slug, prep in PAGES:
        # 1. узкое окно — как iframe панели тренажёров на доске
        ctx, page = open_trainer(browser, url, 960, prep)
        if not page.is_visible("#workResizeRight"):
            check(f"{slug}: ручка зоны видна", False)
            ctx.close()
            continue
        w0 = zone(page)["w"]
        drag_right(page, 60)
        w1 = zone(page)["w"]
        check(f"{slug} 960: потянули наружу — зона не сжалась", w1 >= w0 - 2,
              f"было {w0:.0f}, стало {w1:.0f}")
        drag_right(page, 400)
        w2 = zone(page)["w"]
        check(f"{slug} 960: растягивается до ширины окна", w2 >= 960 - 24 - 2, f"{w2:.0f}")
        drag_right(page, -250)
        w3 = zone(page)["w"]
        check(f"{slug} 960: сужается", w3 < w2 - 100, f"{w3:.0f}")
        drag_right(page, 400)
        w4 = zone(page)["w"]
        check(f"{slug} 960: после сужения снова растягивается под окно", w4 >= 960 - 24 - 2, f"{w4:.0f}")
        ctx.close()

        # У поля своя панель: от неё не зависит максимальная ширина задания.
        ctx, page = open_trainer(browser, url, 1700, prep)
        page.evaluate(f"localStorage.removeItem('{slug}:workZoneW')")
        check(f"{slug} 1700: панель не занимает место при открытии", not keypad_shown(page))
        drag_right(page, 900)
        z = zone(page)
        check(f"{slug} 1700: зона помещается в окно", z["w"] <= 1700 - 24 + 1, f"{z['w']:.0f}")
        ctx.close()
    browser.close()

print("\nвсего провалов:", len(fails))
sys.exit(1 if fails else 0)
