"""Постоянная ссылка ученика в короткой карточке, окне занятия и полной карточке."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from test_prompt_b1_student_memory import PETYA, VANYA, STATE, db, new_context
from test_prompt_cabinet_links import FIXED_NOW_JS, L_GUEST, L_NEXT, L_YDAY, seed
from test_prompt_lesson_reports import QuietHandler


def shot(node, name):
    if folder := os.getenv("CALL_PREVIEW_SHOTS"):
        node.screenshot(path=str(Path(folder) / (name + ".png")), animations="disabled",
                        style=".cab-window-tray { visibility:hidden !important }")


def check(browser, base, width):
    data = seed()
    data["boards"].append(dict(data["boards"][0], id="bd-vanya", title="Доска Вани"))
    STATE["db"] = json.dumps(data)
    first = "https://telemost.yandex.ru/j/1000000000"
    second = "https://zoom.us/j/123456789?pwd=example"
    own = "https://meet.example.org/petya#lesson"
    with new_context(browser, bar_open=False) as ctx:
        ctx.add_init_script(FIXED_NOW_JS)
        ctx.add_init_script("localStorage.setItem('mathh:cabinet:window-motion','off')")
        ctx.add_init_script("localStorage.setItem('cabinet:schedule:view','list')")
        page = ctx.new_page()
        page.set_viewport_size({"width":width, "height":840})
        page.emulate_media(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        schedule = base + "/cabinet.html#/schedule/2026-11-16"
        ready = "() => document.querySelector('#scSteps .sc-step.ok') && !document.querySelector('#scSteps .sc-step.run')"
        page.goto(schedule)
        page.wait_for_function(ready)
        quick = page.get_by_role("dialog", name="Ученик на занятии")
        panel = page.get_by_role("dialog", name="Занятие", exact=True)
        card = page.get_by_role("dialog", name="Карточка ученика")
        edit = page.get_by_role("dialog", name="Ссылка на звонок")
        field = edit.get_by_role("textbox", name="Адрес встречи")
        save = edit.get_by_role("button", name="Сохранить")
        add = lambda win: win.get_by_role("button", name="Добавить ссылку на звонок")
        link = lambda win: win.get_by_role("link", name="Открыть звонок")
        pencil = lambda win: win.get_by_role("button", name="Изменить ссылку на звонок")

        row = page.locator(f'.rw-row[data-id="{L_YDAY}"]')
        row.locator('.rw-p[data-pid="p2"] .nm').click()
        expect(quick.locator('[data-lesson-timing="start-hours"]')).to_be_visible()
        expect(add(quick)).to_be_visible()
        if width > 600:
            shot(quick, "короткая-без-ссылки")
        add(quick).click()
        field.fill("javascript:alert(1)")
        save.click()
        expect(field).to_have_attribute("aria-invalid", "true")
        expect(edit).to_be_visible()
        field.fill(first)
        if width > 600:
            shot(edit, "ввод-ссылки")
        save.click()
        expect(link(quick)).to_have_attribute("href", first)
        expect(edit).to_have_count(0)
        if width > 600:
            shot(quick, "короткая-со-ссылкой")
        ctx.route(first, lambda route: route.fulfill(body="Тестовая страница звонка"))
        with page.expect_popup() as popup:
            link(quick).click()
        popup.value.wait_for_load_state()
        assert popup.value.url == first and popup.value.evaluate("!window.opener")
        popup.value.close()
        expect(quick).to_be_visible()
        quick.get_by_role("button", name="Открыть занятие").click()
        expect(link(panel)).to_have_attribute("href", first)
        panel.get_by_role("link", name="Открыть карточку").click()
        expect(link(card)).to_have_attribute("href", first)
        pencil(card).click()
        field.fill(second.removeprefix("https://"))
        save.click()
        expect(link(card)).to_have_attribute("href", second)
        expect(link(panel)).to_have_attribute("href", second)
        if width > 600:
            shot(card, "полная-карточка")
        card.get_by_role("button", name="Закрыть карточку").click()
        expect(card).to_have_count(0)
        panel.locator(f'[data-pick="{PETYA}"]').click()
        expect(link(panel)).to_have_count(0)
        expect(add(panel)).to_be_visible()
        panel.get_by_role("link", name="Открыть карточку").click()
        add(card).click()
        field.fill(own)
        save.click()
        expect(link(card)).to_have_attribute("href", own)
        card.get_by_role("button", name="Закрыть карточку").click()
        expect(card).to_have_count(0)
        expect(link(panel)).to_have_attribute("href", own)
        panel.locator(f'[data-pick="{VANYA}"]').click()
        expect(link(panel)).to_have_attribute("href", second)
        # Обычная запись настроек не должна затереть ссылки обоих учеников.
        assert page.evaluate("() => TeacherSettings.set({ lessonMin:75 })")
        assert db()["teacher_settings"][0]["settings"]["studentCallLinks"] == {VANYA:second, PETYA:own}
        page.reload()
        page.wait_for_function(ready)
        next_name = page.locator(f'.rw-row[data-id="{L_NEXT}"] .nm')
        next_name.evaluate("el => el.scrollIntoView({block:'center', inline:'center'})")
        next_name.click()
        expect(link(quick)).to_have_attribute("href", second)
        scroll = quick.locator(".cab-window-scroll")
        resize = quick.get_by_role("button", name="Изменить размер окна стрелками")
        for _ in range(4):
            resize.press("Shift+ArrowUp")
        assert scroll.evaluate("el => el.scrollHeight > el.clientHeight")
        expect(scroll).to_have_css("scrollbar-width", "none")
        expect(scroll).to_have_css("overflow-y", "auto")
        open_button = quick.get_by_role("button", name="Открыть занятие")
        open_button.scroll_into_view_if_needed()
        assert scroll.evaluate("el => el.scrollTop > 0")
        open_button.click()
        expect(link(panel)).to_have_attribute("href", second)
        if width > 600:
            shot(panel, "окно-занятия")
        pencil(panel).click()
        field.fill(own)
        edit.get_by_role("button", name="Отмена").click()
        expect(link(panel)).to_have_attribute("href", second)
        pencil(panel).click()
        STATE["offline"] = True
        field.fill(first)
        save.click()
        try:
            expect(edit.get_by_role("status")).to_contain_text("сервер")
        finally:
            STATE["offline"] = False
        expect(field).to_have_value(first)
        save.click()
        expect(link(panel)).to_have_attribute("href", first)
        pencil(panel).click()
        edit.get_by_role("button", name="Убрать ссылку").click()
        expect(add(panel)).to_be_visible()
        assert db()["teacher_settings"][0]["settings"]["studentCallLinks"] == {PETYA:own}
        panel.get_by_role("button", name="Закрыть", exact=True).click()
        expect(panel).to_have_count(0)
        guest_name = page.locator(f'.rw-row[data-id="{L_GUEST}"] .nm')
        guest_name.evaluate("el => el.scrollIntoView({block:'center', inline:'center'})")
        guest_name.click()
        expect(quick.locator("cab-student-call")).to_have_count(0)
        quick.get_by_role("button", name="Открыть занятие").click()
        expect(panel.locator("cab-student-call")).to_have_count(0)
        # При одновременной записи отдельные карточки и настройки делят одну строку.
        page.evaluate("""async ([vanya, petya, first, second, own]) => {
            const owner = (await CabinetCloud.currentUser()).id;
            await Promise.all([
                CabinetCloud.saveStudentCall(owner, vanya, first, ''),
                CabinetCloud.saveStudentCall(owner, petya, second, own),
                TeacherSettings.set({ lessonMin:90 })
            ]);
        }""", [VANYA, PETYA, first, second, own])
        settings = db()["teacher_settings"][0]["settings"]
        assert settings["studentCallLinks"] == {VANYA:first, PETYA:second} and settings["lessonMin"] == 90
        assert not errors, errors


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=Path(__file__).resolve().parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine, width in [(pw.chromium, 1280), (pw.webkit, 390)]:
                browser = engine.launch()
                check(browser, f"http://127.0.0.1:{server.server_port}", width)
                browser.close()
                print(f"[OK] {engine.name}, {width} px — добавление, переход, правка и сохранение ссылок двух учеников")
        finally:
            server.shutdown()
