"""Ядро на личной доске, реальные банк, редактор и IndexedDB, управляемые ответы моделей."""
import os
from urllib.parse import parse_qs, urlsplit

from test_prompt_ai_harness import REQUEST, ROOT, action, codes, connect, frame, ids, run, send
from test_prompt_ai_window import LITE, URL, expect, menu

NOTE = 'Сохрани конспект «Тренировка» с текстом «Пример и решение.»'


def board_page(home, endpoint, cloud):
    ctx = home.context
    if cloud:
        src = (ROOT / 'boards.html').read_text().replace(
            '<head>', f'<head><meta name="mathh-gigachat-endpoint" content="{endpoint}">', 1)
        ctx.route(URL+'boards.html*', lambda r: r.fulfill(content_type='text/html', body=src))
    board = ctx.new_page()
    board.goto(URL+'boards.html')
    board.evaluate("""async template=>{
      for(const [id,name] of [['lesson-demo','Учебная'],['m1','Максим Орлов'],['m2','Максим Соколов']]){
        DB.boards.push({...template,id,name,objects:[],imageLib:[]});
      }
      await openBoard('lesson-demo');
      commitObjects([{id:'original',type:'text',content:'Прежний текст',points:[{x:30,y:30}],fontSize:18}]);
      await idbSaveDB();
    }""", LITE)
    menu(board)
    if cloud and os.environ.get('NEMOTRON'):
        board.locator('#mai-nemotron').hover()
        board.locator('#mai-nemotron-auto').click()
    else:
        board.click('#mai-gigachat' if cloud else '#mai-launch')
    expect(board.locator('#mai-prompt')).to_be_enabled(timeout=20000)
    confirm = board.get_by_role('combobox', name='Подтверждение действий ИИ')
    confirm.select_option('ask')
    board.wait_for_function("MathhThemeProfile.aiApprovalPreferences('window-test')[0]==='ask'")
    return board


def prompt(board, text):
    edit = board.locator('#mai-prompt')
    edit.fill(text)
    edit.press('Enter')
    return board.locator('.mai-platform').last


def assert_text(result, text):
    expect(result).to_contain_text(text, timeout=30000)


def note_test(page, ask, mode, loss=None):
    before = page.evaluate("async()=>window.NotesStore?(await NotesStore.listSessions()).length:0")
    mode.select_option('plan')
    out = ask(page, NOTE)
    expect(action(out, 'Передать агенту')).to_be_visible(timeout=20000)
    assert page.evaluate('async()=>(await NotesStore.listSessions()).length') == before
    stale = action(out, 'Передать агенту').element_handle()
    action(out, 'Отмена').click()
    stale.evaluate('el=>el.click()')
    assert page.evaluate('async()=>(await NotesStore.listSessions()).length') == before
    out = ask(page, NOTE)
    expect(action(out, 'Передать агенту')).to_be_visible(timeout=20000)
    action(out, 'Передать агенту').click()
    expect(mode).to_have_value('agent')
    action(out, 'Пауза').click()
    assert_text(out, 'Пауза')
    assert page.evaluate('async()=>(await NotesStore.listSessions()).length') == before
    action(out, 'Продолжить').click()
    if loss:
        page.evaluate("""how=>{
          const add=NotesStore.addPage;
          NotesStore.addPage=async(...args)=>{
            NotesStore.addPage=add;
            if(how==='after')await add(...args);
            throw Error('Учебный сбой');
          };
        }""", loss)
    action(out, 'Подтвердить').evaluate('el=>{el.click();el.click();}')
    assert_text(out, 'Нужна сверка' if loss=='before' else 'Проверено страниц · 1')
    href = out.get_by_role('link', name='Открыть в Mathh').get_attribute('href')
    note_id = parse_qs(urlsplit(href).query)['s'][0]
    state = page.evaluate('''async id=>({n:(await NotesStore.listSessions()).length,
      rows:(await NotesStore.getPages(id)).map(p=>p.objects[0].content)})''', note_id)
    assert state == {'n': before+1, 'rows': [] if loss=='before' else ['Пример и решение.']}, state
    if loss!='before':
        tab=page.context.new_page()
        tab.goto(href)
        assert tab.evaluate('async id=>(await NotesStore.getSession(id)).name',note_id)=='Тренировка'
        tab.close()


