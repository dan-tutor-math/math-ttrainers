"""Фон обычного текста и формул на доске при смене темы, включая сохранённые задания."""
import copy
import os
import re
from pathlib import Path

from PIL import ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright

import test_prompt_board_task_colors as cards

board = cards.board
CASES = (
    ("oge12", "oge12.html",
     "__trainerCatalog.openAt('f1',0); curTask=task_f1(-25); renderCurrentTask()", "#card1Question"),
    ("oge6", "oge6.html", """(() => {
        const mode = ALL_MODES.find(m => m.fipiList?.some(t => t.fipi === 'E70E95'));
        __trainerCatalog.openAt(mode.id, mode.fipiList.findIndex(t => t.fipi === 'E70E95'));
    })()""", ".expr-display"),
    ("oge19", "oge19.html", "document.querySelector('.mode-card[data-id=demo2027]').click()", ".stmt-title,.stmt-list"),
    ("egeb1", "ege_base.html?n=1", "document.querySelectorAll('.mode-card')[0].click()", "#questionText"),
)


def capture_examples(page):
    # Замеряем в том же клоне, где после переноса строк снимается задание.
    # Это границы реальных блоков, которые формат 10979ad записывал в paperRects.
    page.evaluate("""() => {
        const capture = taskPaperRegions;
        taskPaperRegions = function(root) {
            const base = root.getBoundingClientRect();
            const rect = el => {
                const b = el.getBoundingClientRect();
                return [Math.floor(b.left-base.left), Math.floor(b.top-base.top),
                        Math.ceil(b.right-base.left), Math.ceil(b.bottom-base.top)];
            };
            const elements = [...root.querySelectorAll(window.paperSelector)];
            if (elements.length) window.paperProbe = {
                rects:elements.map(rect),
                fraction:root.querySelector('.expr-display .den') && rect(root.querySelector('.expr-display .den')),
                gap:root.querySelector('.stmt + .stmt') && rect(root.querySelector('.stmt + .stmt'))[1]-4
            };
            return capture(root);
        };
    }""")
    # Здесь проверяем прежнюю разметку тренажёра и сохранённые снимки.
    # Без архивной карточки ФИПИ должен сработать штатный снимок тренажёра.
    page.route('**/cards/oge6.json', lambda route: route.fulfill(status=404))
    examples = []
    for tid, href, prep, selector in CASES:
        board.open_trainer(page, tid, href, prep)
        page.evaluate("s => {window.paperProbe = null; window.paperSelector = s}", selector)
        ident = board.add(page)[0]["id"]
        board.close_panel(page)
        probe = page.evaluate("window.paperProbe")
        assert probe and probe["rects"], f"{tid}: пример для проверки отсутствует"
        examples.append((tid, ident, probe))
    return examples


