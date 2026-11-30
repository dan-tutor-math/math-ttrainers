"""Тачпад на доске. Запуск с --webkit проверяет также события щипка Safari."""
import math
import sys

from playwright.sync_api import sync_playwright

from test_prompt_board_task_live import fields_task
from test_prompt_paste_hand_view import (
    IMG_JS, boot, center_of, local_server, new_page, obj, open_b, w2s,
)


def view(page):
    return page.evaluate("() => ({...cam})")


def gesture(page, kind, point, scale):
    return page.evaluate("""([kind, x, y, scale]) => {
        const e = new MouseEvent(kind, {clientX:x, clientY:y, bubbles:true, cancelable:true});
        Object.defineProperty(e, 'scale', {value:scale});
        return !document.elementFromPoint(x, y).dispatchEvent(e);
    }""", [kind, *point, scale])


def pinch(page, point, scale, engine):
    if engine == "webkit":
        for kind, value in (("gesturestart", 1), ("gesturechange", math.sqrt(scale)),
                            ("gesturechange", scale), ("gestureend", scale)):
            assert gesture(page, kind, point, value), kind
    else:
        cdp = page.context.new_cdp_session(page)
        try:
            cdp.send("Input.synthesizePinchGesture", {
                "x": round(point[0]), "y": round(point[1]), "scaleFactor": scale,
                "gestureSourceType": "mouse", "relativeSpeed": 500,
            })
        finally:
            cdp.detach()
    page.wait_for_timeout(60)


def close(a, b, tol=0.01):
    return math.isclose(a, b, abs_tol=tol)


