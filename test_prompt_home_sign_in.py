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
    # Проверка состояния «ожидание связи» должна работать одинаково и при доступном интернете.
    context.route_web_socket("wss://*.supabase.co/**", lambda socket: None)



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


def wallpaper(page):
    return page.evaluate("""() => {
        const image = document.querySelector('#homeSceneBackdrop img');
        return image?.getClientRects().length ? image.getAttribute('src') : 'none';
    }""")


def screenshot(page, name):
    folder = os.environ.get("MATHH_HOME_SCREENSHOTS")
    if folder:
        path = Path(folder)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / f"{name}.png", animations="disabled")


def header(page, width, account_label="Войти"):
    logo = page.locator("#homeBrand")
    account = page.locator("#homeAccountBtn")
    expect(logo).to_be_visible()
    expect(account).to_have_text(account_label)
    expect(logo).to_have_accessible_name("mathh.")
    selectors = ["#homeBrand", "#homeDemoLink", "#homeAccountBtn", ".lg-side", "#lgMenuToggle", "#subjBar"]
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
    bounds = dict(boxes)
    brand_box, demo_box, account_box, menu = (bounds[key] for key in selectors[:3] + ["#lgMenuToggle"])
    monitor = width >= 1800 and page.viewport_size["height"] >= 900
    expected_height = 66 if monitor else 44
    page.wait_for_function("""() => {
        const button = document.querySelector('#lgMenuToggle').getBoundingClientRect();
        const glass = document.querySelector('.lg-menu-glass').getBoundingClientRect();
        return button.width === glass.width && button.height === glass.height;
    }""")
    glass = page.locator(".lg-menu-glass").bounding_box()
    assert glass == menu and menu["height"] == menu["width"] == account_box["height"] == demo_box["height"] == expected_height, (width, glass, menu)
    assert demo_box["y"] == account_box["y"] and abs(account_box["x"] - demo_box["x"] - demo_box["width"] - 6) < 1, width
    demo = page.locator("#homeDemoLink")
    for prop in ("font-size", "font-family", "font-weight"):
        expect(demo).to_have_css(prop, account.evaluate("(button, prop) => getComputedStyle(button).getPropertyValue(prop)", prop))
    assert demo.locator(".home-demo-label").evaluate("""label => {
        const box = label.parentElement.getBoundingClientRect(), text = label.getBoundingClientRect();
        return text.left > box.left && text.right < box.right;
    }""")
    if monitor:
        expect(account).to_have_css("font-size", "22.5px")
        for button in page.locator(".lg-side > .lg-btn").all():
            expect(button).to_have_css("width", "60px")
            expect(button.locator("svg")).to_have_css("width", "30px")
    assert menu["y"] == account_box["y"] and abs(menu["x"] - account_box["x"] - account_box["width"] - 6) < 1, width
    letters = logo.locator(":scope > :not(.home-brand-dot)").evaluate_all(
        "letters => letters.map(el => [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom])")
    assert len(letters) == 5
    scale = brand_box["width"] / 140
    assert (0.65 <= scale < 1 if width <= 440 else scale == 1), (width, scale)
    for (top, bottom), height in zip(letters, (24, 24, 32, 32, 32)):
        assert abs(bottom - top - height * scale) < 1 and abs(bottom - 48) < 1.1, (width, letters)
    tools = page.locator(".lg-side")
    tools_box = bounds[".lg-side"]
    if width >= 981 or width <= 620:
        assert tools_box["x"] == 16 and brand_box["x"] == (16 if width <= 440 else 24), width
        assert tools_box["y"] >= brand_box["y"] + brand_box["height"], width
        expect(tools).to_have_css("flex-direction", "row" if width <= 620 else "column")
    if 621 <= width <= 980:
        expect(tools).to_have_css("flex-direction", "row")
        assert tools_box["y"] >= account_box["y"] + account_box["height"] + 8, width
    assert brand_box["x"] < width / 2 < account_box["x"] + account_box["width"], width
    if width <= 360:
        assert brand_box["y"] + brand_box["height"] < demo_box["y"] < tools_box["y"], width
    else:
        assert demo_box["y"] < brand_box["y"] + brand_box["height"], width