def check_paper(page, tid, obj, probe, engine, generation):
    # Целиком помещаем длинный список между верхней и нижней панелями доски.
    page.evaluate("""id => {
        const o = getCurrentBoard().objects.find(o => o.id === id);
        const zoom = Math.min(2, (cssH-190)/o.h, (cssW-220)/o.w);
        Object.assign(cam, {zoom, x:o.points[0].x+o.w/2-cssW/(2*zoom),
            y:o.points[0].y+o.h/2-cssH/(2*zoom)});
        boardsRedraw();
    }""", obj["id"])
    cards.settled(page)
    root = page.locator(f'.bd-task[data-id="{obj["id"]}"]')
    css = obj["css"]
    pad = css["pad"]
    samples = []
    for accent, theme in (("math", "light"), ("soc", "light"), ("soc", "dark")):
        cards.set_board_theme(page, accent=accent, mode=theme)
        image = cards.photo(root)
        sx, sy = image.width/css["w"], image.height/css["h"]

        def sample(x, y):
            return image.getpixel((round(x*sx), round(y*sy)))

        paper = sample(css["w"]/2, 5)
        samples.append(paper)
        assert (min(paper) > 160 if theme == "light" else max(paper) < 100), (tid, theme, paper)
        for left, top, right, bottom in probe["rects"]:
            # У списка варианты — отдельные кнопки, подложку берём в зазоре между ними.
            x = right + pad - 6
            y = (probe["gap"] if tid == "oge19" and bottom-top > 50 else top+3) + pad
            actual = sample(x, y)
            assert max(abs(a-b) for a,b in zip(actual, paper)) <= 2, (tid, generation, theme, actual, paper)
        if probe["fraction"]:
            l,t,r,_ = probe["fraction"]
            line = image.crop((round((pad+l+2)*sx), round((pad+t)*sy),
                               round((pad+r-2)*sx), round((pad+t+3)*sy))).convert("L")
            hist = line.histogram()
            ink = sum(hist[:115]) if theme == "light" else sum(hist[145:])
            assert ink >= line.width*.6, (tid, theme, "дробная черта")
        if tid == "oge12":
            l,t,r,_ = probe["rects"][0]
            text = image.crop((round((pad+l)*sx),round((pad+t)*sy),
                               round((pad+r)*sx),round((pad+t+45)*sy))).convert("L")
            assert (text.getextrema()[0] < 100 if theme == "light"
                    else text.getextrema()[1] > 170), (generation, "текст")
            field = root.locator("input").first
            assert field.evaluate("e => parseFloat(getComputedStyle(e).borderTopWidth)>0")
        if tid in ("oge12", "oge6") and generation == "new" and engine == "chromium" and accent == "soc":
            if directory := os.getenv("MATHH_TASK_COLOR_SHOTS"):
                path = Path(directory)
                path.mkdir(exist_ok=True, parents=True)
                image.save(path/f"{tid}-{theme}.png")
    assert len(set(samples)) == 3, (tid, samples)
    if tid == "oge12":
        field = root.locator("input").first
        field.fill("-25")
        field.press("Enter")
        expect(field).to_have_class(re.compile(r"\bgood\b"))


def old_rhombi(page, engine):
    # У старого снимка геометрия скана берётся из разметки тренажёра.
    page.route('**/cards/oge15_18*.json', lambda route: route.fulfill(status=404))
    cards.set_board_theme(page, mode="light", accent="math")
    ident, _, layout = cards.add_rhombus(page, [], engine, "light")
    obj = page.evaluate("id => getCurrentBoard().objects.find(o => o.id === id)", ident)
    root = cards.center_card(page, ident)
    reference = cards.diagram(root, layout["diagram"])
    del obj["css"]["paperVersion"]
    obj["css"].pop("colors", None)
    obj["css"].pop("boardTemplate", None)
    obj["task"]["hot"]["style"].pop("trainerFace", None)
    assert len(obj["css"]["paperRects"]) == 1
    # Отличается только сохранённая разметка и ширина защищённой области.
    # Исходный снимок, текст, координаты скана и поля ответа те же.
    mixed = copy.deepcopy(obj)
    mixed["id"] += "-mixed"
    mixed["points"][0]["x"] += 2000
    mixed["gen"]["html"] = '<div class="added-card-question">' + obj["gen"]["html"] + '</div>'
    mixed["css"]["paperRects"] = [[21, 21, obj["css"]["w"]-21, obj["css"]["h"]-21]]
    return [obj, mixed], reference, layout


