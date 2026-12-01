"""Единый вход в оформление тренажёров и доски."""
from os import environ
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

from test_prompt15_works_stage1 import FAKE_SB_JS, handle_db
from test_prompt_rus_board_check import BASE, BOOT_JS, local_server, open_board


def gear(page):
    return page.get_by_role("button", name="Настройки", exact=True)


def open_menu_settings(page):
    expect(page.locator(".field-settings-trigger")).to_have_count(0)
    expect(page.locator("#menuFieldSettings")).to_be_hidden()
    page.locator("#lgMenuToggle").click()
    expect(page.locator("#lgMenuItems #menuFieldSettings")).to_be_visible()
    gear(page).click()
    expect(page.get_by_role("region", name="Настройки")).to_be_visible()
    expect(page.locator("#lgMenuToggle")).to_have_attribute("aria-expanded", "true")
    expect_beside_menu(page)


def expect_beside_menu(page):
    page.wait_for_function("""() => {
        const panel = document.querySelector('.field-settings-from-menu').getBoundingClientRect();
        const menu = document.querySelector('.lg-menu-glass').getBoundingClientRect();
        return panel.width > 0 && panel.left >= 0 && Math.abs(menu.left - panel.right - 12) < 1.5
            && Math.abs(panel.top - menu.top) < 1.5 && panel.bottom <= innerHeight;
    }""")


def close_menu_settings(page):
    page.keyboard.press("Escape")
    expect(gear(page)).to_be_focused()
    expect(page.locator("#lgMenuToggle")).to_have_attribute("aria-expanded", "true")
    page.keyboard.press("Escape")
    expect(page.locator("#lgMenuToggle")).to_be_focused()
    expect(page.locator("#lgMenuToggle")).to_have_attribute("aria-expanded", "false")


def check_position(page):
    button = gear(page)
    expect(button).to_be_visible()
    expect(button).to_have_class(re.compile(r"\bfield-settings-trigger\b"))
    button.click(trial=True)
    rect = button.bounding_box()
    right = page.evaluate("innerWidth") - rect["x"] - rect["width"]
    coordinates = (rect["y"], right, rect["width"], rect["height"])
    assert tuple(round(value, 1) for value in coordinates) == (12, 16, 40, 40), (page.url, rect)
    assert button.evaluate("(button) => getComputedStyle(button, '::after').maskImage.includes('svg')"), page.url


def shot(page, name):
    folder = environ.get("MATHH_SETTINGS_QA_DIR")
    if folder:
        Path(folder).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(folder) / f"{name}.png")


def check_trainers(context):
    page = context.new_page()
    page.set_viewport_size({"width": 1280, "height": 800})
    page.goto(f"{BASE}/oge7.html")
    check_position(page)
    page.locator(".mode-card").nth(2).click()
    check_position(page)
    gear(page).press("Enter")
    theme = page.get_by_label("Тема", exact=True)
    background = page.get_by_label("Фон страницы", exact=True)
    expect(theme).to_be_focused()
    assert background.locator("option").evaluate_all("(options) => options.map(option => option.value)") == [
        "auto", "none", "grid", "big", "dots", "lines"
    ]
    shot(page, "trainer-desktop")
    theme.select_option("dark")
    canvas_has_grid = """() => {
      const canvas = document.getElementById('boardCanvasBg');
      return canvas.getContext('2d').getImageData(0, 0, 60, 60).data
        .some((value, index) => index % 4 === 3 && value > 0);
    }"""
    page.wait_for_function(canvas_has_grid)
    background.select_option("dots")
    page.wait_for_function(f"() => !({canvas_has_grid})()")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(page.locator("html")).to_have_attribute("data-bg", "dots")
    page.keyboard.press("Escape")
    expect(gear(page)).to_be_focused()
    expect(background).to_be_hidden()
    page.reload()
    gear(page).click()
    expect(theme).to_have_value("dark")
    expect(background).to_have_value("dots")

    narrow = context.new_page()
    narrow.set_viewport_size({"width": 320, "height": 568})
    narrow.goto(f"{BASE}/rus_oge.html?n=5")
    check_position(narrow)
    gear(narrow).click()
    panel = narrow.get_by_role("region", name="Настройки")
    expect(panel).to_be_visible()
    bounds = panel.bounding_box()
    assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= 320, bounds
    shot(narrow, "trainer-narrow")
    narrow.get_by_label("Тема", exact=True).select_option("system")
    narrow.emulate_media(color_scheme="light")
    expect(narrow.locator("html")).to_have_attribute("data-theme", "light")
    assert narrow.evaluate("localStorage.getItem('theme')") is None
    expect(theme).to_have_value("system")
    narrow.get_by_label("Фон страницы", exact=True).select_option("lines")
    expect(background).to_have_value("lines")
    expect(page.locator("html")).to_have_attribute("data-bg", "lines")
    narrow.mouse.click(2, 220)
    expect(panel).to_be_hidden()

    # Все обычные тренажёры подключены через тот же модуль, включая 3D.
    root = Path(__file__).resolve().parent
    pages = sorted(html.name for html in root.glob("*.html") if 'src="bg-style.js"' in html.read_text(encoding="utf8"))
    numbered = {"rus_ege.html": "?n=1", "rus_oge.html": "?n=5"}
    for html in pages:
        if html not in {"index.html", "work.html"}:
            page.goto(f"{BASE}/{html}{numbered.get(html, '')}", wait_until="domcontentloaded")
            check_position(page)
    page.goto(f"{BASE}/addition.html?card=1")
    expect(page.locator(".field-settings-trigger")).to_have_count(0)
    page.goto(f"{BASE}/tire3d.html?embed=1")
    expect(page.locator(".field-settings-trigger")).to_have_count(0)


