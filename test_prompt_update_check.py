"""Проверка журнала, его отдельной страницы и сигнала новой версии.
Запуск: ~/.venvs/trainers/bin/python test_prompt_update_check.py
"""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import test_prompt48_unload_on_close as server

server.PORT = 9252
BASE = 'http://127.0.0.1:9252'
DATA = json.loads(Path('updates.json').read_text())
MATCH = re.search(r'const RELEASE_VERSION = (\d+);', Path('update-check.js').read_text())
assert MATCH and int(MATCH.group(1)) == DATA['version'], 'Версии выпуска должны совпадать'
assert DATA['releases'] and all(
    isinstance(release.get('title'), str) and release['title'].strip()
    and release.get('changes') and all(isinstance(item, str) and item.strip() for item in release['changes'])
    for release in DATA['releases']
), 'У каждого выпуска должны быть название и непустое описание изменений'
BY_DATE = {}
for release in DATA['releases']:
    BY_DATE.setdefault(release['title'], []).extend(release['changes'])
DATES = list(BY_DATE)
SCREENSHOTS = os.environ.get('MATHH_UPDATES_SCREENSHOTS')


def screenshot(page, filename):
    if SCREENSHOTS:
        folder = Path(SCREENSHOTS)
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(folder / filename))


def surface_alpha(surface):
    return surface.evaluate("""el => {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = getComputedStyle(el).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[3];
    }""")


def check_dates(dialog, name, width):
    days = dialog.locator('.mu-day')
    expect(days.locator('h3, summary')).to_have_text(DATES)
    expect(days.locator('ul:visible')).to_have_count(3)
    for day, date in zip(days.all(), DATES):
        expect(day.locator('li')).to_have_text(BY_DATE[date])
    separator = days.first.locator('li + li').first
    assert separator.evaluate("""el => {
      const line = getComputedStyle(el, '::before');
      return line.borderTopWidth === '1px' && +line.opacity > 0 && +line.opacity < 1;
    }"""), 'Между изменениями одной даты должна быть полупрозрачная линия'

    for day in dialog.locator('details.mu-day').all():
        summary = day.locator('summary')
        items = day.locator('ul')
        chevron = summary.locator('.mu-chevron')
        expect(items).to_be_hidden()
        # У поворота на 45° положительный косинус, а на 225° — отрицательный.
        expect(chevron).to_have_css('transform', re.compile(r'^matrix\(0\.7'))
        summary.click()
        expect(items).to_be_visible()
        expect(chevron).to_have_css('transform', re.compile(r'^matrix\(-0\.7'))
        items.scroll_into_view_if_needed()
        screenshot(dialog.page, f'Обновления-архив-{name}-{width}.png')
        summary.press('Enter')
        expect(items).to_be_hidden()


