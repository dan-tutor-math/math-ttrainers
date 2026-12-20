"""Одна и та же карточка из банка и из чата до закрепления на личной доске."""
import http.server
from io import BytesIO
import os
from pathlib import Path
import tempfile
import threading

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_approvals import share_preferences
from test_prompt_ai_author_cards import call_event
from test_prompt_ai_window import URL, bridge, setup, settle


def presets(board, notice, result):
    engine = board.context.browser.browser_type.name
    phone = engine == 'webkit'
    board.set_viewport_size(dict(width=390,height=844) if phone else dict(width=1440,height=900))
    board.evaluate("()=>{document.documentElement.dataset.theme='light'; MathhAccent.preview({id:'math'})}")
    before = board.evaluate('getCurrentBoard().objects')
    notice.tap()
    panel = board.locator('.mai-board-drafts')
    scheme = panel.get_by_role('button',name='Схема')
    scheme.click()
    shapes = panel.locator('.mai-block')
    expect(shapes).to_have_count(15)
    field = panel.get_by_role('combobox',name='Размещение')
    direction = panel.get_by_role('combobox',name='Листы')
    more = panel.get_by_role('button',name='Расширенные настройки')
    expect(more).to_have_attribute('aria-expanded','false')
    expect(panel.get_by_role('slider',name='Размер заданий')).to_be_visible()
    expect(direction).to_have_count(0)
    tabs = panel.locator('.mai-page')
    menu = board.get_by_role('listbox',name='Варианты поля «Размещение»')
    field.press('Enter')
    expect(menu).to_be_visible()
    board.keyboard.press('Escape')
    expect(menu).to_be_hidden()
    expect(shapes).to_have_count(15)

    board.set_viewport_size(dict(width=320,height=660))
    assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    field.press('Enter')
    expect(menu).to_be_visible()
    color=menu.evaluate("el=>getComputedStyle(el).color")
    board.evaluate("()=>{document.documentElement.dataset.theme='dark';MathhAccent.preview({id:'phys'})}")
    settle(board)
    assert menu.evaluate("el=>getComputedStyle(el).color")!=color
    color=field.evaluate("el=>getComputedStyle(el).getPropertyValue('--mathh-accent-text')")
    board.evaluate("MathhAccent.preview({id:'custom',color:'#b34378'})")
    assert field.evaluate("el=>getComputedStyle(el).getPropertyValue('--mathh-accent-text')")!=color
    board.keyboard.press('Escape')
    board.emulate_media(reduced_motion='reduce')
    more.tap()
    settle(board)
    expect(direction).to_be_visible()
    assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert panel.locator('.mai-advanced').evaluate("el=>getComputedStyle(el).transitionDuration")=='0s'
    more.tap()
    board.emulate_media(reduced_motion='no-preference')
    board.evaluate("()=>{document.documentElement.dataset.theme='light';MathhAccent.preview({id:'math'})}")
    board.set_viewport_size(dict(width=390,height=844) if phone else dict(width=1440,height=900))

    def geometry():
        settle(board)
        board.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        return board.locator('.mai-ghosts .bd-ghost').evaluate_all("""els=>els.map(el=>{
          const p=screenToWorld(parseFloat(el.style.left),parseFloat(el.style.top));
          return [p.x,p.y,parseFloat(el.style.width)/cam.zoom,parseFloat(el.style.height)/cam.zoom];
        })""")

    def snapshot(mode):
        if not os.getenv('MATHH_SHOTS'):
            return
        board.mouse.move(1,1)
        settle(board)
        name=('Телефон' if phone else 'Компьютер')+' — '+mode+'.png'
        board.screenshot(path=Path(os.environ['MATHH_SHOTS'])/name)

    def check(mode,counts):
        expect(shapes).to_have_count(15)
        assert panel.locator('.mai-sheet').evaluate_all("maps=>maps.map(m=>m.querySelectorAll('button').length)")==counts
        expect(panel.locator('.mai-position-error')).to_be_empty()
        assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        assert board.evaluate('getCurrentBoard().objects')==before
        snapshot(mode)

    width,height=board.evaluate('[sheetWpx(),sheetHpx()]')
    check('Исходная',[14,1])
    for key,label,counts,cols in [('tight','Вплотную',[15],4),('below','Место снизу',[8,7],4),
                                  ('right','Место справа',[10,5],2),('both','Снизу и справа',[4,4,4,3],2)]:
        field.tap()
        expect(menu).to_be_visible()
        if key=='tight':
            snapshot('Пресеты')
        menu.get_by_role('option',name=label,exact=True).click()
        expect(field).to_have_value(key)
        check(key,counts)
        coords=geometry()
        x,y,w,h=coords[0]
        dx=coords[1][0]-x-w
        dy=coords[cols][1]-y-h
        assert abs(dx-(.75*w if key in ('right','both') else 12))<.1,dx
        assert abs(dy-(.75*w if key in ('below','both') else 12))<.1,dy
    assert abs(coords[4][0]-coords[0][0]-width)<.1
    assert abs(coords[4][1]-coords[0][1])<.1
    more.click()
    expect(more).to_have_attribute('aria-expanded','true')
    settle(board)
    assert panel.locator('.mai-advanced').evaluate("el=>el.clientHeight>120 && parseFloat(getComputedStyle(el).transitionDuration)>0")
    direction.press('Enter')
    board.get_by_role('listbox',name='Варианты поля «Листы»').get_by_role('option',name='Вниз ↓').click()
    check('down',[4,4,4,3])
    coords=geometry()
    assert abs(coords[4][1]-coords[0][1]-height)<.1
    assert abs(coords[4][0]-coords[0][0])<.1
    tabs.nth(1).click()
    expect(panel.locator('.mai-sheet:visible button').first).to_have_text('5')
    snapshot('Лист 2')
    shapes.nth(4).tap()
    tabs.last.click()
    panel.get_by_role('button',name='Перенести сюда').click()
    check('Перенос',[4,3,4,4])
    assert abs(geometry()[4][1]-coords[12][1])<height
    # Возврат к пресету рассчитывает всё заново. Размеры и порядок заданий сохраняются.
    field.select_option('source')
    field.select_option('both')
    check('down',[4,4,4,3])
    if not phone:
        direction.select_option('right')
    expected=geometry()
    # Нельзя прислать чужой лист, наложить две карточки или занять лист с записями.
    assert board.evaluate("""async pts=>{
        const {validPositions,sheetTile}=await import('./astra/placement.js?v=95');
        const b=getCurrentBoard(),w=sheetWpx(),h=sheetHpx(),origin=sheetTile(0,0);
        const ps=pts.map(([x,y,a,z])=>({col:Math.floor(x/w)-origin.col,row:origin.row-Math.floor(y/h),
          x:x%w,y:y%h,w:a,h:z,axis:pts[4][0]-pts[0][0]>w/2?'right':'down'}));
        const source=[{col:ps[0].col,row:ps[0].row,items:ps}];
        const valid=p=>validPositions(source,p,b);
        return valid(ps) && !valid(ps.with(0,ps[1])) && !valid(ps.with(0,{...ps[0],col:ps[0].col+17})) &&
          !validPositions(source,ps,{objects:[{type:'image',points:[{x:pts[0][0],y:pts[0][1]}],w:20,h:20}]});
    }""",expected)
    gap_x=panel.get_by_role('slider',name='По горизонтали')
    gap_y=panel.get_by_role('slider',name='По вертикали')
    size=panel.get_by_role('slider',name='Размер заданий')
    expect(size).to_have_value('100')
    cell=board.evaluate('getCurrentBoard().cellSize')
    def assert_layout(pts,cols,ratio):
        x,y,w,h=pts[0]
        assert abs(pts[1][0]-x-w-4*cell)<.1
        assert abs(pts[cols][1]-y-h-8*cell)<.1
        for p,start in zip(pts,expected):
            assert abs(p[2]-start[2]*ratio)<.1 and abs(p[3]-start[3]*ratio)<.1
    # Жест по дорожке, клавиатура и точное значение меняют те же параметры.
    gap_x.tap(position=dict(x=25,y=16))
    expect(field).to_have_value('custom')
    expect(gap_y).to_have_value('13.75')
    gap_x.fill('4')
    gap_y.fill('8')
    gap_y.press('ArrowRight')
    expect(gap_y).to_have_value('8.25')
    gap_y.press('ArrowLeft')
    gap_y.blur()
    assert_layout(geometry(),3,1)
    check('До',[9,6])
    size.fill('75')
    size.blur()
    check('После',[12,3])
    assert_layout(geometry(),4,.75)
    # Обратное движение не накапливает погрешность и не меняет отступы.
    size.fill('100')
    assert_layout(geometry(),3,1)
    size.fill('75')
    direction.select_option('right' if phone else 'down')
    direction.select_option('down' if phone else 'right')
    expect(size).to_have_value('75')
    expect(gap_x).to_have_value('4')
    expect(gap_y).to_have_value('8')
    assert_layout(geometry(),4,.75)
    name=panel.get_by_role('textbox',name='Название пресета')
    save=panel.get_by_role('button',name='Сохранить пресет')
    name.fill('Уравнения ОГЭ')
    name.blur()
    snapshot('Расширенные')
    save.click()
    status=panel.locator('.mai-preset-status')
    expect(status).to_contain_text('Пресет сохранён')
    expect(field).to_have_value('saved:уравнения огэ')
    update=panel.get_by_role('button',name='Обновить пресет')
    copy=panel.get_by_role('button',name='Сохранить как новый')
    delete=panel.get_by_role('button',name='Удалить',exact=True)
    expect(name).to_have_value('Уравнения ОГЭ')
    snapshot('Управление')
    copy.tap()
    name.fill(' уравнения огэ ')
    name.press('Enter')
    expect(status).to_contain_text('название уже занято')
    name.fill('Уравнения')
    save.tap()
    expect(field).to_have_value('saved:уравнения')
    name.fill('Вплотную')
    name.press('Enter')
    expect(status).to_contain_text('название уже занято')
    name.fill('Уравнения ОГЭ')
    update.tap()
    expect(status).to_contain_text('название уже занято')
    name.fill('Уравнения с разбором')
    name.blur()
    snapshot('Переименование')
    update.tap()
    expect(field).to_have_value('saved:уравнения с разбором')
    expect(status).to_contain_text('обновлён')
    assert_layout(geometry(),4,.75)
    gap_x.fill('6')
    gap_y.fill('10')
    size.fill('85')
    size.blur()
    snapshot('Изменение')
    update.tap()
    expect(status).to_contain_text('обновлён')
    field.select_option('tight')
    expect(delete).to_have_count(0)
    expect(update).to_have_count(0)
    field.select_option('saved:уравнения с разбором')
    expect(gap_x).to_have_value('6')
    expect(gap_y).to_have_value('10')
    expect(size).to_have_value('85')
    snapshot('Обновлено')
    edited=geometry()
    remove_box=delete.bounding_box()
    delete.tap()
    confirm_box=delete.bounding_box()
    assert confirm_box['x']+confirm_box['width']<remove_box['x']
    expect(panel.get_by_role('group',name='Удаление пресета')).to_contain_text('Удалить пресет «Уравнения с разбором»?')
    snapshot('Удаление')
    board.keyboard.press('Escape')
    expect(update).to_be_visible()
    delete.tap()
    panel.get_by_role('button',name='Оставить').tap()
    expect(field).to_have_value('saved:уравнения с разбором')
    delete.tap()
    panel.get_by_role('group',name='Удаление пресета').get_by_role('button',name='Удалить').tap()
    expect(status).to_contain_text('Пресет удалён')
    expect(field).to_have_value('custom')
    expect(field.locator('optgroup option')).to_have_count(1)
    assert geometry()==edited
    assert board.evaluate('getCurrentBoard().objects')==before
    field.select_option('saved:уравнения огэ')
    expect(name).to_have_value('Уравнения ОГЭ')
    assert_layout(geometry(),4,.75)
    more.click()
    settle(board)
    expect(direction).to_have_count(0)
    snapshot('Кратко')
    field.press('Enter')
    expect(menu.get_by_role('option',name='Уравнения ОГЭ',exact=True)).to_be_visible()
    snapshot('Список')
    board.keyboard.press('Escape')
    field.select_option('tight')
    field.tap()
    menu.get_by_role('option',name='Уравнения ОГЭ',exact=True).click()
    expect(field).to_have_value('saved:уравнения огэ')
    assert_layout(geometry(),4,.75)
    expected=geometry()
    assert board.evaluate('getCurrentBoard().objects')==before
    scheme.click()
    expect(board.locator('.mai-ghosts .bd-ghost:visible')).to_have_count(15)
    snapshot('На холсте')
    pin=panel.get_by_role('button',name='Подтвердить')
    old=pin.element_handle()
    pin.click()
    old.evaluate('el=>el.click()')
    expect(result).to_contain_text('Добавлено на доску «Алгебра»',timeout=20000)
    board.wait_for_function('getCurrentBoard().objects.filter(o=>o.task).length===15')
    saved=board.evaluate("getCurrentBoard().objects.filter(o=>o.task).map(o=>[o.points[0].x,o.points[0].y,o.w,o.h,o.locked])")
    assert len(saved)==15
    for target,actual in zip(expected,saved):
        assert actual[-1] and all(abs(v-a)<.1 for v,a in zip(target,actual)),(target,actual)
    print(engine,'15 заданий, 4 пресета, перенос, выбранное направление и закрепление прошли',flush=True)


