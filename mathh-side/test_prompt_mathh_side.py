"""Проверка собранного интерфейса Mathh Side с демонстрационными уроками."""
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import Error, expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def drag_to(page, target, x, y):
    box = target.bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.mouse.move(x, y, steps=9)
    page.mouse.up()
    expect(page.locator("#dock.snapping")).to_have_count(0)


def check_dock(page, settings):
    dock = page.locator("#dock")
    tab = page.locator(".tab")
    card = page.locator("#card")
    body = page.locator("body")
    indicators = page.locator(".lesson")

    def select(group, text):
        settings.locator("fieldset").filter(has=settings.get_by_text(group, exact=True)).get_by_text(
            text, exact=True
        ).click()

    for _ in range(3):
        select("Вид", "Индикаторы")
        expect(indicators).to_have_count(3)
        select("Кольцо урока", "Заполнять")
        expect(page.locator(".arc").first).to_have_attribute("stroke-dasharray", "75 100")
        select("Кольцо урока", "Убывать")
        expect(page.locator(".arc").first).to_have_attribute("stroke-dasharray", "25 100")
        select("Кольцо урока", "Скрыть")
        expect(page.locator(".arc")).to_have_count(0)
        select("Вид", "Выступ")
        expect(tab).to_be_visible()
    # До первого ручного выбора наведение временно раскрывает индикаторы.
    expect(settings.locator('input[name="hover"][value="rail"]')).to_be_checked()
    box = tab.bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    expect(indicators).to_have_count(3)
    expect(page.locator(".row")).to_have_count(0)
    page.mouse.move(350, 60)
    expect(tab).to_be_visible()
    select("На выступе", "Расписание")
    tab.hover()
    expect(page.locator(".row")).to_have_count(4)
    expect(tab.locator("span")).to_have_css("opacity", "0")
    expect(card).to_have_css("opacity", "1")
    assert card.bounding_box()["x"] == 0
    tab.click()
    expect(indicators).to_have_count(3)
    page.mouse.move(350, 60)
    page.wait_for_timeout(300)
    expect(indicators).to_have_count(3)
    page.mouse.click(350, 60)
    expect(tab).to_be_visible()
    for x, y, side in [(200, 4, "top"), (406, 370, "right"), (210, 518, "bottom"), (3, 170, "left")]:
        drag_to(page, tab, x, y)
        expect(body).to_have_attribute("data-edge", side)
        expect(tab).to_be_visible()
        box = dock.bounding_box()
        gap = {"left":box["x"], "top":box["y"], "right":410-box["x"]-box["width"],
               "bottom":520-box["y"]-box["height"]}[side]
        assert abs(gap) <= 1, (side, box)
    page.mouse.move(330, 100)
    select("На выступе", "Индикаторы")
    box = tab.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    page.mouse.move(x, y)
    expect(indicators).to_have_count(3)
    page.mouse.move(360, 20)
    expect(tab).to_be_visible()
    page.mouse.move(x, y)
    expect(page.locator(".guard")).to_be_visible()
    page.mouse.click(x, y)
    page.mouse.move(360, 20)
    page.wait_for_timeout(300)
    expect(indicators).to_have_count(3)
    page.keyboard.press("Escape")
    select("На выступе", "Расписание")
    select("Вид", "Индикаторы")
    for edge, side in [("Сверху", "top"), ("Снизу", "bottom")]:
        select("Край экрана", edge)
        expect(body).to_have_attribute("data-edge", side)
        bridge = page.locator("#bridge.open")
        for index in (0, 1, 2):
            item = indicators.nth(index)
            item.hover()
            expect(bridge).to_be_visible()
            page.wait_for_timeout(550)
            trigger = item.bounding_box()
            joint = bridge.bounding_box()
            assert abs(joint["width"] - 69) < 0.5 and abs(joint["height"] - 18) < 0.5, (side, index, joint)
            center = trigger["x"] + trigger["width"] / 2
            assert abs(joint["x"] + joint["width"] / 2 - center) < 1
            page.mouse.move(center, joint["y"] + joint["height"]/2, steps=4)
            page.wait_for_timeout(230)
            expect(card).to_be_visible()
            card.hover()
            expect(card).to_be_visible()
        indicators.nth(1).click()
        expect(card).to_contain_text("Мария, Павел")
        expect(bridge).to_be_visible()
        page.keyboard.press("Escape")
    select("Край экрана", "Слева")
    expect(body).to_have_attribute("data-edge","left")
    drag_to(page, indicators.nth(1), 406, 320)
    expect(body).to_have_attribute("data-edge","right")
    expect(indicators).to_have_count(3)
    page.mouse.move(230, 15)
    select("Вид", "Выступ")
    expect(tab).to_be_visible()
    select("Край экрана", "Слева")
    expect(body).to_have_attribute("data-edge","left")


