"""Восстановление урока с доски и из отчёта. Supabase заменён заглушкой."""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt_b1_student_memory as fake
import test_prompt_b3_board_memory as board_test
from test_prompt14_keypad_everywhere import local_server, url_of
from test_prompt_b1_student_memory import PETYA, TEACHER, VANYA, fresh_db
from test_prompt_paste_hand_view import BOOT_JS, SEED_JS, lite, open_b

DAY = '2026-12-10'
LESSON = 'recovery-lesson'
ROOT = os.environ.get('MATHH_RECOVERY_SCREENSHOTS')


def screenshot(page, name, **options):
    if ROOT:
        path = Path(ROOT) / name
        path.parent.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path, animations='disabled', **options)


def database():
    data = fresh_db()
    data['students'][0].update(name='Миша', grade='9', boards=['bA'])
    data['students'][1]['boards'] = ['bB']
    data['student_task_log'] = []
    lesson = {'id': LESSON, 'day': DAY, 'start_min': 960, 'dur_min': 60, 'board_id': 'bA', 'is_event': False}
    data['lesson_students'] = [
        {'id': 'mine', 'owner': TEACHER['id'], 'student_id': VANYA, 'status': 'plan', 'lesson_id': LESSON, 'lessons': lesson},
        {'id': 'other', 'owner': TEACHER['id'], 'student_id': PETYA, 'status': 'plan', 'lesson_id': 'other',
         'lessons': dict(lesson, id='other', board_id='bB')},
    ]
    fake.STATE['db'] = json.dumps(data)


def patch_query():
    # Вложенные поля PostgREST для выборки занятия из расписания.
    fake.FAKE_SB_JS = fake.FAKE_SB_JS.replace("    eq(c, v){ this.f.push(r => r[c] === v); return this; }", """
    value(r, c){ return c.split('.').reduce((value, key) => value?.[key], r); }
    eq(c, v){ this.f.push(r => this.value(r, c) === v); return this; }
    gte(c, v){ this.f.push(r => this.value(r, c) >= v); return this; }
    lte(c, v){ this.f.push(r => this.value(r, c) <= v); return this; }
    """)


CARDS = '''() => {
  const examples = [
    ['prep',8,'Вычислите значение выражения','3(2x − 1) при x = 4',15,55,0],
    ['num',6,'Вычислите','(7,2 − 3,6) : 0,4',16,4,9],
    ['line',7,'Сравните числа','−3,5  и  −3,05',16,12,1],
    ['eq',9,'Решите уравнение','3x − 7 = 2x + 5',16,21,12],
    ['graph',11,'Найдите значение функции','y = −2x + 4 при x = 3',16,35,-2],
    ['old',12,'Выразите величину','S = a · b',15,40,5],
  ];
  B.objects = examples.map(([id,n,title,expression,h,min,answer], i) => {
    const cv = document.createElement('canvas'); cv.width = 318; cv.height = 123;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,318,123);
    ctx.fillStyle = '#d5deef'; ctx.fillRect(0,0,318,6);
    ctx.fillStyle = '#203250'; ctx.font = '600 14px system-ui'; ctx.fillText(title,16,30);
    ctx.font = '23px system-ui'; ctx.fillText(expression,16,66);
    return { id,type:'image',tkey:`gen:oge${n}:demo`,task:{ kind:'fields', fields:[{id:'ans',type:'num',value:String(answer)}],
      hot:{w:318,fields:[{x:0.05,y:0.67,w:0.41,h:0.24}],check:{x:0.5,y:0.67,w:0.33,h:0.25}} },
      src:cv.toDataURL(), locked:true, points:[{x:105+(i%2)*360,y:168+Math.floor(i/2)*164}], w:318,h:123,
      addedAt:new Date(2026, 11, id === 'old' ? 9 : 10, h, min).getTime() };
  });
  Object.assign(cam,{x:10,y:15,zoom:1});
  saveDB(); scheduleRedraw();
}'''


