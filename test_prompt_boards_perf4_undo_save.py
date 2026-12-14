"""
«Скорость досок», шаг 4: письмо много подряд.

  A. Отмена по операциям на своей доске ведёт себя для пользователя как
     раньше: штрих, перетаскивание, группа, удаление выделенного, ластик
     «Область», щипок над картинкой, новая фигура — каждое отменяется и
     повторяется одним шагом, доска после отмены совпадает с той, что была,
     побайтно (вместе с порядком объектов). Вперемешку с действиями, которые
     по-прежнему кладут полный снимок (pushUndo() без подсказки), цепочка
     отмен до самого начала и повторов до конца проходит все состояния.
  B. На большой доске запись штриха весит килобайты, а не всю доску, и
     история держит все 60 шагов (раньше полный снимок в 40 МБ бюджета
     оставлял один-два шага).
  C. Авторы (общая доска, «только свои»): новый штрих подписан мной, то, что
     было на доске и что пришло от собеседника, — нет.
  D. Запись в IndexedDB: на лёгкой доске — вскоре после правки, как раньше;
     посреди штриха не пишется; если прошлая запись была тяжёлой — ждёт
     паузу подлиннее; при скрытии вкладки несохранённое пишется сразу.
  F. Выход в список с открытой записью отмены и создание доски — без ошибок.
  E. Общая доска: разница жеста — только по задетым объектам: штрих —
     одно добавление, перетаскивание — одно изменение; чужая правка,
     пришедшая посреди перетаскивания, не уходит обратно как моя; одна
     отправка на жест.

Запуск: python3 test_prompt_boards_perf4_undo_save.py (сервер поднимается сам).
"""
import sys

from playwright.sync_api import sync_playwright

from test_prompt53_cloud_stale_versions import local_server
from test_prompt_cloud_wheel_resize import open_board
from test_prompt22_select_lasso_eraser import hline, scr, pick

fails = []


def check(msg, cond, extra=""):
    print(("[OK]   " if cond else "[FAIL] ") + msg + (f" — {extra}" if extra and not cond else ""))
    if not cond:
        fails.append(msg)


def state(page):
    return page.evaluate("() => JSON.stringify(getCurrentBoard().objects)")


def stroke(page, pts):
    page.mouse.move(*scr(page, *pts[0]))
    page.mouse.down()
    for p in pts[1:]:
        page.mouse.move(*scr(page, *p), steps=3)
    page.mouse.up()
    page.wait_for_timeout(60)


def undo(page):
    page.keyboard.press("Control+z"); page.wait_for_timeout(40)


def redo(page):
    page.keyboard.press("Control+Shift+z"); page.wait_for_timeout(40)


