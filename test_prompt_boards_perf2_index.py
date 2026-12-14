"""
«Скорость досок», шаг 2: кеш рамок и пространственный индекс.

Главная опасность кеша — устаревшая рамка: объект сдвинули, а рамка
осталась старой, и тогда ластик, щелчок и рамка выделения его не находят.
Поэтому правим объекты всеми способами, какими их правит доска, и после
каждого сверяем:
  - objectBBox() (из кеша) с рамкой, посчитанной заново по всем точкам;
  - ответ индекса sceneQueryRect() на сотню случайных прямоугольников —
    с полным перебором доски.

Способы правки: перетаскивание мышью (точки заменяются новым массивом),
ручка прямой (points[i] = точка), прямое изменение точки на месте
(p.x = …, без вызова перерисовки — «забывчивый» код), дописывание точки,
удаление и добавление объектов, подмена объекта копией (так приходят
правки из облака), отмена и повтор, загрузка новой доски целиком.

Ещё: в сохранённые данные (JSON доски) ничего служебного не попало;
щелчок, выделение рамкой и лассо находят объекты как раньше (подробно —
test_prompt22_select_lasso_eraser.py).

Запуск: python3 test_prompt_boards_perf2_index.py (сервер поднимается сам).
"""
import sys

from playwright.sync_api import sync_playwright

from test_prompt53_cloud_stale_versions import local_server
from test_prompt_cloud_wheel_resize import open_board
from test_prompt22_select_lasso_eraser import scr, pick

fails = []


def check(msg, cond, extra=""):
    print(("[OK]   " if cond else "[FAIL] ") + msg + (f" — {extra}" if extra and not cond else ""))
    if not cond:
        fails.append(msg)


# сверка: рамки и индекс против полного перебора. «Забывчивое» изменение
# на месте индекс видит после scheduleRedraw (его зовёт любой код, который
# правит доску) — sceneMarkDirty проверяется отдельно
VERIFY = r"""() => {
  let s = 777;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const objs = getCurrentBoard().objects;
  let badBox = 0, badQ = 0, firstBad = null;
  objs.forEach(o => {
    const a = objectBBox(o), b = computeObjectBBox(o);
    if (a.minX !== b.minX || a.minY !== b.minY || a.maxX !== b.maxX || a.maxY !== b.maxY){ badBox++; firstBad = firstBad || o.id; }
  });
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  objs.forEach(o => { const b = computeObjectBBox(o); minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY); maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY); });
  for (let k = 0; k < 120; k++){
    const w = rnd() * (k % 3 === 0 ? 4000 : 600), h = rnd() * (k % 3 === 0 ? 3000 : 400);
    const x0 = minX - 200 + rnd() * (maxX - minX + 400), y0 = minY - 200 + rnd() * (maxY - minY + 400);
    const x1 = x0 + w, y1 = y0 + h;
    const got = sceneQueryRect(x0, y0, x1, y1).map(o => o.id).join('|');
    const want = objs.filter(o => { const b = computeObjectBBox(o); return b.maxX >= x0 && b.minX <= x1 && b.maxY >= y0 && b.minY <= y1; }).map(o => o.id).join('|');
    if (got !== want){ badQ++; if (!firstBad) firstBad = 'q:' + got.slice(0, 80) + ' vs ' + want.slice(0, 80); }
  }
  return { badBox, badQ, firstBad, n: objs.length };
}"""

GEN = r"""(n) => {
  let s = 4242;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const out = [];
  for (let i = 0; i < n; i++){
    const k = 20 + Math.floor(rnd() * 120);
    let x = rnd() * 9000, y = rnd() * 7000, a = rnd() * 6;
    const pts = [];
    for (let j = 0; j < k; j++){ a += (rnd() - .5) * .6; x += Math.cos(a) * 3; y += Math.sin(a) * 3; pts.push({ x, y }); }
    out.push({ id: 's' + i, type: 'pen', color: '--pencil', width: 2, points: pts });
  }
  out.push({ id: 'L1', type: 'line', color: '--pencil', width: 2, points: [{x: 100, y: 100}, {x: 400, y: 160}] });
  out.push({ id: 'E1', type: 'ellipse', color: '--pencil', width: 2, points: [{x: 600, y: 300}], rx: 80, ry: 40 });
  out.push({ id: 'T1', type: 'text', color: '--pencil', content: 'abc', fontSize: 22, points: [{x: 900, y: 300}], w: 60, h: 28 });
  out.push({ id: 'C1', type: 'curve', color: '--pencil', width: 2, points: Array.from({length: 20}, (_, i) => ({x: 1200 + i * 20, y: 400 + (i % 3) * 10})) });
  return out;
}"""


def verify(page, label):
    r = page.evaluate(VERIFY)
    check(f"{label}: рамки из кеша верные", r["badBox"] == 0, str(r))
    check(f"{label}: индекс отвечает как полный перебор", r["badQ"] == 0, str(r))


