"""Гостевой банк, вход на главной, общая сессия и шапка на телефоне и компьютере."""
import base64
import json
import os
import time
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


INVITED = {
    "id": "33333333-3333-4333-8333-333333333333", "email": "invited@example.test",
    "aud": "authenticated", "role": "authenticated", "app_metadata": {"mathh_role": "teacher"},
    "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z",
}


def mock_cloud(context):
    # SDK настоящий: хранение сессии, события и обмен между вкладками проверяются как на сайте.
    # Адреса вне локального сервера перехватываются до обращения к сети.
    def route_cloud(route):
        req = route.request
        url = urlsplit(req.url)
        if not (url.hostname or "").endswith(".supabase.co"):
            route.abort()
            return
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                   "Access-Control-Allow-Methods": "GET,POST,OPTIONS"}
        if req.method == "OPTIONS":
            route.fulfill(status=204, headers=headers)
            return
        data = {}
        if url.path == "/functions/v1/email-login":
            body = req.post_data_json
            data = ({"ok": True, "token_hash": "test-invite"} if body == {"email": INVITED["email"], "action": "login"}
                    else {"ok": False, "error": "not_allowed"})
        elif url.path == "/auth/v1/verify":
            assert req.post_data_json["token_hash"] == "test-invite"
            expires = int(time.time()) + 3600
            token_parts = [{"typ": "JWT", "alg": "HS256"}, {"sub": INVITED["id"], "exp": expires}]
            encoded = [base64.urlsafe_b64encode(json.dumps(part).encode()).decode().rstrip("=") for part in token_parts]
            data = {"access_token": ".".join([*encoded, "c3R1Yg"]), "refresh_token": "local-test",
                    "token_type": "bearer", "expires_in": 3600, "expires_at": expires, "user": INVITED}
        elif url.path == "/auth/v1/user":
            data = INVITED
        elif url.path.startswith("/rest/v1/"):
            data = []
        elif url.path != "/auth/v1/logout":
            route.abort()
            return
        route.fulfill(json=data, headers=headers)
    context.route("https://**/*", route_cloud)



@contextmanager
def site():
    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass

    # Свободный порт позволяет одновременно проверить несколько рабочих копий.
    directory = Path(os.environ.get("MATHH_TEST_SITE_DIR", Path(__file__).resolve().parent))
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=directory)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def screenshot(page, name):
    folder = os.environ.get("MATHH_HOME_SCREENSHOTS")
    if folder:
        path = Path(folder)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / f"{name}.png", animations="disabled")


def header(page, width):
    logo = page.locator("#homeBrand")
    account = page.locator("#homeAccountBtn")
    expect(logo).to_be_visible()
    expect(account).to_have_text("Войти")
    expect(logo).to_have_accessible_name("mathh.")
    selectors = ["#homeBrand", "#homeAccountBtn", ".lg-side", "#lgMenuToggle", "#subjBar"]
    if page.locator("#navBar").is_visible():
        selectors.append("#mainTabs")
    boxes = []
    for selector in selectors:
        element = page.locator(selector)
        expect(element).to_be_visible()
        rect = element.bounding_box()
        assert rect["width"] > 0 and rect["height"] > 0, (width, selector, rect)
        assert rect["x"] >= -1 and rect["x"] + rect["width"] <= width + 1, (width, selector, rect)
        for previous, other in boxes:
            intersect_x = min(rect["x"] + rect["width"], other["x"] + other["width"]) - max(rect["x"], other["x"])
            intersect_y = min(rect["y"] + rect["height"], other["y"] + other["height"]) - max(rect["y"], other["y"])
            assert min(intersect_x, intersect_y) <= 1, (width, selector, previous, rect, other)
        boxes.append((selector, rect))
    brand_box, account_box = boxes[0][1], boxes[1][1]
    letters = logo.locator(":scope > :not(.home-brand-dot)").evaluate_all(
        "letters => letters.map(el => [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom])")
    assert len(letters) == 5
    scale = brand_box["width"] / 140
    assert (0.7 <= scale < 1 if width < 376 else scale == 1), (width, scale)
    for (top, bottom), height in zip(letters, (24, 24, 32, 32, 32)):
        assert abs(bottom - top - height * scale) < 1 and abs(bottom - 48) < 1.1, (width, letters)
    tools = page.locator(".lg-side")
    if width >= 1024 or width <= 620:
        tools_box = boxes[2][1]
        assert tools_box["x"] == 16 and brand_box["x"] == 24, width
        assert tools_box["y"] >= brand_box["y"] + brand_box["height"], width
        expect(tools).to_have_css("flex-direction", "row" if width <= 620 else "column")
    assert brand_box["x"] < width / 2 < account_box["x"] + account_box["width"], width
    assert min(brand_box["y"] + brand_box["height"], account_box["y"] + account_box["height"]) > max(brand_box["y"], account_box["y"]), width


