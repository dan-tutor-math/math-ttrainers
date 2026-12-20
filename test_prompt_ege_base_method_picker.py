"""Выбор подтипов базового ЕГЭ в разделах основных типов всех 21 номеров."""

from collections import Counter
import os

from playwright.sync_api import sync_playwright

import test_prompt15_works_stage1 as suite
import test_prompt84_deck_slides as server
from test_prompt_fipi_ege_base import generated

server.PORT = int(os.environ.get("MATHH_EGE_PICKER_PORT", "9134"))
server.BASE = f"http://127.0.0.1:{server.PORT}"


def open_picker(page, n):
    page.goto(f"{server.BASE}/ege_base.html?n={n}", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__trainerCatalog && typeof katex !== 'undefined'")
    groups = page.evaluate("n => __trainerCatalog.list(n)", n)
    page.evaluate("async ([n, id]) => { await __trainerCatalog.openAt(id, 0, n); showPicker(); }", [n, groups[1]["id"]])
    return groups


def check_blocks(page, n, catalog):
    data = generated(f"ege-base-fipi{n}.js")
    by_group = Counter(p["group"] for p in data["protos"])
    expected = [{"id": "demo", "title": "Прототипы демоверсии", "groups": [], "tasks": len(catalog[0]["tasks"])}]
    for sec in data["sections"]:
        groups = [g["id"] for g in data["groups"] if g["section"] == sec["id"]]
        expected.append({"id": sec["id"], "title": sec["title"], "groups": groups, "tasks": sum(by_group[g] for g in groups)})
    page.wait_for_function("n => document.querySelectorAll('#protoList > .proto-method').length === n", arg=len(expected))
    blocks = page.locator("#protoList > .proto-method")
    for i, record in enumerate(expected):
        block = blocks.nth(i)
        assert block.get_attribute("data-method") == record["id"]
        assert block.locator(":scope > h2.group-title").count() == 1
        assert block.locator(":scope > h2.group-title").text_content().strip().startswith(record["title"])
        assert block.locator(":scope > .modes").count() == 1
        assert block.locator(":scope > .modes > .mode-card[data-gid]").evaluate_all("cards => cards.map(c => c.dataset.gid)") == record["groups"]
        assert block.locator(".proto-method-count").inner_text().startswith(str(record["tasks"]))
        if record["groups"]:
            assert f"· {len(record['groups'])} " in block.locator(".proto-method-count").inner_text()
    assert blocks.first.locator(".mode-card[data-pid]").count() == len(catalog[0]["tasks"])
    assert page.locator("#protoList .mode-card[data-gid]").count() == len(data["groups"])
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    overflowing = page.evaluate("""() => [...document.querySelectorAll('#protoList .mtitle, #protoList h2.group-title, #protoList .mpeek')]
        .filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.textContent.trim())""")
    assert not overflowing, (n, overflowing)
    return len(expected) - 1


def check_navigation(page, n, catalog):
    # В каждом номере выбираем подтип с несколькими заданиями, чтобы проверить
    # отдельно соседнее задание внутри подтипа и соседний подтип.
    candidates = [g for g in catalog[1:] if len(g["tasks"]) > 1]
    group = max(candidates, key=lambda g: len(g["tasks"]))
    tile = page.locator(f".proto-method .mode-card[data-gid='{group['id']}']")
    tile.scroll_into_view_if_needed()
    tile.focus()
    tile.press("Enter")
    page.wait_for_function("g => __trainerCatalog.current()?.proto === g", arg=group["id"])
    initial = page.evaluate("S.pid")
    page.locator("#nextProtoBtn").click()
    page.wait_for_function("pid => S.pid !== pid", arg=initial)
    assert page.evaluate("__trainerCatalog.current().proto") == group["id"]
    assert page.evaluate("sibs(S.pid).map(p=>p.fipi)") == group["fipi"]
    page.locator("#nextTypeBtn").click()
    page.wait_for_function("g => __trainerCatalog.current()?.proto !== g", arg=group["id"])
    page.locator("#prevTypeBtn").click()
    page.wait_for_function("g => __trainerCatalog.current()?.proto === g", arg=group["id"])
    page.locator("#cornerTypesBtn").click()
    page.wait_for_function("S.screen === 'picker'")
    check_blocks(page, n, catalog)


def check_appearance(page, n, catalog):
    page.wait_for_function("() => window.MathhThemeProfile?.info().canWrite")
    page.evaluate("() => MathhThemeProfile.write('tab', {accent:{id:'phys', color:'#c8621f'}})")
    page.wait_for_function("() => MathhAccent.get()?.id === 'phys'")
    page.evaluate("() => MathhThemeProfile.write('tab', {accent:{id:'custom', color:'#832abf'}, mode:'dark'})")
    page.wait_for_function("() => MathhAccent.get()?.color === '#832abf' && document.documentElement.dataset.theme === 'dark'")
    check_blocks(page, n, catalog)
    page.set_viewport_size({"width": 1280, "height": 844})
    check_blocks(page, n, catalog)
    page.evaluate("() => MathhThemeProfile.write('tab', {accent:null, mode:'light'})")
    page.wait_for_function("() => document.documentElement.dataset.theme === 'light'")
    check_blocks(page, n, catalog)
    page.set_viewport_size({"width": 390, "height": 844})


def run():
    with server.local_server(), sync_playwright() as p:
        engine_name = os.environ.get("MATHH_EGE_PICKER_ENGINE")
        engines = (getattr(p, engine_name),) if engine_name else (p.chromium, p.webkit)
        for engine in engines:
            browser = engine.launch()
            context = suite.new_context(browser, cards=True, live=True, viewport={"width": 390, "height": 844}, color_scheme="light")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            section_count = subtype_count = task_count = 0
            for n in range(1, 22):
                catalog = open_picker(page, n)
                section_count += check_blocks(page, n, catalog)
                subtype_count += len(catalog) - 1
                task_count += sum(len(g["fipi"]) for g in catalog[1:])
                check_navigation(page, n, catalog)
                check_appearance(page, n, catalog)
                print(f"{engine.name}: №{n}, {len(catalog) - 1} подтипов, разделы, клавиатура, навигация и оформление", flush=True)
            assert (section_count, subtype_count, task_count) == (65, 895, 7949)
            # У страниц того же семейства с выключенным methodPicker сохраняется
            # штатный экран выбора. Проверяем профильный ЕГЭ в том же браузере.
            page.goto(f"{server.BASE}/ege_prof.html?n=1", wait_until="domcontentloaded")
            page.wait_for_function("() => window.__trainerCatalog && typeof katex !== 'undefined'")
            page.evaluate("() => __trainerCatalog.list(1)")
            page.wait_for_function("() => document.querySelectorAll('#protoList .mode-card').length > 0")
            assert page.locator("#protoList > .proto-method").count() == 0
            print(f"{engine.name}: все {section_count} основных разделов, {subtype_count} подтипов, {task_count} задач ФИПИ", flush=True)
            unexpected = [e for e in errors if not (engine.name == "webkit" and e == "ResizeObserver loop completed with undelivered notifications.")]
            assert not unexpected, unexpected
            context.close()
            browser.close()
    print("ГОТОВО — основные типы всех 21 номеров базового ЕГЭ", flush=True)


if __name__ == "__main__":
    run()
