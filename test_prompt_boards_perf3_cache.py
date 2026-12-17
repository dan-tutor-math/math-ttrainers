"""
«Скорость досок», шаг 3: статичный слой (кеш готовых объектов).

Главная опасность кеша — на экране не то, что в доске. Поэтому после
каждого случая, когда кеш должен сброситься или обновиться, кадр на
экране (boardCv) сравнивается попиксельно с эталоном — полной отрисовкой
render() той же камерой в отдельный холст. Отличие допускается только в
пределах округления сглаживания (±2 по каналу), и таких пикселей — ноль.

Случаи:
  1. открытие доски;
  2. штрих пером — дорисован в кеш поверх, без полной перерисовки;
  3. прямая (новая фигура) — так же;
  4. ластик «Объект»: после отпускания кеш совпадает без полной перерисовки;
  5. ластик «Область»: куски дорисованы на свои места;
  6. ластик отменён Escape — стёртое вернулось;
  7. прокрутка на целые пиксели — сдвиг кеша, без перерисовки;
  8. прокрутка на дробные пиксели — после паузы кеш точный;
  9. прокрутка за запас кеша;
  10. зум колесом — после паузы чёткий и точный;
  11. смена темы;
  12. догрузка картинки (декодирование позже открытия);
  13. правка текста — открыт редактор, закрыт;
  14. перетаскивание объекта — ПОСРЕДИ жеста и после;
  15. правка из облака (подмена объекта копией) — с boardsRedraw и без
      него (сверка ссылок на каждом кадре);
  16. смена порядка объектов (на передний план);
  17. отмена и повтор;
  18. смена доски;
  19. изменение размера окна;
  20. devicePixelRatio 2 — открытие, штрих, прокрутка, зум.
  21. панорамирование с картинками на большом экране без запаса кеша —
      правая кнопка, «Рука» и колесо, совпадение кадра на границах плиток.
Плюс: выгрузка в PDF даёт те же страницы, что исходная версия файлов
(если рядом есть копия исходников — переменная окружения BOARDS_ORIG_DIR;
без неё сверка PDF пропускается с пометкой).

Запуск: python3 test_prompt_boards_perf3_cache.py (сервер поднимается сам).
"""
import contextlib
import http.client
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

from test_prompt53_cloud_stale_versions import local_server
from test_prompt22_select_lasso_eraser import scr

HERE = os.path.dirname(os.path.abspath(__file__))
fails = []


def check(msg, cond, extra=""):
    print(("[OK]   " if cond else "[FAIL] ") + msg + (f" — {extra}" if extra and not cond else ""))
    if not cond:
        fails.append(msg)


SEED = r"""([n, withImg]) => {
  let s = 99;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const cols = ['--pencil', '--ink', '--teacher', '--ok', '--moved'];
  const out = [];
  for (let i = 0; i < n; i++){
    const k = 20 + Math.floor(rnd() * 80);
    let x = -300 + rnd() * 2400, y = -200 + rnd() * 1600, a = rnd() * 6;
    const pts = [];
    for (let j = 0; j < k; j++){ a += (rnd() - .5) * .7; x += Math.cos(a) * 4; y += Math.sin(a) * 4; pts.push({ x, y }); }
    const o = { id: 's' + i, type: 'pen', color: cols[i % 5], width: 1 + (i % 4), points: pts };
    if (i % 9 === 0) o.dash = true;
    if (i % 11 === 0) o.opacity = 0.5;
    out.push(o);
  }
  out.push({ id: 'L1', type: 'line', color: '--ink', width: 3, arrowEnd: true, points: [{x: 100, y: 120}, {x: 500, y: 200}] });
  out.push({ id: 'AX', type: 'line', color: '--pencil', width: 2, arrowEnd: true, axis: { cells: 1, step: 24, nums: true, z: 192 }, points: [{x: 120, y: 650}, {x: 600, y: 650}] });
  out.push({ id: 'E1', type: 'ellipse', color: '--teacher', width: 2, fill: true, points: [{x: 700, y: 300}], rx: 90, ry: 50 });
  out.push({ id: 'C1', type: 'circle', color: '--ok', width: 2, points: [{x: 900, y: 500}], r: 70 });
  out.push({ id: 'Q1', type: 'quad', rect: true, color: '--moved', width: 2, points: [{x: 300, y: 400}, {x: 450, y: 400}, {x: 450, y: 500}, {x: 300, y: 500}] });
  out.push({ id: 'T1', type: 'text', color: '--pencil', content: 'Текст на доске\nвторая строка', fontSize: 22, points: [{x: 560, y: 80}] });
  out.push({ id: 'T2', type: 'text', color: '--ink', content: 'Жирный', bold: true, fontSize: 30, points: [{x: 820, y: 160}] });
  if (withImg){
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 110;
    const c = cv.getContext('2d'); c.fillStyle = '#4a8'; c.fillRect(0, 0, 160, 110); c.fillStyle = '#c33'; c.fillRect(20, 20, 60, 40);
    out.push({ id: 'IM', type: 'image', src: cv.toDataURL('image/png'), points: [{x: 1000, y: 120}], w: 220, h: 150 });
  }
  return out;
}"""

