"""Проверка журнала и сигнала новой версии на доске и главной.
Запуск: ~/.venvs/trainers/bin/python test_prompt_update_check.py
"""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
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
    page.evaluate("document.documentElement.removeAttribute('data-opening-board-list'); document.getElementById('authGate').style.display = 'none'")
    page.wait_for_timeout(500)
    assert page.locator('#bdUpdate').count() == 0, 'Одинаковая версия не должна показывать уведомление'
    page.evaluate('window.__testStillHere = 1')
    state['version'] += 1
    page.evaluate('window.__updateCheck.check()')
    page.locator('#bdUpdate').wait_for(state='visible')
    assert page.locator('#bdUpdate').evaluate('(el) => el.getBoundingClientRect().right <= innerWidth'), 'Плашка должна помещаться на экране'
    assert page.evaluate('window.__testStillHere') == 1, 'Нельзя перезагружать страницу автоматически'
    page.locator('#bdUpdate').get_by_role('button', name='Есть обновление платформы — посмотреть, что нового').click()
    dialog = page.locator('#mathhUpdates')
    dialog.wait_for(state='visible')
    dialog.get_by_text(DATA['releases'][0]['title']).wait_for()
    assert dialog.get_by_text('4 декабря 2026', exact=True).count() == 1
    assert dialog.get_by_role('button', name='Обновить платформу').count() == 0, 'Окно показывает только изменения'
    assert page.evaluate('window.__testStillHere') == 1
    page.keyboard.press('Escape')
    dialog.wait_for(state='detached')
    assert page.evaluate('window.__testStillHere') == 1
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    assert page.locator('#mathhUpdates').evaluate('(el) => { const r = el.getBoundingClientRect(); return r.width <= innerWidth - 20 && Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2; }')
    shot = Path('/Users/daniilkolesnikov/.codex/visualizations/2026/12/10/01a25f19-5c55-72a3-a60a-d16c36e675b9/output')
    shot.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(shot / f'Обновления-{name}-{width}.png'))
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
        for color in ('#d22a60', '#1c8b73'):
            page.evaluate("color => window.MathhAccent.preview({id:'custom', color})", color)
            variants.append(page.locator('#mathhUpdates').evaluate("el => [getComputedStyle(el).backgroundImage, getComputedStyle(el.querySelector('h3')).color, getComputedStyle(el).color]"))
        assert variants[0][0] != variants[1][0], f'Фон окна должен следовать оттенку ({theme})'
        assert variants[0][1] != variants[1][1], f'Заголовок должен следовать оттенку ({theme})'
    page.screenshot(path=str(shot / f'Обновления-тема-{name}-{width}.png'))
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

    context = browser.new_context(viewport={'width': width, 'height': 850})
    page = context.new_page()
    page.goto(BASE + '/index.html', wait_until='domcontentloaded')
    page.locator('#lgMenuToggle').click()
    page.locator('#mnUpdatesBtn').click(force=True)
    page.locator('#mathhUpdates').get_by_text(DATA['releases'][0]['title']).wait_for()
    context.close()
    browser.close()
    print(f'[OK] {name}, {width}px: версии, кнопки, журнал, ошибка и повтор')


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
