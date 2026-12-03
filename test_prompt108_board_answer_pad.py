"""
Клавиатура живых заданий на доске: раскладка по предмету у выбранного поля, физическая
и системная клавиатура для других символов, сохранение курсора и привязка
панели к полю при движении камеры. Проверка в Chromium мышью и касанием.
"""
import contextlib
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 8992
BASE = f"http://127.0.0.1:{PORT}"
FRAME = "document.querySelector('#bdTrainersPanel iframe')"


@contextlib.contextmanager
def local_server():
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=0.2)
                conn.request("GET", "/boards.html")
                conn.getresponse()
                break
            except Exception:
                time.sleep(0.1)
        else:
            raise RuntimeError("локальный сервер не поднялся")
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=5)


BOOT_JS = """() => { const g = document.getElementById('authGate'); if (g) g.style.display = 'none'; window.boardsAppBoot(); }"""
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


def open_board(ctx):
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # сеть наружу — только обрывом: иначе из песочницы заводятся сессии в
    # настоящей базе (раздел 8, промпт №14 нового списка)
    page.route("https://**/*", lambda r: r.abort())
    page.goto(f"{BASE}/boards.html")
    page.evaluate(SEED_JS, [[LITE], {"bA": {"objects": [], "imageLib": []}}])
    page.reload()
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB && window.getDB().boards.length >= 1")
    page.evaluate("() => window.openBoard('bA')")
    page.wait_for_function("() => window.getCurrentBoard() && Array.isArray(window.getCurrentBoard().objects)")
    return page, errors


def add_task(page, trainer, href, number, pid, mode=None):
    page.evaluate("() => { document.getElementById('bdTrainersPanel').classList.add('open'); }")
    page.evaluate("([trainer, href]) => openTrainerInPanel(trainer, href, 'x')", [trainer, href])
    page.wait_for_function(f"""() => {{ try {{ const f = {FRAME};
        return f.contentDocument.readyState === 'complete' && typeof f.contentWindow.openTask === 'function'; }}
        catch (e) {{ return false; }} }}""", timeout=20000)
    page.wait_for_timeout(500)
    page.evaluate(f"([number,pid]) => {FRAME}.contentWindow.openTask(number,pid)", [number, pid])
    if mode:
        page.frame_locator("#bdTrainersPanel iframe").locator("#tab" + mode.capitalize()).click()
    page.wait_for_timeout(600)
    n = page.evaluate("() => getCurrentBoard().objects.length")
    page.evaluate("() => document.getElementById('bdTrainersAddBtn').click()")
    page.wait_for_function(f"() => getCurrentBoard().objects.length >= {n + 1}", timeout=30000)
    page.wait_for_timeout(300)
    page.evaluate("() => { document.getElementById('bdTrainersPanel').classList.remove('open'); boardsRedraw(); }")
    page.wait_for_timeout(300)
    oid = page.evaluate("() => getCurrentBoard().objects.slice(-1)[0].id")
    page.evaluate(f"""() => {{ const o = getCurrentBoard().objects.find(x => x.id === {json.dumps(oid)});
        setZoom(1, o.points[0].x + o.w / 2, o.points[0].y + o.h / 2, cssW / 2, cssH / 2); }}""")
    page.wait_for_timeout(250)
    return oid


def add_fipi20(page, pid):
    return add_task(page, "oge20", "oge_part2.html?n=20", 20, pid)


def st(page, oid):
    return page.evaluate(f"() => (getCurrentBoard().objects.find(o => o.id === {json.dumps(oid)}).task.st || {{}})")


def pad_keys(page):
    return page.evaluate("() => [...document.querySelectorAll('#bdAnsPad.open .bap-grid [data-k]')].map(b => b.dataset.k)")


def tap(page, k):
    # клик мышью по-настоящему: важно, что фокус остаётся в поле
    page.click(f'#bdAnsPad.open [data-k="{k}"]')


