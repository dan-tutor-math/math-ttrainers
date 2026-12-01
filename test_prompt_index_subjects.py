"""
Главная (index.html): выбор предмета — Математика, Русский, Обществознание, Английский.

Проверяет:
  1. на входе только предметы; после выбора математики доступны Экзамены, Классы, Основа;
  2. номера ОГЭ и тренажёры шестого класса открываются через нужный раздел;
  3. после выбора русского и ОГЭ видны все номера, ссылки и акцент предмета;
  4. повторный клик сворачивает раздел, перезагрузка возвращает к предметам;
  5. обществознание — номера ОГЭ (soc_oge.html, подробно — test_prompt_soc_oge.py),
     английский — наборы ОГЭ (eng_oge.html?n=…, подробно — test_prompt_eng_oge.py);
  6. ?subject=… открывает предмет и пропадает из адреса; мусор → математика;
  7. открытая «Подборка» закрывается выбором предмета;
  8. из списка русского — в тренажёр и кнопкой «←» обратно, на русский;
  9. тёмная тема — свой тон акцента; телефон 390 px — без горизонтальной
     прокрутки, капсула предметов в экране;
 10. ошибок JavaScript нет.

Совместный режим здесь не менялся: переход по карточке во время сессии идёт
через тот же обработчик на #topics. Websocket из песочницы закрыт — переход
учителя с учениками по карточке русского проверять на сайте руками.

Запуск: python3 test_prompt_index_subjects.py (сервер поднимается сам).
"""
import contextlib
import http.client
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 8992
BASE = f"http://127.0.0.1:{PORT}"
HERE = os.path.dirname(os.path.abspath(__file__))


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT)], cwd=HERE,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/index.html")
                conn.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        else:
            raise RuntimeError("локальный сервер не поднялся")
        yield
    finally:
        proc.terminate()


FAILS = []


def check(cond, msg):
    print(("  ок  " if cond else "  ОШИБКА  ") + msg)
    if not cond:
        FAILS.append(msg)


INK = "getComputedStyle(document.documentElement).getPropertyValue('--ink').trim().toUpperCase()"
ITEMS = """() => [...document.querySelectorAll('#topics .topic-item')].map(e => ({
  href: e.getAttribute('href'), num: e.querySelector('.item-num').textContent,
  name: e.querySelector('.item-name').textContent, chip: !!e.querySelector('.item-chip'),
  soon: e.classList.contains('soon') }))"""


