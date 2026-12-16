"""Общий список в настоящих формах, заданиях и редакторе Mathh."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_prompt_b1_student_memory import new_context
from test_prompt_cabinet_exam_grid import QuietHandler, cell, open_student
from test_prompt84_deck_slides import BOOT_JS
from test_prompt_field_settings import open_trainer_settings


def menu(page):
    return page.locator('#mathh-select-options')


def check_settings(page, base, touch=False):
    page.goto(base + '/oge7.html')
    open_trainer_settings(page)
    field = page.get_by_label('Фон страницы', exact=True)
    field.tap() if touch else field.click()
    popup = menu(page)
    expect(popup).to_be_visible()
    expect(field).to_be_focused()
    assert popup.locator('.ms-pattern').count() == 6
    expect(popup.get_by_role('option', selected=True)).to_contain_text('По предмету')
    rect = popup.bounding_box()
    assert rect['x'] >= 0 and rect['x'] + rect['width'] <= page.viewport_size['width'] + 1
    assert rect['y'] >= 0 and rect['y'] + rect['height'] <= page.viewport_size['height'] + 1
    dots = popup.get_by_role('option', name='Точки', exact=True)
    dots.tap() if touch else dots.click()
    expect(field).to_have_value('dots')
    expect(page.locator('html')).to_have_attribute('data-bg', 'dots')
    expect(popup).to_have_count(0)
    theme = page.get_by_label('Тема', exact=True)
    theme.click()
    popup.get_by_role('option', name='Тёмная', exact=True).click()
    expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
    field.press('Enter')
    expect(popup).to_be_visible()
    assert popup.evaluate("e=>getComputedStyle(e).color") != 'rgb(29, 29, 31)'
    if directory := os.getenv('MATHH_SELECT_SCREENSHOTS'):
        dest = Path(directory)
        dest.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=dest / ('Тренажёр — телефон.png' if touch else 'Тренажёр — тёмная тема.png'))
    field.press('Escape')
    expect(popup).to_have_count(0)
    expect(field).to_be_visible()
    field.press('Escape')
    expect(field).to_be_hidden()


def check_cabinet(browser, base):
    with new_context(browser, bar_open=False) as ctx:
        page = ctx.new_page()
        grid = open_student(page, base)
        grade = page.locator('#cGrade')
        grade.click()
        menu(page).get_by_role('option', name='10', exact=True).click()
        expect(grade).to_have_value('10')
        grade.fill('9А')
        expect(menu(page)).to_contain_text('Можно ввести')
        grade.press('Tab')
        page.locator('#cSave').click()
        expect(page.locator('#cMsg')).to_have_text('Сохранено')
        page.reload()
        expect(grade).to_have_value('9А')
        cell(grid, 1, 1).click()
        dialog = grid.get_by_role('dialog')
        level = dialog.get_by_role('combobox', name='Уровень освоения', exact=True)
        level.click()
        expect(menu(page)).to_be_visible()
        level.press('Escape')
        expect(dialog).to_be_visible()
        level.press('Enter')
        level.press('End')
        level.press('Enter')
        expect(level).to_have_value('3')
        dialog.get_by_role('button', name='Сохранить', exact=True).click()
        expect(cell(grid, 1, 1)).to_have_text('3')
        page.close()


def check_palettes(page, base):
    page.goto(base + '/index.html')
    # На главной настройки уже оформлены радиокнопками. Добавляем поле к настоящей предметной палитре.
    page.evaluate("""() => {
      const field = new Option('Клетка', 'grid');
      const select = document.createElement('select');
      select.id = 'testPalette';
      select.style.cssText = 'position:fixed;bottom:8px;right:8px;z-index:1000';
      select.add(field);
      document.body.append(select);
    }""")
    for theme in ('Светлая', 'Тёмная'):
        page.locator('#lgMenuToggle').click()
        page.locator('#menuFieldSettings').click()
        page.get_by_role('radio', name=theme, exact=True).check()
        page.keyboard.press('Escape')
        accents = set()
        for subject in ('math', 'rus', 'soc', 'eng', 'phys', 'inf'):
            page.locator(f'.subj-btn[data-id="{subject}"]').click()
            field = page.locator('#testPalette')
            field.click()
            row = menu(page).get_by_role('option', selected=True)
            accents.add(row.evaluate("e=>getComputedStyle(e,'::after').borderBottomColor"))
            field.press('Escape')
        assert len(accents) == 6, (theme, accents)


def check_russian(page, base):
    for exam, number in [('oge', 4), ('ege', 8)]:
        page.goto(f'{base}/rus_{exam}.html?n={number}&all=1')
        field = page.locator('#match select').first
        field.click()
        popup = menu(page)
        popup.get_by_role('option', name='3', exact=True).click()
        expect(field).to_have_value('3')
        field.press('ArrowDown')
        field.press('End')
        field.press('Enter')
        expect(field).to_have_value('5' if exam == 'oge' else '9')


def check_groups(page, base):
    page.goto(base + '/works.html')
    # Строки воспроизводят обновления списка учеников и отправку отдельного задания на доску.
    page.evaluate("""() => {
      const field = document.createElement('select');
      field.id = 'testChoose';
      field.style.cssText = 'position:fixed;bottom:2px;right:2px;z-index:2147483640;';
      field.innerHTML = '<option>Все</option><optgroup label="Ученики"><option disabled>Архив</option><option>Анна</option></optgroup>';
      document.body.append(field);
      window.committed = [];
      for (const type of ['input','change']) field.addEventListener(type, () => committed.push(type));
    }""")
    field = page.locator('#testChoose')
    field.click()
    group = menu(page).get_by_role('group', name='Ученики')
    expect(group.get_by_role('option', name='Архив')).to_have_attribute('aria-disabled', 'true')
    assert menu(page).bounding_box()['y'] < field.bounding_box()['y']
    group.get_by_role('option', name='Архив').click(force=True)
    expect(menu(page)).to_be_visible()
    field.evaluate("e=>e.lastElementChild.append(new Option('Борис'))")
    group.get_by_role('option', name='Борис').click()
    expect(field).to_have_value('Борис')
    assert page.evaluate('committed') == ['input', 'change']
    field.click()
    field.evaluate('e=>e.remove()')
    expect(menu(page)).to_have_count(0)


def check_board(page, base):
    page.goto(base + '/boards.html')
    page.evaluate(BOOT_JS)
    page.click('#blCreateDeck')
    page.wait_for_function("() => typeof B !== 'undefined' && B?.kind === 'deck' && boardActive")
    page.click('#dtb-text')
    point = page.evaluate("""() => {
      const r=deckSlideRect(deckCur()), c=boardCv.getBoundingClientRect();
      return [c.x+(r.x+r.w/2-cam.x)*cam.zoom, c.y+(r.y+r.h/2-cam.y)*cam.zoom];
    }""")
    page.mouse.click(*point)
    editor = page.locator('.bx-ed-in')
    editor.evaluate('e=>{ const r=document.createRange(); r.selectNodeContents(e); const s=getSelection(); s.removeAllRanges(); s.addRange(r); }')
    field = page.locator('.bx-bar select[data-bx=font]:visible').first
    field.click()
    popup = menu(page)
    expect(popup.get_by_role('option')).to_have_count(19)
    assert popup.evaluate('e=>e.scrollHeight>e.clientHeight')
    field.press('End')
    assert popup.evaluate('e=>e.scrollTop') > 0
    field.press('Enter')
    assert editor.evaluate('e=>e.innerHTML.includes("Caveat")'), editor.inner_html()
    field.click()
    field.press('r')
    field.press('o')
    field.press('Enter')
    assert editor.evaluate('e=>e.innerHTML.includes("Roboto")'), editor.inner_html()


def main():
    directory = Path(__file__).resolve().parent
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=directory)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        try:
            for engine in os.getenv('MATHH_SELECT_BROWSERS', 'chromium,webkit').split(','):
                with getattr(pw, engine).launch() as browser:
                    ctx = browser.new_context(viewport={'width': 1100, 'height': 820})
                    ctx.route('https://**/*', lambda route: route.abort())
                    page = ctx.new_page()
                    check_settings(page, base)
                    check_palettes(page, base)
                    check_russian(page, base)
                    check_groups(page, base)
                    check_board(page, base)
                    check_cabinet(browser, base)
                    touch = browser.new_context(viewport={'width': 375, 'height': 667}, has_touch=True, is_mobile=True)
                    touch.route('https://**/*', lambda route: route.abort())
                    check_settings(touch.new_page(), base, touch=True)
                    print(engine, '— готово', flush=True)
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