def record_motion(page, duration):
    page.evaluate("""duration => {
        window.railFrames = new Promise(resolve => {
            const frames = [];
            const start = performance.now();
            function frame() {
                const shape = document.querySelector('#rail-shape');
                const lesson = document.querySelector('.lesson');
                if (!shape.hidden && lesson) frames.push({
                    path: getComputedStyle(shape).clipPath,
                    opacity: Number(getComputedStyle(lesson).opacity),
                });
                if (performance.now() - start < duration) requestAnimationFrame(frame);
                else resolve(frames);
            }
            requestAnimationFrame(frame);
        });
    }""", duration)


def check_rail_motion(browser, url):
    for edge in ("right", "left", "top", "bottom"):
        page = browser.new_page(viewport={"width": 410, "height": 520})
        theme = "light" if edge in ("left", "bottom") else "dark"
        page.add_init_script(f"localStorage.setItem('mathh-side-v1', JSON.stringify({{mode: 'tab', edge: '{edge}', theme: '{theme}'}}))")
        page.goto(url)
        tab = page.locator(".tab")
        dock = page.locator("#dock")
        shape = page.locator("#rail-shape")
        lesson = page.locator(".lesson").first
        box = tab.bounding_box()
        x = box["x"] + box["width"] / 2
        y = box["y"] + box["height"] / 2
        closed = page.locator("#sheet").evaluate("el => getComputedStyle(el).clipPath")
        record_motion(page, 360)
        page.mouse.move(x, y)
        frames = page.evaluate("window.railFrames")
        expect(lesson).to_have_css("opacity", "1")
        opened = shape.evaluate("el => getComputedStyle(el).clipPath")
        # Силуэт успевает вырасти, пока подписи и кружки ещё прозрачны.
        assert any(f["path"] not in (closed, opened) and f["opacity"] == 0 for f in frames), (edge, frames)
        assert any(0 < f["opacity"] < 1 for f in frames), (edge, frames)
        record_motion(page, 600)
        page.mouse.move(205, 260)
        frames = page.evaluate("window.railFrames")
        expect(tab).to_be_visible()
        expect(shape).to_be_hidden()
        # Затухание содержания предшествует обратному движению контура.
        assert any(f["path"] == opened and 0 < f["opacity"] < 1 for f in frames), (edge, frames)
        assert any(f["path"] not in (closed, opened) and f["opacity"] == 0 for f in frames), (edge, frames)
        if edge == "right":
            page.mouse.move(x, y)
            expect(lesson).to_have_css("opacity", "1")
            page.mouse.move(205, 260)
            expect(page.locator("#dock.rail-closing")).to_be_visible()
            page.wait_for_timeout(105)
            page.mouse.move(x, y)
            expect(page.locator("#dock.rail-visible")).to_be_visible()
            page.wait_for_timeout(350)
            expect(lesson).to_have_css("opacity", "1")
            page.mouse.click(x, y)
            page.mouse.move(205, 260)
            page.wait_for_timeout(520)
            expect(lesson).to_have_css("opacity", "1")
            page.keyboard.press("Escape")
            expect(tab).to_be_visible()
            page.emulate_media(reduced_motion="reduce")
            page.mouse.move(x, y)
            expect(shape).to_have_css("transition-duration", "0s")
            expect(lesson).to_have_css("opacity", "1")
            page.mouse.move(205, 260)
            expect(tab).to_be_visible()
            expect(shape).to_be_hidden()
        page.close()


def center(rect, axis):
    start, size = ("x", "width") if axis == "x" else ("y", "height")
    return rect[start] + rect[size] / 2


