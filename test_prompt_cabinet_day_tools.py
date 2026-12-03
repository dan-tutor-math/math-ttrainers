"""
Действия дня в расписании и шаблоне недели (old-app-gap.md, раздел 14, п. 3):
schedule.js (dayActions / bindDayActions / paintHours / плашка буфера),
schedule-tpl.js (ScheduleTpl.dayKind), schedule-cloud.js (addLessons,
deleteLessons, addSlots, deleteSlots — пакетом).

Supabase — та же заглушка, что в test_prompt_cabinet_schedule_tpl.py (берём
её текст оттуда, чтобы не держать две копии). «Сегодня» — среда 18.11.2026,
неделя 16–22.11.2026.

Проверяет:
  A. ⧉ копирует день в localStorage, плашка «Скопирован день …», ↓ становится
     доступной;
  B. ↓ в пустой день — без вопроса, пакетом (занятия одним запросом,
     участники другим), без статусов;
  C. ↓ в занятый день — своё окно «заменить N занятий?», «Заменить»;
  D. буфер между вкладками: копия в другой вкладке видна сразу (storage);
     «Отменить» на плашке чистит буфер;
  E. ✕ очистить день: «Отмена» и Esc ничего не удаляют, подтверждение —
     удаляет, предупреждение об отметках;
  F. событие: «13:00 ◆ Врач» в быстром вводе, ◆ в шапке дня → окно
     «Событие», правка названия в окне занятия;
  G. ▤ все часы: виртуальные окна 9–21 без записи в базу, щелчок — быстрый
     ввод с временем, повторно — свернуть;
  H. шаблон: день расписания → день шаблона и обратно, очистить день
     шаблона, ▤ и событие в шаблоне, очистить шаблон;
  I. очистить неделю — только эта неделя; «Неделя» — кнопки в шапке дня;
     телефон 375 без прокрутки вбок; нет ошибок JS; нет браузерных confirm.

Запуск: python3 test_prompt_cabinet_day_tools.py (сервер поднимается сам).
"""
import contextlib
import http.client
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = 8967
BASE = f"http://127.0.0.1:{PORT}"
FAILS = []
WEEK = "2026-11-16"
TEACHER = {"id": "11111111-1111-4111-8111-111111111111", "email": "teacher@test.ru", "password": "secret1"}
OTHER_ID = "22222222-2222-4222-8222-222222222222"
T = TEACHER["id"]


def check(name, cond, extra=""):
    print(("[OK] " if cond else "[FAIL] ") + name + (f" — {extra}" if extra and not cond else ""))
    if not cond:
        FAILS.append(name)


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/cabinet.html")
                conn.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        else:
            raise RuntimeError("локальный сервер не поднялся")
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


_src = open(os.path.join(HERE, "test_prompt_cabinet_schedule_tpl.py"), encoding="utf-8").read()
FAKE_SB_JS = _src.split('FAKE_SB_JS = r"""', 1)[1].split('"""', 1)[0].replace("__USERS__", json.dumps(TEACHER))

STATE = {"db": "", "posts": 0}
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS"}


def st_row(sid, name, owner=T):
    return {"id": sid, "owner": owner, "name": name, "grade": None, "exam": None, "note": "", "boards": [], "dur_min": None,
            "archived_at": None, "created_at": "2026-01-01T00:00:00Z", "updated_at": "2026-01-01T00:00:00Z"}


def lesson_row(lid, day, start, dur, fmt="single"):
    return {"id": lid, "owner": T, "day": day, "start_min": start, "dur_min": dur, "format": fmt, "is_event": False, "title": "",
            "note": "", "board_id": None, "group_id": None, "from_slot": None, "ext_id": None,
            "created_at": "2026-01-01T00:00:00Z", "updated_at": "2026-01-01T00:00:00Z"}


def part(pid, lid, sid, status="plan", pos=0):
    return {"id": pid, "owner": T, "lesson_id": lid, "student_id": sid, "guest_name": None, "status": status, "pos": pos}


def fresh_db():
    return {
        "students": [st_row("st-masha", "Маша Иванова"), st_row("st-petya", "Петя Сидоров"), st_row("st-vasya", "Вася Козлов"),
                     st_row("st-other", "Чужой Ученик", owner=OTHER_ID)],
        "teacher_settings": [], "boards": [],
        "lessons": [lesson_row("les-a", "2026-11-17", 600, 60), lesson_row("les-b", "2026-11-17", 900, 90, "pair"),
                    lesson_row("les-c", "2026-11-18", 720, 60),
                    lesson_row("les-next", "2026-11-24", 600, 60)],   # следующая неделя — «очистить неделю» не трогает
        "lesson_students": [part("ls-a", "les-a", "st-masha", "done"), part("ls-b1", "les-b", "st-masha"), part("ls-b2", "les-b", "st-petya", pos=1),
                            part("ls-c", "les-c", "st-petya"), part("ls-n", "les-next", "st-petya")],
        "student_groups": [], "student_group_members": [],
        "week_templates": [{"id": "tpl-1", "owner": T, "name": "Осенний", "is_active": True, "pos": 0}],
        "template_slots": [{"id": "slot-thu", "owner": T, "template_id": "tpl-1", "weekday": 4, "start_min": 960, "dur_min": 60, "format": "single",
                            "is_event": False, "title": "", "note": "", "group_id": None, "pos": 0}],
        "template_slot_students": [{"id": "tss-1", "owner": T, "slot_id": "slot-thu", "student_id": "st-vasya", "guest_name": None, "pos": 0}],
    }


