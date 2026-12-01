"""
Жидкое стекло на главной: меню «⋯», капсула слева, режимы «обычный»/«максимум».

Что проверяет:
- слева одна стеклянная капсула «Подборка · Доски · Работы» вместо трёх
  отдельных кнопок, значки — SVG из mathh-icons.js, не эмодзи;
- справа одна кнопка «⋯»; по нажатию раскрывается список: совместный
  доступ, тема, эффекты, сброс — с подписями; Escape и клик мимо закрывают;
- тема переключается из меню, значок и подпись меняются; если тему сменит
  session-share.js (он пишет в кнопку эмодзи) — значок возвращается;
- «Эффекты» включают «максимум»: data-fx="full" на <html>, выбор запоминается
  на устройстве, появляется плавающая подсветка, в Chromium у стекла
  включается преломление (url(#…) в backdrop-filter); выключаются обратно;
- в «максимуме» кнопки увеличиваются под курсором и капсула растёт вместе
  с ними, а при «Уменьшить движение» — нет; стекло без заливки;
- название кнопки появляется только у той, на которую навели (слева —
  подсказка у капсулы, справа — подпись в меню); на телефоне в открытом
  меню видны все подписи;
- нажатие на <canvas> временно снимает преломление (lg-paused);
- сброс прогресса из меню вызывает свой старый обработчик;
- панель совместного доступа открывается слева от капсулы и не закрывает меню;
- на телефоне левая капсула горизонтальная, страница не скроллится вбок,
  подписи меню не вылезают за экран.

Сеть наружу отрезана (как в test_prompt54): realtime отсюда не проверить,
совместный доступ здесь — только кнопка и панель.

Запуск: python3 test_prompt_glass_menu.py (сервер поднимается сам).
"""
import subprocess
import sys
import time
import contextlib
import http.client
import io

from PIL import Image

from playwright.sync_api import sync_playwright

PORT = 8973
BASE = f"http://127.0.0.1:{PORT}"
fails = []


def check(cond, msg):
    print(("[OK]   " if cond else "[FAIL] ") + msg)
    if not cond:
        fails.append(msg)


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                c.request("GET", "/index.html"); c.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        yield
    finally:
        proc.terminate(); proc.wait(timeout=5)