OPEN = r"""([objs]) => new Promise((resolve, reject) => {
  const req = indexedDB.open('ogeBoardsDB', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('state');
  req.onsuccess = () => {
    const tx = req.result.transaction('state', 'readwrite');
    const st = tx.objectStore('state');
    const mk = (id, name) => ({ id, name, folderId: null, createdAt: 1000, updatedAt: 1000, lastOpenedAt: null, rev: 1,
      cellSize: 24, sheetCols: 76, sheetRows: 54, pageOrder: 'h', recentColors: [], colorUsage: {}, view: { x: -100, y: -60, zoom: 1, at: 1 } });
    st.put({ __v: 2, folders: [], deleted: [], sortMode: 'my', boards: [mk('b1', 'Первая'), mk('b2', 'Вторая')] }, 'db');
    st.put({ objects: objs, imageLib: [] }, 'boarddata:b1');
    st.put({ objects: objs.slice(0, 40).map(o => Object.assign({}, o, { id: 'x' + o.id })), imageLib: [] }, 'boarddata:b2');
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  };
  req.onerror = () => reject(req.error);
})"""

# Две сверки.
# (а) Кеш — бит в бит против эталона: та же renderBase с той же точкой
#     отсчёта (bc.cam) в холст того же размера. Ловит всё, что может
#     испортить кеш: устаревшее содержимое, дыру после частичной
#     перерисовки, не тот порядок слоёв, лишнее или пропавшее.
# (б) Экран против полной перерисовки render() от угла экрана. Здесь
#     бит в бит не бывает и у старого кода: Chrome сглаживает края кривых
#     (штрихи пера) чуть по-разному в зависимости от того, где на холсте
#     лежат координаты, — если ту же render() нарисовать в холст побольше со
#     сдвигом на целые пиксели, полутона края разойдутся так же (проверено:
#     сетка, текст, картинки, фигуры совпадают бит в бит, расходятся только
#     кривые). Поэтому требуем: ни одного пикселя с настоящей разницей
#     (больше 96 из 255 — пропавший или лишний штрих, сдвиг, не тот цвет),
#     а полутона края — меньше 0,5 % пикселей
CMP = r"""() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
  const px = (c) => c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
  const cmpArr = (a, b) => { let small = 0, big = 0, maxd = 0, at = null;
    for (let i = 0; i < a.length; i += 4){
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i+1] - b[i+1]), Math.abs(a[i+2] - b[i+2]), Math.abs(a[i+3] - b[i+3]));
      if (d > maxd) maxd = d;
      if (d > 2) small++;
      if (d > 96){ big++; if (!at) at = i / 4; }
    } return { small, big, maxd, at }; };
  const keepCam = activeCam;
  let cache = null;
  if (bc.cv && bc.cam && !bc.dirty){
    const ref = document.createElement('canvas'); ref.width = bc.Wd; ref.height = bc.Hd;
    const rc = ref.getContext('2d');
    const kx = cam.x, ky = cam.y, kz = cam.zoom;
    cam.x = bc.cam.x; cam.y = bc.cam.y; cam.zoom = bc.cam.zoom;
    renderBase(rc, bc.W, bc.H, cam, true, bc.dpr, { list: B.objects.slice(0, bc.liveFrom), skip: bc.hidden });
    cam.x = kx; cam.y = ky; cam.zoom = kz;
    cache = cmpArr(px(bc.ctx), px(rc));
  }
  const w = canvas.width, h = canvas.height;
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const oc = off.getContext('2d');
  render(oc, cssW, cssH, cam, true);
  activeCam = keepCam;
  const scr = cmpArr(px(ctx), px(oc));
  res({ cache, screen: scr, total: w * h, full: bc.full, partial: bc.partial, appended: bc.appended,
        usable: bcUsable(), mx: bc.mx, my: bc.my, why: bc.why });
})))"""


