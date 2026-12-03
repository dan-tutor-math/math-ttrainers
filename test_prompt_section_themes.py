"""Оформление независимых окон преподавателя и двух телефонов."""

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


def section(page, scope):
    page.locator("#fieldThemeScope").select_option(scope)


def check_schedule_window(browser, base):
    cloud = Cloud()
    with new_device(browser, cloud, base) as ctx:
        first, schedule = ctx.new_page(), ctx.new_page()
        schedule.add_init_script("""window.BroadcastChannel = undefined;
            window.addEventListener('storage', e => e.stopImmediatePropagation(), true);""")
        for page in (first, schedule):
            page.goto(base + "/cabinet.html#/settings")
            expect(page.locator("#fieldThemeScope")).to_have_value("section")
        choose(schedule, "fieldAccent", "rus")
        section(first, "home")
        choose(first, "fieldTheme", "dark")
        first.wait_for_function("() => MathhThemeProfile.get('home').mode === 'dark'")
        schedule.route("**/rest/v1/teacher_settings?*", lambda route: route.abort())
        schedule.evaluate("window.dispatchEvent(new Event('focus'))")
        schedule.wait_for_function("() => MathhThemeProfile.get('home').mode === 'dark'")
        seen(schedule, "light", "rus")


def check(browser, base, width):
    cloud = Cloud()
    cloud.settings["themeProfile"] = {"home":{"mode":"light", "accent":{"id":"math"}, "background":"none"}}
    with new_device(browser, cloud, base) as ctx:
        def cabinet():
            page = ctx.new_page()
            page.goto(base + "/cabinet.html#/settings")
            expect(page.locator("#fieldThemeScope")).to_have_value("section")
            return page
        first, second = cabinet(), cabinet()
        first.set_viewport_size({"width":width, "height":840})
        board = board_page(ctx, base, "kostya", "s1")
        trainer = ctx.new_page()
        trainer.goto(base + "/oge7.html")
        trainer.locator("#themeToggle.field-settings-trigger").click()
        for other in (first, second, board, trainer):
            seen(other, "light", "math")
        choose(first, "fieldTheme", "dark")
        choose(first, "fieldAccent", "eng")
        choose(first, "fieldBackground", "dots")
        seen(first, "dark", "eng")
        expect_menu_surface(trainer)
        for other in (second, board, trainer):
            seen(other, "light", "math")
        second.reload()
        seen(second, "light", "math")
        third = cabinet()
        seen(third, "dark", "eng")
        expect(third.locator("html")).to_have_attribute("data-bg", "dots")
        choose(second, "fieldAccent", "phys")
        seen(cabinet(), "light", "phys")
        seen(first, "dark", "eng")
        choose(first, "fieldAccent", "rus")
        choose(first, "fieldAccent", "eng")
        section(first, "home")
        choose(first, "fieldAccent", "soc")
        seen(first, "dark", "eng")
        seen(trainer, "light", "math")
        seen(board, "light", "math")
        new = ctx.new_page()
        new.goto(base + "/oge7.html")
        seen(new, "light", "soc")

        section(trainer, "tab")
        choose(trainer, "fieldAccent", "rus")
        trainer.get_by_label("Тема", exact=True).select_option("dark")
        trainer.goto(base + "/oge8.html")
        seen(trainer, "dark", "rus")
        with trainer.expect_popup() as popup:
            trainer.evaluate("window.open('oge8.html', '_blank'); void 0")
        seen(popup.value, "light", "soc")
        popup.value.close()
        trainer.goto(base + "/works.html")
        seen(trainer, "dark", "rus")
        trainer.goto(base + "/oge8.html")
        trainer.reload()
        seen(trainer, "dark", "rus")
        trainer.locator("#themeToggle.field-settings-trigger").click()
        trainer.locator("#fieldThemeScopeReset").click()
        seen(trainer, "light", "math")
        seen(new, "light", "soc")

        settings(board)
        expect(board.locator("#fieldThemeScope")).to_have_value("board")
        choose(board, "fieldAccent", "inf")
        seen(board, "light", "inf")
        listing = ctx.new_page()
        listing.goto(base + "/boards.html")
        settings(listing)
        expect(listing.locator("#fieldThemeScope")).to_be_visible()
        expect(listing.locator("html")).to_have_attribute("data-bg", "none")
        choose(listing, "fieldBackground", "lines")
        expect(listing.locator("html")).to_have_attribute("data-bg", "lines")
        expect(board.locator("html")).to_have_attribute("data-bg", "none")

        with new_device(browser, cloud, base) as other:
            account = other.new_page()
            account.goto(base + "/cabinet.html#/settings")
            seen(account, "dark", "eng")
            seen(board_page(other, base, "kostya", "s1"), "light", "inf")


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
        expect(cabinet.locator("#fieldThemeScope")).to_have_value("section")
        section(home, "home")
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
        choose(home, "fieldTheme", "dark")
        home.reload()
        settings(home)
        expect(home.locator("#fieldThemeScope")).to_have_value("section")
        expect(home.locator("html")).to_have_attribute("data-theme", "dark")
        work = ctx.new_page()
        work.goto(base + "/works.html")
        work.locator("#themeToggle.field-settings-trigger").click()
        expect(work.locator("#fieldThemeScope")).to_have_value("section")
        expect(work.locator("html")).to_have_attribute("data-theme", "light")
        choose(work, "fieldBackground", "dots")
        work.goto(base + "/work.html")
        expect(work.locator("html")).to_have_attribute("data-bg", "dots")
        expect(home.locator("html")).to_have_attribute("data-bg", "big")
        work.goto(base + "/deck-guide.html")
        expect(work.locator("html")).to_have_attribute("data-bg", "none")


