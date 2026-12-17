"""Единый вход в оформление тренажёров и доски."""
from io import BytesIO
from os import environ
from pathlib import Path
import re

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

from test_prompt15_works_stage1 import FAKE_SB_JS, handle_db
from test_prompt_rus_board_check import BASE, BOOT_JS, local_server, open_board


def gear(page):
    return page.get_by_role("button", name="Настройки", exact=True)


def trainer_tools(page):
    return page.get_by_role("button", name="Инструменты тренажёра")


def open_trainer_settings(page):
    toggle = trainer_tools(page)
    if toggle.get_attribute("aria-expanded") == "false":
        toggle.click()
    gear(page).click()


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


def check_trainer_position(page):
    button = trainer_tools(page)
    expect(button).to_be_visible()
    button.click(trial=True)
    rect = button.bounding_box()
    right = page.evaluate("innerWidth") - rect["x"] - rect["width"]
    coordinates = (rect["y"], right, rect["width"], rect["height"])
    size = 44 if page.evaluate("matchMedia('(pointer: coarse)').matches") else 40
    assert tuple(round(value, 1) for value in coordinates) == (16, 16, size, size), (page.url, rect)


def check_gear_center(page):
    button = gear(page)
    image = Image.open(BytesIO(button.screenshot())).convert("RGB")
    # Разница двух снимков выделяет только нарисованную шестерёнку в любой теме.
    style = page.add_style_tag(content="button.field-settings-trigger::after { visibility: hidden }")
    try:
        empty = Image.open(BytesIO(button.screenshot())).convert("RGB")
    finally:
        style.evaluate("style => style.remove()")
    bounds = ImageChops.difference(image, empty).getbbox()
    assert bounds, page.url
    left, top, right, bottom = bounds
    assert abs(left + right - image.width) <= 1 and abs(top + bottom - image.height) <= 1, (page.url, bounds)


def check_toolbar_alignment(context):
    page = context.new_page()
    for width in (375, 1024):
        page.set_viewport_size({"width": width, "height": 750})
        page.goto(f"{BASE}/oge6.html")
        check_trainer_position(page)
        toggle = trainer_tools(page)
        for selector in ("#themeToggle", ".ln-btn", ".ts-share-btn", "#boardVisibilityToggle", "#focusToggle"):
            expect(page.locator(selector)).to_be_hidden()
        for scheme in ("dark", "light"):
            page.emulate_media(color_scheme=scheme)
            expect(page.locator("html")).to_have_attribute("data-theme", scheme)
            expect(toggle).to_be_visible()

        for name, neighbor in (("works", ".workspace-home"), ("work", ".workspace-home"), ("deck-guide", ".top .workspace-home")):
            page.goto(f"{BASE}/{name}.html")
            button = gear(page)
            expect(button).to_be_visible()
            rect = button.bounding_box()
            other = page.locator(neighbor).bounding_box()
            assert rect["y"] + rect["height"]/2 == other["y"] + other["height"]/2, (name, rect, other)
            check_gear_center(page)

        page.goto(f"{BASE}/tire3d.html")
        check_trainer_position(page)
        toggle = trainer_tools(page).bounding_box()
        add = page.locator("#addBoard").bounding_box()
        assert add["x"] + add["width"] <= toggle["x"] or add["y"] >= toggle["y"] + toggle["height"], (add, toggle)
    page.close()


def shot(page, name):
    folder = environ.get("MATHH_SETTINGS_QA_DIR")
    if folder:
        Path(folder).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(folder) / f"{name}.png")


def check_scroll_frame(scroller):
    # Во время открытия панель движется. Обе границы измеряем в одном кадре.
    top, right, bottom = scroller.evaluate("""el => {
        const area = el.getBoundingClientRect();
        const frame = el.parentElement.getBoundingClientRect();
        return [area.top - frame.top, frame.right - area.right, frame.bottom - area.bottom];
    }""")
    assert 15 <= round(top) <= 19, top
    assert 3 <= round(right) <= 7, right
    assert bottom >= 8, bottom
    assert scroller.evaluate("el => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth")
    assert scroller.evaluate("""el => {
        const style = pseudo => getComputedStyle(el, '::-webkit-scrollbar' + pseudo);
        const width = parseFloat(style('').width);
        return width > 0 && width <= 6 && style('-track').backgroundColor === 'rgba(0, 0, 0, 0)';
    }""")


