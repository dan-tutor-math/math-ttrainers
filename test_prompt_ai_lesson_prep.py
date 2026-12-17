"""№80. Штатные каталог и редакторы, вымышленные кабинет и журнал попыток."""
import json
from urllib.parse import unquote

from playwright.sync_api import expect
from test_prompt_ai_harness import ROOT, action, connect, create, frame, ids, run, send
from test_prompt_ai_harness_board import board_page, prompt
from test_prompt_ai_window import URL

REQUEST = ('По последним трём урокам Максима найди трудные темы. '
           'Подготовь доску из 15 заданий и черновик домашней работы. Ничего не отправляй.')
KEY = 'window-test:' + 'm1%3Ar0'


def fixture(ctx,schedule_only=False):
    rows = [
        {'id': 'm1', 'name': 'Максим Орлов', 'grade': '8', 'updated_at': 'v1'},
        {'id': 'm2', 'name': 'Максим Соколов', 'grade': '9', 'updated_at': 'v1'},
    ]
    if not schedule_only:
        ctx.add_init_script('''(() => {
      if (location.origin !== ''' + json.dumps(URL[:-1]) + ''') return;
      if (localStorage.getItem('stage2-seeded')) return;
      localStorage.setItem('stage2-seeded','1');
      const owner='window-test';
      for (let i=0;i<4;i++){
        const startedAt=new Date(2026,1,7-i,10).getTime();
        const row={owner,studentId:'m1',studentName:'Максим Орлов',reportId:'r'+i,
          lessonId:'l'+i,startedAt,endedAt:startedAt+3600000,homeworkVersion:1};
        localStorage.setItem('lessonReports:v1:'+owner+':lesson:m1:r'+i,JSON.stringify(row));
      }
    })()''')

    def script(path, body):
        source = (ROOT / path).read_text()
        ctx.route(URL + path + '*', lambda route: route.fulfill(
            content_type='application/javascript', body=source + '\n' + body))

    script('cabinet-cloud.js', 'window.fixtureStudents=' + json.dumps(rows, ensure_ascii=False) + '''
      CabinetCloud.listStudents=async()=>fixtureStudents;
      CabinetCloud.getStudent=async id=>fixtureStudents.find(row=>row.id===id);
    ''')
    script('schedule-cloud.js', '''
      const fixtureSlots=Array.from({length:4},(_,i)=>({id:'l'+i,day:'2026-02-0'+(7-i),start_min:600,
        dur_min:60,title:'Учебное занятие',my:{student_id:'m1',status:'done'}}));
      ScheduleCloud.listForStudent=async id=>id==='m1'?structuredClone(fixtureSlots):[];
      ScheduleCloud.listRange=async(from,to)=>structuredClone(fixtureSlots.filter(row=>row.day>=from && row.day<=to)
        .map(row=>({...row,people:[row.my]})));
    ''')
    script('student-memory.js', '''
      StudentMemory.fetchLog=async id=>id==='m1'?
        ['4F57B2','1C4217','8DUMMY','BEC321'].flatMap((fipi,i)=>{
          if (window.fixtureIncomplete && i===2) return [];
          const at=new Date(2026,1,7-i,10,5).toISOString();
          const task_key=i===3?'gen:oge9:p4':i===2?
            (window.fixtureShort?'gen:oge9:p1':'gen:oge9:p2'):'fipi:oge:'+fipi;
          return [{id:'bad'+i,event:'bad',at,task_key,lesson_id:'l'+i},
            {id:'ok'+i,event:'ok',at,task_key,lesson_id:'l'+i}];
        }):[];
    ''')


def selected(page, person='m1', request=REQUEST, send_prompt=send):
    output = send_prompt(page, request)
    popup = page.get_by_role('dialog', name='Уточните ученика')
    expect(popup).to_be_visible(timeout=14000)
    selector = popup.get_by_role('combobox', name='Ученик')
    expect(selector).to_contain_text('Максим Орлов')
    expect(selector).to_contain_text('Максим Соколов')
    selector.select_option(person)
    popup.get_by_role('button', name='Выбрать', exact=True).click()
    return output


def saved(page,key=KEY):
    return page.evaluate('key=>LessonHomework.draft(key)', key)


def instances(page):
    return page.evaluate("""async() => {
      if (!indexedDB.databases || !(await indexedDB.databases()).some(db=>db.name==='mathh-local-cards')) return 0;
      const request=indexedDB.open('mathh-local-cards');
      const db=await new Promise((ok,bad)=>{ request.onsuccess=()=>ok(request.result); request.onerror=bad; });
      try {
        const count=db.transaction('instances').objectStore('instances').count();
        return await new Promise((ok,bad)=>{ count.onsuccess=()=>ok(count.result); count.onerror=bad; });
      } finally { db.close(); }
    }""")