def expect_home_surface(home, panel):
    # Фон панели должен следовать той же теме, что и полоса предметов рядом.
    surface = """el => {
        const style = getComputedStyle(el);
        return [style.backgroundColor, style.backdropFilter || style.webkitBackdropFilter];
    }"""
    assert panel.evaluate(surface) == home.locator("#subjBar").evaluate(surface)


def check_accent(home, panel):
    colors = panel.get_by_role("radiogroup", name="Цвет оформления")
    reset = panel.get_by_role("button", name="Вернуть цвет по предмету")
    expect(colors.get_by_role("radio")).to_have_count(7)
    expect(reset).to_be_disabled()
    for subject in ("Математика", "Информатика", "Физика", "Русский", "Обществознание", "Английский"):
        radio = colors.get_by_role("radio", name=subject, exact=True)
        radio.check()
        expect(radio).to_be_checked()
        expect(colors.locator("..").locator(".field-choice-name")).to_have_text(subject)
    custom = colors.get_by_role("radio", name="Свой цвет")
    picker = panel.get_by_label("Выбрать свой оттенок")
    custom.click()
    picker.fill("#852f73")
    expect(custom).to_be_checked()
    assert home.evaluate("MathhAccent.get()") == {"id": "custom", "color": "#852f73"}
    home.reload()
    open_menu_settings(home)
    expect(custom).to_be_checked()
    expect(picker).to_have_value("#852f73")
    colors.get_by_role("radio", name="Математика").check()
    custom.click()
    expect(picker).to_have_value("#852f73")
    reset.click()
    expect(colors.locator("input:checked")).to_have_count(0)
    expect(colors.locator("..").locator(".field-choice-name")).to_have_text("По предмету")
    expect(reset).to_be_disabled()


