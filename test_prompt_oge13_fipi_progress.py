"""№13 и персональные счётчики в списках заданий. Сеть и ученики подменены."""
from collections import Counter
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt_b4_captions as captions
import test_prompt_b3_board_memory as board_memory

COUNTS = {'L1': 10, 'S1': 8, 'S2': 3, 'S3': 20, 'S4': 9,
          'K1': 14, 'K2': 20, 'K3': 20, 'K4': 6, 'R1': 20}
BANK_FILE = Path(__file__).with_name('oge13-fipi-bank.js')
SHOT_DIR = os.environ.get('MATHH_OGE13_SCREENSHOTS')
SECOND = {"id": "aaaaaaaa-0000-4000-8000-000000000005", "name": "Петя"}


def shot(page, name, locator=None):
    if SHOT_DIR:
        path = Path(SHOT_DIR) / (name + '.png')
        path.parent.mkdir(parents=True, exist_ok=True)
        page.evaluate("document.fonts.ready")
        if locator:
            locator.screenshot(path=path, animations='disabled')
        else:
            full = name.startswith(('type-', '01-', '02-', '03-', '04-', '05-', '08-'))
            page.screenshot(path=path, animations='disabled', full_page=full)


def wait_math(page):
    page.evaluate('document.fonts.ready')
    page.wait_for_function("""() => {
      const panel = document.querySelector('#questionPanel');
      const last = document.querySelector('#mcqOptions .mcq-btn:last-child');
      return last && getComputedStyle(panel).overflowY !== 'hidden'
        && last.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom;
    }""")
    expect(page.locator('#questionPanel img, #questionPanel .katex-error')).to_have_count(0)


def card(page, mode):
    return page.locator(f'#modesGrid .mode-card[data-id="{mode}"]')


