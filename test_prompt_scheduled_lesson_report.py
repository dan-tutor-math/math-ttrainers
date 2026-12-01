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


def seed_previous(page, session):
    day = 86400000
    before = session["startedAt"]
    def exam(n):
        return {"id":f"exam:oge:{n}", "exam":"oge", "name":f"№{n}", "label":f"ОГЭ №{n}"}
    def school(name):
        return {"id":"math:school:8:" + name, "name":name, "label":name}
    rows = []
    def add(offset, topics, note="", **overrides):
        record_id = "fixture-" + str(len(rows))
        rows.append(dict(session, **{"reportId":record_id, "lessonId":record_id, "startedAt":before-offset*day,
                                     "savedAt":before+offset*day, "topics":topics, "note":note, **overrides}))
    add(1, [exam(5), exam(6), school("Теорема Виета")], "Повторить замену переменной.")
    add(2, [school("Квадратные уравнения")], "Разобрали два способа решения.")
    add(3, [school("Алгебраические дроби")], "  ")
    add(4, [], rating=5, ratingScale=5)
    add(5, [exam(9)])
    add(6, [school("Рациональные уравнения")])
    add(7, [school("Слишком давнее занятие")])
    add(-1, [school("Более поздний урок")])
    add(0.1, [school("Черновик")], savedAt=None)
    add(0.2, [school("Чужой аккаунт")], owner="другой-аккаунт")
    add(0.3, [school("Другой ученик")], studentId=PETYA)
    add(1.5, [school("Дубль одного урока")], lessonId=rows[0]["lessonId"])
    page.evaluate("""rows => { for (const r of rows) {
        localStorage.setItem('lessonReports:v1:'+r.owner+':report:'+r.studentId+':'+r.reportId, JSON.stringify(r));
    }}""", rows)


def check_previous(panel):
    history = panel.get_by_role("region", name="История занятий")
    expect(history.locator(".lr-count")).to_have_text("6")
    expect(history.locator(".lr-past-row > span:nth-child(2)")).to_have_text([
        "ОГЭ №5, 6 · Теорема Виета", "Квадратные уравнения", "Алгебраические дроби",
        "Оценка 5/5", "ОГЭ №9", "Рациональные уравнения"])
    comments = history.get_by_role("button", name="Комментарий")
    expect(comments).to_have_count(2)
    first = history.get_by_text("Повторить замену переменной.")
    second = history.get_by_text("Разобрали два способа решения.")
    expect(first).to_be_hidden()
    comments.first.focus()
    comments.first.press("Enter")
    expect(first).to_be_visible()
    comments.last.click()
    expect(first).to_be_hidden()
    expect(second).to_be_visible()
    history.get_by_role("button", name="Предыдущие занятия").click()
    expect(second).to_be_hidden()
    history.get_by_role("button", name="Предыдущие занятия").click()
    expect(second).to_be_visible()
    comments.last.click()


