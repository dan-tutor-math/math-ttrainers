"""Личная доска ученика из короткой карточки расписания."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from test_prompt_b1_student_memory import PETYA, STATE, new_context
from test_prompt108_board_answer_pad import LITE, SEED_JS
from test_prompt_board_lesson_schedule import TEACHER, session
from test_prompt_cabinet_links import FIXED_NOW_JS, L_BOARD, L_GUEST, L_YDAY, seed
from test_prompt_home_sign_in import mock_cloud, site


def check(browser, base, width):
    data = seed()
    STATE["db"] = json.dumps(data)
    with new_context(browser, bar_open=False) as ctx:
        ctx.add_init_script(FIXED_NOW_JS)
        ctx.add_init_script("localStorage.setItem('cabinet:schedule:view', 'list')")
        page = ctx.new_page()
        page.set_viewport_size({"width": width, "height": 850})
        page.emulate_media(reduced_motion="reduce")
        page.goto(base + "/cabinet.html#/schedule/2026-11-16")
        quick = page.get_by_role("dialog", name="Ученик на занятии")
        board = quick.get_by_role("link", name="Открыть доску")
        lesson = quick.get_by_role("button", name="Открыть занятие")
        panel = page.get_by_role("dialog", name="Занятие", exact=True)

        def open_person(lid, pid):
            page.locator(f'.rw-row[data-id="{lid}"] [data-pid="{pid}"] .nm').click()
            expect(lesson).to_be_visible()

        open_person(L_GUEST, "p7")
        expect(board).to_have_count(0)
        quick.get_by_role("button", name="Закрыть", exact=True).click()

        open_person(L_YDAY, "p3")
        expect(board).to_have_count(0)
        lesson.click()
        panel.get_by_role("button", name="Закрепить доску").click()
        panel.get_by_role("button", name="Доска Пети").click()
        expect(panel.get_by_role("link", name="Открыть доску")).to_be_visible()
        panel.get_by_role("button", name="Закрыть", exact=True).click()
        open_person(L_YDAY, "p3")
        expect(board).to_have_attribute("href", "boards.html#board=bd-petya")
        page.evaluate("id => CabinetCloud.updateStudent(id, {boards: []})", PETYA)
        expect(board).to_have_count(0)
        quick.get_by_role("button", name="Закрыть", exact=True).click()
        open_person(L_YDAY, "p2")
        expect(board).to_have_attribute("href", "boards.html#board=bd-vanya")
        quick.get_by_role("button", name="Закрыть", exact=True).click()

        # У этого занятия есть собственная доска, но короткая карточка ведёт на личную.
        page.locator('.sc-views button[data-v="grid"]').click()
        page.locator(f'.sc-plate[data-id="{L_BOARD}"] [data-p="{L_BOARD}|p8"]').click()
        expect(board).to_have_attribute("href", "boards.html#board=bd-vanya")
        expect(panel).to_have_count(0)
        assert quick.locator(".sc-sc-foot").evaluate("el => el.scrollWidth <= el.clientWidth")
        assert page.evaluate("StudentMemory.current()") is None
        if folder := os.getenv("QUICK_BOARD_SHOTS"):
            quick.screenshot(path=Path(folder) / f"Карточка-{width}.png", animations="disabled")

        # На доске используем настоящий SDK с тестовым входом и локальную копию доски.
        ctx.unroute("**/supabase-js.umd.js")
        mock_cloud(ctx)
        ctx.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript",
                  body="window.SUPABASE_CONFIG={url:'https://fixture.supabase.co',anonKey:'fixture'};"))
        page.evaluate("s => localStorage.setItem('sb-fixture-auth-token', JSON.stringify(s))", session(TEACHER))
        local = dict(LITE, id="local-vanya", cloudBoardId="bd-vanya", name="Доска Вани")
        page.evaluate(SEED_JS, [[local], {local["id"]: {"objects": [], "imageLib": []}}])
        board.click()
        expect(page.locator("#screenBoard")).to_be_visible()
        assert page.evaluate("getCurrentBoard().id") == local["id"]
        assert page.evaluate("StudentMemory.current()") is None


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 375)]:
            with engine.launch() as browser:
                check(browser, base, width)
                print(f"{engine.name}, {width} px — готово")
