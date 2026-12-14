"""Локальная проверка ожидания. Задерживаем ответ, а не подменяем каркас страницы."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from test_prompt_student_board_themes import Cloud, new_device, site


ROOT = Path(__file__).parent
OUTPUT = os.environ.get('MATHH_LOADING_SHOTS')


def shot(p, name):
    if OUTPUT and p.context.browser.browser_type.name=="chromium":
        Path(OUTPUT).mkdir(parents=True, exist_ok=True)
        p.screenshot(path=Path(OUTPUT) / (name + '.png'), scale="css")


def opening(ctx, base, url, resource, skeleton, result, name):
    p = ctx.new_page()
    pending = []
    p.route('**/' + resource, lambda r: pending.append(r))
    p.goto(base + '/' + url, wait_until='commit')
    sk = p.locator(skeleton).first
    expect(sk).to_be_visible(timeout=5000)
    p.wait_for_timeout(240)
    assert pending, (url, resource)
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), url
    if name in ('work', 'works', 'schedule', 'students'):
        home = p.locator('a[href="index.html"]').first
        expect(home).to_be_visible()
        assert home.evaluate("""e=>{
          const icon = getComputedStyle(e,'::before');
          return e.scrollWidth <= e.clientWidth+1 && e.scrollHeight <= e.clientHeight+1 &&
            getComputedStyle(e).fontSize==='0px' && icon.width==='18px' &&
            icon.maskImage.includes('workspace-home.svg');
        }"""), name
        if name in ('schedule','students'):
            assert p.evaluate("!!document.querySelector('#mi-boards')")
    shot(p, name)
    for r in pending:
        r.continue_()
    expect(sk).to_be_hidden(timeout=8000)
    if result:
        expect(p.locator(result).first).to_be_visible(timeout=8000)
    p.wait_for_load_state("domcontentloaded")
    return p


def check_board(ctx, base):
    p = opening(ctx, base, 'boards.html', 'boards-cloud.js', '#mhBoardInitial .mh-list',
                '#blGrid [data-board="kostya"]', 'boards')
    p.evaluate("""() => {
      const read = window.ensureBoardLoaded;
      window.held = [];
      window.ensureBoardLoaded = b => new Promise((ok, fail) => held.push({
        done: () => read(b).then(ok, fail), fail: () => fail(new Error('Тест чтения'))
      }));
    }""")
    # Быстрое завершение не показывает поверх страницы даже один кадр ожидания.
    p.evaluate("""() => {
      const host = document.getElementById('mhBoardStart');
      window.flashed = false;
      new MutationObserver(() => { window.flashed = true; }).observe(host, {childList:true});
      const finish = MathhLoading.opening(false, 'none', () => {});
      finish();
    }""")
    p.wait_for_timeout(160)
    assert not p.evaluate('flashed')
    # Отмена и запоздалый успешный ответ не должны открывать доску.
    p.evaluate("() => {openBoard('kostya')}")
    layer = p.locator('#mhBoardStart')
    expect(layer.locator('.mh-board')).to_be_visible()
    shot(p,'canvas')
    layer.get_by_role('button').click()
    p.evaluate('held.shift().done()')
    expect(layer).to_be_hidden()
    expect(p.locator('#screenBoard')).to_be_hidden()
    # При ошибке остаётся список и повторная попытка доступна.
    errors = []
    def dismiss(dialog):
        errors.append(dialog.message)
        dialog.dismiss()
    p.on('dialog', dismiss)
    p.evaluate("() => {openBoard('kostya')}")
    expect(layer).to_be_visible()
    p.evaluate('held.shift().fail()')
    expect(layer).to_be_hidden()
    assert len(errors) == 1 and 'прочитать доску' in errors[0]
    expect(p.locator('#blGrid [data-board="kostya"]')).to_be_visible()
    p.evaluate("() => {openBoard('kostya');openBoard('lera')}")
    expect(layer).to_be_visible()
    p.evaluate('held.shift().done()')
    p.wait_for_timeout(200)
    expect(layer).to_be_visible()
    p.evaluate('held.shift().done()')
    expect(p.locator('#screenBoard')).to_be_visible()
    expect(layer).to_be_hidden()
    expect(p.locator('#bdName')).to_have_value('Лера')
    p.close()


def check_cabinet(ctx, base):
    p = ctx.new_page()
    p.add_init_script("localStorage.setItem('mathh:experimental-landscape','on')")
    held = []
    def hold(r):
        held.append(r)
    photo = []
    p.route('**/landscape-*.webp',lambda r:photo.append(r))
    p.route('**/rest/v1/boards*',hold)
    p.goto(base+'/cabinet.html?view=new#/boards',wait_until='domcontentloaded')
    sk=p.locator('#expView .mh-boards')
    expect(sk).to_be_visible()
    assert held
    bg = p.locator('#homeSceneBackdrop')
    expect(bg).to_be_visible()
    assert photo and bg.evaluate("e=>!e.childElementCount && getComputedStyle(e).backgroundImage.includes('gradient')")
    shot(p,'ex-wait')
    for r in photo:
        r.continue_()
    expect(bg.locator('img')).to_be_visible()
    assert bg.evaluate("e=>getComputedStyle(e).backgroundImage==='none'")
    shot(p,'exboards')
    p.evaluate("location.hash='#/materials'")
    expect(sk).to_have_count(0)
    for route in held:
        route.fallback()
    expect(p.locator('#expView')).to_have_attribute('data-view','materials')
    p.close()


def motion(ctx, base):
    p = ctx.new_page()
    p.goto(base+'/test-blank')
    p.add_style_tag(url=base+'/mathh-loading.css')
    p.add_script_tag(url=base+'/mathh-loading.js')
    p.evaluate("""() => {
      document.body.innerHTML='<main></main>';
      MathhLoading.show(document.querySelector('main'),'works')
    }""")
    sk = p.locator('.mh-skel')
    styles = "e=>{const s=getComputedStyle(e,'::after');return [s.animationName,s.animationIterationCount,s.pointerEvents]}"
    assert sk.evaluate(styles) == ['mh-sweep','3','none']
    p.evaluate("document.documentElement.setAttribute('data-theme','dark')")
    assert '0.12' in sk.evaluate("e=>getComputedStyle(e,'::after').backgroundImage")
    p.evaluate("document.documentElement.style.setProperty('--subject-color','#ff0022')")
    bar = p.locator('.mh-bar').first
    before=bar.evaluate('e=>getComputedStyle(e).backgroundColor')
    p.evaluate("document.documentElement.style.setProperty('--subject-color','#00ff11')")
    assert bar.evaluate('e=>getComputedStyle(e).backgroundColor') != before
    p.evaluate("document.documentElement.setAttribute('data-fx','none')")
    assert sk.evaluate(styles)[0]=='none'
    p.evaluate("document.documentElement.setAttribute('data-fx','full')")
    assert sk.evaluate(styles)[0]=='mh-sweep'
    # Ускоряем только часы анимации, не таймеры страницы.
    sk.evaluate("e=>e.getAnimations({subtree:true}).forEach(a=>a.finish())")
    assert sk.evaluate("e=>getComputedStyle(e,'::after').opacity") == '0'
    p.emulate_media(reduced_motion='reduce')
    assert sk.evaluate(styles)[0]=='none'
    p.emulate_media(media='print')
    expect(sk).to_be_hidden()
    p.close()


def check_partial_bank(ctx, base):
    p = ctx.new_page()
    pending = []
    p.route('**/ege-prof-fipi2.js',lambda route: pending.append(route))
    p.goto(base+'/ege_prof.html?n=2',wait_until='commit')
    sk = p.locator('#mhMoreProtos .mh-skel')
    expect(sk).to_be_visible()
    first = p.locator('#protoList .mode-card').first
    expect(first).to_be_visible()
    assert pending
    p.evaluate("MathhAccent.preview({id:'eng'})")
    rows=sk.locator('.mh-proto')
    expect(rows).to_have_count(4)
    for width in [p.viewport_size['width'], 390 if p.viewport_size['width']>500 else 1260]:
        p.set_viewport_size({'width':width,'height':820})
        p.wait_for_function('''() => {
          const b=e=>e.getBoundingClientRect();
          const card=document.querySelector('#protoList .mode-card:last-child');
          const [a,c]=document.querySelectorAll('#mhMoreProtos .mh-proto');
          const gap=parseFloat(getComputedStyle(card.parentNode).rowGap);
          return Math.abs(b(a).height-b(card).height)<1 && Math.abs(b(a).width-b(card).width)<1 &&
            Math.abs(b(a).left-b(card).left)<1 && Math.abs(b(a).top-b(card).bottom-gap)<1 &&
            Math.abs(b(c).top-b(a).bottom-gap)<1 &&
            Math.abs(b(a.lastElementChild).left-b(card.querySelector('.mpeek')).left)<1;
        }''',timeout=3000)
        shot(p,'fipi-'+str(width))
    color = "e=>getComputedStyle(e.querySelector('.mh-proto i')).backgroundColor"
    before = sk.evaluate(color)
    p.evaluate("MathhAccent.preview({id:'custom',color:'#f196db'})")
    assert before != sk.evaluate(color)
    pending[0].abort()
    expect(sk).to_be_hidden()
    expect(first).to_be_visible()
    p.close()


def check_editor(ctx, base):
    p = ctx.new_page()
    p.goto(base+'/works.html')
    expect(p.locator('#scrList')).to_be_visible()
    p.evaluate("""() => {
      WorksCloud.getWork = id => new Promise(resolve => {
        window.complete = () => resolve({id,title:'Старая работа'})
      });
      location.hash='#/edit/old';
    }""")
    expect(p.locator('#scrLoading .mh-form')).to_be_visible()
    p.evaluate("location.hash='#/new'")
    expect(p.locator('#scrEdit')).to_be_visible()
    p.locator('#wkTitle').fill('Новая')
    p.evaluate("complete()")
    expect(p.locator('#wkTitle')).to_have_value('Новая')
    held = []
    p.route('**/oge6.html',lambda r: held.append(r))
    p.locator('#catList [data-href="oge6.html"]').first.evaluate('b=>b.click()')
    frame = p.locator('#trFrame')
    expect(frame).to_have_attribute('data-mh-frame','')
    if p.viewport_size['width'] > 900:
        expect(p.locator('#frameWrap .mh-frame')).to_be_visible()
    p.wait_for_timeout(200)
    held[0].continue_()
    expect(frame).not_to_have_attribute('data-mh-frame','')
    expect(p.locator('#frameWrap .mh-frame')).to_be_hidden()
    expect(frame.content_frame.locator('.mode-card').first).to_be_visible()
    p.close()


def coverage(ctx, base):
    count = 0
    for page in sorted(ROOT.glob('*.html')):
        if page.name == 'soc_oge_long.html':  # перенаправление без интерфейса
            continue
        p = ctx.new_page()
        errors = []
        p.on('pageerror', lambda error: errors.append(str(error)))
        suffix = {'rus_ege.html':'?n=1','rus_oge.html':'?n=2','soc_ege_long.html':'?n=17'}.get(page.name,'')
        p.goto(base+'/'+page.name+suffix,wait_until='domcontentloaded')
        p.wait_for_function("!document.querySelector('[data-mh-opening]')",timeout=8000)
        p.wait_for_timeout(280)
        visible = p.locator('.mh-skel:visible,.tc-wait:visible,.ex-schedule-skeleton:visible')
        expect(visible,page.name).to_have_count(0)
        assert not errors, (page.name,errors)
        p.close()
        count += 1
    print('Проверено страниц',count,flush=True)


def run(engine,base):
    width=1260 if engine.name=='chromium' else 390
    cloud=Cloud()
    with engine.launch() as browser, new_device(browser,cloud,base,viewport={'width':width,'height':820}) as ctx:
        ctx.route_web_socket('**/*',lambda ws: None)
        motion(ctx,base)
        cases=[
          ('index.html','katex-0.18.5.js','.mh-home','#subjBar button','home'),
          ('oge6.html','oge6-fipi-bank.js','#mhTrainerStart','.mode-card','trainer'),
          ('logarithms.html','katex-0.18.5.js','#mhTrainerStart .mh-pick','#pickerArea','logarithms'),
          ('addition.html','basket-core.js','#mhTrainerStart','#levels','arithmetic'),
          ('ege_prof.html?n=2&t=1','katex-0.18.5.js','#mhTrainerStart .mh-sheet',None,'task'),
          ('updates.html','updates.json','#updatesList .mh-skel','#updatesList .mu-day','updates'),
          ('notes.html','notes-store.js','#slList .mh-skel','#slList','notes'),
          ('work.html','works-cloud.js','#scrLoading .mh-skel',None,'work'),
          ('works.html','works-cloud.js','#scrLoading .mh-works',None,'works'),
          ('cabinet.html#/students','schedule-cloud.js','#scrLoading .mh-table','#tabStudents','students'),
          ('cabinet.html#/schedule','schedule-cloud.js','#scrLoading .mh-schedule','#tabSchedule','schedule')]
        for c in cases:
            print(engine.name,c[0],flush=True)
            opening(ctx,base,*c).close()
        check_board(ctx,base)
        check_cabinet(ctx,base)
        check_editor(ctx,base)
        check_partial_bank(ctx,base)
        print(engine.name,'— готово',flush=True)


if __name__ == '__main__':
    with site() as base, sync_playwright() as pw:
        for engine in [pw.chromium,pw.webkit]:
            run(engine,base)
        with pw.chromium.launch() as browser, new_device(browser,Cloud(),base) as ctx:
            ctx.route_web_socket('**/*',lambda ws: None)
            coverage(ctx,base)