def toolbar_sizes(browser, base):
    with browser.new_context(reduced_motion="reduce") as ctx:
        mock_cloud(ctx)
        page = ctx.new_page()
        page.goto(base + "/index.html")
        for landscape in (False, True):
            if landscape:
                page.locator("#lgMenuToggle").click()
                page.locator("#homeLandscapeToggle").click()
                page.keyboard.press("Escape")
            for mode in ("lite", "full"):
                page.evaluate("mode => MathhGlass.set(mode)", mode)
                page.wait_for_function(r"""() => {
                    const faces = document.querySelectorAll('.lg-side > .lg-glass, #homeDemoLink > .lg-glass');
                    if (faces.length !== 2) return false;
                    if (MathhGlass.mode() === 'full' && MathhGlass.canRefract &&
                        [...faces].some(face => !face.classList.contains('lg-r-ready'))) return false;
                    const [side, demo] = [...faces].map(face => getComputedStyle(face));
                    const noFilterId = filter => filter.replace(/url\([^)]+\)/g, 'url()');
                    return side.backgroundColor === demo.backgroundColor &&
                        side.backgroundImage === demo.backgroundImage &&
                        side.backgroundClip === demo.backgroundClip &&
                        side.boxShadow === demo.boxShadow &&
                        noFilterId(side.backdropFilter) === noFilterId(demo.backdropFilter);
                }""")
            page.evaluate("MathhGlass.set('lite')")
            buttons = page.locator(".lg-side > .lg-btn")
            expect(buttons).to_have_count(6)
            previous = 0
            for width in (390, 620, 621, 768, 980, 981, 1024, 1180, 1280, 1440, 1650, 1799, 1800, 1920, 2560):
                page.set_viewport_size({"width": width, "height": 900})
                sizes = buttons.evaluate_all("""items => items.map(b => [
                    b.getBoundingClientRect().width, b.querySelector('svg').getBoundingClientRect().width
                ])""")
                side, icon = sizes[0]
                assert all(size == sizes[0] for size in sizes) and abs(icon * 2 - side) < .1, sizes
                assert previous <= side <= 60 and (not previous or side - previous <= 7), (width, sizes)
                assert side == 60 if width >= 1280 else side >= 40
                previous = side
                if width >= 1024:
                    assert page.locator('#subjBar button').evaluate_all("""buttons =>
                        buttons.length === 6 && buttons[0].offsetTop === buttons[2].offsetTop &&
                        buttons[3].offsetTop === buttons[5].offsetTop && buttons[0].offsetTop < buttons[3].offsetTop
                    """), (landscape, width)
            # Даже после открытия списка заданий предметы остаются в двух рядах.
            page.locator('#subjBar [data-id="math"]').click()
            page.locator('#subTabs [data-id="oge"]').click()
            expect(page.locator('#topics a[href="oge10.html"]')).to_be_visible()
            assert page.locator('#subjBar button').evaluate_all("buttons => new Set(buttons.map(b => b.offsetTop)).size === 2")
            page.locator('#subTabs [data-id="oge"]').click()
            page.locator('#subjBar [data-id="math"]').click()
            for width, height in ((1800, 899), (1650, 1000), (1440, 500), (1024, 400), (844, 390), (568, 320)):
                page.set_viewport_size({"width": width, "height": height})
                box = page.locator(".lg-side").bounding_box()
                assert box['y'] >= 0 and box['y'] + box['height'] <= height
                if width >= 1440:
                    expect(buttons.first).to_have_css('width', '60px')