def check_palette(page, panel, screenshot=None):
    subjects = page.evaluate("Object.keys(MathhAccent.colors)")
    choices = [(None, None), *((subject, None) for subject in subjects)]
    choices += [("custom", shade) for shade in ["#ffffff", "#000000", "#ffff00", "#bf3678"]]
    sample = """panel => {
        const css = selector => getComputedStyle(panel.querySelector(selector));
        const canvas = document.createElement('canvas').getContext('2d');
        function luminance(color) {
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
            const rgb = canvas.getImageData(0, 0, 1, 1).data.slice(0, 3);
            return Array.from(rgb, v => {
                const c = v / 255;
                return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
            }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        }
        const paper = getComputedStyle(panel).backgroundColor;
        const ratios = {};
        for (const [selector, surface] of [
            ['.lr-meta', paper], ['.lr-more', paper], ['.lr-count'], ['.lr-search'],
            ['.lr-past-row time', css('.lr-recent').backgroundColor], ['.lr-tabs [aria-pressed=true]'],
            ['.lr-choice button'], ['.lr-chip'], ['.lr-save:not(:disabled)']
        ]) {
            if (!panel.querySelector(selector)) continue;
            const style = css(selector);
            const a = luminance(style.color), b = luminance(surface || style.backgroundColor);
            ratios[selector] = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        }
        const probe = document.createElement('span');
        probe.style.color = 'var(--lesson-action-bg)';
        panel.append(probe);
        const action = getComputedStyle(probe).color;
        probe.remove();
        return {paper, tabs:css('.lr-tabs').backgroundColor, link:css('.lr-more').color, ratios,
                button:css('.lr-save').backgroundColor, action};
    }"""
    try:
        by_theme = {}
        for theme in ("light", "dark"):
            page.emulate_media(color_scheme=theme)
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            colors = []
            for preset, shade in choices:
                page.evaluate("([preset, shade]) => MathhAccent.set(preset, shade)", [preset, shade])
                result = panel.evaluate(sample)
                colors.append((result["paper"], result["tabs"], result["link"]))
                for element, ratio in result["ratios"].items():
                    assert ratio >= 4.5, (page.url, theme, preset, shade, element, ratio)
                if preset and panel.locator(".lr-save").is_enabled():
                    assert result["button"] == result["action"], (theme, preset, shade, result)
            assert len(set(colors[1:])) == len(choices) - 1, (theme, colors)
            by_theme[theme] = colors
            if page.locator("#cabPalettes").count():
                page.evaluate("MathhAccent.set(null)")
                backgrounds = []
                for subject in subjects + ["neutral"]:
                    pick = page.locator(f'#cabPalettes [data-palette="{subject}"]')
                    pick.evaluate("button => button.click()")
                    expect(pick).to_have_attribute("aria-pressed", "true")
                    result = panel.evaluate(sample)
                    backgrounds.append(result["paper"])
                    assert min(result["ratios"].values()) >= 4.5, (theme, subject, result)
                assert len(set(backgrounds[:-1])) == len(subjects)
                assert backgrounds[-1] == colors[0][0]
                page.evaluate("MathhAccent.set('custom', '#bf3678')")
            if page.evaluate("!!window.MathhGlass && !!window.MathhBg"):
                page.evaluate("MathhGlass.set('full')")
                assert "linear-gradient" in panel.evaluate("p => getComputedStyle(p).backgroundImage")
                for pattern in page.evaluate("MathhBg.presets.map(p => p.id)"):
                    page.evaluate("pattern => MathhBg.set(pattern)", pattern)
                    expect(panel).to_be_visible()
                    assert min(panel.evaluate(sample)["ratios"].values()) >= 4.5
                page.evaluate("MathhBg.set('auto'); MathhGlass.set('lite')")
                expect(panel).to_have_css("background-image", "none")
        assert all(a != b for a, b in zip(by_theme["light"], by_theme["dark"]))
        if screenshot:
            panel.locator(".lr-body").evaluate("el => el.scrollTop = 0")
            shot(panel, screenshot)
    finally:
        page.evaluate("MathhAccent.set(null)")
        page.emulate_media(color_scheme="light")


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
    seed_previous(board, session)
    board.locator('#smBar [data-sm="report"]').click()
    draft = report_panel(board)
    draft.get_by_role("button", name="По классам").click()
    if not linked:
        draft.get_by_role("textbox", name="Комментарий").fill("На доске начали уравнения")
    check_previous(draft)
    if linked:
        draft.locator(".lr-body").evaluate("el => el.scrollTop = 0")
        shot(draft, "доска-темы.png")
    check_palette(board, draft)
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
    page.wait_for_load_state("networkidle")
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
    check_previous(panel)
    panel.get_by_role("button", name="№9", exact=True).click()
    note.fill("Решили два уравнения на доске.")
    panel.get_by_role("combobox", name="Оценка", exact=True).select_option("4")
    panel.get_by_role("button", name="Сохранить отчёт").click()
    expect(panel.get_by_role("status")).to_have_text("Отчёт сохранён")
    check_palette(page, panel, "расписание-тёмная-тема.png" if linked else None)
    if linked:
        panel.locator(".lr-body").evaluate("el => el.scrollTop = 0")
        shot(panel, "отчёт.png")
    reports = """() => Object.keys(localStorage).filter(k=>k.startsWith('lessonReports:v1:') && k.includes(':report:'))
        .map(k=>JSON.parse(localStorage[k])).filter(r=>!r.reportId.startsWith('fixture-'))"""
    [stored] = page.evaluate(reports)
    assert (stored["lessonId"], stored["reportId"], stored["startedAt"], stored["endedAt"]) == (
        L_YDAY, session["reportId"], begin, begin + 30 * 60000), (stored, session)
    assert page.evaluate("StudentMemory.current()") is None

    page.wait_for_load_state("networkidle")
    page.reload()
    page.wait_for_function(loaded)
    page.wait_for_load_state("networkidle")
    open_lesson(page, L_YDAY)
    button.click()
    expect(note).to_have_value("Решили два уравнения на доске.")
    expect(panel.get_by_role("button", name="Убрать тему: ОГЭ №9")).to_be_visible()
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    side.locator(f'[data-pick="{PETYA}"]').click()
    expect(side.locator(".sc-sp-name")).to_have_text("Петя")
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
    page.wait_for_load_state("networkidle")
    saved = history.locator(f'[data-report-key$=":{session["reportId"]}"]')
    expect(saved).to_have_text("Открыть")
    expect(history).to_contain_text("Оценка 4/5")
    saved.scroll_into_view_if_needed()
    expect(saved).to_be_in_viewport()
    saved.click()
    check_previous(report_panel(page))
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
