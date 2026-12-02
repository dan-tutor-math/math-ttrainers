"""Индивидуальные темы на одном аккаунте и восстановление в другом браузере."""
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from test_prompt_board_lesson_schedule import TEACHER, session
from test_prompt_rus_board_check import LITE, SEED_JS
from test_prompt_home_sign_in import site


NAMES = {"kostya": "Константин", "lera": "Лера", "extra": "Геометрия", "shared": "Занятие в паре", "free": "Резерв"}
STUDENTS = [
    {"id": "s1", "name": "Костя", "boards": ["cloud-kostya", "cloud-extra", "cloud-shared"], "archived_at": None},
    {"id": "s2", "name": "Лера", "boards": ["cloud-lera", "cloud-shared"], "archived_at": None},
]


class Cloud:
    def __init__(self):
        self.settings = {"sessionBind": "tab"}
        self.version = 1
        self.fail_shared_write = False

    def handle(self, route):
        req = route.request
        url = urlsplit(req.url)
        q = parse_qs(url.query)
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                   "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS,DELETE"}
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        data = []
        if url.path == "/auth/v1/user":
            data = TEACHER
        elif url.path == "/rest/v1/boards":
            data = [{"id": "cloud-" + k, "title": n, "owner": TEACHER["id"],
                     "created_at": "2026-10-12T10:00:00Z", "trashed_at": None} for k, n in NAMES.items()]
        elif url.path == "/rest/v1/students":
            data = STUDENTS
            if "boards" in q:
                keys = q["boards"][0].removeprefix("ov.{").removesuffix("}").split(",")
                data = [s for s in data if set(s["boards"]).intersection(keys)]
        elif url.path == "/rest/v1/teacher_settings":
            if req.method == "PATCH" or "owner" in q:
                assert q.get("owner") == ["eq." + TEACHER["id"]], q
            if req.method == "PATCH":
                board_themes = req.post_data_json["settings"]["themeProfile"].get("boards", {})
                if self.fail_shared_write and "cloud-shared" in board_themes:
                    return route.fulfill(status=403, json={"message": "Нет прав для записи"}, headers=headers)
                if q.get("updated_at") == ["eq.v" + str(self.version)]:
                    self.settings = req.post_data_json["settings"]
                    self.version += 1
                    data = [{"owner": TEACHER["id"]}]
            else:
                data = [{"owner": TEACHER["id"], "settings": self.settings, "updated_at": "v" + str(self.version)}]
        if "application/vnd.pgrst.object" in req.headers.get("accept", "") and isinstance(data, list):
            if not data:
                return route.fulfill(status=406, json={"code": "PGRST116", "details": "The result contains 0 rows"}, headers=headers)
            data = data[0]
        route.fulfill(json=data, headers=headers)


def new_device(browser, cloud, url, **options):
    defaults = {"color_scheme":"light", "viewport":{"width":1260, "height":860}}
    ctx = browser.new_context(**(defaults | options))
    ctx.route("https://**/*", cloud.handle)
    ctx.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript",
              body="window.SUPABASE_CONFIG={url:'https://fixture.supabase.co',anonKey:'fixture'};"))
    ctx.route("**/test-blank", lambda route: route.fulfill(content_type="text/html", body="<title>Тест</title>"))
    seed = ctx.new_page()
    seed.goto(url + "/test-blank")
    seed.evaluate("s => localStorage.setItem('sb-fixture-auth-token', JSON.stringify(s))", session(TEACHER))
    boards = [{**LITE, "id": k, "name": n, "cloudBoardId": "cloud-" + k, "cloudRole": "owner"} for k, n in NAMES.items()]
    seed.evaluate(SEED_JS, [boards, {k: {"objects": [], "imageLib": []} for k in NAMES}])
    seed.close()
    return ctx


def board_page(ctx, url, key, student=None):
    page = ctx.new_page()
    page.goto(url + "/boards.html#board=" + key)
    expect(page.locator("#screenBoard")).to_be_visible()
    page.wait_for_function("() => window.MathhThemeProfile?.info().board")
    if student:
        page.wait_for_function("s => MathhThemeProfile.info().studentId === s", arg=student)
    return page


def settings(page):
    if not page.locator("#fieldTheme").is_visible():
        page.locator("#lgMenuToggle").click()
        page.locator("#menuFieldSettings").click()


def choose(page, control, value):
    page.locator(f'#{control} input[value="{value}"]').check()


def seen(page, mode, accent):
    expect(page.locator("html")).to_have_attribute("data-theme", mode)
    expect(page.locator("html")).to_have_attribute("data-mathh-accent", accent)


