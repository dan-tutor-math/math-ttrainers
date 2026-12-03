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
    slider.fill("29")
    assert page.evaluate("localStorage.getItem('mathh:experimental-landscape:transparency')")=="53"
    home=ctx.new_page()
    home.goto(base+"/index.html",wait_until="domcontentloaded")
    expect(home.locator("html")).to_have_css("--home-glass-transparency","0.53")
    home.evaluate("localStorage.setItem('mathh:experimental-landscape:transparency','41')")
    expect(slider).to_have_value("29")
    home.close()
    slider.fill("53")
    # Дневной кадр использует тёмный цвет действий, вечерний — светлый из макета.
    appearance.locator('#fieldTheme input[value=light]').check()
    expect(page.locator("#homeSceneBackdrop img")).to_have_attribute("src","landscape-autumn-day.webp")
    expect(root.locator(".ex-primary")).to_have_css("background-color","rgb(73, 35, 51)")
    scene.click()
    root.get_by_role("button",name="Выбрать дату",exact=True).click()
    light_calendar=page.get_by_role("dialog",name="Выбрать дату")
    expect(light_calendar.locator('[aria-pressed=true]')).to_have_css("background-color","rgb(73, 35, 51)")
    page.keyboard.press("Escape")
    scene.click()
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
    assert not errors, errors
    ctx.close()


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


if __name__=="__main__":
    live=os.getenv("MATHH_BASE")
    with (nullcontext(live) if live else site()) as base, sync_playwright() as pw:
        browser=getattr(pw,os.getenv("MATHH_BROWSER","chromium")).launch()
        for width in (1440,390):
            visit(browser,base,width)
        browser.close()
    print("готово")
