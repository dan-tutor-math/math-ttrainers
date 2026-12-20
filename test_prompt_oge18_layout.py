"""№18: читаемый чертёж, цвет кнопки и реальные пиксели обоих путей на доску."""
import base64
import io

from PIL import Image
from playwright.sync_api import sync_playwright

from test_prompt66_board_live_tasks import local_server, open_board, open_trainer, add_to_board

FIGURE = '#questionPromptText .oge18-paper > *'


def check_layout(frame):
    results = frame.evaluate("""async () => {
      const bad = [];
      for (const t of OGE18_FIPI.tasks) {
        const m = ALL_MODES.find(m => m.id === t.g);
        await __trainerCatalog.openAt(m.id, m.fipiList.findIndex(f => f.fipi === t.fipi));
        const el = document.getElementById('questionPromptText');
        const img = el.querySelector('img[data-basket-figure]');
        await img.decode();
        const pos = img.getBoundingClientRect(), box = el.getBoundingClientRect();
        const first = document.createRange();
        first.selectNode(el.firstChild);
        if (el.querySelector('table,.fipi-inline') || el.querySelectorAll('img').length !== 1 ||
            pos.top < first.getBoundingClientRect().bottom || Math.abs((box.left + box.right - pos.left - pos.right) / 2) > 2 ||
            pos.width < 160 || pos.right > box.right + 1 || !getComputedStyle(el).fontFamily.includes('Onest')) bad.push(t.fipi);
      }
      return bad;
    }""")
    assert not results, results


def check_paper(image):
    # Белая бумага с чёрными чернилами сохраняется и при смене цвета предмета.
    # WebKit округляет дробную границу снимка наружу и захватывает край карточки.
    paper = image.crop((2, 2, image.width - 2, image.height - 2)).convert('RGB')
    pixels = [paper.getpixel((x, y)) for y in range(paper.height) for x in range(paper.width)]
    neutral = sum(max(p) - min(p) <= 1 for p in pixels)
    assert neutral >= .995 * len(pixels)
    assert sum(min(p) >= 249 for p in pixels) > .45 * len(pixels)
    assert sum(max(p) < 70 for p in pixels) > 50


def check_grid_in_card(data_url):
    image = Image.open(io.BytesIO(base64.b64decode(data_url.split(',', 1)[1]))).convert('RGB')
    # В середине карточки ищем длинные горизонтали сетки. Пустая рамка,
    # обрезанный треугольник и однотонная заливка этот тест не проходят.
    w, h = image.size
    rows = []
    for y in range(int(h * .31), int(h * .76)):
        row = (image.getpixel((x, y)) for x in range(w // 5, 4 * w // 5))
        longest = run = 0
        for color in row:
            run = run + 1 if max(color) < 214 and max(color) - min(color) <= 2 else 0
            longest = max(longest, run)
        if longest > w * .17:
            rows.append(y)
    groups = sum(i == 0 or y != rows[i - 1] + 1 for i, y in enumerate(rows))
    assert 3 <= groups <= 16, (image.size, groups)


def test(browser):
    context = browser.new_context()
    board, _ = open_board(context)
    open_trainer(board, 'oge15_18', 'oge15_18.html')
    frame = next(f for f in board.frames if 'oge15_18.html' in f.url)
    standalone = context.new_page()
    standalone.set_viewport_size({'width': 390, 'height': 850})
    standalone.goto(frame.url)
    check_layout(standalone)
    for mode in ('grid', 'fipi18_triangle_ratio'):
        standalone.evaluate("(m) => {curMode=m;openTask()}", mode)
        for theme in ('light', 'dark'):
            standalone.evaluate("t => document.documentElement.dataset.theme = t", theme)
            colors = []
            for accent in ('rus', 'eng'):
                standalone.evaluate("c => MathhAccent.preview({id:c})", accent)
                fig = standalone.locator(FIGURE)
                if fig.evaluate("e => e.tagName === 'IMG'"):
                    fig.evaluate("img => img.decode()")
                check_paper(Image.open(io.BytesIO(fig.screenshot())))
                colors.append(standalone.locator('#checkAnswerBtn').evaluate("e => getComputedStyle(e).backgroundColor"))
            assert colors[0] != colors[1], colors
    assert not standalone.locator('#bdAnsPad.open').is_visible()
    standalone.locator('#answerInput').click()
    assert standalone.locator('#bdAnsPad.open').is_visible()
    standalone.locator('#bdAnsPad.open button[data-k="close"]').click()
    assert not standalone.locator('#bdAnsPad.open').is_visible()
    standalone.close()
    # Та же геометрия, которая раньше полностью исчезала в стандартной панели.
    frame.locator('.mode-card[data-id="grid"]').click()
    frame.evaluate("""() => {
      for (let i=0; i<100 && document.querySelector('#questionPromptText svg').getAttribute('width')!=='108'; i++) newTask();
    }""")
    assert frame.locator(FIGURE).get_attribute('width') == '108'
    for i, mode in enumerate(('grid', 'demo18', 'fipi18_triangle_ratio'), 1):
        if mode.startswith('fipi'):
            assert frame.evaluate("m => __trainerCatalog.openAt(m, 0).ok", mode)
            frame.wait_for_function("s => {const img=document.querySelector(s); return img?.complete && img.naturalWidth > 0}", arg=FIGURE)
        elif mode != 'grid':
            frame.evaluate("(m) => {curMode=m;openTask()}", mode)
        frame.locator('#basketAddBtn').click()
        item = frame.evaluate('Basket.all().at(-1)')
        assert 'data:image/' in item['html']
        check_grid_in_card(board.evaluate('(it) => rasterizeBasketItem(it)', item))
        add_to_board(board, i)
        check_grid_in_card(board.evaluate("getCurrentBoard().objects.at(-1).src"))
    button = board.locator('.bd-task-btn').last
    colors = []
    for accent in ('rus', 'eng', 'custom'):
        board.evaluate("id=>MathhAccent.preview({id,color:'#5e741b'})", accent)
        colors.append(button.evaluate('e=>getComputedStyle(e).backgroundColor'))
    assert len(set(colors)) == 3, colors
    context.close()


if __name__ == '__main__':
    import test_prompt66_board_live_tasks as board_test
    board_test.PORT = 17958
    board_test.BASE = f'http://127.0.0.1:{board_test.PORT}'
    with local_server(), sync_playwright() as pw:
        for engine in [pw.chromium, pw.webkit]:
            with engine.launch() as browser:
                test(browser)
            print(engine.name, '— готово')