def run(browser, url):
    cloud = Cloud()
    with new_device(browser, cloud, url) as ctx:
        home = ctx.new_page()
        home.goto(url + "/index.html")
        home.wait_for_function("() => window.MathhThemeProfile?.info().ownerId")
        settings(home)
        home.locator("#fieldThemeScope").select_option("home")
        choose(home, "fieldAccent", "math")
        choose(home, "fieldTheme", "light")
        k = board_page(ctx, url, "kostya", "s1")
        l = board_page(ctx, url, "lera", "s2")
        seen(k, "light", "math")
        seen(l, "light", "math")
        for page, color in [(k, "soc"), (l, "rus")]:
            settings(page)
            page.locator("#fieldThemeScope").select_option("student")
            choose(page, "fieldAccent", color)
        choose(l, "fieldTheme", "dark")
        seen(k, "light", "soc")
        seen(l, "dark", "rus")
        seen(home, "light", "math")
        # Совместное занятие может добавить номер сессии перед именем.
        assert "Костя" in k.title() and "Лера" in l.title(), (k.title(), l.title())
        assert k.locator("link[data-board-theme-icon]").get_attribute("href") != l.locator("link[data-board-theme-icon]").get_attribute("href")
        extra = board_page(ctx, url, "extra", "s1")
        seen(extra, "light", "soc")
        settings(extra)
        expect(extra.locator("#fieldThemeScope")).to_have_value("board")
        extra.locator("#fieldThemeScope").select_option("board")
        choose(extra, "fieldAccent", "eng")
        seen(k, "light", "soc")
        seen(extra, "light", "eng")
        extra.locator("#fieldThemeScope").select_option("student")
        expect(extra.locator('#fieldAccent input[value="soc"]')).to_be_checked()
        seen(extra, "light", "eng")
        extra.locator("#fieldThemeScope").select_option("board")
        group = board_page(ctx, url, "shared")
        seen(group, "light", "math")
        settings(group)
        expect(group.locator("#fieldThemeScope")).to_have_value("board")
        expect(group.locator('#fieldThemeScope option[value=student]')).to_be_disabled()
        choose(home, "fieldAccent", "inf")
        seen(group, "light", "math")
        seen(k, "light", "soc")
        seen(l, "dark", "rus")
        # При отказе записи учитель видит ошибку и может повторить выбор.
        group.locator("#fieldThemeScope").select_option("board")
        cloud.fail_shared_write = True
        choose(group, "fieldAccent", "phys")
        expect(group.locator(".field-profile-error")).to_contain_text("Не удалось сохранить")
        seen(group, "light", "math")
        cloud.fail_shared_write = False
        # У второго устройства нет localStorage первого. Восстановление возможно только из аккаунта.
        with new_device(browser, cloud, url) as other:
            copy = board_page(other, url, "extra", "s1")
            seen(copy, "light", "eng")
            other_home = other.new_page()
            other_home.goto(url + "/index.html")
            seen(other_home, "light", "inf")
            settings(extra)
            extra.locator("#fieldThemeScopeReset").click()
            seen(extra, "light", "soc")
            # Доска включает защиту от циклической перезагрузки в первые секунды открытия.
            copy.wait_for_function("() => !sessionStorage.getItem('boardsAutoOpenAttempt')")
            copy.reload()
            seen(copy, "light", "soc")
            # Возврат одной доски к теме ученика и ученика к общей — независимые действия.
            k.locator("#fieldThemeScopeReset").click()
            seen(k, "light", "math")
            seen(extra, "light", "math")
            seen(l, "dark", "rus")
            # Между устройствами нет предварительного показа. Второе обновляет
            # настройки с сервера после подтверждения записи на первом.
            k.wait_for_function("""() => {
                const key = 'mathh:theme-profile:v1:data:' + MathhThemeProfile.info().ownerId;
                const saved = JSON.parse(localStorage.getItem(key));
                return saved?.students && !saved.students.s1;
            }""")
            copy.evaluate("window.dispatchEvent(new Event('focus'))")
            seen(copy, "light", "inf")
        assert cloud.settings["sessionBind"] == "tab"
        # Смена доски и выход в список возвращают верный цвет без перезагрузки.
        l.evaluate("backToList()")
        seen(l, "light", "inf")
        assert not l.locator("link[data-board-theme-icon]").count()
        l.evaluate("openBoard('kostya')")
        seen(l, "light", "math")
        # Две вкладки могут одновременно записать разные ключи одной строки настроек.
        concurrent = board_page(ctx, url, "lera", "s2")
        k.evaluate("window.savingTheme = MathhThemeProfile.write('board', {mode:'dark'}); void 0")
        concurrent.evaluate("() => MathhThemeProfile.write('board', {accent:{id:'phys'}})")
        k.evaluate("window.savingTheme")
        saved = cloud.settings["themeProfile"]["boards"]
        assert saved["cloud-kostya"]["mode"] == "dark"
        assert saved["cloud-lera"]["accent"]["id"] == "phys"
        seen(k, "dark", "math")
        seen(concurrent, "dark", "phys")

def check_navigation_during_save(browser, url):
    cloud = Cloud()
    with new_device(browser, cloud, url) as ctx:
        for scope, bucket, key, color in (("board","boards","cloud-kostya","eng"), ("student","students","s1","soc")):
            board = board_page(ctx, url, "kostya", "s1")
            settings(board)
            board.locator("#fieldThemeScope").select_option(scope)
            board.evaluate("CabinetCloud.changeSettings = () => new Promise(() => {}); void 0")
            choose(board, "fieldAccent", color)
            board.goto(url + "/index.html")
            board.wait_for_function("""([bucket, key, id]) => {
                const profile = window.MathhThemeProfile;
                if (!profile?.info().ownerId) return false;
                const saved = JSON.parse(localStorage.getItem('mathh:theme-profile:v1:data:'+profile.info().ownerId));
                return saved?.[bucket]?.[key]?.accent?.id === id;
            }""", arg=[bucket, key, color])
            assert cloud.settings["themeProfile"][bucket][key]["accent"]["id"] == color
            board.close()



if __name__ == "__main__":
    with site() as url, sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            with engine.launch() as browser:
                run(browser, url)
                check_navigation_during_save(browser, url)
                print(engine.name, "— ученики, отдельная доска, общая тема и другое устройство: готово", flush=True)
