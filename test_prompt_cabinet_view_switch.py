"""Переход из классического кабинета в экспериментальный в текущей вкладке."""
import json
import os

from playwright.sync_api import expect, sync_playwright

import test_prompt_cabinet_schedule as fixture
from test_prompt_experimental_cabinet import seed
from test_prompt_home_sign_in import site


def check_switch(browser, base, width):
    seed()
    ctx = fixture.new_context(browser, viewport={"width": width, "height": 820})
    page = ctx.new_page()
    classic = base + "/cabinet.html?source=preview"
    link = page.get_by_role("link", name="Экспериментальный вид", exact=True)
    page.goto(classic)
    expect(page.locator("#scrAuth")).to_be_visible()
    expect(link).to_have_count(0)
    for metadata in ({"mathh_role": "student"}, {"is_owner": True}, {"mathh_role": "teacher"}):
        user = dict(id=fixture.TEACHER["id"], email="demo@example.test", app_metadata=metadata)
        page.evaluate("s => localStorage.setItem('__fakesb_session',s)", json.dumps({"user": user}))
        page.reload()
        expect(page.locator("#tabs")).to_be_visible()
        if metadata.get("mathh_role") == "student":
            expect(link).to_have_count(0)
            continue
        expect(link).to_be_visible()
        assert link.evaluate("""a => {
            const b = a.getBoundingClientRect();
            return b.left >= 0 && b.right <= innerWidth &&
                document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === a;
        }""")
        if metadata.get("is_owner"):
            continue
        for route in ("schedule", "students"):
            if route == "students":
                page.locator('#tabs [data-tab="students"]').click()
            previous = page.url
            link.click()
            expect(page).to_have_url(classic + "&view=new#/" + route)
            expect(page.locator(".ex-head")).to_be_visible()
            expect(page.locator("#expView")).to_be_visible()
            expect(link).to_have_count(0)
            assert ctx.pages == [page]
            page.go_back()
            expect(page).to_have_url(previous)
            expect(link).to_be_visible()
    ctx.close()


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.getenv("MATHH_BROWSER", "chromium")).launch()
        for width in (1440, 768, 320):
            check_switch(browser, base, width)
        browser.close()
    print("готово")