def check_hitboxes_and_alignment(browser, url):
    for edge in ("top", "bottom", "left", "right"):
        page = browser.new_page(viewport={"width": 410, "height": 520})
        page.add_init_script(f"localStorage.setItem('mathh-side-v1', JSON.stringify({{mode: 'rail', edge: '{edge}'}}))")
        page.goto(url)
        card = page.locator("#card")
        expect(page.locator("body")).to_have_attribute("data-edge", edge)
        expect(page.locator(".lesson").nth(1)).to_be_visible()
        page.wait_for_timeout(160)
        rail = page.locator(".rail").bounding_box()
        lesson = page.locator(".lesson").nth(1)
        avatar = lesson.locator(".avatar").bounding_box()
        time = lesson.locator("time").bounding_box()
        box = lesson.bounding_box()
        calendar = page.locator(".calendar").bounding_box()
        gear = page.locator(".gear svg").bounding_box()
        axis = "y" if edge in ("top", "bottom") else "x"
        assert abs(center(rail, axis) - center(gear, axis)) < 1, (edge, rail, gear)
        assert box["width"] <= 49 and box["height"] <= 61, (edge, box)
        assert calendar["width"] <= 35 and calendar["height"] <= 35, (edge, calendar)
        if axis == "y":
            upper = avatar["y"] - rail["y"]
            lower = rail["y"] + rail["height"] - time["y"] - time["height"]
            assert min(upper, lower) >= 11 and abs(upper - lower) < 1, (edge, upper, lower)
        else:
            assert abs(avatar["x"] - rail["x"] - 12) < 1
        # Проход рядом с кружком или календарём не раскрывает карточку.
        for item in (box, calendar):
            x, y = center(item, "x"), center(item, "y")
            if edge == "top": y = rail["y"] + rail["height"] - 2
            if edge == "bottom": y = rail["y"] + 2
            if edge == "left": x = rail["x"] + rail["width"] - 2
            if edge == "right": x = rail["x"] + 2
            page.mouse.move(x, y)
            page.wait_for_timeout(220)
            expect(card).to_be_hidden()
        page.mouse.move(center(box, "x"), center(box, "y"))
        page.mouse.move(205, 260)
        page.wait_for_timeout(180)
        expect(card).to_be_hidden()
        lesson.hover()
        expect(card).to_contain_text("Мария, Павел")
        page.close()


def check_floating_snap(browser, url):
    for mode in ("rail", "tab"):
        page = browser.new_page(viewport={"width": 820, "height": 650})
        page.add_init_script(f"localStorage.setItem('mathh-side-v1', JSON.stringify({{mode: '{mode}', hover: 'today', edge: 'top'}}))")
        page.goto(url)
        dock = page.locator("#dock")
        trigger = page.locator(".lesson").nth(1) if mode == "rail" else page.locator(".tab")
        rect = trigger.bounding_box()
        page.mouse.move(center(rect, "x"), center(rect, "y"))
        page.mouse.down()
        page.mouse.move(610, 245, steps=9)
        expect(page.locator("#dock.floating")).to_be_visible()
        page.wait_for_timeout(190)
        if mode == "rail":
            rail = page.locator(".rail")
            expect(rail).to_have_css("border-radius", "41px")
            expect(page.locator(".gear")).to_have_css("border-radius", "50%")
            assert abs(center(rail.bounding_box(), "y") - center(page.locator(".gear").bounding_box(), "y")) < 1
            assert rail.evaluate("el => getComputedStyle(el, '::before').opacity") == "0"
        else:
            # У симметричного узкого выступа есть выпуклые углы с двух сторон.
            assert page.locator("#sheet").evaluate("el => getComputedStyle(el).clipPath") != "none"
        page.evaluate("""() => {
            window.snapFrames = new Promise(resolve => {
                const frames = [], start = performance.now();
                function frame() {
                    const dock = document.querySelector('#dock'), box = dock.getBoundingClientRect();
                    if (dock.classList.contains('snapping')) frames.push({
                        x: box.x + box.width / 2, floating: dock.classList.contains('floating'),
                        right: box.right, angle: parseFloat(getComputedStyle(dock).rotate) || 0,
                        gearWidth: dock.querySelector('.gear svg')?.getBoundingClientRect().width,
                    });
                    if (performance.now() - start < 420) requestAnimationFrame(frame);
                    else resolve(frames);
                }
                requestAnimationFrame(frame);
            });
        }""")
        page.mouse.up()
        frames = page.evaluate("window.snapFrames")
        expect(page.locator("body")).to_have_attribute("data-edge", "right")
        expect(page.locator("#dock.snapping")).to_have_count(0)
        expect(page.locator("#dock.floating")).to_have_count(0)
        assert len({round(frame["x"], 1) for frame in frames}) >= 3, frames
        assert all(frame["floating"] for frame in frames), frames
        assert any(frame["right"] < 818 for frame in frames), frames
        assert len({round(frame["angle"], 1) for frame in frames if -85 < frame["angle"] < -5}) >= 2, frames
        if mode == "rail":
            assert all(abs(frame["gearWidth"] - 19) < 0.1 for frame in frames), frames
        assert abs(dock.bounding_box()["x"] + dock.bounding_box()["width"] - 820) < 1
        if mode == "rail":
            expect(page.locator(".rail")).to_have_css("border-radius", "26px 0px 0px 26px")
            assert abs(center(page.locator(".rail").bounding_box(), "x") - center(page.locator(".gear svg").bounding_box(), "x")) < 1
        page.close()