def run(browser,count=1):
    quantity='одно задание' if count==1 else '15 заданий'
    request='Подбери '+quantity+' ОГЭ №9'
    def model(data):
        name, args = {
            'Создай доску Алгебра': ('new_board', {'name': 'Алгебра'}),
            'Подбери шесть заданий ОГЭ №9': ('clarify', {'kind':'task_pick','source':'fipi','number':9,'count':6}),
            request: ('clarify', {'kind':'task_pick','source':'fipi','number':9,'count':count}),
            'Перенеси подборку на доску «Алгебра»': ('clarify', {'kind':'board_from_pick','target':'Алгебра'}),
        }[data['messages'][-1]['content']]
        yield call_event(name, args)
        yield {'done': True, 'model': bridge.MODEL}

    bridge.generate = model
    home, _, errors, _ = setup(browser, 'index.html')
    home.emulate_media(reduced_motion='reduce')
    try:
        share_preferences(home)
        home.click('#returnAI')
        home.get_by_role('combobox', name='Подтверждение действий ИИ').select_option('review')
        home.wait_for_function("MathhThemeProfile.aiApprovalPreferences('window-test')[0]==='review'")
        result = home.locator('.home-agent-result').last
        def ask(text, reply):
            home.locator('#question').fill(text)
            home.locator('#question').press('Enter')
            expect(result).to_contain_text(reply, timeout=20000)
        ask('Создай доску Алгебра', 'Создана личная доска «Алгебра»')
        ask(request, f'Подобрано заданий · {count}')
        ask('Перенеси подборку на доску «Алгебра»', f'Заданий к добавлению · {count}')
        with home.context.expect_page() as tab:
            result.get_by_role('link', name='Открыть «Алгебра»').click()
        board = tab.value
        board.on('pageerror', lambda e: errors.append(str(e)))
        board.set_viewport_size(dict(width=1440,height=900))
        notice = board.get_by_role('button', name='1 задание от Harness' if count==1 else '15 заданий от Harness')
        expect(notice).to_be_visible(timeout=15000)
        if board.locator('#agPillCollapse').is_visible():
            board.click('#agPillCollapse')
        if count>1:
            presets(board,notice,result)
            stored,=board.evaluate("async()=> (await CabinetCloud.getSettings('window-test')).harnessLayoutPresets.items")
            assert set(stored)=={'name','x','y','columns','scale','axis','version'}
            assert not board.evaluate("localStorage.getItem('mathh:astra:layout-presets:v1:window-test')")
            assert board.evaluate("""async()=>{
                const {layoutPresets}=await import('./astra/layout-presets.js');
                const life=new AbortController(), select=document.createElement('select');
                const lib=layoutPresets('other-teacher',select,life.signal,{valid:()=>true,changed(){},notice(){}});
                await lib.refresh();
                life.abort();
                return select.options.length===0;
            }""")
            before=board.evaluate('getCurrentBoard().objects')
            ask('Подбери шесть заданий ОГЭ №9','Подобрано заданий · 6')
            ask('Перенеси подборку на доску «Алгебра»','Заданий к добавлению · 6')
            notice=board.get_by_role('button',name='6 заданий от Harness')
            expect(notice).to_be_visible(timeout=15000)
            notice.tap()
            panel=board.locator('.mai-board-drafts')
            panel.get_by_role('button',name='Схема').tap()
            expect(panel.locator('.mai-block')).to_have_count(6)
            field=panel.get_by_role('combobox',name='Размещение')
            expect(field).to_have_value('source')
            expect(field.locator('optgroup option')).to_have_count(1)
            field.tap()
            board.get_by_role('listbox',name='Варианты поля «Размещение»').get_by_role('option',name='Уравнения ОГЭ',exact=True).tap()
            expect(panel.get_by_role('slider',name='Размер заданий')).to_have_value('75')
            panel.get_by_role('button',name='Расширенные настройки').tap()
            settle(board)
            expect(panel.get_by_role('slider',name='По горизонтали')).to_have_value('4')
            expect(panel.get_by_role('slider',name='По вертикали')).to_have_value('8')
            expect(panel.get_by_role('combobox',name='Листы')).to_have_value('down' if browser.browser_type.name=='webkit' else 'right')
            # Другая вкладка меняет данные, пока в первой открыт вопрос об удалении.
            board.set_viewport_size(dict(width=320,height=660))
            board.evaluate("()=>{document.documentElement.dataset.theme='dark';MathhAccent.preview({id:'phys'})}")
            settle(board)
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            panel.get_by_role('button',name='Удалить',exact=True).tap()
            old=panel.get_by_role('group',name='Удаление пресета').get_by_role('button',name='Удалить').element_handle()
            assert home.evaluate('''async() => {
              const {layoutPresets}=await import('./astra/layout-presets.js');
              const life=new AbortController(), select=document.createElement('select');
              const lib=layoutPresets('window-test',select,life.signal,{valid:()=>true,changed(){},notice(){}});
              await lib.refresh();
              const old=lib.find('saved:уравнения огэ');
              const saved=await lib.save(old.name,{...old,scale:90},old);
              life.abort();
              return !saved.error;
            }''')
            expect(panel.locator('.mai-preset-status')).to_contain_text('другой вкладке')
            old.evaluate('el=>el.click()')
            field.select_option('saved:уравнения огэ')
            expect(panel.get_by_role('slider',name='Размер заданий')).to_have_value('90')
            panel.get_by_role('button',name='Отмена').tap()
            expect(panel).to_have_count(0)
            assert board.evaluate('getCurrentBoard().objects')==before
            print(browser.browser_type.name,'именной пресет перенесён на 6 заданий, отмена без изменений')
            assert not errors,errors
            return
        before = board.evaluate('getCurrentBoard().objects')
        assert not errors,errors
        board.evaluate("()=>{setTrainersPanel('open');openTrainerInPanel('oge9','oge9.html','oge9')}")
        board.wait_for_function("()=>!!trainersIframe.contentWindow.__trainerCatalog?.list")
        assert board.evaluate("""async()=>{const nav=trainersIframe.contentWindow.__trainerCatalog;
          const unit=(await nav.list(9)).find(u=>u.fipi?.includes('4F57B2'));
          return (await nav.openAt(unit.id,unit.fipi.indexOf('4F57B2'),9)).ok}""")
        settle(board)
        board.click('#bdTrainersManualBtn')
        board.wait_for_function('()=>!!placeGhost',timeout=15000)
        ghost = board.locator('.bd-ghost')
        bar = board.locator('.bd-ghost-bar')
        engine = browser.browser_type.name
        def capture(label, clip=None):
            board.mouse.move(2,2)
            expect(bar).to_be_visible()
            expect(ghost.locator('.bd-ghost-h')).to_have_count(4)
            expect(ghost.locator('.bd-ghost-s')).to_have_count(2)
            ghost.locator('img').evaluate('img=>img.decode()')
            settle(board)
            g,b = ghost.bounding_box(),bar.bounding_box()
            if clip is None:
                clip = dict(x=int(g['x'])-32,y=int(g['y'])-32,width=int(g['width'])+66,
                            height=int(b['y']+b['height']-g['y'])+66)
            path = Path(os.environ['MATHH_SHOTS'])/(engine+'-'+label+'.png') if os.getenv('MATHH_SHOTS') else None
            raw = board.screenshot(path=path,clip=clip)
            return Image.open(BytesIO(raw)).convert('RGB'),clip,(g,b)
        bank,clip,boxes = capture('bank')
        board.click('.bd-ghost-cancel')
        expect(ghost).to_have_count(0)
        board.evaluate("setTrainersPanel('collapsed')")
        settle(board)
        # При сворачивании самого тренажёра WebKit иногда откладывает одно
        # уведомление ResizeObserver. После приёма из чата ошибок быть не должно.
        native_errors = errors.copy()
        if native_errors:
            print(engine,'банк до приёма из чата',native_errors)
            assert engine=='webkit' and native_errors==['ResizeObserver loop completed with undelivered notifications.']
        notice.click()
        ai,_,actual = capture('ai',clip)
        assert actual==boxes, (actual,boxes)
        diff = ImageChops.difference(bank,ai)
        assert diff.getbbox() is None, diff.getbbox()
        print(engine, 'карточка и рамка совпали до пикселя',bank.size,flush=True)

        def drag(selector,dx,dy):
            box=ghost.locator(selector).bounding_box()
            x,y=box['x']+box['width']/2,box['y']+box['height']/2
            board.mouse.move(x,y)
            board.mouse.down()
            board.mouse.move(x+dx,y+dy,steps=8)
            board.mouse.up()
        scheme=board.get_by_role('button',name='Схема')
        scheme.click()
        expect(board.locator('.mai-adjust input')).to_have_count(1)
        size=board.get_by_role('slider',name='Размер заданий')
        size.fill('60')
        settle(board)
        assert abs(ghost.bounding_box()['width']-boxes[0]['width']*.6)<1
        size.fill('100')
        scheme.click()
        settle(board)
        drag('[data-c=se]',-44,-26)
        shrunk=ghost.bounding_box()
        assert shrunk['width']<boxes[0]['width']-35
        src=ghost.locator('img').get_attribute('src')
        drag('[data-s=e]',62,0)
        pin=bar.get_by_role('button',name='Закрепить')
        expect(pin).to_be_enabled(timeout=15000)
        expect(board.locator('.mai-position-error')).to_be_empty()
        changed=ghost.locator('img').get_attribute('src')
        size=ghost.bounding_box()
        assert changed!=src and size['width']>shrunk['width']+55
        assert board.evaluate('getCurrentBoard().objects')==before
        pin.click()
        expect(result).to_contain_text('Добавлено на доску «Алгебра»',timeout=20000)
        board.wait_for_function('getCurrentBoard().objects.some(o=>o.task)')
        saved,=[o for o in board.evaluate('getCurrentBoard().objects') if o.get('task')]
        assert saved['locked'] and saved['task']['hot'] and saved['src']==changed
        assert abs(saved['w']-size['width'])<.1 and abs(saved['h']-size['height'])<.1
        assert errors==native_errors,errors
    finally:
        home.context.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1', 0), bridge.Handler) as server, sync_playwright() as pw:
        bridge.PORT = server.server_port
        bridge.ORIGIN = bridge.SITE = URL[:-1]
        bridge.HOME = Path(tmp)
        bridge.runtime.STATUS['state'] = 'ready'
        bridge.runtime.get = lambda path: {'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine in (pw.chromium, pw.webkit):
                with engine.launch() as browser:
                    run(browser)
                    run(browser,15)
        finally:
            server.shutdown()