def test(browser, cloud, endpoint, provider, live=None):
    original=provider.choose
    def choose(data):
        if data['messages'][-1]['content']==NOTE:
            return 'clarify', {'kind':'notes_new','title':'Тренировка','text':'Пример и решение.'}
        return original(data)
    provider.choose=choose
    def configure(ctx):
        if live:
            html=live.html((ROOT/'index.html').read_text())
            ctx.route(URL+'index.html*',lambda route:route.fulfill(content_type='text/html',body=html))
    home, errors = connect(browser, endpoint, cloud, configure)
    try:
        board = board_page(home, endpoint, cloud)
        board.on('pageerror', lambda error: errors.append(str(error)))
        mode = board.get_by_role('combobox', name='Режим', exact=True)
        mode.select_option('plan')
        out = prompt(board, REQUEST)
        expect(action(out, 'Передать агенту')).to_be_visible(timeout=80000)
        first = codes(out)
        assert len(set(first))==5 and not ids(board)
        if not live:
            size=board.viewport_size
            board.set_viewport_size(dict(width=390,height=844))
            for theme,palette in [('dark',{'id':'phys'}),('light',{'id':'custom','color':'#8c3265'})]:
                board.evaluate('([theme,palette])=>{document.documentElement.dataset.theme=theme;MathhAccent.preview(palette);}',[theme,palette])
                assert out.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            board.set_viewport_size(size)
        action(out, 'Пауза').click()
        assert_text(out, 'Пауза')
        action(out, 'Продолжить').click()
        action(out, 'Передать агенту').click()
        expect(mode).to_have_value('agent')
        assert codes(out)==first and not ids(board)
        action(out, 'Подтвердить').evaluate('el=>{el.click();el.click()}')
        assert_text(out, 'Добавлено 5 заданий')
        assert ids(board)==first
        assert board.evaluate("getCurrentBoard().objects.find(o=>o.id==='original').content")=='Прежний текст'
        if live:
            print('Живая Qwen: личная доска, План → Агент, 5 проверенных карточек',flush=True)
            home.get_by_role('button',name='Выбрать доску',exact=True).click()
            dialog=home.get_by_role('dialog',name='Выбор материала')
            dialog.locator('select').select_option('m1')
            dialog.get_by_role('button',name='Выбрать',exact=True).click()
            expect(home.get_by_role('button',name='Максим Орлов',exact=True)).to_be_visible(timeout=20000)
            home.get_by_role('combobox',name='Режим работы ИИ').select_option('plan')
            out=send(home,REQUEST)
            expect(action(out,'Передать агенту')).to_be_visible(timeout=80000)
            expected=codes(out)
            assert len(set(expected))==5 and not ids(frame(home))
            action(out,'Передать агенту').click()
            action(out,'Подтвердить').click()
            assert_text(out,'Добавлено 5 заданий')
            assert ids(frame(home))==expected and not errors
            print('Живая Qwen: главная, План → Агент, 5 проверенных карточек',flush=True)
            for page,ask,field in [(board,prompt,mode),(home,send,home.get_by_role('combobox',name='Режим работы ИИ'))]:
                field.select_option('plan')
                note=ask(page,NOTE)
                expect(action(note,'Передать агенту')).to_be_visible(timeout=60000)
                assert page.evaluate('async()=>(await NotesStore.listSessions()).length')==(0 if page is board else 1)
                action(note,'Передать агенту').click()
                action(note,'Подтвердить').click()
                assert_text(note,'Сохранён конспект «Тренировка»')
                href=note.get_by_role('link',name='Открыть в Mathh').get_attribute('href')
                note_id=parse_qs(urlsplit(href).query)['s'][0]
                assert page.evaluate('async id=>(await NotesStore.getPages(id))[0].objects[0].content',note_id)=='Пример и решение.'
                print('Живая Qwen: конспект, '+('личная доска' if page is board else 'главная'),flush=True)
            return
        board.evaluate("""()=>{
          const pick=MAI.tasks.pick;
          MAI.tasks.pick=async(args,options)=>options.exclude.length?[]:(await pick(args,options)).slice(0,3);
          window.restorePick=()=>{MAI.tasks.pick=pick;};
        }""")
        out = prompt(board, REQUEST)
        assert_text(out, '3 из 5')
        remaining = codes(out)
        prompt(board, 'Оставь эти три')
        expect(action(out, 'Подтвердить')).to_be_visible(timeout=30000)
        assert codes(out)==remaining
        board.evaluate("""()=>{
          const commit=commitObjects;
          window.commits=0;
          commitObjects=objects=>{
            commits++;
            commit(objects);
            const save=idbSaveDB;
            idbSaveDB=async()=>{idbSaveDB=save; await save(); throw Error('Учебная потеря ответа');};
          };
          restorePick();
        }""")
        action(out, 'Подтвердить').evaluate('el=>{el.click();el.click()}')
        assert_text(out, 'Добавлено 3 задания')
        assert ids(board)==first+remaining and board.evaluate('commits')==1
        out = prompt(board, REQUEST)
        # WebKit может открывать пять карточек дольше стандартных пяти секунд.
        expect(action(out, 'Подтвердить')).to_be_visible(timeout=30000)
        # Воспроизводим изменение перед самым нажатием. Между двумя командами
        # Playwright наблюдатель уже мог убрать устаревшую кнопку.
        expect(action(out, 'Подтвердить')).to_be_enabled()
        action(out, 'Подтвердить').evaluate('''button=>{
          getCurrentBoard().rev=(getCurrentBoard().rev||0)+1;
          button.click();
        }''')
        assert_text(out, 'изменились')
        assert ids(board)==first+remaining
        target = prompt(board, 'Подбери пять заданий ФИПИ ОГЭ №9 и добавь на доску Максима')
        dialog = board.get_by_role('dialog', name='Выбор материала')
        expect(dialog).to_be_visible(timeout=30000)
        assert dialog.locator('select option').count()==3
        assert ids(board)==first+remaining
        dialog.locator('select').select_option('m2')
        dialog.get_by_role('button',name='Выбрать',exact=True).click()
        expect(action(target, 'Подтвердить')).to_be_visible(timeout=30000)
        action(target, 'Подтвердить').click()
        assert_text(target, 'Добавлено 5 заданий')
        assert ids(board)==first+remaining
        editor=next(frame for frame in board.frames if 'agent_workspace' in frame.url)
        assert editor.evaluate('getCurrentBoard().id')=='m2'
        assert len(ids(editor))==5
        note_test(home, send, home.get_by_role('combobox', name='Режим работы ИИ'), 'after')
        note_test(board, prompt, mode, 'before')
        board.goto(URL+'boards.html#board=lesson-demo')
        board.wait_for_function("getCurrentBoard()?.id==='lesson-demo' && viewReady")
        stored=board.evaluate('async id=>(await idbGet(IDB_BOARD_PREFIX+id)).objects.filter(o=>o.task).length','lesson-demo')
        assert stored==8
        expect(board.locator('.run-plan button,.home-agent-result button')).to_have_count(0)
        assert not errors, errors
        print(browser.browser_type.name,'Nemotron' if cloud and os.environ.get('NEMOTRON') else 'GigaChat' if cloud else 'Qwen',
              '— ФИПИ на доске, смена цели и версии, сверка записи, конспекты на главной и доске',flush=True)
    finally:
        provider.choose=original
        home.context.close()


if __name__=='__main__':
    if os.environ.get('LIVE_QWEN'):
        # PYTHONPATH указывает на уже настроенный учебный транспорт MLX.
        import json
        import transport
        from playwright.sync_api import sync_playwright
        from test_prompt_ai_harness import Provider
        with transport.local(),sync_playwright() as pw,pw.chromium.launch() as browser:
            print('Модель',transport.NAME,transport.REV,flush=True)
            try:
                test(browser,False,None,Provider(),transport)
            finally:
                print(json.dumps(transport.records,ensure_ascii=False),flush=True)
    else:
        run(test)