def run():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []
        page = open_board(browser, "T", [], cloud=False)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.evaluate(f"() => {{ const b = getCurrentBoard(); b.objects = ({GEN})(600); undoStack.length = 0; scheduleRedraw(); }}")
        page.wait_for_timeout(100)
        verify(page, "1. новая доска целиком")

        # в данных доски нет ничего служебного
        keys = page.evaluate("() => [...new Set(getCurrentBoard().objects.flatMap(o => Object.keys(o)))].sort()")
        check("служебного в данных объектов нет", keys == sorted(["id", "type", "color", "width", "points", "content", "fontSize", "w", "h", "rx", "ry"]), str(keys))

        # 2. «забывчивое» изменение на месте: точки штриха сдвинуты p.x += …
        page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 's5'); o.points.forEach(p => { p.x += 3000; p.y += 500; }); scheduleRedraw(); }")
        verify(page, "2. сдвиг точек на месте")
        # 3. ручка: замена одной точки (как applyHandle)
        page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 'L1'); o.points[1] = { x: 5000, y: 6000 }; scheduleRedraw(); }")
        verify(page, "3. замена точки прямой")
        # 4. перенос: новый массив точек
        page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 's7'); o.points = o.points.map(p => ({ x: p.x - 2500, y: p.y + 1200 })); scheduleRedraw(); }")
        verify(page, "4. перенос новым массивом")
        # 5. дописали точку
        page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 's9'); o.points.push({ x: -800, y: -900 }); scheduleRedraw(); }")
        verify(page, "5. дописанная точка")
        # 6. опорная точка кривой
        page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 'C1'); o.ctrl = { x: 1300, y: -2000 }; scheduleRedraw(); }")
        verify(page, "6. опорная точка кривой")
        # 7. удаление, добавление, подмена копией (как приходит правка из облака)
        page.evaluate("""() => { const b = getCurrentBoard();
            b.objects.splice(10, 5);
            b.objects.push({ id: 'n1', type: 'pen', color: '--pencil', width: 2, points: Array.from({length: 30}, (_, i) => ({ x: 7000 + i, y: 100 + i * 4 })) });
            const i = b.objects.findIndex(o => o.id === 's20');
            const c = JSON.parse(JSON.stringify(b.objects[i])); c.points.forEach(p => { p.y += 4000; });
            b.objects[i] = c; }""")
        verify(page, "7. удаление, добавление, подмена копией (без scheduleRedraw)")
        # 8. отмена и повтор (объекты собираются заново из снимка)
        page.evaluate("() => { pushUndo(); const b = getCurrentBoard(); b.objects = b.objects.filter(o => !/^s1\\d$/.test(o.id)); saveDB(); scheduleRedraw(); }")
        verify(page, "8а. после правки")
        page.evaluate("() => doUndo()")
        verify(page, "8б. после отмены")
        page.evaluate("() => doRedo()")
        verify(page, "8в. после повтора")
        # 9. перетаскивание мышью выделением
        page.evaluate("""() => { const b = getCurrentBoard(); b.objects.push({ id: 'drag', type: 'pen', color: '--pencil', width: 4,
            points: Array.from({length: 40}, (_, i) => ({ x: 200 + i * 5, y: 250 + (i % 2) * 6 })) }); scheduleRedraw(); }""")
        page.evaluate("() => { cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        pick(page, "select")
        # Без предварительного выделения протяжка рисует рамку.
        page.mouse.click(*scr(page, 300, 253))
        page.mouse.move(*scr(page, 300, 253))
        page.mouse.down()
        page.mouse.move(*scr(page, 500, 453), steps=6)
        page.mouse.up()
        page.wait_for_timeout(100)
        moved = page.evaluate("() => getCurrentBoard().objects.find(o => o.id === 'drag').points[0]")
        check("9. объект перетащен", abs(moved["x"] - 400) < 1 and abs(moved["y"] - 450) < 1, str(moved))
        verify(page, "9. после перетаскивания")
        # щелчок по перетащенному на новом месте находит его, на старом — нет
        page.evaluate("() => { selectedId = null; multiSelectIds = []; }")
        page.mouse.click(*scr(page, 500, 453))
        page.wait_for_timeout(60)
        check("9. щелчок на новом месте выделяет объект", page.evaluate("() => selectedId") == "drag")
        page.keyboard.press("Escape")
        page.mouse.click(*scr(page, 300, 253))
        page.wait_for_timeout(60)
        check("9. на старом месте его больше нет", page.evaluate("() => selectedId") != "drag")
        # 10. другая доска — индекс строится заново
        page.evaluate(f"() => {{ const b = getCurrentBoard(); b.objects = ({GEN})(300); scheduleRedraw(); }}")
        verify(page, "10. доска заменена целиком")

        check("ошибок JavaScript нет", not errors, str(errors[:3]))
        browser.close()
    print()
    print("ИТОГ: всё прошло" if not fails else f"ИТОГ: провалено {len(fails)}: {fails}")
    return not fails


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