def check_home(context):
    home = context.new_page()
    home.goto(f"{BASE}/index.html")
    open_menu_settings(home)
    panel = home.get_by_role("region", name="Настройки")
    expect(panel.get_by_role("combobox")).to_have_count(0)
    expect(panel.get_by_role("radiogroup")).to_have_count(4)
    expect(panel.get_by_role("radio")).to_have_count(18)
    theme = panel.get_by_role("radiogroup", name="Тема")
    expect(theme.get_by_role("radio", name="Как в системе")).to_be_focused()
    home.keyboard.press("ArrowRight")
    expect(theme.get_by_role("radio", name="Светлая")).to_be_checked()
    expect_home_surface(home, panel)
    theme.get_by_role("radio", name="Тёмная").check()
    expect(home.locator("html")).to_have_attribute("data-theme", "dark")
    expect_home_surface(home, panel)
    expect(theme.locator("..").locator(".field-choice-name")).to_have_text("Тёмная")

    check_accent(home, panel)

    background = panel.get_by_role("radiogroup", name="Фон страницы")
    for title, effective in [("Чистый", "none"), ("Клетка", "grid"), ("Крупная клетка", "big"),
                             ("Точки", "dots"), ("Линейка", "lines"), ("По предмету", "grid")]:
        background.get_by_role("radio", name=title, exact=True).check()
        expect(home.locator("html")).to_have_attribute("data-bg", effective)
        expect(background.locator("..").locator(".field-choice-name")).to_have_text(title)
    background.get_by_role("radio", name="Точки").check()
    panel.get_by_role("radio", name="Максимум").check()
    home.reload()
    open_menu_settings(home)
    for title in ("Тёмная", "Точки", "Максимум"):
        expect(panel.get_by_role("radio", name=title)).to_be_checked()

    peer = context.new_page()
    peer.goto(f"{BASE}/index.html")
    open_menu_settings(peer)
    for title in ("Как в системе", "Линейка", "Обычные"):
        peer.get_by_role("radio", name=title, exact=True).check()
        expect(panel.get_by_role("radio", name=title, exact=True)).to_be_checked()
    home.emulate_media(color_scheme="light")
    expect(home.locator("html")).to_have_attribute("data-theme", "light")
    home.emulate_media(color_scheme="dark")
    expect(home.locator("html")).to_have_attribute("data-theme", "dark")
    for width in (390, 320):
        home.set_viewport_size({"width": width, "height": 568})
        expect_beside_menu(home)
        heading = panel.get_by_role("heading", name="Настройки")
        visible_brand = heading.screenshot()
        brand = home.locator("#homeBrand")
        brand.evaluate("el => el.style.visibility = 'hidden'")
        assert heading.screenshot() == visible_brand, "Логотип просвечивает под заголовком настроек"
        brand.evaluate("el => el.style.removeProperty('visibility')")
        bounds = panel.bounding_box()
        assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
        for radio in panel.get_by_role("radio").all():
            size = radio.bounding_box()
            assert size["width"] >= 44 and size["height"] >= 44, size
    close_menu_settings(home)
    peer.close()
    home.close()


def expect_paper(page, color):
    rgb = bytes.fromhex(color.lstrip("#"))
    page.wait_for_function("""([r, g, b]) => {
      const pixels = document.getElementById('boardCv').getContext('2d').getImageData(120, 140, 20, 20).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b && pixels[i + 3] === 255) return true;
      }
      return false;
    }""", arg=list(rgb))


