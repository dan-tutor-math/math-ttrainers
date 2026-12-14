"""Два размера экрана, реальный интерфейс и облачная заглушка с разделением аккаунтов."""
from contextlib import nullcontext
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
import test_prompt_cabinet_schedule as fixture
from test_prompt_field_settings import check_scroll_frame
from test_prompt_home_landscape import rgba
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
    db["board_objects"]=[dict(owner=owner,board_id="board-41",obj_id="deck")]
    db["boards"][3]["title"]="Углы и прямые"
    db["boards"][4]["title"]="Окружность"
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
    fake=fake.replace("run(db){", "run(db){ (window.__reads ||= []).push([this.op,this.t]);")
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
    session()
    expect(page.locator(".ex-account").get_by_role("button", name="Аккаунт", exact=True)).to_be_visible()
    user["user_metadata"]={"display_name":"  Даниил   Колесников  "}
    page.evaluate("""id=>{
        sessionStorage.setItem('mathh:theme-profile:v1:view:home:'+id,JSON.stringify({mode:'dark',accent:{id:'rus',color:'#c2405f'}}));
        sessionStorage.setItem('mathh:theme-profile:v1:view:cabinet:'+id,JSON.stringify({mode:'light',accent:{id:'inf',color:'#1592a5'}}));
        localStorage.removeItem('mathh:experimental-cabinet:transparency');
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
    account_button=tools.get_by_role("button",name="Даниил",exact=True)
    expect(account_button).to_be_visible()
    expect(account_button).to_have_text("Даниил")
    if os.getenv("MATHH_SCREENSHOTS"):
        nav.screenshot(path=str(Path(os.environ["MATHH_SCREENSHOTS"]) / f"account-{width}.png"))
    menu=nav.locator("#exPopover")
    expect(tools.get_by_role("button")).to_have_count(2)
    expect(nav.get_by_role("link",name="Оплаты")).to_have_count(0)
    options.click()
    expect(menu.get_by_role("link",name="Оплаты")).to_have_count(0)
    options.click()
    expect(menu).to_be_hidden()
    options.click()
    account_button.click()
    expect(menu.get_by_text("fixture@example.test")).to_be_visible()
    page.keyboard.press("Escape")
    expect(account_button).to_be_focused()
    expect(menu).to_be_hidden()
    options.click()
    page.mouse.click(3,menu.bounding_box()["y"]+15)
    expect(menu).to_be_hidden()
    options.click()
    menu.get_by_role("button",name="Оформление").click()
    appearance=page.locator("#exAppearance")
    scene=page.locator(".ex-scene-toggle")
    expect(scene).to_have_text(re.compile("Осенний лес"))
    assert abs(scene.bounding_box()["x"]+scene.bounding_box()["width"]-tools.bounding_box()["x"]-tools.bounding_box()["width"])<2
    expect(appearance.locator("#homeGlassSlider")).to_have_value("53")
    slider=appearance.locator("#homeGlassSlider")
    blur = appearance.get_by_role("slider", name="Размытие фона")
    expect(blur).to_have_value("0")
    blur.press("End")
    expect(blur).to_have_value("12")
    blur.fill("3")
    expect(appearance.locator('output[for=homeSceneBlur]')).to_have_text("3 px")
    photo = page.locator("#homeSceneBackdrop img")
    expect(photo).to_have_css("filter", "blur(3px)")
    expect(root).to_have_css("filter", "none")
    expect(slider).to_have_value("53")
    scroller = appearance.locator(".field-settings-scroll")
    viewport = page.viewport_size
    page.set_viewport_size({"width":width,"height":600})
    check_scroll_frame(scroller)
    scroller.get_by_role("radio").last.focus()
    assert scroller.evaluate("el => el.scrollTop > 0")
    page.keyboard.press("Escape")
    scene.click()
    assert scroller.evaluate("el => el.scrollTop") == 0
    page.set_viewport_size(viewport)
    bars = nav.locator(".ex-bar")
    expect(bars).to_have_count(2)
    def check_today_glass(blur_px):
        for panel in [appearance, *bars.all(), *root.locator(".ex-dashboard .ex-glass").all()]:
            assert rgba(panel)[3] == 0
            expect(panel).to_have_css("background-image","none")
            blur = panel.evaluate("el => getComputedStyle(el).backdropFilter")
            value = re.fullmatch(r"blur\(([\d.]+)px\)", blur)
            assert value and abs(float(value[1]) - blur_px) < .01, blur
    tinted = appearance.get_by_role("radio", name="Тонированное", exact=True)
    clear = appearance.get_by_role("radio", name="Бесцветное", exact=True)
    expect(tinted).to_be_checked()
    expect(appearance.get_by_role("button", name="Вернуть Полярную тему")).to_have_count(0)
    assert rgba(appearance) == rgba(bars.first)
    assert rgba(bars.first)[3] > 0
    clear.check()
    slider.press("Home")
    check_today_glass(34)
    slider.fill("29")
    check_today_glass(24.72)
    assert page.evaluate("localStorage.getItem('mathh:experimental-landscape:transparency')")=="53"
    home=ctx.new_page()
    home.goto(base+"/index.html",wait_until="domcontentloaded")
    expect(home.locator("html")).to_have_css("--home-glass-transparency","0.53")
    home.locator("#lgMenuToggle").click()
    home.locator("#menuFieldSettings").click()
    expect(home.get_by_role("slider", name="Размытие фона")).to_have_count(0)
    home.keyboard.press("Escape")
    home.locator("#homeLandscapeToggle").click()
    home.locator("#menuFieldSettings").click()
    home_blur = home.get_by_role("slider", name="Размытие фона")
    expect(home_blur).to_have_value("3")
    home_blur.press("ArrowRight")
    expect(blur).to_have_value("4")
    home.reload()
    expect(home.locator("#homeSceneBackdrop img")).to_be_visible()
    expect(home.locator("#homeSceneBackdrop img")).to_have_css("filter", "blur(4px)")
    blur.press("Home")
    expect(photo).to_have_css("filter", "blur(0px)")
    home.evaluate("localStorage.setItem('mathh:experimental-landscape:transparency','41')")
    expect(slider).to_have_value("29")
    home.close()
    slider.press("End")
    expect(slider).to_have_attribute("aria-valuetext","85%")
    expect(appearance.locator(".home-glass-control output")).to_have_text("85%")
    check_today_glass(6.8)
    expect(slider).to_have_css("color-scheme","dark")
    page.reload(wait_until="domcontentloaded")
    scene.click()
    expect(slider).to_have_value("85")
    expect(clear).to_be_checked()
    assert page.evaluate("localStorage.getItem('mathh:experimental-landscape:transparency')")=="41"
    # Дневной кадр использует тёмный цвет действий, вечерний — светлый из макета.
    appearance.locator('#fieldTheme input[value=light]').check()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn-day.webp")
    check_today_glass(6.8)
    expect(clear).to_be_hidden()
    expect(slider).to_have_css("color-scheme","light")
    slider.fill("53")
    expect(root.locator(".ex-primary")).to_have_css("background-color","rgb(73, 35, 51)")
    check_today_glass(17.04)
    for selector in (".ex-card-head h2",".ex-hero h2",".ex-agenda-row time",".ex-hero-meta",".ex-card-head a"):
        expect(root.locator(selector).first).to_have_css("color","rgb(244, 227, 233)")
    scene.click()
    root.get_by_role("button",name="Выбрать дату",exact=True).click()
    light_calendar=page.get_by_role("dialog",name="Выбрать дату")
    expect(light_calendar.locator('[aria-pressed=true]')).to_have_css("background-color","rgb(73, 35, 51)")
    page.keyboard.press("Escape")
    scene.click()
    appearance.locator('#fieldTheme input[value=dark]').check()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn.webp")

    expect(clear).to_be_checked()
    tinted.check()
    expect(slider).to_have_value("53")
    assert rgba(bars.first) == rgba(root.locator(".ex-hero"))
    assert rgba(bars.first)[3] > 0
    expect(root.locator(".ex-hero h2")).to_have_css("color","rgb(244, 248, 252)")
    scene.click()
    expect(appearance).to_be_hidden()
    scene.click()
    page.keyboard.press("Escape")
    expect(appearance).to_be_hidden()
    expect(scene).to_be_focused()
    expect(root.locator(".ex-dashboard .ex-glass")).to_have_count(4)
    expect(root.locator(".ex-agenda-row")).to_have_attribute("aria-pressed","true")
    expect(root.locator(".ex-hero")).to_contain_text("Квадратичная функция")
    title=root.locator(".day-title-toggle")
    calendar_button=root.get_by_role("button",name="Выбрать дату",exact=True)
    calendar=page.get_by_role("dialog",name="Выбрать дату")
    expect(title).to_have_text("Среда, 18 ноября")
    def gap():
        return page.evaluate("document.querySelector('.ex-hero').getBoundingClientRect().top-document.querySelector('.ex-head').getBoundingClientRect().bottom")
    # Замеры прежней версии при высоте окна 820 px.
    old_gap={390:98.64,1440:116.03}
    if width in old_gap: assert abs(gap()-old_gap[width])<1,(width,gap())
    original=gap()
    title.click()
    expect(title).to_have_text("Осталось 1 занятие")
    expect(calendar_button).to_contain_text("Среда, 18 ноября")
    assert abs(gap()-original)<1
    screenshot("today-summary")
    title.press("Enter")
    expect(title).to_have_text("Среда, 18 ноября")
    calendar_button.click()
    expect(calendar).to_be_visible()
    expect(calendar.locator("[aria-pressed=true]")).to_be_focused()
    screenshot("today-calendar")
    calendar.get_by_label("Следующий месяц").click()
    calendar.locator('[data-day="2026-12-03"]').click()
    expect(title).to_have_text("Четверг, 3 декабря")
    title.click()
    expect(title).to_have_text("Осталось 0 занятий")
    calendar_button.click()
    calendar.get_by_label("Предыдущий месяц").click()
    calendar.locator('[data-day="2026-11-17"]').click()
    expect(title).to_have_text("Вторник, 17 ноября")
    expect(root.locator(".ex-day-totals")).to_contain_text(re.compile(r"4\s?321"))
    calendar_button.click()
    page.keyboard.press("Escape")
    expect(calendar_button).to_be_focused()
    calendar_button.click()
    calendar.get_by_role("button",name="Сегодня",exact=True).click()
    expect(root.locator(".ex-hero-art")).to_be_visible()
    expect(root.locator(".ex-hero-art svg")).to_have_attribute("data-school-art", "Квадратичная функция и парабола")
    screenshot("today")
    board=root.get_by_role("link",name="Открыть доску")
    expect(board).to_have_attribute("href","boards.html#board=board-02")
    board.click()
    page.wait_for_url("**/boards.html#board=board-02")
    page.go_back(wait_until="domcontentloaded")
    expect(root.get_by_role("heading",name="Среда, 18 ноября",exact=True)).to_be_visible()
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
    page.evaluate("""() => new Promise(resolve=>{
      const req=indexedDB.open('ogeBoardsDB',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('state');
      req.onsuccess=()=>{const db=req.result, tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
        store.put({__v:2,folders:[{id:'geo',name:'Геометрия'}],boards:[{id:'local-03',cloudBoardId:'board-03',folderId:'geo',
          lastOpenedAt:Date.now()-2000},{id:'private',cloudBoardId:'hidden-other-owner',name:'Чужая доска',folderId:'secret'}]},'db');
        store.put({},'boarddata:local-03');tx.oncomplete=()=>{db.close();resolve();};};
    })""")
    page.evaluate("CabinetExperiment.invalidate()")
    nav.get_by_text("Доски",exact=True).click()
    expect(root.locator("[data-board]")).to_have_count(40)
    expect(root.locator("[data-board]").first).to_have_attribute("data-board","board-02")
    expect(root.locator("[data-board]").first).to_contain_text("Маша Иванова · 9 класс")
    # Заголовок строки расписания ещё не является планом курса или изученной темой.
    expect(root.locator("[data-board]").first.locator(".cb-copy small,[data-school-art]")).to_have_count(0)
    expect(root.locator(".cb-side")).to_contain_text("Углы и прямые")
    screenshot("boards")
    root.locator('[data-report="board-02"]').click()
    expect(root.locator(".cb-inline" if width<920 else ".cb-side")).to_contain_text("Сохранённых отчётов пока нет")
    root.get_by_label("Закрыть отчёт").click()
    root.get_by_role("button",name="Геометрия",exact=True).click()
    expect(root.locator("[data-board]")).to_have_count(1)
    root.get_by_role("button",name="Презентации Бета").click()
    expect(root.locator("[data-board]")).to_have_attribute("data-board","board-41")
    root.get_by_role("button",name="Все доски и презентации").click()
    search=root.get_by_role("searchbox",name="Поиск по названию")
    search.fill("Углы")
    expect(root.locator("[data-board]")).to_have_attribute("data-board","board-03")
    search.fill("")
    sorter=root.get_by_label("Сортировка досок")
    sorter.select_option("my")
    first=root.locator("[data-board]").first.get_attribute("data-board")
    root.get_by_role("button",name=re.compile("^Ниже —")).first.click()
    expect(root.locator("[data-board]").nth(1)).to_have_attribute("data-board",first)
    sorter.select_option("schedule")
    search.fill("Доска 40")
    root.locator('[data-board="board-40"]').click()
    page.wait_for_url("**/boards.html#board=board-40")
    page.go_back(wait_until="domcontentloaded")
    expect(search).to_have_value("Доска 40")
    expect(root.locator(".cb-side [href$='board-40']")).to_have_count(1)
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
    expect(root.locator(".ex-period h1")).to_have_text("16 — 22 ноября")
    expect(root.locator(".ex-day > header time,[data-shift]")).to_have_count(0)
    rail=root.locator(".ex-dayrail button").first
    expect(rail).to_have_css("border-top-color","rgba(0, 0, 0, 0)")
    expect(rail.locator("small")).to_have_css("font-size","11px")
    expect(rail.locator("b")).to_have_css("font-size","20px")
    expect(rail.locator("b")).to_have_css("font-weight","550")
    expect(root.locator(".ex-scheduled-row")).to_contain_text("Квадратичная функция · 9 класс")
    screenshot("schedule-day")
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
    expect(root.locator("[data-shift],.ex-day > header time")).to_have_count(0)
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
    # Отдельная неделя со всеми состояниями и прогнозом по шаблону.
    page.evaluate("""owner=>{
      const db=JSON.parse(localStorage.getItem('__test_cabinet_db'));
      for(const [i,day,status] of [[1,'2026-11-16','done'],[2,'2026-11-16','skip'],[3,'2026-11-17','done'],[4,'2026-11-17','done'],[5,'2026-11-19','move']]){
        const id='extra-lesson-'+i;
        db.lessons.push({id,owner,day,start_min:500+i*60,dur_min:60});
        db.lesson_students.push({id:'extra-person-'+i,owner,lesson_id:id,student_id:'st-masha',status});
      }
      db.lessons.push({id:'event',owner,day:'2026-11-17',is_event:true});
      db.week_templates=[{id:'active',owner,is_active:true}];
      db.template_slots=[{owner,id:'sat',weekday:6,template_id:'active',start_min:600}];
      localStorage.setItem('__test_cabinet_db',JSON.stringify(db));
    }""",user["id"])
    nav.get_by_text("Сегодня",exact=True).click()
    bars=root.locator(".ex-spark a")
    expect(bars.nth(0)).to_have_attribute("aria-label",re.compile("проведено 1 из 2"))
    expect(bars.nth(1)).to_have_attribute("aria-label",re.compile("проведено 2 из 2"))
    expect(bars.nth(3)).to_have_attribute("aria-label",re.compile("проведено 0 из 1"))
    expect(bars.nth(5)).to_have_attribute("aria-label",re.compile("проведено 0 из 1"))
    assert [bars.nth(i).locator("i").evaluate("el=>el.style.getPropertyValue('--done')") for i in [0,1,3]]==["50%","100%","0%"]
    expect(root.locator(".ex-summary strong")).to_have_text("3")
    screenshot("week")
    nav.get_by_text("Доски",exact=True).click()
    expect(root.locator("[data-board]").first).to_be_visible()
    root.locator('[data-report="board-01"]').click()
    report=root.locator(".cb-inline" if width<920 else ".cb-side")
    expect(report).to_contain_text("Линейные уравнения")
    expect(report).not_to_contain_text("Из будущего")
    expect(root.locator('[data-board="board-01"] .cb-art svg')).to_have_attribute("data-school-art", "Линейные уравнения")
    nav.get_by_text("Ученики",exact=True).click()
    expect(root.locator(".ex-fees")).to_be_visible()
    nav.get_by_text("Расписание",exact=True).click()
    expect(root.locator(".ex-day").first).to_be_visible()
    page.evaluate("window.__reads=[]")
    for section,selector in [("Сегодня",".ex-summary"),("Доски",".cb-grid"),("Ученики",".ex-fees"),("Расписание",".ex-day")]:
        nav.get_by_text(section,exact=True).click()
        expect(root.locator(selector).first).to_be_visible()
    assert page.evaluate("window.__reads.filter(r=>r[0]==='select')")==[],page.evaluate("window.__reads")
    # Отложенный ответ предыдущей вкладки не меняет текущий экран. Сбой чтения можно повторить.
    page.evaluate("""() => {
      CabinetExperiment.invalidate();
      window.loadBoardsNormally=CabinetBoardCatalog.load;
      CabinetBoardCatalog.load=()=>new Promise(resolve=>{window.finishOldBoards=()=>resolve([]);});
    }""")
    nav.get_by_text("Доски",exact=True).click()
    page.wait_for_function("typeof window.finishOldBoards==='function'")
    nav.get_by_text("Сегодня",exact=True).click()
    expect(root.locator(".ex-summary")).to_be_visible()
    page.evaluate("window.finishOldBoards()")
    expect(root.locator(".ex-summary")).to_be_visible()
    page.evaluate("""() => {
      CabinetExperiment.invalidate();
      CabinetBoardCatalog.load=async()=>{throw new Error('Временный сбой чтения');};
    }""")
    nav.get_by_text("Доски",exact=True).click()
    expect(root.get_by_text("Временный сбой чтения")).to_be_visible()
    page.evaluate("CabinetBoardCatalog.load=window.loadBoardsNormally; void 0")
    root.get_by_role("button",name="Повторить").click()
    expect(root.locator(".cb-grid")).to_be_visible()
    check_topic_drawings(page, root, nav, user["id"])
    check_schedule_day(page, root, user["id"], width)
    check_week_scroll(page, root, user["id"], width)
    check_day_glass(page, root, user["id"], width)
    check_day_navigation(page, root, user["id"], width)
    check_board_glass(page, root, width)
    assert not errors, errors
    ctx.close()


def check_week_scroll(page, root, owner, width):
    page.evaluate("""owner => {
      const db = JSON.parse(localStorage.getItem('__test_cabinet_db'));
      const dates = ['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06'];
      for (const day of dates) {
        for (let i=0; i<6; i++) {
          const id = 'weekly-' + day + '-' + i;
          db.lessons.push({id,owner,day,start_min:750+60*i,dur_min:60});
          db.lesson_students.push({id:'person-'+id,owner,lesson_id:id,student_id:db.students[i].id,status:'plan'});
        }
      }
      localStorage.setItem('__test_cabinet_db', JSON.stringify(db));
      CabinetExperiment.invalidate();
      location.hash = '/schedule/2026-12-03';
    }""",owner)
    root.get_by_role("button", name="Неделя", exact=True).click()
    listing = root.locator('.ex-schedule-list[data-mode="week"]')
    last = listing.locator('[data-lesson="weekly-2026-12-06-5"]')
    expect(last).to_have_count(1)
    page.evaluate("window.scrollTo(0,0)")
    panel = root.locator(".ex-main")
    switch = root.locator(".ex-week")
    def frame():
        return [page.evaluate("window.scrollY"), panel.bounding_box(), switch.bounding_box()]
    before = frame()
    bottom_gap = page.viewport_size["height"] - before[1]["y"] - before[1]["height"]
    assert 0 <= bottom_gap < 140, bottom_gap
    assert listing.evaluate("el => el.scrollHeight > 2 * el.clientHeight")
    if width > 740:
        listing.hover()
        page.mouse.wheel(0, 480)
        page.wait_for_function("document.querySelector('.ex-schedule-list').scrollTop > 100")
    last.focus()
    expect(last).to_be_in_viewport()
    assert frame() == before
    offset = listing.evaluate("el => el.scrollTop")
    last.click()
    expect(last).to_have_attribute("aria-pressed","true")
    assert abs(listing.evaluate("el => el.scrollTop") - offset) <= 1
    assert frame() == before
    folder = os.getenv("MATHH_SCREENSHOTS")
    if folder:
        page.screenshot(path=str(Path(folder)/f"Прокрутка недели-{width}.png"),animations="disabled")


def check_day_glass(page, root, owner, width):
    day = "2026-12-10"
    page.evaluate("""([owner,day]) => {
      const db = JSON.parse(localStorage.getItem('__test_cabinet_db'));
      const names = ['Анна','Михаил','Алина','Софья','Марк','Егор','Ирина','Вера','Лев','Ольга','Виктор','Елена'];
      const topics = ['Линейные уравнения','Пропорции','Площади фигур','Степени','Задачи на движение','Графики функций'];
      names.forEach((name,i)=>{
        const student_id='daylight-student-'+i, id='daylight-lesson-'+i;
        db.students.push({owner,id:student_id,name,boards:[],grade:String(7+i%3)});
        db.lessons.push({owner,id,day,start_min:540+i*60,dur_min:60,title:topics[i%topics.length]});
        db.lesson_students.push({owner,id:'person-'+id,lesson_id:id,student_id,status:i<2?'done':'plan'});
      });
      db.payments.push({owner,id:'daylight-pack',student_id:'daylight-student-2',kind:'pack',burn:'count',
        amount:16000,lessons:8,adjust:3,paid_on:'2026-11-01',start_on:'2026-11-01'});
      localStorage.setItem('__test_cabinet_db', JSON.stringify(db));
      CabinetExperiment.invalidate();
      location.hash='/schedule/'+day;
    }""",[owner,day])
    root.get_by_role("button", name="День", exact=True).click()
    listing = root.locator('.ex-schedule-list[data-mode="day"]')
    lessons = listing.locator('.ex-scheduled-row')
    expect(lessons).to_have_count(12)
    page.evaluate("window.scrollTo(0,0)")
    def frame():
        return [page.evaluate("window.scrollY"), root.locator(".ex-main").bounding_box(), root.locator(".ex-dayrail").bounding_box()]
    before = frame()
    assert listing.evaluate("el => el.scrollHeight > el.clientHeight")
    lessons.last.focus()
    expect(lessons.last).to_be_in_viewport()
    assert frame() == before
    lessons.last.click()
    expect(lessons.last).to_have_attribute("aria-pressed","true")
    assert listing.evaluate("el => el.scrollTop > 0") and frame() == before
    root.locator('[data-day="2026-12-11"]').click()
    expect(lessons).to_have_count(0)
    root.locator('[data-day="'+day+'"]').click()
    expect(lessons).to_have_count(12)
    assert listing.evaluate("el => el.scrollTop") == 0
    lessons.nth(2).click()
    listing.evaluate("el => el.scrollTop=0")
    expect(root.locator('.ex-packs:visible').get_by_role('progressbar')).to_have_attribute("max","8")
    scene = page.locator('.ex-scene-toggle')
    appearance = page.locator('#exAppearance')
    scene.click()
    appearance.locator('#fieldTheme input[value=light]').check()
    appearance.locator('#homeGlassSlider').fill("80")
    palettes = [('Полярная','winter'),('Лагуна','lagoon'),('Терракота','canyon'),
                ('Багряная','autumn'),('Луговая','river'),('Сумерки','heather')]
    colors = set()
    for label,photo in palettes:
        appearance.get_by_role("radio",name=label,exact=True).check()
        expect(page.locator('#homeSceneBackdrop img')).to_have_attribute("src",f"landscape-{photo}-day.webp")
        scene.click()
        page.mouse.move(1,1)
        page.evaluate("window.scrollTo(0,0)")
        name = lessons.first.locator('strong')
        fill = tuple(rgba(name,'color')[:3])
        colors.add(fill)
        time = lessons.first.locator('time')
        for sample in (name,time,lessons.first.locator('small').first,page.locator('.ex-bar nav a').first,
                       root.locator('.ex-week-links .ex-button').first):
            ink = rgba(sample,'color')[:3]
            # Светлые буквы на фото сохраняют лёгкий оттенок своей палитры.
            assert min(ink)>=203 and 5<=max(ink)-min(ink)<=38, (label,ink)
        assert max(rgba(scene,'color')[:3])<100
        assert rgba(name,'color') == rgba(root.locator('.ex-packs:visible strong').first,'color')
        heading = root.locator('.ex-period h1')
        tint = rgba(heading,'color')[:3]
        assert min(tint)>200 and 5<=max(tint)-min(tint)<=35, (label,tint)
        for sample in (name,heading,time,page.locator('.ex-bar nav a').first):
            expect(sample).to_have_css('text-shadow','none')
            expect(sample).to_have_css('-webkit-text-stroke-width','0px')
        expect(page.locator('html')).to_have_css('--home-glass-transparency','0.8')
        folder = os.getenv('MATHH_PALETTE_SCREENSHOTS')
        if folder and width>740:
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(Path(folder)/f'{label}.png'),animations="disabled")
        scene.click()
    assert len(colors)==6
    packs = root.locator('.ex-packs:visible')
    for selector,weight in [('strong','610'),('dt','580'),('dd','650')]:
        expect(packs.locator(selector).first).to_have_css('font-weight',weight)
    expect(name).to_have_css('font-weight','650')
    appearance.locator('#homeGlassSlider').fill("74")
    expect(page.locator('html')).not_to_have_attribute('data-clear-glass','')
    expect(name).to_have_css('font-weight','650')
    appearance.locator('#fieldTheme input[value=dark]').check()
    expect(name).to_have_css('font-weight','580')
    expect(packs.locator('strong').first).to_have_css('font-weight','550')
    page.keyboard.press('Escape')

    page.locator('.ex-head').get_by_role('link', name='Сегодня', exact=True).click()
    recent = root.locator('.ex-recent a > span').first
    expect(recent).to_have_css('font-weight','400')
    expect(recent.locator('small')).to_have_css('font-weight','400')
    scene.click()
    appearance.locator('#fieldTheme input[value=light]').check()
    page.keyboard.press('Escape')
    expect(recent).to_have_css('font-weight','490')
    expect(recent.locator('small')).to_have_css('font-weight','465')


def check_day_navigation(page, root, owner, width):
    monday,tuesday="2026-12-07","2026-12-08"
    page.evaluate("""([owner,monday,tuesday])=>{
      const db=JSON.parse(localStorage.getItem('__test_cabinet_db'));
      for(const [day,id,sid] of [[monday,'nav-monday','st-masha'],[tuesday,'nav-tuesday','extra-7']]){
        db.lessons.push({owner,id,day,start_min:900,dur_min:60});
        db.lesson_students.push({owner,id:'part-'+id,lesson_id:id,student_id:sid,status:'plan'});
      }
      localStorage.setItem('__test_cabinet_db',JSON.stringify(db));
      window.navRange=ScheduleCloud.listRange;
      window.navStudent=Payments.loadStudent;
      window.navRangeReads=0;
      ScheduleCloud.listRange=(...args)=>{
        window.navRangeReads++;
        return navRange(...args);
      };
      Payments.loadStudent=(student,...args)=>student.id==='extra-7'
        ? new Promise(resolve=>{window.finishNavStudent=()=>resolve(navStudent(student,...args));})
        : navStudent(student,...args);
      CabinetExperiment.invalidate();
      location.hash='/schedule/'+monday+'/day';
    }""",[owner,monday,tuesday])
    rail=root.locator(".ex-dayrail")
    listing=root.locator(".ex-schedule-list")
    expect(listing.locator('[data-lesson="nav-monday"]')).to_be_visible()
    page.evaluate("""()=>{
      window.railBefore=document.querySelector('.ex-dayrail');
      window.weekBefore=document.querySelector('.ex-weeknav');
      window.daySliderMoved=false;
      railBefore.addEventListener('transitionrun',e=>{
        if(e.pseudoElement==='::before' && e.propertyName==='transform') window.daySliderMoved=true;
      },{once:true});
    }""")
    reads=page.evaluate("navRangeReads")
    next_day=rail.locator('[data-day="'+tuesday+'"]')
    next_day.click()
    expect(next_day).to_have_attribute("aria-pressed","true")
    expect(listing.locator('[data-lesson="nav-tuesday"]')).to_be_visible()
    assert page.evaluate("""navRangeReads===%d && railBefore===document.querySelector('.ex-dayrail') &&
      weekBefore===document.querySelector('.ex-weeknav')""" % reads)
    page.wait_for_function("daySliderMoved")
    inspector=root.locator(".ex-day-inspector .ex-packs")
    expect(inspector.locator(".ex-schedule-skeleton")).to_be_visible()
    expect(root.locator(".ex-schedule-skeleton")).to_have_count(1)
    page.evaluate("finishNavStudent()")
    expect(inspector.locator(".ex-schedule-skeleton")).to_have_count(0)
    page.go_back()
    expect(listing.locator('[data-lesson="nav-monday"]')).to_be_visible()
    assert page.evaluate("railBefore===document.querySelector('.ex-dayrail')")
    page.emulate_media(reduced_motion="reduce")
    assert rail.evaluate("el=>getComputedStyle(el,'::before').transitionDuration")=="0s"
    page.emulate_media(reduced_motion="no-preference")

    prev_week=root.get_by_role("link",name="Предыдущая неделя")
    next_week=root.get_by_role("link",name="Следующая неделя")
    return_week=root.get_by_role("link",name="Эта неделя")
    def arrows():
        return [(b["x"],b["y"]) for b in (prev_week.bounding_box(),next_week.bounding_box())]
    page.evaluate("window.scrollTo(0,0)")
    before=arrows()
    assert return_week.bounding_box()["x"] < before[0][0]
    return_week.click()
    expect(return_week).to_be_hidden()
    expect(root.locator(".ex-period h1")).to_have_text("16 — 22 ноября")
    assert all(abs(a-b)<1 for old,new in zip(before,arrows()) for a,b in zip(old,new))
    scene=page.locator(".ex-scene-toggle")
    appearance=page.locator("#exAppearance")
    scene.click()
    appearance.locator('#fieldTheme input[value=dark]').check()
    appearance.locator('#homeGlassSlider').fill('20')
    tinted=rgba(prev_week)
    appearance.locator('#homeGlassSlider').fill('85')
    assert rgba(prev_week)[3]<tinted[3]
    appearance.locator('#fieldTheme input[value=light]').check()
    appearance.locator('#homeGlassSlider').fill('80')
    assert rgba(prev_week)[3]==0
    scene.click()

    page.evaluate("""()=>{
      CabinetExperiment.invalidate();
      ScheduleCloud.listRange=(...args)=>new Promise(resolve=>{
        window.finishNavWeek=()=>resolve(navRange(...args));
      });
    }""")
    next_week.click()
    expect(root.locator(".ex-period h1")).to_have_text("23 — 29 ноября")
    expect(rail.locator('button')).to_have_count(7)
    expect(listing.locator(".ex-schedule-skeleton")).to_be_visible()
    waiting_card=root.locator("[data-schedule-aside] .ex-schedule-skeleton")
    if width>740:
        expect(waiting_card).to_be_visible()
    else:
        expect(waiting_card).to_be_hidden()
    expect(root.locator(".ex-schedule-skeleton")).to_have_count(2)
    assert return_week.bounding_box()["x"] < prev_week.bounding_box()["x"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.evaluate("ScheduleCloud.listRange=navRange; Payments.loadStudent=navStudent; finishNavWeek()")
    expect(root.locator(".ex-schedule-skeleton")).to_have_count(0)
    expect(listing.get_by_text("Занятий нет")).to_be_visible()


def check_board_glass(page, root, width):
    page.locator('.ex-head').get_by_role('link', name='Доски', exact=True).click()
    root.get_by_role('button', name='Основные доски').click()
    search = root.get_by_role('searchbox')
    search.fill('')
    sorter = root.get_by_label('Сортировка досок')
    sorter.select_option('schedule')
    card = root.locator('.cb-card:has(.cb-time)').first
    title = card.locator('.cb-copy strong')
    expect(title).to_be_visible()
    scene = page.locator('.ex-scene-toggle')
    appearance = page.locator('#exAppearance')
    scene.click()
    appearance.locator('#fieldTheme input[value=light]').check()
    appearance.locator('#homeGlassSlider').fill('80')
    palettes = [('Луговая','river'),('Багряная','autumn'),('Лагуна','lagoon'),
                ('Терракота','canyon'),('Полярная','winter'),('Сумерки','heather')]
    for palette,photo in palettes:
        appearance.get_by_role('radio', name=palette, exact=True).check()
        expect(page.locator('#homeSceneBackdrop img')).to_have_attribute('src', f'landscape-{photo}-day.webp')
        scene.click()
        primary = rgba(root.locator('.ex-title h1'), 'color')
        assert min(primary[:3]) > 200
        for label in (title, card.locator('.cb-time'), card.get_by_role('button',name='Отчёт'), search, sorter,
                      root.locator('.cb-folders button').first, root.locator('.cb-top button').first,
                      root.locator('.cb-full')):
            expect(label).to_have_css('color', f'rgb({primary[0]}, {primary[1]}, {primary[2]})')
            expect(label).to_have_css('text-shadow','none')
            expect(label).to_have_css('-webkit-text-stroke-width','0px')
        placeholder = search.evaluate("(el) => getComputedStyle(el,'::placeholder').color")
        assert placeholder == root.locator('.cb-top small').evaluate("el => getComputedStyle(el).color")
        assert min(rgba(root.locator('.cb-top small'),'color')[:3]) > 200
        assert max(rgba(card.locator('.cb-art'),'color')[:3]) < 160
        scene.click()
    scene.click()
    card.get_by_role('button',name='Отчёт').click()
    report = root.locator('.cb-inline' if width <= 920 else '.cb-side')
    expect(report.get_by_role('heading',name='Последние уроки')).to_be_visible()
    assert rgba(report.locator('h2'),'color') == primary
    report.get_by_role('button',name='Закрыть отчёт').click()
    scene.click()
    appearance.locator('#homeGlassSlider').fill('74')
    page.keyboard.press('Escape')
    assert rgba(title,'color') == primary
    assert rgba(root.locator('.cb-main'))[3] == 0


def check_full_planner(page, root, width):
    root.get_by_role("link", name="Полное расписание").click()
    planner = page.locator("#scHost")
    expect(planner.get_by_role("heading", name="Полное расписание")).to_be_visible()
    planner.get_by_role("button", name="Строки", exact=True).click()
    planner.locator("#scLook").click()
    page.get_by_text("Весь месяц — недели списком", exact=True).click()
    page.keyboard.press("Escape")
    day = planner.locator('.sc-day[data-day="2026-11-16"]')
    expect(day.locator(".nm").first).to_be_visible()
    expect(planner.locator(".sc-wk.open")).to_have_css("border-radius","24px")
    expect(planner.locator(".sc-wk:not(.open) .sc-tplbtn").first).to_be_hidden()
    expect(planner.locator(".sc-wk.open .sc-tplbtn")).to_be_visible()
    expect(day).to_have_css("border-radius","15px")
    expect(day.locator('[data-dact="copy"]')).to_be_hidden()
    day.locator("summary").focus()
    page.keyboard.press("Enter")
    day.locator('[data-dact="copy"]').click()
    expect(page.locator("#scClipX")).to_be_visible()
    page.locator("#scClipX").click()
    expect(planner.locator(".sc-day")).to_have_count(7)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    folder = os.getenv("MATHH_PLANNER_SCREENSHOTS")
    if folder:
        page.evaluate("document.fonts.ready")
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=str(Path(folder)/f"Полное расписание-{width}.png"),animations="disabled")
        planner.locator(".sc-wk.open").evaluate("el=>window.scrollTo(0,el.getBoundingClientRect().top + scrollY - 12)")
        page.screenshot(path=str(Path(folder)/f"Открытая неделя-{width}.png"),animations="disabled")
    week = planner.locator('.sc-wkh[data-wktoggle="2026-11-16"]')
    week.click(position={"x":12,"y":12})
    expect(day).to_have_count(0)
    week.press("Enter")
    expect(day).to_be_visible()
    planner.get_by_role("button", name="Планер", exact=True).click()
    expect(planner.locator(".sc-grid")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    planner.get_by_role("button", name="Шаблоны недели", exact=True).click()
    expect(planner.locator(".sc-tplbar")).to_be_visible()
    planner.get_by_role("button", name="Пары и группы", exact=True).click()
    expect(planner.locator("#grpNew")).to_be_visible()
    scene = page.locator(".ex-scene-toggle")
    scene.click()
    page.locator('#exAppearance #fieldTheme input[value=light]').check()
    selected = planner.locator(".sc-modes .on")
    expect(selected).to_have_css("color","rgb(227, 237, 242)")
    assert rgba(planner.locator(".ex-planner-tools"))[3] == 0
    page.locator('#exAppearance #fieldTheme input[value=dark]').check()
    scene.click()
    planner.get_by_role("link", name="К расписанию",exact=False).click()
    expect(page).to_have_url(re.compile(r"#/schedule/2026-11-16$"))
    expect(root.locator(".ex-dayrail")).to_be_visible()


def check_schedule_day(page, root, owner, width):
    page.evaluate("""id=>{
        sessionStorage.setItem('mathh:theme-profile:v1:view:home:'+id,JSON.stringify({mode:'dark',accent:{id:'math',color:'#3974b8'}}));
        localStorage.setItem('mathh:experimental-cabinet:transparency','30');
    }""",owner)
    page.reload(wait_until="domcontentloaded")
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-winter.webp",timeout=15000)
    page.evaluate("""owner=>{
      const db=JSON.parse(localStorage.getItem('__test_cabinet_db'));
      const pupils=[['st-masha','Маша Иванова'],['st-petya','Петя Сидоров'],['extra-0','Анна'],['extra-1','Лев']];
      for(const [id,name] of pupils) db.students.find(s=>s.id===id).name=name;
      const pack={owner,student_id:'extra-0',kind:'pack',burn:'count',amount:12000,lessons:8,paid_on:'2026-11-15',start_on:'2026-11-15'};
      db.week_templates=[{id:'active',owner,name:'Обычная неделя',is_active:true},{id:'short',owner,name:'Короткая неделя'}];
      db.payments=[{...pack,id:'expired-pack',start_on:'2026-10-01',paid_on:'2026-10-01',end_on:'2026-10-30'},
        {...pack,id:'test-pack',adjust:3},{...pack,id:'queued-pack',start_on:'2026-12-01',paid_on:'2026-11-17',lessons:12}];
      db.lessons.push({id:'past-anna',owner,day:'2026-11-10',start_min:900,dur_min:45});
      db.lesson_students.push({id:'person-past',lesson_id:'past-anna',owner,student_id:'extra-0',status:'done',pos:0});
      const samples=[['morning',600,'','st-masha','done'],['planned',690,'Степени','st-petya','plan'],
        ['moved',950,'','extra-0','move'],['cancelled',990,'','extra-1','skip']];
      for(const [id,start_min,title,student_id,status] of samples){
        db.lessons.push({id,owner,day:'2026-11-16',start_min,title,note:id==='moved'?'Служебное примечание':'',dur_min:45});
        db.lesson_students.push({id:'person-'+id,lesson_id:id,owner,student_id,status,pos:0});
      }
      const write=(id,key,when,topics,extra={})=>{
        const startedAt=Date.parse(when);
        localStorage.setItem('lessonReports:v1:'+owner+':report:'+id+':'+key,JSON.stringify({
          owner,studentId:id,startedAt,savedAt:startedAt+60000,topics:topics.map(name=>({name})),...extra}));
      };
      write('st-masha','old','2026-11-13T10:00:00',['Сложение дробей']);
      write('st-masha','rating','2026-11-14T10:00:00',[],{rating:5});
      write('st-masha','draft','2026-11-15T10:00:00',['Черновая тема'],{savedAt:null});
      write('st-masha','late','2026-11-16T21:00:00',['После выбранного занятия']);
      write('st-petya','old','2026-11-12T10:00:00',['Корни']);
      write('extra-1','same','2026-11-16T17:00:00',['Многочлены'],{lessonId:'cancelled'});
      localStorage.setItem('__test_cabinet_db',JSON.stringify(db));
      CabinetExperiment.invalidate();
      location.hash='#/schedule/2026-11-16';
    }""", owner)
    root.get_by_role("button", name="День", exact=True).click()
    def row(lesson):
        return root.locator('.ex-scheduled-row[data-lesson="'+lesson+'"]')
    expected=[("morning","Сложение дробей · 9 класс","done"), ("planned","Степени","plan"),
              ("moved","","move"), ("cancelled","Многочлены","skip")]
    for lesson, subtitle, status in expected:
        item=row(lesson)
        expect(item.locator("small")).to_have_text(subtitle)
        badge=item.locator("..").get_by_role("button",name=re.compile("Отметить:"))
        expect(badge).to_have_class(re.compile("st-"+status))
        assert badge.evaluate("""(el,s)=>{
          const classic=document.createElement('span');
          classic.innerHTML=ScheduleRows.icon(s);
          return el.innerHTML===classic.innerHTML && el.getAttribute('aria-label').includes(ScheduleRows.ST_NAME[s]);
        }""", status)
        assert item.evaluate("""el=>{
          const box=s=>el.querySelector(s).getBoundingClientRect();
          const badge=el.parentElement.querySelector('.rw-ic').getBoundingClientRect();
          return box('time').right < box('strong').left && (el.querySelector('small').hidden || box('strong').bottom <= box('small').top)
            && box('strong').right <= badge.left && badge.right <= box(':scope > svg').left;
        }""")
    expect(root.locator(".ex-scheduled-row .ex-pin,.ex-scheduled-row .ex-status")).to_have_count(0)
    left=row("morning").locator("strong").bounding_box()["x"]
    row("morning").click()
    expect(row("morning")).to_have_attribute("aria-pressed","true")
    assert abs(row("morning").locator("strong").bounding_box()["x"]-left)<1
    expect(root.locator(".ex-lesson-details:visible header")).to_contain_text("Маша Иванова")
    dest=os.getenv("MATHH_DAY_SCREENSHOTS")
    if dest:
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=str(Path(dest)/f"День-{width}.png"),animations="disabled")
    other=page.context.new_page()
    other.goto(page.url.split("cabinet.html")[0]+"index.html",wait_until="domcontentloaded")
    other.evaluate("""owner=>{
      const key='lessonReports:v1:'+owner+':report:st-masha:after-save';
      const startedAt=Date.parse('2026-11-15T13:00:00');
      localStorage.setItem(key,JSON.stringify({owner,studentId:'st-masha',startedAt,savedAt:startedAt+60000,topics:[{label:'Уравнения'}]}));
    }""",owner)
    expect(row("morning").locator("small")).to_have_text("Уравнения · 9 класс")
    expect(row("planned").locator("small")).to_have_text("Степени")
    other.close()
    row("moved").click()
    pack=root.locator(".ex-packs:visible")
    progress=pack.get_by_role("progressbar")
    expect(progress).to_have_attribute("value","3")
    expect(progress).to_have_attribute("max","8")
    expect(pack.locator("dd")).to_have_text(["3 из 8","5"])
    expect(root.locator(".ex-week-totals")).to_have_count(0)
    inspector=root.locator(".ex-day-inspector")
    assert inspector.evaluate("el=>el.firstElementChild.matches('.ex-packs')")
    expect(inspector.get_by_role("link",name="Анна",exact=True)).to_have_attribute("href","#/students/extra-0")
    expect(inspector.get_by_text("Тема этого занятия",exact=True)).to_be_hidden()
    toggle=inspector.get_by_role("button",name="Темы занятия")
    toggle.click()
    field=inspector.get_by_label("Тема этого занятия",exact=True)
    expect(inspector.locator('datalist option[value="Теорема Виета"]')).to_have_count(1)
    field.fill("Теорема Виета")
    inspector.get_by_role("button",name="Сохранить",exact=True).click()
    expect(row("moved").locator("small")).to_have_text("Теорема Виета")
    expect(toggle).to_have_attribute("aria-expanded","false")
    expect(inspector.locator("[data-topic-preview]")).to_contain_text("Теорема Виета")
    toggle.click()
    inspector.get_by_role("button",name="Указать пройденную тему").click()
    report=page.get_by_role("region",name="Отчёт об уроке")
    report.get_by_role("button",name="Мои темы",exact=True).click()
    report.get_by_role("textbox",name="Название своей темы").fill("Системы с параметром")
    report.get_by_role("button",name="Добавить",exact=True).click()
    report.get_by_role("button",name="Сохранить отчёт").click()
    expect(report.get_by_role("status")).to_have_text("Отчёт сохранён")
    report.get_by_role("button",name="Закрыть",exact=True).click()
    toggle.click()
    expect(inspector.locator("[data-topic-preview]")).to_contain_text("Системы с параметром")
    saved=page.evaluate("JSON.parse(localStorage.getItem('__test_cabinet_db')).lessons.find(l=>l.id==='moved').title")
    assert saved=="Теорема Виета"
    inspector.get_by_role("button",name="Добавить ссылку на звонок").click()
    editor=page.get_by_role("dialog",name="Ссылка на звонок")
    editor.get_by_label("Адрес встречи").fill("meet.example.org/anna")
    editor.get_by_role("button",name="Сохранить").click()
    call=inspector.get_by_role("link",name="Позвонить")
    expect(call).to_have_attribute("href","https://meet.example.org/anna")
    expect(call).to_have_attribute("target","_blank")
    page.context.route("https://meet.example.org/**",lambda route:route.fulfill(body="Тестовая встреча"))
    with page.expect_popup() as popup:
        call.click()
    popup.value.wait_for_url("https://meet.example.org/anna")
    popup.value.close()

    # Ручная поправка меняет остаток абонемента даже в соседней вкладке без переписывания отметок дня.
    payments=page.context.new_page()
    payments.goto(page.url.split("#")[0]+"#/payments",wait_until="domcontentloaded")
    used=payments.locator('[data-pay-pack="test-pack"]').get_by_role("spinbutton",name="Прошло занятий")
    expect(used).to_have_value("3")
    used.fill("4")
    used.press("Tab")
    expect(pack.locator("dd")).to_have_text(["4 из 8","4"])
    expect(progress).to_have_attribute("value","4")
    payments.close()
    if dest:
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=str(Path(dest)/f"Абонемент-{width}.png"),animations="disabled")
    check_full_planner(page, root, width)
    stats=page.locator("#statsHost")
    page.locator('.ex-head a[href="#/stats"]').click()
    expect(stats.locator(".ex-stat-main > .st-cards > .pay-stat")).to_have_count(9)
    expect(stats.locator(".ex-stat-chart button")).to_have_count(7)
    expect(stats.locator(".ex-stat-folds summary")).to_have_count(7)
    assert stats.locator(".ex-stat-main > .st-cards").evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length")==(3 if width>600 else 2)
    expect(stats.locator(".ex-stat-plot").first).to_have_css("height","174px" if width>680 else "140px")
    assert stats.locator(".ex-stat-plot i").first.bounding_box()["width"]<=24
    assert stats.locator("#stIncome").bounding_box()["x"] < stats.locator("#stGot").bounding_box()["x"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if dest:
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=str(Path(dest)/f"Статистика-{width}.png"),animations="disabled")
        stats.locator('[data-stat-day="2026-11-16"]').click()
        stats.locator(".ex-stat-week").screenshot(path=str(Path(dest)/f"График-{width}.png"),animations="disabled")
        stats.locator(".ex-stat-folds").screenshot(path=str(Path(dest)/f"Разделы-{width}.png"),animations="disabled")
        if width==1440:
            page.set_viewport_size({"width":width,"height":980})
            stats.locator(".ex-stat-week").evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-12)")
            page.screenshot(path=str(Path(dest)/"График и разделы.png"),animations="disabled")
            page.set_viewport_size({"width":width,"height":820})
    def fold(name):
        return stats.locator(".ex-stat-fold").filter(has=page.locator("summary",has_text=name))
    students=fold("По ученикам")
    students.locator("summary").click()
    students.locator('[data-stat-student="st-masha"]').click()
    expect(students.locator("#exPersonCalendar")).to_be_visible()
    done=page.evaluate("""()=>{
      const db=JSON.parse(localStorage.getItem('__test_cabinet_db'));
      const week=new Set(db.lessons.filter(l=>l.day>='2026-11-16' && l.day<='2026-11-22' && !l.is_event).map(l=>l.id));
      return db.lesson_students.filter(p=>week.has(p.lesson_id) && p.student_id==='st-masha' && p.status==='done').length;
    }""")
    expect(students.locator("#exPersonLessons b")).to_have_text(str(done))
    students.locator("summary").click()
    tpl=fold("Шаблон недели")
    tpl.locator("summary").click()
    tpl.get_by_role("button",name="Короткая неделя").click()
    expect(tpl.locator('[data-stat-template="short"]')).to_have_attribute("aria-pressed","true")
    expect(tpl.locator("#stTplCards > div")).to_have_count(3)
    tpl.locator("summary").click()
    calc=fold("Калькулятор сценариев")
    calc.locator("summary").click()
    calc.get_by_label("Сценарий",exact=True).select_option("0")
    expect(calc.locator('[data-sc="price"]')).to_have_value("1000")
    calc.locator("summary").click()
    stats.locator('#stPer [data-p="month"]').click()
    expect(stats.locator('#stPer [data-p="month"]')).to_have_attribute("aria-pressed","true")
    stats.locator("#stPrev").click()
    expect(page.locator("#tabStats [data-ex-period]")).to_contain_text("окт")
    stats.locator('#stPer [data-p="week"]').click()
    stats.locator("#stGrp").select_option("student:extra-0")
    expect(stats.locator("#stLessons b")).to_have_text("0")
    expect(stats.locator("#stGot b")).to_have_text(re.compile(r"12\s?000\s?₽"))
    stats.locator('[data-stat-day="2026-11-16"]').click()
    expect(stats.locator(".ex-stat-week aside")).to_contain_text("Проведено 0 из 1")
    expect(stats.locator(".ex-stat-week li")).to_have_count(1)
    expect(stats.locator(".ex-stat-week li")).to_contain_text("Анна")
    monthly=stats.locator(".ex-stat-fold").filter(has=page.get_by_text("По месяцам",exact=True))
    monthly.locator("summary").click()
    expect(stats.locator("#stMonths")).to_be_visible()
    expect(stats.locator("#stMonths .st-bt i").first).to_have_css("height","4px")
    if dest:
        monthly.screenshot(path=str(Path(dest)/f"По месяцам-{width}.png"),animations="disabled")
    stats.locator(".ex-stat-week aside a").click()
    expect(root.locator('[data-day="2026-11-16"]')).to_have_attribute("aria-pressed","true")
    page.locator('.ex-head a[href="#/stats"]').click()
    page.locator('#tabStats .ex-finance-switch a[href="#/payments"]').click()
    expect(page.locator('#tabPayments [data-pay-pack="test-pack"]').get_by_role("spinbutton",name="Прошло занятий")).to_have_value("4")
    expect(page.locator('.ex-head a[href="#/stats"]')).to_have_attribute("aria-current","page")
    page.locator('#tabPayments .ex-finance-switch a[href="#/stats"]').click()
    expect(stats.locator("#stGrp")).to_have_value("student:extra-0")


def check_topic_drawings(page, root, nav, owner):
    # Новая тема отчёта должна получить собственный рисунок на обеих поверхностях.
    errors = page.evaluate("""() => {
      const failures=[], variants=new Map(), sample=document.createElement('div');
      document.body.append(sample);
      for (const grade of Object.keys(LessonReportTopics.school)) {
        for (const topic of LessonReportTopics.schoolTopics(grade)) {
          const art=CabinetTopicArt.resolve({id:topic.id});
          if (!art || art!==CabinetTopicArt.resolve(topic.label)) { failures.push(topic.id); continue; }
          sample.innerHTML=CabinetTopicArt.svg(art);
          const svg=sample.firstElementChild, box=svg.getBBox(), used=variants.get(art.drawing);
          if (!box.width || !box.height || box.x < 0 || box.y < 0 || box.x+box.width > 144 || box.y+box.height > 96 ||
              used && used!==topic.label) failures.push([topic.label,used,box.x,box.y,box.width,box.height]);
          variants.set(art.drawing,topic.label);
        }
      }
      sample.remove();
      if(CabinetTopicArt.resolve('Тема преподавателя') || CabinetTopicArt.resolve({id:'exam:oge:10'})) failures.push('unknown');
      return failures;
    }""")
    assert not errors, errors
    page.evaluate("""owner => {
      const db=JSON.parse(localStorage.getItem('__test_cabinet_db'));
      const lesson=db.lessons.find(l=>l.id==='lesson-1');
      lesson.title=''; lesson.note='';
      db.boards.find(b=>b.id==='board-04').title='Симметрия';
      db.lessons.push({...lesson,id:'group-session',day:'2026-11-17',board_id:'board-06',format:'group'});
      for(const student_id of ['st-petya','st-masha'])
        db.lesson_students.push({owner,id:'group-'+student_id,lesson_id:'group-session',student_id,status:'done'});
      localStorage.setItem('__test_cabinet_db',JSON.stringify(db));
      const startedAt=Date.now()-60000;
      const row={owner,studentId:'st-masha',lessonId:lesson.id,startedAt,savedAt:startedAt,
        topics:[{id:'own:practice',name:'Практика'}, {id:'math:school:5:Обыкновенные дроби',name:'Обыкновенные дроби'}]};
      const prefix='lessonReports:v1:'+owner+':report:';
      localStorage.setItem(prefix+'st-masha:art',JSON.stringify(row));
      localStorage.setItem(prefix+'st-petya:group',JSON.stringify({...row,studentId:'st-petya',lessonId:'group-session',
        startedAt:startedAt-86400000,topics:[{name:'Теорема Пифагора'}]}));
    }""", owner)
    page.reload(wait_until="domcontentloaded")
    expect(root.locator('[data-board="board-01"] [data-school-art]')).to_have_attribute("data-school-art", "Обыкновенные дроби")
    expect(root.locator('[data-board="board-04"] [data-school-art]')).to_have_attribute("data-school-art", "Симметрия")
    check_board_report_cover(page,root,owner)
    check_board_topics_and_scroll(page,root,owner)
    nav.get_by_text("Сегодня",exact=True).click()
    root.locator('[data-lesson="lesson-1"]').click()
    expect(root.locator(".ex-hero")).to_contain_text("Практика, Обыкновенные дроби")
    expect(root.locator(".ex-hero-art svg")).to_have_attribute("data-school-art", "Обыкновенные дроби")
    page.evaluate("""owner => {
      const key='lessonReports:v1:'+owner+':report:st-masha:art';
      const row=JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key,JSON.stringify({...row,lessonId:'другое-занятие'}));
    }""", owner)
    page.reload(wait_until="domcontentloaded")
    root.locator('[data-lesson="lesson-1"]').click()
    expect(root.locator(".ex-hero .ex-art-clock")).to_be_visible()


def check_board_report_cover(page, root, owner):
    board=root.locator('[data-board="board-01"]')
    picture=board.locator('[data-school-art]')
    expect(board).to_contain_text('Практика, Обыкновенные дроби')
    def palette():
        return picture.evaluate("""svg=>{
          const paper=getComputedStyle(svg.parentElement), ink=getComputedStyle(svg).stroke;
          const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
          function pixel(color){
            ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
            return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
          }
          return {ink:pixel(ink), paper:pixel(paper.backgroundColor), grid:paper.backgroundImage};
        }""")
    colors=[palette()]
    page.locator('.ex-scene-toggle').click()
    appearance=page.locator('#exAppearance')
    appearance.locator('#fieldAccent input[value=inf]').check()
    page.wait_for_function("MathhAccent.get()?.id==='inf'")
    colors.append(palette())
    appearance.locator('#fieldTheme input[value=light]').check()
    expect(page.locator('html')).not_to_have_attribute('data-theme','dark')
    colors.append(palette())
    for key in ('ink','paper','grid'):
        assert len({str(c[key]) for c in colors})==3,(key,colors)
    def luminance(rgb):
        srgb=[v/255 for v in rgb]
        return sum(weight*(n/12.92 if n<=0.04045 else ((n+0.055)/1.055)**2.4)
                   for weight,n in zip((0.2126,0.7152,0.0722),srgb))
    for c in colors:
        assert (luminance(c['paper'])+0.05)/(luminance(c['ink'])+0.05)>=4.5,c
    page.keyboard.press('Escape')

    # Открытый каталог видит настоящее сохранение отчёта, в том числе из второй вкладки.
    editor=page.context.new_page()
    editor.goto(page.url,wait_until='domcontentloaded')
    expect(editor.locator('[data-card="board-01"]')).to_be_visible()
    editor.evaluate("""owner=>LessonReports.open({owner,studentId:'st-masha',studentName:'Маша Иванова',
      grade:'7',reportId:'board-cover-session',lessonId:'finished-session',
      startedAt:Date.now()-10000,endedAt:Date.now()-5000})""",owner)
    panel=editor.locator('.lr-panel')
    panel.locator('[data-tab="school"]').click()
    panel.get_by_role('searchbox').fill('Линейные уравнения')
    panel.locator('[data-lr="choose"]').first.click()
    expect(picture).to_have_attribute('data-school-art','Обыкновенные дроби')
    panel.locator('button[value="save"]').click()
    expect(picture).to_have_attribute('data-school-art','Линейные уравнения')
    expect(editor.locator('[data-board="board-01"] [data-school-art]')).to_have_attribute('data-school-art','Линейные уравнения')
    # Другой ученик и более позднее сохранение старого занятия не заменяют тему этой сессии.
    editor.evaluate("""owner=>{
      const key='lessonReports:v1:'+owner+':report:';
      const original=JSON.parse(localStorage.getItem(key+'st-masha:board-cover-session'));
      const other={...original,studentId:'st-petya',startedAt:Date.now(),topics:[{name:'Симметрия'}]};
      localStorage.setItem(key+'st-petya:own-session',JSON.stringify(other));
      localStorage.setItem(key+'st-masha:old-session',JSON.stringify({...original,lessonId:'old-session',
        startedAt:Date.now()-900000,savedAt:Date.now(),topics:other.topics}));
    }""",owner)
    editor.close()
    expect(picture).to_have_attribute('data-school-art','Линейные уравнения')
    root.get_by_role('searchbox',name='Поиск по названию').fill('Маша')
    page.evaluate("""owner=>{
      const key='lessonReports:v1:'+owner+':report:st-masha:board-cover-session';
      const row=JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key,JSON.stringify({...row,topics:[{name:'Своя геометрическая разминка'}]}));
      window.dispatchEvent(new CustomEvent('lessonreportschange',{detail:key}));
    }""",owner)
    expect(board.locator('.cb-copy small')).to_have_text('Своя геометрическая разминка')
    expect(picture).to_have_count(0)
    expect(root.get_by_role('searchbox')).to_have_value('Маша')
    root.get_by_role('searchbox').fill('')
    expect(root.locator('[data-board="board-06"] [data-school-art]')).to_have_attribute('data-school-art','Теорема Пифагора')
    page.evaluate("""owner=>{
      const key='lessonReports:v1:'+owner+':report:st-masha:board-cover-session';
      const row=JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key,JSON.stringify({...row,rating:5,topics:[]}));
      window.dispatchEvent(new CustomEvent('lessonreportschange',{detail:key}));
    }""",owner)
    expect(board.locator('.cb-copy small,[data-school-art]')).to_have_count(0)


def check_board_topics_and_scroll(page, root, owner):
    width=page.viewport_size["width"]
    listing=root.get_by_role("region", name="Список досок")
    board=root.locator('[data-card="board-01"]')
    search=root.get_by_role("searchbox")
    topics=["Обыкновенные дроби", "Линейные уравнения", "Умножение и деление обыкновенных дробей",
            "Действия с десятичными дробями", "Последняя тема"]
    def save_topics(names):
        page.evaluate("""([owner,names])=>{
          const key='lessonReports:v1:'+owner+':report:st-masha:board-cover-session';
          const row=JSON.parse(localStorage.getItem(key));
          localStorage.setItem(key,JSON.stringify({...row,topics:names.map(name=>({id:name,name}))}));
          window.dispatchEvent(new CustomEvent('lessonreportschange',{detail:key}));
        }""",[owner,names])

    expect(board.locator("[data-topics]")).to_have_count(0)
    save_topics(topics)
    expect(board.locator(".cb-copy small")).to_have_text(topics[0])
    sizes=listing.locator(".cb-art").evaluate_all(
        "covers=>covers.map(cover=>[cover.offsetWidth,cover.offsetHeight])")
    assert len(sizes)>10 and len(set(map(tuple,sizes)))==1, sizes
    assert abs(sizes[0][1] - sizes[0][0]*4/7) < 2, sizes[0]
    assert listing.evaluate("el=>el.scrollHeight>el.clientHeight")
    if width>920:
        assert page.evaluate("document.scrollingElement.scrollHeight <= innerHeight+1")
    listing.hover()
    search_top=search.bounding_box()["y"]
    page.mouse.wheel(0,480)
    page.wait_for_function("document.querySelector('.cb-scroll').scrollTop > 0")
    assert abs(search.bounding_box()["y"]-search_top)<1
    listing.evaluate("el=>el.scrollTop=0")

    button=board.get_by_role("button", name="Все темы · 5")
    button.press("Enter")
    panel=root.locator(".cb-side" if width>920 else ".cb-inline")
    expect(button).to_have_attribute("aria-expanded","true")
    expect(panel.get_by_role("heading",name="Все темы")).to_be_visible()
    expect(panel.get_by_role("listitem")).to_have_text(topics)
    if width>920:
        expect(panel.get_by_role("heading",name="Все темы")).to_be_in_viewport()
    else:
        page.set_viewport_size({"width":320,"height":820})
        expect(panel.get_by_role("button",name="Закрыть список тем")).to_be_in_viewport()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.set_viewport_size({"width":width,"height":820})

    scene=page.locator(".ex-scene-toggle")
    appearance=page.locator("#exAppearance")
    cover=board.locator(".cb-art")
    paper=rgba(cover,"background-color")
    scene.click()
    appearance.locator('#fieldTheme input[value=dark]').check()
    expect(page.locator("html")).to_have_attribute("data-theme","dark")
    dark_paper=rgba(cover,"background-color")
    assert dark_paper!=paper
    appearance.get_by_label("Выбрать свой оттенок").evaluate("""el=>{
      el.value='#b35078';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }""")
    page.wait_for_function("MathhAccent.get()?.color==='#b35078'")
    assert rgba(cover,"background-color")!=dark_paper
    appearance.locator('#fieldAccent input[value=inf]').check()
    appearance.locator('#fieldTheme input[value=light]').check()
    scene.click()
    expect(panel.get_by_role("listitem")).to_have_text(topics)
    # После взаимодействия с настройками возвращаем фокус в список для Escape.
    panel.get_by_role("button",name="Закрыть список тем").focus()

    save_topics(topics[:-1]+["Обновлённая тема"])
    expect(panel.get_by_role("listitem").last).to_have_text("Обновлённая тема")
    page.keyboard.press("Escape")
    expect(button).to_be_focused()
    expect(button).to_have_attribute("aria-expanded","false")
    expect(root.locator(".cb-topic-list")).to_have_count(0)
    search.fill("Обновлённая тема")
    expect(listing.locator("[data-card]")).to_have_count(2)
    expect(board).to_be_visible()
    button.click()
    panel.get_by_role("button",name="Закрыть список тем").click()
    expect(button).to_have_attribute("aria-expanded","false")
    search.fill("")
    save_topics([])


if __name__=="__main__":
    live=os.getenv("MATHH_BASE")
    with (nullcontext(live) if live else site()) as base, sync_playwright() as pw:
        browser=getattr(pw,os.getenv("MATHH_BROWSER","chromium")).launch()
        for width in (1440,390):
            visit(browser,base,width)
        browser.close()
    print("готово")