def check_bridge_motion(browser, url):
    for edge in ("top", "bottom"):
        page = browser.new_page(viewport={"width": 410, "height": 520})
        page.add_init_script(f"localStorage.setItem('mathh-side-v1', JSON.stringify({{mode: 'rail', edge: '{edge}'}}))")
        page.goto(url)
        card = page.locator("#card")
        lessons = page.locator(".lesson")
        expect(lessons).to_have_count(3)
        expect(page.locator("body")).to_have_attribute("data-edge", edge)
        page.wait_for_timeout(180)
        dock = page.locator("#dock").bounding_box()
        assert abs(center(dock, "x") - 205) < 1 and abs(dock["y"] if edge == "top" else dock["y"] + dock["height"] - 520) < 1, (edge, dock)

        def record():
            page.evaluate("""() => {
                window.joinFrames = new Promise(resolve => {
                    const frames = [], start = performance.now();
                    function frame() {
                        const bridge = document.querySelector('#bridge'), card = document.querySelector('#card');
                        const b = bridge.getBoundingClientRect(), c = card.getBoundingClientRect();
                        if (!card.hidden && +getComputedStyle(bridge).opacity > 0.08 && +getComputedStyle(card).opacity > 0.08) {
                            frames.push({
                                gap: document.body.dataset.edge === 'top' ? c.top - b.bottom : b.top - c.bottom,
                                overlap: Math.min(c.right, b.right) - Math.max(c.left, b.left),
                            });
                        }
                        if (performance.now() - start < 720) requestAnimationFrame(frame);
                        else resolve(frames);
                    }
                    requestAnimationFrame(frame);
                });
            }""")

        def assert_join():
            frames = page.evaluate("window.joinFrames")
            assert len(frames) >= 3, (edge, frames)
            assert all(frame["gap"] <= 0.7 and frame["overlap"] >= 34 for frame in frames), (edge, frames)

        record()
        lessons.first.hover()
        assert_join()
        expect(card).to_contain_text("Александр")
        record()
        lessons.nth(2).hover()
        assert_join()
        expect(card).to_contain_text("София")
        record()
        lessons.nth(2).click()
        assert_join()
        expect(card).to_contain_text("Прошлая тема")
        record()
        page.keyboard.press("Escape")
        assert_join()
        expect(card).to_be_hidden()
        page.close()


def check_expanded_drag_hold(browser, url):
    page = browser.new_page(viewport={"width": 820, "height": 650})
    page.add_init_script("localStorage.setItem('mathh-side-v1', JSON.stringify({mode: 'tab', hover: 'rail', edge: 'top'}))")
    page.goto(url)
    tab = page.locator(".tab")
    box = tab.bounding_box()
    page.mouse.move(center(box, "x"), center(box, "y"))
    lesson = page.locator(".lesson").first
    expect(lesson).to_have_css("opacity", "1")
    page.evaluate("""() => {
        const dock = document.querySelector('#dock');
        let active = false;
        window.snapEnded = 0;
        const observer = new MutationObserver(() => {
            if (dock.classList.contains('snapping')) active = true;
            else if (active) {
                window.snapEnded = performance.now();
                observer.disconnect();
            }
        });
        observer.observe(dock, {attributes: true, attributeFilter: ['class']});
    }""")
    drag_to(page, page.locator(".guard"), 610, 245)
    expect(page.locator("body")).to_have_attribute("data-edge", "right")
    page.mouse.click(410, 325)
    elapsed = page.evaluate("performance.now() - window.snapEnded")
    assert 0 < elapsed < 2500, elapsed
    page.wait_for_timeout(2550 - elapsed)
    expect(lesson).to_have_css("opacity", "1")
    # Наведение до окончания паузы оставляет ряд доступным и после неё.
    box = page.locator(".guard").bounding_box()
    page.mouse.move(center(box, "x"), center(box, "y"))
    page.wait_for_timeout(750)
    expect(lesson).to_have_css("opacity", "1")
    page.mouse.down()
    page.mouse.move(400, 575, steps=9)
    page.wait_for_timeout(160)
    page.evaluate("""() => {
        window.reverseFrames = new Promise(resolve => {
            const frames = [], start = performance.now();
            function frame() {
                const dock = document.querySelector('#dock'), gear = dock.querySelector('.gear svg');
                if (dock.classList.contains('snapping')) frames.push({
                    angle: parseFloat(getComputedStyle(dock).rotate) || 0,
                    gearWidth: gear.getBoundingClientRect().width,
                });
                if (performance.now() - start < 400) requestAnimationFrame(frame);
                else resolve(frames);
            }
            requestAnimationFrame(frame);
        });
    }""")
    page.mouse.up()
    frames = page.evaluate("window.reverseFrames")
    assert len({round(frame["angle"], 1) for frame in frames if 5 < frame["angle"] < 85}) >= 2, frames
    assert all(abs(frame["gearWidth"] - 19) < 0.1 for frame in frames), frames
    expect(page.locator("body")).to_have_attribute("data-edge", "bottom")
    page.mouse.move(410, 325)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    page.wait_for_timeout(2400)
    expect(lesson).to_have_css("opacity", "1")
    expect(tab).to_be_visible(timeout=1600)
    page.close()