def thumb_color(scroller):
    return scroller.evaluate("el => getComputedStyle(el, '::-webkit-scrollbar-thumb').backgroundColor")


def check_trainers(context):
    page = context.new_page()
    page.set_viewport_size({"width": 1280, "height": 800})
    page.goto(f"{BASE}/oge7.html")
    check_trainer_position(page)
    page.locator(".mode-card").nth(2).click()
    check_trainer_position(page)
    trainer_tools(page).press("Enter")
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
    expect(trainer_tools(page)).to_have_attribute("aria-expanded", "true")
    gear(page).click()
    expect(theme).to_have_value("dark")
    expect(background).to_have_value("dots")

    narrow = context.new_page()
    narrow.set_viewport_size({"width": 320, "height": 568})
    narrow.goto(f"{BASE}/rus_oge.html?n=5")
    check_trainer_position(narrow)
    open_trainer_settings(narrow)
    panel = narrow.get_by_role("region", name="Настройки")
    expect(panel).to_be_visible()
    bounds = panel.bounding_box()
    assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= 320, bounds
    shot(narrow, "trainer-narrow")
    narrow.get_by_label("Тема", exact=True).select_option("system")
    narrow.emulate_media(color_scheme="light")
    expect(narrow.locator("html")).to_have_attribute("data-theme", "light")
    narrow.wait_for_function("() => localStorage.getItem('theme') === null")
    expect(theme).to_have_value("dark")
    narrow.get_by_label("Фон страницы", exact=True).select_option("lines")
    expect(background).to_have_value("dots")
    expect(page.locator("html")).to_have_attribute("data-bg", "dots")
    narrow.mouse.click(2, 220)
    expect(panel).to_be_hidden()

    # Все обычные тренажёры подключены через тот же модуль, включая 3D.
    root = Path(__file__).resolve().parent
    pages = []
    for html in sorted(root.glob("*.html")):
        source = html.read_text(encoding="utf8")
        if 'id="themeToggle"' in source and 'src="bg-style.js"' in source:
            pages.append(html.name)
    numbered = {"rus_ege.html": "?n=1", "rus_oge.html": "?n=5"}
    for html in pages:
        if html not in {"index.html", "work.html", "boards.html", "boards-panel.html", "cabinet.html"}:
            page.goto(f"{BASE}/{html}{numbered.get(html, '')}", wait_until="domcontentloaded")
            check_trainer_position(page)
    page.goto(f"{BASE}/addition.html?card=1")
    expect(trainer_tools(page)).to_have_count(0)
    page.goto(f"{BASE}/tire3d.html?embed=1")
    expect(trainer_tools(page)).to_have_count(0)
    page.close()
    narrow.close()


