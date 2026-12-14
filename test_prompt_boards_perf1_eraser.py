"""
«Скорость досок», шаг 1: ластик одним жестом.

Пока ластик ведут, данные доски не меняются: задетое «Объектом» бледнеет,
для «Области» копятся куски. При отпускании — одна правка: один снимок
отмены, одно сохранение, одна разница в облако. pointercancel, Escape и
смена инструмента посреди жеста ничего не применяют.

Проверяем:
  A. «Объект», своя доска: по ходу жеста объекты на месте (бледнеют), после
     отпускания стёрты все три, отмена — одна, одна ⌘Z возвращает всё;
     быстрый мах (два далёких события) стирает и то, что между ними;
     закреплённое не стирается.
  B. «Область», своя доска: по ходу жеста доска та же, куски копятся;
     после отпускания на месте штрихов куски, отмена одна.
  C. Escape, pointercancel и смена инструмента посреди жеста — ничего не
     стёрто, после отпускания тоже, бледного не осталось.
  D. Общая доска (заглушка облака): жест «Объекта» с паузой больше 250 мс
     посреди — в рассылке ОДНА разница со всеми стёртыми, в базу один
     запрос удаления, база совпадает с экраном; облачная отмена одним шагом
     возвращает всё, и это тоже одна разница. То же для «Области».

Запуск: python3 test_prompt_boards_perf1_eraser.py (сервер поднимается сам).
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


def ids(page):
    return sorted(page.evaluate("() => getCurrentBoard().objects.map(o => o.id)"))


def vline(oid, x, y0=100, y1=300, **kw):
    o = hline(oid, 0, 0, 0, **kw)
    o["points"] = [{"x": x, "y": y} for y in range(y0, y1 + 1, 10)]
    return o


def press(page, x, y):
    page.mouse.move(*scr(page, x, y))
    page.mouse.down()


def move(page, x, y, steps=4):
    page.mouse.move(*scr(page, x, y), steps=steps)


def run():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []
        base = [vline("A", 150), vline("B", 250), vline("C", 350), vline("Z", 450, locked=True), vline("D", 650)]

        # ═══ A. «Объект», своя доска ═══
        page = open_board(browser, "T", base, cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate("() => { setEraserMode('object'); setEraserSize(28); undoStack.length = 0; }")
        pick(page, "eraser")
        press(page, 100, 200)
        move(page, 270, 200)
        page.wait_for_timeout(300)   # пауза посреди жеста
        move(page, 380, 205)
        mid = page.evaluate("() => ({ n: getCurrentBoard().objects.length, hit: eraseGesture ? [...eraseGesture.hit.keys()].sort() : null, undo: undoStack.length })")
        check("A. по ходу жеста доска не тронута", mid["n"] == 5, str(mid))
        check("A. задетое помечено бледным", mid["hit"] == ["A", "B", "C"], str(mid))
        check("A. по ходу жеста снимков отмены нет", mid["undo"] == 0, str(mid))
        move(page, 470, 200)          # через закреплённое
        page.mouse.up()
        page.wait_for_timeout(80)
        check("A. после отпускания стёрто всё задетое, закреплённое на месте", ids(page) == ["D", "Z"], str(ids(page)))
        check("A. весь жест — один снимок отмены", page.evaluate("() => undoStack.length") == 1)
        check("A. жест закрыт", page.evaluate("() => eraseGesture === null"))
        page.keyboard.press("Control+z")
        page.wait_for_timeout(80)
        check("A. одна отмена вернула все три", ids(page) == ["A", "B", "C", "D", "Z"], str(ids(page)))
        # быстрый мах: два события далеко друг от друга
        press(page, 100, 150)
        page.mouse.move(*scr(page, 400, 150), steps=1)
        page.mouse.up()
        page.wait_for_timeout(80)
        check("A. быстрый мах стирает и то, что между событиями", ids(page) == ["D", "Z"], str(ids(page)))
        page.keyboard.press("Control+z")
        page.wait_for_timeout(80)

        # ═══ B. «Область», своя доска ═══
        page.evaluate("() => { setEraserMode('area'); undoStack.length = 0; }")
        press(page, 100, 200)
        move(page, 380, 200)
        mid = page.evaluate("""() => ({ ids: getCurrentBoard().objects.map(o => o.id).sort(),
            work: eraseGesture ? [...eraseGesture.work.keys()].sort() : null,
            pieces: eraseGesture ? [...eraseGesture.work.values()].map(w => w.pieces.length) : null })""")
        check("B. по ходу жеста доска та же", mid["ids"] == ["A", "B", "C", "D", "Z"], str(mid))
        check("B. куски копятся: у каждого задетого по два", mid["work"] == ["A", "B", "C"] and mid["pieces"] == [2, 2, 2], str(mid))
        page.mouse.up()
        page.wait_for_timeout(80)
        after = page.evaluate("""() => getCurrentBoard().objects.map(o => ({ id: o.id, ys: o.points.map(p => p.y) }))""")
        left = [o for o in after if o["id"] not in ("D", "Z")]
        check("B. на месте трёх штрихов — шесть кусков", len(left) == 6 and not any(o["id"] in ("A", "B", "C") for o in after), str([o["id"] for o in after]))
        gap_ok = all(max(o["ys"]) < 200 - 13.9 or min(o["ys"]) > 200 + 13.9 for o in left)
        check("B. под ластиком ничего не осталось", gap_ok)
        check("B. одна отмена на жест", page.evaluate("() => undoStack.length") == 1)
        page.keyboard.press("Control+z")
        page.wait_for_timeout(80)
        check("B. отмена вернула штрихи целиком", ids(page) == ["A", "B", "C", "D", "Z"], str(ids(page)))

        # ═══ C. отмена жеста ═══
        page.evaluate("() => { setEraserMode('object'); undoStack.length = 0; }")
        press(page, 100, 200)
        move(page, 380, 200)
        page.keyboard.press("Escape")
        page.wait_for_timeout(40)
        move(page, 700, 200)
        page.mouse.up()
        page.wait_for_timeout(80)
        check("C. Escape: ничего не стёрто, и после отпускания тоже", ids(page) == ["A", "B", "C", "D", "Z"], str(ids(page)))
        check("C. Escape: бледного не осталось, снимков нет",
              page.evaluate("() => eraseGesture === null && undoStack.length === 0"))

        press(page, 100, 200)
        move(page, 380, 200)
        page.evaluate("() => canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }))")
        page.mouse.up()
        page.wait_for_timeout(80)
        check("C. pointercancel: ничего не стёрто", ids(page) == ["A", "B", "C", "D", "Z"], str(ids(page)))
        check("C. pointercancel: жест закрыт, снимков нет", page.evaluate("() => eraseGesture === null && undoStack.length === 0"))

        page.evaluate("() => setEraserMode('area')")
        press(page, 100, 200)
        move(page, 380, 200)
        page.evaluate("() => document.querySelector('#bdDock .bd-tool[data-tool=\"pen\"]').click()")
        page.mouse.up()
        page.wait_for_timeout(80)
        check("C. смена инструмента: ничего не разрезано", ids(page) == ["A", "B", "C", "D", "Z"], str(ids(page)))
        check("C. смена инструмента: жест закрыт", page.evaluate("() => eraseGesture === null && undoStack.length === 0"))
        page.close()

        # ═══ D. общая доска ═══
        shared = [dict(vline(i, x), rv=1, rvBy="T") for i, x in (("A", 150), ("B", 250), ("C", 350), ("D", 650))]
        tp = open_board(browser, "T", shared)
        tp.on("pageerror", lambda e: errors.append(str(e)))
        tp.evaluate("() => { setEraserMode('object'); setEraserSize(28); }")
        pick(tp, "eraser")
        tp.evaluate("() => window.__cloudDiffTest.writesIdle()")
        n_sent = len(tp.evaluate("() => window.__fake.diffsSent()"))
        n_log = tp.evaluate("() => window.__fake.log.length")
        press(tp, 100, 200)
        move(tp, 200, 200)
        tp.wait_for_timeout(400)      # пауза дольше 250 мс
        move(tp, 270, 200)
        tp.wait_for_timeout(400)
        move(tp, 380, 200)
        sent_mid = len(tp.evaluate("() => window.__fake.diffsSent()")) - n_sent
        check("D. по ходу жеста в облако ничего не ушло", sent_mid == 0, str(sent_mid))
        tp.mouse.up()
        tp.wait_for_timeout(400)
        tp.evaluate("() => window.__cloudDiffTest.writesIdle()")
        diffs = tp.evaluate("() => window.__fake.diffsSent()")[n_sent:]
        check("D. «Объект»: одна разница на жест", len(diffs) == 1, str(len(diffs)))
        removed = sorted(r["id"] for d in diffs for r in d["removed"])
        check("D. в ней все три стёртых", removed == ["A", "B", "C"], str(removed))
        log = tp.evaluate("() => window.__fake.log")[n_log:]
        dels = [x for x in log if x[0] == "delete"]
        check("D. в базу — один запрос удаления", len(dels) == 1 and sorted(dels[0][1]) == ["A", "B", "C"], str(log))
        loc = ids(tp)
        db = sorted(tp.evaluate("() => [...window.__fake.rows.keys()]"))
        check("D. база совпадает с экраном", loc == db == ["D"], f"{loc} / {db}")
        n_sent = len(tp.evaluate("() => window.__fake.diffsSent()"))
        tp.keyboard.press("Control+z")
        tp.wait_for_timeout(300)
        tp.evaluate("() => window.__cloudDiffTest.writesIdle()")
        diffs = tp.evaluate("() => window.__fake.diffsSent()")[n_sent:]
        check("D. облачная отмена вернула все три одним шагом", ids(tp) == ["A", "B", "C", "D"], str(ids(tp)))
        check("D. отмена — одна разница", len(diffs) == 1 and sorted(a["id"] for a in diffs[0]["added"]) == ["A", "B", "C"], str(diffs))
        db = sorted(tp.evaluate("() => [...window.__fake.rows.keys()]"))
        check("D. после отмены база совпадает с экраном", db == ["A", "B", "C", "D"], str(db))

        tp.evaluate("() => setEraserMode('area')")
        n_sent = len(tp.evaluate("() => window.__fake.diffsSent()"))
        press(tp, 100, 200)
        move(tp, 200, 200)
        tp.wait_for_timeout(400)
        move(tp, 380, 200)
        tp.mouse.up()
        tp.wait_for_timeout(400)
        tp.evaluate("() => window.__cloudDiffTest.writesIdle()")
        diffs = tp.evaluate("() => window.__fake.diffsSent()")[n_sent:]
        check("D. «Область»: одна разница на жест", len(diffs) == 1, str(len(diffs)))
        if diffs:
            check("D. «Область»: три удалены, шесть кусков добавлены",
                  sorted(r["id"] for r in diffs[0]["removed"]) == ["A", "B", "C"] and len(diffs[0]["added"]) == 6)
        loc = tp.evaluate("() => JSON.stringify(getCurrentBoard().objects.map(o => [o.id, o.points]).sort())")
        db = tp.evaluate("() => JSON.stringify([...window.__fake.rows.values()].map(o => [o.id, o.points]).sort())")
        check("D. «Область»: база совпадает с экраном", loc == db)
        tp.close()

        check("ошибок JavaScript нет", not errors, str(errors[:3]))
        browser.close()
    print()
    print("ИТОГ: всё прошло" if not fails else f"ИТОГ: провалено {len(fails)}: {fails}")
    return not fails


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