def centered_hints(page, width):
    buttons = page.locator(".lg-side > .lg-btn")
    obstacles = page.locator(".lg-side > .lg-btn, #homeBrand, #homeAccountBtn, #lgMenuToggle, #subjBar")
    for item in buttons.all():
        name = item.get_attribute("aria-label")
        item.hover()
        tip = item.locator(".lg-tip")
        expect(tip).to_have_css("opacity", "1")
        hint, btn = tip.bounding_box(), item.bounding_box()
        if name == "Доски":
            assert hint["x"] + hint["width"] <= btn["x"], (width, name)
        elif item.get_attribute("href") == "boards-panel.html":
            assert hint["x"] >= btn["x"] + btn["width"], (width, name)
        else:
            assert hint["y"] >= btn["y"] + btn["height"], (width, name)
        assert 0 <= hint["x"] and hint["x"] + hint["width"] <= width + 1, (width, name)
        for neighbor in obstacles.all():
            box = neighbor.bounding_box()
            separate_x = hint["x"] >= box["x"] + box["width"] or box["x"] >= hint["x"] + hint["width"]
            separate_y = hint["y"] >= box["y"] + box["height"] or box["y"] >= hint["y"] + hint["height"]
            assert separate_x or separate_y, (width, name, neighbor.get_attribute("aria-label"))
    page.mouse.move(0, 0)


def chooser_center(page):
    subjects = page.locator("#subjBar").bounding_box()
    exams = page.locator("#subTabs").bounding_box()
    assert exams["y"] >= subjects["y"] + subjects["height"]
    return (subjects["y"] + exams["y"] + exams["height"]) / 2


def subject_indicator(page):
    page.set_viewport_size({"width": 800, "height": 846})
    page.reload()
    subjects = page.locator("#subjBar")
    subjects.locator('[data-id="math"]').click()
    indicator = page.locator("#subjectIndicator").element_handle()
    aligned = """id => {
        const pill = document.querySelector('#subjectIndicator').getBoundingClientRect();
        const button = document.querySelector('#subjBar [data-id="' + id + '"]').getBoundingClientRect();
        return ['left', 'right', 'top', 'bottom'].every(edge => Math.abs(pill[edge] - button[edge]) < 2);
    }"""
    page.wait_for_function(aligned, arg="math")
    # Координаты относительно капсулы предметов исключают движение всего каталога.
    # Перенаправляем индикатор в момент, когда виден промежуточный кадр по обеим осям.
    subjects.evaluate("""bar => {
        const pill = bar.querySelector('#subjectIndicator');
        const center = el => {
            const box = el.getBoundingClientRect(), parent = bar.getBoundingClientRect();
            return [box.x - parent.x + box.width / 2, box.y - parent.y + box.height / 2];
        };
        const start = center(pill);
        window.pillTurnDistance = null;
        bar.addEventListener('click', () => {
            const deadline = performance.now() + 2000;
            function sample() {
                const current = center(pill), target = center(bar.querySelector('[data-id="eng"]'));
                const between = current.every((value, i) =>
                    value > Math.min(start[i], target[i]) + 3 && value < Math.max(start[i], target[i]) - 3);
                if (between) {
                    bar.querySelector('[data-id="phys"]').dispatchEvent(new MouseEvent('click', {bubbles:true, detail:1}));
                    const next = center(pill);
                    window.pillTurnDistance = Math.hypot(next[0] - current[0], next[1] - current[1]);
                } else if (performance.now() < deadline) requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
        }, {once:true});
    }""")
    subjects.locator('[data-id="eng"]').click()
    page.wait_for_function("() => pillTurnDistance !== null", timeout=3000)
    assert page.evaluate("pillTurnDistance") < 6
    page.wait_for_function(aligned, arg="phys")
    assert indicator.evaluate("el => el === document.querySelector('#subjectIndicator')")
    # После переноса «Физики» на вторую строку индикатор занимает новые границы.
    for width in (390, 800):
        page.set_viewport_size({"width": width, "height": 846})
        page.wait_for_function(aligned, arg="phys")
    page.emulate_media(reduced_motion="reduce")
    subjects.locator('[data-id="soc"]').click()
    assert page.evaluate(aligned, "soc")