def check_bank(engine, screenshot=False):
    browser = engine.launch()
    ctx = browser.new_context()
    ctx.route('https://**/*', captions.db_route)
    ctx.route('**/supabase-js.umd.js', lambda route: route.fulfill(
        content_type='application/javascript', body='window.supabase = null;'))
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(captions.BASE + '/oge13.html')
    page.set_viewport_size({'width': 1250, 'height': 1140})
    data = page.evaluate("""async () => {
      const tasks = OGE13_FIPI.tasks;
      const catalog = await __trainerCatalog.list();
      return { tasks, types:catalog.map(m => [m.id, m.fipi.length]) };
    }""")
    ids = {row['fipi'] for row in data['tasks']}
    assert len(ids) == len(data['tasks']) == 130
    assert Counter(row['type'] for row in data['tasks']) == COUNTS
    assert {key: count for key, count in data['types'] if count} == COUNTS
    assert all(row['checked'] for row in data['tasks'])

    # Через обычный каталог открываются все задания, в исходном порядке вариантов.
    opened = page.evaluate("""async () => {
      const loaded = [];
      let axes = 0;
      const solution = document.createElement('div');
      for (const mode of await __trainerCatalog.list()) {
        for (const [i, id] of mode.fipi.entries()) {
          const result = __trainerCatalog.openAt(mode.id, i);
          const task = __trainerState.get().curTask;
          if (!result.ok || result.fipi !== id || task.options.length !== 4
              || task.correctIndex < 0 || task.correctIndex > 3) throw Error(id);
          const panel = document.querySelector('#questionPanel');
          solution.innerHTML = task.explain;
          if (!panel.querySelector('.katex') || panel.querySelector('img, .katex-error')
              || solution.querySelector('img, .katex-error') || !solution.querySelector('.katex')) {
            throw Error('Разметка задания ' + id);
          }
          axes += panel.querySelectorAll('.oge13-line svg').length;
          for (const choice of panel.querySelectorAll('.mcq-btn')) {
            if (!choice.querySelector('.katex') && !choice.textContent.includes('нет решений')) {
              throw Error('Вариант ответа задания ' + id);
            }
          }
          loaded.push(result.fipi);
        }
      }
      return { loaded, axes };
    }""")
    assert set(opened['loaded']) == ids and opened['axes'] == 214
    page.locator('#cornerTypesBtn').click()
    expect(page.locator('#fipiPickerTitle')).to_have_text('Открытый банк ФИПИ · 130 заданий')
    expect(card(page, 'S3')).not_to_contain_text('Решено')
    page.evaluate('s => StudentMemory.start(s)', captions.STUDENT)
    expect(card(page, 'S3')).to_contain_text('Решено 0 из 20')
    if screenshot:
        shot(page, '01-типы-ученик-начало')
    page.evaluate("""() => {
      for (const mode of ALL_MODES) {
        const ids = (mode.fipiList || []).map(x => x.fipi);
        if (ids[0]) StudentMemory.record('fipi:oge:' + ids[0], 'ok');
        if (ids[1]) StudentMemory.record('fipi:oge:' + ids[1], 'bad');
      }
    }""")
    expect(card(page, 'S3')).to_contain_text('Решено 1 из 20')
    if screenshot:
        shot(page, '02-типы-ученик-после-решения')
    page.evaluate('s => StudentMemory.start(s)', SECOND)
    expect(card(page, 'S3')).to_contain_text('Решено 0 из 20')
    if screenshot:
        shot(page, '03-типы-другой-ученик')
    page.evaluate('s => StudentMemory.start(s)', captions.STUDENT)
    expect(card(page, 'S3')).to_contain_text('Решено 1 из 20')

    page.locator('#fipiFilter .fm-btn').click()
    page.locator('#fipiFilter [data-k=fipi]').uncheck()
    expect(card(page, 'S3')).to_contain_text('Решено 1 из 20')
    page.locator('#fipiFilter [data-k=fipi]').check()
    page.locator('#fipiFilter .fm-btn').click()

    page.evaluate("() => __trainerCatalog.openAt('S3', 0)")
    expect(page.locator('#tnCount')).to_have_text('Пример 1 из 20')
    page.locator('#tnNextTask').click()
    expect(page.locator('#tnCount')).to_have_text('Пример 2 из 20')
    page.locator('#tnPrevTask').click()
    expect(page.locator('#fipiSource')).to_contain_text('244745')
    wait_math(page)
    page.evaluate("""() => {
      const state = __trainerState.get(), old = {...state.curTask};
      delete old.bankRenderVersion;
      old.options = ['<img src="oge13-fipi/244745/0.png">', ...old.options.slice(1)];
      __trainerState.apply({...state, curTask:old});
    }""")
    expect(page.locator('#questionPanel img')).to_have_count(0)
    expect(page.locator('#mcqOptions .oge13-line')).to_have_count(4)

    for mode in ('demo2027', 'L1', 'L2', 'S1', 'S2', 'S3', 'S4', 'K1', 'K2', 'K3', 'K4', 'R1'):
        if mode == 'demo2027':
            page.locator('#cornerTypesBtn').click()
            card(page, mode).click()
        else:
            page.evaluate("mode => __trainerCatalog.openAt(mode, 0)", mode)
        expect(page.locator('#questionPanel')).to_be_visible()
        expect(page.locator('#mcqOptions .mcq-btn')).to_have_count(4)
        wait_math(page)
        if mode in COUNTS:
            expect(page.locator('#fipiSource')).to_contain_text('открытый банк заданий ФИПИ')
        if screenshot:
            shot(page, 'type-' + mode)

    page.evaluate("""() => {
      document.documentElement.dataset.theme = 'dark';
      __trainerCatalog.openAt('S4', 0);
    }""")
    page.set_viewport_size({'width': 390, 'height': 860})
    wait_math(page)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if screenshot:
        shot(page, '04-система-тёмная-тема-телефон')
    page.locator('#tabPractice').click()
    page.locator('#showSolutionBtn').click()
    expect(page.locator('#explainBox')).to_contain_text('Пересекаем')
    if screenshot:
        shot(page, '05-система-разбор')
    page.set_viewport_size({'width': 320, 'height': 820})
    for mode in ('S3', 'S4', 'K4', 'R1'):
        page.evaluate("mode => __trainerCatalog.openAt(mode, 0)", mode)
        wait_math(page)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator('#questionPanel').evaluate(
            'panel => [...panel.querySelectorAll(".fipi-formula, .mcq-btn")].every(el => el.scrollWidth <= el.clientWidth + 1)')
    page.set_viewport_size({'width': 390, 'height': 860})
    page.evaluate("__trainerCatalog.openAt('S4', 0)")
    page.locator('#tabPractice').click()
    page.locator('#showSolutionBtn').click()
    caption = page.locator('#fipiSource').inner_text()
    page.evaluate("MathhThemeProfile.write('tab', {mode:'dark', accent:{id:'soc', color:'#24896a'}})")
    expect(page.locator('html')).to_have_attribute('data-mathh-accent', 'soc')
    page.evaluate("MathhThemeProfile.write('tab', {mode:'dark', accent:{id:'custom', color:'#a8458b'}})")
    expect(page.locator('html')).to_have_attribute('data-mathh-accent', 'custom')
    expect(page.locator('#fipiSource')).to_have_text(caption)
    expect(page.locator('#explainBox')).to_be_visible()
    if screenshot:
        shot(page, '08-личный-акцент-на-открытом-задании')
    source = BANK_FILE.read_text().replace('checked":true', 'checked":false')
    page.route('**/oge13-fipi-bank.js', lambda route: route.fulfill(
        content_type='application/javascript', body=source))
    page.reload()
    expect(card(page, 'R1')).to_have_count(0)
    page.goto(captions.BASE + '/oge13.html?all=1')
    expect(card(page, 'R1')).to_be_visible()
    # WebKit может отложить уведомление ResizeObserver после смены размеров окна;
    # отдельно проверены видимость полей и отсутствие горизонтальной прокрутки.
    assert not [error for error in errors if error != 'ResizeObserver loop completed with undelivered notifications.']
    ctx.close()
    browser.close()


