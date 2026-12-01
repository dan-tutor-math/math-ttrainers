"""Привязка из меню доски и карточки ученика, с одной общей тестовой базой."""
import os
from datetime import datetime
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
from test_prompt_board_lesson_schedule import TEACHER, STUDENT, session
from test_prompt_home_sign_in import site


def run(browser, url, mobile=False):
    account = TEACHER
    ctx = browser.new_context(timezone_id="Europe/Moscow", viewport={"width": 390 if mobile else 1100, "height": 780})
    board_names = {"lera": "Лера", "new": "Уравнения", "first": "Алгебра", "second": "Геометрия", "free": "Резерв"}
    # Карточка начинается в середине длинного списка, а закрепление поднимает её к уроку.
    board_names = {**{f"before-{i}": f"Материалы {i}" for i in range(15)}, **board_names,
                   **{f"after-{i}": f"Занятия {i}" for i in range(35)}}
    students = [
        {"id": sid, "name": name, "boards": boards, "archived_at": archived,
         "grade": "9", "exam": None, "note": "", "dur_min": 60, "updated_at": "v1"}
        for sid, name, boards, archived in [
            ("s1", "Лера", [], None), ("s2", "Антон", ["first", "second"], None),
            ("s3", "Из архива", [], "2026-01-01"), ("s4", "Алиса", [], None)]
    ]
    lera, anton = students[:2]
    fail_write = False
    headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
               "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS,DELETE"}

    def remote(route):
        req = route.request
        u = urlsplit(req.url)
        q = parse_qs(u.query)
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        data = []
        code = 200
        if u.path == "/auth/v1/user":
            data = account
        elif u.path == "/rest/v1/boards":
            data = [{"id": key, "title": name, "owner": TEACHER["id"],
                     "created_at": "2026-10-12T10:00:00Z", "trashed_at": None} for key, name in board_names.items()]
        elif u.path == "/rest/v1/students":
            subset = [s for s in students if q.get("id", ["eq."+s["id"]])[0] == "eq."+s["id"]]
            if "owner" in q:
                assert q["owner"] == ["eq."+TEACHER["id"]]
            if "updated_at" in q:
                subset = [s for s in subset if q["updated_at"] == ["eq."+s["updated_at"]]]
            if "archived_at" in q:
                subset = [s for s in subset if not s["archived_at"]]
            if "boards" in q:
                keys = q["boards"][0].removeprefix("ov.{").removesuffix("}").split(",")
                subset = [s for s in subset if any(k in s["boards"] for k in keys)]
            if req.method == "PATCH":
                if fail_write:
                    return route.fulfill(status=503, json={"message": "offline"}, headers=headers)
                for s in subset:
                    s.update(req.post_data_json)
                    s["updated_at"] += "a"
            if "application/vnd.pgrst.object" in req.headers.get("accept", ""):
                data = subset[0] if subset else None
                if data is None: code = 406
            else:
                data = sorted(subset, key=lambda s: s["name"])
        elif u.path == "/rest/v1/lesson_students" and "lessons!inner" in q.get("select", [""])[0]:
            data = [{"lessons": {"day": "2026-12-01", "start_min": 600, "dur_min": 60, "board_id": None},
                     "students": {"boards": lera["boards"]}}]
        route.fulfill(status=code, json=data, headers=headers)

    ctx.route("https://**/*", remote)
    ctx.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript",
              body="window.SUPABASE_CONFIG={url:'https://fixture.supabase.co',anonKey:'fixture'};"))
    ctx.route("**/test-blank", lambda route: route.fulfill(content_type="text/html", body="<title>Тест</title>"))
    page = ctx.new_page()
    page.goto(url + "/test-blank")
    page.evaluate("s => localStorage.setItem('sb-fixture-auth-token', JSON.stringify(s))", session(TEACHER))
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-01T09:30:00+03:00"))
    page.goto(url + "/boards.html")
    cabinet = ctx.new_page()
    cabinet.goto(url + "/cabinet.html#/students/s1")
    expect(cabinet.locator("#cSave")).to_be_visible()
    cabinet.locator("#cNote").fill("Несохранённая заметка")

    def card(title):
        return page.locator('#blGrid [data-board]').filter(has=page.get_by_text(title, exact=True))

    def menu(title):
        pop = page.locator(".bl-menu-pop")
        if pop.count():
            page.locator("#blTitle").click()
        anchor = card(title).locator(".bl-card-menu")
        anchor.evaluate("el => el.scrollIntoView({block: 'center'})")
        anchor.click()
        return pop

    def scroll_with_menu(title, pop):
        anchor = card(title).locator(".bl-card-menu")
        def offsets():
            a, m = anchor.bounding_box(), pop.bounding_box()
            assert a and m
            return a["y"], m["y"], min(abs(m["y"] - (a["y"] + a["height"] + 4)),
                                      abs(m["y"] + m["height"] - (a["y"] - 4)))
        def scroll_to(y):
            page.evaluate("""y => new Promise(resolve => {
                window.scrollTo(0, y);
                requestAnimationFrame(() => requestAnimationFrame(resolve));
            })""", y)
        y = page.evaluate("window.scrollY")
        before, top, gap = offsets()
        assert gap < 4, ("меню должно быть у кнопки", title, gap)
        scroll_to(y + 460)
        after, moved, gap = offsets()
        assert before - after > 200, ("список не прокрутился", before, after)
        assert abs((moved - top) - (after - before)) < 4 and gap < 4, (
            "меню отстало от карточки при прокрутке", title, before, after, top, moved)
        scroll_to(y)
        back, restored, gap = offsets()
        assert abs(back - before) < 4 and abs(restored - top) < 4 and gap < 4

    def pick(title, name):
        pop = menu(title)
        pop.get_by_role("button", name="Закрепить за учеником", exact=True).click()
        pop.get_by_role("searchbox").fill(name)
        pop.get_by_role("button", name=name+" · 9 кл.", exact=True).click()
        return pop

    pop = menu("Лера")
    expect(pop.get_by_role("button", name="Закрепить за учеником", exact=True)).to_be_visible()
    scroll_with_menu("Лера", pop)
    pop.get_by_role("button", name="Закрепить за учеником", exact=True).click()
    expect(pop.get_by_role("button", name="Из архива", exact=False)).to_have_count(0)
    expect(pop.get_by_role("button", name="Лера · 9 кл.")).to_be_visible()
    scroll_with_menu("Лера", pop)
    bounds = pop.bounding_box()
    assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= page.viewport_size["width"] + 1
    if not mobile and os.getenv("MATHH_PIN_SCREENSHOT"):
        item = card("Лера").bounding_box()
        left, top = min(item["x"], bounds["x"]) - 14, min(item["y"], bounds["y"]) - 14
        page.screenshot(path=os.environ["MATHH_PIN_SCREENSHOT"], clip={
            "x": left, "y": top, "width": max(item["x"] + item["width"], bounds["x"] + bounds["width"]) - left + 14,
            "height": max(item["y"] + item["height"], bounds["y"] + bounds["height"]) - top + 14})
    pop.get_by_role("button", name="Лера · 9 кл.").click()
    expect(pop.get_by_role("status")).to_contain_text("Закреплена за учеником")
    assert lera["boards"] == ["lera"]
    expect(card("Лера")).to_have_attribute("data-lesson", "soon")
    scroll_with_menu("Лера", pop)
    expect(cabinet.locator('#cBoards input[value="lera"]')).to_be_checked()
    expect(cabinet.locator("#cNote")).to_have_value("Несохранённая заметка")
    pop.get_by_role("button", name="Готово").click()
    pop = menu("Лера")
    expect(pop.get_by_role("status")).to_contain_text("Лера")
    expect(pop.get_by_role("button", name="Закрепить за учеником", exact=True)).to_have_count(0)
    pop = pick("Уравнения", "Лера")
    expect(pop.get_by_text("Закреплена доска «Лера»", exact=True)).to_be_visible()
    scroll_with_menu("Уравнения", pop)
    pop.get_by_role("button", name="Назад").click()
    assert lera["boards"] == ["lera"]
    pop.get_by_role("button", name="Лера · 9 кл.").click()
    pop.get_by_role("button", name="Заменить доску").click()
    expect(pop.get_by_role("button", name="Готово")).to_be_visible()
    assert lera["boards"] == ["new"]
    expect(cabinet.locator('#cBoards input[value="new"]')).to_be_checked()
    expect(card("Уравнения")).to_have_attribute("data-lesson", "soon")

    # Проверяем сохранение прежних привязок при редактировании только заметки.
    cabinet.goto(url + "/cabinet.html#/students/s2")
    cabinet.locator("#cNote").fill("Обновлено")
    cabinet.locator("#cSave").click()
    expect(cabinet.locator("#cMsg")).to_have_text("Сохранено")
    assert anton["boards"] == ["first", "second"]
    cabinet.locator('#cBoards input[value="free"]').check()
    cabinet.locator("#cSave").click()
    expect(cabinet.locator("#cMsg")).to_have_text("Сохранено")
    assert anton["boards"] == ["free"]
    pop = menu("Резерв")
    expect(pop.get_by_role("status")).to_contain_text("Антон")
    cabinet.get_by_role("button", name="Снять привязку").click()
    cabinet.locator("#cSave").click()
    expect(cabinet.locator("#cMsg")).to_have_text("Сохранено")
    assert anton["boards"] == []

    pop = menu("Алгебра")
    pop.get_by_role("button", name="Закрепить за учеником", exact=True).click()
    students[3]["archived_at"] = "2026-12-01"
    pop.get_by_role("button", name="Алиса · 9 кл.").click()
    expect(pop.get_by_role("status")).to_contain_text("изменилась")
    assert students[3]["boards"] == []
    pop.get_by_role("button", name="Обновить список").click()
    expect(pop.get_by_role("button", name="Алиса · 9 кл.")).to_have_count(0)
    fail_write = True
    pop.get_by_role("button", name="Антон · 9 кл.").click()
    expect(pop.get_by_role("status")).to_contain_text("Не удалось")
    assert anton["boards"] == []
    fail_write = False
    pop.get_by_role("button", name="Обновить список").click()
    pop.get_by_role("button", name="Антон · 9 кл.").click()
    expect(pop.get_by_role("button", name="Готово")).to_be_visible()
    assert anton["boards"] == ["first"]
    page.reload()
    pop = menu("Алгебра")
    expect(pop.get_by_role("status")).to_contain_text("Антон")
    pop = menu("Геометрия")
    pop.get_by_role("button", name="Закрепить за учеником", exact=True).click()
    # Соседняя вкладка успела закрепить эту доску за другим учеником.
    lera["boards"] = ["second"]
    pop.get_by_role("button", name="Антон · 9 кл.").click()
    pop.get_by_role("button", name="Заменить доску").click()
    expect(pop.get_by_role("status")).to_contain_text("уже закреплена")
    assert anton["boards"] == ["first"]
    account = STUDENT
    page.evaluate("s => SB.auth.setSession(s)", session(STUDENT))
    expect(pop).to_have_count(0)
    pop = menu("Лера")
    expect(pop.get_by_role("button", name="Переименовать")).to_be_visible()
    assert not pop.locator('[role=status]').count()
    assert not pop.get_by_role("button", name="Закрепить за учеником").count()
    page.locator("#blSearch").fill("Несуществующее название доски")
    expect(pop).to_have_count(0)
    ctx.close()


if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine in [pw.chromium, pw.webkit]:
            with engine.launch() as browser:
                run(browser, url, mobile=engine.name == "webkit")
                print(engine.name, "— прокрутка меню и закрепления, пересортировка, архив, ошибки и обе вкладки проверены")
    print("готово")
