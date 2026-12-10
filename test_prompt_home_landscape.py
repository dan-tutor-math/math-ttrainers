"""Локальный режим главной, возврат к исходному фону и гостевые действия."""
from playwright.sync_api import expect, sync_playwright

from test_prompt_home_sign_in import INVITED, check_hint_style, mock_cloud, screenshot, site, wallpaper


def expect_photo(page, file):
    image = page.locator("#homeSceneBackdrop img")
    expect(image).to_have_attribute("src", file)
    expect(image).to_be_visible()


def appearance(page):
    return page.evaluate("""() => ({
        theme: document.documentElement.dataset.theme,
        background: getComputedStyle(document.body).backgroundImage,
        accent: getComputedStyle(document.documentElement).getPropertyValue('--ink'),
        profile: window.MathhThemeProfile.get(),
    })""")


def rgba(element, property_name="background-color"):
    return element.evaluate("""(el, property) => {
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = getComputedStyle(el).getPropertyValue(property);
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    }""", property_name)


def glass(element, maximum_alpha):
    expect(element).to_be_visible()
    opacity = rgba(element)[3] / 255
    if maximum_alpha == 0:
        assert opacity == 0, (element, opacity)
    else:
        assert 0 < opacity <= maximum_alpha, (element, opacity)
    expect(element).to_have_css("backdrop-filter", "none")


def check_reflection(element):
    paint = element.evaluate("""el => {
        const s = getComputedStyle(el);
        return {native:CSS.supports('background-clip','border-area'), clip:s.backgroundClip,
                layers:s.backgroundImage, top:s.borderTopColor, bottom:s.borderBottomColor};
    }""")
    if paint['native']:
        assert paint['clip'] == 'border-area, padding-box' and 'radial-gradient' in paint['layers'], paint
    else:
        assert paint['top'] != paint['bottom'], paint


def check_button_tint(page, custom):
    button = page.locator("#homeAccountBtn")
    color = rgba(button)
    target = rgba(button, "--ink")[:3] if custom else [36, 87, 113]
    assert all(abs(a - b) <= 3 for a, b in zip(color, target)), (color, target)
    assert 0 < color[3] < 255, color


def check_menu_icons(page):
    letters = page.locator("#homeBrand > path:not(.home-brand-dot)").first
    color = letters.evaluate("el => getComputedStyle(el).fill")
    icons = page.locator(".lg-side > .lg-btn > :is(svg, small), .lg-menu .lg-btn > svg")
    assert icons.count() >= 13
    actual = icons.evaluate_all("els => els.map(el => getComputedStyle(el).color)")
    assert all(ink == color for ink in actual), (color, actual)


def centered_labels(page):
    offsets = page.locator("#subjBar button").evaluate_all("""buttons => buttons.map(button => {
        const range = document.createRange();
        range.selectNodeContents(button.querySelector('span'));
        const text = range.getBoundingClientRect(), box = button.getBoundingClientRect();
        return (text.left + text.right - box.left - box.right) / 2;
    })""")
    assert len(offsets) == 6 and all(abs(offset) <= 1 for offset in offsets), offsets


def concentric_rows(page):
    for selector in ("#mainTabs", "#subTabs"):
        panel = page.locator(selector)
        radii = panel.evaluate("""bar => {
            const style = getComputedStyle(bar);
            const pill = bar.querySelector('.catalog-indicator.is-visible');
            const pillRadius = parseFloat(getComputedStyle(pill).borderTopLeftRadius);
            const buttonHeight = bar.querySelector('.active').offsetHeight;
            return [parseFloat(style.borderTopLeftRadius), pillRadius, buttonHeight,
                parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth)];
        }""")
        outer, inner, height, inset = radii
        assert abs(outer - inner - inset) <= 1 and abs(inner * 2 - height) <= 1, (selector, radii)