def check_old_rhombi(page, objects, reference, layout):
    for index, obj in enumerate(objects):
        root = cards.center_card(page, obj["id"])
        for theme, accent in (("light", "math"), ("dark", "soc")):
            cards.set_board_theme(page, accent=accent, mode=theme)
            assert not ImageChops.difference(reference, cards.diagram(root, layout["diagram"])).getbbox(), "Изменился исходный скан"
            image = cards.photo(root)
            outer = image.getpixel((image.width//2, round(.025*image.height)))
            left, top, _, bottom = layout["diagram"]
            inside = ImageStat.Stat(cards.region(image, (left/3, top, left*2/3, bottom))).median
            assert max(abs(a-b) for a,b in zip(outer, inside)) <= 2, (index, theme, outer, inside)
            if index == 0:
                cards.verify_body(root, layout, dark=theme == "dark")
            if accent == "soc":
                cards.expect_green(root.get_by_role("button", name="Проверить"))


def check_rotated_text(page, ident):
    cards.center_card(page, ident)
    width = page.evaluate("id => getCurrentBoard().objects.find(o => o.id === id).w", ident)
    page.evaluate("id => {selectedId = id; multiSelectIds = []; updateContextMenu()}", ident)
    page.get_by_title("Повернуть вправо на 90°").click()
    page.wait_for_function("([id,w]) => getCurrentBoard().objects.find(o => o.id === id).h === w", arg=[ident, width])
    assert page.evaluate("id => getCurrentBoard().objects.find(o => o.id === id).css.paperRects", ident) == []
    page.evaluate("selectedId=null; updateContextMenu(); boardsRedraw()")
    root = cards.center_card(page, ident)
    for theme in ("light", "dark"):
        cards.set_board_theme(page, mode=theme)
        area = cards.region(cards.photo(root), (.47, .015, .53, .028)).convert("L")
        bg = ImageStat.Stat(area).median[0]
        assert (bg > 160 if theme == "light" else bg < 100), (theme, bg, "фон повёрнутых дробей")


def open_saved(ctx, objects):
    saved = ctx.new_page()
    saved.route("https://**/*", lambda route: route.abort())
    saved.goto(board.T.BASE + "/boards.html")
    saved.evaluate(board.T.SEED_JS, [[board.T.LITE], {"bA":{"objects":objects,"imageLib":[]}}])
    saved.reload()
    saved.evaluate(board.T.BOOT_JS)
    saved.wait_for_function("() => window.getDB?.().boards.length")
    saved.evaluate("() => openBoard('bA')")
    saved.wait_for_function("n => window.getCurrentBoard()?.objects?.length === n && viewReady", arg=len(objects))
    return saved


def check_pan_paper(browser, modern):
    viewport = {"width": 2560, "height": 1440}
    samples = copy.deepcopy(modern[:3])
    for obj, y in zip(samples, (1620, 2160, 9000), strict=True):
        obj["points"] = [{"x": 180, "y": y}]
    with browser.new_context(viewport=viewport, device_scale_factor=2, color_scheme="dark") as ctx:
        ctx.route("**/supabase-config.js", lambda route: route.fulfill(
            body="window.SUPABASE_CONFIG = {};", content_type="application/javascript"))
        ctx.add_init_script("""(() => {
            window.transferredPapers = 0;
            window.screenPaperReads = 0;
            const NativeWorker = Worker;
            window.Worker = class extends NativeWorker {
                constructor(url, ...args){
                    super(url, ...args);
                    if (String(url).includes('board-task-paper.js'))
                        this.addEventListener('message', e => {
                            if (e.data instanceof ImageBitmap) window.transferredPapers++;
                        });
                }
            };
            const read = CanvasRenderingContext2D.prototype.getImageData;
            CanvasRenderingContext2D.prototype.getImageData = function(x, y, w, h, ...args){
                if (w > 16 && h > 16) window.screenPaperReads++;
                return read.call(this, x, y, w, h, ...args);
            };
        })()""")
        page = open_saved(ctx, samples)
        cards.set_board_theme(page, accent="soc", mode="dark")
        # Карточку уже подготовили, хотя HTML-поля ещё вне окна.
        page.wait_for_function("() => transferredPapers >= 1")
        assert page.evaluate("() => taskEls.size === 0")
        assert page.evaluate("() => !__imgCacheHas(B.objects[2].src)"), "Подгрузилась далёкая карточка"

        during = page.evaluate("""() => new Promise(resolve => {
            let frame = 0;
            const step = () => {
                if (frame++ === 36){ resolve([cam.y, screenPaperReads]); return; }
                boardWheel({deltaX:0, deltaY:23, preventDefault(){}});
                requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        })""")
        assert during[0] > 750 and during[1] == 0, during
        page.wait_for_function("() => transferredPapers >= 2 && !bc.pan && !readyTaskPapers.size")
        assert page.evaluate("() => screenPaperReads === 0 && taskEls.size === 2")

        # Эталон — прежняя синхронная перекраска, которую использует экспорт.
        parity = page.evaluate("""() => {
            const o = B.objects[0], im = getImg(o.src);
            const mode = boardTaskMode(), accent = MathhAccent.taskAccent()?.color || '';
            const actual = BoardTaskPaper.themed(im, o, mode, accent, taskVar);
            if (!(actual instanceof ImageBitmap)) return null;
            const copy = {...o, css:{...o.css}};
            const expected = BoardTaskPaper.themed(im, copy, mode, accent, taskVar);
            function pixels(surface, obj){
                const c = document.createElement('canvas');
                c.width = im.naturalWidth; c.height = im.naturalHeight;
                const g = c.getContext('2d');
                BoardTaskPaper.draw(g, im, surface, obj, 0, 0, c.width, c.height);
                return g.getImageData(0, 0, c.width, c.height).data;
            }
            const a = pixels(actual, o), b = pixels(expected, copy);
            let different = 0;
            for (let i=0; i<a.length; i++) if (Math.abs(a[i]-b[i])>2) different++;
            return different;
        }""")
        assert parity == 0, parity


def check_stalled_paper_worker(browser, modern):
    obj = copy.deepcopy(modern[0])
    obj["points"] = [{"x": 180, "y": 120}]
    with browser.new_context(viewport={"width":1400, "height":900}, color_scheme="dark") as ctx:
        ctx.route("**/supabase-config.js", lambda route: route.fulfill(
            body="window.SUPABASE_CONFIG = {};", content_type="application/javascript"))
        ctx.add_init_script("""(() => {
            window.workerPosts = 0;
            window.screenPaperReads = 0;
            window.Worker = class {
                postMessage(){ window.workerPosts++; }
                terminate(){}
            };
            const read = CanvasRenderingContext2D.prototype.getImageData;
            CanvasRenderingContext2D.prototype.getImageData = function(x, y, w, h, ...args){
                if (w > 16 && h > 16) window.screenPaperReads++;
                return read.call(this, x, y, w, h, ...args);
            };
        })()""")
        page = open_saved(ctx, [obj])
        # Итог работы прежней палитры уже не подходит, пока Worker молчит.
        cards.set_board_theme(page, accent="soc", mode="dark")
        page.wait_for_function(
            "() => workerPosts > 0 && !BoardTaskPaper.canPrepare() && screenPaperReads > 0",
            timeout=12000)
        assert page.evaluate("() => taskEls.size === 1 && !readyTaskPapers.size")


def run():
    board.T.PORT = 19273
    board.T.BASE = f"http://127.0.0.1:{board.T.PORT}"
    view = {"width":1400, "height":900}
    with board.local_server(), sync_playwright() as pw:
        for engine in os.getenv("MATHH_TASK_COLOR_BROWSERS", "chromium,webkit").split(","):
            with getattr(pw, engine).launch() as browser, browser.new_context(color_scheme="light") as ctx:
                page, _ = board.open_board(ctx)
                cards.set_board_theme(page, accent="math")
                examples = capture_examples(page)
                objects = page.evaluate("getCurrentBoard().objects")
                check_pan_paper(browser, objects)
                if engine == "chromium":
                    check_stalled_paper_worker(browser, objects)
                for (tid, ident, probe), obj in zip(examples, objects, strict=True):
                    assert obj["id"] == ident
                    check_paper(page, tid, obj, probe, engine, "new")
                    assert obj["gen"]["html"]
                    css = obj["css"]
                    css.pop("paperVersion", None)
                    css.pop("colors", None)
                    css["paperRects"] = [[edge+css["pad"] for edge in rect] for rect in probe["rects"]]
                check_rotated_text(page, next(ident for tid, ident, _ in examples if tid == "oge6"))
                with browser.new_context(viewport=view) as saved_ctx:
                    saved = open_saved(saved_ctx, objects)
                    for (tid, _, probe), obj in zip(examples, objects, strict=True):
                        check_paper(saved, tid, obj, probe, engine, "saved")
                with browser.new_context(color_scheme="light") as scan_ctx:
                    scan_page, _ = board.open_board(scan_ctx)
                    rhombi, reference, layout = old_rhombi(scan_page, engine)
                with browser.new_context(viewport=view) as saved_ctx:
                    check_old_rhombi(open_saved(saved_ctx, rhombi), rhombi, reference, layout)
                print(engine, "— новые и сохранённые карточки, темы, дробь, ответ и скан: готово", flush=True)


if __name__ == "__main__":
    run()