def check_trainer_tools(context):
    page = context.new_page()
    html = page.locator("html")
    toggle = trainer_tools(page)
    items = page.locator("#trainerToolsItems")
    for width in (1280, 390, 320):
        page.set_viewport_size({"width": width, "height": 740})
        page.goto(f"{BASE}/oge7.html")
        page.locator(".mode-card").nth(2).click()
        expect(toggle).to_have_attribute("aria-expanded", "false")
        expect(items).to_be_hidden()
        book = page.get_by_role("button", name="Справочные материалы", exact=True)
        book.click()
        expect(page.get_by_role("dialog", name="Справочные материалы")).to_be_visible()
        page.get_by_role("button", name="Закрыть справочные материалы").click()
        toggle.click()
        expect(items.get_by_role("button")).to_have_count(5)
        expect(items.locator(".trainer-tools-label")).to_have_text([
            "Конспект", "Совместный доступ", "Режим доски", "Увеличить рабочую область", "Настройки"
        ])
        assert items.bounding_box()["x"] >= 0
        board = items.get_by_role("button", name="Режим доски")
        board.click()
        expect(html).to_have_attribute("data-board", "on")
        expect(board).to_have_attribute("aria-pressed", "true")
        board.click()
        expect(html).to_have_attribute("data-board", "off")
        focus = items.get_by_role("button", name="Увеличить рабочую область")
        focus.click()
        expect(html).to_have_attribute("data-focus", "on")
        expect(focus).to_have_attribute("aria-pressed", "true")
        focus.click()
        expect(html).to_have_attribute("data-focus", "off")
        items.get_by_role("button", name="Совместный доступ").click()
        expect(page.get_by_role("region", name="Совместный доступ")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator(".ts-share-pop")).to_be_hidden()
        items.get_by_role("button", name="Конспект").click()
        expect(page.locator("#lnPop")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("#lnPop")).to_be_hidden()
        open_trainer_settings(page)
        expect(page.get_by_role("region", name="Настройки")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("region", name="Настройки")).to_be_hidden()
        expect(book).to_be_visible()

        page.emulate_media(color_scheme="dark")
        expect(html).to_have_attribute("data-theme", "dark")
        open_trainer_settings(page)
        page.locator('#fieldAccent label:has(input[value="rus"])').click()
        expect(html).to_have_attribute("data-mathh-accent", "rus")
        page.locator(".field-accent-picker").evaluate("""picker => {
            picker.value = '#bf3463';
            picker.dispatchEvent(new Event('change', {bubbles: true}));
        }""")
        expect(html).to_have_attribute("data-mathh-accent", "custom")
        page.get_by_role("button", name="Вернуть цвет по предмету").click()
        expect(html).not_to_have_attribute("data-mathh-accent")
        page.keyboard.press("Escape")
        shot(page, f"trainer-tools-{width}-dark")
        page.emulate_media(color_scheme="light")
        expect(html).to_have_attribute("data-theme", "light")
        shot(page, f"trainer-tools-{width}-light")

        old_type = page.evaluate("tsGetState().curMode")
        page.locator("#nextTypeBtn").click()
        page.wait_for_function("old => tsGetState().curMode !== old", arg=old_type)
        expect(toggle).to_have_attribute("aria-expanded", "true")
        page.locator("#backBtn").click()
        page.locator(".mode-card").nth(2).click()
        expect(toggle).to_have_attribute("aria-expanded", "true")
        page.locator("#examNextBtn").click()
        page.wait_for_url("**/oge8.html*")
        expect(toggle).to_have_attribute("aria-expanded", "true")
        other_tab = context.new_page()
        other_tab.goto(f"{BASE}/oge7.html")
        expect(trainer_tools(other_tab)).to_have_attribute("aria-expanded", "false")
        other_tab.close()
        toggle.click()
        page.locator("#examNextBtn").click()
        page.wait_for_url("**/oge9.html*")
        expect(toggle).to_have_attribute("aria-expanded", "false")
        page.go_back()
        expect(toggle).to_have_attribute("aria-expanded", "false")
    page.close()


def check_trainer_motion(context):
    page = context.new_page()
    page.set_default_timeout(8000)
    toggle = trainer_tools(page)
    items = page.locator("#trainerToolsItems")
    panel = page.locator("#trainerFieldSettings")
    for width in (1280, 390):
        page.set_viewport_size({"width": width, "height": 740})
        page.goto(f"{BASE}/oge7.html")
        if page.locator("#backBtn").is_visible():
            page.locator("#backBtn").click()
        page.locator(".mode-card").nth(2).click()
        expect(toggle).to_have_attribute("aria-expanded", "false")
        start = toggle.evaluate("""button => {
            button.click();
            const list = document.getElementById(button.getAttribute('aria-controls'));
            return list.getAnimations()[0].effect.getKeyframes()[0];
        }""")
        assert float(start["transform"].removeprefix("translateY(").removesuffix("px)")) < 0
        assert "100%" in start["clipPath"]
        expect(gear(page)).to_be_visible()
        assert gear(page).evaluate("""button => {
            button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
            return document.getElementById(button.getAttribute('aria-controls')).getAnimations().length;
        }""") == 1
        expect(panel).to_be_visible()
        page.mouse.click(4, 220)
        expect(toggle).to_have_attribute("aria-expanded", "false")
        expect(items).to_be_hidden()
        expect(panel).to_be_hidden()

        for label, popup in (("Совместный доступ", ".ts-share-pop"), ("Конспект", "#lnPop")):
            toggle.click()
            items.get_by_role("button", name=label).click()
            expect(page.locator(popup)).to_be_visible()
            page.mouse.click(4, 220)
            expect(items).to_be_hidden()
            expect(page.locator(popup)).to_be_hidden()

        toggle.evaluate("button => { button.click(); button.click(); button.click(); }")
        expect(toggle).to_have_attribute("aria-expanded", "true")
        gear(page).click(trial=True)
        page.mouse.click(4, 220)
        expect(items).to_be_hidden()

    # У русских тренажёров нет session-share.js, но настройки тоже анимируются.
    page.goto(f"{BASE}/rus_oge.html?n=5")
    toggle.click()
    assert gear(page).evaluate("""button => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        return document.getElementById('trainerFieldSettings').getAnimations().length;
    }""") == 1
    page.mouse.click(4, 220)
    expect(items).to_be_hidden()
    expect(panel).to_be_hidden()

    page.emulate_media(reduced_motion="reduce")
    assert toggle.evaluate("""button => {
        button.click();
        return document.getElementById('trainerToolsItems').getAnimations().length;
    }""") == 0
    assert gear(page).evaluate("""button => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        return document.getElementById('trainerFieldSettings').getAnimations().length;
    }""") == 0
    page.mouse.click(4, 220)
    expect(items).to_be_hidden()
    expect(panel).to_be_hidden()
    page.close()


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


