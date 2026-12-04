"""Материал открытых окон расписания на тестовых занятиях."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
import test_prompt_cabinet_schedule as fixture
from test_prompt_experimental_planner_focus import seed
from test_prompt_home_sign_in import site


def check_material(page, *panels):
    bar = page.locator(".ex-bar").first
    for panel in panels:
        expect(panel).to_be_visible()
        for prop in ("background-color", "backdrop-filter"):
            value = bar.evaluate("(el, prop) => getComputedStyle(el).getPropertyValue(prop)", prop)
            expect(panel).to_have_css(prop, value)
        expect(panel).to_have_css("background-image", "none")


def visit(browser, base, width):
    seed()
    ctx = fixture.new_context(browser, viewport=dict(width=width, height=820), reduced_motion="reduce")
    user = dict(id=fixture.TEACHER["id"], email="preview@example.test", app_metadata={"mathh_role":"teacher"})
    ctx.add_init_script("localStorage.setItem('__fakesb_session',%s)" % json.dumps(json.dumps({"user": user})))
    page = ctx.new_page()
    page.goto(base + "/cabinet.html?view=new#/planner")
    page.get_by_role("button", name="Строки", exact=True).click()
    row = page.locator(".rw-p .nm:visible").first
    card = page.locator(".sc-scard")
    menu = page.locator("#exAppearance")
    for theme, mode, amount in (("dark","Тонированное",30), ("dark","Тонированное",80),
                                ("dark","Бесцветное",47), ("light",None,47), ("light",None,80)):
        page.locator(".ex-scene-toggle").click()
        menu.locator(f'#fieldTheme input[value="{theme}"]').check()
        if mode:
            menu.get_by_role("radio", name=mode).check()
        menu.locator("#homeGlassSlider").fill(str(amount))
        page.locator(".ex-scene-toggle").click()
        row.click()
        check_material(page, card, page.locator(".cab-window-tray"))
        expect(card.locator(".sc-sc-top")).to_have_css("background-color","rgba(0, 0, 0, 0)")
        if folder := os.getenv("MATHH_POPUP_SCREENSHOTS"):
            page.screenshot(path=str(Path(folder)/f"{theme}-{mode or 'Бесцветное'}-{amount}-{width}.png"))
        card.locator('[data-lesson-timing="day"]').click()
        check_material(page, page.get_by_role("dialog", name="Дата занятия"))
        page.keyboard.press("Escape")
        card.get_by_role("button", name="Открыть занятие").click()
        side = page.locator(".sc-side")
        check_material(page, side)
        side.get_by_role("button", name="Закрыть", exact=True).first.click()
        page.locator("#scLook").click()
        check_material(page, page.locator(".gm-look"))
        page.keyboard.press("Escape")
    page.locator('.ex-head a[href="#/today"]').click()
    page.get_by_role("button", name="Выбрать дату", exact=True).click()
    check_material(page, page.get_by_role("dialog", name="Выбрать дату"))
    ctx.close()


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.getenv("MATHH_BROWSER","chromium")).launch()
        for width in (1440,390):
            visit(browser,base,width)
        browser.close()
    print("готово")
