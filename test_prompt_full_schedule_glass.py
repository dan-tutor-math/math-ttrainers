"""Ползунок кабинета в строках и планере, включая закреплённые дни и цвета статусов."""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt_cabinet_schedule as fixture
from test_prompt_experimental_planner_focus import seed
from test_prompt_home_landscape import rgba
from test_prompt_home_sign_in import site


def visit(browser, base, width):
    seed()
    db = json.loads(fixture.STATE["db"])
    db["lessons"][0]["dur_min"] = 90  # Перекрывает следующий урок в тот же день.
    db["lesson_students"][2]["status"] = "skip"
    db["lessons"][4]["start_min"] = None
    fixture.STATE["db"] = json.dumps(db)
    ctx = fixture.new_context(browser, viewport=dict(width=width, height=920))
    user = dict(id=fixture.TEACHER["id"], email="fixture@example.test", app_metadata={"mathh_role":"teacher"})
    ctx.add_init_script("localStorage.setItem('__fakesb_session',%s)" % json.dumps(json.dumps({"user":user})))
    page = ctx.new_page()
    page.goto(base + "/cabinet.html?view=new#/planner/2026-11-16", wait_until="domcontentloaded")
    host = page.locator("#scHost")
    scene = page.locator(".ex-scene-toggle")
    appearance = page.locator("#exAppearance")
    slider = appearance.locator("#homeGlassSlider")
    scene.click()
    page.wait_for_function("window.MathhThemeProfile?.info().canWrite")
    scope = appearance.locator("#fieldThemeScope")
    if scope.is_visible():
        scope.select_option("tab")
    appearance.locator('#fieldTheme input[value=light]').check()
    appearance.get_by_role("radio", name="Багряная", exact=True).check()
    photo = page.locator("#homeSceneBackdrop img")
    expect(photo).to_have_attribute("src", "landscape-autumn-day.webp")
    scene.click()
    host.get_by_role("button", name="Планер", exact=True).click()

    def transparency(value):
        scene.click()
        slider.fill(str(value))
        scene.click()
        page.mouse.move(1, 1)
        expect(page.locator("html")).to_have_css("--home-glass-transparency", str(value / 100) if value else "0")

    def screenshot(name):
        folder = os.getenv("MATHH_GLASS_SCREENSHOTS")
        if folder:
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(Path(folder) / f"{name}-{width}.png"), animations="disabled")

    def sample(selector, prop="background-color"):
        return rgba(host.locator(selector).first, prop)

    def check_light(selectors):
        for selector in selectors:
            ink = sample(selector, "color")
            assert min(ink[:3]) > 200, (selector, ink)
            expect(host.locator(selector).first).to_have_css("text-shadow", "none")

    cards = [f".sc-plate.st-{status}" for status in ("plan", "done", "skip", "move")]
    surfaces = [".ex-planner-tools", ".sc-ghead", ".sc-col", ".sc-ut", *cards]
    previous = {}
    for value in (0, 74, 75, 85):
        transparency(value)
        for selector in surfaces:
            alpha = sample(selector)[3]
            if value in (74, 85):
                assert alpha < previous[selector], (selector, value, previous[selector], alpha)
            previous[selector] = alpha
        if value == 74:
            assert max(sample(".sc-plate .sc-n", "color")[:3]) < 160
        if value >= 75:
            check_light([".st-plan .sc-pt", ".st-done .sc-pt", ".st-move .sc-pt", ".sc-gday.today > span", ".sc-n", ".sc-hr", ".sc-ghint", ".sc-ut", ".sc-gday b",
                         ".sc-gday > span", ".sc-da:not(:disabled)", "#scMonthSub", ".si-sum"])
            for selector in cards:
                assert sample(selector, "border-top-color")[3] >= 128, selector
    assert all(sample(selector)[3] <= 40 for selector in surfaces)
    assert len({tuple(sample(card, "border-top-color")) for card in cards}) >= 3
    assert len({tuple(sample(card)) for card in cards}) == 4
    expect(host.locator(".st-move .sc-pt").first).to_have_css("text-decoration-line", "line-through")
    wrap = host.locator(".sc-gwrap")
    wrap.evaluate("el=>{el.scrollIntoView({block:'start'});el.scrollTop=500}")
    head = host.locator(".sc-ghead")
    assert abs(head.bounding_box()["y"] - wrap.bounding_box()["y"]) <= 2
    top = wrap.evaluate("el=>el.scrollTop")
    assert top > 100
    expect(host.locator(".sc-gbody")).to_have_css("clip-path", re.compile(rf"^inset\({top}px "))
    screenshot("Планер")

    host.get_by_role("button", name="Строки", exact=True).click()
    host.locator("#scLook").click()
    page.get_by_text("Весь месяц — недели списком", exact=True).click()
    page.keyboard.press("Escape")
    week = host.locator(".sc-wk.open")
    expect(week).to_be_visible()
    check_light([".sc-wkh b", ".sc-wk.open .btn.quiet:enabled", ".sc-dh b", ".sc-dh > span",
                 ".rw-time", ".rw-p .nm", ".rw-free", ".sc-dfoot", ".si-mtot .label"])
    for selector in (".sc-day", ".rw-frame", ".si-box"):
        assert sample(selector, "border-top-color")[3] >= 100, selector
    page.evaluate("window.scrollTo(0,0)")
    screenshot("Полное расписание")
    week.evaluate("el=>el.scrollIntoView({block:'start'})")
    screenshot("Строки")

    host.locator("#scLook").click()
    page.get_by_text("Яркая", exact=True).click()
    page.keyboard.press("Escape")
    assert 0 < sample(".rw-row.st-done")[3] < 60
    colors = {tuple(sample(".rw-p .nm", "color"))}
    for label, image in (("Полярная","winter"), ("Лагуна","lagoon"), ("Терракота","canyon"),
                         ("Сумерки","heather"), ("Луговая","river")):
        scene.click()
        appearance.get_by_role("radio", name=label, exact=True).check()
        expect(photo).to_have_attribute("src", f"landscape-{image}-day.webp")
        scene.click()
        check_light([".rw-p .nm"])
        colors.add(tuple(sample(".rw-p .nm", "color")))
    assert len(colors) == 6
    transparency(74)
    assert max(sample(".rw-p .nm", "color")[:3]) < 160
    scene.click()
    appearance.locator('#fieldTheme input[value=dark]').check()
    scene.click()
    host.get_by_role("button", name="Планер", exact=True).click()
    transparency(0)
    dark_fill = sample(".st-done.sc-plate")[3]
    transparency(85)
    assert 0 < sample(".st-done.sc-plate")[3] < dark_fill
    assert sample(".sc-ghead")[3] <= 40
    assert sample(".st-done.sc-plate", "border-top-color")[3] >= 128
    expect(host.locator(".st-done .sc-pt").first).to_have_css("color", "rgb(255, 255, 255)")
    ctx.close()


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.getenv("MATHH_BROWSER", "chromium")).launch()
        for width in (1440, 390):
            visit(browser, base, width)
        browser.close()
    print("готово")
