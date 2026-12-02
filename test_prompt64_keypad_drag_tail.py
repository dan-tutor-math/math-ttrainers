"""Панель следует за полем при прокрутке и изменении размера окна."""
from playwright.sync_api import sync_playwright
from test_prompt14_keypad_everywhere import PAD, PAGES, local_server, new_ctx, open_task


def run(browser, slug, width, height):
    ctx = new_ctx(browser, viewport={"width": width, "height": height},
                  has_touch=width < 500, is_mobile=width < 500)
    try:
        page = ctx.new_page()
        field = open_task(page, slug, PAGES[slug])
        field.click()
        pad = page.locator(PAD)
        pad.wait_for()
        assert not page.locator("#kpDragHandle:visible, #kpToggle:visible").count(), slug
        for change in ("scroll", "resize"):
            if change == "scroll":
                page.evaluate("window.scrollBy(0, 40)")
            else:
                page.set_viewport_size({"width": width - 18, "height": height - 90})
            page.wait_for_timeout(200)
            box, field_box = pad.bounding_box(), field.bounding_box()
            assert box and field_box, (slug, change)
            w, h = page.evaluate("[innerWidth, innerHeight]")
            assert box["x"] >= 0 and box["x"] + box["width"] <= w + 1, (slug, change, box)
            assert box["y"] >= 0 and box["y"] + box["height"] <= h + 1, (slug, change, box)
            space = min(abs(box["y"] - field_box["y"] - field_box["height"]),
                        abs(field_box["y"] - box["y"] - box["height"]))
            assert space <= 12, (slug, change, box, field_box)
        print(f"OK {slug}, {width}×{height}")
    finally:
        ctx.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        for slug in ("division", "oge8", "ege_prof.html?n=7"):
            for width, height in ((375, 800), (1280, 900)):
                run(browser, slug, width, height)
        browser.close()
    print("Готово")