def run(browser, engine):
    errors = []
    page = new_page(browser.new_context(), errors)
    boot(page, seed=True)
    open_b(page, "bA")
    page.evaluate("""src => openImageModal(src, viewportCenterWorld())""", page.evaluate(IMG_JS))
    page.click("#imgModalInsert")
    oid = page.evaluate("() => selectedId")
    original = obj(page, oid)
    before_undo = page.evaluate("() => undoStack.length")
    for dx, dy in ((0, 35), (0, -35), (45, 0), (-45, 0), (25, 30), (-25, -30)):
        page.mouse.move(*center_of(page, original))
        v = view(page)
        page.mouse.wheel(dx, dy)
        page.wait_for_function("([x,y]) => cam.x !== x || cam.y !== y", arg=[v["x"], v["y"]])
        moved = view(page)
        assert close(moved["x"] - v["x"], dx / v["zoom"]), (dx, v, moved)
        assert close(moved["y"] - v["y"], dy / v["zoom"]), (dy, v, moved)
        assert moved["zoom"] == v["zoom"] and obj(page, oid) == original
        assert page.evaluate("() => [selectedId, undoStack.length]") == [oid, before_undo]
    print(engine, "— прокрутка после вставки: обе оси и диагональ")

    center = center_of(page, original)
    v = view(page)
    pinch(page, center, 1.35, engine)
    grown = obj(page, oid)
    assert grown["w"] > original["w"] * 1.2 and view(page) == v, grown["w"]
    assert close(grown["w"] / grown["h"], original["w"] / original["h"])
    assert all(close(a, b) for a, b in zip(center_of(page, grown), center))
    pinch(page, center, 0.8, engine)
    smaller = obj(page, oid)
    assert smaller["w"] < grown["w"] * 0.95 and view(page) == v

    blank = (round(center[0] - 245), round(center[1] + 15))
    anchor = page.evaluate("([x,y]) => eventWorld({clientX:x, clientY:y})", blank)
    pinch(page, blank, 1.3, engine)
    zoomed = view(page)
    assert zoomed["zoom"] > v["zoom"] * 1.17 and obj(page, oid) == smaller, (
        blank, v, zoomed, page.evaluate("p => document.elementFromPoint(...p)?.outerHTML.slice(0, 120)", blank),
        smaller["w"], obj(page, oid)["w"],
    )
    assert all(close(a, b, 1) for a, b in zip(w2s(page, anchor["x"], anchor["y"]), blank))
    pinch(page, blank, 0.8, engine)
    assert view(page)["zoom"] < zoomed["zoom"] * 0.95 and obj(page, oid) == smaller
    print(engine, "— увеличение и уменьшение объекта и доски вокруг курсора")

    # Курсор стоял у самого края. После первого уменьшения под ним уже
    # пусто, но следующие события того же щипка по-прежнему уменьшают картинку.
    v = view(page)
    edge = w2s(page, smaller["points"][0]["x"] + 3,
               smaller["points"][0]["y"] + smaller["h"] / 2)
    pinch(page, edge, 0.6, engine)
    assert obj(page, oid)["w"] < smaller["w"] * 0.75 and view(page) == v, (
        edge, obj(page, oid)["w"], smaller["w"], v, view(page),
        page.evaluate("p => document.elementFromPoint(...p)?.outerHTML.slice(0, 120)", edge),
    )

    page.evaluate("""() => {
        const pt = viewportCenterWorld();
        const o = {id:'ring', type:'circle', points:[pt], r:60, width:2};
        commitObject(o); enterEditLock(o, 'circle');
    }""")
    circle = center_of(page, {**obj(page, "ring"), "w": 0, "h": 0})
    pinch(page, circle, 1.25, engine)
    assert obj(page, "ring")["r"] > 68 and view(page) == v
    assert page.evaluate("() => { doUndo(); return B.objects.find(o => o.id === 'ring').r; }") == 60
    print(engine, "— цель при сжатии у края, контурная фигура, отмена")
    page.evaluate("""() => {
        const p = viewportCenterWorld();
        const text = bxTextOf('Длина', {sz:20});
        const o = {id:'table', type:'table', points:[{x:p.x-90, y:p.y-25}],
                   cols:[180], rows:[50], w:180, h:50, cells:[[{text}]]};
        commitObject(o); enterEditLock(o, 'table');
    }""")
    table = obj(page, "table")
    pinch(page, center_of(page, table), 1.25, engine)
    grown = obj(page, "table")
    ratio = grown["cols"][0] / table["cols"][0]
    assert ratio > 1.15 and close(grown["rows"][0], 50 * ratio)
    assert close(grown["cells"][0][0]["text"]["paras"][0]["runs"][0]["sz"], 20 * ratio)
    assert view(page) == v
    task = fields_task("card", 0)
    page.evaluate("""o => {
        const c = viewportCenterWorld();
        o.points = [{x:c.x-o.w/2, y:c.y-o.h/2}];
        o.css = {w:o.w, h:o.h};
        commitObject(o); enterEditLock(o, 'image'); scheduleRedraw();
    }""", task)
    field = page.locator('.bd-task[data-id="card"] .bd-task-in').first
    field.wait_for()
    box = field.bounding_box()
    point = (box["x"] + box["width"]/2, box["y"] + box["height"]/2)
    assert page.evaluate("p => document.elementFromPoint(...p).classList.contains('bd-task-in')", point)
    page.mouse.move(*point)
    page.mouse.wheel(12, 18)
    page.wait_for_function("x => cam.x !== x", arg=v["x"])
    assert obj(page, "card")["w"] == task["w"]
    box = field.bounding_box()
    point = (box["x"] + box["width"]/2, box["y"] + box["height"]/2)
    v = view(page)
    pinch(page, point, 1.25, engine)
    resized = obj(page, "card")
    assert resized["w"] > task["w"] * 1.15 and view(page) == v
    page.evaluate("() => setBoardAccess('view')")
    pinch(page, point, 1.2, engine)
    assert obj(page, "card") == resized and view(page)["zoom"] > v["zoom"]
    print(engine, "— прокрутка и щипок над полем задания, режим просмотра")
    assert not errors, errors
    browser.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as p:
        run(p.chromium.launch(), "chromium")
        if "--webkit" in sys.argv:
            run(p.webkit.launch(), "webkit")
    print("Все проверки пройдены")