def check_topic_glass(page):
    first_color = None
    for opening in (True, False):
        sample = page.evaluate("""opening => {
            document.querySelector('#subTabs [data-id=oge]').dispatchEvent(new MouseEvent('click', {bubbles:true,detail:1}));
            const curtain = document.querySelector(opening ? '.catalog-window' : '.catalog-exit');
            const motion = curtain.getAnimations()[0];
            const panel = curtain.querySelector('.topic');
            const values = [];
            for (const fraction of [.2,.5,.75]) {
                for (const a of document.getAnimations()) {
                    if (a.effect.getTiming().duration !== 445) continue;
                    a.pause(); a.currentTime = 445 * fraction;
                }
                values.push(curtain.getBoundingClientRect().height);
                if (getComputedStyle(curtain).opacity !== '1' || getComputedStyle(panel).opacity !== '1')
                    throw new Error('Меняется прозрачность стекла');
                if (curtain.getBoundingClientRect().top + 1 < document.querySelector('#navBar').getBoundingClientRect().bottom)
                    throw new Error('Навигация перекрывает список во время движения');
            }
            const color = getComputedStyle(panel).backgroundColor;
            const inert = curtain.inert;
            document.getAnimations().filter(a => a.playState === 'paused').forEach(a => a.play());
            return {values,color,inert};
        }""", opening)
        values = sample['values']
        assert values == sorted(values, reverse=not opening) and len(set(values)) == 3, values
        assert sample['inert'] == (not opening)
        page.wait_for_function("!document.querySelector('.catalog-window.is-opening,.catalog-exit')")
        if opening:
            first_color = page.locator('#topics .topic').first.evaluate('el=>getComputedStyle(el).backgroundColor')
        assert sample['color'] == first_color
    expect(page.locator('#topics')).to_be_empty()


def check_motion(browser, base):
    with browser.new_context(reduced_motion="no-preference") as context:
        mock_cloud(context)
        page = context.new_page()
        page.goto(base + "/index.html")
        page.locator("#lgMenuToggle").click()
        page.locator("#homeLandscapeToggle").click()
        page.keyboard.press("Escape")
        for width, height in ((320, 568), (390, 844), (768, 1024), (1440, 900), (1920, 1080)):
            page.set_viewport_size({"width": width, "height": height})
            page.reload()
            page.locator('#subjBar [data-id="math"]').press("Enter")
            page.evaluate("() => document.fonts.ready")
            centered_labels(page)
            for opening in (True, False):
                samples = page.evaluate("""() => new Promise(resolve => {
                    const bar = document.querySelector('#subjBar');
                    function geometry() {
                        const box = bar.getBoundingClientRect();
                        const labels = Array.from(bar.querySelectorAll('button > span'), span => {
                            const b = span.getBoundingClientRect(); return [b.x, b.y, b.width];
                        });
                        return [box.x, box.y, box.width, box.height, ...labels.flat(), document.documentElement.clientWidth];
                    }
                    const frames = [geometry()];
                    document.querySelector('#subTabs [data-id=oge]').dispatchEvent(
                        new MouseEvent('click', {bubbles:true, detail:1}));
                    frames.push(geometry());
                    function sample() {
                        frames.push(geometry());
                        if (bar.parentElement.classList.contains('is-morphing')) requestAnimationFrame(sample);
                        else resolve(frames);
                    }
                    requestAnimationFrame(sample);
                })""")
                start, immediate, final = samples[0], samples[1], samples[-1]
                # Ни стекло, ни одна из шести подписей не прыгают до первого кадра.
                assert max(abs(a - b) for a, b in zip(start, immediate)) < 1.6, (width, opening, start, immediate)
                assert len(samples) >= 5, (width, samples)
                assert all(frame[-1] == width for frame in samples), (width, opening)
                for axis in (1, 2, 3):
                    delta = final[axis] - start[axis]
                    if abs(delta) < 3:
                        continue
                    fractions = [(frame[axis] - start[axis]) / delta for frame in samples]
                    assert any(.02 < value < .98 for value in fractions), (width, axis, fractions)
                    assert all(current >= prior - .035 for prior, current in zip(fractions, fractions[1:])), fractions
                centered_labels(page)
                if opening:
                    concentric_rows(page)
                    root = page.locator('html')
                    assert root.evaluate("""el => getComputedStyle(el).scrollbarWidth === 'none' ||
                        getComputedStyle(el,'::-webkit-scrollbar').display === 'none'""")
                    assert page.evaluate('document.scrollingElement.scrollHeight > innerHeight')
                    # Каталог ещё может менять общую высоту после перехода панели предметов.
                    page.wait_for_function("""!document.querySelector('.catalog-window.is-opening') &&
                        document.querySelector('main').getAnimations().every(a => a.playState !== 'running')""")
                    page.keyboard.press('End')
                    page.wait_for_function('Math.ceil(scrollY + innerHeight) >= document.scrollingElement.scrollHeight - 1')
                    expect(page.locator('#topics a').last).to_be_in_viewport()
                    page.evaluate("window.scrollTo({top:0, behavior:'instant'})")
                    assert abs(page.evaluate('scrollY')) < 1
            if width == 1440:
                check_topic_glass(page)
            if width in (390, 1440):
                distance = page.evaluate("""async () => {
                    const exam = document.querySelector('#subTabs [data-id=oge]');
                    const click = () => exam.dispatchEvent(new MouseEvent('click', {bubbles:true, detail:1}));
                    const bar = document.querySelector('#subjBar');
                    const rects = () => [bar, ...bar.querySelectorAll('button > span')].flatMap(el => {
                        const b = el.getBoundingClientRect(); return [b.x,b.y,b.width,b.height];
                    });
                    click();
                    // Останавливаем кадр перед замером: WebKit может продвинуть анимацию
                    // между чтением двух DOMRect, особенно на широком экране.
                    const motion = document.querySelector('main').getAnimations({subtree:true})
                        .filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition));
                    await Promise.all(motion.map(a => a.ready));
                    for (const animation of motion) {
                        animation.pause();
                        animation.currentTime = 110;
                    }
                    const current = rects(); click();
                    const next = rects();
                    return Math.max(...current.map((v, i) => Math.abs(v - next[i])));
                }""")
                assert distance < 1.8, (width, distance)
                page.wait_for_function("() => !document.querySelector('.subj-row.is-morphing')")
                expect(page.locator("#topics")).to_be_empty()
            page.emulate_media(reduced_motion="reduce")
            page.locator('#subTabs [data-id="oge"]').click()
            expect(page.locator(".subj-row.is-morphing")).to_have_count(0)
            assert page.locator("#subjBar").evaluate("bar => !bar.getAnimations().length")
            page.emulate_media(reduced_motion="no-preference")