def check_hint_style(page, hint):
    brand = page.locator("#homeBrand").evaluate("el => getComputedStyle(el).color")
    expect(hint).to_have_css("color", brand)
    expect(hint).to_have_css("backdrop-filter", "none")


def centered_hints(page, width):
    buttons = page.locator(".lg-side > .lg-btn")
    obstacles = page.locator(".lg-side > .lg-btn, #homeBrand, #homeDemoLink, #homeAccountBtn, #lgMenuToggle, #subjBar")
    for item in buttons.all():
        name = item.get_attribute("aria-label")
        item.hover()
        tip = item.locator(".lg-tip")
        expect(tip).to_have_css("opacity", "1")
        check_hint_style(page, tip)
        if item.get_attribute("id") == "ogePrintHome":
            check_hint_style(page, tip.locator("small").first)
        hint, btn = tip.bounding_box(), item.bounding_box()
        assert hint["y"] >= btn["y"] + btn["height"], (width, name)
        assert abs(hint["x"] + hint["width"] / 2 - btn["x"] - btn["width"] / 2) <= 1, (width, name)
        assert 0 <= hint["x"] and hint["x"] + hint["width"] <= width + 1, (width, name)
        for neighbor in obstacles.all():
            box = neighbor.bounding_box()
            separate_x = hint["x"] >= box["x"] + box["width"] or box["x"] >= hint["x"] + hint["width"]
            separate_y = hint["y"] >= box["y"] + box["height"] or box["y"] >= hint["y"] + hint["height"]
            assert separate_x or separate_y, (width, name, neighbor.get_attribute("aria-label"))
    page.mouse.move(0, 0)


def home_settings_hints(browser, base):
    with browser.new_context(viewport={"width": 820, "height": 850}, color_scheme="light",
                             reduced_motion="reduce") as context:
        mock_cloud(context)
        page = context.new_page()
        page.goto(base + "/index.html")
        menu = page.locator("#lgMenuToggle")
        floating = page.locator(".lg-ftip")
        menu.hover()
        expect(floating).to_have_text("Ещё")
        expect(floating).to_have_css("opacity", "1")
        check_hint_style(page, floating)
        menu.click()
        settings = page.locator("#menuFieldSettings")
        settings.hover()
        check_hint_style(page, page.locator(".lg-item").filter(has=settings).locator(".lg-label"))
        settings.click()
        panel = page.get_by_role("region", name="Настройки")
        panel.locator(".field-icon-option").filter(
            has=page.get_by_role("radio", name="Английский", exact=True)).hover()
        expect(floating).to_have_text("Английский")
        page.keyboard.press("Escape")
        page.locator("#homeLandscapeToggle").click()
        settings.click()
        for width in (820, 390, 320):
            page.set_viewport_size({"width": width, "height": 850})
            for name in ("Как в системе", "Сумерки", "Крупная клетка", "Максимум"):
                item = page.get_by_role("radio", name=name, exact=True)
                panel.locator(".field-icon-option").filter(has=item).hover()
                expect(floating).to_have_text(name)
                expect(floating).to_have_css("opacity", "1")
                check_hint_style(page, floating)
                box = floating.bounding_box()
                assert 0 <= box["x"] and box["x"] + box["width"] <= width + 1, (width, name, box)
        page.keyboard.press("Escape")
        expect(panel).to_be_hidden()
        expect(floating).to_have_css("opacity", "0")


def chooser_center(page):
    subjects = page.locator("#subjBar").bounding_box()
    exams = page.locator("#subTabs").bounding_box()
    assert exams["y"] >= subjects["y"] + subjects["height"]
    return (subjects["y"] + exams["y"] + exams["height"]) / 2


