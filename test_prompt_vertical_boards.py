"""Вертикальная доска, правила краёв и перенос между редактируемыми материалами."""
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

import test_prompt15_works_stage1 as env

env.PORT = int(os.environ.get('MATHH_TEST_PORT', '19394'))
BASE = f"http://127.0.0.1:{env.PORT}"


def serve_workspace(ctx):
    root = Path(__file__).resolve().parent

    def serve(route):
        path = (root / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if path.name == 'supabase-js.umd.js':
            route.fallback()
        elif path.is_relative_to(root) and path.is_file():
            content_type = 'text/javascript' if path.suffix in {'.js', '.mjs'} else (
                mimetypes.guess_type(path)[0] or 'application/octet-stream'
            )
            route.fulfill(path=path, content_type=content_type)
        else:
            route.fulfill(status=404, body='')

    ctx.route(f'{BASE}/**', serve)


def boot(page):
    page.goto(f"{BASE}/boards.html")
    page.wait_for_function('typeof boardsAppBoot === "function"')
    page.evaluate("""() => {
      document.querySelector('#authGate').style.display = 'none';
      boardsAppBoot();
      document.querySelector('#screenList').style.display = 'flex';
    }""")
    page.wait_for_function("getDB() && document.getElementById('blBoardType').offsetWidth > 0")


def assert_dialog_layout(page, selector):
    dialog = page.locator(selector)
    dialog.wait_for(state='visible')
    box = dialog.bounding_box()
    width, height = page.evaluate('[innerWidth, innerHeight]')
    assert abs(box['x'] + box['width'] / 2 - width / 2) <= 1, box
    assert abs(box['y'] + box['height'] / 2 - height / 2) <= 1, box
    assert dialog.evaluate("el => getComputedStyle(el).backgroundImage.startsWith('linear-gradient(')")


def setup(page):
    page.locator('#blBoardType').click()
    assert_dialog_layout(page, '#vbCreateDialog')
    page.locator('#vbCreateForm button[type=submit]').click()
    page.wait_for_function('boardActive && viewReady && verticalLayout()')
    return page.evaluate('B.id')


def open_settings(page):
    menu = page.locator('#lgMenuToggle')
    if menu.get_attribute('aria-expanded') != 'true':
        menu.click()
    settings = page.locator('[aria-controls="bdSettingsPop"]')
    if settings.get_attribute('aria-expanded') != 'true':
        settings.click()


def pen(page, x1, y1, x2, y2):
    page.evaluate("document.querySelector('[data-tool=pen]').click()")
    page.mouse.move(x1, y1)
    page.mouse.down()
    page.mouse.move(x2, y2, steps=8)
    page.mouse.up()


def check_shared_lesson(browser):
    import test_prompt11_board_stage as session

    session.t11.PORT = env.PORT
    session.BASE = session.t11.BASE = session.P.BASE = BASE
    ctx = browser.new_context()
    serve_workspace(ctx)
    teacher = session.P.participant(ctx, 'T', 1300, 820)
    teacher.goto(f'{BASE}/boards.html?tsnew=QVRTABCD')
    teacher.wait_for_function('window.TrainerSession?.getCode()', timeout=15000)
    print('Тестовый урок открыт.', flush=True)
    teacher.evaluate(session.BOOT_JS)
    teacher.wait_for_function('typeof createBoard === "function" && !!getDB()')
    board_id = teacher.evaluate('createBoard(verticalNewLayout(1, 76, 54)).id')
    teacher.wait_for_function('id => B?.id === id && boardActive && viewReady', arg=board_id)
    code = teacher.evaluate('TrainerSession.getCode()')
    child = session.P.participant(ctx, 'S', 950, 700)
    child.goto(f'{BASE}/boards.html?s={code}')
    session.t11.wait_stage(child)
    student = session.frame(child)
    student.wait_for_function('boardActive && verticalLayout()?.last === 0', timeout=20000)
    print('Ученик открыл вертикальную доску.', flush=True)
    assert student.evaluate("verticalLayout().gap === 0 && verticalEdges().right - verticalEdges().left === sheetWpx()")
    teacher.evaluate("""() => {
      verticalChangeWidth('right', 1);
      verticalApply({gap: 16});
    }""")
    student.wait_for_function('verticalLayout()?.last === 1 && verticalLayout()?.gap === 16', timeout=15000)
    assert student.evaluate('verticalEdges().right - verticalEdges().left === sheetWpx() * 2')
    teacher.evaluate('verticalGoToSheet(3, 0)')
    student.wait_for_function('cam.y < -1000')
    child.reload()
    session.t11.wait_stage(child)
    student = session.frame(child)
    student.wait_for_function('boardActive && verticalLayout()?.last === 1 && verticalLayout()?.gap === 16', timeout=20000)
    assert teacher.evaluate('id => B.id === id', board_id)
    print('Ученик видит смену ширины, отступ и камеру, после входа получает ту же геометрию.')
    ctx.close()


def main():
    with env.sync_playwright() as pw:
        browser = pw[os.environ.get('MATHH_TEST_BROWSER', 'chromium')].launch()
        ctx = env.new_context(browser, cards=True, viewport={'width': 1200, 'height': 850})
        serve_workspace(ctx)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        boot(page)
        original = setup(page)
        assert page.evaluate('verticalLayout().gap') == 0
        assert page.evaluate('boardSheetLimits().first === 0 && boardSheetLimits().last === 0')
        assert page.evaluate('cam.zoom * sheetWpx() < cssW')
        view1 = page.evaluate('({...cam})')
        page.mouse.move(650, 400)
        page.mouse.wheel(250, -1100)
        page.wait_for_function(f'cam.y < {view1["y"]}')
        assert abs(page.evaluate('cam.x') - view1['x']) < .02
        page.evaluate('setZoom(1.3, sheetWpx()/2, cam.y+cssH/2/cam.zoom, cssW/2, cssH/2)')
        x_at_zoom = page.evaluate('cam.x')
        page.mouse.wheel(180, 0)
        page.wait_for_function('x => cam.x > x', arg=x_at_zoom)
        assert page.evaluate('cam.x + cssW/cam.zoom <= verticalEdges().right + .01')
        page.mouse.wheel(0, 2600)
        page.wait_for_function(f'cam.y > {view1["y"]}')
        page.evaluate("verticalFit(true, 0)")
        pen(page, 500, 300, 540, 330)
        assert page.evaluate("B.objects.filter(o=>o.type==='pen').length") == 1
        assert page.evaluate("findContentSheets().length") == 1

        open_settings(page)
        page.locator('#vbAddRight').click()
        page.locator('#vbAddLeft').click()
        assert page.locator('#vbWidth').inner_text() == '3'
        page.evaluate('doUndo()')
        assert page.locator('#vbWidth').inner_text() == '2'
        page.evaluate('doRedo()')
        assert page.locator('#vbWidth').inner_text() == '3'
        thumb = "() => {const host=document.createElement('div'); renderSheetThumb(host, {col:0,row:0}); return host.firstChild.toDataURL();}"
        page_before = page.evaluate(thumb)
        page.locator('#vbGap').fill('18')
        page.wait_for_function('verticalLayout().gap === 18')
        assert page.evaluate(thumb) == page_before
        element = page.locator('#vbFit')
        element.click()
        page.keyboard.press('Escape')
        page.wait_for_function("document.querySelector('#bdSettingsPop').hidden")
        seam = page.evaluate('worldToScreen({x:0,y:sheetHpx()/2})')
        pen(page, seam['x'] - 35, 405, seam['x'] + 35, 433)
        assert page.evaluate("""() => {const o=B.objects.at(-1); return o.points[0].x < 0 && o.points.at(-1).x > 0}""")
        open_settings(page)
        page.locator('#vbRemoveLeft').click()
        assert page.locator('#vbWidth').inner_text() == '3'
        assert 'Перенесите объекты' in page.locator('#vbWidthNote').inner_text()
        page.locator('#vbToDeck').click()
        preview = page.locator('#vbBoardPreview')
        preview.wait_for(state='visible')
        preview.locator('[data-col="-1"][data-row="0"] input').check()
        page.locator('#vbConvertNext').click()
        assert 'объекты на стыках' in page.locator('#vbConvertWarning').inner_text()
        assert page.locator('#vbConvertSubmit').is_disabled()
        assert page.evaluate('selectedConversionSheets(boardConversion)[0].objects.some(o => o.type === "pen" && objectBBox(o).maxX > 0)')
        page.locator('#vbConvertCancel').click()
        open_settings(page)
        page.locator('#vbGap').fill('0')
        page.wait_for_function('verticalLayout().gap === 0')

        # Листы разрежены по высоте. Порядок PDF и выбор показа используют
        # реальные листы, включая отрицательные ряды.
        page.evaluate("""() => {
          B.objects = [verticalLayout()];
          const h = sheetHpx();
          for (const [i, row] of [-1, 0, 2].entries()){
            B.objects.push({id:'s'+i, type:'text', points:[{x:100,y:h*row+140}],
                            fontSize:31, w:170, h:40, content:['Первый','Второй','Третий'][i], color:'--pencil'});
          }
          const cv = document.createElement('canvas');
          cv.width=200; cv.height=100;
          cv.getContext('2d').fillText('3 + 4', 15, 20);
          B.objects.push({id:'exercise',type:'image',points:[{x:350,y:2*h+150}],w:200,h:100,
            src:cv.toDataURL(),task:{kind:'fields',fields:[{id:'ans',type:'num',value:'7'}],
              hot:{w:200,fields:[{x:.08,y:.35,w:.5,h:.3}],check:{x:.65,y:.35,w:.2,h:.3}},
              st:{res:'ok',vals:{ans:'7'}}}});
          saveDB();
        }""")
        assert page.evaluate('findContentSheets().map(s=>s.row)') == [-1, 0, 2]
        page.locator('#vbToDeck').click()
        assert_dialog_layout(page, '#vbConvertDialog')
        sheet = lambda col, row: page.locator(f'#vbBoardPreview [data-col="{col}"][data-row="{row}"]')
        boxes = page.locator('#vbBoardPreview input[type=checkbox]')
        assert boxes.count() == 12
        assert page.locator('#vbConvertList').is_hidden()
        assert sheet(-1, -1).bounding_box()['x'] < sheet(0, -1).bounding_box()['x']
        assert sheet(0, -1).bounding_box()['y'] < sheet(0, 0).bounding_box()['y']
        page.wait_for_function("document.querySelector('#vbBoardPreview canvas').width > 1")
        assert page.locator('#vbConvertNext').is_disabled()
        page.locator('#vbConvertAll').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 12
        page.locator('#vbConvertNone').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 0
        sheet(0, -1).locator('input').check()
        sheet(0, 2).locator('input').check()
        scroll_top = page.locator('#vbBoardPreview').evaluate('el => el.scrollTop')
        assert scroll_top > 0
        assert page.locator('#vbConvertCount').inner_text() == 'Выбрано 2 из 12'
        page.locator('#vbConvertNext').click()
        assert page.locator('#vbBoardPreview').is_hidden()
        assert page.locator('#vbConvertList input:checked').count() == 2
        page.locator('#vbConvertBack').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 2
        assert page.locator('#vbBoardPreview').evaluate('el => el.scrollTop') == scroll_top
        page.locator('#vbConvertNext').click()
        page.locator('#vbConvertName').fill('Два слайда')
        page.locator('#vbConvertSubmit').click()
        page.wait_for_function("B?.name === 'Два слайда' && boardActive")
        page.wait_for_function('deckSlides().length === 2')
        assert page.evaluate("B.objects.filter(o=>o.type==='text').map(o=>o.content)") == ['Первый', 'Третий']
        assert page.evaluate("B.objects.filter(o=>o.type==='text').every(o=>!/^s\\d+$/.test(o.id))")
        assert page.evaluate("B.objects.some(o=>o.task?.fields[0].value==='7' && !o.task.st)")
        assert page.evaluate("(id)=>getDB().boards.find(b=>b.id===id).objects.filter(isBoardContent).length", original) == 4

        # Скрытый слайд стоит в середине списка и виден при выборе.
        page.evaluate("""() => {
          const deck = deckObj();
          const hidden = deckNewSlide(deckNextSlot(deck), {w: 40, h: 57, bg: {k: 'fill', f: '#202a38'}});
          hidden.name = 'Дополнительный материал';
          hidden.hide = true;
          deck.slides.splice(1, 0, hidden);
          const rect = deckSlideRect(hidden);
          B.objects.push({id:'extra',type:'text',content:'Только для подготовки',fontSize:47,
            color:'--pencil',points:[{x:100,y:rect.y+180}]});
          saveDB();
        }""")
        page.locator('#deckFileBtn').click()
        page.locator('#vbFromDeck').click()
        assert_dialog_layout(page, '#vbConvertDialog')
        slides = page.locator('#vbBoardPreview .vb-preview-slides .vb-preview-sheet')
        assert slides.count() == 3
        assert page.locator('#vbBoardPreview').get_attribute('aria-label') == 'Предпросмотр слайдов'
        assert page.locator('#vbConvertNext').is_disabled()
        assert page.locator('#vbCopySpace').is_hidden()
        assert 'скрыт в показе' in slides.nth(1).locator('input').get_attribute('aria-label')
        assert slides.nth(1).bounding_box()['y'] > slides.first.bounding_box()['y']
        assert slides.nth(1).bounding_box()['width'] < slides.first.bounding_box()['width']

        page.locator('#vbConvertAll').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 3
        page.locator('#vbConvertNone').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 0
        slides.first.locator('input').check()
        slides.nth(2).locator('input').check()
        scroll_top = page.locator('#vbBoardPreview').evaluate('el => el.scrollTop')
        assert scroll_top > 0
        assert page.locator('#vbConvertCount').inner_text() == 'Выбрано 2 из 3'

        # Подложка и пропорции берутся у самого слайда.
        slides.nth(1).scroll_into_view_if_needed()
        page.wait_for_function("document.querySelectorAll('#vbBoardPreview canvas')[1].width > 1")
        color = slides.nth(1).locator('canvas').evaluate("el => Array.from(el.getContext('2d').getImageData(6,6,1,1).data)")
        assert color == [32, 42, 56, 255], color
        slides.nth(2).locator('input').scroll_into_view_if_needed()
        scroll_top = page.locator('#vbBoardPreview').evaluate('el => el.scrollTop')
        page.locator('#vbConvertNext').click()
        page.locator('#vbCopySpace').check()
        page.get_by_role('button', name='К слайдам').click()
        assert page.locator('#vbBoardPreview input:checked').count() == 2
        assert page.locator('#vbBoardPreview').evaluate('el => el.scrollTop') == scroll_top

        # На телефоне переключатель не перекрывает содержимое слайда.
        page.set_viewport_size({'width': 390, 'height': 844})
        page.emulate_media(color_scheme='dark')
        assert_dialog_layout(page, '#vbConvertDialog')
        canvas = slides.first.locator('canvas').bounding_box()
        tick = slides.first.locator('.vb-preview-tick').bounding_box()
        assert tick['y'] + tick['height'] <= canvas['y']
        assert page.locator('#vbBoardPreview').evaluate('el => el.scrollWidth === el.clientWidth')
        assert page.locator('#vbBoardPreview input:checked').count() == 2
        page.set_viewport_size({'width': 1200, 'height': 850})
        page.emulate_media(color_scheme='light')
        page.locator('#vbConvertNext').click()
        assert page.locator('#vbCopySpace').is_checked()
        page.locator('#vbConvertName').fill('Доска из слайдов')
        page.locator('#vbConvertSubmit').click()
        page.wait_for_function("B?.name === 'Доска из слайдов' && boardActive && verticalLayout()")
        copy_id = page.evaluate('B.id')
        assert page.evaluate('findContentSheets().map(s=>s.row)') == [0, 2]
        assert page.evaluate("B.objects.filter(o=>o.type==='text').map(o=>o.content)") == ['Первый', 'Третий']
        page.reload()
        page.wait_for_function('typeof boardsAppBoot === "function"')
        page.evaluate("() => {document.querySelector('#authGate').style.display='none'; boardsAppBoot();}")
        page.wait_for_function('id => B?.id === id && boardActive && !!verticalLayout()', arg=copy_id)
        assert page.evaluate("B.objects.filter(isBoardContent).length") == 3

        # Смена размера и темы сохраняют геометрию уже открытой доски.
        page.set_viewport_size({'width': 375, 'height': 760})
        page.evaluate("document.documentElement.dataset.theme = 'dark'; verticalFit(true, 0)")
        assert page.evaluate('verticalEdges().right - verticalEdges().left === sheetWpx()')
        page.evaluate("() => {clipboardObjs=[{id:'large',type:'line',points:[{x:0,y:0},{x:sheetWpx()*1.5,y:50}],color:'--pencil',width:1}]; pasteClipboard();}")
        page.wait_for_selector('#vbWideDialog[open]')
        page.locator('#vbWideExtend').click()
        page.wait_for_function('boardSheetLimits().last === 1 && B.objects.filter(isBoardContent).length === 4')
        assert page.evaluate('objectBBox(B.objects.at(-1)).maxX <= verticalEdges().right')
        page.evaluate("document.getElementById('bdBack').click()")
        page.wait_for_function('!boardActive')
        page.evaluate("id=>openBoardConversion([getDB().boards.find(b=>b.id===id),getDB().boards.find(b=>b.name==='Доска из слайдов')], 'deck')", original)
        assert_dialog_layout(page, '#vbConvertDialog')
        assert page.locator('#vbBoardPreview .vb-preview-source').count() == 2
        assert page.locator('#vbBoardPreview').evaluate('el => el.scrollWidth > el.clientWidth')
        page.locator('#vbConvertAll').click()
        page.locator('#vbConvertNext').click()
        page.locator('#vbRangeFrom').fill('2')
        page.locator('#vbRangeTo').fill('3')
        page.locator('#vbConvertRange').click()
        assert page.locator('#vbConvertList input:checked').count() == 2
        page.locator('#vbConvertName').fill('Из двух досок')
        page.locator('#vbConvertSubmit').click()
        page.wait_for_function("B?.name === 'Из двух досок' && boardActive")
        assert page.evaluate('deckSlides().length') == 2
        assert not errors, errors
        print('Вертикальный холст, стык, ширина, отступ и оба направления переноса прошли.')
        ctx.close()
        if 'MATHH_TEST_LOCAL_ONLY' not in os.environ:
            check_shared_lesson(browser)
        browser.close()


if __name__ == '__main__':
    main()