def check_subject_switches(browser, base):
    for width in (390, 1440):
        with browser.new_context(viewport={"width": width, "height": 900}) as context:
            mock_cloud(context)
            context.add_init_script("localStorage.setItem('mathh:experimental-landscape','on')")
            page = context.new_page()
            page.goto(base + '/index.html?subject=inf')
            page.locator('#subTabs [data-id=oge]').click()
            page.wait_for_function("!document.querySelector('.catalog-window.is-opening')")
            page.evaluate("document.fonts.ready")
            expect(page.locator('#subTabs button.active')).to_have_text('ОГЭ')
            page.evaluate("""() => {
                window.keptExam = document.querySelector('#mainTabs button.active');
                window.keptOge = document.querySelector('#subTabs button.active');
            }""")
            for subject in ('rus', 'inf'):
                start, middle, end = page.evaluate("""async subject => {
                    const main=document.querySelector('#mainTabs'), subs=document.querySelector('#subTabs');
                    function state() {
                        const mainBox=main.getBoundingClientRect();
                        const pill=subs.firstElementChild.getBoundingClientRect();
                        return {y:mainBox.y, x:mainBox.x, width:mainBox.width, pill:pill.width,
                            same:keptExam===main.querySelector('button.active') && keptOge===subs.querySelector('button.active'),
                            stable:!main.getAnimations({subtree:true}).some(a=>a instanceof Animation && !(a instanceof CSSTransition)),
                            reopened:!!document.querySelector('.catalog-window.is-opening')};
                    }
                    const start=state();
                    document.querySelector('#subjBar [data-id='+subject+']').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
                    const widthMotion=subs.firstElementChild.getAnimations().find(a=>a.transitionProperty==='width');
                    if (!widthMotion) throw new Error('Ширина выделения ОГЭ изменилась без перехода');
                    await widthMotion.ready;
                    widthMotion.pause();
                    widthMotion.currentTime=widthMotion.effect.getTiming().duration / 2;
                    const middle=state();
                    widthMotion.play();
                    await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));
                    return [start,middle,state()];
                }""", subject)
                assert start['same'] and middle['same'] and end['same']
                assert middle['stable'] and not middle['reopened']
                assert all(abs(start[k] - frame[k]) < 1 for k in ('x','y','width') for frame in (middle,end))
                lo, hi = sorted((start['pill'], end['pill']))
                assert lo < middle['pill'] < hi, (width, subject, start, middle, end)
                expect(page.locator('#subTabs button')).to_have_count(2 if subject == 'rus' else 1)
            # Реверс во время движения, включая появление двух разделов математики.
            jumps = page.evaluate("""async () => {
                const jumps=[], rect=()=>document.querySelector('#mainTabs [data-id=exams] span').getBoundingClientRect();
                for (const id of ['math','rus','math','inf','rus']) {
                    await new Promise(resolve=>requestAnimationFrame(resolve));
                    const old=rect();
                    document.querySelector('#subjBar [data-id='+id+']').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
                    const next=rect(); jumps.push(Math.abs(next.x-old.x));
                    await new Promise(resolve=>setTimeout(resolve,55));
                }
                return jumps;
            }""")
            assert max(jumps) < 2, (width, jumps)
            expect(page.locator('.tab-leaving')).to_have_count(0)
            expect(page.locator('#mainTabs button')).to_have_text(['Экзамены'])
            expect(page.locator('#subTabs button')).to_have_text(['ОГЭ', 'ЕГЭ'])
            expect(page.locator('#topics a[href*="rus_oge"]').first).to_be_visible()
            page.emulate_media(reduced_motion='reduce')
            page.locator('#subjBar [data-id=math]').click()
            expect(page.locator('#mainTabs button')).to_have_count(3)
            expect(page.locator('#subTabs button.active')).to_have_text('ОГЭ')
            assert not page.locator('.tab-label').evaluate_all("els=>els.some(el=>el.getAnimations().length)")