def check_pad_theme(page, selector, layout, check):
    pad = page.locator("#bdAnsPad.open")
    field = page.locator(selector)
    value = field.input_value()
    field.evaluate("(el) => el.setSelectionRange(1, 3)")
    original = page.evaluate("() => MathhThemeProfile.get('board')")
    palette = {}
    for mode in ("light", "dark"):
        for accent, color in ((None, None), ("math", None), ("soc", None), ("custom", "#ffff88")):
            page.evaluate("""([mode, accent, color]) => MathhThemeProfile.write('board', {
                mode, accent: accent ? {id:accent, color} : null
            })""", [mode, accent, color])
            colors = pad.evaluate("""panel => {
                const ctx = document.createElement('canvas').getContext('2d');
                const luminance = css => {
                    ctx.fillStyle = css;
                    ctx.fillRect(0, 0, 1, 1);
                    const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3)
                        .map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
                    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
                };
                const keys = Array.from(panel.querySelectorAll('button'));
                const ratios = keys.map(key => {
                    const css = getComputedStyle(key);
                    const a = luminance(css.color), b = luminance(css.backgroundColor);
                    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
                });
                const submit = panel.querySelector('.go');
                return {surface: getComputedStyle(panel).backgroundColor,
                    signs: getComputedStyle(panel.querySelector('[data-k="7"]')).color,
                    submit: submit && getComputedStyle(submit).backgroundColor,
                    minContrast: Math.min(...ratios)};
            }""")
            palette[mode, accent] = colors
            check(f"8. {layout}, {mode}, {accent}: контраст всех клавиш ≥ 4,5", colors["minContrast"] >= 4.5)
            if accent == "soc" and os.getenv("MATHH_PAD_QA_DIR"):
                target = Path(os.environ["MATHH_PAD_QA_DIR"])
                target.mkdir(parents=True, exist_ok=True)
                pad.screenshot(path=str(target / f"keyboard-{layout}-{mode}.png"))

        roles = ["signs", "submit"]
        check(f"8. {layout}, {mode}: клавиши сменили синий на зелёный",
              all(palette[mode, "math"][role] != palette[mode, "soc"][role] for role in roles))
    check(f"8. {layout}: поверхность переключилась в тёмную тему",
          palette["dark", "soc"]["surface"] != palette["light", "soc"]["surface"])
    check(f"8. {layout}: открытая панель сохранила ввод, фокус и выделение",
          pad.is_visible() and field.input_value() == value and
          field.evaluate("(el) => document.activeElement === el && el.selectionStart === 1 && el.selectionEnd === 3"))
    page.evaluate("original => MathhThemeProfile.write('board', original)", original)



def check_webkit_taps(playwright, check):
    browser = playwright.webkit.launch()
    ctx = browser.new_context(**playwright.devices["iPhone 13"])
    page, _ = open_board(ctx)
    oid = add_fipi20(page, "20.fipi.CC11F7")
    field = page.locator(f'.bd-task[data-id="{oid}"] .bd-task-in')
    field.focus()
    check("WebKit: программный фокус не открывает панель", not pad_keys(page))
    field.tap()
    check("WebKit: касание поля открывает панель", "kbd" in pad_keys(page))
    for width in (320, 390):
        page.set_viewport_size({"width":width, "height":700})
        field.tap()
        page.locator("#bdAnsPad.open").evaluate("panel => Promise.all(panel.getAnimations().map(a => a.finished))")
        device = page.locator('#bdAnsPad [data-k="kbd"]')
        check(f"WebKit {width}: название кнопки устройства видно на отдельной широкой строке",
              device.inner_text() == "Клавиатура устройства" and device.evaluate("""b => {
                  const panel = b.closest('#bdAnsPad').getBoundingClientRect();
                  const go = b.parentElement.querySelector('[data-k="check"]').getBoundingClientRect();
                  const key = b.getBoundingClientRect();
                  return panel.left >= 0 && panel.right <= innerWidth && Math.abs(go.width - key.width) <= 1
                      && key.top >= go.bottom && key.width >= 140 && key.height >= 44;
              }"""))
    field.evaluate("""el => {
        window.tapInputCount = 0;
        el.addEventListener('input', () => window.tapInputCount++);
    }""")
    for digit in ("1", "2", "3"):
        page.locator(f'#bdAnsPad [data-k="{digit}"]').tap()
    check("WebKit: каждое касание вводит ровно одну цифру", field.input_value() == "123"
          and page.evaluate("window.tapInputCount") == 3)
    field.evaluate("x => x.setSelectionRange(1, 2)")
    page.locator('#bdAnsPad [data-k="back"]').tap()
    check("WebKit: удаление работает в месте выделения", field.input_value() == "13"
          and field.evaluate("x => document.activeElement === x && x.selectionStart === 1"))
    field.evaluate("x => x.setSelectionRange(0, 1)")
    page.locator('#bdAnsPad [data-k="kbd"]').tap()
    page.locator('#bdAnsPad.open').wait_for(state="hidden")
    check("WebKit: переход к клавиатуре устройства сохраняет курсор и убирает панель",
          not pad_keys(page) and field.evaluate("x => x.inputMode === 'text' && document.activeElement === x"
                                                " && x.selectionStart === 0 && x.selectionEnd === 1"))
    field.blur()
    field.tap()
    check("WebKit: после нового касания снова работает клавиатура Mathh",
          bool(pad_keys(page)) and field.get_attribute("inputmode") == "none")
    browser.close()


