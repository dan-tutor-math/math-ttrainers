"""Полный экран ученика и удержание экрана. Запуск — python test_prompt_stage_fullscreen.py.
У Safari имитируем только системный переход плеера, сам видеопоток настоящий.
"""
from playwright.sync_api import sync_playwright

import test_prompt11_shared_screen as t11
import test_prompt11_board_stage as boards
import test_prompt11_stage_polish as polish
from test_prompt_stage_pinch import WAKE_STUB

t11.PORT = 8971
t11.BASE = boards.BASE = polish.BASE = f"http://127.0.0.1:{t11.PORT}"
IOS = """
Object.defineProperty(navigator, 'userAgent', {value:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari/604.1'});
for (const k of ['requestFullscreen', 'webkitRequestFullscreen'])
  Object.defineProperty(Element.prototype, k, {configurable:true, value:undefined});
HTMLVideoElement.prototype.webkitEnterFullscreen = function() {
  window.track = this.srcObject.getVideoTracks()[0];
  this.dispatchEvent(new Event('webkitbeginfullscreen'));
};
HTMLVideoElement.prototype.webkitExitFullscreen = function() {
  this.dispatchEvent(new Event('webkitendfullscreen'));
};
"""
PHONE = dict(is_mobile=True, has_touch=True, viewport={"width": 390, "height": 844})


def open_stage(browser, init='', code='ABCD2345'):
    ctx = browser.new_context(**PHONE)
    page = ctx.new_page()
    page.on('pageerror', lambda e: t11.errors.append(str(e)))
    page.add_init_script(WAKE_STUB + init)
    page.route("**/index.html*", lambda route: route.fulfill(content_type='text/html', body='<p>Урок</p>'))
    page.goto(f"{t11.BASE}/stage.html?s={code}&to=index.html")
    if code:
        page.frame_locator(".stage-frame").locator("p").wait_for(state="attached")
    return ctx, page


def native(browser):
    ctx, page = open_stage(browser)
    btn = page.locator('#fsBtn')
    btn.tap()
    page.wait_for_function("() => !!document.fullscreenElement", timeout=4000)
    page.wait_for_selector('#fsBtn[aria-pressed="true"][title^="Выйти"]', timeout=4000)
    btn.tap()
    page.wait_for_function("() => !document.fullscreenElement", timeout=4000)
    page.wait_for_selector('#fsBtn[aria-pressed="false"][title="На весь экран"]', timeout=4000)
    ctx.close()
    ctx, page = open_stage(browser, "Object.defineProperty(navigator,'standalone',{value:true});")
    assert page.locator('#fsBtn').is_hidden()
    ctx.close()
    print('OK — вход и выход через Fullscreen API, запуск с домашнего экрана')


def fallback(browser):
    ctx, page = open_stage(browser, IOS + '''
      Object.defineProperty(navigator,'clipboard',{value:{writeText: async t => { window.copied = t; }}});
    ''')
    assert page.locator('link[rel=manifest]').get_attribute('href') == 'manifest.json'
    manifest = ctx.request.get(t11.BASE+'/manifest.json').json()
    assert manifest['display'] == 'standalone' and manifest['start_url'] == './index.html'
    btn = page.locator('#fsBtn')
    for w, h in [(320, 568), (844, 265), (844, 390)]:
        page.set_viewport_size(dict(width=w, height=h))
        t11.stage_frame(page).evaluate("parent.postMessage({source:'ts-stage', type:'size', w:1300, h:820}, location.origin)")
        page.wait_for_function("() => document.querySelector('#bar').title.includes('1300')")
        assert page.evaluate("""() => [...document.querySelectorAll('#bar button')].every(b => {
          const r = b.getBoundingClientRect();
          return r.width >= 32 && r.height >= 32 && r.left >= 0 && r.top >= 0 &&
            r.right <= innerWidth && r.bottom <= innerHeight;
        })"""), (w, h)
        btn.tap()
        assert page.locator('#screenChoice').is_visible()
        assert page.locator('#screenPlay').is_disabled()
        assert btn.get_attribute('aria-pressed') == 'false'
        assert not page.locator('#stageVideo').count()
        page.locator('#screenInstall').tap()
        assert page.locator('#screenGuide').is_visible()
        assert page.locator('#screenChoice').evaluate('el => el.scrollWidth <= el.clientWidth')
        page.locator('#copyLessonCode').tap()
        assert page.evaluate('window.copied') == 'ABCD2345'
        page.locator('#screenBack').tap()
        page.locator('#screenClose').tap()
        assert not page.locator('#screenChoice').is_visible()
    btn.tap()
    colors = []
    for theme, accent in [('light', 'math'), ('dark', 'phys'), ('dark', 'custom')]:
        page.evaluate("""([mode,accent]) => {
          document.documentElement.dataset.theme = mode;
          MathhAccent.set(accent, '#6d42ac');
        }""", [theme, accent])
        assert btn.evaluate("""b => getComputedStyle(b).color === getComputedStyle(b.parentElement).color &&
          getComputedStyle(b.querySelector('svg')).stroke === getComputedStyle(b).color""")
        colors.append(page.locator('#screenInstall b').evaluate('el => getComputedStyle(el).color'))
    assert len(set(colors)) == 3, colors
    page.keyboard.press('Escape')
    page.wait_for_selector('#screenChoice',state='hidden')
    btn.tap()
    page.touchscreen.tap(22, 38)
    assert not page.locator('#screenChoice').is_visible()
    ctx.close()
    print('OK — Safari без видео, панель 320 / 844, темы и палитры')