def check_phones(browser, url, devices):
    cloud = Cloud()
    original = {"home":{"mode":"light", "accent":{"id":"math"}, "background":"dots"},
                "boards":{"cloud-kostya":{"mode":"light","accent":{"id":"rus"}}}}
    cloud.settings["themeProfile"] = original
    with new_device(browser, cloud, url, **devices["iPhone 13"]) as iphone, new_device(
        browser, cloud, url, **devices["Pixel 7"]) as android:
        apple = iphone.new_page()
        apple.goto(url + "/cabinet.html#/settings")
        google = android.new_page()
        google.goto(url + "/index.html")
        settings(google)
        for page in (apple, google):
            seen(page, "light", "math")
            expect(page.locator("#fieldThemeScopeSource")).to_have_text("Оформление на этом телефоне")
        choose(apple, "fieldTheme", "dark")
        choose(apple, "fieldAccent", "eng")
        choose(google, "fieldAccent", "phys")
        seen(apple, "dark", "eng")
        seen(google, "light", "phys")
        board = board_page(iphone, url, "kostya", "s1")
        seen(board, "dark", "eng")
        expect(board.locator("html")).to_have_attribute("data-board-paper", "light")
        board.evaluate("openTrainerInPanel('oge6','oge6.html','ОГЭ 6')")
        preview = board.frame_locator("#bdTrainersIframe").locator("html")
        expect(preview).to_have_attribute("data-theme", "light")
        expect(preview).to_have_attribute("data-mathh-accent", "rus")
        assert board.evaluate("MathhAccent.taskAccent().id") == "rus"
        train = iphone.new_page()
        def record_early_theme(route):
            response = route.fetch()
            probe = "window.earlyTheme=[document.documentElement.dataset.theme, MathhAccent.get()?.id];"
            route.fulfill(response=response, body=probe + response.text())
        train.route("**/mathh-theme-profile.js", record_early_theme)
        train.goto(url + "/oge7.html")
        seen(train, "dark", "eng")
        train.wait_for_function("() => !!window.earlyTheme")
        assert train.evaluate("earlyTheme") == ["dark", "eng"]
        choose(apple, "fieldAccent", "inf")
        seen(board, "dark", "inf")
        seen(train, "dark", "inf")
        train.set_viewport_size({"width":850, "height":390})
        train.reload()
        seen(train, "dark", "inf")
        seen(google, "light", "phys")
        google.get_by_role("button", name="Вернуть синий цвет").click()
        russian = android.new_page()
        russian.goto(url + "/rus_oge.html?n=2")
        seen(russian, "light", "math")
        seen(apple, "dark", "inf")
        assert cloud.settings["themeProfile"] == original, cloud.settings
        with new_device(browser, cloud, url) as desktop:
            first = desktop.new_page()
            first.goto(url + "/cabinet.html#/settings")
            seen(first, "light", "math")
            seen(board_page(desktop, url, "kostya", "s1"), "light", "rus")


if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine, width in ((pw.chromium, 1150), (pw.webkit, 390)):
            with engine.launch() as browser:
                check_schedule_window(browser, url)
                check(browser, url, width)
                check_phones(browser, url, pw.devices)
                check_guest(browser, url)
                check_legacy_background(browser, url)
                print(engine.name, "— независимые окна, вкладка и сохранение оформления: готово", flush=True)