def check_transparency(page):
    slider = page.get_by_role('slider', name='Прозрачность стекла')
    blur_slider = page.get_by_role('slider', name='Размытие фона')
    expect(slider).to_have_attribute('max', '85')
    expect(slider).to_have_value('75')
    expect(blur_slider).to_have_value('3')
    glass_surfaces = ['.lg-side .lg-glass', '#homeDemoLink .lg-glass', '#subjBar', '#mainTabs', '#subTabs',
                      '#topics .topic', '.feedback', 'footer', '#trainerFieldSettings', '.lg-side .lg-tip',
                      '#homeLandscapeToggle .lg-label', '.lg-ftip']
    tint = page.get_by_role('group', name='Оттенок стекла')
    clear = tint.get_by_role('radio', name='Прозрачное', exact=True)
    shadow = 'rgba(9, 25, 40, 0.4) 0px 1px 2px'
    hints = page.locator('.lg-side .lg-tip, #ogePrintScope, .lg-menu .lg-label, .lg-ftip')
    for theme in ('dark','light'):
        page.locator(f'#fieldTheme input[value={theme}]').check()
        for hint in hints.all():
            expect(hint).to_have_css('text-shadow', shadow)
        if theme == 'dark':
            expect(tint).to_be_hidden()
        else:
            expect(tint.get_by_role('radio', name='Тонированное')).to_be_checked()
        for key, amount in [('Home',0),('End',85)]:
            slider.press(key)
            expect(slider).to_have_attribute('aria-valuetext', f'{amount}%')
            expect(page.locator('.home-glass-control output')).to_have_text(f'{amount}%')
            colors = [rgba(page.locator(sel).first) for sel in glass_surfaces]
            assert all(color == colors[0] for color in colors), (theme,amount,colors)
            r,g,b,alpha=colors[0]
            assert abs(alpha/255 - (1-amount/100)) < .01, colors
            if theme == 'light':
                assert min(r,g,b) > 240 and max(r,g,b)-min(r,g,b) < 6, colors
            else:
                assert all(abs(a-b) <= 2 for a,b in zip((r,g,b), (32,48,59))), colors
    clear.check()
    labels = page.locator('#subjBar button, .home-demo-label, #trainerFieldSettings h2').or_(hints)
    for label in labels.all():
        expect(label).to_have_css('text-shadow', shadow)
    for key, blur in [('Home', 'blur(34px)'), ('End', 'blur(6.8px)')]:
        slider.press(key)
        surfaces = page.locator('.lg-side > .lg-glass, #homeDemoLink > .lg-glass, .lg-menu-glass, #subjBar,'
                                ' #trainerFieldSettings, .lg-side .lg-tip, #homeLandscapeToggle .lg-label, .lg-ftip')
        for surface in surfaces.all():
            expect(surface).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
            expect(surface).to_have_css('backdrop-filter', 'none')
        filters = page.locator('.home-glass-scene > img').evaluate_all("imgs => imgs.map(img => getComputedStyle(img).filter)")
        assert len(filters) == 4 and len(set(filters)) == 1 and blur in filters[0], filters
        page.wait_for_function("document.querySelector('#homeSettingsScene').style.clipPath.startsWith('path(')")
    page.locator('#fieldTheme input[value=dark]').check()
    expect(tint).to_be_hidden()
    assert rgba(page.locator('#homeDemoLink > .lg-glass'))[3] > 0
    page.locator('#fieldTheme input[value=light]').check()
    expect(clear).to_be_checked()
    page.reload()
    page.locator('#lgMenuToggle').click()
    page.locator('#menuFieldSettings').click()
    expect(slider).to_have_value('85')
    expect(clear).to_be_checked()
    assert rgba(page.locator('#homeDemoLink > .lg-glass'))[3] == 0
    tint.get_by_role('radio', name='Тонированное').check()
    assert rgba(page.locator('#homeDemoLink > .lg-glass'))[3] > 0
    blur_slider.press('Home')
    page.reload()
    page.locator('#lgMenuToggle').click()
    page.locator('#menuFieldSettings').click()
    expect(tint.get_by_role('radio', name='Тонированное')).to_be_checked()
    expect(blur_slider).to_have_value('0')
    expect_photo(page, 'landscape-winter-day.webp')
    expect(page.locator('.home-glass-control output')).to_have_text('85%')
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    page.locator('#lgMenuToggle').click()
    page.locator('#homeLandscapeToggle').click()
    page.locator('#menuFieldSettings').click()
    expect(slider).to_have_count(0)
    expect(tint).to_be_hidden()
    assert wallpaper(page)=='none'