def run():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []

        # ═══ A. отмена по операциям ═══
        base = [hline("A", 100, 300, 150), hline("B", 100, 300, 250), hline("C", 400, 600, 150),
                {"id": "IMG", "type": "image", "src": "data:image/gif;base64,R0lGODlhAQABAAAAACw=", "points": [{"x": 700, "y": 300}], "w": 120, "h": 80, "by": "T"}]
        page = open_board(browser, "T", base, cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate("() => { undoStack.length = 0; redoStack.length = 0; undoBytes = 0; redoBytes = 0; cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        page.wait_for_timeout(100)
        states = [state(page)]
        # 1. штрих
        pick(page, "pen")
        stroke(page, [(150, 400), (220, 430), (300, 410)])
        top = page.evaluate("() => { const e = undoStack[undoStack.length - 1]; return typeof e === 'string' ? 'snap' : e.ops.map(o => o.t); }")
        check("A1. штрих — запись по операциям «добавлен»", top == ["add"], str(top))
        states.append(state(page))
        # 2. перетаскивание
        pick(page, "select")
        # Без предварительного выделения протяжка рисует рамку.
        page.mouse.click(*scr(page, 200, 150))
        page.mouse.move(*scr(page, 200, 150)); page.mouse.down()
        page.mouse.move(*scr(page, 260, 190), steps=5); page.mouse.up(); page.wait_for_timeout(60)
        top = page.evaluate("() => undoStack[undoStack.length - 1].ops.map(o => o.t + ':' + o.id)")
        check("A2. перетаскивание — «изменён» только он", top == ["upd:A"], str(top))
        states.append(state(page))
        # 3. полный снимок (действие без подсказки) — вперемешку
        page.evaluate("() => { pushUndo(); getCurrentBoard().objects.find(o => o.id === 'C').color = '--teacher'; saveDB(); scheduleRedraw(); }")
        check("A3. действие без подсказки — полный снимок, как раньше", page.evaluate("() => typeof undoStack[undoStack.length - 1] === 'string'"))
        states.append(state(page))
        # 4. группа (выделили рамкой B и C, тащим)
        page.evaluate("() => { selectedId = null; multiSelectIds = ['B', 'C']; scheduleRedraw(); }")
        page.mouse.move(*scr(page, 150, 250)); page.mouse.down()
        page.mouse.move(*scr(page, 170, 300), steps=5); page.mouse.up(); page.wait_for_timeout(60)
        top = page.evaluate("() => undoStack[undoStack.length - 1].ops.map(o => o.t + ':' + o.id).sort()")
        check("A4. группа — изменены оба", top == ["upd:B", "upd:C"], str(top))
        states.append(state(page))
        # 5. щипок над картинкой — серия одним шагом
        page.evaluate("() => { selectedId = 'IMG'; multiSelectIds = []; scheduleRedraw(); }")
        page.mouse.move(*scr(page, 760, 340))
        n0 = page.evaluate("() => undoStack.length")
        # Обычное колесо перемещает камеру. Щипок трекпада приходит с ctrlKey.
        width_before = page.evaluate("() => B.objects.find(o => o.id === 'IMG').w")
        page.keyboard.down("Control")
        try:
            for _ in range(4):
                page.mouse.wheel(0, -4)
                page.wait_for_timeout(16)
        finally:
            page.keyboard.up("Control")
        page.wait_for_timeout(100)
        check("A5. размер картинки вырос", page.evaluate("() => B.objects.find(o => o.id === 'IMG').w") > width_before)
        check("A5. серия событий щипка — один шаг", page.evaluate("() => undoStack.length") == n0 + 1)
        states.append(state(page))
        # 6. ластик «Область» через A и B
        pick(page, "eraser")
        page.evaluate("() => { setEraserMode('area'); setEraserSize(28); }")
        stroke(page, [(230, 120), (230, 330)])
        top = page.evaluate("() => undoStack[undoStack.length - 1].ops.map(o => o.t).sort().join(',')")
        check("A6. «Область» — два удалены, четыре куска добавлены", top == "add,add,add,add,del,del", top)
        states.append(state(page))
        # 7. удаление выделенного (два объекта)
        page.evaluate("() => { const ids = getCurrentBoard().objects.filter(o => o.type === 'pen').slice(0, 2).map(o => o.id); selectedId = null; multiSelectIds = ids; deleteSelected(); }")
        states.append(state(page))
        # 8. прямая
        pick(page, "line")
        stroke(page, [(450, 450), (650, 520)])
        states.append(state(page))
        n = len(states)
        ok_undo = True
        for k in range(n - 1, 0, -1):
            undo(page)
            if state(page) != states[k - 1]:
                ok_undo = False; print("   отмена разошлась на шаге", k); break
        check(f"A. {n - 1} отмен подряд проходят все прежние состояния побайтно", ok_undo)
        ok_redo = True
        for k in range(1, n):
            redo(page)
            if state(page) != states[k]:
                ok_redo = False; print("   повтор разошёлся на шаге", k); break
        check(f"A. {n - 1} повторов возвращают все состояния побайтно", ok_redo)
        undo(page); undo(page)
        pick(page, "pen")
        stroke(page, [(500, 600), (560, 640)])
        check("A. новое действие после отмены очищает повтор", page.evaluate("() => redoStack.length") == 0)
        page.close()

        # ═══ B. большая доска ═══
        page = open_board(browser, "T", [], cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate("""() => { const b = getCurrentBoard(); let s = 5; const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
            b.objects = Array.from({ length: 3000 }, (_, i) => ({ id: 'g' + i, type: 'pen', color: '--pencil', width: 2,
              points: Array.from({ length: 200 }, (_, k) => ({ x: r() * 5000, y: r() * 4000 })) }));
            undoStack.length = 0; redoStack.length = 0; undoBytes = 0; redoBytes = 0; cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }""")
        page.wait_for_timeout(200)
        pick(page, "pen")
        for i in range(62):
            stroke(page, [(100 + (i % 10) * 60, 100 + (i // 10) * 60), (140 + (i % 10) * 60, 130 + (i // 10) * 60)])
        info = page.evaluate("() => ({ n: undoStack.length, bytes: undoBytes, top: undoStack[undoStack.length - 1].bytes, board: JSON.stringify(getCurrentBoard().objects).length })")
        check("B. запись штриха — килобайты, а не вся доска", info["top"] < 4000 and info["board"] > 10_000_000, str(info))
        check("B. история держит все 60 шагов", info["n"] == 60, str(info))
        page.close()

        # ═══ C. авторы ═══
        tp = open_board(browser, "S", [dict(hline("T1", 100, 300, 150), by="T", rv=1, rvBy="T")])
        tp.on("pageerror", lambda e: errors.append(str(e)))
        tp.evaluate("() => { cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        pick(tp, "pen")
        stroke(tp, [(150, 400), (250, 420)])
        tp.evaluate("""() => window.__fake.emit('board_diff', { uid: 'T', diff: { added: [{ id: 'T2', type: 'pen', color: '--pencil', width: 2,
            points: [{x: 10, y: 10}, {x: 50, y: 50}], rv: 1, rvBy: 'T' }], updated: [], removed: [] } })""")
        tp.wait_for_timeout(100)
        stroke(tp, [(150, 500), (250, 520)])
        tp.wait_for_timeout(400)
        by = tp.evaluate("() => Object.fromEntries(getCurrentBoard().objects.map(o => [o.id, o.by || null]))")
        mine = [k for k, v in by.items() if v == "S"]
        check("C. мои два штриха подписаны мной", len(mine) == 2, str(by))
        check("C. прежнее и пришедшее от собеседника — не моё", by.get("T1") == "T" and by.get("T2") in (None, "T"), str(by))
        tp.close()

        # ═══ D. запись в IndexedDB ═══
        page = open_board(browser, "T", [hline("A", 100, 300, 150)], cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate("() => { cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        read = "() => idbGet('boarddata:bShared').then(v => v ? v.objects.length : -1)"
        pick(page, "pen")
        stroke(page, [(150, 400), (250, 420)])
        page.wait_for_timeout(900)
        check("D. лёгкая доска: штрих записан вскоре после правки", page.evaluate(read) == 2)
        # посреди штриха — не пишется
        page.mouse.move(*scr(page, 150, 500)); page.mouse.down()
        page.mouse.move(*scr(page, 200, 520), steps=3)
        page.evaluate("() => { getCurrentBoard().objects.push({ id: 'X1', type: 'pen', color: '--pencil', width: 2, points: [{x: 0, y: 0}, {x: 9, y: 9}] }); saveDB(); }")
        page.wait_for_timeout(900)
        check("D. посреди штриха не пишется", page.evaluate(read) == 2)
        page.mouse.move(*scr(page, 260, 540), steps=3); page.mouse.up()
        page.wait_for_timeout(900)
        check("D. после отпускания — записано", page.evaluate(read) == 4)
        # тяжёлая прошлая запись — пауза длиннее
        page.evaluate("() => { idbLastHeavyPutMs = 500; getCurrentBoard().objects.push({ id: 'X2', type: 'pen', color: '--pencil', width: 2, points: [{x: 0, y: 0}, {x: 9, y: 9}] }); saveDB(); idbLastHeavyPutMs = 500; }")
        page.wait_for_timeout(800)
        check("D. после тяжёлой записи ждёт паузу подлиннее", page.evaluate(read) == 4)
        page.wait_for_timeout(1800)
        check("D. и потом пишет", page.evaluate(read) == 5)
        # скрытие вкладки — сразу
        page.evaluate("() => { idbLastHeavyPutMs = 500; getCurrentBoard().objects.push({ id: 'X3', type: 'pen', color: '--pencil', width: 2, points: [{x: 0, y: 0}, {x: 9, y: 9}] }); saveDB(); }")
        page.evaluate("() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }")
        page.wait_for_timeout(300)
        check("D. при скрытии вкладки несохранённое пишется сразу", page.evaluate(read) == 6)
        page.close()

        # ═══ E. общая доска: разница по задетым ═══
        shared = [dict(hline(f"S{i}", 100, 300, 100 + i * 40), rv=1, rvBy="T") for i in range(8)]
        tp = open_board(browser, "T", shared)
        tp.on("pageerror", lambda e: errors.append(str(e)))
        tp.evaluate("() => { cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        tp.evaluate("() => window.__cloudDiffTest.writesIdle()")
        pick(tp, "pen")
        n_sent = len(tp.evaluate("() => window.__fake.diffsSent()"))
        stroke(tp, [(450, 400), (550, 420)])
        tp.wait_for_timeout(300)
        d = tp.evaluate("() => window.__fake.diffsSent()")[n_sent:]
        check("E. штрих — одна разница, одно добавление", len(d) == 1 and len(d[0]["added"]) == 1 and not d[0]["updated"] and not d[0]["removed"], str(d)[:200])
        pick(tp, "select")
        n_sent = len(tp.evaluate("() => window.__fake.diffsSent()"))
        # Без предварительного выделения протяжка рисует рамку.
        tp.mouse.click(*scr(tp, 200, 100))
        tp.mouse.move(*scr(tp, 200, 100)); tp.mouse.down()
        tp.mouse.move(*scr(tp, 230, 130), steps=3)
        # посреди перетаскивания собеседник сдвинул S5
        tp.evaluate("""() => { const o = JSON.parse(JSON.stringify(getCurrentBoard().objects.find(x => x.id === 'S5'))); o.points.forEach(p => { p.x += 500; }); o.rv = 2; o.rvBy = 'Z';
            window.__fake.emit('board_diff', { uid: 'Z', diff: { added: [], updated: [{ id: 'S5', after: o }], removed: [] } }); }""")
        tp.wait_for_timeout(50)
        tp.mouse.move(*scr(tp, 260, 160), steps=3); tp.mouse.up()
        tp.wait_for_timeout(300)
        d = tp.evaluate("() => window.__fake.diffsSent()")[n_sent:]
        ups = [u["id"] for x in d for u in x["updated"]]
        check("E. перетаскивание — одна разница, изменён только он", len(d) == 1 and ups == ["S0"], str(ups))
        s5 = tp.evaluate("() => getCurrentBoard().objects.find(o => o.id === 'S5').points[0].x")
        check("E. чужая правка посреди жеста осталась чужой и на месте", s5 == 600, str(s5))
        tp.close()

        # F. открытая запись отмены не должна ронять сохранение на списке
        # (штрих, выход в список — доска выгружена, — создание новой доски)
        page = open_board(browser, "T", [hline("A", 100, 300, 150)], cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate("() => { cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        pick(page, "pen")
        stroke(page, [(150, 400), (250, 420)])
        page.evaluate("() => backToList()")
        page.wait_for_timeout(500)
        page.click("#blCreateBoard")
        page.wait_for_function("() => B && boardActive && B.id !== 'bShared'", timeout=5000)
        check("F. после выхода в список новая доска создаётся и открывается", page.evaluate("() => getDB().boards.length") == 2)
        page.close()

        check("ошибок JavaScript нет", not errors, str(errors[:3]))
        browser.close()
    print()
    print("ИТОГ: всё прошло" if not fails else f"ИТОГ: провалено {len(fails)}: {fails}")
    return not fails


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