def subject_layout(page):
    subjects = page.locator("#subjBar")
    expect(subjects.locator("button .dot")).to_have_count(0)
    page.evaluate("document.fonts.ready")
    assert subjects.locator("button").first.evaluate("""button =>
        getComputedStyle(button).fontFamily.split(',')[0].includes('Montserrat') &&
        [...document.fonts].some(face => face.family.includes('Montserrat') && face.status === 'loaded')
    """)
    phone_geometry = {}
    for width, height, rows, min_font in ((320, 568, 6, 12.6), (360, 800, 6, 19),
                                          (390, 844, 3, 17.2), (410, 888, 3, 18.1), (430, 932, 3, 19),
                                          (568, 320, 2, 12), (844, 390, 2, 16.8), (1024, 768, 2, 26),
                                          (932, 1370, 2, 26), (1600, 900, 2, 26),
                                          (1920, 1080, 2, 26), (2560, 1440, 2, 26), (3840, 2160, 2, 26)):
        page.set_viewport_size({"width": width, "height": height})
        metrics = subjects.evaluate("""bar => {
            const buttons = [...bar.querySelectorAll('button')];
            const bounds = bar.getBoundingClientRect();
            const first = buttons[0].getBoundingClientRect();
            return {
                rows: new Set(buttons.map(b => b.offsetTop)).size,
                geometry: [bounds.width, bounds.height, ...buttons.flatMap(button =>
                    [button, ...button.children].flatMap(element => {
                        const r = element.getBoundingClientRect();
                        return [r.left - bounds.left, r.top - bounds.top, r.width, r.height];
                    }))],
                rightColumn: ['inf','rus','eng'].map(id =>
                    bar.querySelector('[data-id="' + id + '"] span:last-child').getBoundingClientRect().left),
                insetX: first.left - bounds.left,
                insetY: first.top - bounds.top,
                font: Math.min(...buttons.map(b => parseFloat(getComputedStyle(b).fontSize))),
                expectedWeight: buttons.every(b => getComputedStyle(b).fontWeight === '550'),
                fits: buttons.every(b => {
                    const label = b.lastElementChild.getBoundingClientRect();
                    const button = b.getBoundingClientRect();
                    return bounds.left <= button.left && button.right <= bounds.right &&
                        button.left <= label.left && label.right <= button.right;
                }),
                inWindow: bounds.left >= 0 && bounds.right <= innerWidth &&
                    document.documentElement.scrollWidth <= innerWidth
            };
        }""")
        assert metrics["rows"] == rows and metrics["font"] >= min_font, (width, metrics)
        phone_geometry[width] = metrics["geometry"]
        if 390 <= width <= 430:
            assert max(metrics["rightColumn"]) - min(metrics["rightColumn"]) < 1, (width, metrics)
        assert metrics["expectedWeight"], (width, metrics)
        if height <= 390:
            tools = page.locator(".lg-side")
            expect(tools).to_have_css("flex-direction", "column")
            bar, side = subjects.bounding_box(), tools.bounding_box()
            assert side["x"] + side["width"] < bar["x"] and side["y"] + side["height"] <= height
            assert abs(bar["y"] + bar["height"] / 2 - height / 2) < 1
        else:
            scale = {320: 2/3, 390: 390/430, 410: 410/430}.get(width, 1)
            assert metrics["insetX"] >= (38 if width >= 932 else 16 * scale), (width, metrics)
            assert metrics["insetY"] >= 12 * scale, (width, metrics)
        assert metrics["fits"] and metrics["inWindow"], (width, metrics)
    for width, base, scale in [(320, 360, 2/3), (390, 430, 390/430), (410, 430, 410/430),
                               (844, 1024, 16.88/26)]:
        for measured, reference in zip(phone_geometry[width], phone_geometry[base]):
            tolerance = 2 if width == 844 else 1
            assert abs(measured - reference * scale) < tolerance, (width, measured, reference)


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