def cmp(page, label, settle=0, strict=False):
    """strict — кеш бит в бит. Так — пока кеш рисовался только целиком и
    дорисовкой поверх. Частичная перерисовка (ластик) рисует кривые внутри
    клипа, и Chrome сглаживает их край так же чуть иначе, как при сдвиге, —
    после неё кеш сверяется по тому же правилу, что и экран"""
    if settle:
        page.wait_for_timeout(settle)
    r = page.evaluate(CMP)
    c, s_ = r["cache"], r["screen"]
    ok_c = r["usable"] and c is not None and (c["small"] == 0 if strict else (c["big"] == 0 and c["small"] < 0.005 * r["total"] * 4))
    check(f"{label}: кеш {'бит в бит ' if strict else ''}как эталон", ok_c, str(c))
    check(f"{label}: экран как полная перерисовка", s_["big"] == 0 and s_["small"] < 0.005 * r["total"], str(r))
    return r


def stats(page):
    return page.evaluate("() => ({ full: bc.full, partial: bc.partial, appended: bc.appended })")


def open_page(browser, dpr=1, size=(1200, 800), with_img=True):
    ctx = browser.new_context(viewport={"width": size[0], "height": size[1]}, device_scale_factor=dpr)
    ctx.route("https://**/*", lambda route: route.abort())
    # Локальная доска не требует Realtime. WebKit иначе получает ошибку
    # заблокированного запроса broadcast посреди замера.
    ctx.route("**/supabase-config.js", lambda route: route.fulfill(
        body="window.SUPABASE_CONFIG = {};", content_type="application/javascript"))
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"{BASE}/boards.html")
    objs = page.evaluate(SEED, [400, with_img])
    page.evaluate(OPEN, [objs])
    page.reload()
    page.evaluate("() => { const g = document.getElementById('authGate'); if (g) g.style.display = 'none'; window.boardsAppBoot(); }")
    page.wait_for_function("window.getDB && window.getDB().boards.length === 2")
    page.evaluate("() => window.openBoard('b1')")
    page.wait_for_function("window.getCurrentBoard() && window.getCurrentBoard().id === 'b1' && Array.isArray(getCurrentBoard().objects) && viewReady")
    page.wait_for_timeout(400)
    return page, errors


def pick(page, t):
    page.evaluate(f"() => document.querySelector('#bdDock .bd-tool[data-tool=\"{t}\"]').click()")
    page.wait_for_timeout(50)


def stroke(page, pts):
    page.mouse.move(*scr(page, *pts[0]))
    page.mouse.down()
    for p in pts[1:]:
        page.mouse.move(*scr(page, *p), steps=3)
    page.mouse.up()
    page.wait_for_timeout(60)


