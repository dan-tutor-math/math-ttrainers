"""Банки двух досок, кадр тренажёра, конструктор и ранее сопряжённый телефон."""
from urllib.parse import parse_qs, urlsplit
from pathlib import Path
import os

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


def run(browser, phone_device):
    cloud = Cloud()
    with new_device(browser, cloud, BASE) as ctx, new_device(
        browser, cloud, BASE, **(phone_device | {"color_scheme":"dark"})
    ) as mobile:
        for context in (ctx, mobile):
            context.add_init_script(FAKE_SB)
        home = ctx.new_page()
        home.goto(BASE + "/index.html")
        settings(home)
        home.locator("#fieldThemeScope").select_option("home")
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

        # Рабочее место преподавателя: два банка и две доски открыты одновременно с кабинетом.
        cabinet = ctx.new_page()
        cabinet.goto(BASE + "/cabinet.html#/settings")
        trainer = ctx.new_page()
        trainer.goto(BASE + "/oge8.html")
        seen(trainer, "light", "math")
        choose(cabinet, "fieldTheme", "dark")
        choose(cabinet, "fieldAccent", "eng")
        seen(cabinet, "dark", "eng")
        for peer, mode, color in [(kostya,"light","soc"), (lera,"dark","rus"), (bank,"light","soc"),
                                  (other,"dark","rus"), (trainer,"light","math")]:
            seen(peer, mode, color)
        shots = os.getenv("MATHH_THEME_SHOTS")
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
            cabinet.screenshot(path=Path(shots) / "Кабинет.png")

        # У телефона отдельный профиль браузера. Все сообщения идут через ретранслятор.
        phone = mobile.new_page()
        pair_phone(phone, kostya)
        phone.get_by_role("button", name="Настройки", exact=True).click()
        expect(phone.locator("#fieldThemeScopeSource")).to_have_text("Оформление на этом телефоне")
        choose(phone, "fieldAccent", "phys")
        choose(phone, "fieldTheme", "dark")
        phone.keyboard.press("Escape")
        seen(phone, "dark", "phys")
        assert parse_qs(urlsplit(phone.url).query)["board"] == ["kostya"]
        second_phone_tab = mobile.new_page()
        pair_phone(second_phone_tab, lera)
        seen(second_phone_tab, "dark", "phys")
        phone.reload()
        seen(phone, "dark", "phys")
        open_trainer(phone, "oge6", "oge6.html")
        assert_frame(phone, "#bpIframe", "light", "soc")
        if shots:
            phone.screenshot(path=Path(shots) / "Банк на телефоне.png")
        kostya.evaluate("openTrainerInPanel('oge6','oge6.html','ОГЭ 6')")
        assert_frame(kostya, "#bdTrainersIframe", "light", "soc")
        tab.locator("#bpBuild").click()
        seen(tab, "light", "soc")
        expect(tab.locator("#themeToggle")).to_be_hidden()
        saved = home.evaluate("localStorage.getItem('theme')")
        tab.evaluate("document.getElementById('themeToggle').click()")
        assert home.evaluate("localStorage.getItem('theme')") == saved

        # Оболочка телефона сохраняет свой режим, а кадр повторяет вид задания доски.
        dress(kostya, "system", "soc")
        seen(phone, "dark", "phys")
        kostya.emulate_media(color_scheme="dark")
        for page in (bank, tab):
            seen(page, "dark", "soc")
        assert_frame(phone, "#bpIframe", "dark", "soc")

        # Меняем цвет и режим, пока кадры уже загружены и на телефоне выбран пример.
        dress(kostya, "dark", "eng")
        for page in (bank, tab):
            seen(page, "dark", "eng")
        assert_frame(kostya, "#bdTrainersIframe", "dark", "eng")
        assert_frame(phone, "#bpIframe", "dark", "eng")
        seen(other, "dark", "rus")
        seen(second_phone_tab, "dark", "phys")
        seen(home, "light", "math")
        # У интерфейса банка остаётся режим доски. Тренажёр в кадре показывает
        # именно то оформление, с которым задание ляжет на светлый лист.
        kostya.evaluate("document.querySelector('#fieldPaper input[value=light]').click()")
        assert_frame(kostya, "#bdTrainersIframe", "light", "eng")
        assert_frame(phone, "#bpIframe", "light", "eng")
        seen(phone, "dark", "phys")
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
        seen(phone, "dark", "phys")
        seen(bank, "dark", "eng")
        for page in (phone, bank):
            assert page.evaluate("__boardPanel.client.state().boardId") == "kostya"
        phone.locator("#bpStatus").click()
        phone.locator("#bpBoards button", has_text="Лера").click()
        seen(phone, "dark", "phys")
        assert parse_qs(urlsplit(phone.url).query)["board"] == ["lera"]
        phone.reload()
        seen(phone, "dark", "phys")

        phone.locator("#bpBuild").click()
        phone.wait_for_selector("#scrBuild:not([hidden])")
        phone.wait_for_function("() => document.querySelector('#trFrame')?.mathhBoardTaskTheme?.accent?.id === 'rus'")
        seen(phone, "dark", "phys")
        phone.locator("#themeToggle.field-settings-trigger").click()
        choose(phone, "fieldTheme", "light")
        seen(phone, "light", "phys")
        seen(second_phone_tab, "light", "phys")
        seen(lera, "dark", "rus")
        assert phone.locator("#trFrame").evaluate("frame => frame.mathhBoardTaskTheme.mode") == "dark"


if __name__ == "__main__":
    with servers(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                run(browser, pw.devices["iPhone 13"])
                print(engine.name, "— две доски, два окна, телефон, конструктор и доставка заданий: готово", flush=True)