def check_palette(page, dialog, engine):
    presets = page.evaluate('Object.keys(MathhAccent.colors)')
    original_accent = page.evaluate('MathhAccent.get()')
    variants = [(None, None), *((preset, None) for preset in presets),
                *(("custom", shade) for shade in ['#ffffff', '#000000', '#ffff00', '#bf3678'])]
    sample = '''panel => {
      const css = selector => getComputedStyle(panel.querySelector(selector));
      const paper = getComputedStyle(panel).backgroundColor;
      const ctx = document.createElement('canvas').getContext('2d');
      function luminance(color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const rgb = ctx.getImageData(0, 0, 1, 1).data.slice(0, 3);
        return Array.from(rgb, v => {
          const c = v / 255;
          return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        }).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
      }
      const ratios = {};
      for (const [selector, surface] of [
          ['.sm-rec-head p', paper], ['.sm-rec-time summary', paper],
          ['.sm-rec-date-prefix', css('.sm-rec-date input').backgroundColor],
          ['.sm-rec-date-value'], ['.sm-rec-row select[data-result="ok"]'],
          ['.sm-rec-row select[data-result="bad"]'], ['.sm-rec-action']]) {
        const style = css(selector);
        const a = luminance(style.color), b = luminance(surface || style.backgroundColor);
        ratios[selector] = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      }
      const probe = document.createElement('span');
      panel.append(probe);
      const resolve = name => {
        probe.style.color = `var(${name})`;
        return getComputedStyle(probe).color;
      };
      const expectedPaper = resolve('--cab-window'), expectedAction = resolve('--lesson-action-bg');
      probe.remove();
      return { paper, expectedPaper, expectedAction, ratios,
        action:css('.sm-rec-action').backgroundColor, link:css('.sm-rec-time summary').color,
        nativeScheme:css('.sm-rec-date input').colorScheme };
    }'''
    try:
        schemes = {}
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            expect(page.locator('html')).to_have_attribute('data-theme', theme)
            colors = []
            for preset, shade in variants:
                page.evaluate('''([id, color]) => MathhAccent.preview(
                    id ? {id, color:color || MathhAccent.colors[id]} : null)''', [preset, shade])
                result = dialog.evaluate(sample)
                colors.append((result['paper'], result['action'], result['link']))
                assert result['nativeScheme'] == theme, (theme, preset, result)
                for selector, ratio in result['ratios'].items():
                    assert ratio >= 4.5, (theme, preset, shade, selector, ratio)
                if preset:
                    assert result['paper'] == result['expectedPaper'], (theme, preset, result)
                    assert result['action'] == result['expectedAction'], (theme, preset, result)
                if engine == 'chromium' and preset == 'soc' and theme == 'light':
                    screenshot(page, '08-классическая-светлая.png')
                if engine == 'webkit' and preset == 'eng' and theme == 'dark':
                    screenshot(page, '09-классическая-тёмная.png')
            assert len(set(colors[1:])) == len(variants) - 1, (theme, colors)
            schemes[theme] = colors
        assert all(a != b for a, b in zip(schemes['light'], schemes['dark']))
        page.evaluate("MathhGlass.set('full')")
        expect(dialog).to_have_css('background-image', re.compile('linear-gradient'))
        page.evaluate("MathhGlass.set('lite')")
        expect(dialog).to_have_css('background-image', 'none')
    finally:
        page.evaluate('accent => MathhAccent.preview(accent)', original_accent)
        page.emulate_media(color_scheme='light')


def dress(page, mode, accent, shade=None):
    page.evaluate("""([mode, id, shade]) => MathhThemeProfile.write('board', {
      mode, accent:{id, color:shade || MathhAccent.colors[id]}
    })""", [mode, accent, shade])
    expect(page.locator('html')).to_have_attribute('data-theme', mode)
    expect(page.locator('html')).to_have_attribute('data-mathh-accent', accent)


def check_session_palette(page, pairs):
    page.mouse.move(380, 745)
    values = page.evaluate("""pairs => pairs.map(([selector, prop, scope, token, pseudo]) => {
      const el = document.querySelector(selector);
      const probe = document.createElement('span');
      probe.style.color = token;
      (scope ? document.querySelector(scope) : el).append(probe);
      const wanted = getComputedStyle(probe).color;
      probe.remove();
      const actual = getComputedStyle(el, pseudo || null)[prop];
      return { selector, actual, wanted };
    })""", pairs)
    assert all(v['actual'] == v['wanted'] for v in values), values
    return [v['actual'] for v in values]


