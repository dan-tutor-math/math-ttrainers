"""Расписание Mathh Side: штатные виды, демоданные и API кабинета на заглушке."""
import json
import re
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_prompt_mathh_side import QuietHandler

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import test_prompt_cabinet_schedule as cabinet

TODAY = "2026-11-18"


def state(page):
    return page.evaluate("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1'))")


def add_row(page, day, time, names):
    page.locator(f".rw-add[data-add='{day}']").click()
    page.wait_for_function("document.activeElement?.classList.contains('rw-in-time')")
    page.keyboard.type(time)
    page.keyboard.press("Enter")
    page.wait_for_function("document.activeElement?.classList.contains('rw-in-names')")
    page.keyboard.type(names)
    page.keyboard.press("Enter")


def demo(browser, url):
    context = browser.new_context(viewport={"width": 1200, "height": 900})
    context.add_init_script(cabinet.FIXED_NOW_JS)
    context.route("https://**/*", lambda route: route.abort())
    panel = context.new_page()
    panel.goto(url)
    expect(panel.locator(".lesson")).to_have_count(3)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "schedule.html")
    expect(page.locator("#schedule-status")).to_contain_text("Демо")
    expect(page.locator(".sc-plate")).to_have_count(4)
    expect(panel.locator(".lesson[data-area='demo-a']")).to_have_count(1)
    page.locator(".sc-views button[data-v=list]").click()
    expect(page.locator(".sc-day")).to_have_count(7)
    add_row(page, TODAY, "1745", "Даниил")
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).lessons.length === 5")
    item = next(row for row in state(page)["lessons"] if row["start_min"] == 1065)
    expect(panel.locator(".lesson")).to_have_count(4)
    row = page.locator(f".rw-row[data-id='{item['id']}']")
    page.locator("#side-schedule-bar h1").click()
    row.locator("[data-rst]").click()
    expect(row).to_have_class(re.compile("st-done"))
    expect(panel.locator(f".lesson[data-area='{item['id']}']")).to_have_attribute("aria-label", re.compile("Проведён"))
    paid = row.locator(".sc-paid")
    expect(paid).to_be_visible()
    paid.click()
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).payments.length === 1")
    row.locator("[data-rst]").click()
    expect(row).to_have_class(re.compile("st-move"))
    row.locator("[data-rst]").click()
    expect(row).to_have_class(re.compile("st-skip"))
    # Стандартный календарь и переключение недели.
    page.locator("#scNext").click()
    expect(page.locator("#scRange")).to_contain_text("23")
    page.locator("#scPrev").click()
    expect(page.locator("#scRange")).to_contain_text("16")
    page.locator(".sc-views button[data-v=grid]").click()
    expect(page.locator(".sc-col")).to_have_count(7)
    plate = page.locator(".sc-plate[data-id='demo-d']")
    plate.scroll_into_view_if_needed()
    box = plate.bounding_box()
    col = page.locator(f".sc-col[data-day='{TODAY}']").bounding_box()
    next_col = page.locator(".sc-col[data-day='2026-11-19']").bounding_box()
    dx = next_col["x"] - col["x"]
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + 30)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] / 2 + dx, box["y"] + 30, steps=8)
    page.mouse.up()
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).lessons.find(l=>l.id==='demo-d').day === '2026-11-19'")
    handle = page.locator(".sc-plate[data-id='demo-d'] .sc-rz")
    handle.scroll_into_view_if_needed()
    b = handle.bounding_box()
    page.mouse.move(b["x"] + b["width"]/2, b["y"] + b["height"]/2)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"]/2, b["y"] + b["height"]/2 + 35, steps=7)
    page.mouse.up()
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).lessons.find(l=>l.id==='demo-d').dur_min > 60")
    # Постоянная пара и шаблон через штатные формы.
    page.locator('[data-mode=groups]').click()
    page.locator("#grpNames").fill("Мария, Павел")
    page.locator("#grpNew button").click()
    expect(page.locator(".sc-grp")).to_have_count(1)
    page.locator('[data-mode=tpl]').click()
    page.locator("#tplNew").click()
    expect(page.locator("#tplName")).to_be_visible()
    page.locator("#tplName").fill("Моя неделя")
    page.locator("#tplName").press("Tab")
    expect(page.locator("#tplName")).to_have_value("Моя неделя")
    page.locator(".sc-views button[data-v=list]").click()
    add_row(page, "1", "1500", "Мария, Павел")
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).templates[0].slots.length === 1")
    page.reload()
    expect(page.locator(".sc-day")).to_have_count(7)
    page.locator('[data-mode=tpl]').click()
    expect(page.locator("#tplName")).to_have_value("Моя неделя")
    assert len(state(page)["groups"]) == 1
    page.locator('[data-mode=week]').click()
    page.locator(".sc-tpl-split .sc-tpl-main").first.click()
    expect(page.locator("#insFree")).to_be_visible()
    page.locator("#insFree").click()
    page.wait_for_function("JSON.parse(localStorage.getItem('mathh-side-demo-schedule-v1')).lessons.some(l=>l.from_slot)")
    applied = [row for row in state(page)["lessons"] if row.get("from_slot")]
    assert len(applied) == 1 and applied[0]["day"] == "2026-11-16" and len(applied[0]["people"]) == 2
    assert not errors, errors
    context.close()