def check_lists(browser):
    pages = [
        ('math-oge-1-5', 'oge1_5.html', '.picker-progress', None),
        ('math-oge-12', 'oge12.html', '.mode-card[data-id="f7"] .fipi-count', 20),
        ('math-oge-11', 'oge11.html', '.mode-card[data-id="demo2027"] .fipi-count', 1),
        ('math-oge-19', 'oge19.html', '.mode-card[data-fipi] .picker-progress', None),
        ('math-oge-part2', 'oge_part2.html?n=20', '#pickerTitle', None),
        ('math-ege-base', 'ege_base.html?n=1', '#pickerTitle', None),
        ('math-ege-prof', 'ege_prof.html?n=1', '#pickerTitle', None),
        ('russian-oge', 'rus_oge.html?n=5', '#pickerArea .mprog', None),
        ('russian-oge-01', 'rus_oge01.html', '#pageSub', None),
        ('russian-oge-13', 'rus_oge13.html', '#pageSub', 99),
        ('russian-ege', 'rus_ege.html?n=4', '#pickerArea .mprog', None),
        ('russian-ege-27', 'rus_ege27.html', '#pageSub', None),
        ('english-oge', 'eng_oge.html?n=5', '#pickerTitle', None),
        ('social-oge', 'soc_oge.html?n=1', '#pickerTitle', None),
        ('social-ege', 'soc_ege.html?n=1', '#pickerTitle', None),
        ('social-ege-long', 'soc_ege_long.html?n=17', '#pickerTitle', None),
        ('informatics-oge', 'inf_oge.html?n=1', '#pickerTitle', None),
        ('physics-oge', 'phys_oge.html?n=1', '#pickerTitle', None),
    ]
    ctx = browser.new_context(viewport={'width': 1120, 'height': 850})
    ctx.route('https://**/*', captions.db_route)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for title, path, selector, total in pages:
        page.goto(captions.BASE + '/' + path)
        page.evaluate('s => StudentMemory.start(s)', captions.STUDENT)
        if title == 'russian-ege':
            page.get_by_role('button', name='← все задания').click()
        counters = page.locator(selector).filter(has_text='Решено 0 из')
        expect(counters.first).to_be_visible()
        if total is not None:
            expect(counters.first).to_contain_text(f'Решено 0 из {total}')
        if path.startswith(('rus_oge01', 'rus_oge13', 'rus_ege27')):
            page.evaluate("""() => {
              const first = document.querySelector('#textsGrid [data-i="0"]');
              first.click();
              const id = new URL(location.href).searchParams.get('t');
              StudentMemory.recordAttempt({ id }, { ok:true });
            }""")
            # При повторном входе в список читается прогресс именно этого ученика.
            page.goto(captions.BASE + '/' + path)
            expect(page.locator(selector)).to_contain_text('Решено 1 из')
        shot(page, 'subject-' + title)
        page.evaluate('StudentMemory.end({report:false})')
        expect(page.locator(selector).filter(has_text='Решено 0 из')).to_have_count(0)
    ctx.close()
    assert not errors, errors


