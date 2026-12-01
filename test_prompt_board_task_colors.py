"""Оформление интерактивного задания на доске и сохранность рисунка ФИПИ."""
import base64
import io
import os
import re
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageStat
from playwright.sync_api import expect, sync_playwright

import test_prompt_board_solution as board


# Та же карточка с ромбом, на которой преподаватель заметил разницу цветов.
OPEN_RHOMBUS = """(() => {
    const proto = 'fipi18_rhombus_area';
    const list = ALL_MODES.find(m => m.id === proto).fipiList;
    const pos = list.findIndex(task => task.fipi === 'CFCA33');
    if (pos < 0 || !__trainerCatalog.openAt(proto, pos).ok) throw Error('Нет задачи CFCA33');
    document.getElementById('tabPractice').click();
})()"""


def settled(page):
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def set_board_theme(page, *, mode=None, accent=None):
    page.wait_for_function("() => MathhThemeProfile.info().board && MathhThemeProfile.info().canWrite")
    patch = {}
    if mode:
        patch["mode"] = mode
    if accent:
        patch["accent"] = {"id": accent}
    page.evaluate("patch => MathhThemeProfile.write('board', patch)", patch)
    settled(page)


def photo(locator):
    return Image.open(io.BytesIO(locator.screenshot(animations="disabled"))).convert("RGB")


def region(image, box):
    w, h = image.size
    x1, y1, x2, y2 = box
    return image.crop((round(x1*w), round(y1*h), round(x2*w), round(y2*h)))


def diagram(card, box):
    # В этой области CFCA33 целиком видны бумага, сетка и четыре вершины ромба.
    image = region(photo(card), box)
    assert sum(image.convert("L").histogram()[:85]) > 12, "Чёрные линии чертежа не найдены"
    assert image.convert("L").point(lambda x: 255 if x >= 238 else 0).getbbox(), "Белый фон чертежа потерян"
    return image


def verify_body(card, layout, dark):
    image = photo(card)
    # Поле рядом с чертежом должно менять цвет вместе с текстовой частью.
    left, top, _, bottom = layout["diagram"]
    area = region(image, (left / 3, top, left * 2 / 3, bottom)).convert("L")
    text = region(image, layout["question"]).convert("L")
    background = ImageStat.Stat(area).median[0]
    histogram = text.histogram()
    if dark:
        assert background < 90, f"Фон внутри карточки остался светлым ({background})"
        assert ImageStat.Stat(text).median[0] < 90, "Под текстом осталась светлая плашка"
        assert sum(histogram[170:]) > 120, "Вопрос не читается светлыми буквами"
    else:
        assert background > 180, "Светлая тема не вернула светлый фон карточки"
        assert sum(histogram[:90]) > 120, "Вопрос не читается тёмными буквами"


def source_scan(page, ident):
    # Границы и скругление берём у настоящего экзаменационного рисунка в тренажёре.
    data = page.evaluate("""id => {
        const doc = document.getElementById('bdTrainersIframe').contentDocument;
        const panel = doc.querySelector('#questionPanel'), img = panel.querySelector('img.fipi-fig');
        const p = panel.getBoundingClientRect(), i = img.getBoundingClientRect();
        const text = doc.createRange();
        text.selectNodeContents(panel.querySelector('#questionPromptText'));
        text.setEndBefore(img.closest('.oge18-paper'));
        const t = text.getBoundingClientRect();
        return {question:[t.left-p.left, t.top-p.top, t.right-p.left, t.bottom-p.top],
          src: getCurrentBoard().objects.find(o => o.id === id).src,
          width: p.width, x: i.left-p.left, y:i.top-p.top, w:i.width, h:i.height,
          radius:parseFloat(doc.defaultView.getComputedStyle(img).borderTopLeftRadius) || 0};
    }""", ident)
    image = Image.open(io.BytesIO(base64.b64decode(data["src"].split(",", 1)[1]))).convert("RGB")
    scale = image.width / data["width"]
    x, y, w, h = [round(data[k] * scale) for k in ("x", "y", "w", "h")]
    scan = image.crop((x, y, x + w, y + h))
    mask = Image.new("L", scan.size)
    ImageDraw.Draw(mask).rounded_rectangle((2, 2, w-3, h-3), radius=round(data["radius"]*scale),
                                           fill=255)
    scan = Image.composite(scan, Image.new("RGB", scan.size), mask)
    assert sum(scan.convert("L").histogram()[245:]) > w*h/3, "Бумага скана изменила цвет"
    def normalized(box):
        return tuple(v * scale / size for v, size in zip(box, (image.width, image.height) * 2))

    # Пиксельный край маски может сглаживаться с окружающей темой.
    left, top = data["x"], data["y"]
    layout = {"question": normalized(data["question"]),
              "diagram": normalized((left + 2, top + 2, left + data["w"] - 2, top + data["h"] - 2))}
    return scan, layout


def expect_green(button):
    image = photo(button)
    green = sum(n for n, (r,g,b) in image.getcolors(image.width*image.height)
                if g-r > 15 and g-b > 9)
    assert green > 8, f"У «{button.inner_text()}» нет зелёного акцента"


