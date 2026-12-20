"""ОГЭ №10. Полный тип в тренажёре и точные экземпляры в обеих панелях."""
import os
from playwright.sync_api import sync_playwright, expect
import test_prompt66_board_live_tasks as fixture

fixture.PORT = 18744
fixture.BASE = f"http://127.0.0.1:{fixture.PORT}"


def trainer(page):
    page.goto(fixture.BASE + "/oge10.html")
    page.locator('.mode-card[data-id="type2"]').click()
    page.locator('#tlView button').last.click()
    # Одиночное задание может оказаться на неполной последней странице.
    assert page.locator("#addRail,.tl-transfer").count() == 0
    assert page.locator("#questionPanel").is_hidden()
    assert page.evaluate("()=>__trainerList.visible().some(r=>r.id===curTask.fipi)")
    page.locator(".tl-pager").first.get_by_label("Страница 1", exact=True).click()
    expect(page.locator(".tl-card")).to_have_count(10)
    expect(page.locator(".wrap > .sub")).to_have_count(0)


def check_list(context):
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    trainer(page)
    # При длинном типе проверяем плотность по реальной геометрии, включая
    # промежуточную страницу с многоточием по обеим сторонам.
    for width in [1440,1280,1240,1024,895,820,650,450,419,390,375,320]:
        page.set_viewport_size({"width":width,"height":850})
        page.locator('.tl-pager').first.get_by_label('Страница 4', exact=True).click()
        metrics=page.evaluate("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const items=['#prevTypeBtn','#tlView','.tl-bar strong',
            '.tl-bar .tl-pager','.tl-sizes'].map(rect);
          const oneLine=items.every((r,i)=>r.width>0 && (!i || items[i-1].right<=r.left) &&
            Math.abs(r.y+r.height/2-items[0].y-items[0].height/2)<2);
          const buttons=Array.from(document.querySelectorAll('.task-head button,.tl-bar strong'))
            .map(b=>b.getBoundingClientRect()).filter(r=>r.width>0);
          const clear=buttons.every((a,i)=>buttons.slice(i+1).every(b=>
            a.bottom<=b.top || b.bottom<=a.top || a.left>=b.right || a.right<=b.left));
          return [clear,oneLine,rect('.tl-card').top-rect('.task-head').bottom,
            rect('.submode-tabs').width,
            Math.abs(rect('#taskTitle').y+rect('#taskTitle').height/2-rect('#tlView').y-rect('#tlView').height/2),
            document.documentElement.scrollWidth-innerWidth];
        }""")
        clear,one_line,gap,mode_width,offset,overflow=metrics
        assert clear and (one_line or width<895), (width,metrics)
        assert mode_width==0 and gap<=12 and offset<2 and overflow<=1,(width,metrics)
        page.locator('.tl-pager').first.get_by_label('Страница 1',exact=True).click()
    page.set_viewport_size({"width":1280,"height":850})
    first = page.locator(".tl-card").first
    second = page.locator(".tl-card").nth(1)
    code = first.get_attribute("data-key")
    answer = page.evaluate("()=>__trainerList.rows()[0].task.answer")
    first.locator("input").fill(str(answer).replace(".", ","))
    first.locator(".tl-check").click()
    expect(first.locator(".tl-msg")).to_have_text("Верно!")
    second.locator("input").fill("0,123")
    second.locator(".tl-sol").click()
    pgr = page.locator(".tl-pager").first
    pgr.get_by_label("Страница 8").click()
    expect(page.locator(".tl-card")).to_have_count(4)
    page.get_by_label("По 15 заданий").click()
    expect(page.locator(".tl-card")).to_have_count(14)
    pgr.get_by_label("Страница 1").click()
    expect(first.locator("input")).to_be_disabled()
    expect(second.locator("input")).to_have_value("0,123")
    expect(second.locator(".tl-detail")).to_be_visible()
    assert first.get_attribute("data-key") == code
    second.get_by_text("Открыть отдельно").click()
    expect(page.locator("#finalInput")).to_have_value("0,123")
    expect(page.locator("#tlReturn")).to_be_visible()
    page.locator("#tlView button").last.click()
    expect(page.locator(".tl-card")).to_have_count(15)
    expect(first.locator("input")).to_be_disabled()
    expect(page.locator("#stSolved")).to_have_text("1")
    for width, theme, accent in [(320,"light","math"),(385,"dark","rus"),(1024,"light","custom")]:
        page.set_viewport_size({"width":width,"height":850})
        page.evaluate("([t,c])=>{document.documentElement.dataset.theme=t; MathhAccent.preview({id:c,color:'#86267a'})}", [theme,accent])
        assert page.evaluate("()=>document.documentElement.scrollWidth<=innerWidth+1")
    # Список всегда в тренировке, экзамен выбирается у одиночной карточки.
    page.locator('#tlView button').first.click()
    page.locator('#tabExam').click()
    expect(page.locator('#tabExam')).to_have_attribute('aria-pressed','true')
    page.locator('#tlView button').last.click()
    expect(page.locator('.submode-tabs')).to_be_hidden()
    assert page.evaluate('curSubMode')=='practice'
    pgr.get_by_label('Страница 1',exact=True).click()
    newcomer=page.locator('.tl-card').nth(2)
    expect(newcomer.locator('.tl-sol')).to_be_visible()
    for _ in range(3):
        newcomer.locator('.tl-input').fill('777')
        newcomer.locator('.tl-check').click()
    expect(newcomer.locator('.tl-detail')).to_be_visible()
    page.get_by_label('По 10 заданий').click()
    expect(page.get_by_role('button',name='Добавить 10 заданий')).to_have_count(0)
    expect(page.locator('.tl-bar .tl-link')).to_have_count(0)
    bank_ids=page.evaluate('()=>__trainerList.rows().map(r=>r.id)')
    pgr.get_by_label('Страница 8',exact=True).click()
    more=page.get_by_role('button',name='Добавить 10 заданий')
    expect(more).to_be_visible()
    assert more.bounding_box()['y']>page.locator('.tl-card').last.bounding_box()['y']
    more.click()
    expect(page.locator('.tl-bar strong')).to_have_text('71–80 из 84')
    assert page.evaluate('()=>__trainerList.rows().slice(0,74).map(r=>r.id)')==bank_ids
    generated=page.evaluate('()=>__trainerList.rows().slice(74).map(r=>r.task)')
    assert len(generated)==10 and all(not t.get('fipi') for t in generated)
    sample=page.locator('.tl-card').nth(4).locator('.prompt').inner_text()
    pgr.get_by_label('Следующая страница').click()
    expect(page.locator('.tl-card')).to_have_count(4)
    expect(more).to_be_visible()
    pgr.get_by_label('Предыдущая страница').click()
    sample_card=page.locator('.tl-card').nth(4)
    assert sample_card.locator('.prompt').inner_text()==sample
    sample_card.get_by_text('Заменить').click()
    assert sample_card.locator('.prompt').inner_text()!=sample
    peer = context.new_page()
    peer.goto(fixture.BASE+"/oge10.html")
    peer.evaluate("s=>tsApplyState(s)", page.evaluate("tsGetState()"))
    assert peer.locator(".tl-card .prompt").all_text_contents() == page.locator(".tl-card .prompt").all_text_contents()
    peer.locator('.tl-pager').first.get_by_label('Страница 9',exact=True).click()
    assert peer.evaluate('()=>__trainerList.rows().slice(74).map(r=>r.id)')==page.evaluate('()=>__trainerList.rows().slice(74).map(r=>r.id)')
    peer.close()
    pgr.get_by_label('Страница 9',exact=True).click()
    more.click()
    expect(page.locator('.tl-bar strong')).to_have_text('81–90 из 94')
    assert page.evaluate('()=>__trainerList.rows().length')==94
    page.locator("#nextTypeBtn").click()
    expect(page.locator("#tlList")).to_be_visible()
    page.locator('#cornerTypesBtn').click()
    expect(page.locator('#tlList')).to_be_hidden()
    assert not errors, errors
    page.close()


def check_single(context):
    page=context.new_page()
    page.goto(fixture.BASE+'/oge10.html')
    page.locator('.mode-card[data-id="type1"]').click()
    expect(page.locator('#ogePrintAdd')).to_be_visible()
    expect(page.locator('#ogePrintAdd svg')).to_have_count(1)
    expect(page.locator('#ogePrintAdd')).to_have_attribute('aria-label','В подборку для печати')

    def check_header():
        expect(page.locator('#cornerTypesBtn:visible,#backBtn:visible')).to_have_count(1)
        for width in [1440,1280,1024,895,650,419,375,320]:
            page.set_viewport_size({"width":width,"height":850})
            metrics=page.evaluate("""()=>{
              const mid=r=>r.y+r.height/2;
              const bounds=sel=>[...document.querySelectorAll(sel)]
                .map(b=>b.getBoundingClientRect()).filter(r=>r.width>0);
              const level=rows=>Math.max(...rows.map(mid))-Math.min(...rows.map(mid))<2;
              const actions=bounds('.task-head button,.task-head a');
              const nav=bounds('#cornerNav a,#cornerTypesBtn');
              const mode=document.querySelector('.submode-tabs').getBoundingClientRect();
              const card=document.querySelector('#questionPanel').getBoundingClientRect();
              const wide=Math.abs(mode.left-card.left)<1 && Math.abs(mode.right-card.right)<1 && mode.bottom<=card.top;
              const basket=document.querySelector('#basketAddBtn').getBoundingClientRect();
              const printer=document.querySelector('#ogePrintAdd').getBoundingClientRect();
              const adjacent=printer.left-basket.right>=0 && printer.left-basket.right<=8 && Math.abs(printer.y-basket.y)<1;
              return [level(nav),level(actions),level(bounds('.corner button,.corner a')),
                actions.every((a,i)=>actions.slice(i+1).every(b=>
                  a.bottom<=b.top || b.bottom<=a.top || a.left>=b.right || a.right<=b.left)),
                document.documentElement.scrollWidth<=innerWidth+1,wide,adjacent];
            }""")
            top,row,tools,clear,fits,wide,adjacent=metrics
            assert top and clear and fits and wide and adjacent and (row if width>=895 else tools), (width,metrics)

    check_header()
    page.locator('#ogePrintAdd').click()
    expect(page.locator('#ogePrintOpen')).to_have_text('Подборка (1)')
    page.locator('#basketAddBtn').click()
    expect(page.locator('#basketAddBtn')).to_have_text('✓')
    page.locator('#tlView button').last.click()
    expect(page.locator('#ogePrintAdd')).to_be_hidden()
    page.locator('.tl-open').first.click()
    check_header()
    page.locator('#tlReturn').click()
    expect(page.locator('#tlList')).to_be_visible()
    page.locator('#tlView button').first.click()
    page.locator('#cornerTypesBtn').click()
    expect(page.locator('#pickerArea')).to_be_visible()
    expect(page.locator('#cornerTypesBtn')).to_be_hidden()
    page.close()


def check_return(context):
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    trainer(page)
    page.get_by_label('По 15 заданий').click()
    page.locator('.tl-pager').first.get_by_label('Страница 3').click()
    back=page.get_by_role('button',name='Вернуться к списку')
    cards=page.locator('.tl-card')
    row=cards.nth(6)
    cards.nth(3).locator('.tl-input').fill('0,38')
    cards.nth(3).locator('.tl-sol').click()
    for width in [1280,375,320]:
        page.set_viewport_size({"width":width,"height":840})
        row.evaluate("el=>el.scrollIntoView({block:'center'})")
        before=row.bounding_box()['y']
        ids=cards.evaluate_all("rows=>rows.map(el=>el.dataset.key)")
        row.get_by_text('Открыть отдельно').click()
        expect(back).to_be_visible()
        assert page.evaluate("()=>document.documentElement.scrollWidth<=innerWidth+1")
        page.locator('#finalInput').fill('0,52')
        back.click()
        expect(back).to_be_hidden()
        page.wait_for_timeout(380)
        assert abs(row.bounding_box()['y']-before)<3, (width,before,row.bounding_box())
        assert cards.evaluate_all("rows=>rows.map(el=>el.dataset.key)")==ids
        expect(row.locator('.tl-input')).to_have_value('0,52')
        expect(cards.nth(3).locator('.tl-input')).to_have_value('0,38')
        expect(cards.nth(3).locator('.tl-detail')).to_be_visible()
        expect(page.locator('.tl-bar strong')).to_have_text('31–45 из 74')
    page.set_viewport_size({"width":1280,"height":840})
    row.get_by_text('Открыть отдельно').click()
    page.locator('#tabExam').click()
    page.locator('#nextTypeBtn').click()
    back.click()
    expect(page.locator('#taskTitle')).to_have_text('Тип 2')
    expect(page.locator('#tabPractice')).to_have_attribute('aria-pressed','true')
    expect(row.locator('.tl-input')).to_have_value('0,52')
    page.locator('.tl-pager').first.get_by_label('Страница 5',exact=True).click()
    page.get_by_role('button',name='Добавить 10 заданий').click()
    page.locator('.tl-pager').first.get_by_label('Страница 6',exact=True).click()
    texts=cards.locator('.prompt').all_text_contents()
    row.get_by_text('Открыть отдельно').click()
    page.locator('#finalInput').fill(str(page.evaluate("curTask.answer")))
    page.locator('#finalGo').click()
    back.click()
    expect(row.locator('.tl-msg')).to_have_text('Верно!')
    assert cards.locator('.prompt').all_text_contents()==texts
    assert not errors,errors
    page.close()


def setup_frame(page):
    f = next(f for f in page.frames if "oge10.html" in f.url)
    f.locator('.mode-card[data-id="type2"]').click()
    f.locator('#tlView button').last.click()
    f.locator('.tl-pager').first.get_by_label("Страница 1", exact=True).click()
    expect(f.locator('.tl-add')).to_have_count(10)
    return f


def check_board(context):
    page, errors = fixture.open_board(context)
    page.on("console", lambda m: print(m.text[:180]) if '[trainer list]' in m.text else None)
    fixture.open_trainer(page,"oge10","oge10.html")
    f = setup_frame(page)
    # Под правой колонкой инструментов панели не должно быть стрелки заголовка.
    assert f.evaluate("""()=>document.querySelector('h1 .exam-nav-btn:last-of-type')
      .getBoundingClientRect().right<=innerWidth-56""")
    cards = f.locator(".tl-card")
    ids = f.evaluate("()=>__trainerList.rows().map(r=>r.id)")
    cards.nth(1).locator('input[type=checkbox]').check()
    cards.nth(3).get_by_text('Открыть отдельно').click()
    expect(f.locator('#tlReturn')).to_be_visible()
    f.locator('#tlReturn').click()
    expect(cards.nth(1).locator('input[type=checkbox]')).to_be_checked()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(1)")
    cards.nth(2).locator(".tl-add").click()
    page.wait_for_function("()=>B.objects.length===1 && !trainersAddBtn.disabled")
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(1)")
    f.locator(".tl-pager").first.get_by_label("Страница 8").click()
    cards.nth(3).locator('input[type=checkbox]').check()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(2)")
    page.locator('#bdTrainersAddBtn').click()
    page.wait_for_function("()=>B.objects.length===3 && !trainersAddBtn.disabled")
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(0)")
    objects = page.evaluate("""()=>B.objects.map(o=>[o.tkey,o.gen.snap.curTask.fipi,o.gen.html.includes(o.gen.snap.curTask.fipi),
          !!o.task.hot,!!o.sol,Number(o.task.fields[0].value)===o.gen.snap.curTask.answer])""")
    assert objects == [['fipi:oge:'+ids[i],ids[i],True,True,True,True] for i in [2,1,73]]
    cards.first.locator(".tl-manual").click()
    page.locator(".bd-ghost-pin").click()
    page.wait_for_function("()=>B.objects.length===4 && !trainersManualBtn.disabled")
    assert page.evaluate("B.objects[3].tkey") == 'fipi:oge:'+ids[70]
    f.get_by_text("Выбрать страницу", exact=True).click()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(4)")
    page.locator('#bdTrainersManualBtn').click()
    page.locator(".bd-ghost-cancel").click()
    expect(page.locator('#bdTrainersManualBtn')).to_be_enabled()
    assert page.evaluate("B.objects.length") == 4
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(4)")
    f.get_by_text("Выбрать все (74)", exact=True).click()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text("(74)")
    f.get_by_text("Снять выбор", exact=True).click()
    f.get_by_role('button',name='Добавить 10 заданий').click()
    data=f.evaluate("()=>__trainerList.rows().slice(74).map(r=>r.task.prompt)")
    for i in range(4,10):
        cards.nth(i).locator('input[type=checkbox]').check()
    f.locator('.tl-pager').first.get_by_label('Страница 9',exact=True).click()
    f.get_by_text("Выбрать страницу", exact=True).click()
    expect(page.locator('#bdTrainersAddBtn')).to_contain_text('(10)')
    page.locator('#bdTrainersAddBtn').click()
    page.wait_for_function("()=>B.objects.length===14 && !trainersAddBtn.disabled",timeout=45000)
    assert page.evaluate("B.objects.slice(4).map(o=>o.gen.snap.curTask.prompt)")==data
    assert page.evaluate("()=>bdTrainersIframe.getBoundingClientRect().bottom<=bdTrainersActions.getBoundingClientRect().top+1")
    f.locator("#tlView button").first.click()
    expect(page.locator("#bdTrainersRefreshBtn")).to_be_visible()
    page.locator('#bdTrainersAddBtn').click()
    page.wait_for_function("()=>B.objects.length===15")
    assert not errors,errors
    page.close()


def check_remote(context):
    board, errors = fixture.open_board(context)
    board.evaluate("()=>{boardLink.linkLocalPanel(); setTrainersPanel('collapsed');}")
    page = context.new_page()
    page.goto(fixture.BASE+"/boards-panel.html")
    page.wait_for_function("()=>document.getElementById('bpStatusText').textContent.includes('Подключено')")
    page.evaluate("()=>__boardPanel.openTrainer('oge10','oge10.html','№10')")
    page.wait_for_function("()=>[...document.querySelectorAll('iframe')].some(f=>f.contentWindow.__trainerList?.panel)")
    f=setup_frame(page)
    rows=f.locator(".tl-card")
    ids=f.evaluate("()=>__trainerList.rows().map(r=>r.id)")
    rows.nth(1).locator('.tl-add').click()
    board.wait_for_function("()=>B.objects.length===1")
    rows.nth(2).locator('.tl-manual').click()
    board.locator(".bd-ghost-pin").click()
    board.wait_for_function("()=>B.objects.length===2")
    assert board.evaluate('B.objects.map(o=>o.tkey)')==['fipi:oge:'+ids[1],'fipi:oge:'+ids[2]]
    assert not errors, errors
    board.close()
    page.close()


def check_lesson(context):
    import test_prompt54_trainer_sync_and_cards as session
    errors = []
    teacher = session.new_page(context, errors)
    teacher.goto(fixture.BASE+"/oge10.html")
    code = session.wait_code(teacher)
    teacher.locator('.mode-card[data-id="type2"]').click()
    teacher.locator('#tlView button').last.click()
    teacher.locator('.tl-pager').first.get_by_label('Страница 8').click()
    teacher.wait_for_timeout(650)
    pupil = session.new_page(context, errors)
    pupil.goto(fixture.BASE+"/oge10.html?s="+code)
    session.wait_code(pupil)
    expect(pupil.locator(".tl-card")).to_have_count(4,timeout=9000)
    expect(teacher.locator(".tl-card")).to_have_count(4)
    card = pupil.locator('.tl-card').first
    value = pupil.evaluate("()=>__trainerList.visible()[0].task.answer")
    card.locator('.tl-input').fill(str(value))
    card.locator('.tl-check').click()
    expect(teacher.locator('.tl-msg').first).to_have_text('Верно!',timeout=6500)
    teacher.get_by_role("button",name="Добавить 10 заданий").click()
    expect(pupil.locator('.tl-card')).to_have_count(10,timeout=7000)
    assert pupil.locator(".tl-card .prompt").all_text_contents() == teacher.locator(".tl-card .prompt").all_text_contents()
    teacher.locator('.tl-pager').first.get_by_label('Страница 9').click()
    expect(pupil.locator('.tl-card')).to_have_count(4,timeout=7000)
    teacher.locator('.tl-pager').first.get_by_label('Страница 8').click()
    expect(pupil.locator('.tl-msg').first).to_have_text('Верно!',timeout=6000)
    teacher.locator('#tlView button').first.click()
    teacher.locator('#tabExam').click()
    expect(pupil.locator('#tlList')).to_be_hidden(timeout=7000)
    expect(pupil.locator('#tabExam')).to_have_attribute('aria-pressed','true',timeout=7000)
    teacher.locator('#tlView button').last.click()
    expect(pupil.locator('#tlList')).to_be_visible(timeout=7000)
    expect(pupil.locator('.submode-tabs')).to_be_hidden()
    assert pupil.evaluate('curSubMode')=='practice'
    assert not errors,errors


def check_modes(context):
    page=context.new_page()
    page.goto(fixture.BASE+'/oge10.html')
    report=page.evaluate("""()=>{
      const count=[];
      for (const id of [...MODES.map(m=>m.id),'random']) {
        startMode(id);
        const progress=localStorage.getItem('fipiMix:done:oge10');
        __trainerList.open();
        const bank=__trainerList.rows(), m=MODES.find(m=>m.id===id);
        if(m?.fipiList && !m.fipiList.every((t,i)=>bank[i]?.id===t.fipi)) throw Error(id);
        if(progress!==localStorage.getItem('fipiMix:done:oge10')) throw Error('Прогресс '+id);
        count.push(document.querySelectorAll('.tl-card').length);
        document.getElementById('backBtn').click();
      }
      return count;
    }""")
    assert len(report)==18 and min(report)>0 and max(report)<=10, report
    # Для включённых только генераторов список тоже растёт десятками по кнопке.
    page.locator('#fipiFilter .fm-btn').click()
    page.locator('#fipiFilter input[data-k="fipi"]').uncheck()
    page.locator('#fipiFilter .fm-btn').click()
    page.locator('.mode-card[data-id="type2"]').click()
    page.locator('#tlView button').last.click()
    expect(page.locator('.tl-card')).to_have_count(10)
    expect(page.locator('.tl-pager').first.get_by_label('Следующая страница')).to_be_disabled()
    page.get_by_role('button',name='Добавить 10 заданий').click()
    expect(page.locator('.tl-bar strong')).to_have_text('11–20 из 20')
    page.get_by_label('По 15 заданий').click()
    assert page.evaluate('()=>__trainerList.rows().length')==20
    assert page.evaluate('()=>__trainerList.rows().every(r=>!r.task.fipi)')
    page.close()


if __name__ == "__main__":
    with fixture.local_server(), sync_playwright() as pw:
        for engine in os.getenv("ENGINES","chromium webkit").split():
            browser=getattr(pw, engine).launch()
            for check in [check_single, check_return, check_lesson, check_modes, check_list, check_board, check_remote]:
                if os.getenv("CHECK") and check.__name__!=os.getenv("CHECK"):
                    continue
                context=browser.new_context()
                context.set_default_timeout(10000)
                context.route("https://**/*",lambda route:route.abort())
                check(context)
                print(engine,check.__name__,"OK",flush=True)
                context.close()
            browser.close()