def check(browser, url):
    page = browser.new_page(viewport={"width": 410, "height": 520})
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    lessons = page.locator(".lesson")
    expect(lessons).to_have_count(3)
    arcs = page.locator(".arc")
    for arc, amount in zip(arcs.all(), (75, 50, 25), strict=True):
        expect(arc).to_have_attribute("stroke-dasharray", f"{amount} 100")
    card = page.locator("#card")
    for button, name in zip(lessons.all(), ("Александр", "Мария, Павел", "София"), strict=True):
        button.hover()
        expect(card).to_contain_text(name)
        expect(card).not_to_contain_text("Прошлая тема")
        expect(card.get_by_role("button", name="Открыть доску")).to_be_visible()
        page.wait_for_timeout(540)
        box = card.bounding_box()
        assert 0 < box["x"] and box["y"] + box["height"] < 520
    page.mouse.move(8, 8)
    expect(card).to_be_hidden()
    lessons.nth(1).click()
    page.mouse.move(8, 8)
    expect(card).to_contain_text("Подобие треугольников")
    card.get_by_role("button", name="Открыть доску").click()
    expect(card).to_contain_text("Демо · Доска · Мария, Павел")
    page.mouse.click(10, 10)
    expect(card).to_be_hidden()
    with page.expect_popup() as popup:
        page.locator(".gear").click()
    settings = popup.value
    settings.on("pageerror", lambda error: errors.append(str(error)))
    settings.set_viewport_size({"width": 370, "height": 540})
    settings.get_by_text("Белое", exact=True).click()
    settings.get_by_text("Слева", exact=True).click()
    settings.get_by_text("Убывать", exact=True).click()
    expect(page.locator("body")).to_have_attribute("data-theme", "light")
    expect(page.locator("body")).to_have_attribute("data-edge", "left")
    expect(arcs.first).to_have_attribute("stroke-dasharray", "25 100")
    settings.get_by_text("Скрыть", exact=True).click()
    expect(arcs).to_have_count(0)
    settings.get_by_text("Позвонить", exact=True).click()
    settings.get_by_text("Предмет", exact=True).click()
    settings.get_by_text("Открыть доску", exact=True).click()
    settings.get_by_text("Выступ", exact=True).click()
    expect(page.locator(".tab")).to_be_visible()
    assert settings.evaluate("document.body.scrollWidth <= innerWidth")
    notice = page.locator("#notice")
    settings.get_by_role("button", name="Уведомление", exact=True).click()
    expect(notice).to_contain_text("Начинается занятие")
    expect(notice).to_contain_text("Даниил")
    # Действия в повседневной карточке и в уведомлении настраиваются отдельно.
    expect(notice.get_by_role("button", name="Открыть доску")).to_have_count(1)
    expect(notice.get_by_role("button", name="Позвонить")).to_have_count(0)
    expect(notice).to_be_hidden(timeout=5500)
    settings.get_by_role("slider", name="Время демоуроков").fill("1080")
    expect(notice).to_contain_text("Начинается занятие")
    settings.get_by_text("К 17:45").click()
    expect(notice).to_be_hidden()
    check_dock(page, settings)
    settings.close()
    page.reload()
    page.emulate_media(reduced_motion="reduce")
    page.locator(".tab").hover()
    expect(page.locator(".row")).to_have_count(4)
    page.locator(".row").nth(1).click()
    expect(card).to_contain_text("Геометрия")
    card.get_by_role("button", name="Позвонить").click()
    expect(card).to_contain_text("Демо · Звонок · Мария, Павел")
    page.keyboard.press("Escape")
    expect(card).to_be_hidden()
    assert not errors, errors
    page.close()