def check_loading(browser, base, width):
    with browser.new_context(viewport={'width': width, 'height': 850}, color_scheme='light') as context:
        mock_cloud(context)
        page = context.new_page()
        # Отдельно задерживаем декодирование: готовый сетевой ответ ещё не гарантирует готовый кадр.
        page.add_init_script("""(() => {
            const decode = HTMLImageElement.prototype.decode;
            HTMLImageElement.prototype.decode = async function () {
                await decode.call(this);
                if (this.src.endsWith('/landscape-lagoon-day.webp')) {
                    await new Promise(resolve => { window.finishLagoonDecode = resolve; });
                }
            };
        })()""")
        held = {}
        def hold(route):
            held[route.request.url.split('/')[-1]] = route
        page.route('**/landscape-*.webp', hold)
        page.goto(base + '/index.html')
        toggle = page.locator('#homeLandscapeToggle')
        notice = page.locator('#homeSceneNotice')
        settings = page.locator('#menuFieldSettings')
        winter, lagoon = 'landscape-winter-day.webp', 'landscape-lagoon-day.webp'
        canyon, autumn = 'landscape-canyon-day.webp', 'landscape-autumn-day.webp'

        def request(file, action):
            with page.expect_request('**/' + file):
                action()
            expect(notice).to_be_visible()
            assert notice.evaluate("el => el.classList.contains('is-loading')")
            assert file in held

        def choose(name):
            page.get_by_role('radio', name=name, exact=True).check()

        page.locator('#lgMenuToggle').click()
        request(winter, toggle.click)
        assert wallpaper(page) == 'none'
        held.pop(winter).continue_()
        expect_photo(page, winter)
        expect(notice).to_be_hidden()
        settings.click()

        request(lagoon, lambda: choose('Лагуна'))
        assert wallpaper(page) == winter
        spinner = notice.bounding_box()
        assert 0 < spinner['width'] <= 44 and spinner['x'] + spinner['width'] <= width
        assert notice.evaluate("el=>getComputedStyle(el,'::before').animationName") == 'home-scene-spin'
        screenshot(page, f'{browser.browser_type.name}-Загрузка-{width}')
        held.pop(lagoon).continue_()
        page.wait_for_function('typeof window.finishLagoonDecode === "function"')
        expect(notice).to_be_visible()
        assert wallpaper(page) == winter
        request(canyon, lambda: choose('Терракота'))
        page.evaluate('window.finishLagoonDecode()')
        assert wallpaper(page) == winter
        expect(notice).to_be_visible()
        held.pop(canyon).continue_()
        expect_photo(page, canyon)
        expect(notice).to_be_hidden()

        request(autumn, lambda: choose('Багряная'))
        held.pop(autumn).abort()
        retry = notice.get_by_role('button', name='Повторить')
        expect(retry).to_be_visible()
        assert wallpaper(page) == canyon
        request(autumn, retry.click)
        held.pop(autumn).continue_()
        expect_photo(page, autumn)
        expect(notice).to_be_hidden()

        page.locator('#lgMenuToggle').click()
        settings.click()
        request('landscape-autumn.webp', lambda: page.locator('#fieldTheme input[value=dark]').check())
        assert wallpaper(page) == autumn
        assert page.locator('#homeSceneBackdrop').get_attribute('data-night') is None
        page.keyboard.press('Escape')
        toggle.click()
        expect(notice).to_be_hidden()
        held.pop('landscape-autumn.webp').continue_()
        assert wallpaper(page) == 'none'
        expect(toggle).to_have_attribute('aria-pressed', 'false')


