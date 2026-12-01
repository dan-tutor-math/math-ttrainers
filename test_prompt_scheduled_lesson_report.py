"""После закрытия доски преподаватель возвращается к отчёту через расписание."""
import json
from datetime import datetime, timezone
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

import test_prompt_rus_board_check as board_fixture
from test_prompt_b1_student_memory import PETYA, VANYA, STATE, new_context
from test_prompt_cabinet_links import L_MORN, L_NEXT, L_YDAY, open_lesson, seed
from test_prompt_lesson_reports import QuietHandler, end_button, report_panel, shot, start


def check(browser, base, linked, width):
    data = seed()
    next(l for l in data["lessons"] if l["id"] == L_MORN)["start_min"] = None
    log = next(r for r in data["student_task_log"] if r["lesson_id"] == L_MORN)
    data["student_task_log"].append(dict(log, id="unlinked", task_key="gen:oge9:p2", lesson_id=None))
    STATE["db"] = json.dumps(data)
    ctx = new_context(browser, bind="browser")
    board, errors = board_fixture.open_board(ctx)
    board.unroute("https://**/*")
    begin = board.evaluate("new Date(2026, 10, 17, 15, 7).getTime()")
    board.clock.set_fixed_time(datetime.fromtimestamp(begin / 1000, timezone.utc))
    start(board, lesson=L_YDAY if linked else None)
    session = board.evaluate("StudentMemory.reportContext()")
    if not linked:
        board.locator('#smBar [data-sm="report"]').click()
        draft = report_panel(board)
        draft.get_by_role("textbox", name="Комментарий").fill("На доске начали уравнения")
        draft.get_by_role("button", name="Закрыть", exact=True).click()
    board.clock.set_fixed_time(datetime.fromtimestamp(begin / 1000 + 30 * 60, timezone.utc))
    end_button(board).click()
    board.get_by_role("button", name="Закрыть предложение").click()
    board.clock.set_fixed_time(datetime.fromtimestamp(begin / 1000 + 24 * 3600, timezone.utc))
    board.close()

    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("Кабинет: " + str(e)))
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size({"width":width, "height":820})
    page.add_init_script("localStorage.setItem('cabinet:schedule:view','list')")
    page.goto(base + "/cabinet.html#/schedule/2026-11-16")
    loaded = "() => document.querySelector('#scSteps .sc-step.ok') && !document.querySelector('#scSteps .sc-step.run')"
    page.wait_for_function(loaded)
    open_lesson(page, L_YDAY)
    side = page.get_by_role("dialog", name="Занятие", exact=True)
    button = side.get_by_role("button", name="Отчёт об уроке")
    if linked:
        shot(side, "занятие.png")
    button.click()
    panel = report_panel(page)
    expect(panel.locator(".lr-meta")).to_contain_text("Ваня")
    note = panel.get_by_role("textbox", name="Комментарий")
    expect(note).to_have_value("" if linked else "На доске начали уравнения")
    panel.get_by_role("button", name="№9", exact=True).click()
    note.fill("Решили два уравнения на доске.")
    panel.get_by_role("combobox", name="Оценка", exact=True).select_option("4")
    panel.get_by_role("button", name="Сохранить отчёт").click()
    expect(panel.get_by_role("status")).to_have_text("Отчёт сохранён")
    if linked:
        shot(panel, "отчёт.png")
    reports = "() => Object.keys(localStorage).filter(k=>k.startsWith('lessonReports:v1:') && k.includes(':report:')).map(k=>JSON.parse(localStorage[k]))"
    [stored] = page.evaluate(reports)
    assert (stored["lessonId"], stored["reportId"], stored["startedAt"], stored["endedAt"]) == (
        L_YDAY, session["reportId"], begin, begin + 30 * 60000), (stored, session)
    assert page.evaluate("StudentMemory.current()") is None

    page.wait_for_load_state("networkidle")
    page.reload()
    page.wait_for_function(loaded)
    open_lesson(page, L_YDAY)
    button.click()
    expect(note).to_have_value("Решили два уравнения на доске.")
    expect(panel.get_by_role("button", name="Убрать тему: ОГЭ №9")).to_be_visible()
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    side.locator(f'[data-pick="{PETYA}"]').click()
    button.click()
    expect(panel.locator(".lr-meta")).to_contain_text("Петя")
    expect(note).to_have_value("")
    panel.get_by_role("combobox", name="Оценка", exact=True).select_option("5")
    panel.get_by_role("button", name="Сохранить отчёт").click()
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    button.click()
    expect(panel.get_by_role("combobox", name="Оценка", exact=True)).to_have_value("5")
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    assert {(r["studentId"], r["lessonId"]) for r in page.evaluate(reports)} == {(VANYA, L_YDAY), (PETYA, L_YDAY)}

    start(page, PETYA, lesson=L_NEXT)
    open_lesson(page, L_MORN)
    button.click()
    expect(note).to_have_value("")
    expect(panel.locator(".lr-meta")).to_contain_text("18 нояб.")
    expect(panel.locator(".lr-meta")).not_to_contain_text("00:00")
    page.add_script_tag(url=base + "/lesson-homework.js")
    keys = page.evaluate("""async lid => {
        const report = LessonHomework.lessons(StudentMemory.reportOwner()).find(r => r.lessonId === lid);
        const history = await LessonHomework.history(report);
        return history.items.map(i => i.key);
    }""", L_MORN)
    assert keys == [log["task_key"]], keys
    assert page.evaluate("StudentMemory.current().lessonId") == L_NEXT
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    open_lesson(page, L_NEXT)
    # В будущем занятии Вани кнопка не появляется из-за чужой активной сессии.
    expect(side.locator(".sc-sp-name")).to_have_text("Ваня")
    expect(button).to_have_count(0)
    page.wait_for_load_state("networkidle")
    page.goto(base + "/cabinet.html#/students/" + VANYA)
    history = page.get_by_role("region", name="Отчёты об уроках")
    expect(history.get_by_role("button", name="Открыть")).to_have_count(1)
    expect(history).to_contain_text("Оценка 4/5")
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=Path(__file__).resolve().parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        base = board_fixture.BASE = f"http://127.0.0.1:{server.server_port}"
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine, width, linked in [(pw.chromium, 1280, True), (pw.webkit, 390, False)]:
                browser = engine.launch()
                check(browser, base, linked, width)
                browser.close()
                print(f"[OK] {engine.name}, {width} px — забытый отчёт с доски, два ученика и история")
        finally:
            server.shutdown()