STATE["db"] = json.dumps(fresh_db())


def db():
    return json.loads(STATE["db"])


def tbl(name):
    return [r for r in db().get(name, []) if r["owner"] == T]


def on_day(day):
    return sorted([l for l in tbl("lessons") if l["day"] == day], key=lambda l: l["start_min"] if l["start_min"] is not None else -1)


def people(lesson_id):
    return sorted([p for p in tbl("lesson_students") if p["lesson_id"] == lesson_id], key=lambda p: p["pos"])


def slots(wd=None):
    return sorted([s for s in tbl("template_slots") if wd is None or s["weekday"] == wd], key=lambda s: s["start_min"] if s["start_min"] is not None else -1)


def handle_db(route, request):
    if request.method == "GET":
        route.fulfill(status=200, content_type="application/json", body=STATE["db"], headers=CORS)
    elif request.method == "POST":
        STATE["db"] = request.post_data or STATE["db"]
        STATE["posts"] += 1
        route.fulfill(status=200, content_type="application/json", body="{}", headers=CORS)
    else:
        route.fulfill(status=204, headers=CORS)


FIXED_NOW_JS = r"""
(() => {
  const R = Date, OFF = new R(2026, 10, 18, 12, 0, 0).getTime() - R.now();
  class D extends R {
    constructor(...a){ if (a.length) super(...a); else super(R.now() + OFF); }
    static now(){ return R.now() + OFF; }
  }
  window.Date = D;
  // браузерные окна запрещены: всё — свои стеклянные
  window.__nativeAsk = 0;
  window.confirm = () => { window.__nativeAsk++; return true; };
  window.alert = () => { window.__nativeAsk++; };
  window.prompt = () => { window.__nativeAsk++; return null; };
  // проверки — про показ одной недели («Вид → Показ в „Строках“»); список месяца — в test_prompt_cabinet_week_month.py
  try { if (!localStorage.getItem('cabinet:schedule:look')) localStorage.setItem('cabinet:schedule:look', JSON.stringify({ span: 'week' })); } catch (e) {}
})();
"""


def new_context(browser, **kw):
    ctx = browser.new_context(**kw)
    ctx.add_init_script(FIXED_NOW_JS)
    ctx.route("https://**/*", lambda r: r.abort())
    ctx.route("https://fakesb.test/db", handle_db)
    ctx.route("**/supabase-js.umd.js", lambda r: r.fulfill(status=200, content_type="application/javascript", body=FAKE_SB_JS))
    return ctx


PAGE = {"p": None}


def wait_db(cond, what, timeout=5.0):
    # ждать через страницу: заглушку базы обслуживает этот же поток Python
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if cond():
                return True
        except Exception:
            pass
        PAGE["p"].wait_for_timeout(50)
    print("   (ждали: " + what + ")")
    return False


def open_schedule(page, week=WEEK):
    page.goto(f"{BASE}/cabinet.html#/schedule/{week}")
    page.reload()
    page.wait_for_selector("#scHost .sc-body", timeout=5000)
    page.wait_for_function("() => !document.querySelector('#scBody .empty') || document.querySelector('#scBody .empty').textContent.indexOf('Загружаем') < 0")


def da(day, act):
    return f"#scHost [data-dact={act}][data-ref='week:{day}']"


def ta(wd, act):
    return f"#scHost [data-dact={act}][data-ref='tpl:{wd}']"


def ask_click(page, label):
    page.wait_for_selector(".sc-modal .sc-ask-btns", timeout=3000)
    page.click(f".sc-modal .sc-ask-btns button:text-is('{label}')")


def idle(page):
    # действие дня закончилось — кнопки снова доступны
    page.wait_for_function("() => document.querySelector('#scHost .sc-dacts') && !document.querySelector('#scHost [data-dact=event][disabled]')")


