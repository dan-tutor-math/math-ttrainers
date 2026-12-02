"""Два размера экрана, реальный интерфейс и облачная заглушка с разделением аккаунтов."""
from contextlib import nullcontext
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
import test_prompt_cabinet_schedule as fixture
from test_prompt_home_sign_in import site


def seed():
    db = fixture.fresh_db()
    owner = fixture.TEACHER["id"]
    db["students"][0].update(grade="9", exam="oge", boards=["board-01"], account_email="learner@example.test")
    db["students"].extend(fixture.st_row(f"extra-{i}", f"Ученик {i}") for i in range(45))
    db.update(boards=[dict(id=f"board-{i:02}", title=f"Доска {i:02}", owner=owner) for i in range(42)],
              student_rates=[dict(owner=owner, student_id="st-masha", price=1200, per_week=2, valid_from="2025-01-01")],
              lessons=[dict(id="lesson-1", owner=owner, day="2026-11-18", start_min=960, dur_min=60, format="single", title="Квадратичная функция", board_id="board-02")],
              lesson_students=[dict(id="part-1", owner=owner, lesson_id="lesson-1", student_id="st-masha", pos=0, status="plan")],
              day_totals=[dict(owner=owner,day="2026-11-17",amount=4321)],
              teacher_settings=[dict(owner=owner, settings={"studentCats":[dict(id="mine", name="Мой экзамен", kind="exam", v="oge", members=[])]},updated_at="v1")])
    fixture.STATE["db"] = json.dumps(db)


