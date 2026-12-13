"""Имена получателей на карточках преподавательского списка работ."""
import json

from playwright.sync_api import expect

from test_prompt15_works_stage1 import (
    BASE, EMPTY_DB, FAKE_SB_JS, STATE, TEACHER, local_server, new_context,
    sync_playwright,
)


def run():
    owner = TEACHER["id"]
    long_name = "Александра" * 10
    cases = [
        ("one", "hw", {"pickFor": ["anna"]}, "Кому: Анна"),
        ("group", "hw", {"pickFor": ["misha", "anna", "misha"], "issuedTo": "old"},
         f"Кому: {long_name}, Анна"),
        ("legacy", "hw", {"issuedTo": "old"}, "Кому: София <архив>"),
        ("missing", "hw", {"pickFor": ["missing", "anna"]}, "Кому: Имя недоступно, Анна"),
        ("unassigned", "hw", {}, None),
        ("test", "kr", {"pickFor": ["anna"]}, None),
    ]
    works = [
        {"id": wid, "owner": owner, "title": f"Работа {wid}", "kind": kind,
         "settings": settings, "created_at": "2026-12-13T10:00:00Z"}
        for wid, kind, settings, _ in cases
    ]
    students = [
        {"id": "anna", "owner": owner, "name": "Анна"},
        {"id": "misha", "owner": owner, "name": long_name},
        {"id": "old", "owner": owner, "name": "София <архив>", "archived_at": "2026-12-12"},
    ]
    STATE["db"] = json.dumps({**EMPTY_DB, "works": works, "students": students})
    stub = FAKE_SB_JS.replace("return { trainer_sessions:", "return { students: r => r.owner === uid, trainer_sessions:", 1)
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        context = new_context(browser, viewport={"width": 390, "height": 844}, color_scheme="light")
        context.route("**/supabase-js.umd.js", lambda route: route.fulfill(
            content_type="application/javascript", body=stub))
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"{BASE}/works.html")
        page.fill("#auEmail", TEACHER["email"])
        page.fill("#auPass", TEACHER["password"])
        page.click("#auGo")

        expect(page.locator("#workList .wcard")).to_have_count(len(cases))
        for wid, _, _, label in cases:
            card = page.locator(f'.wcard[data-id="{wid}"]')
            recipients = card.locator(".wrecipients")
            if label:
                expect(card.locator(".wt + .wrecipients")).to_have_text(label)
                expect(recipients).to_be_visible()
            else:
                expect(recipients).to_have_count(0)
            expect(card.get_by_role("button", name="Результаты")).to_be_visible()
        expect(page.locator(".wrecipients архив")).to_have_count(0)

        group = page.locator('[data-id="group"] .wrecipients')
        page.wait_for_function("() => window.MathhThemeProfile?.info().canWrite")
        for mode, accent, color in [("light", "math", "#1e6fc2"), ("dark", "custom", "#573ac7")]:
            page.evaluate(
                "([mode, id, color]) => MathhThemeProfile.write('tab', {mode, accent: {id, color}})",
                [mode, accent, color])
            expect(page.locator("html")).to_have_attribute("data-theme", mode)
            expect(page.locator("html")).to_have_attribute("data-mathh-accent", accent)
            expect(group).to_be_visible()
            assert group.evaluate("(el) => el.scrollWidth <= el.clientWidth")
        assert not errors, errors
        browser.close()
    print("OK: получатели домашних работ, старые записи, архив, узкий экран и смена оформления")


if __name__ == "__main__":
    run()