def refusals(page):
    page.evaluate('window.fixtureShort=true')
    output = selected(page)
    expect(output).to_contain_text('Подобрано 10 из 15', timeout=65000)
    page.evaluate('window.fixtureShort=false')
    assert ids(frame(page)) == [] and saved(page) is None

    approval = page.get_by_role('combobox', name='Подтверждение действий ИИ')
    approval.select_option('review')
    page.wait_for_function("MathhThemeProfile.aiApprovalPreferences('window-test')[0]==='review'")
    output = selected(page)
    expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
    approval.select_option('ask')
    expect(output).to_contain_text('Изменились разрешения')
    assert ids(frame(page)) == [] and saved(page) is None

    output = selected(page)
    expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
    page.evaluate("fixtureStudents[0].archived_at='2026-03-01'")
    action(output, 'Передать агенту').click()
    expect(output).to_contain_text('доступ к ней изменились')
    page.evaluate("delete fixtureStudents[0].archived_at")
    assert ids(frame(page)) == [] and saved(page) is None

    output = selected(page)
    expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
    frame(page).evaluate("commitObjects([{id:'teacher-change',type:'text',content:'Правка преподавателя',points:[[20,20]],fontSize:18}])")
    action(output, 'Передать агенту').click()
    expect(output).to_contain_text('Доска или урок изменились')
    assert ids(frame(page)) == [] and saved(page) is None

    output = selected(page)
    expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
    action(output, 'Передать агенту').click()
    expect(action(output, 'Подтвердить')).to_be_visible()
    page.evaluate('''() => {
      window.originalDraftWrite=LessonHomework.writeDraft;
      LessonHomework.writeDraft=async()=>{throw Error('Учебный сбой до записи черновика');};
    }''')
    action(output, 'Подтвердить').click()
    expect(output).to_contain_text('Черновик домашней не подтверждён', timeout=65000)
    expect(output.get_by_role('link', name='Открыть доску')).to_be_visible()
    expect(output.get_by_role('link', name='Открыть черновик домашней')).to_have_count(0)
    assert len(ids(frame(page))) == 15 and saved(page) is None
    page.evaluate('() => {LessonHomework.writeDraft=originalDraftWrite;}')
    return frame(page).evaluate('getCurrentBoard().id')