def exam_subject_switch(browser, base):
    for landscape in (False, True):
        with browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce") as ctx:
            mock_cloud(ctx)
            page = ctx.new_page()
            page.goto(base + "/index.html")
            if landscape:
                page.locator("#lgMenuToggle").click()
                page.locator("#homeLandscapeToggle").click()
            root = page.locator("html")
            assert (root.get_attribute("data-home-landscape") is not None) == landscape

            def subject(name):
                page.locator(f'#subjBar button[data-id="{name}"]').click()

            def exam(name):
                page.locator(f'#subTabs button[data-id="{name}"]').click()

            def selected(name, href, count):
                expect(page.locator("#subTabs button.active")).to_have_attribute("data-id", name)
                expect(page.locator("#topics a.topic-item")).to_have_count(count)
                expect(page.locator(f'#topics a[href="{href}"]')).to_be_visible()

            subject("math")
            subject("inf")
            expect(page.locator("#topics")).to_be_empty()
            subject("math")
            exam("oge")
            selected("oge", "oge10.html", 18)
            before = wallpaper(page)
            subject("inf")
            selected("oge", "inf_oge.html?n=1", 10)
            assert wallpaper(page) == before
            if landscape:
                period = "landscape-winter.webp" if root.get_attribute("data-theme") == "dark" else "landscape-winter-day.webp"
                assert period in before
            page.locator('#topics a[href="inf_oge.html?n=1"]').click()
            page.wait_for_url("**/inf_oge.html?n=1")
            page.go_back(wait_until="domcontentloaded")
            selected("oge", "inf_oge.html?n=1", 10)
            subject("math")
            selected("oge", "oge10.html", 18)
            exam("ege_base")
            subject("rus")
            selected("ege", "rus_ege.html?n=1", 27)
            subject("math")
            selected("ege_base", "ege_base.html?n=1", 21)
            subject("soc")
            selected("ege", "soc_ege.html?n=1", 25)
            subject("eng")
            selected("oge", "eng_oge.html?n=1", 11)
            exam("ege")
            expect(page.locator(".coming-soon-tab")).to_be_visible()
            subject("rus")
            expect(page.locator("#topics")).to_be_empty()

            # Новая ветка открывается без заданий. Память используется лишь при переходе из открытого экзамена.
            page.reload()
            expect(page.locator("#navBar")).to_be_hidden()
            subject("rus")
            expect(page.locator("#topics")).to_be_empty()
            exam("ege")
            page.evaluate("localStorage.removeItem('ogeNav:exam:math')")
            page.evaluate("localStorage.setItem('ttPanel:section:math','ЕГЭ база')")
            subject("math")
            selected("ege_prof", "ege_prof.html?n=1", 19)
            page.evaluate("localStorage.setItem('ogeProg:demo', '1')")
            page.on("dialog", lambda dialog: dialog.accept())
            page.locator("#lgMenuToggle").click()
            page.locator("#resetProgressBtn").click()
            assert page.evaluate("localStorage.getItem('ogeProg:demo')") is None
            selected("ege_prof", "ege_prof.html?n=1", 19)
            assert page.evaluate("localStorage.getItem('ttPanel:section:math')") == "ЕГЭ база"
            subject("math")
            expect(page.locator("#navBar")).to_be_hidden()
            subject("math")
            expect(page.locator("#topics")).to_be_empty()
            exam("oge")
            page.locator('#mainTabs button[data-id="grades"]').click()
            page.locator('#subTabs button[data-id="g7"]').click()
            subject("phys")
            expect(page.locator("#topics")).to_be_empty()
            exam("oge")

            # Пока все реальные предметы имеют ОГЭ. Подставляем будущий пустой раздел только в этой вкладке браузера.
            page.evaluate("SUBJECTS.find(s=>s.id==='inf').nav[0].subtabs.forEach(e=>e.soon=true)")
            subject("inf")
            expect(page.locator("#subTabs")).to_be_visible()
            expect(page.locator("#subTabs button.active")).to_have_count(0)
            expect(page.locator("#topics")).to_be_empty()


