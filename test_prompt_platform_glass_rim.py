"""Кромка реальных окон досок, презентаций, работ и тренажёров."""
import json
import re

from playwright.sync_api import expect, sync_playwright

import test_prompt_cabinet_schedule as cabinet
from test_prompt84_deck_slides import BOOT_JS
from test_prompt_experimental_planner_focus import seed
from test_prompt_home_sign_in import mock_cloud, site


def expect_rim(window):
    expect(window).to_be_visible()
    expect(window).to_have_css('outline-style', 'solid')
    expect(window).to_have_css('outline-width', '1px')
    expect(window).to_have_css('outline-offset', '-2px')
    assert window.evaluate("el => getComputedStyle(el).outlineColor !== 'rgba(0, 0, 0, 0)'")


def check_boards(page, base):
    page.goto(base + '/boards.html')
    page.evaluate(BOOT_JS)
    page.locator('#blSortBtn').click()
    expect_rim(page.locator('#blSortPop'))
    page.locator('#blSortBtn').click()
    page.locator('#blCreateBoard').click()
    expect_rim(page.locator('#bdDock'))
    page.goto(base + '/boards.html')
    page.evaluate(BOOT_JS)
    page.locator('#blCreateDeck').click()
    expect_rim(page.locator('#deckStrip'))
    page.locator('#deckSlideBtn').click()
    templates = page.get_by_role('menuitem', name='Шаблоны, формат и подложка…')
    expect_rim(page.get_by_role('menu').filter(has=templates))
    templates.click()
    expect_rim(page.locator('#deckSlidePop'))


def check_pages(page, base):
    page.goto(base + '/works.html?demo=1')
    expect_rim(page.locator('.panel:visible').first)
    page.goto(base + '/oge10.html')
    page.get_by_role('button', name=re.compile(r'^Тип 1(?: |$)')).click()
    expect_rim(page.locator('.panel:visible').first)
    page.locator('.trainer-tools-toggle').click()
    page.locator('#themeToggle').click()
    panel = page.locator('#trainerFieldSettings')
    expect_rim(panel)
    page.keyboard.press('Escape')
    expect(panel).to_be_hidden()


def check_cabinet(browser, base, theme, width):
    seed()
    user = {'id': cabinet.TEACHER['id'], 'email': 'preview@example.test',
            'app_metadata': {'mathh_role': 'teacher'}}
    with cabinet.new_context(browser, viewport={'width': width, 'height': 850}, reduced_motion='reduce') as context:
        context.add_init_script("""localStorage.setItem('__fakesb_session', %s);
            localStorage.setItem('theme', %s);""" % (json.dumps(json.dumps({'user': user})), json.dumps(theme)))
        calendar = context.new_page()
        calendar.set_default_timeout(10000)
        calendar.goto(base + '/cabinet.html?view=new#/today')
        calendar.locator('.day-calendar-trigger').click()
        expect_rim(calendar.locator('dialog.day-calendar'))
        calendar.close()

        page = context.new_page()
        page.set_default_timeout(10000)
        page.goto(base + '/cabinet.html?view=new#/planner')
        page.get_by_role('button', name='Строки', exact=True).click()
        page.locator('.ex-scene-toggle').press('Enter')
        expect_rim(page.locator('#exAppearance'))
        page.locator('#homeGlassSlider').fill('65')
        page.keyboard.press('Escape')
        page.locator('.rw-p .nm:visible').first.click()
        expect_rim(page.locator('.sc-scard'))
        expect_rim(page.locator('.cab-window-tray'))


def check(browser, base):
    for theme, width in (('dark', 1360), ('light', 390)):
        with browser.new_context(viewport={'width': width, 'height': 850}, reduced_motion='reduce') as context:
            mock_cloud(context)
            context.add_init_script(f"localStorage.setItem('theme', '{theme}'); localStorage.setItem('mathh-fx','lite');")
            page = context.new_page()
            page.set_default_timeout(10000)
            check_pages(page, base)
            if width > 1000:
                check_boards(page, base)
        check_cabinet(browser, base, theme, width)
        print(browser.browser_type.name, theme, width, '— кромки проверены')


if __name__ == '__main__':
    with site() as base, sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                check(browser, base)
    print('Готово')