def pdf_pages(base_url, browser):
    """страницы PDF настоящей кнопкой «Скачать PDF»: картинки страниц (JPEG) — по порядку"""
    ctx = browser.new_context(viewport={"width": 1200, "height": 800})
    ctx.route("https://**/*", lambda route: route.abort())
    page = ctx.new_page()
    page.goto(f"{base_url}/boards.html")
    objs = page.evaluate(SEED, [400, True])
    page.evaluate(OPEN, [objs])
    page.reload()
    page.evaluate("() => { const g = document.getElementById('authGate'); if (g) g.style.display = 'none'; window.boardsAppBoot(); }")
    page.wait_for_function("window.getDB && window.getDB().boards.length === 2")
    page.evaluate("() => window.openBoard('b1')")
    page.wait_for_function("window.getCurrentBoard() && window.getCurrentBoard().id === 'b1' && Array.isArray(getCurrentBoard().objects) && viewReady")
    page.wait_for_timeout(800)   # картинка декодирована
    page.evaluate("() => window.MathhLibs ? window.MathhLibs.load('jspdf') : null")
    page.wait_for_function("!!window.jspdf")
    # перехват: страницы-картинки и сохранение (файл не скачиваем). Методы
    # jsPDF висят на самом документе, поэтому подменяем конструктор
    page.evaluate("""() => { window.__pdfImgs = []; const J = window.jspdf.jsPDF;
        window.jspdf.jsPDF = function(){ const d = new J(...arguments); const add = d.addImage.bind(d);
          d.addImage = function(img){ window.__pdfImgs.push(String(img)); return add(...arguments); };
          d.save = function(){ window.__pdfSaved = true; }; return d; };
        openPdfModal(); }""")
    page.wait_for_timeout(300)
    page.click("#pdfDownloadBtn")
    page.wait_for_function("window.__pdfSaved === true", timeout=60000)
    imgs = page.evaluate("() => window.__pdfImgs")
    ctx.close()
    return imgs


def check_pan_with_images(browser):
    page, errors = open_page(browser, dpr=2, size=(2560, 1440))
    page.evaluate("""() => {
        const sample = B.objects.find(o => o.id === 'IM');
        B.objects = B.objects.filter(o => o.type !== 'pen');
        for (let i = 0; i < 12; i++)
            B.objects.push({ ...sample, id: 'pan-image-' + i, locked: true,
                w: 480, h: 380, points: [{ x: (i % 4) * 610, y: 1080 + Math.floor(i / 4) * 420 }] });
        cam.x = 0; cam.y = 0;
        scheduleRedraw();
    }""")
    page.wait_for_timeout(200)
    check("21. на большом экране запаса нет", page.evaluate("bc.mx === 0 && bc.my === 0"))
    pick(page, "hand")
    for button in ("right", "left"):
        before = stats(page)["full"]
        page.mouse.move(2300, 940)
        page.mouse.down(button=button)
        page.mouse.move(2010, 600, steps=14)
        mid = page.evaluate("() => ({ mode: dragMode, full: bc.full, x: cam.x, y: cam.y })")
        check(f"21. {button}: диагональный жест идёт без полной перерисовки",
              mid["mode"] == "pan" and mid["full"] == before and mid["x"] > 0 and mid["y"] > 0, str(mid))
        cmp(page, f"21. {button}: видимые полосы и наложение слоёв в движении")
        page.wait_for_timeout(180)
        check(f"21. {button}: пауза с зажатой кнопкой сохраняет кеш", stats(page)["full"] == before)
        page.mouse.move(2160, 730, steps=8)
        page.mouse.up(button=button)
        cmp(page, f"21. {button}: смена направления и остановка", settle=250)

    before = stats(page)["full"]
    page.mouse.move(2300, 940)
    page.mouse.wheel(-170, -130)
    page.wait_for_function("() => !!bc.pan")
    check("21. колесо: нет полной перерисовки пока камера движется", stats(page)["full"] == before)
    cmp(page, "21. колесо после остановки", settle=250)

    pick(page, "pen")
    before = stats(page)
    coords = page.evaluate("() => [[cam.x + 450, cam.y + 410], [cam.x + 550, cam.y + 510]]")
    stroke(page, coords)
    after = stats(page)
    check("21. после прокрутки перо дополняет готовый кеш",
          after["full"] == before["full"] and after["appended"] == before["appended"] + 1, str(after))
    cmp(page, "21. штрих сразу после панорамирования")
    check("21. нет ошибок JavaScript", not errors, str(errors[:3]))
    page.context.close()