def check_home_pattern_contrast(home, panel):
    contrast = panel.get_by_role("radiogroup", name="Контраст узора")
    background = panel.get_by_role("radiogroup", name="Фон страницы")
    low, medium, high = [contrast.get_by_role("radio", name=title) for title in
                         ("Низкий", "Средний", "Выраженный")]
    expect(low).to_be_checked()
    assert background.evaluate("el => el.nextElementSibling.querySelector('[role=radiogroup]').id") == "fieldHomePatternContrast"

    def body_background():
        return home.evaluate("""() => {
            const css = getComputedStyle(document.body);
            return [css.backgroundColor, css.backgroundImage, css.backgroundSize];
        }""")

    def line_brightness():
        return home.evaluate("""() => {
            const sample = document.createElement('span');
            sample.style.color = 'var(--bgp-render-line, var(--bgp-line))';
            document.body.append(sample);
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.fillStyle = getComputedStyle(sample).color;
            ctx.fillRect(0, 0, 1, 1);
            sample.remove();
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return .2126 * r + .7152 * g + .0722 * b;
        }""")

    for pattern in ("Клетка", "Крупная клетка", "Точки", "Линейка"):
        background.get_by_role("radio", name=pattern, exact=True).check()
        low.check()
        original_color, original_image, original_size = body_background()
        original_brightness = line_brightness()
        medium.check()
        medium_color, medium_image, medium_size = body_background()
        medium_brightness = line_brightness()
        high.check()
        high_color, high_image, high_size = body_background()
        assert original_brightness < medium_brightness < line_brightness(), pattern
        assert original_color == medium_color == high_color, pattern
        assert original_size == medium_size == high_size, pattern
        assert len({original_image, medium_image, high_image}) == 3, pattern
        low.check()
        assert body_background() == [original_color, original_image, original_size], pattern

    background.get_by_role("radio", name="Чистый", exact=True).check()
    plain = body_background()
    medium.check()
    high.check()
    assert body_background() == plain
    background.get_by_role("radio", name="Крупная клетка", exact=True).check()
    accent = panel.get_by_role("radiogroup", name="Цвет оформления")
    accent.get_by_role("radio", name="Физика").check()
    physics = body_background()
    custom = panel.get_by_label("Выбрать свой оттенок")
    custom.fill("#8654a2")
    expect(high).to_be_checked()
    assert body_background()[1] != physics[1]

    panel.get_by_text("Настройки тёмной темы", exact=True).click()
    for base in ("Графит", "Чёрный", "В тон"):
        panel.get_by_role("radio", name=base, exact=True).check()
        high_background = body_background()
        low.check()
        assert body_background()[1] != high_background[1]
        high.check()
    panel.get_by_text("Настройки тёмной темы", exact=True).click()

    theme = panel.get_by_role("radiogroup", name="Тема")
    theme.get_by_role("radio", name="Светлая").check()
    expect(contrast).to_be_hidden()
    assert home.evaluate("getComputedStyle(document.body).getPropertyValue('--bgp-render-line')") == ""
    theme.get_by_role("radio", name="Тёмная").check()
    expect(high).to_be_checked()
    high.focus()
    home.keyboard.press("ArrowLeft")
    expect(medium).to_be_checked()


