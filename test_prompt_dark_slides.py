"""Личный выбор бумаги слайдов не меняет материалы и цвет обычной доски."""
from playwright.sync_api import expect, sync_playwright
import test_prompt14_keypad_everywhere as server
from test_prompt84_deck_slides import BOOT_JS
from test_prompt_student_board_themes import Cloud, board_page, new_device, settings


READY = "() => window.MathhThemeProfile?.info().section === 'decks' && boardActive && typeof dtbShowStart === 'function'"
# Читаем пиксели настоящего холста, включая миниатюру, а не только переменные CSS.
PAPER = """([light, thumbs]) => {
    const matches = (cv, x, y) => {
        if (!cv?.width) return false;
        const [r,g,b,a] = cv.getContext('2d').getImageData(x,y,1,1).data;
        return a === 255 && (light ? Math.min(r,g,b)>185 : Math.max(r,g,b)<105);
    };
    const cv = document.getElementById('boardCv'), rect = deckSlideRect(deckCur());
    const x = (rect.x + rect.w * .38 - cam.x) * cam.zoom * cv.width / cv.clientWidth;
    const y = (rect.y + rect.h * .39 - cam.y) * cam.zoom * cv.height / cv.clientHeight;
    return matches(cv,x,y) && (!thumbs || matches(document.querySelector('.deck-thumb canvas'),21,24));
}"""


def choose(page, control, value):
    page.locator(f'#field{control} label:has(input[value="{value}"])').click()
    expect(page.locator(f'#field{control} input[value="{value}"]')).to_be_checked()


def check_deck(browser, phone=False):
    viewport = dict(width=320, height=568) if phone else dict(width=1360, height=900)
    with server.new_ctx(browser, viewport=viewport, is_mobile=phone, has_touch=phone, color_scheme='light') as ctx:
        ctx.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
        page = ctx.new_page()
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(server.BASE + '/boards.html')
        page.evaluate(BOOT_JS)
        page.click('#blCreateDeck')
        page.wait_for_function(READY)
        state = page.evaluate('JSON.stringify(B.objects)')
        settings(page)
        expect(page.locator('.field-dark-settings')).to_have_attribute('open', '')
        choose(page, 'Theme', 'dark')
        page.wait_for_function(PAPER, arg=[False, not phone])
        assert page.evaluate("resolveColor('--pencil')") == '#F2F3F5'
        choose(page, 'DarkSlides', 'light')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.wait_for_function(PAPER, arg=[True, not phone])
        assert page.evaluate("resolveColor('--pencil')") == '#1D1D1F'
        assert page.evaluate("deckLineColor(deckCur())") == '#DCE4F0'
        assert page.evaluate("""() => {
            const dark = {bg:{k:'dark'}}, fill = {bg:{k:'fill', f:'#ffe2ae', c:'#312edf'}};
            return deckPaperColor(dark) === DECK_DARK_PAPER && deckIsDarkBg(dark) &&
                deckPaperColor(fill) === '#ffe2ae' && deckLineColor(fill) === '#312edf' &&
                deckIsDarkBg({bg:{k:'fill', f:'#201b17'}});
        }""")
        assert page.evaluate("""async () => {
            await deckIoEnsure();
            const ctx = ioRenderSlide(deckCur(), [], 640).getContext('2d');
            return [...ctx.getImageData(25,25,1,1).data];
        }""") == [253,252,247,255]
        choose(page, 'DarkBase', 'black')
        assert page.evaluate("themeVar('--bg')") == '#000000'
        colors = []
        for v in ('soft','normal','high'):
            choose(page,'DarkContrast',v)
            colors.append(int(page.evaluate("themeVar('--card').slice(1,3)"),16))
        assert colors[0] < colors[1] < colors[2], colors
        choose(page, 'DarkBase', 'graphite')
        choose(page, 'Accent', 'rus')
        assert page.evaluate("themeVar('--bg')") == '#141519'
        page.locator('.field-accent-picker').evaluate("""e => {
            e.value='#b54981'; e.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        expect(page.locator('html')).to_have_attribute('data-mathh-accent','custom')
        assert page.evaluate("themeVar('--bg')") == '#141519'
        assert page.locator('.field-dark-settings').evaluate("""el =>
            el.scrollWidth <= el.clientWidth + 1 &&
            [...el.querySelectorAll('.field-icon-face')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
        assert page.evaluate("JSON.stringify(B.objects)") == state
        choose(page, 'Theme', 'light')
        assert page.evaluate("themeVar('--bg')") != '#141519'
        choose(page, 'Theme', 'dark')
        page.reload()
        page.evaluate(BOOT_JS)
        page.wait_for_function(READY)
        page.wait_for_function(PAPER, arg=[True, not phone])
        assert page.evaluate("MathhThemeProfile.dark()") == dict(slides='light',base='graphite',contrast='high')
        if not phone:
            page.click('#dtb-show')
            page.wait_for_function("() => dtbShowOn()")
            page.wait_for_function(PAPER, arg=[True,False])
            page.keyboard.press('Escape')
            page.wait_for_function("() => !dtbShowOn()")
        settings(page)
        choose(page, 'DarkSlides', 'theme')
        page.wait_for_function(PAPER, arg=[False, not phone])
        assert not errors, errors
        print(browser.browser_type.name, viewport['width'], 'слайды, перо, экспорт, палитры и перезагрузка прошли')


def check_profile(browser):
    cloud = Cloud()
    with new_device(browser,cloud,server.BASE) as ctx:
        page = board_page(ctx,server.BASE,'free')
        page.evaluate("MathhThemeProfile.write('board',{mode:'dark'})")
        before = page.evaluate("[themeVar('--board-sheet'),resolveColor('--pencil')]")
        page.evaluate("MathhThemeProfile.writeDark('slides','light')")
        assert before == page.evaluate("[themeVar('--board-sheet'),resolveColor('--pencil')]")
        assert cloud.settings['themeProfile']['dark'] == {'slides':'light'}
    with new_device(browser,cloud,server.BASE) as ctx:
        page = board_page(ctx,server.BASE,'extra')
        page.wait_for_function("MathhThemeProfile.dark().slides === 'light'")
        print('Настройка профиля доступна на другой доске и в новом браузере')


if __name__ == '__main__':
    with server.local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                check_deck(browser)
                check_deck(browser, phone=True)
                check_profile(browser)