def open_demo_settings(page):
    with page.expect_popup() as popup:
        page.locator(".gear").click()
    settings = popup.value
    settings.set_viewport_size({"width": 370, "height": 540})
    return settings


def swipe_notice(page, edge):
    box = page.locator("#notice").bounding_box()
    x, y = center(box, "x"), center(box, "y")
    page.mouse.move(x, y)
    page.mouse.down()
    delta = {"left": (-65, 0), "right": (65, 0), "top": (0, -65), "bottom": (0, 65)}[edge]
    page.mouse.move(x + delta[0], y + delta[1], steps=5)
    page.mouse.up()
    expect(page.locator("#notice")).to_be_hidden()


def check_notifications(browser, url):
    page = browser.new_page(viewport={"width": 410, "height": 520})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    settings = open_demo_settings(page)
    settings.on("pageerror", lambda e: errors.append(str(e)))
    notice = page.locator("#notice")
    expect(settings.get_by_role("heading", name="Уведомления")).to_be_visible()
    assert settings.evaluate("document.body.scrollWidth <= innerWidth")

    def flag(name, value):
        settings.locator(f'input[name="{name}"]').set_checked(value)

    def time(minute):
        settings.locator('input[name="minute"]').fill(str(minute))

    def reset():
        settings.get_by_role("button", name="К 17:45").click()
        expect(notice).to_be_hidden()

    def sample():
        settings.get_by_role("button", name="Уведомление", exact=True).click()
        expect(notice).to_be_visible()
        expect(notice).to_have_css("opacity", "1")

    page.evaluate("""() => {
        const field = document.createElement('input'); field.id = 'outside-editor';
        field.style.cssText = 'position:fixed;left:8px;top:8px;z-index:10'; document.body.append(field);
        field.focus(); field.value = 'До уведомления';
    }""")
    for key in ("noticeTime", "noticeExam", "noticeSubject", "noticeDuration", "noticeCall"):
        flag(key, True)
    # Тестовая карточка приходит без программного перемещения фокуса.
    settings.evaluate("new BroadcastChannel('mathh-side-demo').postMessage('sample')")
    expect(notice).to_contain_text("Даниил")
    assert page.evaluate("document.activeElement.id === 'outside-editor'")
    page.keyboard.type(" и после")
    expect(page.locator("#outside-editor")).to_have_value("До уведомления и после")
    for field, text in (("time", "18:00"), ("exam", "ЕГЭ"), ("subject", "Математика"), ("duration", "60 мин")):
        expect(notice.locator(f'[data-field="{field}"]')).to_have_text(text)
    expect(notice.get_by_role("button", name="Открыть доску", exact=True)).to_be_visible()
    expect(notice.get_by_role("button", name="Позвонить", exact=True)).to_be_visible()
    notice.hover()
    page.wait_for_timeout(4100)
    expect(notice).to_be_visible()
    for key, field in (("noticeTime", "time"), ("noticeExam", "exam"), ("noticeSubject", "subject"), ("noticeDuration", "duration")):
        flag(key, False)
        expect(notice.locator(f'[data-field="{field}"]')).to_have_count(0)
    flag("noticeBoard", False)
    expect(notice.get_by_role("button", name="Открыть доску", exact=True)).to_have_count(0)
    flag("noticeCall", False)
    expect(notice.get_by_role("button", name="Позвонить", exact=True)).to_have_count(0)
    page.mouse.move(6, 510)
    expect(notice).to_be_hidden(timeout=5300)
    page.evaluate("document.querySelector('#outside-editor').remove()")
    flag("noticeBoard", True)
    flag("noticeCall", True)
    settings.get_by_text("Колокольчик", exact=True).click()
    expect(settings.get_by_role("button", name="Прослушать")).to_be_enabled()
    settings.get_by_text("Без звука", exact=True).click()
    for edge, label in (("left", "Слева"), ("top", "Сверху"), ("bottom", "Снизу"), ("right", "Справа")):
        settings.get_by_text(label, exact=True).click()
        expect(page.locator("body")).to_have_attribute("data-edge", edge)
        sample()
        swipe_notice(page, edge)
    reset()
    time(1080)
    expect(notice).to_contain_text("Начинается занятие")
    swipe_notice(page, "right")
    time(1079)
    time(1080)
    page.wait_for_timeout(350)
    expect(notice).to_be_hidden()
    page.reload()
    page.wait_for_timeout(350)
    expect(notice).to_be_hidden()
    # Предыдущая доставка сохраняется при перезапуске в той же минуте.
    assert page.evaluate("JSON.parse(localStorage.getItem('mathh-side-notices-v1')).delivered.includes('d:1080')")
    reset()
    settings.locator('input[name="demoStart"]').fill("18:10")
    time(1080)
    page.wait_for_timeout(300)
    expect(notice).to_be_hidden()
    time(1090)
    expect(notice).to_contain_text("Даниил")
    past = page.locator('.lesson[data-area="a"]')
    expect(past).to_have_class(re.compile("muted"))
    expect(past).to_have_attribute("aria-label", re.compile("Без отметки"))
    flag("demoCancelled", True)
    expect(notice).to_be_hidden()
    expect(page.locator('.lesson[data-area="d"]')).to_have_class(re.compile("muted"))
    expect(page.locator('.lesson[data-area="d"]')).to_have_attribute("aria-label", re.compile("Отменён"))
    reset()
    flag("demoCancelled", False)
    settings.locator('input[name="demoStart"]').fill("18:00")
    flag("demoParallel", True)
    time(1080)
    expect(notice).to_contain_text("Начинаются занятия")
    expect(notice.locator('.notice-row')).to_have_count(2)
    expect(notice).to_contain_text("София")
    expect(notice).to_contain_text("Даниил")
    notice.get_by_role("button", name="Позвонить · София", exact=True).click()
    expect(notice).to_be_hidden()
    expect(page.locator("#card")).to_contain_text("Демо · Звонок · София")
    # Уведомление о новом запуске не убирает уже закреплённые подробности.
    sample()
    expect(page.locator("#card")).to_contain_text("София")
    notice.get_by_role("button", name="Подробнее · Даниил", exact=True).click()
    expect(notice).to_be_hidden()
    expect(page.locator("#card")).to_contain_text("Даниил")
    page.keyboard.press("Escape")
    reset()
    flag("demoParallel", False)
    flag("noticeEnabled", False)
    time(1080)
    expect(notice).to_be_hidden()
    flag("noticeEnabled", True)
    expect(notice).to_be_visible()
    reset()
    # Клавиатурный выбор и сохранение в отдельном окне.
    settings.locator('input[name="noticeExam"]').focus()
    settings.keyboard.press("Space")
    expect(settings.locator('input[name="noticeExam"]')).to_be_checked()
    with settings.expect_event("close"):
        try:
            settings.keyboard.press("Escape")
        except Error:
            # WebKit может закрыть окно после keydown до отправки keyup.
            pass
    assert settings.is_closed() and not page.is_closed()
    with page.expect_popup() as popup:
        page.locator(".gear").click()
    settings2 = popup.value
    expect(settings2.locator('input[name="noticeExam"]')).to_be_checked()
    settings2.close()
    assert not errors, errors
    page.close()