def check_home(context):
    home = context.new_page()
    home.goto(f"{BASE}/index.html")
    open_menu_settings(home)
    panel = home.get_by_role("region", name="Настройки")
    expect(panel.get_by_role("combobox", name="Оформление для")).to_have_count(1)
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
    check_home_pattern_contrast(home, panel)

    background = panel.get_by_role("radiogroup", name="Фон страницы")
    for title, effective in [("Чистый", "none"), ("Клетка", "grid"), ("Крупная клетка", "big"),
                             ("Точки", "dots"), ("Линейка", "lines"), ("По предмету", "big")]:
        background.get_by_role("radio", name=title, exact=True).check()
        expect(home.locator("html")).to_have_attribute("data-bg", effective)
        expect(background.locator("..").locator(":scope > .field-icon-heading .field-choice-name")).to_have_text(title)
    background.get_by_role("radio", name="Точки").check()
    panel.get_by_role("radio", name="Максимум").check()
    home.reload()
    open_menu_settings(home)
    for title in ("Тёмная", "Точки", "Максимум", "Средний"):
        expect(panel.get_by_role("radio", name=title)).to_be_checked()

    peer = context.new_page()
    peer.goto(f"{BASE}/index.html")
    open_menu_settings(peer)
    expect(peer.get_by_role("radio", name="Средний")).to_be_checked()
    peer.get_by_role("radio", name="Выраженный").check()
    expect(panel.get_by_role("radio", name="Выраженный")).to_be_checked()
    for title in ("Как в системе", "Линейка", "Обычные"):
        peer.get_by_role("radio", name=title, exact=True).check()
    for title in ("Тёмная", "Точки", "Обычные"):
        expect(panel.get_by_role("radio", name=title, exact=True)).to_be_checked()
    theme.get_by_role("radio", name="Как в системе").check()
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