def check_full_page(source, archive, name, width):
    expect(archive).to_have_url(BASE + '/updates.html')
    expect(archive.get_by_role('heading', name='Что нового', level=1)).to_be_visible()
    days = archive.locator('#updatesList .mu-day')
    expect(days.locator('h2')).to_have_text(DATES)
    expect(days.locator('ul:visible')).to_have_count(len(DATES))
    for day, date in zip(days.all(), DATES):
        expect(day.locator('li')).to_have_text(BY_DATE[date])
    assert archive.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert days.first.evaluate("""el => {
      const date = el.querySelector('h2').getBoundingClientRect();
      const list = el.querySelector('ul').getBoundingClientRect();
      const item = el.querySelector('li');
      const text = new Range();
      text.selectNodeContents(item);
      return date.bottom < list.top && Math.abs(date.left - text.getBoundingClientRect().left) < 1;
    }""")
    expect(archive.get_by_role('link', name='На главную')).to_have_attribute('href', 'index.html')
    expect(source.locator('#mathhUpdates')).to_be_visible()
    assert archive.evaluate('window.opener === null')
    archive.evaluate('window.MathhThemeProfile.firstAppearance')
    root = archive.locator('html')
    date = days.first.locator('h2')
    for mode in ('light', 'dark'):
        archive.evaluate("mode => MathhThemeProfile.write('home', {mode, accent:null})", mode)
        expect(root).to_have_attribute('data-theme', mode)
        expect(root).not_to_have_attribute('data-home-landscape', '')
        screenshot(archive, f'Все-изменения-классика-{mode}-{name}-{width}.png')

    controller = archive.context.new_page()
    controller.goto(BASE + '/updates.json')
    controller.evaluate("""() => {
      localStorage.setItem('ogeNav:subject', 'rus');
      localStorage.setItem('mathh:experimental-landscape', 'on');
    }""")
    expect(root).to_have_attribute('data-subject', 'rus')
    expect(root).to_have_attribute('data-home-landscape', '')
    expect(date).to_have_css('color', 'rgb(235, 161, 179)')
    scene = archive.locator('#homeSceneBackdrop img')
    expect(scene).to_have_attribute('src', 'landscape-autumn.webp')
    screenshot(archive, f'Все-изменения-пейзаж-dark-{name}-{width}.png')

    # Меняем прозрачность при открытых странице и окне, как при настройке из другой вкладки.
    sheet = archive.locator('.updates-sheet')
    dialog = source.locator('#mathhUpdates')
    def set_transparency(level):
        controller.evaluate("level => localStorage.setItem('mathh:experimental-landscape:transparency', level)", str(level))
        expected = f'--home-glass-transparency: {level / 100:g}'
        for page in (archive, source):
            expect(page.locator('html')).to_have_attribute('style', re.compile(re.escape(expected)))

    def check_alpha(expected):
        main_glass = source.locator('#subjBar')
        main_color = main_glass.evaluate('el => getComputedStyle(el).backgroundColor')
        for surface in (main_glass, sheet, dialog):
            alpha = surface_alpha(surface)
            assert abs(alpha - expected) <= 1, (surface, alpha, expected)
            expect(surface).to_have_css('background-color', main_color)

    archive.evaluate("""() => MathhThemeProfile.write('home', {
      mode:'light', accent:{id:'custom', color:'#1c8b73'}
    })""")
    expect(root).to_have_attribute('data-theme', 'light')
    expect(root).to_have_attribute('data-mathh-accent', 'custom')
    expect(scene).to_have_attribute('src', 'landscape-river-day.webp')
    expect(date).not_to_have_css('color', 'rgb(158, 42, 71)')
    expect(root).to_have_attribute('data-home-colorless-glass', '')
    expect(source.locator('html')).to_have_attribute('data-home-colorless-glass', '')
    for level in (0, 75, 85):
        set_transparency(level)
        check_alpha(0)
        radius = f'{34 - 32 * level / 100:g}px'
        expect(source.locator('#homeToolsScene img')).to_have_css('filter', f'blur(3px) blur({radius}) saturate(1.25)')
        for surface in (sheet, dialog):
            expect(surface).to_have_css('backdrop-filter', f'blur({radius}) saturate(1.25)')
    set_transparency(75)
    screenshot(archive, f'Все-изменения-пейзаж-light-clear-{name}-{width}.png')
    if width == 1440:
        screenshot(source, f'Окно-что-нового-пейзаж-light-clear-{name}.png')
    controller.evaluate("localStorage.setItem('mathh:experimental-landscape:light-glass', 'tinted')")
    expect(root).not_to_have_attribute('data-home-colorless-glass', '')
    expect(source.locator('html')).not_to_have_attribute('data-home-colorless-glass', '')
    for level in (0, 75, 85):
        set_transparency(level)
        check_alpha(round(255 * (1 - level / 100)))
    set_transparency(75)
    screenshot(archive, f'Все-изменения-пейзаж-light-{name}-{width}.png')
    controller.close()

    archive.route('**/updates.json', lambda route: route.fulfill(status=503, body=''))
    archive.reload(wait_until='domcontentloaded')
    expect(archive.get_by_text('Не удалось загрузить список обновлений.', exact=False)).to_be_visible()
    archive.unroute('**/updates.json')
    archive.get_by_role('button', name='Попробовать снова').click()
    expect(days.locator('h2')).to_have_text(DATES)