def screen_if_requested(page, name):
    if directory := os.getenv("MATHH_TASK_COLOR_SHOTS"):
        path = Path(directory)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / f"{name}.png", animations="disabled")


def add_legacy_copy(page, original):
    # В старом формате фон и обе синие кнопки были частью одного PNG.
    # Координаты полей сохранены, а исходная разметка могла отсутствовать.
    return page.evaluate("""async id => {
        const original = getCurrentBoard().objects.find(o => o.id === id);
        const o = JSON.parse(JSON.stringify(original));
        const source = new Image(); source.src = o.src; await source.decode();
        const canvas = document.createElement('canvas');
        canvas.width = source.naturalWidth; canvas.height = source.naturalHeight;
        const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
        ctx.fillStyle = '#f7f9fb'; ctx.fillRect(0,0,w,h); ctx.drawImage(source,0,0);
        const paint = (r,color) => {
            ctx.fillStyle = color; ctx.beginPath();
            ctx.roundRect(r.x*w,r.y*h,r.w*w,r.h*h,Math.min(20, r.h*h/3)); ctx.fill();
        };
        paint(o.task.hot.check, '#004c99'); paint(o.sol.hot, '#dfeaf9');
        const legacy = {type:'image', id:'legacy-card', src:canvas.toDataURL(), points:o.points,
            w:o.w,h:o.h,natW:w,natH:h,locked:true,card:{r:o.card.r},
            css:{w:o.css.w,h:o.css.h,pad:0,bg:'#f7f9fb'},
            task:o.task,sol:{src:o.sol.src,hot:o.sol.hot,css:o.sol.css,open:false}};
        legacy.points[0].x += o.w + 60;
        legacy.task.hot.style.btnBg = 'rgb(0, 76, 153)';
        getCurrentBoard().objects.push(legacy); boardsRedraw();
        return legacy.id;
    }""", original)


def shell_pixel(page, ident, legacy):
    # У старого снимка без внутренних отступов окантовка находится снаружи.
    return page.evaluate("""([id, legacy]) => {
        const card = document.querySelector('.bd-task[data-id="'+id+'"]');
        const cv = document.querySelector('#boardCv');
        const b = card.getBoundingClientRect(), c = cv.getBoundingClientRect();
        const x = Math.round((b.x + b.width/2 - c.x) * cv.width / c.width);
        const y = Math.round((b.y + (legacy ? -2 : 5) - c.y) * cv.height / c.height);
        return Array.from(cv.getContext('2d').getImageData(x,y,1,1).data).slice(0,3);
    }""", [ident, legacy])


def center_card(page, ident):
    page.evaluate("""id => {const o=getCurrentBoard().objects.find(obj=>obj.id===id);
        Object.assign(cam, {zoom:2,x:o.points[0].x-(cssW/2-o.w)/2,y:o.points[0].y-(cssH/2-o.h)/2});
        boardsRedraw();
    }""", ident)
    settled(page)
    return page.locator(f'.bd-task[data-id="{ident}"]')


def check_card(page, ident, label, layout, legacy=False):
    root = center_card(page, ident)
    check = root.get_by_role("button", name="Проверить")
    solution = root.locator('.bd-task-solbtn')
    field = root.locator('input').first
    expect(solution).to_have_text("Показать решение и ответ")
    original_graph = diagram(root, layout["diagram"])
    if not legacy:
        verify_body(root, layout, dark=False)
    light_shell = shell_pixel(page, ident, legacy)
    blue_check = photo(check)
    field.fill("2")
    field.focus()
    set_board_theme(page, accent="soc")
    expect(field).to_be_focused()
    expect(field).to_have_value("2")
    field.blur()
    expect(page.locator("#bdAnsPad")).to_be_hidden()
    expect_green(check)
    expect_green(solution)
    assert ImageChops.difference(blue_check, photo(check)).getbbox()
    assert not ImageChops.difference(original_graph, diagram(root, layout["diagram"])).getbbox(), "Акцент изменил чертёж"
    screen_if_requested(page, f"{label}-зелёная")
    solution.click()
    expect(solution).to_have_text("Скрыть решение и ответ")
    expect(root.locator(".bd-task-sol img")).to_be_visible()
    expect_green(solution)
    set_board_theme(page, mode="dark")
    expect_green(check)
    expect_green(solution)
    expect(field).to_have_value("2")
    assert not ImageChops.difference(original_graph, diagram(root, layout["diagram"])).getbbox(), "Тёмная тема изменила чертёж"
    if not legacy:
        verify_body(root, layout, dark=True)
    solution.click()
    page.mouse.move(10, 540)
    expect(solution).to_have_text("Показать решение и ответ")
    expect_green(solution)
    dark_shell = shell_pixel(page, ident, legacy)
    assert max(abs(a-b) for a,b in zip(light_shell, dark_shell)) > 20, (label, light_shell, dark_shell)
    screen_if_requested(page, f"{label}-тёмная")
    field.fill("20")
    field.press("Enter")
    expect(field).to_have_class(re.compile(r"\bgood\b"))
    set_board_theme(page, mode="light", accent="math")
    expect(field).to_have_value("20")
    expect(field).to_have_class(re.compile(r"\bgood\b"))