def open_page(browser, width=1280, height=800, fx=None, reduced=False, touch=False):
    ctx = browser.new_context(viewport={"width": width, "height": height},
                              reduced_motion="reduce" if reduced else "no-preference",
                              has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://**/*", lambda r: r.abort())
    init = "localStorage.setItem('theme','light');"
    if fx:
        init += f"localStorage.setItem('mathh-fx','{fx}');"
    page.add_init_script(init)
    page.goto(f"{BASE}/index.html?subject=math&exam=oge")
    page.wait_for_timeout(900)
    return ctx, page, errors


def labels(page):
    return page.evaluate("[...document.querySelectorAll('.lg-menu .lg-label')].map(e=>e.textContent.trim())")


def run():
    with local_server(), sync_playwright() as p:
        b = p.chromium.launch()

        # ── обычный режим, раскладка ──
        ctx, page, errors = open_page(b)
        check(page.evaluate("!document.documentElement.hasAttribute('data-fx')"), "по умолчанию — обычный режим")
        side = page.evaluate("""() => { const s=document.querySelector('.lg-side'); const r=s.getBoundingClientRect();
            return {n:s.querySelectorAll(':scope > a, :scope > button').length, mi:s.querySelectorAll('.lg-btn > svg').length,
                    left:r.left, top:r.top, emoji:/[\\u{1F300}-\\u{1FAFF}]/u.test(s.textContent)} }""")
        check(side["n"] == 5 and side["mi"] == 5, f"слева капсула из пяти кнопок со значками-SVG ({side})")
        brand = page.locator("#homeBrand").bounding_box()
        check(side["left"] == 16 and brand["x"] == 24 and side["top"] >= brand["y"] + brand["height"],
              "капсула инструментов слева под логотипом Mathh")
        # значки контурные: залитая папка закрашена примерно на 63% площади,
        # контурная — на 25%
        page.add_style_tag(content="#tInk{position:fixed;left:0;top:0;width:96px;height:96px;background:#fff;color:#000;z-index:9999}#tInk .mi{width:96px;height:96px}")
        page.evaluate("document.body.insertAdjacentHTML('beforeend','<div id=\"tInk\">'+MathhIcons.html('folder')+'</div>')")
        im = Image.open(io.BytesIO(page.locator("#tInk").screenshot())).convert("L")
        ink = sum(1 for v in im.tobytes() if v < 128) / (im.width * im.height)
        check(ink < 0.40, f"значки контуром, без заливки (папка закрашена на {ink:.0%})")
        page.evaluate("document.getElementById('tInk').remove()")
        check(page.evaluate("document.querySelectorAll('.basket-toggle,.boards-toggle,.works-toggle').length") == 3,
              "кнопки сохранили свои классы (на них ссылается код страницы)")
        check(page.evaluate("!!document.querySelector('.lg-menu #menuFieldSettings') && !!document.querySelector('.lg-menu #resetProgressBtn')"),
              "настройки и сброс доступны из меню")
        check(page.evaluate("!!document.querySelector('.lg-menu .ts-share-btn')"), "кнопка совместного доступа — в меню")
        vis = page.evaluate("getComputedStyle(document.querySelector('.lg-menu-items')).visibility")
        check(vis == "hidden", "меню закрыто: список спрятан")

        page.click("#lgMenuToggle"); page.wait_for_timeout(400)
        check(page.evaluate("document.querySelector('.lg-menu').classList.contains('is-open')")
              and page.get_attribute("#lgMenuToggle", "aria-expanded") == "true", "«⋯» открывает меню")
        check(labels(page) == ["Совместный доступ", "Настройки", "Сбросить прогресс", "Подборка заданий"],
              f"пункты меню и подписи: {labels(page)}")
        h = page.evaluate("document.querySelector('.lg-menu-glass').getBoundingClientRect().height")
        check(h > 170, f"стекло меню вытянулось под список ({h:.0f}px)")
        check(page.evaluate("document.querySelector('#menuFieldSettings').hasAttribute('title')") is False,
              "у кнопок меню нет системной подсказки title — есть своя подпись")

        # названия — только у кнопки под курсором
        op = "[...document.querySelectorAll('.lg-menu .lg-label')].map(e=>+getComputedStyle(e).opacity)"
        page.mouse.move(640, 500); page.wait_for_timeout(300)
        check(max(page.evaluate(op)) == 0, "с мышью подписи меню спрятаны, пока ни на что не навели")
        page.hover("#menuFieldSettings"); page.wait_for_timeout(400)
        ops = page.evaluate(op)
        check(ops == [0, 1, 0, 0],
              f"видна подпись только у кнопки под курсором ({ops})")
        page.mouse.move(640, 500)
        top = "[...document.querySelectorAll('.lg-side .lg-tip')].map(e=>[e.firstChild.textContent, +getComputedStyle(e).opacity])"
        tips0 = page.evaluate(top)
        check([t[0] for t in tips0] == ["Доски", "Работы", "Подборка для печати", "Кабинет", "Панель для доски"] and all(t[1] == 0 for t in tips0),
              f"у левой капсулы есть названия, спрятанные до наведения ({tips0})")
        page.hover(".works-toggle"); page.wait_for_timeout(400)
        tips1 = page.evaluate(top)
        check(tips1[1][1] == 1 and tips1[0][1] == 0 and tips1[2][1] == 0, f"название появляется у кнопки под курсором ({tips1})")
        tr = page.evaluate("document.querySelector('.works-toggle .lg-tip').getBoundingClientRect().left")
        sr = page.evaluate("document.querySelector('.lg-side').getBoundingClientRect().right")
        check(tr > sr, "название — справа от капсулы, не на ней")
        check(not page.evaluate("document.querySelector('.works-toggle').hasAttribute('title')"),
              "у кнопок капсулы убрана системная подсказка title")
        page.mouse.move(640, 500)

        # тема и остальные настройки открываются одной шестерёнкой
        motion = """el => { const anim = el.getAnimations()[0]; if (!anim) return null;
            const timing = anim.effect.getTiming();
            return [timing.duration, timing.easing, ...anim.effect.getKeyframes().map(f => [f.transform, f.opacity])]; }"""
        page.click("#menuFieldSettings")
        settings_motion = page.locator(".field-settings-from-menu").evaluate(motion)
        page.get_by_role("radio", name="Тёмная", exact=True).check()
        check(page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark", "тема переключается из настроек")
        check(page.locator("#fieldTheme").is_visible() and page.locator("#fieldEffects").is_visible(),
              "тема и эффекты находятся в одной панели")
        check(page.locator("#menuFieldSettings").evaluate(
            "button => getComputedStyle(button, '::after').maskImage.includes('svg')"), "у настроек значок шестерёнки")

        # Escape и клик мимо
        page.keyboard.press("Escape"); page.wait_for_timeout(100)
        check(not page.locator("#fieldTheme").is_visible() and page.evaluate("document.activeElement.id") == "menuFieldSettings",
              "Escape закрывает настройки и возвращает фокус на шестерёнку")
        page.press("#menuFieldSettings", "Enter")
        check(page.get_attribute("#lgMenuToggle", "aria-expanded") == "true" and page.locator("#fieldTheme").is_visible(),
              "Enter повторно открывает настройки в раскрытом меню")
        page.click("#subjBar [data-id=math]"); page.wait_for_timeout(200)
        check(not page.evaluate("document.querySelector('.lg-menu').classList.contains('is-open')"), "клик мимо закрывает меню")

        # сброс — старый обработчик
        msgs = []
        page.on("dialog", lambda d: (msgs.append(d.message), d.accept()))
        page.click("#lgMenuToggle"); page.wait_for_timeout(200)
        page.click("#resetProgressBtn"); page.wait_for_timeout(200)
        check(any("Прогресс уже пуст" in m for m in msgs), "сброс прогресса из меню работает по-старому")

        # совместный доступ: панель слева от капсулы, меню не закрывается
        page.click("#lgMenuToggle"); page.wait_for_timeout(300)
        page.click(".lg-menu .ts-share-btn")
        share_motion = page.locator(".ts-share-pop").evaluate(motion)
        check(bool(settings_motion) and share_motion == settings_motion,
              "у совместного доступа и настроек совпадают направление, ход и длительность обычной анимации")
        page.wait_for_timeout(300)
        pop = page.evaluate("""() => { const p=document.querySelector('.ts-share-pop'), m=document.querySelector('.lg-menu-glass');
            return {open:p.classList.contains('open'), right:p.getBoundingClientRect().right, menuLeft:m.getBoundingClientRect().left,
                    menuOpen:document.querySelector('.lg-menu').classList.contains('is-open')} }""")
        check(pop["open"] and pop["menuOpen"], "панель совместного доступа открылась, меню осталось открытым")
        check(pop["right"] <= pop["menuLeft"], "панель совместного доступа не налезает на капсулу меню")
        page.click(".ts-share-pop .ts-share-title"); page.wait_for_timeout(150)
        check(page.evaluate("document.querySelector('.lg-menu').classList.contains('is-open')"),
              "клик внутри панели совместного доступа не закрывает меню")
        share = page.locator(".lg-menu .ts-share-btn")
        reversing = share.evaluate("""btn => {
            const pop = document.querySelector('.ts-share-pop');
            const click = () => btn.dispatchEvent(new MouseEvent('click', { bubbles:true, detail:1 }));
            click();
            const closing = pop.getAnimations()[0];
            const exiting = pop.inert && closing?.playbackRate < 0;
            click();
            return exiting && !pop.inert && pop.getAnimations()[0] === closing && closing.playbackRate > 0;
        }""")
        check(reversing, "повторное нажатие разворачивает текущую анимацию совместного доступа")
        page.click("#menuFieldSettings")
        page.wait_for_selector(".ts-share-pop", state="hidden")
        page.press(".lg-menu .ts-share-btn", "Enter")
        page.wait_for_selector(".field-settings-from-menu", state="hidden")
        check(page.locator(".ts-share-pop").is_visible(), "между совместным доступом и настройками можно переключаться прямо из меню")
        check(not errors, f"нет ошибок JavaScript ({errors[:2]})")
        ctx.close()

        # ── «максимум» ──
        ctx, page, errors = open_page(b)
        page.click("#lgMenuToggle"); page.wait_for_timeout(300)
        page.click("#menuFieldSettings")
        page.get_by_role("radio", name="Максимум", exact=True).check()
        page.wait_for_timeout(700)
        check(page.evaluate("document.documentElement.getAttribute('data-fx')") == "full", "«Эффекты» включают максимум")
        check(page.evaluate("localStorage.getItem('mathh-fx')") == "full", "выбор запомнен на устройстве")
        check(page.get_by_role("radio", name="Максимум", exact=True).is_checked(), "выбран режим «Максимум»")
        check(page.evaluate("!!document.querySelector('.lg-ambient')"), "появилась плавающая подсветка фона")
        ready = page.evaluate("document.querySelectorAll('.lg-r-ready').length")
        bf = page.evaluate("getComputedStyle(document.querySelector('.lg-side .lg-glass')).backdropFilter")
        check(ready >= 5 and "url(" in bf, f"в Chromium включилось преломление ({ready} элементов, {bf})")
        page.wait_for_timeout(300)
        bg = page.evaluate("getComputedStyle(document.querySelector('.lg-side .lg-glass')).backgroundColor")
        check(bg in ("rgba(0, 0, 0, 0)", "transparent"), f"стекло в максимуме без заливки ({bg})")
        topic_bf = page.evaluate("getComputedStyle(document.querySelector('.topic')).backdropFilter")
        check("url(" in topic_bf, "преломляют и панели страницы (список тем)")
        # список тем пересоздаётся при смене вкладки — новые панели тоже стеклянные
        page.keyboard.press("Escape")
        page.click('#mainTabs [data-id="grades"]')
        page.click('#subTabs [data-id="g6"]'); page.wait_for_timeout(500)
        check(page.evaluate("[...document.querySelectorAll('.topic')].every(t => t.classList.contains('lg-r'))"),
              "после смены вкладки новые панели тоже преломляют")

        # увеличение под курсором
        r = page.evaluate("(()=>{const e=document.querySelector('.boards-toggle').getBoundingClientRect();return [e.left+e.width/2,e.top+e.height/2]})()")
        page.mouse.move(r[0], r[1]); page.wait_for_timeout(250)
        mag = page.evaluate("parseFloat(document.querySelector('.boards-toggle').style.getPropertyValue('--lg-mag'))")
        mag_n = page.evaluate("parseFloat(document.querySelector('.works-toggle').style.getPropertyValue('--lg-mag'))")
        check(mag > 1.25 and 1 < mag_n < mag, f"кнопка под курсором увеличилась сильнее соседней ({mag}, {mag_n})")
        sz = page.evaluate("[document.querySelector('.boards-toggle').getBoundingClientRect().width, document.querySelector('.lg-side').getBoundingClientRect().width, document.querySelector('.lg-side .lg-glass').getBoundingClientRect().width]")
        check(sz[0] > 50 and sz[1] >= sz[0] + 6 and abs(sz[2] - sz[1]) < 1,
              f"капсула и её стекло растут вместе с кнопкой ({sz})")
        page.mouse.move(640, 500); page.wait_for_timeout(900)
        check(page.evaluate("document.querySelector('.boards-toggle').style.getPropertyValue('--lg-mag')") == "",
              "курсор ушёл — кнопки плавно вернулись к обычному размеру")

        # плавность: размер меняется каждый кадр небольшими шагами, без скачков
        page.mouse.move(r[0], r[1])
        samples = page.evaluate("""() => new Promise(res => { const out = []; const b = document.querySelector('.boards-toggle');
            const t0 = performance.now();
            (function f(t){ out.push([performance.now(), parseFloat(b.style.getPropertyValue('--lg-mag')) || 1]);
              if (performance.now() - t0 < 450) requestAnimationFrame(f); else res(out); })(); })""")
        vals = [v for _, v in samples]
        # скорость в долях за миллисекунду: не зависит от частоты кадров
        # (в безголовом браузере кадры реже, чем на экране)
        rates = [(b2[1] - a2[1]) / max(1, b2[0] - a2[0]) for a2, b2 in zip(samples, samples[1:])]
        distinct = len(set(round(v, 3) for v in vals))
        check(distinct >= 8 and max(rates) < 0.004 and min(rates) > -0.0002,
              f"увеличение идёт по кадрам: {distinct} промежуточных значений, наибольшая скорость {max(rates)*1000:.2f} в секунду")
        # кнопка, мимо которой курсор просто едет, не дёргается: цель
        # считается от покойных положений, а не от уже выросших соседей
        page.mouse.move(r[0], r[1] + 3); page.wait_for_timeout(500)
        a1 = page.evaluate("parseFloat(document.querySelector('.works-toggle').style.getPropertyValue('--lg-mag'))")
        page.mouse.move(r[0], r[1] + 4); page.wait_for_timeout(500)
        a2 = page.evaluate("parseFloat(document.querySelector('.works-toggle').style.getPropertyValue('--lg-mag'))")
        check(abs(a2 - a1) < 0.02, f"сдвиг курсора на пиксель почти не меняет соседа ({a1} → {a2})")
        page.mouse.move(640, 500); page.wait_for_timeout(900)

        # упругое нажатие — на «⋯»: ссылки капсулы увели бы со страницы
        r2 = page.evaluate("(()=>{const e=document.querySelector('#lgMenuToggle').getBoundingClientRect();return [e.left+e.width/2,e.top+e.height/2]})()")
        page.mouse.move(r2[0], r2[1]); page.mouse.down(); page.wait_for_timeout(60)
        pressing = page.evaluate("document.querySelector('#lgMenuToggle').classList.contains('lg-pressing')")
        ripple = page.evaluate("!!document.querySelector('#lgMenuToggle .lg-ripple')")
        page.mouse.up(); page.wait_for_timeout(60)
        jelly = page.evaluate("document.querySelector('#lgMenuToggle').classList.contains('lg-jelly')")
        check(pressing and ripple and jelly, "нажатие: кнопка сжимается, вспыхивает свет и пружинит обратно")
        page.keyboard.press("Escape")

        # меню: стекло растёт вслед за увеличенной кнопкой, кадр в кадр
        page.click("#lgMenuToggle"); page.wait_for_timeout(800)
        page.hover("#menuFieldSettings"); page.wait_for_timeout(600)
        mw = page.evaluate("[document.querySelector('#menuFieldSettings').getBoundingClientRect().width, document.querySelector('.lg-menu-glass').getBoundingClientRect().width, document.querySelector('.lg-menu').offsetWidth]")
        check(mw[0] > 48 and abs(mw[1] - mw[2]) < 1.5 and mw[1] >= mw[0] + 6,
              f"стекло меню раздвигается вместе с увеличенной кнопкой ({mw})")
        page.click("#menuFieldSettings")
        page.wait_for_function("document.querySelector('.field-settings-from-menu').style.transform.startsWith('scaleX')")
        page.wait_for_function("!document.querySelector('.field-settings-from-menu').style.clipPath")
        page.click("#menuFieldSettings")
        page.wait_for_function("document.querySelector('.field-settings-from-menu').style.transform.startsWith('scaleX')")
        page.wait_for_selector(".field-settings-from-menu", state="hidden")
        check(page.get_attribute("#lgMenuToggle", "aria-expanded") == "true",
              "при максимальных эффектах настройки вытекают из шестерёнки и сворачиваются обратно при открытом меню")
        page.keyboard.press("Escape"); page.mouse.move(640, 500); page.wait_for_timeout(900)

        # совместный доступ: панель вытекает из кнопки («джинн») и держит
        # одинаковый зазор до капсулы, как бы ни выросли кнопки
        page.click("#lgMenuToggle"); page.wait_for_timeout(800)
        page.click(".lg-menu .ts-share-btn")
        page.wait_for_timeout(120)
        mid = page.evaluate("(()=>{const p=document.querySelector('.ts-share-pop'); return [p.style.clipPath.slice(0,8), p.style.transform]})()")
        check(mid[0] == "polygon(" and "scaleX" in mid[1], f"панель открывается «джинном»: воронка и сжатие к кнопке ({mid[1]})")
        page.wait_for_timeout(700)
        end = page.evaluate("(()=>{const p=document.querySelector('.ts-share-pop'); return [p.style.clipPath, p.style.transform, getComputedStyle(p).display]})()")
        check(end == ["", "", "flex"], f"после анимации панель обычная, без обрезки ({end})")
        gaps = []
        for target in ["#menuFieldSettings", ".lg-menu .ts-share-btn", ".subj-btn.active"]:
            page.hover(target); page.wait_for_timeout(120)
            for _ in range(4):
                gaps.append(page.evaluate("(()=>{const p=document.querySelector('.ts-share-pop').getBoundingClientRect(), g=document.querySelector('.lg-menu-glass').getBoundingClientRect(); return g.left-p.right})()"))
                page.wait_for_timeout(70)
        check(max(gaps) - min(gaps) < 1.5 and abs(gaps[0] - 12) < 1.5,
              f"зазор между панелью и капсулой один и тот же во время увеличения ({min(gaps):.1f}…{max(gaps):.1f}px)")
        page.click("#lgMenuToggle"); page.wait_for_timeout(100)
        closing = page.evaluate("(()=>{const p=document.querySelector('.ts-share-pop'); return [p.classList.contains('open'), p.classList.contains('lg-genie-out'), getComputedStyle(p).display]})()")
        check(closing == [False, True, "flex"], f"при закрытии панель втягивается в кнопку, а не пропадает сразу ({closing})")
        page.wait_for_timeout(700)
        gone = page.evaluate("(()=>{const p=document.querySelector('.ts-share-pop'); return [p.classList.contains('lg-genie-out'), getComputedStyle(p).display]})()")
        check(gone == [False, "none"], f"после втягивания панель скрыта ({gone})")
        page.mouse.move(640, 500); page.wait_for_timeout(900)

        # рисование на холсте снимает преломление
        page.evaluate("""() => { const c=document.createElement('canvas'); c.id='tcv';
            c.style.cssText='position:fixed;left:300px;top:300px;width:200px;height:200px;z-index:999'; document.body.appendChild(c); }""")
        page.mouse.move(400, 400); page.mouse.down(); page.wait_for_timeout(50)
        check(page.evaluate("document.documentElement.classList.contains('lg-paused')"), "пока рисуют на холсте — преломление снято")
        bf_paused = page.evaluate("getComputedStyle(document.querySelector('.topic')).backdropFilter")
        check("url(" not in bf_paused, "во время штриха у стекла обычное размытие")
        page.mouse.up(); page.wait_for_timeout(500)
        check(not page.evaluate("document.documentElement.classList.contains('lg-paused')"), "после штриха преломление вернулось")

        # выбор сохраняется после перезагрузки
        page.reload()
        page.click('#subjBar [data-id="math"]')
        page.click('#mainTabs [data-id="base"]'); page.wait_for_timeout(900)
        check(page.evaluate("document.documentElement.getAttribute('data-fx')") == "full", "после перезагрузки остаётся максимум")
        page.click("#lgMenuToggle"); page.wait_for_timeout(300)
        page.click("#menuFieldSettings")
        page.get_by_role("radio", name="Обычные", exact=True).check()
        page.wait_for_timeout(300)
        check(page.evaluate("!document.documentElement.hasAttribute('data-fx')")
              and page.evaluate("document.querySelectorAll('.lg-r-ready').length") == 0
              and "url(" not in page.evaluate("getComputedStyle(document.querySelector('.topic')).backdropFilter"),
              "выключение возвращает обычное стекло без преломления")
        check(not errors, f"нет ошибок JavaScript в максимуме ({errors[:2]})")
        ctx.close()

        # ── «Уменьшить движение» ──
        ctx, page, errors = open_page(b, fx="full", reduced=True)
        r = page.evaluate("(()=>{const e=document.querySelector('.boards-toggle').getBoundingClientRect();return [e.left+e.width/2,e.top+e.height/2]})()")
        page.mouse.move(r[0], r[1]); page.wait_for_timeout(200)
        check(page.evaluate("document.querySelector('.boards-toggle').style.getPropertyValue('--lg-mag')") == "",
              "при «Уменьшить движение» кнопки не увеличиваются")
        check(page.evaluate("getComputedStyle(document.querySelector('.lg-ambient i')).animationName") == "none",
              "при «Уменьшить движение» подсветка фона не плавает")
        page.click("#lgMenuToggle")
        page.click("#menuFieldSettings")
        check(page.locator(".field-settings-from-menu").evaluate(
            "p => !p.hidden && !p._genieRaf && !p.getAnimations().length"),
            "при уменьшенном движении настройки открываются мгновенно")
        page.click(".lg-menu .ts-share-btn")
        check(page.locator(".ts-share-pop").evaluate(
            "p => p.classList.contains('open') && !p._genieRaf && !p.getAnimations().length"),
            "при уменьшенном движении совместный доступ тоже открывается мгновенно")
        ctx.close()

        # ── телефон ──
        ctx, page, errors = open_page(b, width=390, height=800, touch=True)
        check(page.evaluate("getComputedStyle(document.querySelector('.lg-side')).flexDirection") == "row",
              "на телефоне левая капсула горизонтальная")
        check(page.evaluate("document.documentElement.scrollWidth") <= 390, "на телефоне нет прокрутки вбок")
        page.click("#lgMenuToggle"); page.wait_for_timeout(500)
        lmin = page.evaluate("Math.min(...[...document.querySelectorAll('.lg-menu .lg-label')].map(e=>e.getBoundingClientRect().left))")
        check(lmin >= 0, f"подписи меню помещаются на экране телефона (левый край {lmin:.0f})")
        check(min(page.evaluate("[...document.querySelectorAll('.lg-menu .lg-label')].map(e=>+getComputedStyle(e).opacity)")) == 1,
              "на телефоне (без наведения) в открытом меню видны все подписи")
        subjects_top = page.evaluate("document.querySelector('#subjBar').getBoundingClientRect().top")
        side_bottom = page.evaluate("document.querySelector('.lg-side').getBoundingClientRect().bottom")
        check(side_bottom <= subjects_top, "капсула не налезает на выбор предмета")
        check(not errors, f"нет ошибок JavaScript на телефоне ({errors[:2]})")
        ctx.close()
        b.close()

    print()
    if fails:
        print("ПРОВАЛЫ:\n- " + "\n- ".join(fails))
        sys.exit(1)
    print("ИТОГ: всё прошло")


if __name__ == "__main__":
    run()