def check_notice_bridge(browser, url):
    for edge in ("top", "bottom", "left", "right"):
        page = browser.new_page(viewport={"width": 410, "height": 520})
        page.add_init_script(f"localStorage.setItem('mathh-side-v1', JSON.stringify({{mode: 'tab', hover: 'rail', edge: '{edge}'}}))")
        page.goto(url)
        tab = page.locator(".tab")
        expect(tab).to_be_visible()
        notice = page.locator("#notice")
        bridge = page.locator("#notice-bridge")
        page.evaluate("""() => {
            window.noticeBridgeFrames = new Promise(resolve => {
                const frames = [], start = performance.now();
                function frame() {
                    setTimeout(() => {
                    const panel = document.querySelector('#dock').getBoundingClientRect();
                    const notice = document.querySelector('#notice');
                    const bridge = document.querySelector('#notice-bridge');
                    if (!notice.hidden) {
                        const n = notice.getBoundingClientRect(), b = bridge.getBoundingClientRect();
                        const edge = document.body.dataset.edge;
                        const gap = edge === 'top' ? n.top-panel.bottom : edge === 'bottom' ? panel.top-n.bottom : edge === 'left' ? n.left-panel.right : panel.left-n.right;
                        const joins = edge === 'top' ? b.top <= panel.bottom && b.bottom >= n.top : edge === 'bottom' ? b.bottom >= panel.top && b.top <= n.bottom : edge === 'left' ? b.left <= panel.right && b.right >= n.left : b.right >= panel.left && b.left <= n.right;
                        if (gap > 1 && +getComputedStyle(notice).opacity > 0.1) frames.push({ gap, joins, visible: !bridge.hidden });
                    }
                    if (performance.now() - start < 330) requestAnimationFrame(frame);
                    else resolve(frames);
                    }, 0);
                }
                requestAnimationFrame(frame);
            });
            new BroadcastChannel('mathh-side-demo').postMessage('sample');
        }""")
        frames = page.evaluate("window.noticeBridgeFrames")
        expect(notice).to_have_css("opacity", "1")
        expect(bridge).to_be_visible()
        assert len(frames) >= 3 and all(f["visible"] and f["joins"] for f in frames), (edge, frames)
        if edge == "right":
            bridge.hover()
            page.wait_for_timeout(4100)
            expect(notice).to_be_visible()
            # Раскрываем ряд, пока уведомление уже открыто.
            box = tab.bounding_box()
            page.mouse.move(center(box, "x"), center(box, "y"))
            expect(page.locator(".lesson").first).to_have_css("opacity", "1")
            expect(notice).to_have_css("opacity", "1")
            expect(bridge).to_be_visible()
            rail = page.locator(".rail").bounding_box()
            b = bridge.bounding_box()
            assert abs(b["x"] + b["width"] - rail["x"]) <= 2, (b, rail)
            page.mouse.move(8, 8)
        page.keyboard.press("Escape")
        expect(notice).to_be_hidden()
        expect(bridge).to_be_hidden()
        page.close()
    page = browser.new_page(viewport={"width": 410, "height": 520})
    page.goto(url)
    page.evaluate("new BroadcastChannel('mathh-side-demo').postMessage('sample')")
    expect(page.locator("#notice")).to_be_visible()
    expect(page.locator("#notice-bridge")).to_be_hidden()
    page.close()


