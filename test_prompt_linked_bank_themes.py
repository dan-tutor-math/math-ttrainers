"""Банки двух досок, кадр тренажёра, конструктор и ранее сопряжённый телефон."""
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from test_prompt_board_link_remote import BASE, FAKE_SB, open_trainer, servers, wait_count
from test_prompt_student_board_themes import Cloud, board_page, choose, new_device, seen, settings


def popup(board, as_window):
    with board.expect_popup() as event:
        board.evaluate("asWindow => openPanelElsewhere(asWindow)", as_window)
    page = event.value
    page.wait_for_function("() => window.__boardPanel?.client.state().online")
    return page


def assert_frame(page, selector, mode, accent):
    html = page.frame_locator(selector).locator("html")
    expect(html).to_have_attribute("data-theme", mode)
    expect(html).to_have_attribute("data-mathh-accent", accent)


def dress(board, mode, color):
    board.evaluate("([mode, id]) => MathhThemeProfile.write('board', {mode, accent:{id, color:MathhAccent.colors[id]}})", [mode, color])
    if mode == "system":
        mode = board.evaluate("matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'")
    seen(board, mode, color)


def pair_phone(phone, board):
    board.evaluate("openLinkModal()")
    phone.goto(board.evaluate("boardLinkPanelUrl(boardLink.code)"))
    phone.get_by_role("button", name="Подключить", exact=True).click()
    board.locator("#linkAskAllow").click()
    phone.wait_for_function("() => __boardPanel.client.state().online")
    board.locator("#linkModalClose").click()


def run(browser):
    cloud = Cloud()
    with new_device(browser, cloud, BASE) as ctx, browser.new_context(
        viewport={"width": 390, "height": 820}, is_mobile=True, has_touch=True, color_scheme="dark"
    ) as mobile:
        mobile.route("https://**/*", lambda route: route.abort())
        for context in (ctx, mobile):
            context.add_init_script(FAKE_SB)
        home = ctx.new_page()
        home.goto(BASE + "/index.html")
        settings(home)
        choose(home, "fieldAccent", "math")
        choose(home, "fieldTheme", "light")
        kostya = board_page(ctx, BASE, "kostya", "s1")
        lera = board_page(ctx, BASE, "lera", "s2")
        dress(kostya, "light", "soc")
        dress(lera, "dark", "rus")
        bank = popup(kostya, True)
        other = popup(lera, True)
        tab = popup(kostya, False)
        assert bank.evaluate("window.name") != other.evaluate("window.name")
        assert bank.title().startswith("Костя · Константин") and other.title().startswith("Лера —")
        for page in (bank, tab):
            seen(page, "light", "soc")
        seen(other, "dark", "rus")
        assert bank.locator("link[data-board-theme-icon]").get_attribute("href") != other.locator(
            "link[data-board-theme-icon]").get_attribute("href")

        # У телефона отдельный профиль браузера. Все сообщения идут через ретранслятор.
        phone = mobile.new_page()
        pair_phone(phone, kostya)
        seen(phone, "light", "soc")
        assert parse_qs(urlsplit(phone.url).query)["board"] == ["kostya"]
        second_phone_tab = mobile.new_page()
        pair_phone(second_phone_tab, lera)
        seen(second_phone_tab, "dark", "rus")
        phone.reload()
        seen(phone, "light", "soc")
        open_trainer(phone, "oge6", "oge6.html")
        assert_frame(phone, "#bpIframe", "light", "soc")
        kostya.evaluate("openTrainerInPanel('oge6','oge6.html','ОГЭ 6')")
        assert_frame(kostya, "#bdTrainersIframe", "light", "soc")
        tab.locator("#bpBuild").click()
        seen(tab, "light", "soc")
        expect(tab.locator("#themeToggle")).to_be_hidden()
        saved = home.evaluate("localStorage.getItem('theme')")
        tab.evaluate("document.getElementById('themeToggle').click()")
        assert home.evaluate("localStorage.getItem('theme')") == saved

        # У телефона тёмная ОС, у учителя светлая. Пара повторяет именно вид доски.
        dress(kostya, "system", "soc")
        seen(phone, "light", "soc")
        kostya.emulate_media(color_scheme="dark")
        for page in (bank, phone, tab):
            seen(page, "dark", "soc")
        assert_frame(phone, "#bpIframe", "dark", "soc")

        # Меняем цвет и режим, пока кадры уже загружены и на телефоне выбран пример.
        dress(kostya, "dark", "eng")
        for page in (bank, phone, tab):
            seen(page, "dark", "eng")
        assert_frame(kostya, "#bdTrainersIframe", "dark", "eng")
        assert_frame(phone, "#bpIframe", "dark", "eng")
        seen(other, "dark", "rus")
        seen(second_phone_tab, "dark", "rus")
        seen(home, "light", "math")
        # У интерфейса банка остаётся режим доски. Тренажёр в кадре показывает
        # именно то оформление, с которым задание ляжет на светлый лист.
        kostya.evaluate("document.querySelector('#fieldPaper input[value=light]').click()")
        assert_frame(kostya, "#bdTrainersIframe", "light", "eng")
        assert_frame(phone, "#bpIframe", "light", "eng")
        seen(phone, "dark", "eng")
        phone.locator("#bpAddBtn").click()
        wait_count(kostya, 1)
        wait_count(lera, 0)
        assert kostya.evaluate("getCurrentBoard().objects.at(-1).css.colors.mode") == "light"
        kostya.evaluate("document.querySelector('#fieldPaper input[value=auto]').click()")
        open_trainer(other, "oge6", "oge6.html")
        other.locator("#bpAddBtn").click()
        wait_count(lera, 1)
        wait_count(kostya, 1)

        # Открытый ранее банк восстанавливает свою доску и цвет без ответа доски.
        kostya.evaluate("backToList()")
        seen(kostya, "light", "math")
        kostya.close()
        phone.reload()
        bank.reload()
        for page in (phone, bank):
            seen(page, "dark", "eng")
            assert page.evaluate("__boardPanel.client.state().boardId") == "kostya"
        phone.locator("#bpStatus").click()
        phone.locator("#bpBoards button", has_text="Лера").click()
        seen(phone, "dark", "rus")
        assert parse_qs(urlsplit(phone.url).query)["board"] == ["lera"]
        phone.reload()
        seen(phone, "dark", "rus")


if __name__ == "__main__":
    with servers(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                run(browser)
                print(engine.name, "— две доски, два окна, телефон, конструктор и доставка заданий: готово", flush=True)
