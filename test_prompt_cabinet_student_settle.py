"""Карточка разовых оплат: весь долг или выбранные занятия по датам уроков."""
import json

from playwright.sync_api import expect, sync_playwright

from test_prompt_b1_student_memory import BASE, PETYA, VANYA, STATE, db, local_server
from test_prompt_cabinet_payments import B1, FIXED_NOW_JS, lesson, norm, pay, person, seed


def check_card(browser, width):
    data = seed()
    for key, day, time in [("first", "2026-10-01", 600), ("second", "2026-10-01", 900),
                           ("third", "2026-10-08", 660)]:
        data["lessons"].append(lesson(key, day, time))
        data["lesson_students"].append(person("p-"+key, key, PETYA, "done"))
    data["lesson_students"].append(person("future", "L20", PETYA, "plan"))
    data["payments"].append(pay("advance", PETYA, "single", "2026-10-01", 1750.75))
    STATE["db"] = json.dumps(data)
    ctx = B1.new_context(browser, bar_open=False)
    ctx.add_init_script(FIXED_NOW_JS)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_viewport_size({"width": width, "height": 800})
    page.goto(f"{BASE}/cabinet.html#/payments/{PETYA}")

    all_payments = page.get_by_role("button", name="Засчитать все оплаты")
    arrow = page.get_by_role("button", name="Выбрать занятия для оплаты")
    picker = page.locator("#payDebtPicker")
    save = picker.get_by_role("button", name="Засчитать выбранные")
    expect(all_payments).to_be_in_viewport()
    arrow.click()
    expect(picker.get_by_role("checkbox")).to_have_count(4)
    expect(picker.get_by_role("checkbox", name="01.10.2026 · 15:00 1 249,25 ₽")).to_be_visible()
    expect(save).to_be_disabled()
    picker.locator('[value="p13"]').check()
    picker.get_by_role("button", name="Отмена").click()
    expect(arrow).to_be_focused()
    assert db()["payments"] == data["payments"]

    # Дату урока изменили в другой вкладке, хотя сумма долга осталась прежней.
    arrow.click()
    picker.locator('[value="p-second"]').check()
    changed = db()
    next(x for x in changed["lessons"] if x["id"] == "second")["day"] = "2026-10-02"
    STATE["db"] = json.dumps(changed)
    save.click()
    expect(page.locator("#toast")).to_contain_text("Долг изменился")
    expect(picker).to_be_hidden()
    assert db()["payments"] == data["payments"]

    arrow.click()
    picker.locator('[value="p-second"]').check()
    picker.locator('[value="p13"]').check()
    assert norm(picker.locator("output").inner_text()) == "Итого 2 749,25 ₽"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    save.evaluate("(button) => { button.click(); button.click(); }")
    expect(picker).to_be_hidden()
    assert "2 500 ₽" in norm(page.locator("#psDebt").inner_text())
    original_ids = {p["id"] for p in data["payments"]}

    def receipts():
        return sorted((p["paid_on"], p["amount"], p.get("lesson_student_id")) for p in db()["payments"]
                      if p["id"] not in original_ids and p["student_id"] == PETYA)

    subset = [("2026-10-02", 1249.25, None), ("2026-11-13", 1500, "p13")]
    assert receipts() == subset
    page.reload()
    arrow.click()
    expect(picker.get_by_role("checkbox")).to_have_count(2)
    expect(picker.locator('[value="p-third"]')).to_be_visible()
    expect(picker.locator('[value="p17"]')).to_be_visible()
    picker.locator('[value="p17"]').press("Escape")
    page.once("dialog", lambda d: d.dismiss())
    all_payments.click()
    assert receipts() == subset
    page.once("dialog", lambda d: d.accept())
    all_payments.click()
    expect(page.locator("#psDebt")).to_have_text("Долга нет")
    expect(arrow).to_have_count(0)
    assert receipts() == sorted(subset + [("2026-10-08", 1500, "p-third"), ("2026-11-17", 1000, "p17")])
    page.locator("#payPaidHistory > summary").click()
    expect(page.locator("#payPaidHistory").get_by_text("Проведено — оплачено в счёт занятий", exact=False).first).to_be_visible()
    page.locator("#payHost .pay-add").click()
    page.locator("[data-choose-lesson]").click()
    expect(page.get_by_role("menuitem", name="В счёт занятий · аванс")).to_be_visible()
    expect(page.get_by_role("menuitem", name="02.10.2026", exact=False)).to_have_count(0)
    page.keyboard.press("Escape")
    page.goto(f"{BASE}/cabinet.html#/payments/{VANYA}")
    expect(page.locator("#psMode button.on")).to_have_text("Абонементом")
    expect(all_payments).to_have_count(0)
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 375)]:
            browser = engine.launch()
            check_card(browser, width)
            browser.close()
            print(f"[OK] {engine.name}, {width} px — выбор, даты, аванс, пересчёт, отмена и весь долг")
