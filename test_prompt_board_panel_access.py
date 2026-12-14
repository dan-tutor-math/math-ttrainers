"""Доступ отдельной панели к доскам и ввод кода. Realtime заменён ретранслятором."""
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from test_prompt_board_link_per_board import lite, send
from test_prompt_board_link_remote import BASE, BOOT_JS, ERRORS, FAKE_SB, R, SEED_JS, count, servers, watch


def setup_context(browser, **options):
    context = browser.new_context(**options)
    context.route("https://**/*", lambda route: route.abort())
    context.add_init_script(FAKE_SB)
    return context


def board_tab(context, board_id):
    page = context.new_page()
    watch(page, board_id)
    page.goto(f"{BASE}/boards.html")
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB?.().boards.length >= 3")
    page.evaluate("id => window.openBoard(id)", board_id)
    page.wait_for_function("id => boardLink.active && boardLink.boardId === id", arg=board_id)
    return page


def screenshot(page, name, locator=None, **options):
    directory = os.environ.get("MATHH_PANEL_SCREENSHOTS")
    if directory:
        (locator or page).screenshot(path=Path(directory) / f"{name}.png", animations="disabled", **options)


def show_scope(board):
    board.evaluate("() => setTrainersPanel('open')")
    board.click("#bdTrainersLinkBtn")
    expect(board.locator("#linkAllBoards")).not_to_be_checked()


def open_panel(board, which):
    with board.expect_popup() as popup:
        board.click(which)
    page = popup.value
    watch(page, which)
    page.wait_for_function("() => window.__boardPanel")
    return page


def names(panel):
    return panel.evaluate("() => __boardPanel.client.links().map(link => link.board).sort()")


def open_picker(panel):
    panel.click("#bpStatus")
    panel.click("#bpBoards")
    expect(panel.get_by_role("listbox")).to_be_visible()


def select_board(panel, name):
    open_picker(panel)
    panel.get_by_role("listbox").get_by_role("option", name=name, exact=True).click()
    expect(panel.locator("#bpStatusText")).to_contain_text(f"Подключено к доске «{name}»")


def return_to_bank(panel, name, shot):
    back = panel.get_by_role("button", name="Вернуться к тренажёрам")
    expect(back).to_be_in_viewport(ratio=1)
    board = panel.locator("#bpBoards").bounding_box()
    button = back.bounding_box()
    assert 0 <= button["y"] - board["y"] - board["height"] <= 12
    assert abs(button["width"] - board["width"]) < 1 and button["height"] >= 48
    screenshot(panel, shot, panel.locator("#bpBoardsWrap"))
    back.click()
    expect(panel.locator("#bpSearch")).to_be_visible()
    expect(panel.locator("#bpSwitch")).to_contain_text(name)


def remote_panel(board, context, name):
    qr = board.evaluate("() => boardLinkPanelUrl(boardLink.code)")
    phone = context.new_page()
    watch(phone, name)
    phone.goto(f"{BASE}/boards-panel.html#{urlsplit(qr).fragment}")
    expect(phone.locator("#bpPairBack")).to_be_hidden()
    expect(phone.locator("#bpCode")).to_have_value(board.locator("#linkCode").inner_text())
    phone.fill("#bpName", name)
    phone.click("#bpPairBtn")
    expect(board.locator("#linkAsk")).to_be_visible(timeout=12000)
    return phone