def check_week_copy(page):
    initial = fresh_db()
    source = "2026-11-30"
    target = "2026-12-07"
    for row in initial["lessons"]:
        row["day"] = {"les-a": source, "les-b": "2026-12-01", "les-c": "2026-12-06",
                      "les-next": "2026-12-10"}[row["id"]]
    event = initial["lessons"][2]
    event.update(is_event=True, title="Созвон", note="Подготовить вопросы")
    initial["lesson_students"] = [p for p in initial["lesson_students"] if p["lesson_id"] != event["id"]]
    STATE["db"] = json.dumps(initial)
    open_schedule(page, source)
    # Настройка вида синхронизируется с аккаунтом и может перекрыть локальную копию.
    page.locator("#scLook").click()
    page.get_by_text("Весь месяц — недели списком", exact=True).click()
    page.keyboard.press("Escape")
    copy = f"[data-week-copy='week:{source}']"
    paste = f"[data-week-paste='week:{target}']"
    page.click(copy)
    check("J1 можно вставить неделю в другую неделю",
          "Скопирована неделя" in page.inner_text("#scClip") and page.is_enabled(paste)
          and page.is_disabled(f"[data-week-paste='week:{source}']"))
    page.click(paste)
    ask_click(page, "Отмена")
    check("J2 отмена замены оставляет занятия назначения", on_day("2026-12-10")[0]["id"] == "les-next")
    page.click(paste)
    ask_click(page, "Заменить")
    idle(page)
    page.reload()
    page.wait_for_selector(copy)
    result = [r for r in tbl("lessons") if target <= r["day"] <= "2026-12-13"]
    check("J3 после перезагрузки дни перенесены по порядку, пустые дни свободны",
          sorted(r["day"] for r in result) == [target, "2026-12-08", "2026-12-13"])
    page.evaluate("""() => {
      const add = ScheduleCloud.addLessons;
      ScheduleCloud.addLessons = () => {
        ScheduleCloud.addLessons = add;
        throw new Error('Проверка сбоя записи');
      };
    }""")
    page.click(paste)
    ask_click(page, "Заменить")
    idle(page)
    check("J3а при ошибке вставки исходные строки назначения сохранены",
          [r for r in tbl("lessons") if target <= r["day"] <= "2026-12-13"] == result)
    open_schedule(page, "2027-01-04")
    page.click("[data-week-paste='week:2027-01-04']")
    idle(page)
    check("J3б вставка в пустую неделю другого месяца", len(on_day("2027-01-04")) == 1
          and len(on_day("2027-01-05")) == 1 and len(on_day("2027-01-10")) == 1)
    pair = on_day("2026-12-08")[0]
    check("J4 время, длительность и участники пары скопированы",
          (pair["start_min"], pair["dur_min"], pair["format"]) == (900, 90, "pair")
          and [p["student_id"] for p in people(pair["id"])] == ["st-masha", "st-petya"])
    check("J5 новое занятие запланировано, у исходного сохранена отметка",
          people(on_day(target)[0]["id"])[0]["status"] == "plan" and people("les-a")[0]["status"] == "done")
    page.click(".sc-modes button[data-mode=tpl]")
    page.click("#tplNew")
    page.wait_for_function("() => document.querySelector('#tplName')?.value === 'Шаблон 2'")
    tpl_id = next(t["id"] for t in tbl("week_templates") if t["name"] == "Шаблон 2")
    tpl_paste = "[data-week-paste='tpl:']"
    page.click(tpl_paste)
    idle(page)
    added = [s for s in slots() if s["template_id"] == tpl_id]
    check("J6 новый шаблон: пн, вт и вс, событие с заметкой",
          sorted(s["weekday"] for s in added) == [1, 2, 7] and
          any(s["weekday"] == 7 and s["is_event"] and s["title"] == "Созвон" and
              s["note"] == "Подготовить вопросы" for s in added))
    page.click(tpl_paste)
    ask_click(page, "Отмена")
    check("J7 отмена вставки в шаблон сохраняет состав",
          [s for s in slots() if s["template_id"] == tpl_id] == added)
    page.click(tpl_paste)
    ask_click(page, "Заменить")
    idle(page)
    check("J8 повторная вставка заменяет только выбранный шаблон",
          len([s for s in slots() if s["template_id"] == tpl_id]) == 3 and
          [s["id"] for s in slots() if s["template_id"] == "tpl-1"] == ["slot-thu"])
    page.reload()
    page.click(".sc-modes button[data-mode=tpl]")
    page.click("#tplSel")
    page.get_by_text("Шаблон 2", exact=True).last.click()
    check("J9 после перезагрузки событие есть в воскресенье шаблона",
          "Созвон" in page.inner_text("section[data-wd='7']"))
    page.click("#tplViews button[data-v=grid]")
    page.wait_for_selector(".sc-tplgrid .sc-gday")
    page.click(tpl_paste)
    ask_click(page, "Заменить")
    idle(page)
    check("J10 сетка шаблона вставляет неделю из строк", len([s for s in slots() if s["template_id"] == tpl_id]) == 3)


