"""Личный цвет проходит с главной в тренажёр и преподавательские инструменты."""
import os

from playwright.sync_api import expect, sync_playwright

from test_prompt84_deck_slides import BOOT_JS
from test_prompt_field_settings import close_menu_settings, open_menu_settings
from test_prompt_home_sign_in import mock_cloud, site


def check_color(page, selector, prop, dominant):
    # Проверяем отрисованный цвет элемента, включая color-mix и оттенки для тёмной темы.
    page.wait_for_function("""([selector, prop, channel]) => {
        const el = document.querySelector(selector);
        if (!el || !el.getClientRects().length) return false;
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = getComputedStyle(el)[prop];
        ctx.fillRect(0, 0, 1, 1);
        const rgb = ctx.getImageData(0, 0, 1, 1).data;
        return rgb[channel] > rgb[(channel+1)%3] + 8 && rgb[channel] > rgb[(channel+2)%3] + 8;
    }""", arg=[selector, prop, dominant], timeout=6000)


def test_route(browser, base, theme, width):
    context = browser.new_context(color_scheme=theme, reduced_motion='reduce',
                                  viewport={'width': width, 'height': 850})
    try:
        mock_cloud(context)
        home = context.new_page()
        home.goto(base + '/index.html')
        open_menu_settings(home)
        home.locator("#fieldThemeScope").select_option("home")
        accent = home.get_by_role('radiogroup', name='Цвет оформления')
        accent.get_by_role('radio', name='Обществознание').check()
        close_menu_settings(home)
        home.locator('#subjBar button[data-id="math"]').click()
        home.locator('#subTabs button[data-id="oge"]').click()
        check_color(home, '#homeAccountBtn', 'backgroundColor', 1)
        home.locator('#topics a[href="oge10.html"]').click()
        check_color(home, '#modesGrid .mode-card.random', 'borderTopColor', 1)
        home.go_back()
        check_color(home, '#homeAccountBtn', 'backgroundColor', 1)

        # У отдельной вкладки уже открыт тренажёр другого предмета.
        peer = context.new_page()
        peer.goto(base + '/rus_oge.html?n=2')
        check_color(peer, '.exam-nav-text, #homeBtn', 'color', 1)
        open_menu_settings(home)
        home.locator("#fieldThemeScope").select_option("home")
        home.get_by_label('Выбрать свой оттенок').fill('#832abf')
        check_color(peer, '.exam-nav-text, #homeBtn', 'color', 1)
        fresh = context.new_page()
        fresh.goto(base + '/rus_oge.html?n=2')
        fresh.wait_for_function("() => window.MathhAccent?.get()?.color === '#832abf'")
        close_menu_settings(home)
        check_color(peer, '.exam-nav-text, #homeBtn', 'color', 1)
        peer.reload()
        check_color(peer, '.exam-nav-text, #homeBtn', 'color', 1)

        for file in ('works.html', 'cabinet.html'):
            peer.goto(base + '/' + file)
            if file == 'works.html':
                check_color(peer, '#auGo', 'backgroundColor', 2)
            else:
                expect(peer.locator('html')).not_to_have_attribute('data-mathh-accent', 'custom')

        home.locator('a.boards-toggle').click()
        home.wait_for_url('**/boards.html*')
        # В изолированном контексте открываем локальную доску и презентацию без облачной записи.
        home.evaluate(BOOT_JS)
        check_color(home, '#blCreateBoard', 'backgroundColor', 2)
        home.locator('#blCreateBoard').click()
        check_color(home, '#bdBack', 'color', 2)
        home.locator('#bdBack').click()
        home.locator('#blCreateDeck').click()
        home.locator('#deckModeEdit').click()
        check_color(home, '#deckModeEdit', 'color', 2)

        home.goto(base + '/index.html?subject=math')
        open_menu_settings(home)
        home.locator('#fieldThemeScope').select_option('home')
        home.get_by_role('button', name='Вернуть цвет по предмету').click()
        fresh.wait_for_function("() => window.MathhAccent?.get()?.color === '#832abf'")
        close_menu_settings(home)
        check_color(home, '#homeAccountBtn', 'backgroundColor', 2)
        home.locator('#subjBar button[data-id="soc"]').click()
        check_color(home, '#homeAccountBtn', 'backgroundColor', 1)
    finally:
        context.close()


if __name__ == '__main__':
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.environ.get('MATHH_BROWSER', 'chromium')).launch()
        try:
            for theme, width in [('light', 1400), ('dark', 390)]:
                test_route(browser, base, theme, width)
        finally:
            browser.close()
    print('Готово: палитра на главной, в тренажёрах, работах, кабинете, на доске и в презентации.')
