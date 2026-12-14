"""
Промпт №81: три правки досок (boards.html / boards-core.js).

Проверяем:
  1. Окно вставки картинки помнит «Закрепить» и «Привязку к сетке» с прошлой
     вставки (и после перезагрузки); «Сохранить в библиотеку» — нет; просто
     открыть и закрыть окно — не выбор, состояние не меняется.
  2. Рамка обрезки в предпросмотре подвижная: внутри — перенос целиком (и
     упирается в край картинки), за край — тянется одна сторона, за угол —
     две, мимо рамки — новая; на доску ложится вырезанный кусок нужного размера.
  3. «Координатная прямая» из настроек «Прямой» и из «Дополнительно»: протяжкой, сразу со стрелкой и
     делениями через клетку, ноль у середины, подписи вкл/выкл; в панели —
     клеток в единичном отрезке и нумерация, меняют и только что начерченную;
     ручка нуля двигает деления, конец — нет; настройки и прямая переживают
     перезагрузку; работает и в заметках справочной панели; нет ошибок JS.
  4. «Дополнительно» открывается над доком; плоскость строит связанные оси,
     таблица вставляется в поле доски и редактируется. Проверяем режимы
     нумерации, прозрачность таблицы и изменение размеров мышью.

Запуск: python3 test_prompt81_board_axis_crop.py (сервер поднимается сам).
"""
import contextlib
import http.client
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 9001
BASE = f"http://127.0.0.1:{PORT}"


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/boards.html")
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


BOOT_JS = """() => {
  const gate = document.getElementById('authGate');
  if (gate) gate.style.display = 'none';
  window.boardsAppBoot();
}"""

LITE = {
    "id": "bA", "name": "Урок", "folderId": None,
    "createdAt": 1000, "updatedAt": 1000, "lastOpenedAt": None, "rev": 1,
    "cellSize": 24, "sheetCols": 76, "sheetRows": 54, "pageOrder": "h",
    "recentColors": [], "colorUsage": {},
}

SEED_JS = """([boards, payloads]) => new Promise((resolve, reject) => {
    const req = indexedDB.open('ogeBoardsDB', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('state');
    req.onsuccess = () => {
      const tx = req.result.transaction('state', 'readwrite');
      const st = tx.objectStore('state');
      st.put({ __v: 2, folders: [], boards, deleted: [], sortMode: 'my' }, 'db');
      Object.keys(payloads).forEach(id => st.put(payloads[id], 'boarddata:' + id));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
})"""

# картинка 400×300: левая половина красная, правая синяя — по вырезанному
# куску видно, откуда его взяли
IMG_JS = """() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300;
  const x = c.getContext('2d'); x.fillStyle = '#d00'; x.fillRect(0, 0, 200, 300);
  x.fillStyle = '#00d'; x.fillRect(200, 0, 200, 300); return c.toDataURL('image/png'); }"""


def boot(page, seed):
    page.route("https://**/*", lambda r: r.abort())
    # Фоновые уведомления не участвуют в проверке локального холста.
    page.add_init_script("""(() => {
        const fetchRemote = window.fetch.bind(window);
        window.fetch = (resource, options) => {
            const url = typeof resource === 'string' ? resource : resource?.url;
            if (url?.includes('/realtime/v1/api/broadcast')) return Promise.resolve(new Response('{}', { status: 200 }));
            return fetchRemote(resource, options);
        };
    })()""")
    page.goto(f"{BASE}/boards.html")
    if seed:
        page.evaluate(SEED_JS, [[LITE], {"bA": {"objects": [], "imageLib": []}}])
        page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB && window.getDB().boards.length >= 1")
    page.evaluate("() => window.openBoard('bA')")
    page.wait_for_function("() => window.getCurrentBoard() && Array.isArray(window.getCurrentBoard().objects)")
    page.wait_for_timeout(300)


def open_board(ctx, errors, w=1400, h=900):
    page = ctx.new_page()
    page.set_viewport_size({"width": w, "height": h})
    page.on("pageerror", lambda e: errors.append(str(e)))
    boot(page, True)
    return page


def reload_board(page):
    # ждём, пока автосохранение допишет доску, иначе перезагрузка унесёт штрихи
    page.wait_for_timeout(700)
    page.evaluate("() => window.idbSaveDB && window.idbSaveDB()")
    page.wait_for_timeout(300)
    page.reload()
    boot(page, False)


def pick_tool(page, t):
    if t in ("axis", "plane"):
        page.click("#bdExtraToolsToggle")
        page.click(f'#bdExtraTools [data-tool="{t}"]')
        return
    page.click(f'#bdDock .bd-tool[data-tool="{t}"]')
    page.wait_for_timeout(60)


