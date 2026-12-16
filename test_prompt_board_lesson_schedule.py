"""Доски по расписанию. Настоящие страницы, IndexedDB и Supabase SDK, ответы сервера тестовые."""
import base64
import json
import os
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
from test_prompt_home_sign_in import INVITED, site

TEACHER = {**INVITED, "user_metadata": {"has_password": True}}
STUDENT = {**TEACHER, "id": "44444444-4444-4444-8444-444444444444", "app_metadata": {"mathh_role": "student"}}
DAY = "2026-12-01"
NEXT = "2026-12-02"
BOARDS = [
    ("anna", "Аня", "class"), ("boris", "Борис", None), ("lera", "Лера", None),
    ("shared", "Доска пары", None), ("archive", "Материалы", None), ("free", "Заготовки", "class"),
]


def participant(student_board, start, duration=60, *, day=DAY, pinned=None, status="plan", event=False):
    return {"lessons": {"day": day, "start_min": start, "dur_min": duration, "board_id": pinned,
                        "is_event": event}, "students": {"boards": [student_board, "cloud-free"]}, "status": status}


def session(user):
    exp = 2114380800
    parts = [{"typ": "JWT", "alg": "HS256"}, {"sub": user["id"], "exp": exp}]
    encoded = [base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=") for x in parts]
    return {"access_token": ".".join([*encoded, "c3R1Yg"]), "refresh_token": "local-test",
            "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": user}


def run(browser, url):
    rows = [
        participant("cloud-anna", 600, 45),
        participant("boris", 645, 45),
        participant("cloud-archive", 720, pinned="cloud-shared"),
        participant("cloud-lera", 720, pinned="cloud-shared"),
        participant("cloud-boris", 930),
        participant("cloud-free", None), participant("cloud-archive", 600, status="skip"),
        participant("cloud-free", 610, status="move"), participant("cloud-free", 610, event=True),
        participant("cloud-lera", 30, day=NEXT)
    ]
    context = browser.new_context(timezone_id="Europe/Moscow", viewport={"width": 1180, "height": 760})
    calls = []
    account = TEACHER

    def cloud(route):
        req = route.request
        u = urlsplit(req.url)
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                   "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS"}
        if req.method == "OPTIONS":
            route.fulfill(status=204, headers=headers)
            return
        data = []
        if u.path == "/auth/v1/user":
            data = account
        elif u.path == "/rest/v1/boards":
            data = [{"id": "cloud-" + b, "title": name, "owner": INVITED["id"],
                     "created_at": "2026-11-01T00:00:00Z", "trashed_at": None} for b, name, _ in BOARDS]
        elif u.path == "/rest/v1/lesson_students":
            q = parse_qs(u.query)
            assert req.method == "GET" and q["owner"] == ["eq." + INVITED["id"]], q
            assert q["status"] == ["in.(plan,done)"] and q["lessons.is_event"] == ["eq.false"], q
            assert "lessons!inner(day,start_min,dur_min,board_id)" in q["select"][0] and "students(boards)" in q["select"][0]
            lo, hi = sorted(q["lessons.day"])
            assert lo.startswith("gte.") and hi.startswith("lte.") and q["limit"] == ["250"]
            calls.append((lo, hi))
            data = [r for r in rows if lo[4:] <= r["lessons"]["day"] <= hi[4:]
                    and r["status"] in ("plan", "done") and not r["lessons"]["is_event"]]
        route.fulfill(json=data, headers=headers)

    context.route("https://**/*", cloud)
    context.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript",
                  body="window.SUPABASE_CONFIG={url:'https://fixture.supabase.co',anonKey:'fixture'};"))
    context.route("**/test-blank", lambda route: route.fulfill(content_type="text/html", body="<title>Тест</title>"))
    page = context.new_page()
    page.goto(url + "/test-blank")
    page.evaluate("""async ({boards, session}) => {
      localStorage.setItem('sb-fixture-auth-token', JSON.stringify(session));
      await new Promise((ok, fail) => {
        const req = indexedDB.open('ogeBoardsDB', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('state');
        req.onsuccess = () => {
          const tx = req.result.transaction('state', 'readwrite'), store = tx.objectStore('state');
          const items = boards.map(([id, name, folderId], i) => ({
            id, name, folderId, cloudBoardId:'cloud-' + id, cloudRole:'owner', createdAt:Date.UTC(2026,10,20+i,12), updatedAt:Date.UTC(2026,10,29,12), rev:1
          }));
          store.put({__v:2, folders:[{id:'class', name:'Ученики'}], boards:items, deleted:[]}, 'db');
          items.forEach(b => store.put({objects:[], imageLib:[]}, 'boarddata:'+b.id));
          tx.oncomplete = () => {req.result.close(); ok();}; tx.onerror = () => fail(tx.error);
        };
      });
    }""", {"boards": BOARDS, "session": session(TEACHER)})
    page.clock.install(time="2026-12-01T08:59:54+03:00")
    page.clock.pause_at("2026-12-01T08:59:57+03:00")
    page.goto(url + "/boards.html")
    card = lambda b: page.locator('#blGrid [data-board="' + b + '"]')
    ordered = lambda: page.locator("#blGrid .bl-card").evaluate_all("(cards) => cards.map(c => c.dataset.board || c.dataset.folder)")
    # Первый показ ждёт тему аккаунта до 1,5 с. Виртуальные часы иначе стоят.
    page.clock.run_for(2000)
    expect(card("anna")).to_be_visible()
    expect(page.locator("#blSortLabel")).to_have_text("По расписанию")
    assert ordered()[:4] == ["anna", "boris", "shared", "class"], ordered()
    assert page.locator("[data-lesson]").count() == 0
    assert card("free").count() == 0 and card("shared").count() == 1

    page.clock.fast_forward(1000)
    expect(card("anna")).to_have_attribute("data-lesson", "soon")
    expect(card("anna").locator(".bl-lesson-time")).to_have_text("Урок в 10:00")
    page.clock.fast_forward(60 * 60 * 1000)
    expect(card("anna")).to_have_attribute("data-lesson", "now")
    expect(card("boris")).to_have_attribute("data-lesson", "soon")
    expect(card("anna").locator(".bl-lesson-time")).to_have_text("Идёт урок · 10:00")
    if os.environ.get("MATHH_SCHEDULE_SCREENSHOT"):
        grid = page.locator("#blGrid").bounding_box()
        page.screenshot(path=os.environ["MATHH_SCHEDULE_SCREENSHOT"], clip={
            "x": grid["x"] - 16, "y": 0, "width": grid["width"] + 32, "height": grid["y"] + grid["height"] + 18})
    page.clock.fast_forward(45 * 60 * 1000)
    expect(card("boris")).to_have_attribute("data-lesson", "now")
    expect(card("anna")).not_to_have_attribute("data-lesson", "now")
    assert ordered()[:3] == ["boris", "shared", "anna"], ordered()
    expect(card("anna").locator(".bl-lesson-time")).to_have_text("Урок прошёл · 10:00")
    card("anna").click()
    expect(page.locator("#screenBoard")).to_be_visible()
    assert page.evaluate("getCurrentBoard().id") == "anna"
    page.locator("#bdBack").click()
    expect(card("anna")).to_be_visible()
    assert page.evaluate("getDB().boards.find(b => b.id === 'anna').folderId") == "class"

    def choose(mode):
        page.locator("#blSortBtn").click()
        page.locator(f'#blSortPop [data-sort="{mode}"]').click()

    for mode in ("az", "my", "new", "old", "work"):
        choose(mode)
        expect(card("boris")).to_have_attribute("data-lesson", "now")
        assert card("anna").count() == 0
    choose("az")
    page.clock.run_for(2000)  # обычная отложенная запись выбора в IndexedDB
    page.reload()
    page.clock.run_for(1600)
    expect(page.locator("#blSortLabel")).to_have_text("По названию (А—Я)")
    expect(card("boris")).to_have_attribute("data-lesson", "now")
    page.locator('#blGrid [data-folder="class"]').click()
    expect(card("anna")).to_be_visible()
    expect(card("free")).to_be_visible()
    page.locator('[data-nav="__root"]').click()
    choose("schedule")
    expect(card("anna")).to_be_visible()
    # Смена расписания в другой вкладке кабинета.
    rows[1]["status"] = "move"
    other = context.new_page()
    other.goto(url + "/test-blank")
    other.evaluate("(id) => localStorage.setItem('cabinet:schedule:cache:'+id,'{}')", INVITED["id"])
    other.close()
    expect(card("boris")).not_to_have_attribute("data-lesson", "now")
    assert ordered()[:3] == ["shared", "boris", "anna"], ordered()
    page.clock.fast_forward(12 * 60 * 60 * 1000 + 45 * 60 * 1000)
    expect(card("lera")).to_have_attribute("data-lesson", "soon")
    page.clock.fast_forward(30 * 60 * 1000)
    expect(card("lera")).to_have_attribute("data-lesson", "soon")
    assert ordered()[:2] == ["lera", "class"] and card("anna").count() == 0, ordered()
    page.clock.fast_forward(30 * 60 * 1000)
    expect(card("lera")).to_have_attribute("data-lesson", "now")
    page.clock.fast_forward(60 * 60 * 1000)
    assert page.locator("[data-lesson]").count() == 0
    assert calls and calls[-1] == ("gte.2026-12-01", "lte.2026-12-03"), calls

    page.evaluate("() => SB.auth.signOut({scope:'local'})")
    page.clock.fast_forward(1)
    expect(page.locator(".bl-lesson-time")).to_have_count(0)
    count_before_student = len(calls)
    account = STUDENT
    signed_in = page.evaluate("s => SB.auth.setSession(s)", session(STUDENT))
    assert not signed_in.get("error"), signed_in.get("error")
    page.clock.run_for(100)
    expect(page.locator("#blGrid")).to_be_visible()
    assert page.locator(".bl-lesson-time").count() == 0 and len(calls) == count_before_student
    context.close()


if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine in [pw.chromium, pw.webkit]:
            with engine.launch() as browser:
                run(browser, url)
                print(engine.name, "— подсветка, сортировки, смена расписания и даты прошли")
    print("готово")
