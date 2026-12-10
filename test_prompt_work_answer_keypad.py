"""Клавиатура ученика в работе: снимки, карточки и живой кадр."""
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt15_works_stage1 as fixtures


fixtures.PORT = 8978
BASE = fixtures.BASE = f"http://127.0.0.1:{fixtures.PORT}"
PAD = "#bdAnsPad.open"
CURRENT = "#wHost .titem.cur"
VIEWPORT = {"width": 390, "height": 844}
PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="


def snapshot(block_id, href, field, hot=False):
    block = {
        "id": block_id, "type": "task", "href": href, "mode": "exam",
        "task": {"kind": "fields", "fields": [field]},
        "img": {"light": {"url": PNG}}, "css": {"w": 360, "h": 150},
    }
    if hot:
        block["hot"] = {"w": 360, "h": 150, "fields": [{"x": .3, "y": .45, "w": .4, "h": .35}]}
    return block


def card(slug, card_id, href):
    data = json.loads((Path(__file__).parent / "cards" / f"{slug}.json").read_text(encoding="utf-8"))
    item = next(c for c in data["cards"] if c["id"] == card_id)
    return {"id": card_id, "type": "card", "card": card_id, "slug": slug, "href": href,
            "task": item["answer"], "mode": "exam"}


def live_block(context):
    page = context.new_page()
    page.goto(f"{BASE}/oge6.html")
    page.locator('.mode-card:not(.soon)').nth(2).click()
    exact = page.evaluate("() => { const s = tsGetState(); return { ...s, curTask: {...s.curTask, correctValue: -2.5} }; }")
    page.close()
    return {
        **snapshot("live", "oge6.html", {"id": "main", "label": "Ответ:", "type": "num", "value": "-2.5"}),
        "tid": "oge6", "live": {"v": 1, "sel": "#questionPanel"}, "exact": exact,
    }


def seed(blocks):
    fixtures.STATE["db"] = json.dumps({
        **fixtures.EMPTY_DB,
        "works": [{"id": "w1", "kind": "hw", "title": "Клавиатура", "settings": {"viewSwitch": True}}],
        "work_variants": [{"id": "v1", "work_id": "w1", "code": "KEYPAD0001", "num": 1, "blocks": blocks}],
    })


def key(page, value):
    page.locator(f'{PAD} [data-k="{value}"]').tap()


def digits(page):
    return set(page.locator(f"{PAD} [data-k]").evaluate_all("(keys) => keys.map(k => k.dataset.k)"))


def run(browser):
    # Заглушка принимает карточки наравне со снимками.
    context = fixtures.new_context(browser, cards=True, live=True, viewport=VIEWPORT, is_mobile=True, has_touch=True)
    seed([
        snapshot("signed", "oge6.html", {"id": "main", "type": "num", "value": "-2.5"}, hot=True),
        snapshot("digits", "soc_oge.html?n=4", {"id": "main", "type": "yesno", "choices": ["1", "2", "3", "4"], "value": "3"}),
        card("eng_oge_n20", "fipi:C1ECC0", "eng_oge.html?n=20"),
        card("oge_part2", "fipi:6FF9F5", "oge_part2.html?n=20"),
        live_block(context),
    ])
    preloads = []
    context.route("**/oge6.html", lambda route: preloads.append(route), times=1)
    errors = []
    page = context.new_page()
    fixtures.watch_errors(page, errors, "работа")
    page.goto(f"{BASE}/work.html?c=KEYPAD0001")
    name = page.locator("#wName")
    name.tap()
    expect(page.locator(PAD)).to_have_count(0)
    name.fill("Ученик")
    page.locator("#wStart").tap()
    current = page.locator(CURRENT)
    field = current.locator(".tc-in")
    expect(field).to_have_attribute("inputmode", "none")
    field.tap()
    for symbol in ("-", "2", ",", "5"):
        key(page, symbol)
    expect(field).to_have_value("-2,5")

    page.reload()
    expect(field).to_have_value("-2,5")
    expect(page.locator(PAD)).to_have_count(0)
    field.tap()
    key(page, "check")
    expect(current.locator(".wmsg")).to_have_text("Верно!")
    expect(field).to_be_disabled()
    expect(page.locator(PAD)).to_have_count(0)
    assert len(fixtures.db()["work_attempts"]) == 1

    page.locator('#wNums [data-i="1"]').tap()
    field = current.locator(".below .field")
    field.tap()
    assert digits(page) == set("0123456789") | {"back", "check", "close", "kbd"}
    key(page, "3")
    expect(field).to_have_value("3")
    page.locator('#wNums [data-i="2"]').tap()
    field = current.locator(".below .field").first
    field.tap()
    expect(field).to_have_attribute("inputmode", "text")
    expect(page.locator(PAD)).to_have_count(0)
    field.fill("went")

    with page.expect_request("**/oge6.html"):
        page.locator('#wNums [data-i="3"]').tap()
    field = current.locator(".below .field")
    field.tap()
    expect(page.locator(PAD)).to_be_visible()
    preloads.pop().continue_()
    expect(page.locator('#wHost .titem[data-i="4"] .live-box:not(.loading)')).to_have_count(1)
    expect(field).to_be_focused()
    assert {"-", ",", "mode"} <= digits(page)
    key(page, "mode")
    assert {"[", "]", "∞", "∪", "√", "π"} <= digits(page)
    for symbol in "(-∞;-8];(0;8]":
        key(page, symbol)
    expect(field).to_have_value("(-∞;-8];(0;8]")
    key(page, "check")
    expect(current.locator(".wmsg")).to_have_text("Верно!")

    page.locator('#wNums [data-i="4"]').tap()
    live = page.frame_locator(f"{CURRENT} .live-box:not(.loading) iframe")
    field = live.locator("#answerInput")
    expect(field).to_have_attribute("inputmode", "none", timeout=15000)
    field.tap()
    expect(page.locator(PAD)).to_be_visible()
    expect(live.locator(PAD)).to_have_count(0)
    key(page, "-")
    key(page, "2")
    key(page, "kbd")
    expect(page.locator(PAD)).to_have_count(0)
    expect(field).to_have_attribute("inputmode", "text")
    expect(field).to_be_focused()
    assert field.evaluate("input => input.selectionStart") == 2
    page.locator('#wView [data-v="list"]').tap()
    field.tap()
    expect(field).to_have_attribute("inputmode", "none")
    key(page, ",")
    key(page, "5")
    expect(field).to_have_value("-2,5")
    key(page, "check")
    expect(current.locator(".wmsg")).to_have_text("Верно!")
    expect(field).to_be_disabled()
    expect(page.locator(PAD)).to_have_count(0)
    # WebKit может отложить уведомление ResizeObserver у анимации высоты в ОГЭ №6.
    unexpected = [e for e in errors if e != "работа: ResizeObserver loop completed with undelivered notifications."]
    assert not unexpected, unexpected
    context.close()


if __name__ == "__main__":
    fixtures.FAKE_SB_JS = fixtures.FAKE_SB_JS.replace(
        "['task', 'video'].indexOf(b.type || 'task')", "['task', 'video', 'card'].indexOf(b.type || 'task')"
    )
    with fixtures.local_server(), sync_playwright() as playwright:
        for engine in ("chromium", "webkit"):
            browser = getattr(playwright, engine).launch()
            run(browser)
            browser.close()
            print(f"OK {engine}: снимок, цифры, текст, расширенная раскладка, живое задание, продолжение работы")
