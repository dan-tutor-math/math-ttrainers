"""Кнопки посещаемости в дневном расписании экспериментального кабинета."""
import json

from playwright.sync_api import expect, sync_playwright
import test_prompt_cabinet_schedule as fixture
from test_prompt_experimental_cabinet import seed
from test_prompt_home_sign_in import site


def check(browser, base, width):
    seed()
    db = json.loads(fixture.STATE["db"])
    lesson = db["lessons"][0]
    db["lessons"].extend([dict(lesson, id="group", start_min=1000, format="group"),
                          dict(lesson, id="event", start_min=1100, is_event=True)])
    for i, status in enumerate(["plan", "plan", "skip"]):
        db["lesson_students"].append(dict(db["lesson_students"][0], id=f"p{i}",
            student_id=["st-masha", "st-petya", "extra-0"][i], lesson_id="group", status=status, pos=i))
    fixture.STATE["db"] = json.dumps(db)
    with fixture.new_context(browser, viewport={"width": width, "height": 820}) as ctx:
        user = dict(fixture.TEACHER, app_metadata={"mathh_role": "teacher"})
        ctx.add_init_script("localStorage.setItem('__fakesb_session'," + json.dumps(json.dumps({"user": user})) + ")")
        page = ctx.new_page()
        page.goto(base + "/cabinet.html?view=new#/schedule/2026-11-18/day")
        group = page.locator('[data-attendance-lesson="group"]')
        single = page.locator('[data-attendance-lesson="lesson-1"] button')
        selected = page.locator('.ex-scheduled-row[aria-pressed=true]')
        page.locator('.ex-scheduled-row[data-lesson="group"]').click()
        for status in ("done", "move", "skip", "plan"):
            single.click()
            expect(single).to_have_attribute("data-attendance", status)
            expect(selected).to_have_attribute("data-lesson", "group")
        group.locator('[data-attendance="plan"]').focus()
        page.keyboard.press("Space")
        expect(group.locator('[data-attendance="done"]')).to_be_focused()
        page.reload()
        expect(group.locator('[data-attendance="done"]')).to_be_visible()
        expect(group.locator('[data-attendance="skip"]')).to_be_visible()
        assert [p["status"] for p in json.loads(fixture.STATE["db"])["lesson_students"]
                if p["lesson_id"] == "group"] == ["done", "done", "skip"]
        expect(page.locator('[data-attendance-lesson="event"]')).to_have_count(0)
        page.evaluate("""() => {
            const save=ScheduleCloud.applyEdits;
            ScheduleCloud.applyEdits=(...args)=>{
                ScheduleCloud.applyEdits=save;
                return Promise.reject(new Error('Ошибка связи'));
            };
        }""")
        single.click()
        expect(page.locator("#toast")).to_contain_text("Ошибка связи")
        expect(single).to_have_attribute("data-attendance", "plan")
        single.click()
        expect(single).to_have_attribute("data-attendance", "done")


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1440), (pw.webkit, 390)]:
            with engine.launch() as browser:
                check(browser, base, width)
                print(f"{engine.name}, {width} px — готово")
