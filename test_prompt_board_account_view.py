"""Последний вид доски восстанавливается в чистом профиле по аккаунту."""
from copy import deepcopy

from playwright.sync_api import sync_playwright

from test_prompt_view_tabs import BOOT_JS, boot, close_to, local_server, new_page, open_b, scroll, settle, view_center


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

        # Старый вид становится доступен по общему ID без новой прокрутки.
        reopened.evaluate("""() => {
            getDB().boards.find(board => board.id === 'bA').cloudBoardId = 'common-board';
        }""")
        open_b(reopened, "bA")
        assert "cloud:common-board" in settings["teacher"]["boardViews"], (
            settings, reopened.evaluate("() => [B.id, B.cloudBoardId, B.view, CURRENT_USER?.id]")
        )
        # Импорт с сервера создаёт в другом браузере карточку с другим локальным ID.
        with browser.new_context() as clean:
            imported = tab(clean, "teacher", seed=True)
            imported.evaluate("""async () => {
                const board = {
                    id: 'imported-board', name: 'Та же доска из облака',
                    cloudBoardId: 'common-board', objects: [], imageLib: []
                };
                getDB().boards.push(board);
                touchBoard(board);
                await idbSaveDB();
                CabinetCloud.getSettings = async owner => {
                    await new Promise(resolve => setTimeout(resolve, 350));
                    return window.readTestSettings(owner);
                };
            }""")
            open_b(imported, "imported-board")
            assert close_to(second_center, view_center(imported)), (
                "Вид облачной доски потерян из-за другого локального ID",
                second_center, view_center(imported), imported.evaluate("() => [B.cloudBoardId, B.view]"),
            )

            scroll(reopened, -1500, 1000)
            cloud_center = view_center(reopened)
            settle(reopened)
            imported.evaluate("() => { CabinetCloud.getSettings = window.readTestSettings; }")
            imported.locator("#bdBack").click()
            open_b(imported, "imported-board")
            assert close_to(cloud_center, view_center(imported)), "Не подхватилась свежая позиция с другого устройства"

            # При медленной сети первая показанная позиция уже берётся из браузера.
            imported.evaluate("""() => {
                CabinetCloud.getSettings = () => new Promise(resolve => { window.finishAccountView = resolve; });
            }""")
            imported.locator("#bdBack").click()
            imported.evaluate("() => { openBoard('imported-board'); }")
            imported.wait_for_function("() => boardActive && viewReady && B?.id === 'imported-board'", timeout=1000)
            assert close_to(cloud_center, view_center(imported)), "При медленной сети открылась другая часть доски"
            imported.evaluate("""() => window.finishAccountView({boardViews: {
                'cloud:common-board': {x: 100, y: 200, zoom: 1, at: Date.now() + 1000}
            }})""")
            imported.wait_for_timeout(150)
            assert close_to(cloud_center, view_center(imported)), "Поздний ответ передвинул открытую доску"
        assert not errors, errors
    finally:
        first.close()
        second.close()
        unrelated.close()


def run_direct_reload(browser):
    with browser.new_context() as context:
        errors = []
        page = new_page(context, errors)
        boot(page, seed=True)
        open_b(page, "bA")
        scroll(page, 1800, 1300)
        saved = view_center(page)
        page.reload()
        page.evaluate(BOOT_JS)
        page.wait_for_function("() => boardActive && viewReady && B?.id === 'bA'", timeout=3000)
        assert page.evaluate("() => sessionStorage.getItem('boardsAutoOpenAttempt')") == "bA"
        page.reload()
        page.evaluate(BOOT_JS)
        page.wait_for_function("() => boardActive && viewReady && B?.id === 'bA'", timeout=3000)
        assert close_to(saved, view_center(page)), "Быстрое обновление ссылки потеряло вид доски"

        assert page.evaluate("""() => {
            const latest = readLocalViews().bA;
            writeLocalView('bA', { ...latest, cx: latest.cx + 1800, at: latest.at - 1 });
            return readLocalViews().bA.cx === latest.cx;
        }"""), "Отложенное сохранение старой вкладки перезаписало свежую позицию"

        # Метка после аварийного закрытия остаётся, обычный выход её снимает.
        page.add_init_script("sessionStorage.setItem('boardsAutoOpenAttempt', 'bA')")
        page.reload()
        page.evaluate(BOOT_JS)
        page.wait_for_function("() => !location.hash && getDB().boards.length === 2", timeout=3000)
        assert not page.evaluate("() => boardActive"), "После сбоя снова запустилось автооткрытие"
        assert not errors, errors


if __name__ == "__main__":
    with local_server(), sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        run(browser)
        run_direct_reload(browser)
    print("готово — вид доски между профилями и вкладками, медленная сеть и обновление ссылки")