def check_phone_edges(browser, base):
    with browser.new_context(is_mobile=True, has_touch=True, viewport={'width':390, 'height':844},
                             reduced_motion='reduce', color_scheme='light') as context:
        mock_cloud(context)
        # Playwright запускает вкладку. Для проверки системного цвета моделируем запуск с иконки.
        context.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
        page = context.new_page()
        page.goto(base + '/index.html')
        assert 'viewport-fit=cover' in page.locator('meta[name=viewport]').get_attribute('content')
        expect(page.locator('meta[name=apple-mobile-web-app-status-bar-style]')).to_have_attribute('content','black-translucent')
        theme_bar = page.locator('meta[name=theme-color]')
        original = theme_bar.get_attribute('content')
        page.locator('#lgMenuToggle').click()
        toggle = page.locator('#homeLandscapeToggle')
        toggle.click()
        expect_photo(page, 'landscape-winter-day.webp')
        page.locator('#menuFieldSettings').click()
        expect(page.get_by_role('radio', name='Прозрачное', exact=True)).to_be_checked()
        expect(page.get_by_role('slider', name='Прозрачность стекла')).to_have_value('75')
        expect(page.get_by_role('slider', name='Размытие фона')).to_have_value('3')
        page.get_by_role('radio', name='Сумерки', exact=True).check()
        expect_photo(page, 'landscape-heather-day.webp')
        expect(theme_bar).to_have_attribute('content', '#41678f')
        page.keyboard.press('Escape')
        page.keyboard.press('Escape')
        cdp = context.new_cdp_session(page) if browser.browser_type.name == 'chromium' else None
        for w,h,top,right,bottom,left in ((390,844,47,0,34,0), (412,915,26,0,24,0), (844,390,0,47,21,47)):
            page.set_viewport_size({'width':w,'height':h})
            insets = dict(top=top,right=right,bottom=bottom,left=left)
            if cdp:
                cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets':insets})
            else:
                page.evaluate("""insets=>{for(const [edge,n] of Object.entries(insets))
                    document.documentElement.style.setProperty('--home-safe-'+edge,n+'px')}""", insets)
            assert page.locator('#homeSceneBackdrop').bounding_box() == dict(x=0,y=0,width=w,height=h)
            assert page.locator('#homeSceneBackdrop img').bounding_box() == dict(x=-9,y=-9,width=w+18,height=h+18)
            for sel in ('#homeBrand','#homeAccountBtn','#lgMenuToggle','.lg-side','#subjBar'):
                b = page.locator(sel).bounding_box()
                assert b['x'] >= left and b['y'] >= top and b['x']+b['width'] <= w-right+1 and b['y']+b['height'] <= h-bottom+1, (sel,b,insets)
            page.locator('#lgMenuToggle').click()
            page.locator('#menuFieldSettings').click()
            panel = page.get_by_role('region',name='Настройки')
            b = panel.bounding_box()
            assert b['x'] >= left and b['y'] >= top and b['y']+b['height'] <= h-bottom
            page.locator('#fieldTheme input[value=dark]').check()
            expect_photo(page, 'landscape-heather.webp')
            expect(theme_bar).to_have_attribute('content', '#4f4666')
            page.locator('#fieldTheme input[value=light]').check()
            expect_photo(page, 'landscape-heather-day.webp')
            if w <= 620:
                page.get_by_role('radio', name='Прозрачное', exact=True).check()
                assert rgba(panel)[3] == 0
                assert rgba(page.locator('#homeDemoLink > .lg-glass'))[3] == 0
                page.get_by_role('radio', name='Тонированное', exact=True).check()
            page.keyboard.press('Escape')
            page.keyboard.press('Escape')
            screenshot(page, f'{browser.browser_type.name}-Края-{w}x{h}')
        page.locator('#lgMenuToggle').click()
        toggle.click()
        expect(theme_bar).to_have_attribute('content', original)


def check_day_and_evening(browser, base):
    with browser.new_context(color_scheme='light', reduced_motion='reduce') as context:
        mock_cloud(context)
        page = context.new_page()
        page.goto(base + '/index.html')
        page.locator('#lgMenuToggle').click()
        page.locator('#homeLandscapeToggle').click()
        page.keyboard.press('Escape')
        page.locator('#subjBar [data-id=math]').click()
        page.locator('#subTabs [data-id=oge]').click()
        page.locator('#lgMenuToggle').click()
        page.locator('#menuFieldSettings').click()
        page.get_by_role('radio', name='Тонированное', exact=True).check()
        for theme, file in [('dark', 'landscape-winter.webp'), ('light', 'landscape-winter-day.webp')]:
            page.locator(f'#fieldTheme input[value={theme}]').check()
            expect(page.locator('html')).to_have_attribute('data-theme',theme)
            expect_photo(page, file)
            ink = 'rgb(16, 56, 73)' if theme == 'light' else 'rgb(255, 255, 255)'
            expect(page.locator('#mainTabs button:not(.active)').first).to_have_css('color', ink)
            for name, scene in [('Лагуна','lagoon'), ('Терракота','canyon'), ('Багряная','autumn'),
                                ('Луговая','river'), ('Сумерки','heather'), ('Полярная','winter')]:
                page.get_by_role('radio', name=name, exact=True).check()
                suffix = '-day.webp' if theme == 'light' else '.webp'
                filename = 'landscape-' + scene + suffix
                expect_photo(page, filename)
                expect(page.locator('#mainTabs button.active')).to_have_css('color','rgb(255, 255, 255)')
            expect(page.locator('#topics .item-num').first).to_have_css('color', ink)
        page.get_by_role('radio', name='Багряная', exact=True).check()
        page.keyboard.press('Escape')
        page.keyboard.press('Escape')
        page.locator('#subjBar [data-id=inf]').click()
        expect_photo(page, 'landscape-autumn-day.webp')
        page.reload()
        expect(page.locator('html')).to_have_attribute('data-mathh-accent','rus')
        expect_photo(page, 'landscape-autumn-day.webp')
        page.locator('#subjBar [data-id=inf]').click()
        page.locator('#subTabs [data-id=oge]').click()
        page.locator('#lgMenuToggle').click()
        page.locator('#menuFieldSettings').click()
        page.get_by_role('radio', name='Полярная', exact=True).check()
        page.locator('#fieldTheme input[value=system]').check()
        page.emulate_media(color_scheme='dark')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        expect_photo(page, 'landscape-winter.webp')
        check_transparency(page)



