"""Подпись о локальной копии облачной доски, включая обрыв первой загрузки."""
from playwright.sync_api import expect, sync_playwright

import test_prompt10_shared_board_load as boards


SOURCE = "с сервера"
SAVED = "с сервера, сохранена локально"


def show_list(page, objects, setup=None):
    boards.boot(page, "T", objects, setup_js=setup)
    page.evaluate("document.getElementById('screenList').style.display = ''")


def check_copy(browser, base):
    contents = [boards.pen(1), boards.img("picture")]
    with browser.new_context() as ctx:
        page = boards.new_page(ctx)
        page.goto(base + "/boards.html")
        page.evaluate(boards.SEED_IDB, [[], "owner", None])
        page.reload()
        show_list(page, contents)
        card = page.locator('#blGrid [data-board="bShared"]')
        label = card.locator(".bl-from-server")
        expect(label).to_have_text(SOURCE, use_inner_text=True)
        card.click()
        page.wait_for_function(boards.LOADED)
        page.locator("#bdBack").click()
        expect(label).to_have_text(SAVED, use_inner_text=True)
        disk = boards.idb_get(page, "boarddata:bShared")
        assert {o["id"] for o in disk["objects"]} == {o["id"] for o in contents}
        assert next(o for o in disk["objects"] if o["id"] == "picture")["src"] == contents[1]["src"]
        page.reload()
        show_list(page, contents)
        expect(label).to_have_text(SAVED, use_inner_text=True)
        for theme in ("dark", "light"):
            page.evaluate("t => document.documentElement.dataset.theme = t", theme)
            assert label.evaluate("e => getComputedStyle(e).color") == card.locator(".bl-card-name").evaluate("e => getComputedStyle(e).color")
        # Открытие в истории осталось, а самой копии в хранилище уже нет.
        page.evaluate("() => idbDelete('boarddata:bShared')")
        page.evaluate("renderList()")
        # Дождаться именно завершения проверки ключей, даже если исходный текст уже совпал.
        page.evaluate("refreshLocalCopyLabels()")
        expect(label).to_have_text(SOURCE, use_inner_text=True)

    for mode in ("partial", "small"):
        with browser.new_context() as ctx:
            page = boards.new_page(ctx)
            if mode == "small":
                page.add_init_script("""Object.defineProperty(navigator, 'storage', {
                    configurable: true, value: {estimate: async () => ({quota: 52428800, usage: 0})}
                })""")
            page.goto(base + "/boards.html")
            page.evaluate(boards.SEED_IDB, [[], "owner", None])
            page.reload()
            setup = "() => { window.__fake.selectErrors = [false, ...Array(40).fill(true)]; }" if mode == "partial" else None
            objects = [boards.pen(i) for i in range(1100)] if mode == "partial" else contents
            show_list(page, objects, setup)
            card = page.locator('#blGrid [data-board="bShared"]')
            card.click()
            if mode == "partial":
                page.wait_for_function("window.__cloudDiffTest.loadState() === 'retry'")
            else:
                page.wait_for_function(boards.LOADED)
                assert page.evaluate("boardsCloudOnly()")
            page.locator("#bdBack").click()
            page.evaluate("refreshLocalCopyLabels()")
            expect(card.locator(".bl-from-server")).to_have_text(SOURCE, use_inner_text=True)
            if mode == "partial":
                page.reload()
                show_list(page, contents)
                page.evaluate("refreshLocalCopyLabels()")
                expect(card.locator(".bl-from-server")).to_have_text(SOURCE, use_inner_text=True)
                card.click()
                page.wait_for_function(boards.LOADED)
                page.locator("#bdBack").click()
                expect(card.locator(".bl-from-server")).to_have_text(SAVED, use_inner_text=True)


if __name__ == "__main__":
    with boards.local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                check_copy(browser, boards.BASE)
                print(engine.name, "— готово", flush=True)