def check_board(context):
    stub = FAKE_SB_JS.replace("https://fakesb.test/db", "/test-settings-db")
    context.route("**/test-settings-db", handle_db)
    context.route("**/supabase-js.umd.js", lambda route: route.fulfill(content_type="application/javascript", body=stub))
    home = context.new_page()
    home.set_viewport_size({"width": 320, "height": 568})
    home.goto(f"{BASE}/index.html")
    open_menu_settings(home)
    expect(home.get_by_label("Фон страницы", exact=True)).to_be_visible()
    expect(home.get_by_label("Тема", exact=True)).to_be_visible()
    fx = home.get_by_label("Эффекты", exact=True)
    expect(fx.get_by_role("radio", name="Обычные")).to_be_checked()
    fx.get_by_role("radio", name="Максимум").check()
    expect(home.locator("html")).to_have_attribute("data-fx", "full")
    shot(home, "home-narrow")
    close_menu_settings(home)

    page, errors = open_board(context)
    page.evaluate("backToList()")
    open_menu_settings(page)
    expect(page.get_by_role("radiogroup", name="Цвет оформления")).to_have_count(0)
    expect(page.get_by_label("Цвет холста", exact=True)).to_be_hidden()
    expect(page.locator("#cellPlus")).to_be_hidden()
    expect(page.get_by_label("Эффекты", exact=True)).to_have_value("full")
    page.get_by_label("Эффекты", exact=True).select_option("lite")
    expect(home.locator("html")).not_to_have_attribute("data-fx", "full")
    home.reload()
    open_menu_settings(home)
    expect(fx.get_by_role("radio", name="Обычные")).to_be_checked()
    home.close()
    close_menu_settings(page)
    page.evaluate("window.openBoard('bA')")
    page.wait_for_function("document.documentElement.classList.contains('bd-workspace')")
    open_menu_settings(page)
    theme = page.get_by_label("Тема", exact=True)
    paper = page.get_by_role("radiogroup", name="Цвет холста")
    light = paper.get_by_role("radio", name="Светлый")
    dark = paper.get_by_role("radio", name="Тёмный")
    auto = paper.get_by_role("radio", name="По теме")
    custom = paper.get_by_role("radio", name="Свой цвет")
    picker = page.get_by_label("Выбрать цвет холста")
    expect(auto).to_be_checked()
    theme.select_option("light")
    expect_paper(page, "#fdfcf7")
    theme.select_option("dark")
    expect_paper(page, "#151a2c")
    light.check()
    expect_paper(page, "#fdfcf7")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#1d1d1f"
    shot(page, "board-dark-ui-light-paper")
    theme.select_option("light")
    expect_paper(page, "#fdfcf7")
    dark.check()
    expect_paper(page, "#151a2c")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#f2f3f5"
    assert page.evaluate("resolveColor('#ec4152')") == "#ec4152"
    theme.select_option("dark")
    expect_paper(page, "#151a2c")
    custom.click()
    expect(custom).to_be_checked()
    picker.fill("#102040")
    expect_paper(page, "#102040")
    picker.fill("#d2ebdf")
    expect_paper(page, "#d2ebdf")
    theme.select_option("light")
    expect_paper(page, "#d2ebdf")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#1d1d1f"
    auto.check()
    expect_paper(page, "#fdfcf7")
    custom.click()
    expect_paper(page, "#d2ebdf")
    initial = int(page.locator("#cellVal").inner_text())
    page.locator("#cellPlus").click()
    expect(page.locator("#cellVal")).to_have_text(str(initial + 4))
    shot(page, "board-desktop")
    page.keyboard.press("Escape")
    page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("window.getDB().boards.length > 0")
    page.evaluate("window.openBoard('bA')")
    open_menu_settings(page)
    expect(custom).to_be_checked()
    expect(picker).to_have_value("#d2ebdf")
    expect_paper(page, "#d2ebdf")
    theme.select_option("dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect_paper(page, "#d2ebdf")
    peer = context.new_page()
    peer.goto(f"{BASE}/boards.html")
    peer.evaluate("localStorage.setItem('boards:paper', 'warm')")
    expect(picker).to_have_value("#2b231e")
    expect_paper(page, "#2b231e")
    assert peer.evaluate("localStorage.getItem('boards:paper')") == "#2b231e"
    peer.close()
    light.check()
    close_menu_settings(page)
    for width in (390, 320):
        page.set_viewport_size({"width": width, "height": 568})
        for selector in ("#lgMenuToggle", "#bdBack", "#bdBasketBtn", "#bdTrainersToggle", "#bdShareBtn", ".bd-topbar .rl-trigger"):
            page.locator(selector).click(trial=True)
        page.locator("#lgMenuToggle").click()
        page.locator(".lg-menu .ts-share-btn").click()
        sharing = page.locator(".ts-share-pop").bounding_box()
        assert sharing and sharing["x"] >= 0 and sharing["x"] + sharing["width"] <= width, sharing
        gear(page).click()
        expect(page.locator(".ts-share-pop")).to_be_hidden()
        expect(paper).to_be_visible()
        expect_beside_menu(page)
        for choice in paper.get_by_role("radio").all():
            choice.click(trial=True)
            box = choice.bounding_box()
            assert box["width"] >= 44 and box["height"] >= 44, box
        shot(page, f"board-narrow-{width}")
        close_menu_settings(page)
    assert not errors, errors


def run():
    with local_server(), sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for check in (check_home, check_board, check_trainers):
            context = browser.new_context(color_scheme="light")
            context.route("https://**/*", lambda route: route.abort())
            check(context)
            context.close()
            print(f"{check.__name__}: прошло")
        print("Настройки тренажёров и доски проверены.")


if __name__ == "__main__":
    run()