def catalog_motion(browser, base):
    ctx = browser.new_context(viewport={"width": 1400, "height": 846}, reduced_motion="no-preference")
    try:
        mock_cloud(ctx)
        page = ctx.new_page()
        page.goto(base + "/index.html")
        # У второго предмета своё дерево разделов. Выбор предмета сам по себе
        # не должен сдвигать его к шапке, даже когда у предмета один раздел.
        for subject in ("phys", "math"):
            page.locator(f'#subjBar [data-id="{subject}"]').click()
            expect(page.locator("#subTabs")).to_be_visible()
            page.locator('#subTabs button').first.wait_for(state="visible")
            page.wait_for_function("""() => {
                const top = document.querySelector('#subjBar').getBoundingClientRect().top;
                const bottom = document.querySelector('#subTabs').getBoundingClientRect().bottom;
                return Math.abs((top + bottom - innerHeight) / 2) < innerHeight * 0.13;
            }""")

        # Снимаем координату на кадрах браузера: скачок сразу к шапке дал бы
        # верное конечное положение, но ни одного промежуточного кадра.
        page.evaluate("""() => {
            window.subjectFrames = [];
            document.querySelector('#subTabs').addEventListener('click', () => {
                const bar = document.querySelector('#subjBar');
                function sample() {
                    subjectFrames.push(bar.getBoundingClientRect().top);
                    if (subjectFrames.at(-1) > 60) requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);
            }, {once: true});
        }""")
        oge = page.locator('#subTabs [data-id="oge"]')
        before = page.locator("#subjBar").bounding_box()["y"]
        oge.click()
        expect(page.locator('#topics a[href="oge10.html"]')).to_be_visible()
        page.wait_for_function("() => subjectFrames.length > 0 && subjectFrames.at(-1) <= 60")
        frames = page.evaluate("subjectFrames")
        assert any(65 < top < before - 4 for top in frames), frames
        oge.click()
        expect(page.locator("#topics")).to_be_empty()
        page.wait_for_function("() => document.querySelector('#subjBar').getBoundingClientRect().top > 250")
        assert abs(chooser_center(page) - 423) < 110
        subject_indicator(page)
    finally:
        ctx.close()


def subject_accents(page):
    for theme in ("light", "dark"):
        page.evaluate("theme => localStorage.setItem('theme', theme)", theme)
        page.reload()
        expect(page.locator("html")).to_have_attribute("data-theme", theme)
        samples = []
        for button in page.locator("#subjBar button").all():
            button.click()
            colors, contrast = page.evaluate("""() => {
                const account = getComputedStyle(document.querySelector('#homeAccountBtn'));
                const svg = [...document.querySelector('#homeBrand').children].map(el => getComputedStyle(el).fill);
                const tab = getComputedStyle(document.querySelector('#mainTabs .active'));
                // Canvas приводит цвет темы и color-mix к одним и тем же каналам sRGB.
                const ctx = document.createElement('canvas').getContext('2d');
                function luminance(css) {
                    ctx.fillStyle = css;
                    ctx.fillRect(0, 0, 1, 1);
                    const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x / 255)
                        .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
                    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
                }
                const bg = luminance(account.backgroundColor), fg = luminance(account.color);
                return [[...svg, account.backgroundColor, tab.color],
                    (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)];
            }""")
            assert contrast >= 4.5, (theme, button.get_attribute("data-id"), contrast)
            samples.append(colors)
        assert len(samples) == 6 and len(samples[0]) == 8
        for colors in zip(*samples):
            assert len(set(colors)) == 6, (theme, colors)
    return page.locator("#homeAccountBtn").evaluate("el => getComputedStyle(el).backgroundColor")