def wake(browser):
    ctx, page = open_stage(browser, code='')
    assert page.evaluate('__wake.req') == 0
    ctx.close()
    ctx, page = open_stage(browser, """
    const ask = navigator.wakeLock.request;
    let first = true;
    navigator.wakeLock.request = tag => {
      if (first) {first = false; return Promise.reject(new Error('занят')); }
      return ask(tag);
    };
    """)
    page.wait_for_function("() => __wake.held === 1", timeout=3500)
    assert page.evaluate('!!document.querySelector("video") && document.querySelector("video").paused')
    page.evaluate('() => __wakeSentinel.release()')
    page.wait_for_function("() => __wake.req === 2 && __wake.held === 1", timeout=3500)
    page.evaluate("""() => {
      Object.defineProperty(document, 'visibilityState', {value:'hidden', configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.evaluate('__wake.held') == 0
    page.evaluate("""() => {
      delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.evaluate('__wake.held') == 1
    t11.stage_frame(page).evaluate("parent.postMessage({source:'ts-stage',type:'ended'},location.origin)")
    page.wait_for_selector('#ended.on')
    page.evaluate("window.dispatchEvent(new Event('pageshow'))")
    page.wait_for_timeout(1200)
    assert page.evaluate('__wake.held === 0 && __wake.req === 3 && !MathhWakeLock.isHeld()')
    ctx.close()
    print('OK — отказ, сброс без касания, фон, возврат, завершение занятия')


def video(browser):
    ctx = browser.new_context(**PHONE)
    ctx.add_init_script(WAKE_STUB)
    teacher, _ = boards.teacher_boards(ctx)
    code = teacher.evaluate('TrainerSession.getCode()')
    teacher.evaluate("() => window.openBoard('bA')")
    teacher.wait_for_function("() => window.getCurrentBoard()?.id === 'bA' && boardActive")
    page = polish.participant(ctx, 'S', 844, 280)
    page.add_init_script(IOS)
    page.goto(f"{t11.BASE}/boards.html?s={code}")
    f = t11.wait_stage(page)
    f.wait_for_selector('html.bd-viewer-on #bdViewerWait.hidden', state='attached', timeout=12000)
    btn = page.locator('#fsBtn')
    def launch_player():
        btn.tap()
        assert page.locator('#screenChoice').is_visible()
        assert not page.locator('#stageVideo').count()
        page.locator('#screenPlay').tap()
        assert not page.locator('#screenChoice').is_visible()
    launch_player()
    page.wait_for_function("""() => document.querySelector('#stageVideo')?.readyState >= 2 &&
          document.querySelector('#fsBtn').getAttribute('aria-pressed') === 'true'""", timeout=6000)
    # Берём цвет из воспроизводимого видео, а не из исходного холста.
    page.evaluate("""() => {
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const ctx = c.getContext('2d');
      window.color = () => {
        const v = document.querySelector('#stageVideo');
        ctx.drawImage(v, 0, 0, v.videoWidth, v.videoHeight, 0, 0, 1, 1);
        return Array.from(ctx.getImageData(0,0,1,1).data);
      };
    }""")
    assert sum(page.evaluate('color()')[:3]) > 120
    for css, channel in [('#00ff00', 1), ('#0000ff', 2)]:
        # Движок доски перерисовывает изображение и во время проверки.
        f.evaluate("""css => {
          window.fill = setInterval(() => {
            const cv = document.querySelector('#boardCv'), ctx = cv.getContext('2d');
            ctx.save(); ctx.resetTransform(); ctx.fillStyle = css;
            ctx.fillRect(0,0,cv.width,cv.height); ctx.restore();
          }, 30);
        }""", css)
        page.wait_for_function("i => color()[i] > 220 && color()[0] < 40", arg=channel, timeout=3000)
        f.evaluate("clearInterval(window.fill)")
    page.evaluate("document.querySelector('#stageVideo').webkitExitFullscreen()")
    assert page.evaluate("!document.querySelector('#stageVideo') && track.readyState === 'ended'")
    assert btn.get_attribute('aria-pressed') == 'false'
    launch_player()
    page.wait_for_function("() => track.readyState === 'live'", timeout=5000)
    f.evaluate("document.getElementById('bdRefPanel').classList.add('open')")
    page.wait_for_function("() => track.readyState === 'ended' && !document.querySelector('#stageVideo')")
    assert page.evaluate('MathhWakeLock.isHeld()')
    f.evaluate("""() => {
      document.getElementById('bdRefPanel').classList.remove('open');
      document.getElementById('bdTaskLayer').insertAdjacentHTML('beforeend',
        '<div class="bd-task" style="top:50px;left:50px"><input class="bd-task-in"></div>');
    }""")
    btn.tap()
    assert not page.locator('#stageVideo').count()
    assert page.locator('#screenPlay').is_disabled()
    f.evaluate("document.querySelector('.bd-task-in').hidden=true")
    page.locator('#screenPlay').tap(timeout=2500)
    page.wait_for_function("() => track.readyState === 'live'", timeout=5000)
    f.evaluate("parent.postMessage({source:'ts-stage',type:'ended'},location.origin)")
    page.wait_for_selector('#ended.on')
    assert page.evaluate("track.readyState === 'ended' && !MathhWakeLock.isHeld()")
    ctx.close()
    print('OK — живая доска в видео, смена кадров, выход, возврат к справочным материалам')


if __name__ == '__main__':
    with t11.local_server(), sync_playwright() as pw:
        for engine in [pw.chromium, pw.webkit]:
            print(engine.name)
            browser = engine.launch()
            if engine == pw.chromium:
                native(browser)
            fallback(browser)
            wake(browser)
            video(browser)
            browser.close()
    assert not t11.errors, t11.errors
    print('ИТОГ: всё прошло')