def check(browser, cloud, endpoint, provider):
    page, errors = connect(browser, endpoint, cloud, fixture)
    try:
        page.get_by_role('combobox', name='Подтверждение действий ИИ').select_option('ask')
        create(page)
        frame(page).wait_for_function("getCurrentBoard()?.name==='Учебная'")
        mode = page.get_by_role('combobox', name='Режим работы ИИ')
        mode.select_option('plan')
        output = selected(page, 'm2')
        expect(output).to_contain_text('недостаточно истории')
        assert ids(frame(page)) == [] and saved(page) is None

        page.evaluate('window.fixtureIncomplete=true')
        output = selected(page)
        expect(output).to_contain_text('событий попыток: 0')
        page.evaluate('window.fixtureIncomplete=false')
        assert ids(frame(page)) == [] and saved(page) is None

        output = selected(page)
        expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
        expect(output).to_contain_text('Учебная')
        expect(output).to_contain_text('15 заданий')
        expect(output).not_to_contain_text('4 февр.')
        if browser.browser_type.name == 'chromium' and not cloud:
            size=page.viewport_size
            page.set_viewport_size({'width':390,'height':844})
            for theme,palette in [('dark',{'id':'phys'}),('light',{'id':'custom','color':'#8c3265'})]:
                page.evaluate('([theme,palette])=>{document.documentElement.dataset.theme=theme;MathhAccent.preview(palette);}',
                              [theme,palette])
                assert output.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            output.get_by_text('Условия и ключи', exact=True).click()
            expect(output.locator('details[open] ol li')).to_have_count(15)
            page.set_viewport_size(size)
        assert ids(frame(page)) == [] and saved(page) is None
        assert instances(page) == 0
        stale = action(output, 'Передать агенту').element_handle()
        action(output, 'Отменить').click()
        stale.evaluate('el=>el.click()')
        assert ids(frame(page)) == [] and saved(page) is None
        assert instances(page) == 0

        if browser.browser_type.name == 'chromium' and not cloud:
            original = refusals(page)
            create(page, 'Запасная')
            mode.select_option('plan')
            output = selected(page)
            expect(action(output, 'Сменить доску')).to_be_visible(timeout=65000)
            stale = action(output, 'Передать агенту').element_handle()
            action(output, 'Сменить доску').click()
            popup = page.get_by_role('dialog', name='Выбор материала')
            popup.locator('select').select_option(original)
            popup.get_by_role('button', name='Выбрать', exact=True).click()
            expect(output).to_contain_text('Личная доска «Учебная»')
            expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
            stale.evaluate('el=>el.click()')
            assert len(ids(frame(page))) == 15 and saved(page) is None
            action(output, 'Отменить').click()
            mode.select_option('agent')
            create(page, 'Итоговая')
            mode.select_option('plan')

        output = selected(page)
        expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
        action(output, 'Передать агенту').click()
        expect(action(output, 'Подтвердить')).to_be_visible()
        assert ids(frame(page)) == [] and saved(page) is None
        page.evaluate('''() => {
          const write=LessonHomework.writeDraft;
          window.fixtureWrites=0;
          LessonHomework.writeDraft=async(...args)=>{
            fixtureWrites++;
            await write(...args);
            throw Error('Учебная потеря ответа после сохранения');
          };
        }''')
        if browser.browser_type.name == 'chromium':
            frame(page).evaluate("""()=>{
              const save=idbSaveDB;
              window.fixtureBoardLoss=0;
              idbSaveDB=async(...args)=>{
                if(!getCurrentBoard()?.objects.some(o=>o.task))return save(...args);
                idbSaveDB=save;
                await save(...args);
                fixtureBoardLoss++;
                throw Error('Учебная потеря ответа после сохранения доски');
              };
            }""")
        action(output, 'Подтвердить').evaluate('el=>{el.click();el.click();}')
        expect(output).to_contain_text('версия 1', timeout=65000)
        board_ids = ids(frame(page))
        draft = saved(page)
        assert len(board_ids) == len(set(board_ids)) == 15
        assert draft['version'] == 1 and page.evaluate('fixtureWrites') == 1
        if browser.browser_type.name == 'chromium':
            assert frame(page).evaluate('fixtureBoardLoss') == 1
        editor = draft['editor']
        assert editor['settings']['pickFor'] == ['m1'] and 'issuedTo' not in editor['settings']
        variant, = editor['variants']
        assert variant['code'] is None
        assert [f"oge9-{block['card'].split(':')[1]}" for block in variant['blocks']] == board_ids
        href = output.get_by_role('link', name='Открыть черновик домашней').get_attribute('href')
        assert unquote(href).endswith('works.html#/lesson/m1:r0')
        mode.select_option('chat')
        send(page, 'Скажи «готово»')
        expect(page.locator('.reply').last).to_contain_text('Обсуждение без действий.')
        messages=provider.requests[-1]['messages']
        assert messages[-1]['content']=='Скажи «готово»' and 'Максим' not in json.dumps(messages,ensure_ascii=False)
        works = page.context.new_page()
        works.goto(href)
        expect(works.locator('#edHead')).to_have_text('Домашняя по уроку')
        works.wait_for_function("__works.E.variants[0]?.blocks.length===15")
        works.close()
        assert not errors, errors
        print(browser.browser_type.name,'— три урока, тёзки, пробел, План, 15 кодов, черновик, потеря ответа и повтор',flush=True)
    finally:
        page.context.close()
    if browser.browser_type.name == 'chromium':
        home, errors = connect(browser, endpoint, cloud, lambda ctx:fixture(ctx,schedule_only=True))
        try:
            board = board_page(home, endpoint, cloud)
            board.on('pageerror', lambda error: errors.append(str(error)))
            board.get_by_role('combobox', name='Режим', exact=True).select_option('plan')
            before = len(provider.requests)
            scheduled_key='window-test:m1%3Aschedule-l0'
            output = selected(board, send_prompt=prompt)
            expect(action(output, 'Передать агенту')).to_be_visible(timeout=65000)
            expect(output).to_contain_text('Личная доска «Учебная»')
            assert ids(board) == [] and saved(board,scheduled_key) is None
            action(output, 'Передать агенту').click()
            action(output, 'Подтвердить').click()
            expect(output).to_contain_text('версия 1', timeout=65000)
            assert len(ids(board)) == 15 and len(saved(board,scheduled_key)['editor']['variants'][0]['blocks']) == 15
            work = board.context.new_page()
            work.goto(output.get_by_role('link', name='Открыть черновик домашней').get_attribute('href'))
            expect(work.locator('#edHead')).to_have_text('Домашняя по уроку')
            work.wait_for_function("__works.E.variants[0]?.blocks.length===15")
            work.close()
            assert len(provider.requests) == before and not errors
            print('chromium — цепочка из чата личной доски по расписанию без локального отчёта, без запроса к модели', flush=True)
        finally:
            home.context.close()


if __name__ == '__main__':
    run(check)
