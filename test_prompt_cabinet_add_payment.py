"""Новая оплата из шапки, когда ученик в конце списка или в другом виде оплат."""
import json

from playwright.sync_api import expect, sync_playwright

from test_prompt_cabinet_payments import B1, FIXED_NOW_JS, seed, wait_db
from test_prompt_b1_student_memory import BASE, PETYA, STATE, VANYA, db, local_server


def check_entry(browser, width):
    data = seed()
    student = data["students"][0]
    student.update(name="Яков Сёмин", grade="9")
    for i in range(45):
        data["students"].append(dict(student, id=f"other-{i}", name=f"Ученик {i}"))
    data["students"].append(dict(student, id="same-name", grade="7"))
    data["students"].append(dict(student, id="archived", name="Архивный", archived_at="2026-11-01"))
    STATE["db"] = json.dumps(data)
    ctx = B1.new_context(browser, bar_open=False)
    ctx.add_init_script(FIXED_NOW_JS)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_viewport_size({"width": width, "height": 800})
    page.goto(f"{BASE}/cabinet.html#/payments")

    add = page.get_by_role("button", name="+ Добавить оплату", exact=True)
    search = page.get_by_role("searchbox", name="Ученик")
    box = page.locator("#payQuick")
    form = box.locator(".pay-form")
    start = form.get_by_label("Начало абонемента", exact=True)
    choose_start = form.get_by_role("button", name="Календарь занятий")
    calendar = page.get_by_role("dialog", name="Начало абонемента")
    expect(add).to_be_in_viewport()
    add.click()
    expect(search).to_be_focused()
    search.fill("Архив")
    expect(box.get_by_role("status")).to_have_text("Ученики не найдены")
    search.press("Escape")
    expect(add).to_be_focused()

    # Разовая оплата доступна прямо из абонементов. Единственный результат выбирается Enter.
    add.click()
    search.fill("пЕТ")
    search.press("Enter")
    expect(form).to_have_attribute("data-sid", PETYA)
    expect(form.locator('[name="kind"]')).to_have_value("single")
    expect(start).to_be_hidden()
    expect(choose_start).to_be_hidden()
    expect(form.locator('[name="amount"]')).to_be_focused()
    form.get_by_role("button", name="Сохранить оплату").click()
    assert wait_db(page, lambda d: any(p.get("lesson_student_id") == "p17" and
                   p["student_id"] == PETYA and p["amount"] == 1000 for p in d["payments"]))
    expect(page.locator('[data-pay-filter="lesson"]')).to_have_attribute("aria-pressed", "true")

    # Абонемент — из разовых, поиск по фамилии, одинаковые имена различаются по классу.
    add.click()
    search.fill("семин")
    expect(box.get_by_role("button")).to_have_count(2)
    search.press("Enter")
    expect(search).to_be_focused()
    box.get_by_role("button", name="Яков Сёмин 9 класс").click()
    expect(form).to_have_attribute("data-sid", VANYA)
    expect(form.locator('[name="kind"]')).to_have_value("pack")
    expect(form.locator('[name="amount"]')).to_have_value("10000")
    expect(start).to_be_visible()
    expect(start).to_have_value("")
    form.get_by_role("button", name="По сроку").click()
    end = form.get_by_label("Действует до")
    end.fill("2026-11-25")
    choose_start.click()
    calendar.get_by_role("button", name="Готово").click()
    expect(start).to_have_value("")
    start.fill("2026-11-15")
    choose_start.click()
    calendar.locator('[data-pay-day="2026-11-28"]').click()
    expect(calendar.get_by_role("alert")).to_contain_text("позже окончания")
    calendar.locator('[data-pay-day="2026-11-17"]').click()
    calendar.get_by_role("button", name="Отмена").click()
    expect(start).to_have_value("2026-11-15")
    choose_start.click()
    calendar.get_by_role("button", name="Посчитать само").click()
    calendar.get_by_role("button", name="Готово").click()
    expect(start).to_have_value("")
    expect(end).to_have_value("2026-11-25")
    form.get_by_role("button", name="Сгорает по числу занятий").click()
    choose_start.click()
    expect(calendar.locator('[data-pay-day="2026-11-20"] .pay-dot.plan')).to_be_visible()
    expect(calendar.locator('[data-pay-day="2026-11-17"] .pay-dot.done')).to_be_visible()
    calendar.locator('[data-pay-day="2026-11-17"]').click()
    expect(calendar.get_by_role("status")).to_contain_text("прошло 1 из 5")
    calendar.get_by_role("button", name="Готово").click()
    expect(start).to_have_value("2026-11-17")
    expect(form.get_by_label("Дата оплаты")).to_have_value("2026-11-18")
    assert len(db()["payments"]) == len(data["payments"]) + 1
    form.locator('[name="amount"]').fill("9500")
    page.evaluate("CabinetPayments.repaint()")
    expect(form.locator('[name="amount"]')).to_have_value("9500")
    # Повтор после отказа записи сохраняет введённую сумму и создаёт ровно одну оплату.
    page.evaluate("""() => {
        const save = Payments.addPayment;
        Payments.addPayment = async () => {
            Payments.addPayment = save;
            throw new Error('Нет связи');
        };
    }""")
    form.get_by_role("button", name="Сохранить оплату").click()
    expect(form.locator(".form-msg")).to_have_text("Нет связи")
    expect(form.locator('[name="amount"]')).to_have_value("9500")
    expect(start).to_have_value("2026-11-17")
    form.get_by_role("button", name="Сохранить оплату").click()
    assert wait_db(page, lambda d: any(p["student_id"] == VANYA and p["kind"] == "pack" and
                   p["amount"] == 9500 and p["lessons"] == 5 and p["start_on"] == "2026-11-17" and
                   p["paid_on"] == "2026-11-18" and p["burn"] == "count" for p in d["payments"]))
    expect(page.locator('[data-pay-filter="pack"]')).to_have_attribute("aria-pressed", "true")
    page.reload()
    saved = page.locator('[data-pay-pack]').filter(has=page.get_by_role("button", name="17.11 –", exact=False))
    expect(saved.get_by_role("spinbutton", name="Прошло занятий")).to_have_value("1")
    assert len(db()["payments"]) == len(data["payments"]) + 2

    # Первая оплата у ученика, которого ещё нет в списке абонементов.
    add.click()
    search.fill("Ученик 44")
    search.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(form).to_have_attribute("data-sid", "other-44")
    form.get_by_role("button", name="Отмена").click()
    expect(add).to_be_focused()
    expect(box).to_have_count(0)
    assert len(db()["payments"]) == len(data["payments"]) + 2

    # В срочном абонементе выбор начала сохраняет введённый конец периода.
    page.goto(f"{BASE}/cabinet.html#/payments/{VANYA}")
    page.get_by_role("button", name="+ оплата", exact=True).click()
    student_form = page.locator(".pay-form")
    student_form.get_by_role("button", name="По сроку").click()
    student_form.get_by_label("Действует до").fill("2026-12-19")
    student_form.get_by_role("button", name="Календарь занятий").click()
    calendar.locator('[data-pay-day="2026-11-20"]').click()
    calendar.get_by_role("button", name="Готово").click()
    expect(student_form.get_by_label("Действует до")).to_have_value("2026-12-19")
    student_form.get_by_role("button", name="Сохранить оплату").click()
    assert wait_db(page, lambda d: any(p["student_id"] == VANYA and p.get("burn") == "date" and
                   p["start_on"] == "2026-11-20" and p["end_on"] == "2026-12-19" for p in d["payments"]))
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 375)]:
            browser = engine.launch()
            check_entry(browser, width)
            browser.close()
            print(f"[OK] {engine.name}, {width} px — поиск, выбор ученика, разовая оплата, абонемент и отмена")
