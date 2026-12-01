"""
Панель тренажёров по предметам («„панель по предметам“», 02.11.2026).

Список тренажёров для досок и презентаций, панель на телефоне
(boards-panel.html) и каталог «Работ» (works.html) строятся из одного
каталога subjects-catalog.js — того же, что вкладки экзаменов на главной.

Проверяет навигацию шести предметов, выбор и запоминание экзамена, поиск
по всем предметам, переход прямо из задания, настоящие номера в списке,
снятие заданий на доску и подхват нового экзамена из общего каталога.

Запуск: ~/.venvs/trainers/bin/python test_prompt_panel_subjects.py
"""
import contextlib
import http.client
import json
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 9241
BASE = f"http://127.0.0.1:{PORT}"
FAILS = []
FRAME = "document.getElementById('bdTrainersIframe')"


def check(name, ok, info=""):
    print(("[OK] " if ok else "[FAIL] ") + name + ("" if ok else f" — {info}"))
    if not ok:
        FAILS.append(name)


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/index.html")
                conn.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


BOOT_JS = """() => { const g = document.getElementById('authGate'); if (g) g.style.display = 'none';
  document.getElementById('screenList').style.display = ''; window.boardsAppBoot(); }"""
SEED_JS = """([boards, payloads]) => new Promise((resolve, reject) => {
    const req = indexedDB.open('ogeBoardsDB', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('state');
    req.onsuccess = () => {
      const tx = req.result.transaction('state', 'readwrite');
      const st = tx.objectStore('state');
      st.put({ __v: 2, folders: [], boards, deleted: [], sortMode: 'my' }, 'db');
      Object.keys(payloads).forEach(id => st.put(payloads[id], 'boarddata:' + id));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
})"""
LITE = {"id": "bA", "name": "Урок", "folderId": None, "createdAt": 1000, "updatedAt": 1000,
        "lastOpenedAt": None, "rev": 1, "cellSize": 24, "sheetCols": 76, "sheetRows": 54,
        "pageOrder": "h", "recentColors": [], "colorUsage": {}, "view": {"x": 0, "y": 0, "zoom": 1}}

# что показано в списке: [предмет кнопки «on», [[заголовок раздела, число пунктов, имена]]]
LIST_JS = """(sel) => { const root = document.querySelector(sel);
  const on = root.querySelector('.tt-subj.on');
  const tabs = [...root.querySelectorAll('.tt-subj')].map(b => b.textContent.trim());
  const groups = [...root.children].filter(d => !d.classList.contains('tt-subj-row')).map(d => {
    const t = d.querySelector('.bd-trainers-group-title, .cat-group-title');
    const items = [...d.querySelectorAll('.bd-trainers-item, .cat-item')];
    return t ? [t.textContent.trim(), items.length, items.map(i => i.dataset.id)] : null; }).filter(Boolean);
  return { on: on ? on.dataset.subj : null, tabs, groups }; }"""

# новый экзамен одной записью: у обществознания вместо заглушки «ЕГЭ» —
# один номер. Дописывается к самому subjects-catalog.js, как если бы его
# так и правили
EXTRA_EXAM = """
;(function(){ const C = window.MathhCatalog;
  C.trainers.socege1 = { name: '№1. Тестовый номер', href: 'soc_oge.html?n=2', subject: 'soc', cap: 'ege', eq: 'проверка' };
  const e = C.exams.find(x => x.subject === 'soc' && x.id === 'ege');
  e.soon = false; e.groups = [{ title: 'Часть 1', items: ['socege1'] }];
})();
"""


