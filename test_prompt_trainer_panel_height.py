"""Карточки всех семейств тренажёров следуют содержимому при повторном изменении высоты.

Запуск: python3 test_prompt_trainer_panel_height.py [chromium|webkit]
Настоящий чертёж с задержкой проверяет test_prompt_geometry_panel_height.py.
"""
from pathlib import Path
import re
import sys

from playwright.sync_api import sync_playwright
import test_prompt14_keypad_everywhere as keypad


HERE = Path(__file__).resolve().parent
EXAM_NUMBERS = {
    'ege_prof': 7, 'ege_base': 7, 'oge_part2': 20, 'phys_oge': 1,
    'inf_oge': 1, 'eng_oge': 5, 'soc_oge': 1, 'soc_ege': 1, 'soc_ege_long': 17,
}
PANELS = '#questionPanel:visible, #mainSheet:visible, .sheet:visible, #mainPanel:visible'
PICKER = '.mode-card[data-pid]:visible, #modesGrid .mode-card:not(.soon):not(.random):not(.mix):visible, .tile[data-pid]:not(.mix):visible, .mode-card[data-gid]:visible'


def trainer_pages():
    pages = []
    for path in sorted(HERE.glob('*.html')):
        if re.search(r'-\d+\.html$', path.name):
            continue
        source = path.read_text(encoding='utf-8')
        # Проверяется вся корневая разметка, в том числе будущие тренажёры.
        assert 'setupAutoHeightAnimation' not in source, f'{path.name}: вернулась анимация фиксированной высоты'
        if 'trainer-board.js' in source or path.name.endswith('_embed.html'):
            pages.append(path.stem)
    return pages


# Имитируем догрузку иллюстрации и второе изменение содержимого в пределах
# прежних 280 мс. Проверяем каждый кадр, а не только результат таймера.
RESIZE = """async panel => {
    const probe = document.createElement('div');
    probe.style.cssText = 'display:block;flex:none;width:100%;height:4px;box-sizing:border-box';
    panel.append(probe);
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    await sleep(350);
    const problems = [];
    for (const height of [120, 35, 155, 4]) {
        probe.style.height = height + 'px';
        for (let i = 0; i < 4; i++) {
            await frame();
            const outer = panel.getBoundingClientRect(), inner = probe.getBoundingClientRect();
            if (inner.bottom > outer.bottom + 1 || panel.style.transition.includes('height')) {
                problems.push({height, outside:inner.bottom-outer.bottom, transition:panel.style.transition});
            }
        }
    }
    probe.remove();
    return problems;
}"""


def test_page(browser, slug):
    mobile = browser.browser_type.name == 'webkit'
    ctx = keypad.new_ctx(browser, viewport={'width': 390 if mobile else 1400, 'height': 920},
                         color_scheme='dark' if mobile else 'light')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        if slug.endswith('_embed'):
            keypad.open_task(page, slug, 'intro')
        else:
            number = EXAM_NUMBERS.get(slug)
            address = f'{slug}.html?n={number}' if number else slug
            page.goto(keypad.url_of(address))
            page.wait_for_timeout(150)
            # У части экзаменов сначала открыт список групп, у остальных — типов.
            for _ in range(3):
                if page.locator(PANELS).count():
                    break
                card = page.locator(PICKER).first
                card.wait_for(timeout=4000)
                card.evaluate('element => element.click()')
                if page.locator('#pkStart:visible').count():
                    page.locator('#pkStart').click()
                page.wait_for_timeout(120)
        panel = page.locator(PANELS).first
        panel.wait_for(timeout=6000)
        assert not (issues := panel.evaluate(RESIZE)), issues[:3]
        # На ЕГЭ базе WebKit выдаёт это уведомление уже при загрузке
        # страницы, в том числе в выпуске 103 до правки. Наложений после
        # изменения содержимого быть не должно (проверено выше).
        if mobile and slug == 'ege_base':
            observer = 'ResizeObserver loop completed with undelivered notifications.'
            notices = errors.count(observer)
            errors = [error for error in errors if error != observer]
        else:
            notices = 0
        assert not errors, errors[:3]
        note = f' (уведомлений WebKit при загрузке: {notices})' if notices else ''
        print(f'OK {browser.browser_type.name} {slug}{note}', flush=True)
    finally:
        ctx.close()


if __name__ == '__main__':
    pages = trainer_pages()
    print(f'В корневых HTML нет прежней анимации. Проверяем {len(pages)} страниц тренажёров.', flush=True)
    failed = []
    with keypad.local_server(), sync_playwright() as pw:
        for engine in sys.argv[1:] or ('chromium', 'webkit'):
            browser = getattr(pw, engine).launch()
            for slug in pages:
                try:
                    test_page(browser, slug)
                except Exception as error:
                    failed.append((engine, slug, str(error)))
                    print(f'FAIL {engine} {slug}: {error}', flush=True)
            browser.close()
    assert not failed, failed
