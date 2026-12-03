"""Положение рабочей недели, семь колонок и кнопки дня в экспериментальном планере."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt_cabinet_schedule as fixture
from test_prompt_home_sign_in import site


def seed():
    db = fixture.fresh_db()
    owner = fixture.TEACHER["id"]
    pupils = ["st-masha", "st-petya", "st-lev", "st-anna", "st-ira"]
    db["students"].extend(fixture.st_row(sid, name) for sid, name in
                          zip(pupils[2:], ("Лев Орлов", "Анна Соколова", "Ира Белова")))
    db["student_rates"] = [dict(owner=owner, student_id=sid, price=1800, valid_from="2025-01-01")
                           for sid in pupils]

    def lesson(day, minutes, status):
        lesson_id = f"{day}-{minutes}"
        db["lessons"].append(dict(id=lesson_id, owner=owner, day=day, start_min=minutes,
                                  dur_min=60, format="single"))
        student = pupils[(int(day[-2:]) + minutes//60) % len(pupils)]
        db["lesson_students"].append(dict(id="person-"+lesson_id, owner=owner, lesson_id=lesson_id,
                                          student_id=student, pos=0, status=status))
    for day in ("2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"):
        for minutes in (16*60, 17*60, 18*60, 19*60, 20*60):
            lesson(day, minutes, "done" if day < "2026-11-18" else "plan")
    lesson("2026-11-16", 8*60, "move")
    for day in ("2026-11-23", "2026-11-24", "2026-11-25"):
        for minutes in (8*60, 9*60, 10*60):
            lesson(day, minutes, "plan")
    lesson("2026-11-24", 20*60, "plan")
    fixture.STATE["db"] = json.dumps(db)


def visible_start(page, lesson_id):
    return page.locator(f'.sc-plate[data-id="{lesson_id}"]').evaluate("""plate=>{
      const top=plate.getBoundingClientRect().top, wrap=plate.closest('.sc-gwrap');
      return top>=wrap.querySelector('.sc-ghead').getBoundingClientRect().bottom
        && top+10<=Math.min(innerHeight,wrap.getBoundingClientRect().bottom);
    }""")


def check_width(page, fit):
    bounds = page.locator(".sc-gwrap").evaluate("""wrap=>{
      const rect=wrap.getBoundingClientRect(), left=rect.left+wrap.clientLeft;
      const headers=Array.from(wrap.querySelectorAll('.sc-gday'),el=>el.getBoundingClientRect());
      const cols=Array.from(wrap.querySelectorAll('.sc-col'),el=>el.getBoundingClientRect());
      return {scroll:wrap.scrollWidth-wrap.clientWidth, count:cols.length,
        aligned:cols.every((v,i)=>Math.abs(v.left-headers[i].left)<1 && Math.abs(v.width-headers[i].width)<1),
        inside:cols[0].left>=left && cols[6].right<=left+wrap.clientWidth+1,
        pageFits:document.documentElement.scrollWidth<=innerWidth+1};
    }""")
    assert bounds["count"] == 7 and bounds["aligned"] and bounds["pageFits"], bounds
    assert (bounds["scroll"] <= 1) == fit and bounds["inside"] == fit, bounds


def check_zoom(page):
    head = page.locator(".sc-ghead").bounding_box()
    col = page.locator(".sc-col").first.bounding_box()
    x, y = col["x"]+col["width"]-3, head["y"]+head["height"]+25
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+55, y, steps=4)
    page.mouse.up()
    check_width(page, fit=False)
    page.locator("#scLook").click()
    page.get_by_text("Масштаб по умолчанию", exact=True).click()
    expect(page.locator(".gm-look")).to_have_count(0)
    check_width(page, fit=True)
    for width in (960, 390, 1440):
        page.set_viewport_size(dict(width=width, height=820))
        check_width(page, fit=width>=768)


def visit(browser, base, width):
    seed()
    ctx = fixture.new_context(browser, viewport=dict(width=width, height=820))
    user = dict(id=fixture.TEACHER["id"], email="fixture@example.test", app_metadata={"mathh_role":"teacher"})
    ctx.add_init_script("localStorage.setItem('__fakesb_session',%s);" % json.dumps(json.dumps({"user": user})))
    ctx.add_init_script("""if (!localStorage.getItem('planner-fixture')) {
        localStorage.setItem('planner-fixture','1');
        localStorage.setItem('cabinet:schedule:view','grid');
        localStorage.setItem('cabinet:schedule:look',JSON.stringify({cw:180,span:'week'}));
    }""")
    page = ctx.new_page()
    page.goto(base+"/cabinet.html?view=new#/planner", wait_until="domcontentloaded")
    grid = page.locator(".sc-week-grid")
    expect(grid.locator(".sc-plate")).to_have_count(26)
    check_width(page, fit=width >= 768)
    if width == 1440:
        page.locator(".ex-scene-toggle").click()
        theme = page.locator("#exAppearance #fieldTheme")
        theme.locator('input[value="dark"]').check()
        for selector in (".st-plan .sc-pt", ".st-done .sc-pt", ".st-move .sc-pt", ".sc-hr", ".sc-hv"):
            expect(grid.locator(selector).first).to_have_css("color", "rgb(255, 255, 255)")
        expect(grid.locator(".st-move .sc-pt").first).to_have_css("text-decoration-line", "line-through")
        theme.locator('input[value="light"]').check()
        expect(grid.locator(".sc-pt").first).not_to_have_css("color", "rgb(255, 255, 255)")
        page.locator(".ex-scene-toggle").click()
    assert visible_start(page,"2026-11-16-960") and visible_start(page,"2026-11-16-1200")
    assert not visible_start(page,"2026-11-16-480")
    head = grid.locator(".sc-gday")
    copy = head.nth(0).locator('[data-dact="copy"]')
    paste = head.nth(6).locator('[data-dact="paste"]')
    expect(copy.locator("svg")).to_be_visible()
    expect(copy).to_have_text("")
    expect(paste.locator("svg")).to_be_visible()
    expect(paste).to_have_text("")
    expect(copy).to_have_accessible_name("Скопировать день (6 занятий)")
    expect(head.nth(6).locator('[data-dact="copy"]')).to_be_disabled()
    expect(paste).to_be_disabled()
    if os.getenv("MATHH_SCREENSHOTS") and width >= 1024:
        page.evaluate("document.fonts.ready")
        page.screenshot(path=str(Path(os.environ["MATHH_SCREENSHOTS"])/f"planer-{width}.png"))
    wrap = page.locator(".sc-gwrap")
    wrap.evaluate("el=>el.scrollTop=70")
    copy.click()
    expect(paste).to_be_enabled()
    assert abs(wrap.evaluate("el=>el.scrollTop")-70)<=1
    paste.click()
    expect(grid.locator('.sc-col').nth(6).locator('.sc-plate')).to_have_count(6)
    assert sum(lesson["day"]=="2026-11-22" for lesson in fixture.db()["lessons"])==6
    if width == 1440:
        page.locator("#scHost").get_by_role("link", name="К расписанию", exact=False).click()
        page.get_by_role("link", name="Полное расписание", exact=True).click()
        expect(grid).to_be_visible()
        assert visible_start(page,"2026-11-16-1200")
        check_zoom(page)
    page.locator("#scNext").click()
    expect(grid.locator(".sc-plate")).to_have_count(10)
    assert visible_start(page,"2026-11-23-480")
    assert not visible_start(page,"2026-11-24-1200")
    page.locator("#scNext").click()
    expect(grid.locator(".sc-plate")).to_have_count(0)
    assert wrap.evaluate("el=>el.scrollTop")==0
    if width == 1440:
        # Неделя успела загрузиться пустой в локальной копии, но уже заполнена в облаке.
        page.evaluate("""owner=>{
          const key='cabinet:schedule:cache:'+owner, cache=JSON.parse(localStorage.getItem(key));
          cache.weeks['2026-11-16']={lessons:[],totals:{},at:Date.now()};
          localStorage.setItem(key,JSON.stringify(cache));
          window.scrollTo(0,0);
          location.hash='/planner/2026-11-16';
        }""",user["id"])
        expect(grid.locator(".sc-plate")).to_have_count(32)
        assert visible_start(page,"2026-11-16-1200")
    ctx.close()


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        browser = getattr(pw, os.getenv("MATHH_BROWSER", "chromium")).launch()
        for width in (1440, 1024, 768, 390):
            visit(browser, base, width)
        browser.close()
    print("готово")
