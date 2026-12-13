#!/usr/bin/env python3
"""Строки расписания: набор времени и возврат к незаполненным строкам."""

from playwright.sync_api import expect, sync_playwright

from test_prompt_cabinet_schedule import (
    BASE, OTHER_ID, PAGE, TEACHER, WEEK, lessons, local_server, new_context,
    open_schedule, signed_in, wait_db,
)


def main():
    with local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = new_context(browser, viewport={"width": 320, "height": 800}, has_touch=True, is_mobile=True)
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        PAGE["p"] = page
        signed_in(page, "list")
        open_schedule(page)

        mon = page.locator(f".sc-day[data-day='{WEEK}']")
        tue = page.locator(".sc-day[data-day='2026-11-17']")
        plus = mon.get_by_role("button", name="Добавить строку")
        expect(plus).to_have_css("opacity", "1")
        expect(mon.locator(".rw-list > :last-child")).to_have_text("+")
        plus.tap()
        monday_drafts = mon.locator(".rw-row.draft")
        first = monday_drafts.first
        time = first.get_by_role("textbox", name="Время")
        expect(time).to_be_focused()
        expect(time).to_have_value("")
        expect(first.get_by_role("textbox", name="Ученики через запятую")).to_have_value("")
        time.press_sequentially("11")
        expect(time).to_have_value("11:")
        assert time.evaluate("el => el.selectionStart") == 3
        time.press_sequentially("30")
        expect(time).to_have_value("11:30")

        page.locator("#tabs [data-tab='settings']").tap()
        expect(page.locator("#tabSettings")).to_be_visible()
        page.locator("#tabs [data-tab='schedule']").tap()
        expect(time).to_have_value("11:30")
        expect(time).not_to_be_focused()

        plus.tap()
        expect(monday_drafts).to_have_count(2)
        second = monday_drafts.nth(1)
        expect(second.get_by_role("textbox", name="Время")).to_have_value("")
        second.get_by_role("textbox", name="Ученики через запятую").fill("Маша")
        tue.get_by_role("button", name="Добавить строку").tap()
        page.locator(".sc-views [data-v='grid']").tap()
        page.locator(".sc-views [data-v='list']").tap()
        page.goto(f"{BASE}/cabinet.html#/schedule/2026-11-23")
        expect(page.locator(".sc-day[data-day='2026-11-23']")).to_be_visible()
        open_schedule(page)
        expect(monday_drafts).to_have_count(2)
        expect(time).to_have_value("11:30")
        expect(second.get_by_role("textbox", name="Ученики через запятую")).to_have_value("Маша")
        expect(tue.locator(".rw-row.draft .rw-in-time")).to_have_value("")
        expect(tue.locator(".rw-row.draft .rw-in-names")).to_have_value("")
        assert lessons() == []

        # Некоторые мобильные клавиатуры присылают замену текста вместо insertText.
        time.fill("")
        time.evaluate("""el => {
            el.value = '12';
            el.setSelectionRange(2, 2);
            el.dispatchEvent(new InputEvent('input', {inputType: 'insertReplacementText', bubbles: true}));
        }""")
        expect(time).to_have_value("12:")
        assert time.evaluate("el => el.selectionStart") == 3
        time.press_sequentially("15")
        names = first.get_by_role("textbox", name="Ученики через запятую")
        names.fill("Петя")
        names.press("Enter")
        assert wait_db(lambda: len(lessons()) == 1, "занятие из черновика")
        assert lessons()[0]["start_min"] == 735
        expect(page.locator(".rw-in-names:focus")).to_be_visible()
        page.keyboard.press("Escape")
        expect(monday_drafts).to_have_count(1)
        expect(monday_drafts.first.get_by_role("textbox", name="Ученики через запятую")).to_have_value("Маша")

        existing = mon.locator(".rw-row:not(.draft)")
        existing.get_by_role("button", name="12:15", exact=True).tap()
        existing_time = existing.get_by_role("textbox", name="Время")
        existing_time.fill("")
        existing_time.press_sequentially("11")
        expect(existing_time).to_have_value("11:")
        existing_time.press("Backspace")
        expect(existing_time).to_have_value("11")
        existing_time.press_sequentially("00")
        expect(existing_time).to_have_value("11:00")
        existing_time.press("Enter")
        assert wait_db(lambda: lessons()[0]["start_min"] == 660, "новое время занятия")
        page.keyboard.press("Escape")

        # Нажатие на фон завершает ввод, даже если имя требует уточнения.
        names_cell = existing.locator(".rw-names")
        names_cell.tap(position={"x": names_cell.bounding_box()["width"] - 3, "y": 2})
        names = existing.get_by_role("textbox", name="Ученики через запятую")
        names.fill("Петя, Вася")
        expect(names).to_be_focused()
        mon.locator(".sc-dfoot > span").first.tap()
        expect(mon.locator(".sc-ask")).to_be_visible()
        expect(page.locator(".rw-in:focus")).to_have_count(0)
        mon.get_by_role("button", name="Отмена", exact=True).tap()
        expect(names).to_have_count(0)

        names_cell.tap(position={"x": names_cell.bounding_box()["width"] - 3, "y": 2})
        names.fill("Маша")
        mon.locator(".sc-dfoot > span").first.tap()
        expect(names).to_have_count(0)
        expect(existing.locator(".rw-names")).to_have_text("Маша Иванова")

        # При выходе из раздела вопрос о новом имени закрывается, введённое остаётся.
        pending = tue.locator(".rw-row.draft")
        pending.get_by_role("textbox", name="Время").fill("1430")
        unknown = pending.get_by_role("textbox", name="Ученики через запятую")
        unknown.fill("Вася")
        unknown.press("Enter")
        expect(tue.locator(".sc-ask")).to_be_visible()
        page.locator("#tabs [data-tab='settings']").tap()
        page.locator("#tabs [data-tab='schedule']").tap()
        expect(unknown).to_have_value("Вася")
        expect(tue.locator(".sc-ask")).to_have_count(0)
        unknown.press("Enter")
        tue.get_by_role("button", name="Оставить гостем").tap()
        assert wait_db(lambda: len(lessons()) == 2, "занятие с гостем")

        open_schedule(page)
        expect(pending).to_have_count(0)
        expect(monday_drafts).to_have_count(1)
        assert len(lessons()) == 2

        def switch_account(owner):
            page.evaluate("owner => localStorage.setItem('__fakesb_session', JSON.stringify({user:{id:owner,email:'t@t'}}))", owner)
            open_schedule(page)

        switch_account(OTHER_ID)
        expect(monday_drafts).to_have_count(0)
        switch_account(TEACHER["id"])
        expect(monday_drafts).to_have_count(1)
        monday_drafts.first.get_by_role("button", name="Удалить черновик").tap()
        open_schedule(page)
        expect(monday_drafts).to_have_count(0)
        assert not errors, errors
        print("Строки расписания: время, черновики, переходы, сохранение и удаление — OK")
        browser.close()


if __name__ == "__main__":
    main()