def check_canvas_patterns(page):
    choices = page.get_by_role("radiogroup", name="Разметка холста")
    expect(choices.get_by_role("radio", name="Клетка", exact=True)).to_be_checked()
    expect(choices.get_by_role("radio")).to_have_count(5)
    page.locator("#bdGridColorInput").fill("#124676")
    # Проверяем узлы сетки и свободные места между ними по пикселям настоящего холста.
    matches = """expected => {
        const cv = document.getElementById('boardCv');
        const ctx = cv.getContext('2d');
        const points = [[0,0],[0,.5],[.5,0],[1,.5],[.5,1],[1,1],[.5,.5]];
        return points.every(([dx,dy], i) => {
            const x = Math.round(((18 + dx) * B.cellSize - cam.x) * cam.zoom * dpr);
            const y = Math.round(((18 + dy) * B.cellSize - cam.y) * cam.zoom * dpr);
            const pixels = ctx.getImageData(x-1,y-1,3,3).data;
            const hasInk = pixels.some((channel, j) => j % 4 === 0 && channel < 210);
            return hasInk === Boolean(expected[i]);
        });
    }"""
    paper = page.get_by_role("radiogroup", name="Цвет холста")
    paper.get_by_role("radio", name="Светлый", exact=True).check()
    patterns = {
        "Клетка": [1,1,1,1,1,1,0],
        "Крупная клетка": [1,1,1,0,0,0,0],
        "Чистый": [0,0,0,0,0,0,0],
        "Линейка": [1,0,1,0,1,1,0],
        "Точки": [1,0,0,0,0,1,0],
    }
    for zoom, x, y in ((1, 347, 231), (1.5, 283, 317)):
        page.evaluate("([zoom,x,y]) => { Object.assign(cam,{zoom,x,y}); scheduleRedraw(); }", [zoom,x,y])
        for title, expected in patterns.items():
            choices.get_by_role("radio", name=title, exact=True).check()
            page.wait_for_function(matches, arg=expected, timeout=5000)
            if title == "Крупная клетка":
                expect(page.locator("#cellVal")).to_have_text("48")
            if title == "Точки":
                expect(page.locator("#bdGridColorLabel")).to_have_text("Цвет точек")
    expect(page.get_by_role("radiogroup", name="Фон страницы").get_by_role("radio", name="Точки")).to_be_checked()
    choices.get_by_role("radio", name="Линейка").check()
    page.wait_for_function(matches, arg=patterns["Линейка"])
    paper.get_by_role("radio", name="По теме").check()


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
    expect(page.get_by_role("radiogroup", name="Цвет оформления")).to_be_visible()
    expect(page.get_by_label("Цвет холста", exact=True)).to_be_hidden()
    expect(page.locator("#cellPlus")).to_be_hidden()
    effects = page.get_by_role("radiogroup", name="Эффекты")
    expect(effects.get_by_role("radio", name="Максимум")).to_be_checked()
    effects.get_by_role("radio", name="Обычные").check()
    expect(home.locator("html")).not_to_have_attribute("data-fx", "full")
    home.reload()
    open_menu_settings(home)
    expect(fx.get_by_role("radio", name="Обычные")).to_be_checked()
    close_menu_settings(page)
    page.evaluate("window.openBoard('bA')")
    page.wait_for_function("document.documentElement.classList.contains('bd-workspace')")
    open_menu_settings(page)
    panel = page.get_by_role("region", name="Настройки")
    scroller = panel.locator("#bdSettingsScroll")
    check_scroll_frame(scroller)
    for group_name in ("Тема", "Цвет оформления", "Фон страницы", "Эффекты"):
        options = panel.get_by_role("radiogroup", name=group_name).get_by_role("radio")
        original = home.get_by_role("radiogroup", name=group_name).get_by_role("radio")
        assert [r.input_value() for r in options.all()] == [r.input_value() for r in original.all()]

    accent = panel.get_by_role("radiogroup", name="Цвет оформления")
    home_accent = home.get_by_role("radiogroup", name="Цвет оформления")
    home_accent.get_by_role("radio", name="Физика").check()
    expect(accent.get_by_role("radio", name="Физика")).not_to_be_checked()
    accent.get_by_role("radio", name="Физика").check()
    physics_thumb = thumb_color(scroller)
    page.locator("#fieldThemeScope").select_option("board")
    accent.get_by_role("radio", name="Английский").check()
    expect(accent.get_by_role("radio", name="Английский")).to_be_checked()
    assert thumb_color(scroller) != physics_thumb
    expect(home_accent.get_by_role("radio", name="Физика")).to_be_checked()
    background = panel.get_by_role("radiogroup", name="Фон страницы")
    background.get_by_role("radio", name="Точки", exact=True).check()
    expect(home.get_by_role("radio", name="Точки", exact=True)).not_to_be_checked()
    check_canvas_patterns(page)
    theme = panel.get_by_role("radiogroup", name="Тема")
    paper = page.get_by_role("radiogroup", name="Цвет холста")
    light = paper.get_by_role("radio", name="Светлый")
    dark = paper.get_by_role("radio", name="Тёмный")
    auto = paper.get_by_role("radio", name="По теме")
    custom = paper.get_by_role("radio", name="Свой цвет")
    picker = page.get_by_label("Выбрать цвет холста")
    expect(auto).to_be_checked()
    theme.get_by_role("radio", name="Светлая").check()
    expect_paper(page, "#fdfcf7")
    light_thumb = thumb_color(scroller)
    theme.get_by_role("radio", name="Тёмная").check()
    expect_paper(page, "#151a2c")
    assert thumb_color(scroller) != light_thumb
    light.check()
    expect_paper(page, "#fdfcf7")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#1d1d1f"
    shot(page, "board-dark-ui-light-paper")
    theme.get_by_role("radio", name="Светлая").check()
    expect_paper(page, "#fdfcf7")
    dark.check()
    expect_paper(page, "#151a2c")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#f2f3f5"
    assert page.evaluate("resolveColor('#ec4152')") == "#ec4152"
    theme.get_by_role("radio", name="Тёмная").check()
    expect_paper(page, "#151a2c")
    custom.click()
    expect(custom).to_be_checked()
    picker.fill("#102040")
    expect_paper(page, "#102040")
    picker.fill("#d2ebdf")
    expect_paper(page, "#d2ebdf")
    theme.get_by_role("radio", name="Светлая").check()
    expect_paper(page, "#d2ebdf")
    assert page.evaluate("resolveColor('--pencil').toLowerCase()") == "#1d1d1f"
    auto.check()
    expect_paper(page, "#fdfcf7")
    custom.click()
    expect_paper(page, "#d2ebdf")
    page.locator("#fmtPortrait").click()
    page.locator("#bdGridColorInput").fill("#789abc")
    accent.get_by_role("radio", name="Свой цвет").click()
    accent_picker = panel.get_by_label("Выбрать свой оттенок")
    blue_ink = page.evaluate("resolveColor('--ink')")
    assert blue_ink.lower() == "#004c99"
    for color in ("#215478", "#852f73"):
        previous_ink = page.evaluate("themeVar('--ink')")
        accent_picker.fill(color)
        expect(accent_picker).to_have_value(color)
        expect(home_accent.get_by_role("radio", name="Физика")).to_be_checked()
        assert page.evaluate("themeVar('--ink')") != previous_ink
        assert page.evaluate("resolveColor('--ink')") == blue_ink
        assert page.evaluate("themeVar('--ink') === getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()")
    expect_paper(page, "#d2ebdf")
    initial = int(page.locator("#cellVal").inner_text())
    page.locator("#cellPlus").click()
    expect(page.locator("#cellVal")).to_have_text(str(initial + 4))
    theme.get_by_role("radio", name="Светлая").scroll_into_view_if_needed()
    shot(page, "board-desktop")
    close_menu_settings(page)
    page.locator("#bdBack").click()
    page.wait_for_function("() => !Array.isArray(window.getCurrentBoard()?.objects)")
    page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("window.getDB().boards.length > 0")
    page.evaluate("window.openBoard('bA')")
    open_menu_settings(page)
    expect(accent.get_by_role("radio", name="Свой цвет")).to_be_checked()
    expect(accent_picker).to_have_value("#852f73")
    expect(background.get_by_role("radio", name="Точки", exact=True)).to_be_checked()
    expect(panel.get_by_role("radiogroup", name="Разметка холста").get_by_role("radio", name="Линейка")).to_be_checked()
    expect(page.locator("#cellVal")).to_have_text(str(initial + 4))
    expect(page.locator("#fmtPortrait")).to_have_class(re.compile(r"\bactive\b"))
    assert page.evaluate("getCurrentBoard().gridColor") == "#789abc"
    panel.get_by_role("button", name="Вернуть цвет по предмету").click()
    expect(accent.locator("input:checked")).to_have_count(0)
    expect(home_accent.get_by_role("radio", name="Физика")).to_be_checked()
    expect(panel.get_by_role("button", name="Вернуть цвет по предмету")).to_be_disabled()
    home.close()
    expect(custom).to_be_checked()
    expect(picker).to_have_value("#d2ebdf")
    expect_paper(page, "#d2ebdf")
    theme.get_by_role("radio", name="Тёмная").check()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect_paper(page, "#d2ebdf")
    peer = context.new_page()
    peer.goto(f"{BASE}/boards.html")
    expect(peer.locator("html")).to_have_attribute("data-theme", "light")
    peer.evaluate("localStorage.setItem('boards:paper', 'warm')")
    expect(picker).to_have_value("#fff3e0")
    expect_paper(page, "#fff3e0")
    assert peer.evaluate("localStorage.getItem('boards:paper')") == "#fff3e0"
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
        check_scroll_frame(scroller)
        for choice in panel.get_by_role("radio").all():
            choice.click(trial=True)
            box = choice.bounding_box()
            assert box["width"] >= 44 and box["height"] >= 44, box
        page.locator("#fmtLandscape").click()
        expect(page.locator("#fmtLandscape")).to_have_class(re.compile(r"\bactive\b"))
        assert scroller.evaluate("el => el.scrollTop > 0")
        shot(page, f"board-sheet-{width}")
        close_menu_settings(page)
        open_menu_settings(page)
        assert scroller.evaluate("el => el.scrollTop") == 0
        shot(page, f"board-narrow-{width}")
        close_menu_settings(page)
    assert not errors, errors


def run():
    with local_server(), sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for check in (check_toolbar_alignment, check_home, check_board, check_trainers, check_trainer_tools, check_trainer_motion):
            context = browser.new_context(color_scheme="light")
            context.route("https://**/*", lambda route: route.abort())
            check(context)
            context.close()
            print(f"{check.__name__}: прошло")
        print("Настройки тренажёров и доски проверены.")


if __name__ == "__main__":
    run()