def check_real_card(browser, engine):
    with browser.new_context(has_touch=True) as ctx:
        ctx.add_init_script("localStorage.setItem('smBarMini:v1', '0')")
        ctx.route('**/cabinet-cloud.js', lambda route: route.fulfill(
            content_type='application/javascript', body=board_test.STUB_JS))
        page = ctx.new_page()
        page.set_viewport_size({'width': 1200, 'height': 850})
        page.route('https://**/*', lambda route: route.abort())
        page.goto(url_of('boards.html'))
        page.evaluate(SEED_JS, [[lite('bA', 'Подготовка к ОГЭ')], {'bA': {'objects': [], 'imageLib': []}}])
        page.reload()
        page.evaluate(BOOT_JS)
        page.wait_for_function("() => window.getDB()?.boards.length === 1")
        open_b(page, 'bA')
        card = board_test.add_oge6(page)
        oid = card['id']
        added_on = page.evaluate("""([id, answer]) => {
          const o = B.objects.find(item => item.id === id);
          const field = o.task.fields[0].id;
          for (const value of ['987654321', '987654321', answer]){
            taskDrafts.set(id, {vals:{[field]:value}});
            const input = document.querySelector('.bd-task[data-id="'+id+'"] .bd-task-in');
            if (input) input.value = value;
            taskCheck(id);
          }
          if (o.task.st?.res !== 'ok' || o.task.st.tries !== 3) throw new Error('В карточке нет трёх проверок');
          return new Intl.DateTimeFormat('ru-RU', {day:'2-digit', month:'2-digit'}).format(o.addedAt);
        }""", [oid, board_test.answer_of(card)])
        page.set_viewport_size({'width': 390, 'height': 844})
        # Карточку целиком видно над плашкой сессии даже на узком экране.
        place_card = """([id, x]) => {
          const o = B.objects.find(item => item.id === id);
          const zoom = 298 / o.w;
          Object.assign(cam,{ x:o.points[0].x - x/zoom, y:o.points[0].y - 230/zoom, zoom });
          scheduleRedraw();
        }"""
        page.evaluate(place_card, [oid, 66])
        dress(page, 'light', 'soc')
        page.get_by_role('button', name='Начать сессию: Ваня').click()
        add = page.locator('#smBar [data-sm=add-tasks]')
        dialog = page.get_by_role('dialog', name='Добавить задания с доски')
        expect(add).to_be_visible()
        expect(dialog).to_be_hidden()
        bar_color = ['#smBar', 'backgroundColor', 'html', 'var(--lesson-action-bg)']
        check_session_palette(page, [bar_color])
        if engine == 'webkit':
            screenshot(page, '01-сессия-и-плюс.png')
        add.click()
        panel_colors = [
            bar_color,
            ['#smRecovery', 'backgroundColor', 'html', 'var(--cab-window)'],
            ['.sm-rec-action', 'backgroundColor', 'html', 'var(--lesson-action-bg)'],
            ['.sm-rec-on-board', 'color', 'body', 'var(--mathh-accent-text)'],
        ]
        light = check_session_palette(page, panel_colors)
        if engine == 'webkit':
            screenshot(page, '02-окно-светлое-обществознание.png')
        result = dialog.get_by_role('combobox', name=re.compile('^Результат · ОГЭ №6'))
        result.click()
        options = page.get_by_role('listbox', name=re.compile('Результат · ОГЭ №6'))
        expect(options).to_be_visible()
        light_options = options.evaluate('el => getComputedStyle(el).background')
        dress(page, 'dark', 'custom', '#a8458b')
        assert check_session_palette(page, panel_colors) != light
        expect(options).to_be_visible()
        assert options.evaluate('el => getComputedStyle(el).background') != light_options
        check_session_palette(page, [
            ['.mathh-options', 'color', 'body', 'var(--pencil)'],
            ['.mathh-options .ms-option[aria-selected="true"]', 'borderBottomColor', 'body', 'var(--ink-text)', '::after'],
        ])
        if engine == 'webkit':
            screenshot(page, '03а-выбор-результата.png')
        options.get_by_role('option', name='Решено', exact=True).click()
        expect(dialog.locator('select').last).to_have_css('color-scheme', 'dark')
        if engine == 'webkit':
            screenshot(page, '03-окно-тёмное-свой-цвет.png')
        dialog.get_by_role('button', name='Выбрать на доске', exact=True).click()
        root = page.locator(board_test.R.sel(oid))
        pick = root.locator('.sm-rec-pick-card')
        # Край карточки за экраном: обычный фокус не должен прокручивать слой,
        # иначе он уедет относительно изображения карточки на холсте.
        page.evaluate(place_card, [oid, 110])
        expect(root).to_have_css('left', '110px')
        expect(pick).to_be_visible()
        pick.focus()
        pick.evaluate("button => button.scrollIntoView({block:'nearest', inline:'nearest'})")
        assert page.evaluate("document.getElementById('bdTaskLayer').scrollLeft") == 0
        page.touchscreen.tap(244, 250)
        expect(pick).to_have_attribute('aria-pressed', 'true')

        page.evaluate(place_card, [oid, 66])
        expect(root).to_have_css('left', '66px')
        assert root.evaluate("""(node, id) => {
          const board = canvas.getBoundingClientRect();
          const obj = B.objects.find(item => item.id === id);
          const rect = node.querySelector('.sm-rec-pick-card').getBoundingClientRect();
          const whole = Math.abs(rect.left - (board.left + (obj.points[0].x-cam.x)*cam.zoom)) < 1;
          return whole && [...node.querySelectorAll('.bd-task-in, .bd-task-btn')].every(control => {
            const r = control.getBoundingClientRect();
            return r.width > 0 && r.left >= rect.left && r.right <= rect.right &&
              r.top >= rect.top && r.bottom <= rect.bottom;
          });
        }""", oid)
        picker_colors = [
            bar_color,
            ['.sm-rec-picker', 'backgroundColor', 'html', 'var(--cab-window)'],
            ['.sm-rec-picker button:last-child', 'backgroundColor', 'html', 'var(--lesson-action-bg)'],
            ['.sm-rec-pick-card', 'borderTopColor', '#bdTaskLayer', 'var(--mathh-accent-text)'],
            ['.sm-rec-pick-card', 'backgroundColor', '#bdTaskLayer', 'var(--lesson-action-bg)', '::after'],
        ]
        dark = check_session_palette(page, picker_colors)
        page.evaluate("MathhGlass.set('full')")
        expect(page.locator('.sm-rec-picker')).to_have_css('background-image', re.compile('linear-gradient'))
        if engine == 'webkit':
            screenshot(page, '04-выбор-тёмный-свой-цвет.png')
        page.evaluate("MathhGlass.set('lite')")
        expect(page.locator('.sm-rec-picker')).to_have_css('background-image', 'none')
        dress(page, 'light', 'soc')
        assert check_session_palette(page, picker_colors) != dark
        expect(pick).to_have_attribute('aria-pressed', 'true')
        if engine == 'webkit':
            screenshot(page, '05-выбор-светлый-обществознание.png')
        page.get_by_role('button', name='Применить выбор').click()
        if engine == 'webkit':
            screenshot(page, '06-карточка-перед-добавлением.png')
        page.get_by_role('button', name='Добавить 1 задание').click()
        mark = root.locator('.bd-mem')
        notice = page.locator('.sm-rec-toast')
        expect(mark).to_contain_text(f'на доске {added_on} · верно с 3-й попытки')
        assert mark.locator('.bd-mem-t').evaluate("el => el.scrollHeight <= el.clientHeight + 1")
        expect(notice).to_be_visible()
        light_badge = check_session_palette(page, [['.bd-mem', 'backgroundColor', 'html', 'var(--cab-window)']])
        assert notice.bounding_box()['y'] + notice.bounding_box()['height'] < page.locator('#smBar').bounding_box()['y']
        # Переключаем интерфейс при светлой бумаге, пока отметка уже на экране.
        page.evaluate("document.querySelector('#fieldPaper input[value=light]').click()")
        dress(page, 'dark', 'eng')
        expect(page.locator('#bdTaskLayer')).to_have_attribute('data-theme', 'light')
        assert check_session_palette(page, [
            ['.bd-mem', 'backgroundColor', 'html', 'var(--cab-window)'],
            ['.bd-mem', 'color', 'html', 'var(--pencil)'],
            ['.sm-rec-toast', 'backgroundColor', 'html', 'var(--cab-window)'],
        ])[:1] != light_badge
        if engine == 'webkit':
            screenshot(page, '07-дата-и-попытка-на-доске.png')
        page.get_by_role('button', name='Отчёт', exact=True).click()
        report = page.get_by_role('region', name='Отчёт об уроке')
        expect(report.get_by_text('Решены · ОГЭ №6')).to_be_visible()
        if engine == 'webkit':
            screenshot(page, '08-задание-в-отчёте.png')