def add_rhombus(page, errors, engine, theme):
    board.open_trainer(page, "oge15_18", "oge15_18.html", OPEN_RHOMBUS)
    # WebKit может послать это уведомление при открытии исходного тренажёра.
    # После его открытия проверяем все ошибки, включая новые ResizeObserver.
    if engine == "webkit" and errors == ["ResizeObserver loop completed with undelivered notifications."]:
        errors.clear()
    assert page.evaluate(f"{board.FRAME}.contentWindow.__trainerCatalog.current().fipi") == "CFCA33"
    assert page.evaluate(f"{board.FRAME}.contentDocument.documentElement.dataset.theme") == theme
    ident = board.add(page)[0]["id"]
    scan, layout = source_scan(page, ident)
    board.close_panel(page)
    return ident, scan, layout


def check_rotated_scan(page, ident, layout):
    def bitmap():
        src = page.evaluate("id => getCurrentBoard().objects.find(o => o.id === id).src", ident)
        return Image.open(io.BytesIO(base64.b64decode(src.split(",", 1)[1]))).convert("RGB")

    before = bitmap()
    page.evaluate("id => {selectedId = id; multiSelectIds = []; updateContextMenu()}", ident)
    page.get_by_title("Повернуть вправо на 90°").click()
    page.wait_for_function("id => !('paperRects' in getCurrentBoard().objects.find(o => o.id === id).css)", arg=ident)
    assert page.evaluate("id => getCurrentBoard().objects.find(o => o.id === id).css.frameInset", ident) == 0
    after = bitmap()
    # При повороте вправо (x, y) переходит в (1 − y, x).
    expected = before.transpose(Image.Transpose.ROTATE_270)
    assert expected.size == after.size
    x1, y1, x2, y2 = layout["diagram"]
    box = (1 - y2, x1, 1 - y1, x2)
    assert not ImageChops.difference(region(expected, box), region(after, box)).getbbox()
    page.evaluate("selectedId = null; updateContextMenu(); boardsRedraw()")
    root = center_card(page, ident)
    # Место на экране, где теперь хорошо видны и линии, и бумага чертежа.
    light = region(photo(root), box)
    set_board_theme(page, mode="dark")
    dark = region(photo(root), box)
    assert not ImageChops.difference(light, dark).getbbox(), "Тема испортила повёрнутый чертёж"
    hist = dark.convert("L").histogram()
    assert sum(hist[:85]) > 50 and sum(hist[238:]) > 200, "Ромб после поворота не читается"
    field = root.locator("input").first
    check = root.get_by_role("button", name="Проверить")
    expect_green(check)
    field.fill("20")
    field.blur()
    check.click()
    expect(field).to_have_class(re.compile(r"\bgood\b"))
    solution = root.locator(".bd-task-solbtn")
    solution.click()
    expect(root.locator(".bd-task-sol img")).to_be_visible()


def run():
    # Каждый тест поднимает свой экземпляр сайта.
    board.T.PORT = 17957
    board.T.BASE = f"http://127.0.0.1:{board.T.PORT}"
    with board.local_server(), sync_playwright() as pw:
        for engine in os.getenv("MATHH_TASK_COLOR_BROWSERS", "chromium,webkit").split(","):
            with getattr(pw, engine).launch() as browser, browser.new_context(color_scheme="light") as ctx:
                page, errors = board.open_board(ctx)
                first, light_scan, layout = add_rhombus(page, errors, engine, "light")
                # Постоянная белая бумага исключает ложное срабатывание теста кромки.
                page.evaluate("document.documentElement.dataset.boardPaper='light'")
                legacy = add_legacy_copy(page, first)
                check_card(page, first, engine + "-новая", layout)
                check_card(page, legacy, engine + "-сохранённая", layout, legacy=True)
                assert not errors, errors
                with browser.new_context(color_scheme="dark") as dark_ctx:
                    dark_page, dark_errors = board.open_board(dark_ctx)
                    dark_card, dark_scan, layout = add_rhombus(dark_page, dark_errors, engine, "dark")
                    assert light_scan.size == dark_scan.size
                    assert not ImageChops.difference(light_scan, dark_scan).getbbox(), "При добавлении из другой темы чертёж изменился"
                    root = center_card(dark_page, dark_card)
                    verify_body(root, layout, dark=True)
                    set_board_theme(dark_page, accent="soc")
                    screen_if_requested(dark_page, engine + "-добавлено-в-тёмной")
                    set_board_theme(dark_page, mode="light")
                    verify_body(root, layout, dark=False)
                    check_rotated_scan(dark_page, dark_card, layout)
                    assert not dark_errors, dark_errors
            print(engine, "— карточки, кнопки, решение, чертёж и ответ: готово", flush=True)


if __name__ == "__main__":
    run()
