"""Общий цвет, отдельные разделы и два варианта отмены в окнах преподавателя."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from test_prompt_student_board_themes import Cloud, board_page, choose, new_device, seen, settings, site


def expect_menu_surface(page):
    panel = page.get_by_role("region", name="Настройки")
    # Берём палитру в самом разделе: у кабинета, доски и тренажёра она может отличаться.
    actual, expected = panel.evaluate("""el => {
        const probe = document.createElement('span');
        probe.style.background = matchMedia('(max-width: 620px)').matches
            ? 'linear-gradient(var(--glass-strong), var(--glass-strong)) var(--bg)'
            : 'var(--glass-strong)';
        el.append(probe);
        const paint = node => {
            const css = getComputedStyle(node);
            return [css.backgroundColor, css.backgroundImage];
        };
        const result = [paint(el), paint(probe)];
        probe.remove();
        return result;
    }""")
    assert actual == expected, (page.url, actual, expected)


def check(browser, base, width):
    cloud = Cloud()
    with new_device(browser, cloud, base) as ctx:
        cabinet = ctx.new_page()
        cabinet.set_viewport_size({"width":width, "height":840})
        cabinet.goto(base + "/cabinet.html#/settings")
        board = board_page(ctx, base, "kostya", "s1")
        switch = cabinet.get_by_role("switch", name="Применять везде")
        undo = cabinet.get_by_role("button", name="Отменить", exact=True)
        expect(switch).to_be_checked()
        choose(cabinet, "fieldAccent", "math")
        seen(board, "light", "math")
        choose(cabinet, "fieldAccent", "soc")
        seen(board, "light", "soc")
        expect(cabinet.get_by_role("status").filter(has_text="Применено везде")).to_be_visible()
        switch.uncheck()
        seen(cabinet, "light", "soc")
        seen(board, "light", "math")
        expect(undo).to_be_hidden()
        choose(cabinet, "fieldTheme", "dark")
        seen(cabinet, "dark", "soc")
        seen(board, "light", "math")
        cabinet.reload()
        expect(switch).not_to_be_checked()
        seen(cabinet, "dark", "soc")
        switch.check()
        seen(cabinet, "light", "math")
        choose(cabinet, "fieldTheme", "dark")
        seen(board, "dark", "math")
        folder = os.getenv("MATHH_THEME_SHOTS")
        if folder:
            cabinet.screenshot(path=Path(folder) / f"Переключатель-{width}.png")
        undo.click()
        seen(board, "light", "math")
        seen(cabinet, "light", "math")
        expect(switch).to_be_checked()

        # Удерживаем ответ на запись: второе окно должно обновиться ещё до него.
        cabinet.evaluate("""() => {
            const save = CabinetCloud.changeSettings;
            CabinetCloud.changeSettings = async (...args) => {
                CabinetCloud.changeSettings = save;
                await new Promise(resolve => window.finishThemeRequest = resolve);
                return save(...args);
            };
        }""")
        choose(cabinet, "fieldTheme", "dark")
        seen(board, "dark", "math")
        switch.uncheck()
        seen(board, "light", "math")
        seen(cabinet, "dark", "math")
        cabinet.wait_for_function("() => typeof finishThemeRequest === 'function'")
        cabinet.evaluate("finishThemeRequest()")
        switch.check()
        seen(cabinet, "light", "math")

        # Выбор в нативной палитре — одно действие, включая её открытие.
        cabinet.locator('#fieldAccent [value="custom"]').click()
        cabinet.get_by_label("Выбрать свой оттенок").fill("#8249a3")
        seen(board, "light", "custom")
        undo.click()
        seen(board, "light", "math")
        seen(cabinet, "light", "math")

        settings(board)
        choose(cabinet, "fieldAccent", "phys")
        seen(board, "light", "phys")
        choose(board, "fieldAccent", "inf")
        seen(cabinet, "light", "inf")
        expect(undo).to_be_hidden()
        switch.uncheck()
        seen(board, "light", "inf")
        switch.check()

        choose(cabinet, "fieldAccent", "eng")
        seen(board, "light", "eng")
        expect(undo).to_be_hidden(timeout=7000)
        switch.uncheck()
        seen(board, "light", "eng")
        settings(board)
        bs = board.get_by_role("switch", name="Применять везде")
        expect(bs).to_be_checked()
        bs.uncheck()
        choose(board, "fieldTheme", "dark")
        seen(board, "dark", "eng")
        seen(cabinet, "light", "eng")

        if folder and width > 800:
            cabinet.screenshot(path=Path(folder) / "Светлый кабинет.png")
            board.screenshot(path=Path(folder) / "Тёмная доска.png")

        # Независимое устройство читает и режим, и признак раздела из аккаунта.
        with new_device(browser, cloud, base) as second:
            peer = board_page(second, base, "lera", "s2")
            seen(peer, "dark", "eng")
            home = second.new_page()
            home.goto(base + "/index.html")
            seen(home, "light", "eng")
            settings(home)
            choose(home, "fieldAccent", "phys")
            home.wait_for_function("""() => {
                const key = 'mathh:theme-profile:v1:data:' + MathhThemeProfile.info().ownerId;
                return JSON.parse(localStorage.getItem(key))?.home?.accent?.id === 'phys';
            }""")
            cabinet.evaluate("dispatchEvent(new Event('focus'))")
            seen(cabinet, "light", "eng")

        # Настройка тренажёров сохраняется при переходе к другому номеру.
        trainer = ctx.new_page()
        trainer.goto(base + "/oge7.html")
        trainer.locator("#themeToggle.field-settings-trigger").click()
        ts = trainer.get_by_role("switch", name="Применять везде")
        expect(ts).to_be_checked()
        ts.uncheck()
        trainer.get_by_label("Тема", exact=True).select_option("dark")
        expect_menu_surface(trainer)
        # Страница закрывается, пока последний цвет ещё в очереди на запись.
        trainer.evaluate("CabinetCloud.changeSettings = () => new Promise(() => {}); void 0")
        choose(trainer, "fieldAccent", "rus")
        trainer.goto(base + "/oge8.html")
        seen(trainer, "dark", "rus")
        seen(board, "dark", "eng")
        for path in ("works", "work", "deck-guide"):
            trainer.goto(f"{base}/{path}.html")
            trainer.locator("#themeToggle.field-settings-trigger").click()
            expect(ts).to_be_checked()
            expect(trainer.get_by_role("radiogroup", name="Фон страницы")).to_be_visible()
            seen(trainer, "light", "phys")
            expect_menu_surface(trainer)

        board.evaluate("backToList()")
        board.locator("#blCreateDeck").click()
        board.wait_for_function("() => MathhThemeProfile.info().section === 'decks'")
        seen(board, "light", "phys")


def check_board_list(browser, base, width):
    cloud = Cloud()
    with new_device(browser, cloud, base) as ctx:
        listing = ctx.new_page()
        listing.set_viewport_size({"width":width, "height":840})
        listing.goto(base + "/boards.html")
        expect(listing.locator("#screenList")).to_be_visible()
        settings(listing)
        html = listing.locator("html")
        switch = listing.get_by_role("switch", name="Применять везде")
        expect(switch).to_be_checked()
        expect(listing.get_by_role("radio", name="Чистый по умолчанию")).to_be_checked()
        expect_menu_surface(listing)
        expect(html).to_have_attribute("data-bg", "none")
        expect(listing.locator("body")).to_have_css("background-image", "none")
        choose(listing, "fieldEffects", "full")
        expect(listing.locator(".lg-ambient")).to_be_hidden()
        choose(listing, "fieldEffects", "lite")
        folder = os.getenv("MATHH_THEME_SHOTS")
        if folder:
            listing.screenshot(path=Path(folder) / f"Меню досок-{width}.png")

        board = board_page(ctx, base, "kostya", "s1")
        cabinet = ctx.new_page()
        cabinet.goto(base + "/cabinet.html#/settings")
        for peer in (board, cabinet):
            expect(peer.locator("html")).to_have_attribute("data-bg", "none")
        choose(listing, "fieldBackground", "dots")
        for peer in (board, cabinet):
            expect(peer.locator("html")).to_have_attribute("data-bg", "dots")
        listing.get_by_role("button", name="Отменить", exact=True).click()
        for peer in (board, listing, cabinet):
            expect(peer.locator("html")).to_have_attribute("data-bg", "none")

        choose(listing, "fieldBackground", "lines")
        expect(board.locator("html")).to_have_attribute("data-bg", "lines")
        switch.uncheck()
        expect(html).to_have_attribute("data-bg", "lines")
        expect(listing.locator("body")).not_to_have_css("background-image", "none")
        for peer in (board, cabinet):
            expect(peer.locator("html")).to_have_attribute("data-bg", "none")
        choose(listing, "fieldAccent", "inf")
        expect_menu_surface(listing)
        settings(board)
        board.get_by_role("switch", name="Применять везде").uncheck()
        choose(board, "fieldTheme", "dark")
        choose(board, "fieldBackground", "big")
        expect_menu_surface(board)

        # На том же адресе список и рабочая область сменяются без перезагрузки.
        board.get_by_role("button", name="Настройки", exact=True).click()
        board.locator("#bdBack").click()
        expect(board.locator("#screenList")).to_be_visible()
        seen(board, "light", "inf")
        expect(board.locator("html")).to_have_attribute("data-bg", "lines")
        board.reload()
        settings(board)
        expect(board.get_by_role("switch", name="Применять везде")).not_to_be_checked()
        expect(board.locator('#fieldBackground input[value="lines"]')).to_be_checked()
        board.keyboard.press("Escape")
        board.keyboard.press("Escape")
        board.locator('.bl-card[data-board="lera"] .bl-card-name').click()
        expect(board.locator("#screenBoard")).to_be_visible()
        expect(board.locator("html")).to_have_attribute("data-theme", "dark")
        expect(board.locator("html")).to_have_attribute("data-bg", "big")

        choose(cabinet, "fieldBackground", "dots")
        expect(html).to_have_attribute("data-bg", "lines")
        expect(board.locator("html")).to_have_attribute("data-bg", "big")
        switch.check()
        expect(html).to_have_attribute("data-bg", "dots")
        with new_device(browser, cloud, base) as second:
            second_board = board_page(second, base, "lera")
            expect(second_board.locator("html")).to_have_attribute("data-bg", "big")
            second_board.locator("#bdBack").click()
            expect(second_board.locator("html")).to_have_attribute("data-bg", "dots")


def check_legacy_background(browser, base):
    cloud = Cloud()
    old_home = {"mode":"light", "accent":None}
    cloud.settings["themeProfile"] = {"home":old_home, "sections":{"cabinet":{"mode":"dark"}}}
    with new_device(browser, cloud, base) as ctx:
        home = ctx.new_page()
        home.goto(base + "/test-blank")
        home.evaluate("""old => {
            const owner = JSON.parse(localStorage.getItem('sb-fixture-auth-token')).user.id;
            const key = 'mathh:theme-profile:v1:';
            localStorage.setItem('bgPreset', 'lines');
            localStorage.setItem(key+'legacyOwner', JSON.stringify(owner));
            localStorage.setItem(key+'legacyHome', JSON.stringify(old.home));
            localStorage.setItem(key+'data:'+owner, JSON.stringify(old));
            localStorage.setItem(key+'mirror', JSON.stringify({owner, home:old.home}));
        }""", cloud.settings["themeProfile"])
        home.goto(base + "/index.html")
        settings(home)
        expect(home.locator('#fieldBackground input[value="lines"]')).to_be_checked()
        cabinet = ctx.new_page()
        cabinet.goto(base + "/cabinet.html#/settings")
        expect(cabinet.get_by_role("switch", name="Применять везде")).not_to_be_checked()
        choose(home, "fieldBackground", "dots")
        expect(cabinet.locator("html")).to_have_attribute("data-bg", "lines")
        home.wait_for_function("""() => {
            const key = 'mathh:theme-profile:v1:data:' + MathhThemeProfile.info().ownerId;
            return JSON.parse(localStorage.getItem(key))?.home?.background === 'dots';
        }""")
        with new_device(browser, cloud, base) as other:
            account = other.new_page()
            account.goto(base + "/cabinet.html#/settings")
            expect(account.locator('#fieldBackground input[value="lines"]')).to_be_checked()


def check_guest(browser, base):
    with browser.new_context(color_scheme="light") as ctx:
        ctx.route("https://**/*", lambda route: route.abort())
        home = ctx.new_page()
        home.goto(base + "/index.html")
        settings(home)
        switch = home.get_by_role("switch", name="Применять везде")
        expect(switch).to_be_checked()
        switch.uncheck()
        choose(home, "fieldTheme", "dark")
        home.reload()
        settings(home)
        expect(switch).not_to_be_checked()
        expect(home.locator("html")).to_have_attribute("data-theme", "dark")
        work = ctx.new_page()
        work.goto(base + "/works.html")
        work.locator("#themeToggle.field-settings-trigger").click()
        expect(work.get_by_role("switch", name="Применять везде")).to_be_checked()
        expect(work.locator("html")).to_have_attribute("data-theme", "light")
        work.get_by_role("switch", name="Применять везде").uncheck()
        choose(work, "fieldBackground", "dots")
        work.goto(base + "/work.html")
        expect(work.locator("html")).to_have_attribute("data-bg", "dots")
        expect(home.locator("html")).to_have_attribute("data-bg", "grid")
        work.goto(base + "/deck-guide.html")
        expect(work.locator("html")).to_have_attribute("data-bg", "none")


if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine, width in ((pw.chromium, 1150), (pw.webkit, 390)):
            with engine.launch() as browser:
                check(browser, url, width)
                check_guest(browser, url)
                check_board_list(browser, url, width)
                check_legacy_background(browser, url)
                print(engine.name, "— общий выбор, отдельные разделы и отмена: готово", flush=True)