def w2s(page, x, y):
    return page.evaluate("""([x, y]) => { const r = canvas.getBoundingClientRect();
        return [r.left + (x - cam.x) * cam.zoom, r.top + (y - cam.y) * cam.zoom]; }""", [x, y])


def drag(page, a, b, steps=6):
    page.mouse.move(a[0], a[1])
    page.mouse.down()
    for i in range(1, steps + 1):
        page.mouse.move(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
    page.mouse.up()
    page.wait_for_timeout(80)


def objs(page):
    return page.evaluate("() => JSON.parse(JSON.stringify(B.objects))")


def dark_px(page, sx, sy, w, h, thr=330):
    """сколько «чернильных» пикселей холста доски в прямоугольнике окна"""
    page.wait_for_timeout(120)
    return page.evaluate("""([sx, sy, w, h, thr]) => {
        const r = canvas.getBoundingClientRect();
        const k = canvas.width / r.width;
        const d = canvas.getContext('2d').getImageData(Math.round((sx - r.left) * k), Math.round((sy - r.top) * k),
                                                       Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] < thr) n++;
        return n; }""", [sx, sy, w, h, thr])


def near(a, b, tol=0.6):
    return abs(a - b) <= tol


def open_modal(page):
    page.evaluate(f"async () => {{ await openImageModal(({IMG_JS})(), {{x: 600, y: 400}}); }}")
    page.wait_for_selector("#imgModalBackdrop.open")
    page.wait_for_function("() => { const im = document.querySelector('#imgModalPreview img'); return im && im.complete && im.naturalWidth > 0; }")
    page.wait_for_timeout(80)


def img_box(page):
    return page.evaluate("() => { const r = document.querySelector('#imgModalPreview img').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")


def crop(page):
    return page.evaluate("() => cropRect && Object.assign({}, cropRect)")


def run():
    failures = []

    def check(name, cond, extra=""):
        print(f"[{'OK' if cond else 'FAIL'}] {name}" + (f"  ({extra})" if extra and not cond else ""))
        if not cond:
            failures.append(name)

    with local_server(), sync_playwright() as p:
        browser = getattr(p, os.environ.get("MATHH_TEST_BROWSER", "chromium")).launch()
        errors = []
        ctx = browser.new_context()
        page = open_board(ctx, errors)

        # ═══ 1. окно вставки помнит «Закрепить» и «Привязку» ═════════════════
        open_modal(page)
        check("1. при первой вставке закрепление включено, привязка выключена",
              page.is_checked("#imgOptLock") and not page.is_checked("#imgOptSnap"))
        page.check("#imgOptSnap")
        page.check("#imgOptLib")
        page.click("#imgModalInsert")
        page.wait_for_timeout(150)
        o = objs(page)
        check("1. вставленная картинка закреплена", len(o) == 1 and o[0]["locked"] is True)
        open_modal(page)
        check("1. следующая картинка — галочка «Закрепить» уже стоит", page.is_checked("#imgOptLock"))
        check("1. «Привязка к сетке» тоже запомнилась", page.is_checked("#imgOptSnap"))
        check("1. «Сохранить в библиотеку» не запоминается", not page.is_checked("#imgOptLib"))
        page.uncheck("#imgOptLock")
        page.click("#imgModalClose")
        open_modal(page)
        check("1. открыть, снять галочку и закрыть без вставки — не выбор",
              page.is_checked("#imgOptLock"))
        page.uncheck("#imgOptLock")
        page.click("#imgModalInsert")
        page.wait_for_timeout(150)
        check("1. вставили открепленной — она открепленная", objs(page)[-1]["locked"] is False)
        open_modal(page)
        check("1. и следующая уже без галочки", not page.is_checked("#imgOptLock"))
        page.check("#imgOptLock")
        page.click("#imgModalInsert")
        page.wait_for_timeout(150)
        reload_board(page)
        open_modal(page)
        check("1. после перезагрузки страницы галочка на месте",
              page.is_checked("#imgOptLock") and page.is_checked("#imgOptSnap"))

        # ═══ 2. подвижная рамка обрезки ══════════════════════════════════════
        page.uncheck("#imgOptSnap")
        L, T, W, H = img_box(page)
        X = lambda f: L + W * f
        Y = lambda f: T + H * f
        drag(page, (X(0.2), Y(0.2)), (X(0.6), Y(0.6)))
        c0 = crop(page)
        check("2. рамка нарисована протяжкой", c0 and near(c0["x"], 0.2, 0.02) and near(c0["w"], 0.4, 0.02), str(c0))
        check("2. на рамке видны ручки краёв",
              page.locator("#imgCropBox i").count() == 8 and page.is_visible("#imgCropBox i.se"))
        page.mouse.move(X(0.4), Y(0.4))
        cur_in = page.evaluate("() => document.getElementById('imgModalPreview').style.cursor")
        page.mouse.move(X(0.6), Y(0.4))
        cur_e = page.evaluate("() => document.getElementById('imgModalPreview').style.cursor")
        page.mouse.move(X(0.6), Y(0.6))
        cur_se = page.evaluate("() => document.getElementById('imgModalPreview').style.cursor")
        check("2. курсор подсказывает: внутри — перенос, на краю и в углу — растяжка",
              cur_in == "move" and cur_e == "ew-resize" and cur_se == "nwse-resize", f"{cur_in} {cur_e} {cur_se}")
        drag(page, (X(0.4), Y(0.4)), (X(0.5), Y(0.3)))
        c1 = crop(page)
        check("2. за середину рамка едет целиком, размер прежний",
              c1 and near(c1["x"], 0.3, 0.02) and near(c1["y"], 0.1, 0.02)
              and near(c1["w"], c0["w"], 0.005) and near(c1["h"], c0["h"], 0.005), str(c1))
        drag(page, (X(0.5), Y(0.3)), (X(0.95), Y(0.5)))
        c2 = crop(page)
        check("2. перенос упирается в край картинки, рамка не сжимается",
              c2 and near(c2["x"] + c2["w"], 1.0, 0.005) and near(c2["w"], c0["w"], 0.005), str(c2))
        # правый край → левее, ширина меньше, левый край на месте
        right = c2["x"] + c2["w"]
        drag(page, (X(right), Y(c2["y"] + c2["h"] / 2)), (X(0.85), Y(c2["y"] + c2["h"] / 2)))
        c3 = crop(page)
        check("2. за правый край тянется только правая сторона",
              c3 and near(c3["x"], c2["x"], 0.005) and near(c3["x"] + c3["w"], 0.85, 0.02)
              and near(c3["y"], c2["y"], 0.005) and near(c3["h"], c2["h"], 0.005), str(c3))
        drag(page, (X(c3["x"]), Y(c3["y"])), (X(0.5), Y(0.05)))
        c4 = crop(page)
        check("2. за левый верхний угол тянутся две стороны, правый нижний на месте",
              c4 and near(c4["x"], 0.5, 0.02) and near(c4["y"], 0.05, 0.02)
              and near(c4["x"] + c4["w"], c3["x"] + c3["w"], 0.005)
              and near(c4["y"] + c4["h"], c3["y"] + c3["h"], 0.005), str(c4))
        drag(page, (X(c4["x"] + c4["w"]), Y(c4["y"] + c4["h"] / 2)), (X(0.1), Y(c4["y"] + c4["h"] / 2)))
        c5 = crop(page)
        check("2. край не выворачивается через противоположный — упирается в минимум",
              c5 and near(c5["x"], c4["x"], 0.005) and c5["w"] > 0.015 and c5["w"] < 0.03, str(c5))
        page.mouse.click(X(c5["x"] + c5["w"] / 2), Y(c5["y"] + c5["h"] / 2))
        page.wait_for_timeout(60)
        check("2. клик внутри рамки её не сбрасывает", crop(page) is not None)
        drag(page, (X(0.05), Y(0.6)), (X(0.35), Y(0.9)))
        c6 = crop(page)
        check("2. протяжка мимо рамки рисует новую",
              c6 and near(c6["x"], 0.05, 0.02) and near(c6["y"], 0.6, 0.02) and near(c6["w"], 0.3, 0.02), str(c6))
        page.mouse.click(X(0.9), Y(0.1))
        page.wait_for_timeout(60)
        check("2. клик мимо рамки без протяжки — рамки нет (как раньше)", crop(page) is None)
        drag(page, (X(0.05), Y(0.6)), (X(0.35), Y(0.9)))
        page.click("#imgModalInsert")
        page.wait_for_timeout(300)
        last = objs(page)[-1]
        check("2. на доску лёг вырезанный кусок (≈120×90 из 400×300)",
              abs(last["natW"] - 120) <= 3 and abs(last["natH"] - 90) <= 3, f'{last["natW"]}x{last["natH"]}')

        # ═══ 3. координатная прямая ══════════════════════════════════════════
        page.evaluate("() => { B.objects = []; selectedId = null; cam.x = 0; cam.y = 0; cam.zoom = 1; scheduleRedraw(); }")
        pick_tool(page, "pen")
        check("3. свободное перо по умолчанию, привязку можно включить",
              not page.is_visible("#toggleFill") and page.is_visible("#toggleSnap")
              and page.get_attribute("#toggleSnap", "aria-pressed") == "false")
        pick_tool(page, "quad")
        check("3. у прямоугольника доступны заливка и прилипание", page.is_visible("#toggleFill") and page.is_visible("#toggleSnap"))
        pick_tool(page, "line")
        check("3. у прямой нет заливки", not page.is_visible("#toggleFill"))
        check("3. координатная прямая сразу за двусторонней стрелкой",
              page.is_visible("#toggleArrowBoth + #lineAxisTool"))
        page.click("#lineAxisTool")
        check("3. в панели инструмента — клеток в единичном отрезке и нумерация",
              page.is_visible("#bdAxisField") and page.is_visible("#toggleAxisNums")
              and page.inner_text("#axisCellsVal").strip() == "1"
              and page.evaluate("() => document.getElementById('toggleAxisNums').classList.contains('on')"))
        check("3. своих стрелок у неё в панели нет — стрелка всегда одна",
              not page.is_visible("#toggleArrowEnd"))
        a = w2s(page, 240, 480)
        b = w2s(page, 480, 480)
        page.mouse.move(*a)
        page.mouse.down()
        page.mouse.move(a[0] + 120, a[1])
        page.mouse.move(*b)
        page.wait_for_timeout(120)
        prev = dark_px(page, w2s(page, 312, 480)[0] - 1, a[1] - 5, 3, 3)
        check("3. во время протяжки уже видны деления", prev > 0 and len(objs(page)) == 0, str(prev))
        page.mouse.up()
        page.wait_for_timeout(120)
        o = objs(page)
        ax = o[0].get("axis") if len(o) == 1 else None
        check("3. построен 'line' со стрелкой и разметкой: 1 клетка, нумерация",
              ax and o[0]["type"] == "line" and o[0].get("arrowEnd") is True and not o[0].get("arrowStart")
              and ax["cells"] == 1 and ax["step"] == 24 and ax["nums"] is True, str(o))
        check("3. ноль — на делении у середины", ax and near(ax["z"], 120), str(ax))
        # деления: поперёк прямой на каждой клетке — чернила, между ними — пусто
        tick = dark_px(page, w2s(page, 312, 480)[0] - 1, a[1] - 5, 3, 3)
        gap = dark_px(page, w2s(page, 324, 480)[0] - 1, a[1] - 5, 3, 3)
        check("3. деления через каждую клетку", tick > 0 and gap == 0, f"{tick} {gap}")
        under = lambda wx: dark_px(page, w2s(page, wx, 480)[0] - 6, a[1] + 12, 12, 10)
        check("3. под делениями подписи (0 у середины, −1 левее, 1 правее)",
              under(360) > 0 and under(336) > 0 and under(384) > 0)
        page.click("#toggleAxisNums")
        page.wait_for_timeout(100)
        check("3. нумерацию выключили — у только что начерченной подписи пропали",
              objs(page)[0]["axis"]["nums"] is False and under(360) == 0)
        page.click("#toggleAxisNums")
        page.wait_for_timeout(100)
        check("3. включили снова — подписи вернулись", objs(page)[0]["axis"]["nums"] is True and under(360) > 0)
        page.click("#axisCellsPlus")
        page.wait_for_timeout(100)
        ax = objs(page)[0]["axis"]
        check("3. «+» — две клетки на единичный отрезок, ноль на месте",
              ax["cells"] == 2 and ax["step"] == 48 and near(ax["z"], 120) and page.inner_text("#axisCellsVal").strip() == "2", str(ax))
        check("3. деления теперь через две клетки",
              dark_px(page, w2s(page, 408, 480)[0] - 1, a[1] - 5, 3, 3) > 0
              and dark_px(page, w2s(page, 384, 480)[0] - 1, a[1] - 5, 3, 3) == 0)
        page.evaluate("() => doUndo()")
        page.wait_for_timeout(80)
        ax_u = objs(page)[0]["axis"] if objs(page) else None
        check("3. смена разметки отменяется одним Ctrl+Z", ax_u and ax_u["cells"] == 1, str(ax_u))
        # в панели после отмены по-прежнему «2» — применяем её к прямой снова
        page.evaluate("() => { const o = B.objects[0]; editLockId = o.id; selectedId = o.id; applyAxisOptsToLocked(); }")
        page.wait_for_timeout(80)
        # ручка нуля: тянем ноль на две клетки вправо — деления едут, концы нет
        z0 = w2s(page, 360, 480)
        drag(page, z0, (z0[0] + 48, z0[1] + 3))
        o = objs(page)[0]
        check("3. ручка нуля сдвигает ноль вдоль прямой, концы на месте",
              near(o["axis"]["z"], 168) and near(o["points"][0]["x"], 240) and near(o["points"][1]["x"], 480), str(o))
        # начало прямой левее на две клетки — ноль на доске там же, где был
        drag(page, a, (a[0] - 48, a[1]))
        o = objs(page)[0]
        zx = o["points"][0]["x"] + o["axis"]["z"]
        check("3. тянем начало — ноль остаётся на месте доски",
              near(o["points"][0]["x"], 192) and near(zx, 408), str(o))
        drag(page, b, (b[0] + 96, b[1]))
        o = objs(page)[0]
        check("3. тянем конец — ноль тоже на месте",
              near(o["points"][1]["x"], 576) and near(o["points"][0]["x"] + o["axis"]["z"], 408), str(o))
        # следующая прямая берёт текущие настройки
        page.mouse.click(700, 150)  # клик мимо снимает «замок», следующая протяжка — новая прямая
        drag(page, w2s(page, 240, 240), w2s(page, 480, 240))
        o = objs(page)
        check("3. следующая прямая — с той же разметкой (2 клетки)",
              len(o) == 2 and o[1].get("axis", {}).get("cells") == 2, str(o[-1]))
        reload_board(page)
        o = objs(page)
        check("3. прямые с разметкой пережили перезагрузку",
              len(o) == 2 and o[0].get("axis", {}).get("step") == 48 and near(o[0]["axis"]["z"], 216), str(o))
        pick_tool(page, "axis")
        check("3. настройки инструмента пережили перезагрузку",
              page.inner_text("#axisCellsVal").strip() == "2"
              and page.evaluate("() => document.getElementById('toggleAxisNums').classList.contains('on')"))
        # выгрузка PNG/PDF рисует той же renderObject — проверяем рисунок чужой камерой
        exp = page.evaluate("""() => { const o = B.objects[0]; const c = document.createElement('canvas'); c.width = 600; c.height = 200;
            const x = c.getContext('2d'); const cv = { x: 150, y: 400, zoom: 1 };
            const saved = cam; try { renderObject(x, o, cv); } catch (e) { return 'err ' + e; }
            return true; }""")
        check("3. объект рисуется функцией выгрузки без ошибок", exp is True, str(exp))
        # заметки справочной панели: тот же инструмент, та же протяжка
        rf = page.evaluate("""() => { try {
            rfShapeDrag = null;
            const sd = { type: DRAG_SHAPE_TOOLS['axis'], a: {x: 0, y: 0}, b: {x: 120, y: 0}, cells: 1, nums: false };
            const o = shapeFromDrag(sd, 1);
            return o && o.axis && o.axis.nums === false && o.axis.step === 24 && o.axis.z === 72; } catch (e) { return 'err ' + e; } }""")
        check("3. протяжка общая с заметками (shapeFromDrag), параметры из самой протяжки", rf is True, str(rf))

        # ═══ 4. дополнительные инструменты ════════════════════════════════
        page.click("#bdExtraToolsToggle")
        pop = page.locator("#bdExtraTools")
        check("4. меню содержит таблицу и обе координатные конструкции",
              [t.strip() for t in pop.get_by_role("button").all_text_contents()] ==
              ["Таблица", "Координатная плоскость", "Координатная прямая"])
        page.wait_for_function("""() => document.querySelector('#bdExtraTools').getBoundingClientRect().bottom
                                  < document.querySelector('#bdDock').getBoundingClientRect().top""")
        page.keyboard.press("Escape")
        check("4. Escape закрывает меню", not pop.is_visible())
        pick_tool(page, "plane")
        check("4. у плоскости шаг делений и отдельный выбор подписей",
              page.is_visible("#bdAxisField") and page.is_visible("#bdPlaneLabelMode") and not page.is_visible("#toggleAxisNums")
              and page.inner_text("#axisCellsVal").strip() == "1")
        page.click("#axisCellsPlus")
        page.evaluate("() => { cam.x = cam.y = 0; cam.zoom = 1; curSnap = true; scheduleRedraw(); }")
        before = len(objs(page))
        a = w2s(page, 680, 625)
        b = w2s(page, 385, 340)
        page.mouse.move(*a)
        page.mouse.down()
        page.mouse.move(*b)
        check("4. обе оси видны в предпросмотре",
              page.evaluate("() => shapeDrag.type === 'plane' && planeAxesFromDrag(shapeDrag, cam.zoom).length === 2"))
        page.mouse.up()
        axes = objs(page)[before:]
        origins = page.evaluate("() => B.objects.slice(-2).map(axisZeroPoint)")
        check("4. плоскость имеет две сгруппированные оси, общее начало и шаг",
              len(axes) == 2 and axes[0]["groupId"] == axes[1]["groupId"]
              and [o["axis"]["label"] for o in axes] == ["x", "y"]
              and all(o["arrowEnd"] and o["axis"]["step"] == 48 for o in axes)
              and origins[0] == origins[1]
              and axes[0]["points"][0]["x"] < axes[0]["points"][1]["x"]
              and axes[1]["points"][0]["y"] > axes[1]["points"][1]["y"])
        page.click("#undoBtn")
        check("4. обе оси отменяются одним действием", len(objs(page)) == before)
        page.click("#redoBtn")
        check("4. обе оси возвращаются одним действием", len(objs(page)) == before + 2)
        reload_board(page)
        check("4. плоскость переживает перезагрузку", objs(page)[-2:] == axes)
        pick_tool(page, "select")
        zero = origins[0]
        page.mouse.click(*w2s(page, zero["x"] + 60, zero["y"]))
        modes = page.locator("#bdPlaneLabelMode")
        modes.wait_for()
        texts = """() => {
          const c = document.createElement('canvas').getContext('2d'), labels = [];
          c.fillText = text => labels.push(text);
          for (const o of B.objects.slice(-2)) renderObject(c, o, { x: 0, y: 0, zoom: 1 });
          return labels;
        }"""
        check("4. полные подписи содержат положительные и отрицательные числа", "−2" in page.evaluate(texts))
        modes.select_option("unit")
        check("4. в минимальном виде один ноль, две единицы и названия осей",
              page.evaluate(texts) == ["0", "1", "x", "1", "y"])
        modes.select_option("off")
        check("4. режим без чисел сохраняет подписи x и y", page.evaluate(texts) == ["x", "y"])
        page.click("#undoBtn")
        check("4. один шаг отмены возвращает минимальный вид обеих осей",
              page.evaluate(texts) == ["0", "1", "x", "1", "y"])
        reload_board(page)
        check("4. режим подписей обеих осей сохраняется", page.evaluate(texts) == ["0", "1", "x", "1", "y"])
        labels_layout = page.evaluate("""() => {
          const measure = unitOnly => {
            const c = document.createElement('canvas').getContext('2d'), ticks = new Map(), labels = [];
            c.lineWidth = 2;
            c.lineTo = (x,y) => ticks.set(x,y);
            c.fillText = (text,x,y) => {
              if (text === '0' || text === 'x') return;
              const glyph = c.measureText(text);
              labels.push({ text, centered: c.textAlign === 'center' && ticks.has(x),
                            clear: y - glyph.actualBoundingBoxAscent > ticks.get(x) + c.lineWidth / 2,
                            size: parseFloat(c.font), tick: ticks.get(x) - 80 });
            };
            drawAxisDecor(c, { x: 16, y: 80 }, { x: 250, y: 80 },
                          { label: 'x', step: 24, cells: 1, z: 96, nums: true, unitOnly }, 1);
            return labels;
          };
          return { full: measure(false), unit: measure(true) };
        }""")
        check("4. цифры оси x, включая отрицательные, по центру делений и с зазором",
              any(label["text"].startswith("−") for label in labels_layout["full"])
              and all(label["centered"] and label["clear"] and near(label["size"], 13 / 1.5)
                      for label in labels_layout["full"] + labels_layout["unit"]), str(labels_layout))
        check("4. штрих единицы в минимальном режиме короче",
              len(labels_layout["unit"]) == 1 and labels_layout["unit"][0]["text"] == "1"
              and labels_layout["unit"][0]["tick"] < labels_layout["full"][0]["tick"], str(labels_layout))

        def start_table():
            page.click("#bdExtraToolsToggle")
            page.click("#bdInsertTable")
            page.get_by_role("button", name="Закрепить", exact=True).wait_for()

        preview = "() => bxTablePreview.table"
        style = page.get_by_label("Вид таблицы")
        pin = page.get_by_role("button", name="Закрепить", exact=True)
        snap = page.get_by_role("checkbox", name="К клеткам")
        editor = page.locator(".bx-ed-in")
        start_table()
        before_table = objs(page)
        undo_before = page.evaluate("() => undoStack.length")
        check("4. таблица сначала открывается в предпросмотре без поля ввода и записи на доску",
              pin.is_visible() and style.is_visible() and not editor.is_visible()
              and all(o["type"] != "table" for o in before_table))
        style.select_option("transparent")
        snap.uncheck()
        page.get_by_role("button", name="Увеличить число строк").click()
        initial = page.evaluate(preview)
        x, y = initial["points"][0].values()
        sx, sy = w2s(page, x + 24, y + 24)
        drag(page, (sx, sy), (sx + 43, sy + 29))
        moved = page.evaluate(preview)
        check("4. за середину перемещается только предпросмотр без прилипания",
              moved["points"][0] == {"x": x + 43, "y": y + 29} and objs(page) == before_table)
        end = w2s(page, x + 43 + moved["w"], y + 29 + moved["h"])
        drag(page, end, (end[0] + 42, end[1] + 22))
        resized_preview = page.evaluate(preview)
        check("4. угол растягивает предпросмотр без записи в историю",
              resized_preview["w"] > moved["w"] and resized_preview["h"] > moved["h"]
              and page.evaluate("() => undoStack.length") == undo_before)
        page.keyboard.press("Escape")
        check("4. Escape убирает предпросмотр без изменений доски",
              not pin.is_visible() and objs(page) == before_table)
        start_table()
        check("4. отменённые настройки не меняют следующую таблицу",
              style.input_value() == "header" and snap.is_checked())
        style.select_option("transparent")
        pin.click()
        editor.wait_for()
        check("4. при редактировании настройки таблицы снизу",
              style.is_visible() and page.locator(".bx-table-bar").bounding_box()["y"] > 650)
        check("4. у новой прозрачной таблицы все ячейки пустые",
              not editor.inner_text().strip()
              and page.evaluate("() => B.objects.at(-1).cells.every(row => row.every(cell => bxPlainText(cell.text) === ''))"))
        style.select_option("header")
        editor.fill("Скорость")
        style.select_option("transparent")
        editor.wait_for()
        check("4. переключение вида сохраняет текущую ячейку и её текст", editor.inner_text() == "Скорость")
        editor.press("Escape")
        table = objs(page)[-1]
        check("4. таблица вставлена как обычная таблица доски",
              table["type"] == "table" and table["tableStyle"] == "transparent"
              and len(table["rows"]) == len(table["cols"]) == 3 and not pop.is_visible())
        context_menu = page.locator("#bdCtxMenu")
        check("4. меню действий не перекрывает таблицу при выделении", not context_menu.is_visible())
        page.get_by_role("button", name="Действия с таблицей").click()
        check("4. действия открываются отдельной кнопкой", context_menu.is_visible())
        page.keyboard.press("Escape")
        check("4. Escape закрывает меню действий, сохраняя настройки таблицы", not context_menu.is_visible() and style.is_visible())
        pixels = """() => {
          const o = B.objects.at(-1), p = o.points[0], L = bxTableLayout(o);
          const cv = document.createElement('canvas'); cv.width = Math.ceil(L.size.w) + 16; cv.height = Math.ceil(L.size.h) + 16;
          const c = cv.getContext('2d');
          const prev = activeCam;
          activeCam = { x: p.x - 8, y: p.y - 8, zoom: 1 };
          try { renderObject(c, o, activeCam); } finally { activeCam = prev; }
          const alpha = (x, y) => c.getImageData(Math.round(x) + 8, Math.round(y) + 8, 1, 1).data[3];
          const midX = L.colX[1] + 20, midY = L.rowY[1] + 12;
          return [alpha(midX, midY), alpha(0, midY), alpha(midX, 0), alpha(L.colX[1], midY), alpha(midX, L.rowY[1])];
        }"""
        ink = page.evaluate(pixels)
        check("4. в прозрачном виде только внутренние линии", ink[:3] == [0, 0, 0] and all(ink[3:]), str(ink))
        style.select_option("header")
        check("4. цветной вид снова рисует заливку", page.evaluate(pixels)[0] == 255)
        style.select_option("transparent")
        page.get_by_role("button", name="Увеличить число строк").click()
        page.get_by_role("button", name="Увеличить число столбцов").click()
        grown = objs(page)[-1]
        check("4. добавление строки и столбца расширяет таблицу в обе стороны",
              len(grown["rows"]) == len(grown["cols"]) == 4 and grown["w"] > table["w"] and grown["h"] > table["h"])
        page.get_by_role("button", name="Уменьшить число строк").click()
        page.get_by_role("button", name="Уменьшить число столбцов").click()
        check("4. счётчики возвращаются к 3 × 3", page.locator(".bx-table-count output").all_inner_texts() == ["3", "3"])
        x, y = table["points"][0]["x"], table["points"][0]["y"]
        dx = x + table["cols"][0]
        dy = y + table["rows"][0] + table["rows"][1]
        drag(page, w2s(page, dx, y + table["rows"][0] + 12), w2s(page, dx + 48, y + table["rows"][0] + 12))
        drag(page, w2s(page, x + 25, dy), w2s(page, x + 25, dy + 24))
        resized = objs(page)[-1]
        check("4. протяжка разделителей меняет только соседние столбцы и строки",
              resized["cols"] == [table["cols"][0] + 48, table["cols"][1] - 48, table["cols"][2]]
              and resized["rows"] == [table["rows"][0], table["rows"][1] + 24, table["rows"][2] - 24]
              and resized["w"] == table["w"] and resized["h"] == table["h"], str((resized["cols"], resized["rows"])))
        corner = w2s(page, x + resized["w"], y + resized["h"])
        drag(page, corner, (corner[0] + 96, corner[1] + 48))
        final_table = objs(page)[-1]
        check("4. угловая ручка меняет ширину и высоту всей таблицы",
              final_table["w"] > resized["w"] and final_table["h"] > resized["h"])
        reload_board(page)
        table = objs(page)[-1]
        check("4. вид, размеры и текст первой ячейки переживают перезагрузку",
              table == final_table and table["cells"][0][0]["text"]["paras"][0]["runs"][0]["t"] == "Скорость")

        start_table()
        check("4. новая таблица после перезагрузки наследует вид, размеры и пустые ячейки",
              style.input_value() == "transparent" and snap.is_checked()
              and page.evaluate("() => bxTablePreview.table.cols.length") == len(table["cols"])
              and page.evaluate("() => !bxTablePreview.table.cells.flat().some(cell => bxHasText(cell.text))"))
        snap.uncheck()
        page.get_by_role("button", name="Уменьшить число строк").click()
        configured = page.evaluate(preview)
        before_pin = objs(page)
        pin.click()
        editor.wait_for()
        after_pin = objs(page)
        check("4. после закрепления на доске ровно один объект с настройками предпросмотра",
              after_pin[:-1] == before_pin
              and all(after_pin[-1][key] == configured[key] for key in ("id", "points", "cols", "rows", "tableStyle")))
        editor.press("Escape")
        page.click("#undoBtn")
        check("4. один шаг отменяет закрепление", objs(page) == before_pin)
        reload_board(page)
        start_table()
        check("4. собственная привязка таблицы сохраняется после перезагрузки",
              not snap.is_checked() and style.input_value() == "transparent")
        page.get_by_role("button", name="Отмена", exact=True).click()

        page.set_viewport_size({"width": 390, "height": 780})
        start_table()
        bar = page.locator(".bx-table-bar")
        palette = "el => [getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement).backgroundColor]"
        page.wait_for_function("() => MathhThemeProfile.info().canWrite")
        themes = [
            {"mode": "light", "accent": {"id": "math"}},
            {"mode": "dark", "accent": {"id": "inf"}},
            {"mode": "dark", "accent": {"id": "custom", "color": "#bc5284"}},
        ]
        colors = []
        for theme in themes:
            page.evaluate("theme => MathhThemeProfile.write('board', theme)", theme)
            page.wait_for_function("mode => document.documentElement.dataset.theme === mode", arg=theme["mode"])
            colors.append(pin.evaluate(palette))
        bounds = bar.bounding_box()
        check("4. на 390 px панель целиком на экране и перекрашивается вместе с открытой доской",
              bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= 390
              and bounds["y"] >= 0 and bounds["y"] + bounds["height"] <= 780
              and len({tuple(pair) for pair in colors}) == 3 and style.is_visible() and pin.is_visible())
        page.get_by_role("button", name="Отмена", exact=True).click()

        page.evaluate("() => setBoardAccess('own', 'test-writer')")
        start_table()
        row_count = page.evaluate("() => bxTablePreview.table.rows.length")
        page.get_by_role("button", name="Увеличить число строк").click()
        check("4. участник с правом на свои записи может настраивать предпросмотр",
              page.evaluate("() => bxTablePreview.table.rows.length") == row_count + 1)
        page.evaluate("() => setBoardAccess('view')")
        pin.wait_for(state="hidden")
        check("4. при переходе к просмотру черновик исчезает без записи", objs(page) == before_pin)

        check("нет ошибок JavaScript", not errors, "; ".join(errors[:3]))
        browser.close()

    print()
    print("ИТОГ:", "всё прошло" if not failures else f"провалено {len(failures)}: " + "; ".join(failures))
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(run())