def run():
    results = []

    def check(name, cond):
        results.append((name, bool(cond)))
        print(("OK   " if cond else "FAIL ") + name)

    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()

        # ── мышь ─────────────────────────────────────────────────────────
        ctx = browser.new_context(viewport={"width": 1400, "height": 900})
        page, errors = open_board(ctx)
        oid = add_fipi20(page, "20.fipi.CC11F7")
        sel = f'.bd-task[data-id="{oid}"] .bd-task-in'
        check("0. задание с полем ответа легло на доску", page.query_selector(sel) is not None)
        check("0. модуль подключён и поле к нему прицеплено",
              page.evaluate(f"() => !!window.BoardAnswerPad && document.querySelector('{sel}').dataset.bap === '1'"))
        check("1. с мышью inputmode не тронут (decimal)", page.get_attribute(sel, "inputmode") == "decimal")

        page.focus(sel)
        check("1. программный фокус не открывает панель", not pad_keys(page))
        page.click(sel)
        page.wait_for_timeout(150)
        digit_keys = set("0123456789") | {"back", "check", "close"}
        math_keys = digit_keys | {"-", ",", "mode"}
        check("1. в математической карточке цифры, минус и запятая", set(pad_keys(page)) == math_keys)
        for key in ["-", "0", ",", "5"]:
            tap(page, key)
        check("1. кнопками введена отрицательная десятичная дробь", page.input_value(sel) == "-0,5")
        geo = page.evaluate(f"""() => {{ const a = document.querySelector('{sel}').getBoundingClientRect(),
            b = document.getElementById('bdAnsPad').getBoundingClientRect();
            return {{ gapBelow: b.top - a.bottom, gapAbove: a.top - b.bottom }}; }}""")
        check("1. панель вплотную у поля (под ним или над ним)",
              0 <= geo["gapBelow"] <= 20 or 0 <= geo["gapAbove"] <= 20)

        page.fill(sel, "193")
        page.locator(sel).evaluate("el => el.setSelectionRange(1, 2)")
        tap(page, "2")
        check("2. кнопка заменила выделение на цифру", page.input_value(sel) == "123")
        tap(page, "back")
        check("2. удаление у курсора", page.input_value(sel) == "13")
        tap(page, "0")
        check("2. панель пишет в место курсора", page.input_value(sel) == "103")
        check_pad_theme(page, sel, "цифры", check)
        check("2. фокус остался в поле после кнопок",
              page.evaluate(f"() => document.activeElement === document.querySelector('{sel}')"))
        check("2. черновик задания обновлён (событие input дошло)",
              page.evaluate(f"() => taskDrafts.get({json.dumps(oid)}).vals.ans") == "103")
        tap(page, "mode")
        check("2. расширение сохранило курсор и добавило скобки и знаки множеств",
              {"[", "]", "±", "∩", "∪", "+∞", "-∞"} <= set(pad_keys(page)) and
              page.locator(sel).evaluate("e => e === document.activeElement && e.selectionStart === 1 && e.selectionEnd === 3"))
        for key in ["[", "]"]:
            tap(page, key)
        check("2. скобки заменили выделение и попали в черновик доски",
              page.input_value(sel) == "1[]" and page.evaluate("id => taskDrafts.get(id).vals.ans", oid) == "1[]")
        page.fill(sel, "")
        for key in ["4", "±", "√", "7", "check"]:
            tap(page, key)
        page.wait_for_timeout(250)
        check("4. «4±√7» засчитан как два корня", st(page, oid).get("res") == "ok")
        check("5. после верного ответа панель закрылась", not page.evaluate("() => BoardAnswerPad.isOpen()"))
        page.click(sel)
        page.wait_for_timeout(150)
        check("5. поле только для чтения — панель не открывается", not page.evaluate("() => BoardAnswerPad.isOpen()"))

        nums = page.evaluate("""() => [
            taCheckField({type:'nums', value:'4-√(7); 4+√(7)'}, 'x = 4 ± √7'),
            taCheckField({type:'nums', value:'4-√(7); 4+√(7)'}, 'x₁=4-√7; x₂=4+√7'),
            taCheckField({type:'nums', value:'4-√(7); 4+√(7)'}, '4±√5'),
            taCheckField({type:'nums', value:'-1/6; 1/2'}, '0,5; −1/6'),
            taCheckField({type:'nums', value:'3/2; 7/3'}, '1,5; 7:3'),
            taCheckField({type:'nums', value:'-5; 3'}, '3; -5')]""")
        check("4. разбор: x = 4 ± √7 → верно", nums[0] is True)
        check("4. разбор: x₁ = …; x₂ = … → верно", nums[1] is True)
        check("4. разбор: 4 ± √5 → неверно (а не «запишите иначе»)", nums[2] is False)
        check("4. разбор: 0,5; −1/6 → верно", nums[3] is True)
        check("4. разбор: 1,5; 7:3 → верно", nums[4] is True)
        check("4. разбор: старые ответы целыми не сломались", nums[5] is True)

        oid2 = add_fipi20(page, "20.fipi.7A30BC")
        sel2 = f'.bd-task[data-id="{oid2}"] .bd-task-in'
        page.click(sel2)
        page.wait_for_timeout(150)
        page.fill(sel2, "-1/6; 1/")
        page.locator(sel2).evaluate("el => el.setSelectionRange(el.value.length, el.value.length)")
        tap(page, "2")
        check("4. ответ с дробями можно дополнить кнопкой", page.input_value(sel2) == "-1/6; 1/2")
        check("3. над кнопками нет строки «Читается так»", not page.evaluate("() => !!document.querySelector('#bdAnsPad .bap-prev')"))
        tap(page, "check")
        page.wait_for_timeout(250)
        check("4. «Проверить» в панели — дроби засчитаны", st(page, oid2).get("res") == "ok")

        # ✕ и потеря фокуса — на свежем задании
        page.evaluate(f"() => {{ taskReset({json.dumps(oid2)}); }}")
        page.wait_for_timeout(200)
        page.click(sel2)
        page.wait_for_timeout(120)
        tap(page, "close")
        check("5. ✕ закрыл панель", not page.evaluate("() => BoardAnswerPad.isOpen()"))
        page.evaluate(f"() => document.querySelector('{sel2}').blur()")
        page.click(sel2)
        page.wait_for_timeout(120)
        check("5. новый фокус — панель снова открыта", page.evaluate("() => BoardAnswerPad.isOpen()"))
        page.evaluate(f"() => document.querySelector('{sel2}').blur()")
        page.wait_for_timeout(250)
        check("5. потеря фокуса закрыла панель", not page.evaluate("() => BoardAnswerPad.isOpen()"))

        # 7. держится у поля при сдвиге доски, прячется за краем экрана
        page.click(sel2)
        page.wait_for_timeout(120)
        before = page.evaluate("() => document.getElementById('bdAnsPad').getBoundingClientRect().top")
        page.evaluate("() => { cam.y += 60 / cam.zoom; clampCam(); scheduleRedraw(); }")
        page.wait_for_timeout(200)
        after = page.evaluate("() => document.getElementById('bdAnsPad').getBoundingClientRect().top")
        check("7. доска сдвинулась — панель поехала за полем", abs((before - after) - 60) <= 3)
        page.evaluate("() => { window.__cy = cam.y; cam.y += 1.5 * cssH / cam.zoom; clampCam(); scheduleRedraw(); }")
        page.wait_for_timeout(200)
        # слой заданий держит только видимые задания: ушедшее поле либо
        # спрятано (ещё в слое), либо вынуто из слоя — тогда панель закрыта
        gone = page.evaluate("""() => { const p = document.getElementById('bdAnsPad'), cs = getComputedStyle(p);
            const i = document.querySelector('.bd-task-in:focus'); return { vis: cs.visibility, open: p.classList.contains('open'), y: p.getBoundingClientRect().top, f: i ? JSON.stringify(i.getBoundingClientRect()) : 'нет фокуса', conn: [...document.querySelectorAll('.bd-task-in')].map(x => x.isConnected + ':' + Math.round(x.getBoundingClientRect().top)), cam: JSON.stringify(cam) }; }""")
        check("7. поле ушло с экрана — панель не висит на экране",
              gone["vis"] == "hidden" or not gone["open"])
        page.evaluate("() => { cam.y = window.__cy; clampCam(); scheduleRedraw(); }")
        page.wait_for_timeout(250)
        # спрятанное поле браузер лишает фокуса — после возврата его просто
        # нажимают снова
        page.click(sel2)
        page.wait_for_timeout(150)
        check("7. вернули поле в кадр, нажали — панель снова видна у поля",
              page.evaluate("() => BoardAnswerPad.isOpen() && getComputedStyle(document.getElementById('bdAnsPad')).visibility") == "visible")

        check("ошибок на странице нет", not errors)
        if errors:
            print("\n".join(errors[:5]))
        ctx.close()

        # ── сенсорный экран ──────────────────────────────────────────────
        ctx = browser.new_context(viewport={"width": 820, "height": 1180}, has_touch=True, is_mobile=True)
        page, errors = open_board(ctx)
        check("6. pointer: coarse в эмуляции планшета", page.evaluate("() => matchMedia('(pointer: coarse)').matches"))
        oid = add_fipi20(page, "20.fipi.CC11F7")
        sel = f'.bd-task[data-id="{oid}"] .bd-task-in'
        check("6. у поля inputmode=none — системная клавиатура не вылезет", page.get_attribute(sel, "inputmode") == "none")
        page.tap(sel)
        page.wait_for_timeout(200)
        keys = pad_keys(page)
        check("6. на планшете математическая раскладка и выбор клавиатуры", set(keys) == math_keys | {"kbd"})
        for key in ["mode", "4", "±", "√", "7"]:
            page.tap(f'#bdAnsPad.open button[data-k="{key}"]')
        check("6. тапы пишут в поле", page.input_value(sel) == "4±√7")
        check("6. фокус остался в поле",
              page.evaluate(f"() => document.activeElement === document.querySelector('{sel}')"))
        page.tap('#bdAnsPad.open button[data-k="check"]')
        page.wait_for_timeout(250)
        check("6. «Проверить» в панели засчитал", st(page, oid).get("res") == "ok")

        oid2 = add_fipi20(page, "20.fipi.758215")
        sel2 = f'.bd-task[data-id="{oid2}"] .bd-task-in'
        page.tap(sel2)
        page.wait_for_timeout(200)
        page.fill(sel2, "1234")
        page.locator(sel2).evaluate("el => el.setSelectionRange(1, 3)")
        page.tap('#bdAnsPad.open [data-k="kbd"]')
        page.locator('#bdAnsPad.open').wait_for(state="hidden")
        check("6. системная клавиатура для дополнительных знаков", page.get_attribute(sel2, "inputmode") == "text")
        check("6. системная клавиатура без второй панели", not pad_keys(page))
        check("6. при переключении остаются фокус и выделение", page.locator(sel2).evaluate(
            "el => document.activeElement === el && el.selectionStart === 1 && el.selectionEnd === 3"))
        page.locator(sel2).blur()
        page.tap(sel2)
        check("6. следующее касание открывает клавиатуру Mathh", set(pad_keys(page)) == math_keys | {"kbd"})
        check("6. системный ввод снова подавлен", page.get_attribute(sel2, "inputmode") == "none")

        # Номер в обществознании и такой же plain в математике получают разные клавиши.
        society = add_task(page, "soc3", "soc_oge.html?n=3", 3, "CF854B")
        field = page.locator(f'.bd-task[data-id="{society}"] .bd-task-in').first
        field.tap()
        check("6. обществознание №3 сохраняет только цифры", set(pad_keys(page)) == digit_keys | {"kbd"})
        legacy = page.evaluate("""() => [
            taskFieldIsMath({gen:{tid:'ege1'}}, {type:'plain'}),
            taskFieldIsMath({tkey:'fipi:oge:C11111'}, {type:'plain'}),
            taskFieldIsMath({tkey:'fipi:soc:C11111'}, {type:'plain'}),
            taskFieldIsMath({tkey:'gen:ege_base:custom'}, {type:'plain'}),
            taskFieldIsMath({gen:{href:'soc_oge.html?n=3'}}, {type:'num'}),
            taskFieldIsMath({}, {type:'num'}), taskFieldIsMath({}, {type:'plain'})
        ]""")
        check("6. старые карточки распознаются по ключу, адресу или математическому типу", legacy ==
              [True, True, False, True, False, True, False])
        yn = page.evaluate("""() => {
            const rec = buildTaskOverlay({id:'pad-yesno', task:{kind:'fields',
                fields:[{id:'ans', type:'yesno'}], hot:{fields:[{x:0, y:0, w:1, h:1}]} }});
            const field = rec.inputs[0];
            const systemKeyboard = field.inputMode === 'text' && !field.dataset.bap;
            rec.root.remove();
            return systemKeyboard;
        }""")
        check("7. «да/нет» к клавиатуре не цепляется", yn)
        check("ошибок на странице нет (планшет)", not errors)
        if errors:
            print("\n".join(errors[:5]))
        browser.close()
        check_webkit_taps(p, check)

    bad = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(bad)}/{len(results)} проверок прошло")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    run()