def new_ctx(browser, w=1400, h=900, extra_exam=False, local=None):
    ctx = browser.new_context(viewport={"width": w, "height": h})
    # всё наружу обрывается: иначе кадр заводит сессию в настоящей базе
    ctx.route("https://**/*", lambda r: r.abort())
    # Для локальной доски и сопряжения вкладок облачный транспорт не нужен.
    ctx.route("**/supabase-config.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
    if extra_exam:
        def patch(route):
            resp = route.fetch()
            route.fulfill(response=resp, body=resp.text() + EXTRA_EXAM)
        ctx.route("**/subjects-catalog.js", patch)
    if local is not None:
        # только при первом открытии вкладки: перезагрузка должна видеть то,
        # что страница запомнила сама
        ctx.add_init_script("(() => { try { if (sessionStorage.getItem('__seeded')) return;"
                            " sessionStorage.setItem('__seeded', '1'); localStorage.clear(); const v = %s;"
                            " Object.keys(v).forEach(k => localStorage.setItem(k, v[k])); } catch (e) {} })()"
                            % json.dumps(local))
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    return ctx, page, errors


def open_board(browser, **kw):
    ctx, page, errors = new_ctx(browser, **kw)
    page.goto(f"{BASE}/boards.html")
    page.evaluate(SEED_JS, [[LITE], {"bA": {"objects": [], "imageLib": []}}])
    page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB && window.getDB().boards.length >= 1")
    page.evaluate("() => window.openBoard('bA')")
    page.wait_for_function("() => window.getCurrentBoard() && Array.isArray(window.getCurrentBoard().objects)")
    page.evaluate("() => setTrainersPanel('open')")
    page.wait_for_timeout(300)
    return ctx, page, errors


def exam(page, title):
    page.locator(".bank-exams").get_by_role("button", name=title, exact=True).click()


def pick_subject(page, root, subj):
    page.locator(root + " .bank-subject").select_option(subj)


def open_trainer(page, tid, href, prep_js=None, wait_fn="typeof f.contentWindow.tsGetState === 'function'"):
    page.evaluate(f"() => openTrainerInPanel({json.dumps(tid)}, {json.dumps(href)}, {json.dumps(tid)})")
    page.wait_for_function(f"""() => {{ try {{ const f = {FRAME};
        return f.contentDocument.readyState === 'complete' && {wait_fn}; }}
        catch (e) {{ return false; }} }}""", timeout=20000)
    page.wait_for_timeout(700)
    if prep_js:
        page.evaluate(f"() => {FRAME}.contentWindow.eval({json.dumps(prep_js)})")
        page.wait_for_timeout(900)


def fx(page, expr):
    return page.evaluate(f"() => {FRAME}.contentWindow.eval({json.dumps(expr)})")


def add_to_board(page, n_before):
    page.click("#bdTrainersAddBtn")
    page.wait_for_function(f"() => getCurrentBoard().objects.length > {n_before} && !document.getElementById('bdTrainersAddBtn').disabled",
                           timeout=40000)
    return page.evaluate("() => { const o = getCurrentBoard().objects.slice(-1)[0];"
                         " return { type: o.type, w: o.w, h: o.h, src: !!o.src, task: o.task || null, tid: o.trainerId || (o.gen && o.gen.tid) || null }; }")


def test_switch(browser):
    ctx, page, errors = open_board(browser, local={})
    select = page.locator("#bdTrainersPanel .bank-subject")
    check("1. шесть предметов из каталога", select.locator("option").all_text_contents() ==
          ["Математика", "Информатика", "Физика", "Русский", "Обществознание", "Английский"])
    check("1. по умолчанию математика", select.input_value() == "math")
    rows = page.locator("#bdTrainersGroups .bd-trainers-item")
    for title, count in [("ОГЭ", 18), ("ЕГЭ профиль", 19), ("ЕГЭ база", 21), ("Основа", 14)]:
        exam(page, title)
        check("1. раздел " + title, rows.count() == count)
    check("1. у основы нет порядковых номеров", not rows.locator(".bd-trainers-item-num").count())
    exam(page, "ОГЭ")
    check("1. ОГЭ №6 показан своим номером", rows.nth(1).locator(".bd-trainers-item-num").inner_text() == "№6")
    exam(page, "ЕГЭ профиль")
    page.locator("[data-id=ege2].bd-trainers-item").click()
    page.wait_for_selector("#bdTrainersPanel.bd-trainers-in-frame")
    pick_subject(page, "#bdTrainersPanel", "rus")
    check("2. смена предмета прямо из задания", rows.first.is_visible() and rows.count() == 11)
    exam(page, "ЕГЭ")
    pick_subject(page, "#bdTrainersPanel", "math")
    check("2. свой экзамен у каждого предмета", rows.count() == 19)
    search = page.locator("#bdTrainersSearch")
    search.fill("рус ЕГЭ №4")
    check("3. поиск по предмету, экзамену и номеру", rows.count() == 1 and rows.first.get_attribute("data-id") == "ruse4")
    rows.first.click()
    check("3. переход из поиска выставляет экзамен и предмет", select.input_value() == "rus" and
          page.locator('.bank-exams [aria-pressed=true]').inner_text() == "ЕГЭ")
    page.locator("#bdTrainersBack").click()
    check("3. возврат к выдаче", search.input_value() == "рус ЕГЭ №4" and rows.count() == 1)
    search.fill("мат ОГЭ №18")
    check("3. номер из группы 15–18", rows.count() == 1 and rows.first.get_attribute("data-id") == "oge15_18")
    search.fill("абвгджщэ")
    check("3. пустая выдача", page.locator("#bdTrainersGroups .bd-trainers-empty").is_visible())
    pick_subject(page, "#bdTrainersPanel", "eng")
    check("2. английский, один ОГЭ", rows.count() == 8 and not page.locator(".bank-exams button").count())
    check("2. сохраняется подпись устной части", "Устная часть" in rows.last.inner_text())
    pick_subject(page, "#bdTrainersPanel", "rus")
    page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB && window.getDB().boards.length >= 1")
    page.evaluate("() => { window.openBoard('bA'); setTrainersPanel('open'); }")
    check("2. выбор остаётся после перезагрузки", select.input_value() == "rus" and rows.count() == 26)
    check("1–3. без ошибок JS", not errors, "; ".join(errors[:2]))
    ctx.close()

    ctx, page, errors = open_board(browser, local={"ogeNav:subject": "eng"})
    check("1. первый запуск берёт предмет главной", page.locator(".bank-subject").input_value() == "eng")
    ctx.close()


def test_soc_to_board(browser):
    ctx, page, errors = open_board(browser, local={"ttPanel:subject": "soc"})
    open_trainer(page, "soc5", "soc_oge.html?n=5", "document.querySelectorAll('.mode-card')[0].click()")
    obj = add_to_board(page, 0)
    task = obj["task"] or {}
    check("4. обществознание №5 — интерактивное задание", obj["src"] and (
          (task.get("kind") == "choice" and 0 <= task["correct"] < task["n"]) or
          (task.get("kind") == "fields" and bool(task["fields"]))), str(task)[:160])
    pid0 = fx(page, "S.pid")
    for _ in range(4):
        page.click("#bdTrainersRefreshBtn")
        page.wait_for_timeout(700)
        if fx(page, "S.pid") != pid0:
            break
    check("4. «Обновить пример» — другое задание того же номера", fx(page, "S.n") == 5 and fx(page, "S.pid") != pid0,
          f"{pid0} → {fx(page, 'S.pid')}")
    check("4. подпись «Подборки» с предметом", page.evaluate("() => TRAINER_NAMES.soc5") ==
          "Обществознание ОГЭ №5. Человек, общество, культура: ситуация", page.evaluate("() => TRAINER_NAMES.soc5"))

    open_trainer(page, "soc18", "soc_oge.html?n=18", "document.querySelectorAll('.mode-card')[0].click()")
    obj = add_to_board(page, 1)
    check("4. развёрнутый ответ (№18) ложится картинкой", obj["src"] and not obj["task"], str(obj)[:200])
    check("4. без ошибок JS", not errors, "; ".join(errors[:2]))
    ctx.close()


def test_eng_rus_to_board(browser):
    ctx, page, errors = open_board(browser, local={"ttPanel:subject": "eng"})
    open_trainer(page, "eng20", "eng_oge.html?n=20", "document.querySelectorAll('.mode-card')[0].click()")
    obj = add_to_board(page, 0)
    check("5. английский (грамматика) на доске", obj["src"] and obj["h"] > 40, str(obj)[:200])

    open_trainer(page, "rus5", "rus_oge.html?n=5", "document.querySelector('.all-card').click()",
                 wait_fn="!!f.contentDocument.querySelector('.all-card')")
    check("5. русский: задание открыто", fx(page, "document.getElementById('taskArea').style.display !== 'none'"))
    obj = add_to_board(page, 1)
    check("5. русский №5 на доске", obj["src"] and obj["h"] > 40, str(obj)[:200])
    live_btn = fx(page, "(() => { const b = document.getElementById('checkBtn'); return !!b && getComputedStyle(b).display !== 'none'; })()")
    check("5. живая страница русского не тронута — «Проверить» на месте", live_btn)
    strip = page.evaluate("""() => { const d = %s.contentDocument;
      const ns = collectTrainerCaptureNodes(d, 'rus5'); return ns.length ? ns[0].el.getAttribute('data-bd-strip') : null; }""" % FRAME)
    check("5. у снимка русского кнопки и отзыв прячутся", bool(strip) and ".check-btn" in strip, str(strip))
    check("5. без ошибок JS", not errors, "; ".join(errors[:2]))
    ctx.close()


def test_panel(browser):
    paired = json.dumps({"key": "k"*43, "devId": "d", "name": "Проверка", "local": True})
    for width in [320, 390, 736, 1280]:
        ctx, page, errors = new_ctx(browser, w=width, h=820, local={"bdPanel:link": paired})
        page.goto(f"{BASE}/boards-panel.html")
        select = page.locator("#bpBank .bank-subject")
        side = page.locator("#bpBank .bank-subjects")
        check(f"6. {width} px: виден один переключатель", side.is_visible() == (width >= 700)
              and select.is_visible() == (width < 700))
        exam(page, "ЕГЭ профиль")
        page.locator("#bpGroups [data-id=ege2]").click()
        page.wait_for_function("() => window.__boardPanel.openId === 'ege2'")
        if width >= 700:
            side.get_by_role("button", name="Русский").click()
        else:
            select.select_option("rus")
        check(f"6. {width} px: переход из задания", page.locator("#bpGroups [data-id=rus2]").is_visible())
        page.locator("#bpSearch").fill("мат ОГЭ №6")
        page.locator("#bpGroups [data-id=oge6]").click()
        exam(page, "ЕГЭ база")
        check(f"6. {width} px: переход между экзаменами прямо из задания",
              page.locator("#bpGroups .bd-trainers-item").count() == 21 and not page.locator("#bpSearch").input_value())
        check(f"6. {width} px: без горизонтальной прокрутки", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        check(f"6. {width} px: без ошибок JS", not errors, "; ".join(errors[:2]))
        ctx.close()


# «Работы» — с заглушкой Supabase и входом учителя из теста этапа 1
def test_works():
    import test_prompt15_works_stage1 as w
    with w.local_server(), w.sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = w.new_context(browser, viewport={"width": 1440, "height": 950})
        ctx.add_init_script("(() => { try { if (sessionStorage.getItem('__seeded')) return; sessionStorage.setItem('__seeded', '1');"
                            " localStorage.setItem('ttPanel:subject', 'eng'); } catch (e) {} })()")
        session = {"user": {key: w.TEACHER[key] for key in ("id", "email")}}
        ctx.add_init_script("localStorage.setItem('__fakesb_session', %s)" % json.dumps(json.dumps(session)))
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{w.BASE}/works.html")
        page.wait_for_selector("#scrList:not([hidden])")
        page.click("#newWork"); page.wait_for_selector("#scrEdit:not([hidden])")
        L = page.evaluate(LIST_JS, "#catList")
        check("6. «Работы»: переключатель, английский", len(L["tabs"]) == 6 and L["on"] == "eng" and ["ОГЭ", 8] in [g[:2] for g in L["groups"]], str(L)[:200])
        page.click("#catList .tt-subj[data-subj='math']")
        L = page.evaluate(LIST_JS, "#catList")
        check("6. «Работы»: математика — прежние разделы", [g[0] for g in L["groups"]] == ["Видео", "ОГЭ", "ЕГЭ профиль", "ЕГЭ база", "Основа"], str(L["groups"])[:200])
        page.click("#catList .tt-subj[data-subj='soc']")
        page.click("#catList .cat-item[data-id='soc9']")
        page.wait_for_timeout(1500)
        check("6. «Работы»: обществознание открывается в кадре", page.inner_text("#catTitle").strip() == "№9. Экономика", page.inner_text("#catTitle"))
        check("6. «Работы»: без ошибок JS", not errors, "; ".join(errors[:2]))
        ctx.close()
        browser.close()


def check_bank_colors(board, bank):
    from test_prompt_student_board_themes import seen

    board.evaluate("setTrainersPanel('open')")
    for mode, accent in [("light", {"id": "soc"}), ("dark", {"id": "custom", "color": "#ffc832"}),
                         ("dark", None), ("light", None)]:
        board.evaluate("theme => MathhThemeProfile.write('board', theme)", {"mode": mode, "accent": accent})
        for page in [board, bank]:
            if accent:
                seen(page, mode, accent["id"])
            else:
                page.wait_for_function("mode => !document.documentElement.hasAttribute('data-mathh-accent') && "
                                       "document.documentElement.dataset.theme === mode", arg=mode)
            root = page.locator("#bdTrainersPanel, #bpBank")
            if page == bank:
                root.locator('.bank-subjects button[data-subj="rus"]').click()
            else:
                root.locator(".bank-subject").select_option("math")
            # Проверяем видимый цвет текста и линии, включая результаты чужого предмета.
            root.locator(".bd-trainers-search").fill("№4")
            result = root.evaluate("""(root, personal) => {
              const probe = document.createElement('span');
              const base = 'var(--bank-subject-color)';
              const automatic = document.documentElement.dataset.theme === 'dark'
                ? 'color-mix(in srgb, ' + base + ' 42%, white)' : base;
              probe.style.color = personal ? 'var(--mathh-accent-text)' : automatic;
              const errors = [];
              const compare = (el, prop) => {
                el.append(probe);
                const expected = getComputedStyle(probe).color;
                probe.remove();
                if (getComputedStyle(el)[prop] !== expected) errors.push([el.className, prop, expected, getComputedStyle(el)[prop]]);
              };
              const exam = root.querySelector('.bank-exams [aria-pressed=true], .bank-exams > span');
              compare(exam, 'color');
              compare(exam, 'borderBottomColor');
              const active = root.querySelector('.bank-subjects [aria-pressed=true]');
              if (active) compare(active, 'color');
              const nums = root.querySelectorAll('.bd-trainers-item-num');
              if (!nums.length) errors.push('нет результатов');
              for (const num of nums) compare(num, 'color');
              return errors;
            }""", bool(accent))
            assert not result, (mode, accent, page.url, result[:3])


def test_bank_theme(browser):
    from test_prompt_linked_bank_themes import popup
    from test_prompt_student_board_themes import Cloud, board_page, new_device

    with new_device(browser, Cloud(), BASE) as ctx:
        board = board_page(ctx, BASE, "kostya", "s1")
        bank = popup(board, True)
        check_bank_colors(board, bank)
    print("[OK] Оформление номеров, экзаменов и поиска в обеих панелях")


def test_new_exam(browser):
    ctx, page, errors = open_board(browser, extra_exam=True, local={"ttPanel:subject": "soc"})
    exam(page, "ЕГЭ")
    check("7. новый экзамен из каталога", page.locator("#bdTrainersGroups [data-id=socege1]").is_visible())
    check("7. и снимается на доску как страница ЕГЭ", page.evaluate("() => !!TRAINER_CAPTURE.socege1 && isEgeLikeTrainer('socege1')"))
    ctx.close()
    ctx, page, errors = new_ctx(browser, extra_exam=True, local={})
    page.goto(f"{BASE}/index.html?subject=soc")
    page.wait_for_timeout(500)
    st = page.evaluate("() => SUBJECTS.find(s => s.id === 'soc').nav[0].subtabs.find(t => t.id === 'ege')")
    check("7. и на главной: вкладка ЕГЭ обществознания с номером", st and not st.get("soon") and st["groups"][0]["items"] == ["socege1"], str(st))
    check("7. без ошибок JS", not errors, "; ".join(errors[:2]))
    ctx.close()


def main():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        test_switch(browser)
        test_bank_theme(browser)
        test_soc_to_board(browser)
        test_eng_rus_to_board(browser)
        test_panel(browser)
        test_new_exam(browser)
        browser.close()
    test_works()
    print()
    if FAILS:
        print(f"ПРОВАЛЫ ({len(FAILS)}):")
        for n in FAILS:
            print("  -", n)
        sys.exit(1)
    print("ИТОГ: всё прошло")


if __name__ == "__main__":
    main()