def check_demo_clock(browser, url):
    page = browser.new_page(viewport={"width": 410, "height": 520})
    page.add_init_script("""(() => {
        const baseNow = Date.now.bind(Date);
        window.clockOffset = 0;
        Date.now = () => baseNow() + window.clockOffset;
        if (!localStorage.getItem('mathh-side-v1')) localStorage.setItem('mathh-side-v1', JSON.stringify({
          minute:1079, clockMode:'running', clockStartedAt:baseNow()-54000, demoRun:12
        }));
    })()""")
    page.goto(url)
    notice = page.locator("#notice")
    # Автоматическое начало при работающих часах, без движения ползунка.
    expect(notice).to_contain_text("Даниил", timeout=9000)
    page.reload()
    expect(notice).to_be_hidden()
    page.wait_for_timeout(350)
    expect(notice).to_be_hidden()
    # Новый демопрогон, затем скачок часов мимо минуты начала, как после сна.
    settings = open_demo_settings(page)
    settings.get_by_role("button", name="Урок через 10 с").click()
    page.evaluate("window.clockOffset = 90000")
    page.wait_for_timeout(1400)
    expect(notice).to_be_hidden()
    expect(page.locator('.lesson[data-area="d"]')).to_have_count(1)
    assert not page.evaluate("JSON.parse(localStorage.getItem('mathh-side-notices-v1')).run === 13 && JSON.parse(localStorage.getItem('mathh-side-notices-v1')).delivered.includes('d:1080')")
    # Перенос после сна даёт новый сигнал только в новой минуте начала.
    settings.locator('input[name="demoStart"]').fill("18:05")
    page.evaluate("window.clockOffset = 310000")
    expect(notice).to_contain_text("Даниил", timeout=4000)
    expect(notice.locator('.notice-row')).to_have_count(1)
    settings.close()
    page.close()


if __name__ == "__main__":
    dist = Path(__file__).resolve().parent / "dist"
    assert (dist / "index.html").exists(), "Сначала выполните npm run build"
    handler = partial(QuietHandler, directory=str(dist))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine in (pw.webkit, pw.chromium):
                browser = engine.launch()
                check(browser, f"http://127.0.0.1:{server.server_port}/")
                check_rail_motion(browser, f"http://127.0.0.1:{server.server_port}/")
                check_hitboxes_and_alignment(browser, f"http://127.0.0.1:{server.server_port}/")
                check_floating_snap(browser, f"http://127.0.0.1:{server.server_port}/")
                check_bridge_motion(browser, f"http://127.0.0.1:{server.server_port}/")
                check_expanded_drag_hold(browser, f"http://127.0.0.1:{server.server_port}/")
                check_notifications(browser, f"http://127.0.0.1:{server.server_port}/")
                check_notice_bridge(browser, f"http://127.0.0.1:{server.server_port}/")
                check_demo_clock(browser, f"http://127.0.0.1:{server.server_port}/")
                browser.close()
                print(engine.name, "готово", flush=True)
        finally:
            server.shutdown()