def account(browser, url, site_url):
    data = cabinet.fresh_db()
    owner = cabinet.TEACHER["id"]
    # Заглушка пишет весь снимок. Начальная запись вида планера из второй
    # вкладки не должна перетирать одновременную тестовую правку занятия.
    data["teacher_settings"] = [{"owner": owner, "settings": {
        "planner": {"end": False, "grp": "names", "span": "month", "pal": "contrast"}
    }, "updated_at": "2026-11-18T10:00:00Z"}]
    def lesson(key, start, lesson_owner):
        return {"id": key, "owner": lesson_owner, "day": TODAY, "start_min": start, "dur_min": 60,
                "format": "pair" if key == "pair" else "single", "is_event": False, "title": "Алгебра",
                "note": "Пример", "updated_at": "2026-11-18T10:00:00Z"}
    data["lessons"] = [lesson("pair", 705, owner), lesson("now", 720, owner), lesson("foreign", 720, cabinet.OTHER_ID)]
    def person(key, lesson_id, student, pos=0, person_owner=owner):
        return {"id": key, "lesson_id": lesson_id, "student_id": student, "owner": person_owner,
                "guest_name": None, "status": "plan", "pos": pos, "updated_at": "2026-11-18T10:00:00Z"}
    data["lesson_students"] = [
        person("one", "pair", "st-masha"), person("two", "pair", "st-petya", 1),
        person("three", "now", "st-petya"),
        person("foreign-part", "foreign", "st-other", person_owner=cabinet.OTHER_ID),
    ]
    cabinet.STATE["db"] = json.dumps(data)
    context = cabinet.new_context(browser, viewport={"width": 1200, "height": 900})
    # Параллельное чтение с двух страниц не должно записывать старый
    # снимок заглушки поверх тестового сервера.
    fake = cabinet.FAKE_SB_JS.replace("function tx(fn){", "function tx(fn, persist){").replace(
        "await store(db); return r;", "if (persist) await store(db); return r;").replace(
        "tx(db => this.run(db))", "tx(db => this.run(db), this.op !== 'select')")
    context.route("**/supabase-js.umd.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body=fake))
    panel = context.new_page()
    panel.goto(url)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "schedule.html")
    page.locator("#account-action").click()
    page.locator("[name=email]").fill(cabinet.TEACHER["email"])
    page.locator("[name=password]").fill(cabinet.TEACHER["password"])
    page.locator("#account-form [type=submit]").click()
    expect(page.locator("#schedule-status")).to_contain_text("Синхронизировано", timeout=15000)
    expect(page.locator(".sc-plate")).to_have_count(2)
    expect(panel.locator(".lesson")).to_have_count(2, timeout=15000)
    expect(panel.locator(".lesson[data-area=pair]")).to_have_attribute("aria-label", "Маша Иванова, Петя Сидоров · 11:45")
    expect(panel.locator("#notice")).to_contain_text("Петя Сидоров")
    assert "Чужой Ученик" not in page.locator("body").inner_text()
    with_neighbors = cabinet.db()
    with_neighbors["lessons"].extend([
        {**lesson("yesterday", 600, owner), "day": "2026-11-17"},
        {**lesson("tomorrow", 900, owner), "day": "2026-11-19"},
        {**lesson("foreign-tomorrow", 840, cabinet.OTHER_ID), "day": "2026-11-19"},
    ])
    with_neighbors["lesson_students"].extend([
        person("previous-student", "yesterday", "st-masha"),
        person("future-student", "tomorrow", "st-petya"),
        person("foreign-future", "foreign-tomorrow", "st-other", person_owner=cabinet.OTHER_ID),
    ])
    cabinet.STATE["db"] = json.dumps(with_neighbors)
    panel.locator('[data-area=today]').click()
    expect(panel.locator("#card")).to_contain_text("Сегодня")
    previous = panel.locator('[data-action=toggle-day][data-day="2026-11-17"]')
    upcoming = panel.locator('[data-action=toggle-day][data-day="2026-11-19"]')
    previous.click()
    expect(panel.locator("#panel-day-2026-11-17")).to_contain_text("Маша Иванова")
    expect(panel.locator("#panel-day-2026-11-17")).to_contain_text("Без отметки")
    upcoming.click()
    expect(panel.locator("#panel-day-2026-11-19")).to_contain_text("Петя Сидоров")
    expect(panel.locator("#panel-day-2026-11-19")).not_to_contain_text("Чужой")
    expect(previous).to_have_attribute("aria-expanded", "true")
    panel.get_by_role("button", name="Следующий день", exact=True).click()
    expect(panel.locator("#panel-day-2026-11-20")).to_contain_text("Нет занятий")
    upcoming.click()
    expect(panel.locator("#panel-day-2026-11-19")).to_be_hidden()
    assert panel.evaluate("""JSON.parse(localStorage.getItem('mathh-side-snapshot-v1:' + """+json.dumps(owner)+""")).day""") == TODAY
    # Возвращаем предыдущее расписание для штатных проверок полного окна.
    with_neighbors["lessons"] = [row for row in with_neighbors["lessons"] if row["day"] == TODAY]
    with_neighbors["lesson_students"] = [row for row in with_neighbors["lesson_students"] if row["id"] not in (
        "previous-student", "future-student", "foreign-future")]
    cabinet.STATE["db"] = json.dumps(with_neighbors)
    panel.keyboard.press("Escape")
    # Отдельная веб-страница кабинета читает и меняет тот же сервер.
    site = context.new_page()
    site.goto(site_url + "cabinet.html")
    site.evaluate("(id) => localStorage.setItem('__fakesb_session', JSON.stringify({user:{id,email:'teacher@test.ru'}}))", owner)
    site.goto(site_url + "cabinet.html#/schedule/2026-11-16")
    site.reload()
    site.wait_for_function("window.Schedule && Schedule._st.lessons.some(l=>l.id==='pair')", timeout=15000)
    # Запись из Mathh Side попадает в тот же backend.
    page.evaluate("Schedule.changeTiming(Schedule._st.lessons.find(l=>l.id==='pair'), {dur_min: 90})")
    assert next(row for row in cabinet.lessons() if row["id"] == "pair")["dur_min"] == 90
    # Кабинет видит обновлённую длительность, а его правка времени должна
    # остановить запись из старого снимка десктопного приложения.
    assert site.evaluate("async () => (await ScheduleCloud.listRange('2026-11-18','2026-11-18')).find(l=>l.id==='pair').dur_min") == 90
    site.evaluate("Schedule.changeTiming(Schedule._st.lessons.find(l=>l.id==='pair'), {start_min: 660})")
    assert next(row for row in cabinet.lessons() if row["id"] == "pair")["start_min"] == 660
    site.close()
    conflict = page.evaluate("""async () => {
      try { await Schedule.changeTiming(Schedule._st.lessons.find(l=>l.id==='pair'), {start_min:690}); return false }
      catch(e) { return e.code === 'undo_conflict' }
    }""")
    assert conflict
    expect(page.locator("#schedule-status")).to_contain_text("Синхронизировано", timeout=10000)
    page.wait_for_function("Schedule._st.lessons.find(l=>l.id==='pair').start_min===660")
    assert next(row for row in cabinet.lessons() if row["id"] == "pair")["start_min"] == 660
    # Смена статуса на сервере доходит до панели; данные остаются изолированными.
    remote = cabinet.db()
    next(p for p in remote["lesson_students"] if p["id"] == "three")["status"] = "skip"
    cabinet.STATE["db"] = json.dumps(remote)
    expect(panel.locator(".lesson[data-area=now]")).to_have_attribute("aria-label", re.compile("Отменён"), timeout=22000)
    assert not errors, errors
    # Потеря ответа после сохранения строки, до вставки её участников.
    # Повтор того же действия должен довставить состав без второй строки.
    dropped = False
    def drop_after_insert(route, request):
        nonlocal dropped
        if request.method == "POST" and not dropped:
            candidate = json.loads(request.post_data or "{}")
            if any(row.get("title") == "Повтор тест" for row in candidate.get("lessons", [])):
                dropped = True
                cabinet.STATE["db"] = request.post_data
                route.abort()
                return
        cabinet.handle_db(route, request)
    context.route("https://fakesb.test/db", drop_after_insert)
    payload = {"day": TODAY, "start_min": 960, "dur_min": 60, "format": "single", "title": "Повтор тест", "is_event": False}
    failed = page.evaluate("""async f => {
      try { await ScheduleCloud.addLesson(f, [{student_id:'st-masha'}]); return false }
      catch { return true }
    }""", payload)
    assert failed and dropped
    expect(page.locator("#schedule-status")).to_contain_text("Синхронизировано", timeout=10000)
    saved = page.evaluate("""f => ScheduleCloud.addLesson(f,[{student_id:'st-masha'}])""", payload)
    assert len([row for row in cabinet.lessons() if row["title"] == "Повтор тест"]) == 1
    assert len(cabinet.people(saved["id"])) == 1
    context.unroute("https://fakesb.test/db", drop_after_insert)
    page.locator("#schedule-refresh").click()
    expect(page.locator(".sc-plate")).to_have_count(3)
    # Отсутствие связи: копия после перезагрузки и последующее обновление.
    page.wait_for_timeout(500)
    context.route("https://fakesb.test/db", lambda route: route.abort())
    page.reload()
    expect(page.locator("#schedule-status")).to_contain_text("Нет связи", timeout=15000)
    expect(page.locator(".sc-plate")).to_have_count(3)
    context.unroute("https://fakesb.test/db")
    context.route("https://fakesb.test/db", cabinet.handle_db)
    page.locator("#schedule-refresh").click()
    expect(page.locator("#schedule-status")).to_contain_text("Синхронизировано")
    page.on("dialog", lambda dialog: dialog.accept())
    page.locator("#account-action").click()
    expect(page.locator("#schedule-status")).to_contain_text("Демо")
    expect(panel.locator(".lesson[data-area=pair]")).to_have_count(0)
    assert not [error for error in errors if "fakesb.test/db" not in error], errors
    context.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(Path(__file__).parent / "dist"))) as server, ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1]))) as site_server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        Thread(target=site_server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        site_url = f"http://127.0.0.1:{site_server.server_port}/"
        for engine in (pw.webkit, pw.chromium):
            browser = engine.launch()
            demo(browser, url)
            print(engine.name, "деморасписание готово", flush=True)
            account(browser, url, site_url)
            print(engine.name, "аккаунт и синхронизация готовы", flush=True)
            browser.close()
        server.shutdown()
        site_server.shutdown()