def check_planner_copy(browser):
    STATE["db"] = json.dumps(fresh_db())
    ctx = new_context(browser, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    ctx.add_init_script("localStorage.setItem('__fakesb_session', " + json.dumps(json.dumps({"user": {"id": T, "email": "t@t"}})) + ")")
    page = ctx.new_page()
    PAGE["p"] = page
    page.goto(f"{BASE}/cabinet.html#/schedule/{WEEK}")
    page.wait_for_selector(da("2026-11-17", "copy") + ":enabled")
    rows = ".sc-views button[data-v=list]"
    grid = ".sc-views button[data-v=grid]"
    copy = "[data-week-copy='week:']"
    paste = "[data-week-paste='week:']"
    page.click(rows)
    page.click(copy)
    page.click(grid)
    planner_icons = page.locator('.sc-gday :is([data-dact=copy],[data-dact=paste])')
    check("K1а у всех семи дней планера компактные иконки копирования и вставки",
          planner_icons.count() == 14 and planner_icons.evaluate_all("""buttons => buttons.every(b => {
            const r = b.getBoundingClientRect();
            return !b.textContent.trim() && b.querySelector('svg') && b.getAttribute('aria-label') === b.title &&
              b.title && r.width === 24 && r.height === 24;
          })"""))
    check("K1 буфер недели виден и в планере", "Скопирована неделя" in page.inner_text("#scClip") and page.is_disabled(paste))
    page.click("#scNext")
    page.click(paste)
    ask_click(page, "Заменить")
    idle(page)
    check("K2 неделя из строк вставлена в планер", len(on_day("2026-11-24")) == 2 and len(on_day("2026-11-25")) == 1)
    page.click(copy)
    page.click("#scNext")
    page.click(rows)
    page.click(paste)
    idle(page)
    check("K3 неделя из планера вставлена в строки", len(on_day("2026-12-01")) == 2 and len(on_day("2026-12-02")) == 1)

    page.click(da("2026-12-01", "copy"))
    page.click(grid)
    wrap = page.locator(".sc-gwrap")
    wrap.evaluate("el => el.scrollLeft = el.scrollWidth")
    sunday = da("2026-12-06", "paste")
    page.locator(sunday).scroll_into_view_if_needed()
    check("K4а горизонтальная прокрутка остаётся внутри сетки", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    left = wrap.evaluate("el => el.scrollLeft")
    check("K4 кнопка последнего дня доступна внутри прокрученной сетки", left > 100 and page.is_visible(sunday + " svg") and "Вставить" in page.get_attribute(sunday, "aria-label"))
    page.click(sunday)
    idle(page)
    check("K5 воскресенье получило занятия, сетка сохранила прокрутку",
          len(on_day("2026-12-06")) == 2 and abs(wrap.evaluate("el => el.scrollLeft") - left) < 3)
    page.click(da("2026-12-06", "copy"))
    page.click(rows)
    page.click(da("2026-12-04", "paste"))
    idle(page)
    check("K6 день из планера вставлен в строки", len(on_day("2026-12-04")) == 2)
    old = on_day("2026-12-02")
    page.evaluate("""() => {
      ScheduleCloud.addLessons = () => Promise.reject(new Error('Ошибка сохранения копии'));
    }""")
    page.click(da("2026-12-02", "paste"))
    ask_click(page, "Заменить 1 занятие")
    idle(page)
    check("K7 сбой при замене дня сохраняет прежнее расписание", on_day("2026-12-02") == old)
    ctx.close()


def main():
    errors = []
    with local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = new_context(browser, viewport={"width": 1280, "height": 1400})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        PAGE["p"] = page
        page.goto(f"{BASE}/cabinet.html")
        page.evaluate("(id) => { localStorage.setItem('__fakesb_session', JSON.stringify({user:{id,email:'t@t'}}));"
                      " localStorage.setItem('cabinet:schedule:view', 'list'); }", T)
        open_schedule(page)
        TUE, WED, THU, FRI, SAT, SUN, MON = "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-16"

        # ── A. копировать
        header = page.locator(f"section[data-day='{TUE}'] .sc-dh")
        check("A1 в шапке дня — копирование, вставка, часы и очистка",
              header.locator("[data-dact]").evaluate_all("bs => bs.map(b => b.dataset.dact)") == ["copy", "paste", "hours", "clear"])
        event = page.locator(da(TUE, "event"))
        check("A1а событие справа от плюса в одной строке", event.evaluate("""b => {
          const plus = b.previousElementSibling;
          const p = plus.getBoundingClientRect(), r = b.getBoundingClientRect();
          return plus.hasAttribute('data-add') && p.right < r.left && r.top === p.top && r.height === p.height;
        }"""))
        check("A2 ↓ недоступна, пока буфер пуст; ⧉ пустого дня недоступна", page.is_disabled(da(FRI, "paste")) and page.is_disabled(da(FRI, "copy")))
        for action in ("copy", "paste"):
            button = page.locator(da(TUE, action))
            check(f"A2 {action}: компактный значок дня с подсказкой", button.locator("svg").is_visible()
                  and not button.inner_text().strip() and button.get_attribute("aria-label") == button.get_attribute("title")
                  and button.bounding_box()["width"] == 24)
        plus = page.locator(f".rw-add-visible[data-add='{TUE}']")
        check("A2 плюс 15 px на подложке 22 × 22", plus.inner_text() == "+" and
              plus.evaluate("el => getComputedStyle(el).fontSize === '15px' && el.offsetWidth === 22 && el.offsetHeight === 22"))
        page.click(da(TUE, "copy"))
        clip = page.evaluate("id => JSON.parse(localStorage.getItem('cabinet:schedule:clip:' + id))", T)
        check("A3 буфер в localStorage: 2 строки дня", clip and len(clip["items"]) == 2 and clip["label"] == "Вт, 17 ноября", str(clip))
        check("A4 в буфере нет статусов и id", clip and all("status" not in json.dumps(i) and "id" not in i for i in clip["items"]))
        page.wait_for_selector("#scClip")
        check("A5 плашка «Скопирован день Вт, 17 ноября»", "Скопирован день Вт, 17 ноября" in page.inner_text("#scClip"))
        check("A6 ↓ стала доступна", page.is_enabled(da(FRI, "paste")))

        # ── B. вставить в пустой день — пакетом
        posts0 = STATE["posts"]
        page.click(da(FRI, "paste"))
        wait_db(lambda: len(on_day(FRI)) == 2 and sum(len(people(l["id"])) for l in on_day(FRI)) == 3, "вставка в пятницу")
        idle(page)
        fr = on_day(FRI)
        check("B1 в пятнице 2 занятия, время и формат как во вторнике",
              [(l["start_min"], l["dur_min"], l["format"]) for l in fr] == [(600, 60, "single"), (900, 90, "pair")], str(fr))
        check("B2 участники на месте, статусы — «план»",
              [p["student_id"] for p in people(fr[1]["id"])] == ["st-masha", "st-petya"] and all(p["status"] == "plan" for l in fr for p in people(l["id"])))
        check("B3 пакетом: два запроса записи (занятия + участники)", STATE["posts"] - posts0 == 2, f"записей: {STATE['posts'] - posts0}")
        check("B4 без вопроса: окна нет", page.query_selector(".sc-modal") is None)
        check("B5 в «Строках» пятницы 2 строки", page.locator(f"section[data-day='{FRI}'] .rw-row:not(.rw-vrow):not(.draft)").count() == 2)

        # ── C. вставить в занятый день — свой вопрос
        page.click(da(WED, "paste"))
        page.wait_for_selector(".sc-modal .sc-ask-text")
        txt = page.inner_text(".sc-modal .sc-ask-text")
        check("C1 вопрос «заменить 1 занятие»", "уже 1 занятие" in txt and page.is_visible(".sc-modal button:text-is('Заменить 1 занятие')"), txt)
        check("C2 окно — стеклянная панель", page.evaluate("() => document.querySelector('.sc-modal .sc-sheet').classList.contains('panel')"))
        ask_click(page, "Заменить 1 занятие")
        wait_db(lambda: len(on_day(WED)) == 2 and not any(l["id"] == "les-c" for l in tbl("lessons")), "замена среды")
        idle(page)
        check("C3 среда заменена: прежнего занятия нет, 2 новых", [l["start_min"] for l in on_day(WED)] == [600, 900])

        # ── D. между вкладками
        page2 = ctx.new_page()
        page2.on("pageerror", lambda e: errors.append("вкладка 2: " + str(e)))
        page2.goto(f"{BASE}/cabinet.html#/schedule/{WEEK}")
        page2.wait_for_selector(f"#scHost section[data-day='{WED}'] .rw-row")
        check("D1 во второй вкладке тоже видна плашка буфера", "Вт, 17 ноября" in (page2.inner_text("#scClip") if page2.query_selector("#scClip") else ""))
        page2.click(da(WED, "copy"))
        page.wait_for_function("() => document.getElementById('scClip') && document.getElementById('scClip').textContent.indexOf('Ср, 18 ноября') >= 0", timeout=3000)
        check("D2 копия из другой вкладки сразу на плашке первой", True)
        page2.close()
        page.click("#scClipX")
        page.wait_for_function("() => !document.getElementById('scClip')")
        check("D3 «Отменить» чистит буфер, ↓ снова недоступна",
              page.evaluate("id => localStorage.getItem('cabinet:schedule:clip:' + id)", T) is None and page.is_disabled(da(FRI, "paste")))

        # ── E. очистить день
        page.click(da(TUE, "clear"))
        page.wait_for_selector(".sc-modal .sc-ask-text")
        check("E1 вопрос «Удалить 2 занятия» с предупреждением об отметках",
              "Удалить 2 занятия" in page.inner_text(".sc-modal .sc-ask-text") and page.is_visible(".sc-modal .sc-ask-warn"))
        ask_click(page, "Отмена")
        page.click(da(TUE, "clear"))
        page.wait_for_selector(".sc-modal .sc-ask-text")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        check("E2 «Отмена» и Esc ничего не удаляют", len(on_day(TUE)) == 2 and page.query_selector(".sc-modal") is None)
        page.click(da(TUE, "clear"))
        ask_click(page, "Удалить 2 занятия")
        wait_db(lambda: len(on_day(TUE)) == 0, "вторник очищен")
        idle(page)
        check("E3 вторник очищен, участники ушли каскадом",
              len(on_day(TUE)) == 0 and not any(p["lesson_id"] in ("les-a", "les-b") for p in tbl("lesson_students")))
        check("E4 в «Строках» вторника пусто", page.locator(f"section[data-day='{TUE}'] .rw-row:not(.rw-vrow):not(.draft)").count() == 0)

        # ── F. события
        # «Строки» (редизайн): «+ строка», время пустое, всё одной строкой в имени
        page.click(f".rw-add[data-add='{THU}']")
        page.wait_for_selector(f"section[data-day='{THU}'] .rw-row.draft .rw-in-names")
        page.fill(f"section[data-day='{THU}'] .rw-row.draft .rw-in-time", "")
        page.focus(f"section[data-day='{THU}'] .rw-row.draft .rw-in-names")
        page.keyboard.type("13:00 ◆ Врач")
        page.keyboard.press("Enter")
        wait_db(lambda: len(on_day(THU)) == 1, "событие в четверг")
        ev = on_day(THU)[0] if on_day(THU) else {}
        check("F1 «13:00 ◆ Врач» → событие без учеников", ev.get("is_event") is True and ev.get("title") == "Врач" and ev.get("start_min") == 780
              and not people(ev.get("id")), str(ev))
        page.wait_for_selector(f"section[data-day='{THU}'] .rw-ev")
        page.keyboard.press("Escape")
        check("F2 в строке — «Врач»", page.inner_text(f"section[data-day='{THU}'] .rw-ev") == "Врач")
        page.click(da(SAT, "event"))
        page.wait_for_selector("#edKind button.on[data-k=event]")
        check("F3 ◆ открывает окно с выбранным «Событие»", page.get_attribute("#edNames", "placeholder").startswith("Созвон"))
        page.fill("#edStart", "18:00")
        page.fill("#edNames", "Вебинар, ОГЭ")
        page.click("#edCreate")
        wait_db(lambda: len(on_day(SAT)) == 1, "событие в субботу")
        sat = on_day(SAT)[0] if on_day(SAT) else {}
        check("F4 событие из окна: название с запятой целиком, время 18:00", sat.get("is_event") is True and sat.get("title") == "Вебинар, ОГЭ"
              and sat.get("start_min") == 1080, str(sat))
        page.wait_for_function("() => !document.querySelector('.sc-modal')")
        page.click(f"section[data-day='{SAT}'] .rw-names")      # у события щелчок по названию — окно
        page.click("#spEdit")
        page.wait_for_selector("#edTitle")
        check("F5 окно события: название вместо формата и учеников", page.input_value("#edTitle") == "Вебинар, ОГЭ" and page.query_selector("#edFmt") is None)
        page.fill("#edTitle", "Вебинар ФИПИ")
        page.press("#edTitle", "Tab")
        wait_db(lambda: on_day(SAT)[0]["title"] == "Вебинар ФИПИ", "название события")
        check("F6 название события правится", on_day(SAT)[0]["title"] == "Вебинар ФИПИ")
        page.click("#edDone")
        page.keyboard.press("Escape")
        page.wait_for_function("() => !document.querySelector('.sc-side')")

        # ── G. все часы
        n_les = len(tbl("lessons"))
        hours = page.locator(da(MON, "hours"))
        check("G0 клавиатура и быстрый повторный щелчок сохраняют кнопку и состояние дня", hours.evaluate("""b => {
          const day = b.closest('.sc-day'), list = day.querySelector('.rw-list');
          const start = list.getBoundingClientRect().height;
          if (!b.querySelector('svg') || b.getAttribute('aria-expanded') !== 'false') return false;
          b.focus(); b.click();
          const animation = list.getAnimations().find(a => a.id === 'rw-hours');
          if (!animation) return false;
          animation.pause(); animation.currentTime = 90;
          const middle = list.getBoundingClientRect().height;
          const end = Number.parseFloat(animation.effect.getKeyframes().at(-1).height);
          b.click();
          return start < middle && middle < end && b.isConnected && document.activeElement === b &&
            b.getAttribute('aria-expanded') === 'false' && !list.querySelector('.rw-vrow');
        }"""))
        hours.press("Enter")
        check("G0а Enter разворачивает только выбранный день", hours.get_attribute("aria-expanded") == "true"
              and page.locator(da(WED, "hours")).get_attribute("aria-expanded") == "false")
        page.wait_for_selector(f"section[data-day='{MON}'] .rw-vrow")
        vt = page.eval_on_selector_all(f"section[data-day='{MON}'] .rw-vrow .rw-time", "els => els.map(e => e.textContent)")
        check("G1 пустой понедельник: 13 окон 09:00…21:00", vt == [f"{h:02d}:00" for h in range(9, 22)], str(vt))
        check("G2 окна не пишутся в базу", len(tbl("lessons")) == n_les)
        page.click(da(WED, "hours"))
        page.wait_for_selector(f"section[data-day='{WED}'] .rw-vrow")
        wt = page.eval_on_selector_all(f"section[data-day='{WED}'] .rw-row", "els => els.map(e => e.classList.contains('rw-vrow') ? e.textContent.slice(0,5) : 'L')")
        check("G3 среда: занятые часы без окон, окна между строками по времени",
              wt == ["09:00", "L", "11:00", "12:00", "13:00", "14:00", "L", "17:00", "18:00", "19:00", "20:00", "21:00"], str(wt))
        page.locator(f"section[data-day='{MON}'] .rw-vrow .rw-time").nth(1).click()
        q = f"section[data-day='{MON}'] .rw-row.draft"
        page.wait_for_selector(q + " .rw-in-names")
        check("G4 щелчок по окну 10:00 — новая строка с 10:00", page.input_value(q + " .rw-in-time") == "10:00")
        page.keyboard.type("Петя")
        page.keyboard.press("Enter")
        wait_db(lambda: len(on_day(MON)) == 1, "занятие из окна")
        wait_db(lambda: on_day(MON) and len(people(on_day(MON)[0]["id"])) == 1, "ученик занятия из окна")
        check("G5 занятие в 10:00 у Пети", on_day(MON) and on_day(MON)[0]["start_min"] == 600 and people(on_day(MON)[0]["id"])[0]["student_id"] == "st-petya")
        page.wait_for_selector(q + " .rw-in-names")
        page.keyboard.press("Escape")
        page.wait_for_function(f"() => document.querySelectorAll(\"section[data-day='{MON}'] .rw-vrow\").length === 12")
        check("G6 окно 10:00 занято — осталось 12", True)
        page.click(da(MON, "hours"))
        page.wait_for_function(f"() => !document.querySelector(\"section[data-day='{MON}'] .rw-vrow\")")
        check("G7 повторно — свернулось", True)
        page.click(da(WED, "hours"))

        # ── H. шаблон
        page.click(da(FRI, "copy"))
        page.click(".sc-modes button[data-mode=tpl]")
        page.wait_for_selector(ta(2, "paste"))
        check("H1 в шаблоне — те же кнопки дня и «Очистить шаблон»", page.is_visible(ta(4, "copy")) and page.is_visible("[data-wclear='tpl:']"))
        posts0 = STATE["posts"]
        page.click(ta(2, "paste"))
        wait_db(lambda: len(slots(2)) == 2, "день расписания → вторник шаблона")
        idle(page)
        s2 = slots(2)
        sp = [p["student_id"] for p in sorted(tbl("template_slot_students"), key=lambda p: p["pos"]) if s2 and p["slot_id"] == s2[1]["id"]]
        check("H2 пятница расписания → вторник шаблона: слоты, формат, ученики",
              [(s["start_min"], s["format"], s["template_id"]) for s in s2] == [(600, "single", "tpl-1"), (900, "pair", "tpl-1")] and sp == ["st-masha", "st-petya"], str(s2))
        check("H3 слоты тоже пакетом (2 записи)", STATE["posts"] - posts0 == 2, f"записей: {STATE['posts'] - posts0}")
        page.click(ta(4, "copy"))
        check("H4 плашка — «четверг шаблона «Осенний»»", "четверг шаблона «Осенний»" in page.inner_text("#scClip"))
        page.click(".sc-modes button[data-mode=week]")
        page.click(da(SUN, "paste"))
        wait_db(lambda: len(on_day(SUN)) == 1, "день шаблона → воскресенье")
        idle(page)
        su = on_day(SUN)
        check("H5 день шаблона → воскресенье расписания: Вася в 16:00",
              su and su[0]["start_min"] == 960 and [p["student_id"] for p in people(su[0]["id"])] == ["st-vasya"], str(su))
        page.click(".sc-modes button[data-mode=tpl]")
        page.click(ta(2, "clear"))
        ask_click(page, "Удалить 2 слота")
        wait_db(lambda: len(slots(2)) == 0, "очистить вторник шаблона")
        idle(page)
        check("H6 день шаблона очищен, участники слотов ушли", len(slots(2)) == 0 and len(tbl("template_slot_students")) == 1)
        page.click(ta(1, "hours"))
        page.wait_for_selector("section[data-wd='1'] .rw-vrow")
        check("H7 стрелка в шаблоне: 13 окон", page.locator("section[data-wd='1'] .rw-vrow").count() == 13 and len(slots()) == 1)
        page.locator("section[data-wd='1'] .rw-vrow .rw-time").first.click()
        qq = "section[data-wd='1'] .rw-row.draft"
        page.wait_for_selector(qq + " .rw-in-names")
        check("H8 окно шаблона → новая строка с 09:00", page.input_value(qq + " .rw-in-time") == "09:00")
        page.keyboard.type("◆ Созвон")
        page.keyboard.press("Enter")
        wait_db(lambda: len(slots(1)) == 1, "событие в шаблоне")
        s1 = slots(1)[0] if slots(1) else {}
        check("H9 событие в шаблоне", s1.get("is_event") is True and s1.get("title") == "Созвон" and s1.get("start_min") == 540, str(s1))
        page.keyboard.press("Escape")
        page.click(ta(3, "event"))
        page.wait_for_selector("section[data-wd='3'] .rw-row.draft .rw-in-names")
        check("H10 ◆ в шаблоне — новая строка «◆ »", page.input_value("section[data-wd='3'] .rw-row.draft .rw-in-names") == "◆ ")
        page.keyboard.press("Escape")
        page.click("[data-wclear='tpl:']")
        ask_click(page, "Удалить 2 слота")
        wait_db(lambda: len(slots()) == 0, "очистить шаблон")
        check("H11 шаблон очищен целиком, сам шаблон остался", len(slots()) == 0 and len(tbl("week_templates")) == 1)
        idle(page)

        # ── I. очистить неделю, «Неделя», телефон
        page.click(".sc-modes button[data-mode=week]")
        nweek = len([l for l in tbl("lessons") if WEEK <= l["day"] <= SUN])
        page.click("[data-wclear='week:']")
        page.wait_for_selector(".sc-modal .sc-ask-text")
        check("I1 вопрос «очистить неделю» с числом занятий", f"Удалить {nweek} " in page.inner_text(".sc-modal .sc-ask-text"), page.inner_text(".sc-modal .sc-ask-text"))
        page.click(".sc-modal .sc-ask-btns button.danger")
        wait_db(lambda: not [l for l in tbl("lessons") if WEEK <= l["day"] <= SUN], "неделя очищена")
        check("I2 неделя пуста, следующая неделя не тронута", [l["id"] for l in tbl("lessons")] == ["les-next"])
        idle(page)
        check("I3 после очистки «Очистить неделю» недоступна", page.is_disabled("[data-wclear='week:']"))
        page.reload()
        page.wait_for_selector("#scHost .sc-body")
        page.click(".sc-views button[data-v=grid]")
        page.wait_for_selector(".sc-gday .sc-dacts")
        check("I4 в шапке колонки планера есть действия дня",
              page.locator(".sc-gday [data-dact=paste]").count() == 7 and page.locator(".sc-gday [data-dact=hours]").count() == 0)
        page.click(".sc-views button[data-v=list]")
        check("I5 нет браузерных confirm/alert/prompt", page.evaluate("() => window.__nativeAsk") == 0)

        ph = new_context(browser, viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
        pp = ph.new_page()
        pp.on("pageerror", lambda e: errors.append("телефон: " + str(e)))
        PAGE["p"] = pp
        pp.goto(f"{BASE}/cabinet.html")
        pp.evaluate("(id) => { localStorage.setItem('__fakesb_session', JSON.stringify({user:{id,email:'t@t'}})); }", T)
        open_schedule(pp)
        pp.emulate_media(reduced_motion="reduce")
        pp.click(da(MON, "hours"))
        pp.wait_for_selector(".rw-vrow")
        check("I6а при уменьшении движения часы и стрелка меняются сразу", pp.locator(da(MON, "hours")).evaluate("""b =>
          b.getAttribute('aria-expanded') === 'true' && getComputedStyle(b.querySelector('svg')).transitionDuration === '0s' &&
          b.closest('.sc-day').querySelector('.rw-list').getAnimations().length === 0"""))
        sw = pp.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
        check("I6 телефон 375: без прокрутки вбок с кнопками дня и окнами", sw[0] <= sw[1], str(sw))
        ph.close()

        PAGE["p"] = page
        check_week_copy(page)
        check("I7 нет ошибок JS", not errors, "; ".join(errors[:3]))
        ctx.close()
        check_planner_copy(browser)
        browser.close()
        with pw.webkit.launch() as mobile_browser:
            check_planner_copy(mobile_browser)

    print("ПРОВАЛЕНО: " + ", ".join(FAILS) if FAILS else "Все проверки прошли")
    sys.exit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