def main():
    errors = []
    with local_server(), sync_playwright() as p:
        b = p.chromium.launch()
        # шрифты Google из песочницы не грузятся — не ждём их
        def blockfonts(route):
            route.abort()

        def new_ctx(w=1100, h=900, theme="light"):
            ctx = b.new_context(viewport={"width": w, "height": h})
            ctx.route("**/fonts.googleapis.com/**", blockfonts)
            ctx.route("**/fonts.gstatic.com/**", blockfonts)
            ctx.add_init_script(f"try{{if(!localStorage.getItem('theme'))localStorage.setItem('theme','{theme}')}}catch(e){{}}")
            return ctx

        def new_page(ctx):
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            return pg

        def go(pg, path):
            pg.goto(BASE + path, wait_until="domcontentloaded")
            pg.wait_for_selector("#subjBar .subj-btn")
            pg.wait_for_timeout(150)

        def subj(pg, sid):
            pg.click(f'.subj-btn[data-id="{sid}"]')
            pg.wait_for_timeout(150)

        ctx = new_ctx()
        pg = new_page(ctx)

        print("1. математика по умолчанию, дерево прежнее")
        go(pg, "/index.html")
        check(pg.evaluate("document.documentElement.dataset.subject") == "math", "по умолчанию — математика")
        btns = pg.eval_on_selector_all(".subj-btn", "els => els.map(e => [e.dataset.id, e.innerText.trim(), e.classList.contains('active')])")
        check([x[1] for x in btns] == ["Математика", "Информатика", "Физика", "Русский", "Обществознание", "Английский"], f"шесть предметов в порядке Даниила: {[x[1] for x in btns]}")
        check(not any(x[2] for x in btns) and pg.locator("#navBar").is_hidden(), "на входе только предметы")
        subj(pg, "math")
        check(pg.evaluate(INK) == "#004C99", f"акцент математики прежний синий ({pg.evaluate(INK)})")
        tabs = pg.eval_on_selector_all("#mainTabs .nav-tab", "els => els.map(e => e.dataset.id)")
        check(tabs == ["exams", "grades", "base"], f"вкладки математики: {tabs}")
        check(pg.locator('.nav-tab.active').get_attribute("data-id") == "exams", "при выборе математики открыт раздел экзаменов")
        pg.click('.nav-subtab[data-id="oge"]')
        pg.wait_for_timeout(150)
        titles = pg.eval_on_selector_all("#topics .section-title", "els => els.map(e => e.textContent)")
        check(titles == ["Часть 1 — краткий ответ", "Часть 2 — развёрнутый ответ"], f"ОГЭ из двух частей: {titles}")
        items = pg.evaluate(ITEMS)
        part2 = [i for i in items if (i["href"] or "").startswith("oge_part2.html")]
        check([i["href"] for i in part2] == [f"oge_part2.html?n={n}" for n in range(20, 26)], "№20–25 ведут в oge_part2.html")
        check(part2[0]["num"] == "13" and part2[-1]["num"] == "18", "нумерация второй части продолжается (13–18)")

        print("2. метки «банк ФИПИ» больше нет (промпт №22)")
        chips = [i["href"] for i in items if i["chip"]]
        check(chips == [], f"у математики меток нет: {chips}")
        pg.click('.nav-tab[data-id="grades"]')
        pg.click('.nav-subtab[data-id="g6"]')
        pg.wait_for_timeout(150)
        hrefs = [i["href"] for i in pg.evaluate(ITEMS)]
        check("gcd.html" in hrefs and "lcm.html" in hrefs, "6 класс: НОД и НОК на месте")
        check(not any(i["chip"] for i in pg.evaluate(ITEMS)), "у тренажёров-генераторов метки нет")

        print("3. русский")
        subj(pg, "rus")
        check(pg.evaluate("document.documentElement.dataset.subject") == "rus", "data-subject = rus")
        check(pg.evaluate(INK) == "#9E2A47", f"акцент — малиновый ({pg.evaluate(INK)})")
        check(not pg.locator("#topics").inner_text(), "у русского задания закрыты до выбора экзамена")
        pg.click('.nav-subtab[data-id="oge"]')
        active_tab = pg.locator("#mainTabs button.active")
        check(active_tab.evaluate("el => getComputedStyle(el).color") == "rgb(158, 42, 71)"
              and pg.locator("#mainTabs .catalog-indicator.is-visible").is_visible(),
              "выбранные «Экзамены» отмечены капсулой с малиновой подписью")
        check(pg.eval_on_selector_all("#mainTabs .nav-tab", "els => els.map(e => e.dataset.id)") == ["exams"], "у русского пока одна вкладка — «Экзамены»")
        subs = pg.eval_on_selector_all("#subTabs .nav-subtab", "els => els.map(e => [e.dataset.id, e.classList.contains('active')])")
        check(subs == [["oge", True], ["ege", False]], f"ОГЭ и ЕГЭ, открыт ОГЭ: {subs}")
        titles = pg.eval_on_selector_all("#topics .section-title", "els => els.map(e => e.textContent)")
        check(titles == ["Часть 1 — изложение", "Часть 2 — краткий ответ", "Часть 3 — сочинение"], f"три части: {titles}")
        items = pg.evaluate(ITEMS)
        check([i["num"] for i in items] == [f"{n:02d}" for n in range(1, 14)], "сквозная нумерация 01–13")
        check([i["href"] for i in items if i["href"]] == ["rus_oge01.html"] + [f"rus_oge.html?n={n}" for n in range(2, 13)] + ["rus_oge13.html"], "№1 — rus_oge01.html, №2–12 — rus_oge.html?n=…, №13 — rus_oge13.html")
        check(not any(i["soon"] for i in items), "у русского ОГЭ «скоро» больше нет")
        check(not any(i["chip"] for i in items), "у русского меток «банк ФИПИ» тоже нет (промпт №22)")
        check(items[4]["name"] == "№5. Расстановка запятых", f"названия как в rus_oge.html: {items[4]['name']}")
        check(pg.evaluate("localStorage.getItem('ogeNav:subject')") == "rus", "предмет запомнен")

        print("4. вкладки у каждого предмета свои")
        pg.click('.nav-subtab[data-id="ege"]')
        pg.wait_for_timeout(150)
        check("№27. Сочинение по тексту" in pg.inner_text("#topics"), "ЕГЭ по русскому — номера 1–27 вместо «готовим»")
        go(pg, "/index.html")
        check(pg.evaluate("document.documentElement.dataset.subject") == "rus", "после перезагрузки — снова русский")
        check(pg.locator("#navBar").is_hidden(), "при новом открытии задания свёрнуты")
        subj(pg, "math")
        check(pg.locator("#subTabs").is_visible() and not pg.locator("#topics a").count(), "математика открывает выбор экзамена")
        pg.click('.nav-tab[data-id="base"]')
        check(bool(pg.locator("#topics a").count()), "Основа открывает свои тренажёры")
        pg.click('.nav-tab[data-id="base"]')
        check(not pg.locator("#topics a").count(), "повторное нажатие сворачивает Основу")

        print("5. обществознание и английский")
        subj(pg, "soc")
        pg.click('.nav-subtab[data-id="oge"]')
        check(pg.evaluate(INK) == "#17694F", "обществознание — зелёный")
        check("№3. Сходства и различия" in pg.inner_text("#topics"), "обществознание — номера ОГЭ 2027 вместо «готовим»")
        check(pg.locator('a.topic-item[href="soc_oge.html?n=3"]').count() == 1, "№3 ведёт на soc_oge.html?n=3")
        subj(pg, "eng")
        pg.click('.nav-subtab[data-id="oge"]')
        check(pg.evaluate(INK) == "#5B3596", "английский — фиолетовый")
        check("№20–28. Грамматика" in pg.inner_text("#topics"), "английский — наборы ОГЭ вместо «готовим»")
        check(pg.locator('a.topic-item[href="eng_oge.html?n=20"]').count() == 1, "№20–28 ведёт на eng_oge.html?n=20")
        check(pg.locator('a.topic-item[href^="eng_oge.html"]').count() == 11, "у английского 11 позиций ОГЭ")

        print("6. предмет в адресе")
        go(pg, "/index.html?subject=rus")
        check(pg.evaluate("document.documentElement.dataset.subject") == "rus", "?subject=rus открывает русский")
        check("subject" not in pg.url, f"параметр убран из адреса ({pg.url})")
        check(pg.evaluate("localStorage.getItem('ogeNav:subject')") == "rus", "и запомнен")
        go(pg, "/index.html?subject=chem")
        check(pg.evaluate("document.documentElement.dataset.subject") == "math", "неизвестный предмет → математика")
        check(pg.eval_on_selector_all(".subj-btn.active", "els => els.map(e => e.dataset.id)") == ["math"], "и активна «Математика»")

        print("7. «Подборка» и предмет")
        pg.click("#lgMenuToggle"); pg.wait_for_timeout(250); pg.click("#basketToggle")  # «Подборка» — в меню «⋯»
        pg.wait_for_timeout(150)
        check("Пока пусто" in pg.inner_text("#topics"), "«Подборка» открылась")
        subj(pg, "math")
        check(pg.locator("#mainTabs").is_visible() and not pg.evaluate("basketOpen"), "клик по текущему предмету закрывает «Подборку»")
        pg.click("#lgMenuToggle"); pg.wait_for_timeout(250); pg.click("#basketToggle")  # «Подборка» — в меню «⋯»
        subj(pg, "rus")
        check(not pg.evaluate("basketOpen") and "Пока пусто" not in pg.inner_text("#topics")
              and pg.evaluate("document.documentElement.dataset.subject") == "rus", "выбор другого предмета закрывает «Подборку»")
        pg.click('.nav-subtab[data-id="oge"]')

        print("8. в тренажёр и обратно")
        pg.click('a.topic-item[href="rus_oge.html?n=5"]')
        pg.wait_for_url("**/rus_oge.html?n=5*")
        pg.wait_for_timeout(400)
        check(pg.evaluate("window.__rusOge && window.__rusOge.S.n") == 5, "карточка №5 открыла задание №5")
        go(pg, "/index.html?subject=math")
        pg.goto(BASE + "/rus_oge.html?n=5", wait_until="domcontentloaded")
        pg.wait_for_timeout(300)
        pg.click("#homeBtn")
        pg.wait_for_selector("#subjBar .subj-btn")
        pg.wait_for_timeout(150)
        check(pg.evaluate("document.documentElement.dataset.subject") == "rus", "«←» из тренажёра — на главную, на русский")
        check(pg.url.endswith("/index.html"), f"адрес чистый ({pg.url})")
        ctx.close()

        print("9. тёмная тема и телефон")
        ctx = new_ctx(theme="dark")
        pg = new_page(ctx)
        go(pg, "/index.html?subject=rus")
        check(pg.evaluate("document.documentElement.dataset.theme") == "dark", "тёмная тема")
        check(pg.evaluate(INK) == "#C9506E", f"тёмный тон русского ({pg.evaluate(INK)})")
        col = pg.eval_on_selector(".subj-btn.active", "e => getComputedStyle(e).color")
        check(col == "rgb(255, 255, 255)", f"активный предмет в тёмной — белым ({col})")
        ctx.close()

        ctx = new_ctx(390, 844)
        pg = new_page(ctx)
        for s in ("math", "inf", "phys", "rus", "soc", "eng"):
            go(pg, f"/index.html?subject={s}")
            nav = pg.locator("#mainTabs button, #subTabs button")
            labels = nav.all_inner_texts()
            titles = nav.locator(".tab-label").all_inner_texts()
            check(labels == titles and bool(titles), f"{s}: на вкладках только названия {labels}")
            sw = pg.evaluate("document.documentElement.scrollWidth")
            r = pg.eval_on_selector("#subjBar", "e => { const b = e.getBoundingClientRect(); return [b.left, b.right]; }")
            check(sw <= 390 and r[0] >= 0 and r[1] <= 390, f"{s}: 390 px без прокрутки, капсула в экране ({sw}, {r})")
        go(pg, "/index.html?subject=math&exam=oge")
        for group, target in (("subTabs", "vpr"), ("mainTabs", "grades")):
            bar = pg.locator("#" + group)
            indicator = bar.locator(".catalog-indicator").element_handle()
            # Поставим переход на половину пути: капсула уже сдвинулась, но ещё
            # не достигла цели. Так проверка не зависит от скорости записи кадров.
            result = bar.evaluate("""(bar, id) => {
              const pill = bar.querySelector('.catalog-indicator');
              const position = () => new DOMMatrix(getComputedStyle(pill).transform);
              const from = position();
              const target = bar.querySelector('[data-id="' + id + '"]');
              target.dispatchEvent(new MouseEvent('click', {bubbles:true, detail:1}));
              getComputedStyle(pill).transform;
              const move = pill.getAnimations().find(a => a.transitionProperty === 'transform');
              if (!move) return false;
              move.pause();
              move.currentTime = move.effect.getTiming().duration / 2;
              const midway = position();
              const between = (start, pos, end) => start === end ||
                (Math.min(start,end) < pos && pos < Math.max(start,end));
              const ok = (from.e !== target.offsetLeft || from.f !== target.offsetTop) &&
                between(from.e, midway.e, target.offsetLeft) && between(from.f, midway.f, target.offsetTop);
              move.finish();
              return ok;
            }""", target)
            check(result and indicator.evaluate("el => el.isConnected"),
                  f"{group}: та же капсула проходит промежуточную позицию к {target}")
        pg.emulate_media(reduced_motion="reduce")
        pg.click('.nav-subtab[data-id="g5"]')
        pg.click('.nav-subtab[data-id="g11"]')
        instant = pg.locator("#subTabs").evaluate("""bar => {
          const btn = bar.querySelector('button.active');
          const pill = bar.querySelector('.catalog-indicator');
          const pos = new DOMMatrix(getComputedStyle(pill).transform);
          return pos.e === btn.offsetLeft && pos.f === btn.offsetTop &&
            !pill.getAnimations().some(a => a.transitionProperty === 'transform');
        }""")
        check(instant, "без анимации капсула сразу занимает выбранный 11 класс")
        pg.click('.nav-subtab[data-id="g11"]')
        check(not pg.locator("#subTabs .catalog-indicator.is-visible").count(),
              "при сворачивании класса капсула исчезает")
        subjects_top = pg.eval_on_selector("#subjBar", "e => e.getBoundingClientRect().top")
        side_bottom = pg.eval_on_selector(".lg-side", "e => e.getBoundingClientRect().bottom")
        check(subjects_top >= side_bottom, f"выбор предмета ниже кнопок инструментов ({subjects_top} ≥ {side_bottom})")
        ctx.close()
        b.close()
    check(not errors, f"ошибок JavaScript нет {errors[:3]}")
    print("\nИТОГ:", "всё прошло" if not FAILS else f"ошибок: {len(FAILS)}")
    sys.exit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