def visit(browser, base, width):
    seed()
    ctx = fixture.new_context(browser, viewport={"width":width, "height":820})
    if base.startswith("https:"):
        ctx.route(base + "/**", lambda r: r.continue_())
    # WebKit прерывает fetch заглушки при закрытии документа. Храним таблицы теста в браузере,
    # чтобы переход на доску и обратно проверялся с тем же сохранённым набором записей.
    key="__test_cabinet_db"
    fake=fixture.FAKE_SB_JS.replace("return await (await fetch(DB_URL)).json();",
                                    "return JSON.parse(localStorage.getItem('__test_cabinet_db'));")
    fake=fake.replace("await fetch(DB_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(db) });",
                      "localStorage.setItem('__test_cabinet_db', JSON.stringify(db));")
    fake=fake.replace("order(c, o){","range(first,last){ this.bounds=[first,last+1]; return this; } order(c, o){")
    fake=fake.replace("if (this.one){","if (this.bounds) out=out.slice(...this.bounds); if (this.one){")
    ctx.add_init_script("if (!localStorage.getItem('%s')) localStorage.setItem('%s',%s);" %
                        (key,key,json.dumps(fixture.STATE["db"])))
    ctx.route("**/supabase-js.umd.js",lambda r:r.fulfill(content_type="application/javascript",body=fake))
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/index.html",wait_until="domcontentloaded")
    new = page.get_by_role("link", name="Экспериментальный кабинет", exact=True)
    expect(new).to_be_visible()
    assert new.evaluate("a=>a.previousElementSibling.matches('.cabinet-toggle') && a.querySelector('small').innerText==='new'")
    new.click()
    expect(page.locator("#scrAuth")).to_be_visible()
    user = {"id":fixture.TEACHER["id"], "email":"fixture@example.test","app_metadata":{"mathh_role":"student"}}
    def session():
        page.evaluate("u=>localStorage.setItem('__fakesb_session',JSON.stringify({user:u}))",user)
        page.reload(wait_until="domcontentloaded")
    session()
    expect(page.get_by_text("Для этого раздела нужен аккаунт преподавателя.")).to_be_visible()
    user["app_metadata"]["mathh_role"]="teacher"
    page.evaluate("""id=>{
        sessionStorage.setItem('mathh:theme-profile:v1:view:home:'+id,JSON.stringify({mode:'dark',accent:{id:'rus',color:'#c2405f'}}));
        sessionStorage.setItem('mathh:theme-profile:v1:view:cabinet:'+id,JSON.stringify({mode:'light',accent:{id:'inf',color:'#1592a5'}}));
        localStorage.setItem('mathh:experimental-landscape:transparency','53');
    }""",user["id"])
    session()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn.webp")
    assert page.evaluate("document.documentElement.style.getPropertyValue('--home-glass-transparency')")=="0.53"
    nav=page.locator(".ex-head")
    root=page.locator("#expView")
    expect(root.get_by_text("Маша Иванова").first).to_be_visible()
    def screenshot(view):
        dest=os.getenv("MATHH_SCREENSHOTS")
        if dest:
            page.evaluate("window.scrollTo(0,0)")
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(Path(dest) / f"{view}-{width}.png"), animations="disabled")
    tools=nav.locator(".ex-account")
    options=tools.get_by_role("button",name="Общие настройки")
    role=tools.get_by_role("button",name="Преподаватель")
    menu=nav.locator("#exPopover")
    expect(tools.get_by_role("button")).to_have_count(2)
    expect(nav.get_by_role("link",name="Оплаты")).to_have_count(0)
    options.click()
    expect(menu.get_by_role("link",name="Оплаты")).to_have_attribute("href","#/payments")
    options.click()
    expect(menu).to_be_hidden()
    options.click()
    role.click()
    expect(menu.get_by_text("fixture@example.test")).to_be_visible()
    page.keyboard.press("Escape")
    expect(role).to_be_focused()
    expect(menu).to_be_hidden()
    options.click()
    root.get_by_role("heading",name="Сегодня",exact=True).click()
    expect(menu).to_be_hidden()
    options.click()
    menu.get_by_role("button",name="Оформление").click()
    appearance=page.locator("#exAppearance")
    scene=page.locator(".ex-scene-toggle")
    expect(scene).to_have_text(re.compile("Осенний лес"))
    assert abs(scene.bounding_box()["x"]+scene.bounding_box()["width"]-tools.bounding_box()["x"]-tools.bounding_box()["width"])<2
    expect(appearance.locator("#homeGlassSlider")).to_have_value("53")
    # Дневной кадр использует тёмный цвет действий, вечерний — светлый из макета.
    appearance.locator('#fieldTheme input[value=light]').check()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn-day.webp")
    expect(root.locator(".ex-primary")).to_have_css("background-color","rgb(73, 35, 51)")
    appearance.locator('#fieldTheme input[value=dark]').check()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn.webp")

    scene.click()
    expect(appearance).to_be_hidden()
    scene.click()
    page.keyboard.press("Escape")
    expect(appearance).to_be_hidden()
    expect(scene).to_be_focused()
    expect(root.locator(".ex-dashboard .ex-glass")).to_have_count(4)
    expect(root.locator(".ex-agenda-row")).to_have_attribute("aria-pressed","true")
    expect(root.locator(".ex-hero")).to_contain_text("Квадратичная функция")
    root.locator("input[type=date]").fill("2026-11-17")
    expect(root.locator(".ex-day-totals")).to_contain_text(re.compile(r"4\s?321"))
    root.get_by_role("link",name="Сегодня",exact=True).click()
    expect(root.locator(".ex-hero-art")).to_be_visible()
    screenshot("today")
    board=root.get_by_role("link",name="Открыть доску")
    expect(board).to_have_attribute("href","boards.html#board=board-02")
    board.click()
    page.wait_for_url("**/boards.html#board=board-02")
    page.go_back(wait_until="domcontentloaded")
    expect(root.get_by_role("heading",name="Сегодня",exact=True)).to_be_visible()
    expect(root.locator(".ex-recent")).to_contain_text("Доска 02")
    nav.get_by_text("Ученики",exact=True).click()
    expect(root.locator("#exRoster button")).to_have_count(47)
    expect(root.locator(".ex-month")).to_be_visible()
    # После возврата с доски записи иногда появляются раньше, чем браузер декодирует пейзаж.
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn.webp",timeout=15000)
    expect(root.locator(".ex-main")).to_have_css("--ex-tint","44 30 39")
    screenshot("students")
    panel=root.locator(".ex-main")
    def geometry():
        return panel.evaluate("el=>[el.offsetHeight,el.clientWidth,el.parentElement.scrollWidth,document.documentElement.scrollWidth]")
    before=geometry()
    assert root.locator("#exRoster").evaluate("el=>el.scrollHeight>el.clientHeight && (el.scrollTop=70)>0")
    root.get_by_role("button",name="Мой экзамен").click()
    expect(root.locator("#exRoster button")).to_have_count(1)
    assert geometry()==before and before[-1] <= width
    expect(root.get_by_text("learner@example.test")).to_be_visible()
    assert "9600" in root.locator(".ex-fees").inner_text().replace(" ","").replace("\xa0","").replace("\u202f","")
    expect(root.get_by_role("link",name="Открыть доску")).to_have_attribute("href","boards.html#board=board-02")
    root.get_by_role("button",name="Добавить сортировку").click()
    editing=page.get_by_role("dialog")
    editing.get_by_label("Название сортировки").fill("Вечер")
    editing.get_by_label("Петя Сидоров",exact=True).check()
    editing.get_by_text("Сохранить",exact=True).click()
    expect(root.locator("[data-category][aria-pressed=true]")).to_have_text("Вечер")
    expect(root.locator("#exRoster button")).to_have_count(1)
    root.get_by_role("button",name="Добавить ученика").click()
    editing.get_by_label("Имя ученика").fill("Новая ученица")
    editing.get_by_text("Сохранить",exact=True).click()
    expect(root.locator("#exRoster button")).to_have_count(2)
    page.reload(wait_until="domcontentloaded")
    root.get_by_role("button",name="Вечер").click()
    expect(root.locator("#exRoster button")).to_have_count(2)
    expect(root.get_by_text("Новая ученица",exact=True).first).to_be_visible()
    nav.get_by_text("Доски",exact=True).click()
    expect(root.locator("[data-board]")).to_have_count(42)
    root.locator('[data-board="board-40"]').click()
    expect(root.get_by_role("link",name="Открыть доску")).to_have_attribute("href","boards.html#board=board-40")
    root.get_by_role("link",name="Открыть доску").click()
    page.wait_for_url("**/boards.html#board=board-40")
    page.go_back(wait_until="domcontentloaded")
    expect(root.locator('[data-board="board-40"]')).to_have_attribute("aria-pressed","true")
    page.evaluate("""owner=>{
        const startedAt=Date.parse('2026-11-17T14:00:00Z');
        const record={owner,studentId:'st-masha',lessonId:'older-lesson',startedAt,savedAt:startedAt+60000,
                      topics:[{name:'Линейные уравнения'}]};
        const prefix='lessonReports:v1:'+owner+':report:st-masha:';
        localStorage.setItem(prefix+'previous',JSON.stringify(record));
        localStorage.setItem(prefix+'newer',JSON.stringify({...record,startedAt:startedAt+9*86400000,topics:[{name:'Из будущего'}]}));
    }""",user["id"])
    nav.get_by_text("Расписание",exact=True).click()
    rows=root.locator(".ex-slot")
    expect(rows).to_have_count(1)
    root.get_by_role("button",name="День",exact=True).click()
    expect(root.locator(".ex-dayrail button")).to_have_count(7)
    root.locator('[data-day="2026-11-19"]').click()
    expect(rows).to_have_count(0)
    root.get_by_role("link",name="Следующая неделя",exact=True).click()
    expect(root.locator('[data-day="2026-11-26"]')).to_have_attribute("aria-pressed","true")
    root.get_by_role("link",name="Эта неделя").click()
    root.get_by_role("button",name="Неделя",exact=True).click()
    expect(root.locator(".ex-day")).to_have_count(7)
    expect(root.locator(".ex-lesson-details:visible")).to_contain_text("Квадратичная функция")
    expect(root.locator(".ex-lesson-details:visible")).to_contain_text("Линейные уравнения")
    screenshot("schedule")
    rows.first.get_by_label("На полчаса позже").click()
    expect(rows.first.locator("time")).to_have_text("16:30")
    expect(root.locator(".ex-slot.ex-half")).to_have_count(1)
    rows.first.get_by_label("На полчаса раньше").click()
    expect(rows.first.locator("time")).to_have_text("16:00")
    root.locator('[data-add="2026-11-20"]').click()
    dialog=page.get_by_role("dialog")
    dialog.get_by_label("Ученик").select_option("st-petya")
    dialog.get_by_label("Начало").fill("18:30")
    dialog.get_by_text("Добавить занятие",exact=True).click()
    expect(rows).to_have_count(2)
    page.reload(wait_until="domcontentloaded")
    expect(rows.get_by_text("Петя Сидоров",exact=True)).to_be_visible()
    saved=page.evaluate("JSON.parse(localStorage.getItem('__test_cabinet_db')).lessons")
    assert len(saved)==2 and saved[0]["start_min"]==960
    root.get_by_role("link",name="Следующая неделя",exact=True).click()
    expect(root.locator(".ex-slot")).to_have_count(0)
    nav.get_by_text("Материалы").click()
    expect(root.get_by_role("link",name=re.compile("^Работы"))).to_have_attribute("href","works.html")
    nav.get_by_text("Статистика").click()
    expect(page.locator("#tabStats")).to_be_visible()
    assert not errors, errors
    ctx.close()


if __name__=="__main__":
    live=os.getenv("MATHH_BASE")
    with (nullcontext(live) if live else site()) as base, sync_playwright() as pw:
        browser=getattr(pw,os.getenv("MATHH_BROWSER","chromium")).launch()
        for width in (1440,390):
            visit(browser,base,width)
        browser.close()
    print("готово")
