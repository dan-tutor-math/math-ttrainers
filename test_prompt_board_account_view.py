"""Последний вид доски восстанавливается в чистом профиле по аккаунту."""
from copy import deepcopy

from playwright.sync_api import sync_playwright

from test_prompt_view_tabs import boot, close_to, local_server, new_page, open_b, scroll, settle, view_center


def run(browser):
    settings = {}
    errors = []

    def tab(context, owner, seed=False):
        page = new_page(context, errors)
        boot(page, seed=seed)
        page.expose_function("readTestSettings", lambda owner: deepcopy(settings.get(owner, {})))

        def write(owner, current):
            settings[owner] = current

        page.expose_function("writeTestSettings", write)
        page.evaluate("""owner => {
            window.CURRENT_USER = { id: owner };
            window.CabinetCloud = {
                getSettings: window.readTestSettings,
                async changeSettings(owner, change) {
                    const settings = change(await window.readTestSettings(owner));
                    await window.writeTestSettings(owner, settings);
                    return settings;
                }
            };
        }""", owner)
        return page

    first = browser.new_context()
    second = browser.new_context()
    unrelated = browser.new_context()
    try:
        old = tab(first, "teacher", seed=True)
        open_b(old, "bA")
        scroll(old, -1800, 1300)
        first_center = view_center(old)
        settle(old)
        assert "bA" in settings["teacher"]["boardViews"]

        fresh = tab(second, "teacher", seed=True)
        fresh.set_viewport_size({"width": 1000, "height": 720})
        open_b(fresh, "bA")
        assert close_to(first_center, view_center(fresh)), (first_center, view_center(fresh), settings, fresh.evaluate("() => [window.CURRENT_USER?.id, B.view]"))
        scroll(fresh, -1300, 950)
        second_center = view_center(fresh)
        settle(fresh)
        assert settings["teacher"]["boardViews"]["bA"]["cx"] == second_center[0]
        old.close()

        open_b(fresh, "bB")
        assert not close_to(second_center, view_center(fresh)), "Вид перешёл на другую доску"
        scroll(fresh, 650, -700)
        other_center = view_center(fresh)
        settle(fresh)
        assert "bB" in settings["teacher"]["boardViews"]

        reopened = tab(first, "teacher")
        open_b(reopened, "bA")
        assert close_to(second_center, view_center(reopened)), "Старая вкладка затёрла новый вид"
        open_b(reopened, "bB")
        assert close_to(other_center, view_center(reopened)), "У второй доски потерялся вид"

        foreign = tab(unrelated, "another-teacher", seed=True)
        open_b(foreign, "bA")
        assert not close_to(second_center, view_center(foreign)), "Вид пересёк границу аккаунта"
        assert not errors, errors
    finally:
        first.close()
        second.close()
        unrelated.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as playwright:
        run(playwright.chromium.launch())
    print("готово — вид доски в двух независимых профилях, две доски и другой аккаунт")