def check_board(browser):
    support = board_memory.R
    with support.local_server():
        context = browser.new_context(viewport={'width': 1420, 'height': 990})
        context.route('https://**/*', lambda route: route.abort())
        context.route('**/cabinet-cloud.js', lambda route: route.fulfill(
            content_type='application/javascript', body=board_memory.STUB_JS))
        page, errors = support.open_board(context)
        support.open_trainer(page, 'oge13', 'oge13.html', '!!d.querySelector(".mode-card[data-id=L1]")')
        frame = page.frame_locator('#bdTrainersIframe')
        counter = card(frame, 'L1')
        expect(counter).not_to_contain_text('Решено')
        page.evaluate('s => StudentMemory.start(s)', board_memory.VANYA)
        expect(counter).to_contain_text('Решено 0 из 10')
        page.evaluate("""() => document.getElementById('bdTrainersIframe')
          .contentWindow.__trainerCatalog.openAt('L1', 0)""")
        expect(frame.locator('#fipiSource')).to_contain_text('72B7F0')
        frame.locator('#mcqOptions [data-i="0"]').click()
        frame.locator('#cornerTypesBtn').click()
        expect(counter).to_contain_text('Решено 1 из 10')
        shot(page, '06-предпросмотр-на-доске')
        with page.expect_popup() as popup:
            page.evaluate('openPanelElsewhere(true)')
        panel = popup.value
        panel.set_viewport_size({'width': 1120, 'height': 850})
        panel.wait_for_function('window.__boardPanel?.client.state().online')
        panel.evaluate("__boardPanel.openTrainer('oge13', 'oge13.html', 'ОГЭ №13')")
        outer = panel.frame_locator('#bpIframe')
        expect(card(outer, 'L1')).to_contain_text('Решено 1 из 10')
        shot(panel, '07-отдельный-предпросмотр')
        page.evaluate('s => StudentMemory.start(s)', board_memory.PETYA)
        expect(counter).to_contain_text('Решено 0 из 10')
        expect(card(outer, 'L1')).to_contain_text('Решено 0 из 10')
        assert not errors, errors
        context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        with captions.local_server():
            check_bank(pw.chromium, screenshot=True)
            check_bank(pw.webkit)
            browser = pw.chromium.launch()
            check_lists(browser)
        check_board(browser)
        browser.close()
    print('ОГЭ №13, 130 условий и 520 вариантов KaTeX, персональные счётчики и обе панели: проверки прошли.')
