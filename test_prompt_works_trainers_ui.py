"""Список работ, инструменты тренажёров и телефон. Только демоданные и отдельные профили."""
from pathlib import Path
from os import environ
from playwright.sync_api import sync_playwright, expect
from test_prompt20_board_zoom_slider import BASE, local_server


def shot(p, name):
    if 'MATHH_SHOTS' in environ:
        dest = Path(environ['MATHH_SHOTS'])
        p.mouse.move(0, 0)
        p.wait_for_timeout(450)
        p.screenshot(path=dest / (name + '.png'))


def palette(root, mode, accent):
    root.evaluate("""async (el,opts) => {
        await MathhThemeProfile.firstAppearance;
        await MathhThemeProfile.write('tab',opts);
    }""", dict(mode=mode, accent=accent))
    expect(root).to_have_attribute('data-theme', mode)
    expect(root).to_have_attribute('data-mathh-accent', accent['id'])


def check(browser, width, mode):
    ctx = browser.new_context(viewport={'width': width, 'height': 844 if width < 600 else 900},
                              is_mobile=width < 600, has_touch=width < 600, locale='ru-RU', color_scheme=mode)
    ctx.route('https://**/*', lambda r: r.abort())
    p = ctx.new_page()
    p.set_default_timeout(5500)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    prefix = f'{browser.browser_type.name}-{width}-{mode}-'
    p.goto(BASE + '/cabinet.html?demo=1')
    f = p.frame_locator('#mathhDemoFrame')
    f.locator('#tabSchedule').wait_for()
    p.locator('.demo-session-notice').get_by_role('link', name='Работы').click()
    cards = f.locator('#workList .wcard')
    expect(cards).to_have_count(3)
    card = cards.first
    more = card.locator('.wmore')
    menu = card.locator('.wactions')
    expect(card.locator('button:visible')).to_have_count(3)
    assert f.locator('html').evaluate('el=>el.scrollWidth<=el.clientWidth')
    if mode=='dark':
        assert more.evaluate("el=>getComputedStyle(el).color===getComputedStyle(document.getElementById('lessonNew')).color && getComputedStyle(el).color!==getComputedStyle(document.getElementById('newWork')).backgroundColor")
    shot(p, prefix+'works')
    more.click()
    expect(menu).to_be_visible()
    expect(menu.locator('button').first).to_be_focused()
    shot(p, prefix+'menu')
    p.keyboard.press('ArrowDown')
    expect(menu.locator('[data-a=next]')).to_be_focused()
    p.keyboard.press('Escape')
    expect(menu).to_be_hidden()
    expect(more).to_be_focused()
    last = cards.last
    last.locator('.wmore').click()
    popup = last.locator('.wactions')
    expect(popup).to_be_visible()
    assert popup.evaluate("""el=>{const r=el.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight}""")
    last.locator('.wt').click()
    expect(popup).to_be_hidden()
    root = f.locator('html')
    more.click()
    expect(menu).to_be_visible()
    palette(root, 'dark', {'id':'custom','color':'#603abb'})
    expect(menu).to_be_visible()
    palette(root, 'light', {'id':'soc','color':'#2F8F70'})
    p.keyboard.press('Escape')
    f.locator('.cabinet-link').first.click()
    f.locator('#tabSchedule').wait_for()
    f.locator('a[href="boards.html"]').first.click()
    f.locator('#blGrid').get_by_text('Линейные уравнения', exact=True).click()
    f.locator('#bdName').wait_for()
    expect(f.locator('#railZoomLabel')).to_be_visible()
    f.locator('#bdName').element_handle().owner_frame().wait_for_function("viewReady")
    assert f.locator('body').evaluate("""() => {
      const x = (B.objects[0].points[0].x-cam.x)*cam.zoom+boardInset;
      return x > document.querySelector('#railZoomLabel').getBoundingClientRect().right && x+350*cam.zoom<innerWidth;
    }""")
    shot(p, prefix+'board')
    p.goto(BASE+'/cabinet.html?demo=1')
    f.locator('#cabExperimentalLink').click()
    time = f.locator('.ex-scheduled-row time').first
    time.wait_for()
    assert time.evaluate("""async el=>{await document.fonts.ready; const r=document.createRange();
      r.selectNodeContents(el);return r.getClientRects().length===1 && r.getBoundingClientRect().width<=el.offsetWidth+1}""")
    shot(p, prefix+'new')
    # В тренажёрах проверяем обычный одиночный режим без живого канала с учениками.
    ctx.route('**/supabase-js.umd.js', lambda r: r.fulfill(
        content_type='application/javascript', body='window.supabase = null;'))
    for slug in ('oge6','oge13','linear'):
        p.goto(BASE+'/'+slug+'.html')
        rail = p.locator('#addRailToggle')
        rail.wait_for()
        p.locator('html[data-trainer-tools]').wait_for()
        p.evaluate('document.fonts.ready')
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if width < 600:
            assert rail.bounding_box()['y'] < 65
            assert rail.evaluate("""el=>{const b=el.getBoundingClientRect();
                return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el}""")
        if slug!='linear':
            expect(p.locator('.mode-card.random .trainer-icon')).to_have_count(1)
            assert p.locator('.group-title').first.evaluate("el=>getComputedStyle(el).textTransform==='none'")
            shot(p,prefix+slug)
            p.locator('.mode-card:not(.random):not(.demo)').first.click()
            if width < 600:
                expect(p.locator('#cornerTypesBtn')).to_be_hidden()
                expect(p.locator('#backBtn')).to_be_visible()
            shot(p,prefix+slug+'-task')
        else:
            assert p.locator('#goBtn').evaluate("el=>getComputedStyle(el).boxShadow==='none'")
            assert p.locator('.sub').first.evaluate('el=>el.scrollHeight<=el.clientHeight+1')
            shot(p,prefix+slug)
        rail.click()
        expect(p.locator('#addRailBody')).to_be_visible()
        rail.click()
        expect(p.locator('#addRailBody')).to_be_hidden()
        expect(p.locator('#calcHistoryBtn .trainer-icon')).to_have_count(1)
        expect(p.locator('#basketAddBtn .trainer-icon')).to_have_count(1)
        if slug=='linear':
            p.locator('#basketAddBtn').click()
            expect(p.locator('#basketAddBtn .trainer-icon')).to_have_count(1)
            palette(p.locator('html'), 'dark', {'id':'custom','color':'#603abb'})
            palette(p.locator('html'), 'light', {'id':'soc','color':'#2F8F70'})
    # WebKit при открытии клавиатуры и переключении типов иногда переносит
    # повторный замер на следующий кадр. Геометрию проверяем отдельно.
    observer = 'ResizeObserver loop completed with undelivered notifications.'
    if browser.browser_type.name == 'webkit':
        assert errors.count(observer) <= 3, errors
        errors = [e for e in errors if e != observer]
    assert not errors,errors
    ctx.close()
    print(prefix,'OK')


if __name__ == '__main__':
    with local_server(), sync_playwright() as pw:
        for engine in [pw.webkit, pw.chromium]:
            browser = engine.launch()
            for width, mode in [(390,'light'),(320,'dark'),(1440,'light'),(1440,'dark')]:
                check(browser,width,mode)
            browser.close()