def run(browser, mobile_browser):
    host = setup_context(browser, viewport={"width": 1280, "height": 900}, color_scheme="light")
    data = [lite("bA", "Алгебра"), lite("bB", "Геометрия"), lite("bC", "Подготовка к ОГЭ"),
            {**lite("trash", "Из корзины"), "trashedAt": 1000}, {**lite("deck", "Презентация"), "kind": "deck"}]
    seed = host.new_page()
    seed.goto(f"{BASE}/boards.html")
    seed.evaluate(SEED_JS, [data, {b["id"]: {"objects": [], "imageLib": []} for b in data}])
    seed.close()
    a = board_tab(host, "bA")
    b = board_tab(host, "bB")

    show_scope(a)
    screenshot(a, "01-restricted-control", a.locator("#linkModal"),
               mask=[a.locator("#linkQr"), a.locator("#linkCode")], mask_color="#e7ebf2")
    narrow = open_panel(a, "#linkOpenTab")
    assert names(narrow) == ["Алгебра"]
    open_picker(narrow)
    expect(narrow.get_by_role("listbox").get_by_role("option", name="Алгебра", exact=True)).to_be_visible()
    screenshot(narrow, "02-restricted-list")
    print("[OK] Вкладка по умолчанию видит только разрешённую доску")

    show_scope(a)
    a.locator("#linkAllBoards").check()
    screenshot(a, "03-all-boards-control", a.locator("#linkModal"),
               mask=[a.locator("#linkQr"), a.locator("#linkCode")], mask_color="#e7ebf2")
    wide = open_panel(a, "#linkOpenWin")
    assert names(wide) == ["Алгебра", "Геометрия", "Подготовка к ОГЭ"]
    expect(wide.locator("#bpStatusText")).to_contain_text("Подключено к доске")
    send(wide)
    select_board(wide, "Геометрия")
    expect(wide.locator("#bpOpenBoard")).to_have_attribute("href", "boards.html#board=bB")
    with wide.expect_popup() as opened:
        wide.click("#bpOpenBoard")
    opened.value.wait_for_url("**/boards.html#board=bB")
    opened.value.close()
    return_to_bank(wide, "Геометрия", "return-desktop")
    send(wide)
    assert count(a) == 1 and count(b) == 1
    wide.reload()
    expect(wide.locator("#bpStatusText")).to_contain_text("Геометрия")
    assert names(wide) == ["Алгебра", "Геометрия", "Подготовка к ОГЭ"]
    assert names(narrow) == ["Алгебра"]
    print("[OK] Окно видит все три доски, отправляет на две и сохраняет адресата после обновления")

    show_scope(a)
    default_remote = setup_context(browser)
    phone_default = remote_panel(a, default_remote, "Планшет")
    expect(a.locator("#linkAskText")).to_have_text("Подключить «Планшет»?")
    a.click("#linkAskAllow")
    expect(phone_default.locator("#bpStatusText")).to_contain_text("Подключено", timeout=12000)
    assert names(phone_default) == ["Алгебра"]
    default_remote.close()
    # Не попадаем в штатную паузу после подтверждения первого устройства.
    a.wait_for_timeout(4100)
    a.locator("#linkAllBoards").check()
    other = setup_context(mobile_browser, viewport={"width": 390, "height": 844}, color_scheme="dark", has_touch=True, is_mobile=True)
    phone = remote_panel(a, other, "Телефон")
    expect(a.locator("#linkAskText")).to_contain_text("на все ваши доски")
    a.click("#linkAskAllow")
    expect(phone.locator("#bpStatusText")).to_contain_text("Подключено", timeout=12000)
    assert names(phone) == ["Алгебра", "Геометрия", "Подготовка к ОГЭ"]
    approvals = [m["payload"] for m in R["msgs"] if m["payload"].get("t") == "approve"]
    assert len(approvals) == 2 and not approvals[0].get("access") and approvals[1]["access"]
    assert "Геометрия" not in str(approvals[1])
    a.click("#linkModalClose")
    select_board(phone, "Геометрия")
    return_to_bank(phone, "Геометрия", "return-phone")
    send(phone)
    assert count(a) == 1 and count(b) == 2
    open_picker(phone)
    expect(phone.get_by_role("listbox").get_by_role("option", name="Геометрия", exact=True)).to_have_attribute("aria-selected", "true")
    expect(phone.get_by_role("listbox").get_by_role("option", name="Подготовка к ОГЭ", exact=True)).to_be_visible()
    assert phone.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    original_paper = phone.locator(".mathh-options").evaluate("el => getComputedStyle(el).background")
    b.evaluate("""() => {
      document.documentElement.dataset.theme = 'dark';
      const profile = window.MathhThemeProfile;
      const previous = profile.get;
      profile.get = scope => scope === 'board' ? {...previous(scope), accent: window.__panelTestAccent} : previous(scope);
      window.__panelTestAccent = {id:'rus', color:MathhAccent.colors.rus};
      boardLink.stateChanged();
    }""")
    expect(phone.locator("html")).to_have_attribute("data-theme", "dark")
    expect(phone.get_by_role("listbox")).to_be_visible()
    dark_paper = phone.locator(".mathh-options").evaluate("el => getComputedStyle(el).background")
    assert original_paper != dark_paper
    old_accent = phone.locator(".mathh-options").evaluate("el => getComputedStyle(el).getPropertyValue('--ms-line')")
    back = phone.locator("#bpPairBack")
    old_fill = back.evaluate("el => getComputedStyle(el).backgroundColor")
    b.evaluate("""() => {
      window.__panelTestAccent = {id:'custom', color:'#64c09b'};
      boardLink.stateChanged();
    }""")
    phone.wait_for_function(
        "before => getComputedStyle(document.querySelector('.mathh-options')).getPropertyValue('--ms-line') !== before",
        arg=old_accent,
    )
    expect(phone.get_by_role("listbox")).to_be_visible()
    expect(back).not_to_have_css("background-color", old_fill)
    expect(phone.locator("#bpToast")).not_to_have_class("bp-toast show")
    screenshot(phone, "04-all-boards-phone")
    print("[OK] QR в другом профиле: обычное и расширенное подтверждение, список и доставка")

    phone.keyboard.press("Escape")
    screenshot(phone, "return-dark", phone.locator("#bpBoardsWrap"))
    code = phone.locator("#bpCode")
    code.fill("")
    code.press_sequentially("чнй")
    expect(code).to_have_value("XYQ-")
    code.press("Backspace")
    expect(code).to_have_value("XY")
    code.press_sequentially("йньа")
    expect(code).to_have_value("XYQ-YMF")
    code.fill(" xyq – yfm ")
    expect(code).to_have_value("XYQ-YFM")
    code.fill("")
    keypad = phone.get_by_role("group", name="Английская клавиатура для кода")
    expect(keypad).to_be_visible()
    for symbol in "XYQYFM":
        keypad.get_by_role("button", name=symbol, exact=True).tap()
    expect(code).to_have_value("XYQ-YFM")
    expect(code).to_have_attribute("inputmode", "none")
    assert abs(code.bounding_box()["width"] - keypad.bounding_box()["width"]) < 1
    screenshot(phone, "05-code-phone")
    assert not ERRORS, ERRORS
    print("[OK] Ввод кириллицей, дефис, Backspace и вставка в WebKit на узком экране")


if __name__ == "__main__":
    with servers(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        mobile = pw.webkit.launch()
        run(browser, mobile)
        mobile.close()
        browser.close()