def banner_in_corner(page):
    return page.locator('#bdUpdate').evaluate("""el => {
      const r = el.getBoundingClientRect();
      return getComputedStyle(el).position === 'fixed' && r.top === 56
        && r.right === innerWidth - 12 && r.left >= 0;
    }""")


def board_layout(page):
    return {sel: page.locator(sel).bounding_box() for sel in
            ('.bd-topbar', '#boardReferenceToggle', '#lgMenuToggle', '#bdRail')}


def open_notice(page):
    if page.locator('#bdUpdateToggle').is_visible():
        page.locator('#bdUpdateToggle').click()
    expect(page.locator('#bdUpdate')).to_be_visible()


def check_on_open_board(page, state):
    board = server.light_board('update-test', 'Проверка обновления')
    server.seed_split_db(page, [board], {'update-test': {'objects': [], 'imageLib': []}})
    page.evaluate(server.BOOT_JS)
    page.wait_for_function("() => window.getDB?.().boards.some(b => b.id === 'update-test')")
    page.evaluate("window.openBoard('update-test')")
    page.locator('#boardCv').wait_for(state='visible')
    page.wait_for_function("() => window.getCurrentBoard()?.id === 'update-test'")
    page.locator('#boardReferenceToggle').wait_for()
    layout = board_layout(page)
    state['version'] += 1
    page.evaluate('window.__updateCheck.check()')
    page.wait_for_selector('#bdUpdate[data-board], #bdUpdateToggle:visible')
    assert board_layout(page) == layout, 'Обновление сдвинуло шапку, «Теорию», меню или инструменты'
    notice = page.locator('#bdUpdate[data-board], #bdUpdateToggle:visible')
    before = notice.bounding_box()
    assert notice.evaluate("""el => {
      const r = el.getBoundingClientRect();
      const book = document.querySelector('#boardReferenceToggle').getBoundingClientRect();
      const share = document.querySelector('#bdShareBtn').getBoundingClientRect();
      const head = document.querySelector('.bd-topbar').getBoundingClientRect();
      return r.left >= share.right && r.right <= book.left && r.top >= head.top &&
        r.bottom <= head.bottom && Math.abs(r.top + r.bottom - book.top - book.bottom) < 2;
    }"""), 'Уведомление должно помещаться в одну строку слева от «Теории»'
    if page.viewport_size['width'] >= 1200:
        expect(page.locator('#bdUpdate')).to_be_visible()
    else:
        open_notice(page)
        page.keyboard.press('Escape')
        expect(page.locator('#bdUpdate')).to_be_hidden()
    notice.evaluate("""el => {
      // Кнопка карточки пересекает место плашки и имитирует старую причину скачка.
      const cardButton = document.createElement('button');
      cardButton.id = 'update-test-card';
      const r = el.getBoundingClientRect();
      cardButton.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px';
      cardButton.textContent = 'Кнопка карточки';
      document.querySelector('#screenBoard').appendChild(cardButton);
    }""")
    camera = page.evaluate('window.boardsViewCenter()')
    page.mouse.move(page.viewport_size['width'] // 2, 340)
    page.mouse.down(button='middle')
    page.mouse.move(page.viewport_size['width'] // 2 - 100, 440, steps=6)
    page.mouse.up(button='middle')
    moved = page.evaluate('window.boardsViewCenter()')
    assert (camera['x'], camera['y']) != (moved['x'], moved['y']), 'Панорамирование должно переместить камеру'
    page.locator('#railZoomIn').click()
    assert page.evaluate('window.boardsViewCenter().zoom') != moved['zoom']
    page.wait_for_timeout(650)
    assert notice.bounding_box() == before, 'Движение доски не должно сдвигать уведомление'
    page.evaluate("document.getElementById('update-test-card').remove()")
    if page.viewport_size['width'] == 1440:
        for width, mode in [(1276, 'short'), (768, 'icon'), (1440, 'full')]:
            page.set_viewport_size({'width': width, 'height': 850})
            if mode == 'icon':
                expect(page.locator('#bdUpdateToggle')).to_be_visible()
            else:
                expect(page.locator('#bdUpdate')).to_have_attribute('data-board', mode)
            resized = board_layout(page)
            assert resized['.bd-topbar']['height'] == layout['.bd-topbar']['height']
            assert resized['#boardReferenceToggle']['y'] == layout['#boardReferenceToggle']['y']
            assert resized['#bdRail']['y'] == layout['#bdRail']['y']


def run(browser_type, name, width):
    browser = browser_type.launch()
    context = browser.new_context(viewport={'width': width, 'height': 850})
    page = context.new_page()
    state = {'version': DATA['version'], 'error': False, 'calls': 0}

    def updates(route):
        state['calls'] += 1
        if state['error']:
            route.fulfill(status=503, body='')
        else:
            data = dict(DATA, version=state['version'])
            route.fulfill(status=200, content_type='application/json', body=json.dumps(data, ensure_ascii=False))

    page.route('**/updates.json', updates)
    page.goto(BASE + '/boards.html', wait_until='domcontentloaded')
    page.wait_for_function('window.__updateCheck && window.MathhUpdates')
    page.wait_for_timeout(500)
    assert page.locator('#bdUpdate').count() == 0, 'Одинаковая версия не должна показывать уведомление'
    page.evaluate('window.__testStillHere = 1')
    page.evaluate("document.documentElement.removeAttribute('data-opening-board-list'); document.getElementById('authGate').style.display = 'none'")
    check_on_open_board(page, state)
    page.locator('#bdBack').click()
    page.wait_for_selector('body > #bdUpdate:not([data-board]):not([popover])')
    assert banner_in_corner(page), 'В списке досок плашка должна вернуться в правый верхний угол'
    page.evaluate("window.openBoard('update-test')")
    page.wait_for_selector('#bdUpdate[data-board], #bdUpdateToggle:visible')
    open_notice(page)
    assert page.evaluate('window.__testStillHere') == 1, 'Нельзя перезагружать страницу автоматически'
    page.locator('#bdUpdate').get_by_role('button', name='Есть обновление платформы — посмотреть, что нового').click()
    dialog = page.locator('#mathhUpdates')
    dialog.wait_for(state='visible')
    dialog.get_by_text(DATA['releases'][0]['title']).wait_for()
    assert dialog.get_by_text('4 декабря 2026', exact=True).count() == 1
    with page.expect_popup() as popup:
        dialog.get_by_role('link', name='Все изменения (новая вкладка)').click()
    expect(popup.value.locator('.mu-day h2')).to_have_text(DATES)
    popup.value.close()
    check_dates(dialog, name, width)
    assert dialog.get_by_role('button', name='Обновить платформу').count() == 0, 'Окно показывает только изменения'
    assert page.evaluate('window.__testStillHere') == 1
    page.keyboard.press('Escape')
    dialog.wait_for(state='detached')
    assert page.evaluate('window.__testStillHere') == 1
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    assert page.locator('#mathhUpdates').evaluate('(el) => { const r = el.getBoundingClientRect(); return r.width <= innerWidth - 20 && Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2; }')
    screenshot(page, f'Обновления-{name}-{width}.png')
    page.locator('#mathhUpdates .mu-close').click()
    page.evaluate("document.documentElement.setAttribute('data-theme', 'dark')")
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    assert page.locator('#mathhUpdates').evaluate("el => getComputedStyle(el).color === 'rgb(242, 243, 245)'"), 'Текст должен быть светлым в тёмной теме'
    # Меняем оформление при открытом окне: оно должно следовать за настройками сразу.
    for theme in ('light', 'dark'):
        page.evaluate("theme => document.documentElement.setAttribute('data-theme', theme)", theme)
        variants = []
        for accent in ({'id': 'math'}, {'id': 'rus'}, {'id': 'custom', 'color': '#1c8b73'}):
            page.evaluate("accent => window.MathhAccent.preview(accent)", accent)
            variants.append(dialog.evaluate("el => [getComputedStyle(el).backgroundImage, getComputedStyle(el.querySelector('h3')).color, getComputedStyle(el.querySelector('summary')).color]"))
        assert variants[0][0] != variants[1][0], f'Фон окна должен следовать оттенку ({theme})'
        assert len({variant[1] for variant in variants}) == 3, f'Заголовок должен следовать оттенку ({theme})'
        assert all(variant[1] == variant[2] for variant in variants), f'Архив должен следовать оттенку ({theme})'
    screenshot(page, f'Обновления-тема-{name}-{width}.png')
    page.locator('#mathhUpdates .mu-close').click()
    state['error'] = True
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.get_by_text('Не удалось загрузить список обновлений.', exact=False).wait_for()
    state['error'] = False
    page.get_by_role('button', name='Попробовать снова').click()
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    page.locator('#mathhUpdates .mu-close').click()
    # При прямом обновлении окно изменений не создаётся даже на мгновение.
    page.evaluate("""() => {
      sessionStorage.removeItem('test:updates-dialog');
      new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
        if (node.id === 'mathhUpdates') sessionStorage.setItem('test:updates-dialog', 'shown');
      }))).observe(document.body, {childList:true});
    }""" )
    open_notice(page)
    page.locator('#bdUpdate').get_by_role('button', name='Обновить', exact=True).click()
    page.wait_for_function('window.__testStillHere !== 1')
    assert page.evaluate("sessionStorage.getItem('test:updates-dialog')") is None, 'Обновление не должно открывать список изменений'
    context.close()

    context = browser.new_context(viewport={'width': width, 'height': 850})
    page = context.new_page()
    state['version'] = DATA['version'] - 1
    page.route('**/updates.json', updates)
    page.goto(BASE + '/boards.html', wait_until='domcontentloaded')
    page.wait_for_function('window.__updateCheck')
    page.wait_for_timeout(500)
    assert page.locator('#bdUpdate').count() == 0, 'Старая версия с сервера не должна показывать уведомление'
    context.close()

    context = browser.new_context(viewport={'width': width, 'height': 1050 if width == 1440 else 850})
    page = context.new_page()
    page.goto(BASE + '/index.html', wait_until='domcontentloaded')
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    with page.expect_popup() as popup:
        page.get_by_role('link', name='Все изменения (новая вкладка)').press('Enter')
    check_full_page(page, popup.value, name, width)
    context.close()
    context = browser.new_context(viewport={'width': width, 'height': 850})
    page = context.new_page()
    state['version'] = DATA['version'] + 1
    page.route('**/updates.json', updates)
    page.goto(BASE + '/cabinet.html#/schedule', wait_until='domcontentloaded')
    page.locator('#bdUpdate').wait_for(state='visible')
    assert banner_in_corner(page), 'В расписании плашка должна быть на том же месте'
    page.locator('#bdUpdate .bd-update-news').click()
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    context.close()
    browser.close()
    print(f'[OK] {name}, {width}px: версии, окно, отдельная страница, оформление, ошибка и повтор')


def viewer(browser_type):
    browser = browser_type.launch()
    page = browser.new_page()
    page.goto(BASE + '/boards.html?s=TEST01', wait_until='domcontentloaded')
    page.wait_for_timeout(500)
    assert page.evaluate('typeof window.__updateCheck') == 'undefined'
    assert page.locator('#mnUpdatesBtn').count() == 0
    browser.close()
    print('[OK] просмотр доски учеником не показывает уведомление и пункт меню')


if __name__ == '__main__':
    with server.local_server(), sync_playwright() as p:
        for browser_type, name in [(p.chromium, 'chromium'), (p.webkit, 'webkit')]:
            for width in (1440, 390, 320):
                run(browser_type, name, width)
        viewer(p.chromium)
    print('Все проверки прошли')