def check(browser, base, mobile):
    width, height = (390, 844) if mobile else (1440, 900)
    with browser.new_context(viewport={"width": width, "height": height}, has_touch=mobile,
                             is_mobile=mobile, reduced_motion="reduce",
                             color_scheme="dark" if mobile else "light") as context:
        mock_cloud(context)
        page = context.new_page()
        day, evening = 'landscape-winter-day.webp', 'landscape-river.webp'
        expected = evening if mobile else day
        requests = []
        page.on("response", lambda response: requests.append(response)
                if '/landscape-' in response.url and response.url.endswith('.webp') else None)
        page.goto(base + "/index.html")
        page.wait_for_function("() => !!window.MathhThemeProfile")
        if mobile:
            page.wait_for_function("() => MathhThemeProfile.info().canWrite")
            page.evaluate("""() => MathhThemeProfile.write('home', {
                background: 'lines', accent: {id: 'custom', color: '#416d68'}
            })""")
            page.evaluate("() => MathhGlass.set('full')")
        normal = appearance(page)
        default_button = rgba(page.locator("#homeAccountBtn"))
        default_layers = page.locator("#subjBar").evaluate("el=>getComputedStyle(el).backgroundImage")
        assert wallpaper(page) == "none"
        assert not requests, "В обычном режиме фотография не загружается"
        menu = page.locator("#lgMenuToggle")
        mode = page.get_by_role("button", name="Экспериментальный режим отображения", exact=True)
        expect(page.get_by_role("button", name="Экспериментальный режим отображения", include_hidden=True)).to_have_count(1)
        assert page.locator("#lgMenuItems #homeLandscapeToggle").count() == 1
        menu.press("Enter")
        expect(mode).to_have_attribute("aria-pressed", "false")
        check_menu_icons(page)
        expect(mode.locator(".lg-label")).to_have_css("opacity", "1")
        if mobile:
            label = mode.locator(".lg-label")
            bounds = label.bounding_box()
            assert 0 <= bounds["x"] < bounds["x"] + bounds["width"] <= width
            label.tap()
        else:
            mode.focus()
            mode.press("Space")
        expect(mode).to_have_attribute("aria-pressed", "true")
        expect_photo(page, expected)
        check_menu_icons(page)
        for layer in ("#homeToolsScene", "#homeCatalogScene"):
            expect(page.locator(layer + " img")).to_have_attribute("src", expected)
            page.wait_for_function(
                "selector => document.querySelector(selector).style.clipPath.startsWith('path(')", arg=layer
            )
        expect(mode.locator("svg")).to_have_css("color", "rgb(245, 250, 251)")
        if not mobile:
            expect(page.locator("#homeDemoLink")).to_have_css("color", "rgb(245, 250, 251)")
        assert normal == appearance(page)
        assert page.locator('#homeSceneBackdrop img').evaluate('image => image.complete && image.naturalWidth >= 1000')
        assert any(response.ok for response in requests)
        assert all(response.url.endswith(expected) for response in requests)

        prefix = browser.browser_type.name
        screenshot(page, f"{prefix}-Меню-{width}")
        glass_alpha = .55 if mobile else 0
        glass(page.locator(".lg-menu-glass"), glass_alpha)
        check_reflection(page.locator(".lg-menu-glass"))
        glass(page.locator("#subjBar"), glass_alpha)
        check_hint_style(page, mode.locator(".lg-label"))
        check_button_tint(page, mobile)
        page.locator("#menuFieldSettings").click()
        settings = page.get_by_role("region", name="Настройки")
        glass(settings, glass_alpha)
        expect(page.get_by_role('slider', name='Прозрачность стекла')).to_have_value('75')
        expect(page.get_by_role('slider', name='Размытие фона')).to_have_value('3')
        if not mobile:
            expect(page.get_by_role('radio', name='Прозрачное', exact=True)).to_be_checked()
            expect(page.locator('#homeCatalogScene img')).to_have_css('filter', 'blur(3px) blur(10px) saturate(1.25)')
        check_reflection(settings)
        screenshot(page, f"{prefix}-Настройки-{width}")
        page.keyboard.press("Escape")
        page.locator(".lg-menu .ts-share-btn").click()
        glass(page.locator(".ts-share-pop"), .94 if mobile else .85)
        check_reflection(page.locator(".ts-share-pop"))
        page.locator(".lg-menu .ts-share-btn").click()
        page.keyboard.press("Escape")
        page.reload()
        expect_photo(page, expected)
        screenshot(page, f"{prefix}-Главная-{width}")
        page.locator("#homeAccountBtn").click()
        expect(page.locator("#homeAccountDialog")).to_be_visible()
        expect(page.locator("#homeEmail")).to_be_focused()
        glass(page.locator("#homeAccountDialog"), .94 if mobile else .85)
        check_reflection(page.locator("#homeAccountDialog"))
        expect(page.locator("main.wrap")).to_have_css("filter", "blur(8px)")
        screenshot(page, f"{prefix}-Вход-{width}")
        if not mobile:
            page.locator("#homeEmail").fill(INVITED["email"])
            page.locator("#homeAccountSubmit").click()
            expect(page.locator("#homeAccountBtn")).to_have_text("Аккаунт")
            check_button_tint(page, False)
        page.keyboard.press("Escape")
        expect(page.locator("main.wrap")).to_have_css("filter", "none")
        page.locator('#subjBar [data-id="math"]').click()
        page.locator('#subTabs [data-id="oge"]').click()
        task = page.locator('#topics a[href="oge10.html"]')
        expect(task).to_be_visible()
        for selector in ("#subjBar", "#mainTabs", "#subTabs"):
            capsule = page.locator(selector)
            glass(capsule, glass_alpha)
            selection = capsule.locator(".catalog-indicator.is-visible")
            glass(selection, .92)
            expected_tint = [35,76,53] if mobile else [24,76,90]
            assert all(abs(a-b) <= 1 for a,b in zip(rgba(selection)[:3], expected_tint))
            expect(selection).to_have_css("border-top-width", "1px")
            ink = 'rgb(255, 255, 255)' if mobile else 'rgb(245, 250, 251)'
            assert capsule.locator("button").evaluate_all("(bs, ink)=>bs.every(b=>getComputedStyle(b).color===(b.matches('.active') ? 'rgb(255, 255, 255)' : ink))", ink)
            check_reflection(capsule)
            check_reflection(selection)
        check_reflection(page.locator("#topics .topic").first)
        check_reflection(page.locator("#homeAccountBtn"))
        screenshot(page, f"{prefix}-Каталог-{width}")
        task.click()
        page.wait_for_url("**/oge10.html")
        assert wallpaper(page) == "none"
        page.go_back()
        expect(task).to_be_visible()
        expect_photo(page, expected)
        # Отключение в соседней вкладке действует и на уже открытом каталоге.
        other = context.new_page()
        other.goto(base + "/index.html")
        other.locator("#lgMenuToggle").click()
        other_mode = other.locator("#homeLandscapeToggle")
        expect(other_mode).to_have_attribute("aria-pressed", "true")
        other_mode.click()
        expect(other_mode).to_have_attribute("aria-pressed", "false")
        page.wait_for_function("() => !document.documentElement.hasAttribute('data-home-landscape')")
        assert wallpaper(page) == "none"
        page.reload()
        assert wallpaper(page) == "none"
        assert normal == appearance(page)
        assert rgba(page.locator("#homeAccountBtn")) == default_button
        assert page.locator("#subjBar").evaluate("el=>getComputedStyle(el).backgroundImage") == default_layers
        page.locator("#lgMenuToggle").click()
        expect(mode).to_have_attribute("aria-pressed", "false")
        check_menu_icons(page)


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            options = {"ignore_default_args": ["--hide-scrollbars"], "args": ["--disable-features=OverlayScrollbar"]} if engine.name == "chromium" else {}
            with engine.launch(**options) as browser:
                check_motion(browser, base)
                check_subject_switches(browser, base)
                check_loading(browser, base, 390 if engine.name == "webkit" else 1440)
                check_phone_edges(browser, base)
                check_day_and_evening(browser, base)
                for mobile in (False, True):
                    check(browser, base, mobile)
            print(f"{engine.name} — готово")