def run(browser, width, engine):
    database()
    ctx = browser.new_context(locale='ru-RU', timezone_id='Europe/Moscow')
    ctx.route('https://**/*', lambda route: route.abort())
    ctx.route('https://fakesb.test/db', fake.handle_db)
    ctx.route('**/supabase-js.umd.js', lambda route: route.fulfill(
        content_type='application/javascript', body=fake.FAKE_SB_JS))
    ctx.add_init_script("""(() => {
      if (location.protocol !== 'http:') return;
      localStorage.setItem('smBarMini:v1', '0');
      localStorage.setItem('teacher:settings:v1', JSON.stringify({sessionBind:__BIND__}));
      localStorage.setItem('__fakesb_session', __SESSION__);
    })();""".replace('__SESSION__', json.dumps(fake.SESSION_JSON))
                        .replace('__BIND__', json.dumps('tab' if engine == 'webkit' else 'browser')))
    # Фиксируем время по Москве, сохраняя штатную обработку таймеров.
    ctx.add_init_script("""(() => {
      const D = Date, diff = +new D('2026-12-10T16:43:00') - D.now();
      window.Date = class extends D {
        constructor(...args){ super(...(args.length ? args : [D.now() + diff])); }
        static now(){ return D.now() + diff; }
      };
    })();""")
    page = ctx.new_page()
    page.set_viewport_size({'width':width, 'height':900 if width > 500 else 844})
    errors = []
    page.on('pageerror', lambda error: errors.append(error.stack or str(error)))
    page.goto(url_of('boards.html'))
    page.evaluate(SEED_JS, [[lite('bA', 'Подготовка к ОГЭ')], {'bA': {'objects': [], 'imageLib': []}}])
    page.reload(wait_until='networkidle')
    page.evaluate(BOOT_JS)
    page.wait_for_function("() => window.getDB()?.boards.length === 1")
    open_b(page, 'bA')
    page.wait_for_function("() => !!window.StudentMemory")
    page.evaluate(CARDS)
    # Проверки сделаны до старта и записаны только на карточках.
    for key, value in [('num', '0'), ('num', '0'), ('num', '9'), ('line', '0'), ('line', '0'),
                       ('eq', '12'), ('old', '0'), ('old', '0'), ('old', '5')]:
        page.evaluate("""([id,value]) => {
          taskDrafts.set(id,{vals:{ans:value},picks:null});
          const box = document.querySelector(`.bd-task[data-id="${id}"] .bd-task-in`);
          if (box) box.value = value;
          taskCheck(id);
        }""", [key, value])
    assert page.evaluate('StudentMemory.current()') is None
    assert not fake.db()['student_task_log']
    start = page.get_by_role('button', name='Начать сессию: Миша')
    expect(start).to_be_visible()
    start.click()
    dialog = page.get_by_role('dialog', name='Добавить задания с доски')
    add = page.locator('#smBar [data-sm=report] + [data-sm=add-tasks]')
    expect(add).to_have_accessible_name('Добавить задания с доски')
    expect(dialog).to_be_hidden()
    initial = page.evaluate('StudentMemory.reportContext()')
    assert initial['studentId'] == VANYA and initial['boardId'] == 'bA' and initial['lessonId'] is None
    assert not fake.db()['student_task_log']
    if engine == 'webkit':
        page.set_viewport_size({'width':320, 'height':844})
        assert add.evaluate('button => button.getBoundingClientRect().right <= innerWidth')
        page.set_viewport_size({'width':width, 'height':844})
    add.click()
    choose = dialog.get_by_role('button', name='Выбрать на доске', exact=True)
    choose.click()
    picker = page.get_by_role('region', name='Выбор заданий на доске')
    expect(dialog).to_be_hidden()
    page.get_by_role('button', name=re.compile('^Выбрать · ОГЭ №8')).click()
    expect(picker.get_by_text('1 задание выбрано')).to_be_visible()
    page.keyboard.press('Escape')
    expect(dialog).to_be_visible()
    expect(picker).to_be_hidden()
    choose.click()
    expect(picker.get_by_text('Нажмите на нужные задания')).to_be_visible()
    before = page.evaluate('B.objects.map(obj => obj.id)')
    page.evaluate('cam.x = 360; scheduleRedraw()')
    old = page.get_by_role('button', name=re.compile('^Выбрать · ОГЭ №12'))
    old.click()
    expect(old).to_have_attribute('aria-pressed', 'true')
    expect(picker.get_by_text('1 задание выбрано')).to_be_visible()
    assert page.evaluate('B.objects.map(obj => obj.id)') == before
    screenshot(page, '10-выбор-на-доске-' + engine + '.png')
    picker.get_by_role('button', name='Применить выбор').click()
    expect(dialog.get_by_text('1 задание выбрано')).to_be_visible()
    expect(dialog.get_by_role('checkbox', name=re.compile('^ОГЭ №12'))).to_be_checked()
    expect(dialog.get_by_role('checkbox', name=re.compile('^ОГЭ №8'))).not_to_be_checked()
    expect(dialog.get_by_role('combobox', name=re.compile('^Результат · ОГЭ №12'))).to_have_value('ok')
    expect(dialog.get_by_text('09.12, 15:40 · вне периода · верно с 3-й попытки')).to_be_visible()
    dialog.get_by_role('button', name='Добавить 1 задание').click()
    expect(dialog).to_be_hidden()
    assert page.evaluate('StudentMemory.reportContext()') == initial
    page.wait_for_function('() => StudentMemory.queue().length === 0')
    direct_rows = fake.db()['student_task_log']
    assert {(row['task_key'], row['event']) for row in direct_rows} == {('gen:oge12:demo', 'board'), ('gen:oge12:demo', 'ok')}
    for row in direct_rows:
        if row['event'] == 'ok':
            assert row['src_ref'].endswith('|rec3'), row
        else:
            assert row['at'].startswith('2026-12-09'), row
    old_history = page.locator('.bd-task[data-id="old"] .bd-mem')
    expect(old_history).to_contain_text('на доске 09.12 · верно с 3-й попытки')
    page.evaluate("StudentMemory.loadLog(StudentMemory.current().id)")
    expect(old_history).to_contain_text('на доске 09.12 · верно с 3-й попытки')
    bank_status = page.evaluate("""() => {
      const progress = StudentMemory.bankProgress('oge12', false);
      return StudentMemory.bankReader(JSON.parse(progress.text)).summary('gen:oge12:demo').events.at(-1).recovered.tries;
    }""")
    assert bank_status == 3
    add.click()
    choose.click()
    old.click()
    picker.get_by_role('button', name='Применить выбор').click()
    dialog.get_by_role('button', name='Добавить 1 задание').click()
    expect(dialog).to_be_hidden()
    page.wait_for_function('() => StudentMemory.queue().length === 0')
    assert fake.db()['student_task_log'] == direct_rows
    page.get_by_role('button', name='Отчёт', exact=True).click()
    report = page.get_by_role('region', name='Отчёт об уроке')
    expect(report.get_by_text('Решены · ОГЭ №12')).to_be_visible()
    report.get_by_role('button', name='Закрыть', exact=True).click()
    page.evaluate("""async ([id, lesson]) => {
      StudentMemory.end({report:false});
      await StudentMemory.start({id, name:'Миша'}, {lessonId:lesson, boardId:'bA'});
      cam.x = 10; scheduleRedraw();
    }""", [VANYA, LESSON])
    scheduled_session = page.evaluate('StudentMemory.reportContext()')
    add.click()
    expect(dialog.locator('[name=lesson]')).to_have_value(LESSON)
    expect(dialog.get_by_text('4 задания выбрано')).to_be_visible()
    expect(dialog.locator('.sm-rec-date-value').first).to_have_text('10.12.2026')
    details = dialog.locator('.sm-rec-time summary')
    time_from = dialog.get_by_label('Время начала')
    time_to = dialog.get_by_label('Время окончания')
    expect(details).to_contain_text('16:00–17:00')
    expect(time_from).to_be_hidden()
    assert dialog.locator('.sm-rec-row select').evaluate_all('(nodes) => nodes.map(n => n.value)') == ['ok','bad','ok','']
    expect(dialog.get_by_role('button', name='Добавить 4 задания')).to_be_visible()
    if engine == 'chromium':
        screenshot(page, '01-доска.png')
    if engine == 'webkit':
        screenshot(page, '03-телефон.png')
        assert dialog.evaluate('(d) => d.scrollWidth === d.clientWidth')
    details.click()
    expect(time_from).to_have_value('16:00')
    expect(time_to).to_have_value('17:00')
    expect(dialog.locator('.sm-rec-date-prefix')).to_have_text(['С', 'По', 'С', 'До'])
    assert dialog.locator('.sm-rec-date').evaluate_all('''fields => fields.every(field => {
      const a = field.querySelector('.sm-rec-date-prefix').getBoundingClientRect();
      const b = field.querySelector('input').getBoundingClientRect();
      const v = field.querySelector('.sm-rec-date-value').getBoundingClientRect();
      return Math.abs(a.top + a.height / 2 - b.top - b.height / 2) <= 1 && a.right <= v.left;
    })''')
    if engine == 'chromium':
        screenshot(page, '06-фильтр-по-времени.png')
    else:
        screenshot(page, '07-фильтр-на-телефоне.png')
    check_palette(page, dialog, engine)
    time_to.fill('15:00')
    time_to.dispatch_event('change')
    expect(dialog.get_by_text('Конец периода должен быть позже начала.')).to_be_visible()
    expect(dialog.locator('.sm-rec-action')).to_be_disabled()
    dialog.get_by_role('button', name='Сбросить время').click()
    expect(details).to_contain_text('Без ограничения')
    expect(dialog.get_by_text('5 заданий выбрано')).to_be_visible()
    date_from = dialog.get_by_label('Дата начала')
    date_from.fill('2026-12-09')
    date_from.dispatch_event('change')
    expect(dialog.get_by_text('6 заданий выбрано')).to_be_visible()
    date_from.fill(DAY)
    date_from.dispatch_event('change')
    time_from.fill('16:00')
    time_from.dispatch_event('change')
    time_to.fill('17:00')
    time_to.dispatch_event('change')
    details.click()
    expect(time_from).to_be_hidden()
    expect(details).to_contain_text('16:00–17:00')
    expect(dialog.get_by_text('4 задания выбрано')).to_be_visible()
    expect(dialog.locator('[name=lesson]')).to_be_disabled()
    preview = dialog.get_by_role('button', name='Посмотреть условие').first
    preview.click()
    expect(dialog.locator('.sm-rec-full:visible img')).to_be_visible()
    preview.click()
    expect(dialog.locator('.sm-rec-full:visible')).to_have_count(0)
    dialog.get_by_role('button', name='Показать задания вне периода').click()
    expect(dialog.get_by_text('вне периода', exact=False)).to_have_count(3)
    number = dialog.get_by_role('checkbox', name='ОГЭ №6', exact=False)
    number_result = dialog.get_by_role('combobox', name='Результат · ОГЭ №6', exact=False)
    number_result.select_option('bad')
    number.uncheck()
    details.click()
    time_from.fill('15:52')
    time_from.dispatch_event('change')
    details.click()
    expect(number).not_to_be_checked()
    expect(number_result).to_have_value('bad')
    if engine == 'webkit':
        earlier = dialog.get_by_role('button', name='Посмотреть условие · ОГЭ №8', exact=False)
        earlier.click()
        expect(dialog.locator('.sm-rec-full:visible img')).to_be_visible()
        screenshot(page, '05-телефон-условие.png')
        earlier.click()
    number.check()
    number_result.select_option('ok')
    expect(dialog.get_by_text('5 заданий выбрано')).to_be_visible()
    dialog.get_by_role('button', name='Добавить 5 заданий').click()
    expect(dialog).to_be_hidden()
    page.wait_for_function("() => !!StudentMemory.current()")
    session = page.evaluate('StudentMemory.reportContext()')
    assert session == scheduled_session and session['lessonId'] == LESSON
    page.wait_for_function('() => StudentMemory.queue().length === 0')
    all_rows = fake.db()['student_task_log']
    rows = [row for row in all_rows if row.get('lesson_id') == LESSON]
    assert len(rows) == 8 and all(row['lesson_id'] == LESSON and row['student_id'] == VANYA for row in rows), rows
    assert {row['task_key'] for row in rows if row['event'] == 'ok'} == {'gen:oge6:demo', 'gen:oge9:demo'}
    page.evaluate('cam.x = 360; scheduleRedraw()')
    expect(page.locator('.bd-task[data-id="num"] .bd-mem')).to_contain_text('верно с 3-й попытки')
    page.evaluate('cam.x = 10; scheduleRedraw()')
    expect(page.locator('.bd-task[data-id="line"] .bd-mem')).to_contain_text('неверно (2 попытки)')
    page.get_by_role('button', name='Отчёт', exact=True).click()
    report = page.get_by_role('region', name='Отчёт об уроке')
    expect(report.get_by_text('Решены · ОГЭ №6, 9')).to_be_visible()
    expect(report.get_by_text('Без верного ответа · ОГЭ №8, 7, 11')).to_be_visible()
    report.get_by_role('button', name='Закрыть', exact=True).click()
    page.locator('#smBar [data-sm=end]').click()
    offer = page.get_by_role('button', name='Открыть отчёт', exact=True)
    expect(offer).to_be_visible()
    offer.click()
    finished = report.get_by_role('button', name='Добавить задания с доски')
    expect(finished).to_be_visible()
    if engine == 'chromium':
        screenshot(page, '02-отчёт.png')
    with ctx.expect_page() as tab:
        finished.click()
    repeat = tab.value
    repeat.on('pageerror', lambda error: errors.append(error.stack or str(error)))
    repeat.wait_for_function("() => typeof window.boardsAppBoot === 'function'")
    assert repeat.url.endswith('recoverLesson=' + LESSON + '&recoverStudent=' + VANYA + '#board=bA'), repeat.url
    repeat.wait_for_load_state('networkidle')
    repeat.evaluate(BOOT_JS)
    repeat.wait_for_function("() => window.getDB()?.boards.length === 1")
    repeat.evaluate('() => window.openBoardFromHash()')
    recovery = repeat.get_by_role('dialog', name='Добавить задания с доски')
    expect(recovery.get_by_role('button', name='Добавить 4 задания', exact=True)).to_be_enabled(timeout=15000)
    if engine == 'chromium':
        screenshot(repeat, '04-восстановление-из-отчёта.png')
    recovery.get_by_role('button', name='Добавить 4 задания', exact=True).click()
    expect(recovery).to_be_hidden()
    expect(repeat.get_by_text('Решены · ОГЭ №6, 9')).to_be_visible()
    repeat.wait_for_function('() => StudentMemory.queue().length === 0')
    assert repeat.evaluate('StudentMemory.current()') is None
    assert fake.db()['student_task_log'] == all_rows, fake.db()['student_task_log']
    repeat.evaluate("id => StudentMemory.forget(['gen:oge12:demo'], {studentId:id, cardRef:'card:bA/old'})", VANYA)
    remaining = fake.db()['student_task_log']
    assert remaining == [row for row in all_rows if row['task_key'] != 'gen:oge12:demo'], remaining
    assert not errors, errors
    ctx.close()
    print(f'{engine} {width}px: сессия, диапазон, статусы, отчёт и повтор без дублей')


if __name__ == '__main__':
    patch_query()
    with local_server(), sync_playwright() as pw:
        for engine, width in [('chromium', 1440), ('webkit', 390)]:
            browser = getattr(pw, engine).launch()
            check_real_card(browser, engine)
            run(browser, width, engine)
            browser.close()