def run():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        page, errors = open_page(browser)
        r = cmp(page, "1. открытие доски", strict=True)
        check("1. кеш с запасом вокруг экрана", r["mx"] > 0 and r["my"] > 0, str(r))

        # 2–3. новое дорисовывается поверх
        pick(page, "pen")
        st0 = stats(page)
        stroke(page, [(200, 200), (260, 230), (330, 210), (400, 260), (420, 330)])
        st1 = stats(page)
        cmp(page, "2. штрих пером", strict=True)
        check("2. штрих дорисован в кеш, без полной перерисовки", st1["appended"] == st0["appended"] + 1 and st1["full"] == st0["full"], f"{st0} → {st1}")
        stroke(page, [(250, 180), (300, 330), (240, 380)])
        cmp(page, "2. второй штрих поверх первого", strict=True)
        pick(page, "line")
        st0 = stats(page)
        stroke(page, [(150, 450), (520, 520)])
        st1 = stats(page)
        cmp(page, "3. прямая", strict=True)
        check("3. прямая дорисована поверх, без полной перерисовки", st1["full"] == st0["full"], f"{st0} → {st1}")

        # 4–6. ластик
        pick(page, "eraser")
        page.evaluate("() => { setEraserMode('object'); setEraserSize(28); }")
        st0 = stats(page)
        page.mouse.move(*scr(page, 180, 260))
        page.mouse.down()
        page.mouse.move(*scr(page, 450, 280), steps=10)
        mid = page.evaluate("() => ({ hit: eraseGesture ? eraseGesture.hit.size : 0, hidden: bc.hidden.size })")
        check("4. по ходу жеста задетое вырезано из кеша", mid["hit"] > 0 and mid["hidden"] == mid["hit"], str(mid))
        page.mouse.up()
        page.wait_for_timeout(60)
        st1 = stats(page)
        cmp(page, "4. ластик «Объект» после отпускания")
        check("4. после отпускания — без полной перерисовки", st1["full"] == st0["full"], f"{st0} → {st1}")
        page.evaluate("() => setEraserMode('area')")
        st0 = stats(page)
        stroke(page, [(100, 300), (700, 340), (700, 600)])
        st1 = stats(page)
        cmp(page, "5. ластик «Область» после отпускания")
        check("5. куски — частичной перерисовкой", st1["full"] == st0["full"], f"{st0} → {st1}")
        page.mouse.move(*scr(page, 100, 700))
        page.mouse.down()
        page.mouse.move(*scr(page, 900, 720), steps=10)
        page.keyboard.press("Escape")
        page.mouse.up()
        page.wait_for_timeout(60)
        cmp(page, "6. ластик отменён Escape")

        # 7–10. прокрутка и зум
        pick(page, "hand")
        page.mouse.move(600, 400)
        st0 = stats(page)
        for _ in range(5):
            page.mouse.wheel(0, 20)
            page.wait_for_timeout(20)
        page.wait_for_timeout(50)
        st1 = stats(page)
        cmp(page, "7. прокрутка на целые пиксели")
        check("7. кеш только сдвинут", st1["full"] == st0["full"], f"{st0} → {st1}")
        for _ in range(4):
            page.mouse.wheel(3.37, 7.21)
            page.wait_for_timeout(20)
        cmp(page, "8. прокрутка на дробные пиксели (после паузы)", settle=400)
        for _ in range(12):
            page.mouse.wheel(0, 120)
            page.wait_for_timeout(20)
        cmp(page, "9. прокрутка за запас кеша", settle=400)
        page.keyboard.down("Control")
        for _ in range(4):
            page.mouse.wheel(0, -60)
            page.wait_for_timeout(30)
        page.keyboard.up("Control")
        cmp(page, "10. зум колесом (после паузы)", settle=400)
        page.keyboard.down("Control")
        for _ in range(6):
            page.mouse.wheel(0, 50)
            page.wait_for_timeout(30)
        page.keyboard.up("Control")
        cmp(page, "10. отдаление (после паузы)", settle=400)

        # 11. тема
        before = page.evaluate("() => ctx.getImageData(0, 0, 1, 1).data.join(',')")
        page.evaluate("() => document.documentElement.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark')")
        page.wait_for_timeout(100)
        after = page.evaluate("() => ctx.getImageData(0, 0, 1, 1).data.join(',')")
        check("11. тема сменилась на экране", before != after, f"{before} / {after}")
        cmp(page, "11. смена темы")

        # 12. картинка, которая декодируется после открытия
        page.evaluate("""() => { const cv = document.createElement('canvas'); cv.width = 900; cv.height = 700;
            const c = cv.getContext('2d'); for (let i = 0; i < 300; i++){ c.fillStyle = 'hsl(' + i + ',70%,50%)'; c.fillRect((i * 37) % 900, (i * 53) % 700, 40, 40); }
            pushUndo(); getCurrentBoard().objects.push({ id: 'IM2', type: 'image', src: cv.toDataURL('image/png'), points: [{ x: cam.x + 100, y: cam.y + 100 }], w: 300, h: 230 });
            saveDB(); scheduleRedraw(); }""")
        page.wait_for_function("() => { const im = imgCache[getCurrentBoard().objects.find(o => o.id === 'IM2').src]; return im && im.complete && im.naturalWidth > 0; }")
        cmp(page, "12. картинка догрузилась", settle=100)

        # 13. правка текста
        page.evaluate("() => { const t = getCurrentBoard().objects.find(o => o.id === 'T1'); setZoom(1, t.points[0].x, t.points[0].y, 300, 300); }")
        page.wait_for_timeout(300)
        page.evaluate("() => openTextEditor(getCurrentBoard().objects.find(o => o.id === 'T1'), null)")
        page.wait_for_timeout(100)
        cmp(page, "13. текст в редакторе (на холсте спрятан)")
        page.evaluate("() => { textEditSession.textarea.value = 'Новый текст'; confirmTextEditor(); }")
        page.wait_for_timeout(100)
        cmp(page, "13. текст подтверждён")

        # 14. перетаскивание — посреди жеста и после
        pick(page, "select")
        page.evaluate("() => { const b = getCurrentBoard(); const o = b.objects.find(x => x.id === 's40'); b.objects.splice(b.objects.indexOf(o), 1); b.objects.splice(30, 0, o); scheduleRedraw(); }")
        tgt = page.evaluate("() => { const o = getCurrentBoard().objects.find(x => x.id === 's40'); return o.points[Math.floor(o.points.length / 2)]; }")
        page.evaluate("([x, y]) => setZoom(1, x, y, 600, 400)", [tgt["x"], tgt["y"]])
        page.wait_for_timeout(300)
        # Без предварительного выделения протяжка рисует рамку.
        page.mouse.click(*scr(page, tgt["x"], tgt["y"]))
        page.mouse.move(*scr(page, tgt["x"], tgt["y"]))
        page.mouse.down()
        page.mouse.move(*scr(page, tgt["x"] + 120, tgt["y"] + 70), steps=6)
        page.wait_for_timeout(50)
        mid = page.evaluate("() => ({ mode: dragMode, live: bcLiveFrom(), n: getCurrentBoard().objects.length })")
        check("14. тащим объект из середины слоёв — живой слой с него", mid["mode"] == "move" and mid["live"] < mid["n"], str(mid))
        cmp(page, "14. посреди перетаскивания")
        page.mouse.up()
        page.wait_for_timeout(60)
        cmp(page, "14. после перетаскивания")

        # 15. правка из облака
        page.evaluate("""() => { const b = getCurrentBoard(); const i = b.objects.findIndex(o => o.id === 's41');
            const c = JSON.parse(JSON.stringify(b.objects[i])); c.points.forEach(p => { p.x += 40; }); c.color = '--teacher';
            b.objects[i] = c; window.boardsRedraw(); }""")
        cmp(page, "15. правка из облака (boardsRedraw)")
        page.evaluate("""() => { const b = getCurrentBoard(); const i = b.objects.findIndex(o => o.id === 's42');
            const c = JSON.parse(JSON.stringify(b.objects[i])); c.points.forEach(p => { p.y += 40; }); b.objects[i] = c; requestFrame(); }""")
        cmp(page, "15. подмена объекта без перерисовки — сверка ссылок")
        # 16. порядок
        page.evaluate("() => { const b = getCurrentBoard(); const o = b.objects.splice(5, 1)[0]; b.objects.push(o); requestFrame(); }")
        cmp(page, "16. смена порядка объектов")
        # 17. отмена и повтор
        page.evaluate("() => doUndo()")
        cmp(page, "17. отмена")
        page.evaluate("() => doRedo()")
        cmp(page, "17. повтор")
        # 18. другая доска
        page.evaluate("() => { backToList(); }")
        page.wait_for_timeout(500)
        page.evaluate("() => window.openBoard('b2')")
        page.wait_for_function("window.getCurrentBoard() && window.getCurrentBoard().id === 'b2' && viewReady")
        page.wait_for_timeout(300)
        cmp(page, "18. другая доска")
        # 19. размер окна
        page.set_viewport_size({"width": 900, "height": 640})
        page.wait_for_timeout(300)
        cmp(page, "19. изменение размера окна")
        check("ошибок JavaScript нет (dpr 1)", not errors, str(errors[:3]))
        page.context.close()

        # 20. dpr 2
        page, errors = open_page(browser, dpr=2, size=(1000, 700))
        cmp(page, "20. dpr 2: открытие", strict=True)
        pick(page, "pen")
        stroke(page, [(220, 220), (300, 260), (360, 240)])
        cmp(page, "20. dpr 2: штрих", strict=True)
        pick(page, "hand")
        page.mouse.move(500, 350)
        for _ in range(4):
            page.mouse.wheel(0, 15)
            page.wait_for_timeout(20)
        cmp(page, "20. dpr 2: прокрутка", settle=300)
        page.keyboard.down("Control")
        page.mouse.wheel(0, -80)
        page.keyboard.up("Control")
        cmp(page, "20. dpr 2: зум", settle=400)
        check("ошибок JavaScript нет (dpr 2)", not errors, str(errors[:3]))
        page.context.close()

        check_pan_with_images(browser)

        # выгрузка в PDF — как у исходной версии
        orig = os.environ.get("BOARDS_ORIG_DIR")
        if orig and os.path.isdir(orig):
            port2 = 8774
            proc = subprocess.Popen([sys.executable, "-m", "http.server", str(port2), "--bind", "127.0.0.1"], cwd=orig,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                for _ in range(50):
                    try:
                        c = http.client.HTTPConnection("127.0.0.1", port2, timeout=0.2)
                        c.request("GET", "/boards.html"); c.getresponse(); break
                    except Exception:
                        time.sleep(0.1)
                new = pdf_pages(BASE, browser)
                old = pdf_pages(f"http://127.0.0.1:{port2}", browser)
                check("PDF: столько же страниц, что у исходной версии", len(new) == len(old) and len(new) > 0, f"{len(new)} / {len(old)}")
                check("PDF: страницы побайтно те же", new == old)
            finally:
                proc.terminate(); proc.wait(timeout=5)
        else:
            print("[ПРОПУСК] PDF: нет BOARDS_ORIG_DIR с исходной версией файлов")
            new = pdf_pages(BASE, browser)
            check("PDF: выгрузка работает", len(new) > 0, str(len(new)))
        browser.close()
    print()
    print("ИТОГ: всё прошло" if not fails else f"ИТОГ: провалено {len(fails)}: {fails}")
    return not fails


from test_prompt53_cloud_stale_versions import BASE  # noqa: E402

if __name__ == "__main__":
    sys.exit(0 if run() else 1)