def test_home(browser, base):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    try:
        mock_cloud(ctx)
        page = ctx.new_page()
        page.goto(base + "/index.html", wait_until="domcontentloaded")
        account = page.locator("#homeAccountBtn")
        dialog = page.locator("#homeAccountDialog")
        for width in (320, 360, 390, 524, 621, 740, 741, 768, 921, 980, 1024, 1180, 1181, 1440):
            page.set_viewport_size({"width": width, "height": 850})
            header(page, width)
            subjects = page.locator("#subjBar")
            expect(page.locator("#navBar")).to_be_hidden()
            box = subjects.bounding_box()
            assert abs(box["y"] + box["height"] / 2 - 425) < 1, width
            math = subjects.locator('[data-id="math"]')
            math.click()
            header(page, width)
            expect(page.locator('#mainTabs [data-id="exams"]')).to_have_attribute("aria-expanded", "true")
            expect(page.locator("#subTabs")).to_be_visible()
            expect(page.locator("#subTabs .tab-label")).to_have_text(["ОГЭ", "ЕГЭ профиль", "ЕГЭ база", "ВПР / МЦКО"])
            expect(page.locator('#subTabs [aria-expanded="true"]')).to_have_count(0)
            expect(page.locator("#topics")).to_be_empty()
            # В режиме уменьшенного движения блок сразу находится у середины.
            assert abs(chooser_center(page) - 425) < 110, width
            math.click()
            if 621 <= width <= 980:
                centered_hints(page, width)
            screenshot(page, f"Главная-{width}")
            account.click()
            expect(dialog).to_be_visible()
            expect(dialog.locator("#homeEmail")).to_be_focused()
            screenshot(page, f"Вход-{width}")
            page.keyboard.press("Escape")
            expect(dialog).to_be_hidden()
            expect(account).to_be_focused()

        # Гость открывает тренажёр и может выбрать первый обычный тип задания.
        math.click()
        oge = page.locator('#subTabs [data-id="oge"]')
        expect(page.locator("#topics")).to_be_empty()
        oge.focus()
        oge.press("Enter")
        expect(oge).to_be_focused()
        expect(oge).to_have_attribute("aria-expanded", "true")
        oge.press("Space")
        expect(oge).to_be_focused()
        expect(oge).to_have_attribute("aria-expanded", "false")
        expect(page.locator("#topics")).to_be_empty()
        oge.click()
        page.locator('#topics a[href="oge10.html"]').click()
        page.wait_for_url("**/oge10.html")
        page.locator("#modesGrid .mode-card:not(.demo):not(.random)").first.click()
        expect(page.locator("#taskArea")).to_be_visible()
        page.go_back(wait_until="domcontentloaded")
        expect(page.locator('#topics a[href="oge10.html"]')).to_be_visible()
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("#navBar")).to_be_hidden()
        page.goto(base + "/index.html?subject=math&exam=oge", wait_until="domcontentloaded")
        expect(page.locator('#topics a[href="oge10.html"]')).to_be_visible()
        expect(account).to_have_text("Войти")

        guest_color = subject_accents(page)
        account.click()
        dialog.locator("#homeEmail").fill("absent@example.test")
        dialog.locator("#homeAccountSubmit").click()
        expect(dialog.locator("#homeAccountError")).to_have_text("Эта почта не добавлена на платформу. Попросите преподавателя добавить её.")
        expect(dialog).to_be_visible()
        # Вход использует общий клиент кабинета; сеть отвечает тестовыми данными.
        dialog.locator("#homeEmail").fill(INVITED["email"])
        dialog.locator("#homeAccountSubmit").click()
        expect(account).to_have_text("Аккаунт")
        expect(dialog.locator("#homeSetPasswordForm")).to_be_visible()
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        expect(account).to_be_focused()
        page.reload(wait_until="domcontentloaded")
        expect(account).to_have_text("Аккаунт")
        expect(account).to_have_css("background-color", guest_color)
        saved_session = page.evaluate("""() => {
            const key = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k));
            return [key, JSON.parse(localStorage.getItem(key))];
        }""")
        works = ctx.new_page()
        works.goto(base + "/works.html", wait_until="domcontentloaded")
        expect(works.locator("#acct")).to_contain_text(INVITED["email"])
        expect(works.locator("#scrAuth")).to_be_hidden()
        account.click()
        expect(dialog).to_contain_text(INVITED["email"])
        dialog.locator("#homeAccountOut").click()
        expect(dialog).to_be_hidden()
        expect(account).to_have_text("Войти")
        page.reload(wait_until="domcontentloaded")
        expect(account).to_have_text("Войти")
        works.reload(wait_until="domcontentloaded")
        expect(works.locator("#scrAuth")).to_be_visible()

        # Сохранённая сессия действующего преподавателя открывает обычный профиль.
        saved_session[1]["user"]["user_metadata"]["has_password"] = True
        page.evaluate("([key, session]) => localStorage.setItem(key, JSON.stringify(session))", saved_session)
        page.reload(wait_until="domcontentloaded")
        expect(account).to_have_text("Аккаунт")
        account.click()
        expect(dialog.locator("#homeSetPasswordForm")).to_be_hidden()
        expect(dialog.locator("#homeAccountOut")).to_be_visible()
    finally:
        ctx.close()


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.environ.get("MATHH_BROWSER", "chromium")).launch()
        try:
            catalog_motion(browser, base)
            test_home(browser, base)
        finally:
            browser.close()
    print("готово")