def subject_accents(page):
    for theme in ("light", "dark"):
        page.evaluate("theme => localStorage.setItem('theme', theme)", theme)
        page.reload()
        expect(page.locator("html")).to_have_attribute("data-theme", theme)
        samples = []
        for button in page.locator("#subjBar button").all():
            button.click()
            if theme == "light":
                brand_color = page.locator("#homeBrand").evaluate("el => getComputedStyle(el).color")
                expect(page.locator("#homeDemoLink")).to_have_css("color", brand_color)
            colors, contrast, icon_colors_match = page.evaluate("""() => {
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
                const tools = document.querySelectorAll('.lg-side > .lg-btn > svg, #lgMenuToggle > svg');
                const menu = document.querySelectorAll('#lgMenuItems .lg-btn > svg');
                const iconColorsMatch = tools.length === 7 && menu.length >= 4 &&
                    [...tools, ...menu].every(icon => getComputedStyle(icon).color === svg[0]);
                return [[...svg, account.backgroundColor, tab.color],
                    (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05), iconColorsMatch];
            }""")
            assert contrast >= 4.5, (theme, button.get_attribute("data-id"), contrast)
            assert icon_colors_match, (theme, button.get_attribute("data-id"))
            samples.append(colors)
        assert len(samples) == 6 and len(samples[0]) == 8
        for colors in zip(*samples):
            assert len(set(colors)) == 6, (theme, colors)
    return page.locator("#homeAccountBtn").evaluate("el => getComputedStyle(el).backgroundColor")


def share_warning(page):
    page.set_viewport_size({"width": 390, "height": 844})
    toggle = page.locator("#lgMenuToggle")
    share = page.locator("#lgMenuItems .ts-share-btn.ts-offline")
    share.wait_for(state="attached")
    expect(share).to_be_hidden()
    expect(toggle.locator(".lg-dot")).to_be_hidden()
    toggle.click()
    expect(share).to_be_visible()
    assert share.evaluate("""button => {
        const dot = getComputedStyle(button, '::after');
        return dot.content === '""' && dot.backgroundColor === 'rgb(224, 160, 58)' &&
            dot.animationName === 'none';
    }""")
    share.click()
    expect(page.locator("#tsConn")).to_be_visible()
    share.click()
    toggle.click()
    expect(share).to_be_hidden()
    expect(toggle.locator(".lg-dot")).to_be_hidden()


def test_home(browser, base):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    try:
        mock_cloud(ctx)
        page = ctx.new_page()
        page.goto(base + "/index.html", wait_until="domcontentloaded")
        account = page.locator("#homeAccountBtn")
        dialog = page.locator("#homeAccountDialog")
        subject_layout(page)
        share_warning(page)
        page.set_viewport_size({"width": 1920, "height": 1080})
        header(page, 1920)
        page.evaluate("MathhGlass.set('full')")
        header(page, 1920)
        page.locator("#lgMenuToggle").click()
        page.locator("#menuFieldSettings").click()
        panel = page.get_by_role("region", name="Настройки")
        expect(panel).to_be_visible()
        bounds = panel.bounding_box()
        assert bounds["x"] + bounds["width"] < page.locator(".lg-menu-glass").bounding_box()["x"]
        page.keyboard.press("Escape")
        page.reload()
        page.evaluate("MathhGlass.set('lite')")
        for width in (320, 360, 390, 440, 441, 500, 501, 524, 621, 740, 741, 768, 921, 980, 1024, 1180, 1181, 1440):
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
        for width in (320, 360, 375, 390, 440, 441, 500, 501, 621, 768, 850, 980, 1024, 1440, 1920):
            page.set_viewport_size({"width": width, "height": 900})
            header(page, width, "Аккаунт")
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
            toolbar_sizes(browser, base)
            home_settings_hints(browser, base)
            catalog_motion(browser, base)
            exam_subject_switch(browser, base)
            test_home(browser, base)
        finally:
            browser.close()
    print("готово")
