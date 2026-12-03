"""Первый видимый кадр обычного тренажёра и меню досок классического кабинета."""
from playwright.sync_api import expect, sync_playwright

from test_prompt_student_board_themes import Cloud, new_device, site


PROFILE = {"home": {"mode": "light", "accent": {"id": "math"}, "background": "none"},
           "sections": {key: {"mode": "dark", "accent": {"id": "eng"}, "background": "dots"}
                        for key in ("trainers", "boardList")}}

# Записываем видимые состояния на кадрах браузера, включая время до DOMContentLoaded.
WATCH = """(() => {
    window.openingFrames = [];
    function seen(el) {
        return el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility === 'visible';
    }
    function take() {
        const get = selector => document.querySelector(selector);
        const gear = get('#themeToggle');
        const root = document.documentElement;
        const state = {
            trainer: !!seen(get('.wrap')) && !!gear,
            gear: !!seen(gear) && gear.classList.contains('field-settings-trigger') &&
                getComputedStyle(gear, '::after').content === '""',
            home: !!get('.workspace-home'),
            list: !!seen(get('#blSearch')),
            cards: get('#blGrid')?.childElementCount || 0,
            loginLoading: !!seen(get('#authGate #agLoading')) && !!seen(get('#authGate .ag-logo')),
            theme: root?.dataset.theme, accent: root?.dataset.mathhAccent, bg: root?.dataset.bg
        };
        if (JSON.stringify(state) !== JSON.stringify(openingFrames.at(-1))) openingFrames.push(state);
        requestAnimationFrame(take);
    }
    requestAnimationFrame(take);
})();"""


def two_frames(page):
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def sample_start(page):
    # WebKit может отложить сам кадр до открытия скрытого документа.
    # В таком случае завершаем задержку ресурса, как это сделала бы сеть.
    page.evaluate("""() => new Promise(done => {
        requestAnimationFrame(() => requestAnimationFrame(done));
        setTimeout(done, 100);
    })""")


def check_frames(page, screen):
    two_frames(page)
    frames = page.evaluate("openingFrames")
    shown = [frame for frame in frames if frame[screen]]
    assert shown, (screen, frames)
    assert all((f["theme"], f["accent"], f["bg"]) == ("dark", "eng", "dots") for f in shown), shown
    if screen == "trainer":
        assert all(f["gear"] and f["home"] for f in shown), shown
    else:
        assert all(f["cards"] > 0 and f["home"] for f in shown), shown
        assert not any(f["loginLoading"] for f in frames), frames


def trainer(ctx, base, filename):
    page = ctx.new_page()
    if filename == "oge6.html":
        page.goto(base + "/index.html?subject=math&exam=oge")
    waiting = []
    page.route("**/field-settings.js", lambda route: waiting.append(route))
    if filename == "oge6.html":
        page.locator('#topics a[href="oge6.html"]').click(no_wait_after=True)
    else:
        page.goto(base + "/" + filename, wait_until="commit")
    page.locator("#themeToggle.theme-toggle").wait_for(state="attached")
    page.wait_for_function("() => document.readyState !== 'loading'")
    sample_start(page)
    assert waiting, filename
    waiting.pop().continue_()
    page.locator("#themeToggle.field-settings-trigger").wait_for()
    check_frames(page, "trainer")
    page.locator("#themeToggle").click()
    expect(page.locator("#trainerFieldSettings")).to_be_visible()
    # При реальном обрыве предупреждение на кнопке по-прежнему нужно ученику.
    page.evaluate("window.dispatchEvent(new Event('offline'))")
    expect(page.locator(".ts-share-btn.ts-offline")).to_be_visible()
    page.close()


def boards(ctx, base):
    page = ctx.new_page()
    page.goto(base + "/cabinet.html#/schedule")
    page.locator("#tabSchedule").wait_for()
    waiting = []
    page.route("**/boards-cloud.js", lambda route: waiting.append(route))
    page.get_by_role("link", name="Доски", exact=True).click(no_wait_after=True)
    page.locator("#blSearch").wait_for(state="attached")
    sample_start(page)
    assert waiting
    waiting.pop().continue_()
    page.locator('#blGrid [data-board="kostya"]').wait_for()
    check_frames(page, "list")
    page.locator("#blSearch").fill("Константин")
    expect(page.locator('#blGrid [data-board="kostya"]')).to_be_visible()
    page.close()


def delayed_auth(ctx, base):
    page = ctx.new_page()
    page.add_init_script("""window.rtGuard = client => {
        const listen = client.auth.onAuthStateChange.bind(client.auth);
        client.auth.onAuthStateChange = callback => listen(() => {
            (window.authCallbacks ||= []).push(() => callback('INITIAL_SESSION', null));
        });
        return client;
    };""")
    page.goto(base + "/boards.html")
    page.wait_for_function("() => window.authCallbacks?.length")
    expect(page.locator("#agLoading")).to_be_visible()
    expect(page.locator("#authGate .ag-logo")).to_be_hidden()
    expect(page.locator("#blSearch")).to_be_hidden()
    page.evaluate("window.authCallbacks.forEach(notify => notify())")
    expect(page.locator("#agRetryConnect")).to_be_visible()
    page.locator("#agUseOtherEmail").click()
    expect(page.locator("#agEmail")).to_be_visible()
    page.close()


def slow_settings(ctx, base):
    page = ctx.new_page()
    waiting = []
    page.route("**/field-settings.js", lambda route: waiting.append(route))
    page.goto(base + "/oge6.html", wait_until="domcontentloaded")
    task = page.locator(".mode-card").first
    task.wait_for()
    expect(page.locator("#themeToggle")).to_be_hidden()
    task.click()
    waiting.pop().continue_()
    page.locator("#themeToggle.field-settings-trigger").click()
    expect(page.locator("#trainerFieldSettings")).to_be_visible()
    page.close()


def run(engine, base):
    cloud = Cloud()
    cloud.settings["themeProfile"] = PROFILE
    width = 390 if engine.name == "webkit" else 1260
    with engine.launch() as browser, new_device(browser, cloud, base, viewport={"width": width, "height": 844}) as ctx:
        ctx.add_init_script(WATCH)
        trainer(ctx, base, "fraction_multiply.html")  # Первое открытие без локальной копии профиля.
        trainer(ctx, base, "oge6.html")
        boards(ctx, base)
        delayed_auth(ctx, base)
        slow_settings(ctx, base)
        page = ctx.new_page()
        page.goto(base + "/test-blank")
        page.evaluate("localStorage.removeItem('sb-fixture-auth-token')")
        page.goto(base + "/boards.html")
        expect(page.get_by_role("button", name="Войти", exact=True)).to_be_visible()
        expect(page.locator("#blSearch")).to_be_hidden()
        page.goto(base + "/addition.html?card=1")
        expect(page.locator("#trainerFieldSettings")).to_have_count(0)
    print(engine.name + " — готово")


if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            run(engine, url)
