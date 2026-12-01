"""Действия в начале и конце длинной работы. Запуск: python3 test_prompt_works_top_actions.py."""
import json
import re

from playwright.sync_api import expect, sync_playwright

import test_prompt15_works_stage1 as works
from test_prompt_works_print import W1, seed, set_db, task


def long_variants(db):
    for i in range(4, 28):
        db["work_variants"][0]["blocks"].append(task(f"t{i}", "oge9", str(i)))
        db["work_variants"][1]["blocks"].append(task(f"u{i}", "oge9", str(i + 1), f"t{i}"))


def check_actions(browser, width):
    seed()
    set_db(long_variants)
    ctx = works.new_context(browser, cards=True, viewport={"width": width, "height": 844})
    session = json.dumps({"user": {"id": works.TEACHER["id"], "email": "t@test"}})
    ctx.add_init_script("if(location.protocol === 'http:') localStorage.setItem('__fakesb_session',"
                        + json.dumps(session) + ")")
    ctx.add_init_script("""if (location.protocol === 'http:') {
        localStorage.setItem('teacher:settings:v1', JSON.stringify({sessionBind: 'tab'}));
    }""")
    page = ctx.new_page()
    errors = []
    works.watch_errors(page, errors, "Редактор")
    page.goto(f"{works.BASE}/works.html#/edit/{W1}")
    expect(page.locator("#wkTasks .ti")).to_have_count(27)
    expect(page.locator("#wkSave")).not_to_be_in_viewport()
    for control in ["Save", "Print", "Saved", "Link", "Copy", "Open"]:
        expect(page.locator(f"#wk{control}Top")).to_be_in_viewport(ratio=1)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    page.evaluate("""Object.defineProperty(navigator, 'clipboard', {configurable: true,
        value: {writeText: async text => { window.copied = text; }}})""")
    page.evaluate("() => StudentMemory.start({id: 'student-test', name: 'Ученик'})")
    for suffix, variant in [("Top", 2), ("", 1)]:
        page.get_by_role("button", name=f"Вариант {variant}", exact=True).click()
        url = f"{works.BASE}/work.html?c=PRINTV000{variant}"
        for other in ["Top", ""]:
            expect(page.locator("#wkLink" + other)).to_have_value(url)
            expect(page.locator("#wkOpen" + other)).to_have_attribute("href", url)
        page.click("#wkCopy" + suffix)
        assert page.evaluate("window.copied") == url
        with page.expect_popup() as popup:
            page.click("#wkOpen" + suffix)
        expect(popup.value.locator("#wStart")).to_be_visible()
        assert popup.value.url == url
        assert popup.value.evaluate("StudentMemory.current()?.id") == "student-test"
        popup.value.close()
        page.click("#wkPrint" + suffix)
        expect(page.locator("#wpPdf")).to_be_visible()
        page.click("#wpCancel")

    page.fill("#wkTitle", "Проверка сохранения")
    for suffix in ["Top", ""]:
        expect(page.locator("#wkSaved" + suffix)).to_contain_text("несохранённые изменения")
    page.evaluate("window.__fakeNetDown = true")
    page.click("#wkSave")
    for suffix in ["Top", ""]:
        expect(page.locator("#wkSaved" + suffix)).to_contain_text("Не сохранилось")
    page.evaluate("window.__fakeNetDown = false")
    page.click("#wkSaveTop")
    for suffix in ["Top", ""]:
        expect(page.locator("#wkSaved" + suffix)).to_have_text(re.compile(r"Сохранено \d\d:\d\d"))
        expect(page.locator("#wkSave" + suffix)).to_be_enabled()
    assert works.db()["works"][0]["title"] == "Проверка сохранения"
    expect(page.locator("#wkOpenTop")).to_be_in_viewport()

    page.click("#edBack")
    page.click("#newWork")
    for suffix in ["Top", ""]:
        expect(page.locator("#wkLinkBox" + suffix)).to_be_hidden()
        expect(page.locator("#wkLink" + suffix)).to_have_value("")
    page.evaluate("""() => __works.addSeries({tid: 'oge9', href: 'oge9.html', proto: 'p1',
        count: 1, source: 'order', startPos: 0})""")
    page.click("#wkSaveTop")
    expect(page.locator("#wkLinkBoxTop")).to_be_visible()
    link = page.input_value("#wkLinkTop")
    assert link.startswith(f"{works.BASE}/work.html?c=")
    expect(page.locator("#wkLink")).to_have_value(link)
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with works.local_server(), sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1440), (pw.webkit, 390)]:
            browser = engine.launch()
            check_actions(browser, width)
            browser.close()
            print(f"{engine.name}, {width} px — готово")
