"""Один источник и пять совместимых вопросов в тренажёре, редакторе и варианте."""
import json
import re
from pathlib import Path

from test_prompt15_works_stage1 import TEACHER, local_server, new_context, sync_playwright
import test_prompt15_works_stage1 as harness

# Независимый порт позволяет одновременно проверять прежний путь работ через снимки.
harness.PORT = 19237
BASE = 'http://127.0.0.1:' + str(harness.PORT)
PAPER = ['9A494F', '707AE8', 'C8C2FC', 'A7FCE1', 'B8AF15']


def ready(page, n):
    page.wait_for_function("""n => window.__works.E.blocks.length === n &&
        !window.__works.gens.size && window.__works.E.blocks.every(b => b.type === 'card')""", arg=n)


def cards(page):
    return page.evaluate("() => window.__works.E.blocks.map(b => b.card.slice(5))")


def check_registry(page):
    facts = page.evaluate("""() => FIPI15.tasks.filter(t => t.checked).map(t => {
      const s = OgeStories.forTask(t.fipi);
      if (!s || s.set !== t.plot + '_fipi' || s.ids.indexOf(t.fipi) !==
          (t.n ? t.n - 1 : TIRE_KINDS.indexOf(t.kind))) throw Error(t.fipi);
      return [t.fipi, s.document, s.ids.join(' '), s.complete];
    })""")
    assert len(facts) == 359 and len({r[2] for r in facts if r[3]}) == 71
    assert sum(not r[3] for r in facts) == 4
    archive = Path(__file__).resolve().parent.parent / 'fipi-pilot/oge_math/s15_texts.json'
    if archive.exists():
        docs = {q['id']: s['key'].strip('/').split('/')[-1].upper()
                for s in json.loads(archive.read_text()) for q in s['tasks']}
        assert {x[0]: x[1] for x in facts} == docs
    print('359 карточек, 71 полная пятёрка, 4 задания неполного текста — готово')


def choose_story(page, number):
    page.locator('#storySelect').click()
    page.get_by_role('menuitemradio', name=f'Комплект {number}', exact=True).click()


def check_other_plots(page):
    evidence = page.evaluate("""() => {
      const found = {};
      els.backBtn.click();
      for (const plot of Object.keys(FIPI15.plots).filter(p => p !== 'tire')) {
        const set = plot + '_fipi';
        document.querySelector('[data-id="' + set + '"]').click();
        if (!document.getElementById('storyEvidence').open) document.getElementById('storySummary').click();
        for (const story of OgeStories.forSet(set)) {
          els.storyMenu.children[story.index].click();
          story.ids.forEach((id,i) => {
            els.storyIds.children[i].click();
            const marked = [...els.storyIds.querySelectorAll('[data-related]')].map(b => Number(b.dataset.part) + 1);
            const label = document.getElementById('storySummary').textContent;
            const reason = document.getElementById('storyReason').textContent;
            if (found[id] || curTask.fipi !== id || story.ids.join() !== currentStory().ids.join() ||
                !label.startsWith('Общее условие ФИПИ · ') || !reason ||
                /undefined|null/.test(label + reason) || marked.includes(i + 1)) throw Error(id);
            found[id] = {plot, numbers:story.ids, label, reason, marked};
          });
        }
        els.backBtn.click();
      }
      return found;
    }""")
    assert len(evidence) == 260
    assert len({tuple(r['numbers']) for r in evidence.values()}) == 52
    for fid, r in evidence.items():
        for n in r['marked']:
            peer = evidence[r['numbers'][n-1]]
            assert r['numbers'].index(fid) + 1 in peer['marked'], fid

    # Сопоставляем длину из №2/3 с фактическим временем из банка, независимо от подписей интерфейса.
    trips = page.evaluate("""() => OgeStories.forSet('trip_fipi').map(s => {
        const tasks = s.ids.map(id => FIPI15.tasks.find(t => t.fipi === id));
        return {ids:s.ids, distances:tasks.slice(1,3).map(t => t.ans), time:tasks[3],
                theory:FIPI15.plots.trip.vars.find(v => v.v === tasks[3].v).theory};
    })""")
    for trip in trips:
        ids, time = trip['ids'], trip['time']
        highway, trail = map(int, re.search(r'скоростью (\d+) км/ч[^.]*?(\d+) км/ч', trip['theory']).groups())
        road, straight = trip['distances']
        if time['kind'] == 'time_mixed':
            first = int(re.search(r': (\d+) км', time['sol'][0])[1])
            minutes = 60 * (first / highway + straight / trail)
        elif time['kind'] == 'time_road':
            minutes = 60 * road / highway
        else:
            assert time['kind'] == 'time_straight'
            minutes = 60 * straight / trail
        assert abs(minutes - time['ans']) < 1e-6, ids
        assert (2 if time['kind'] == 'time_road' else 3) in evidence[ids[3]]['marked']
        assert not evidence[ids[4]]['marked']
    fuel_for_time = {'FCA4C5':'3DE30E', '44E538':'DAD553', '211095':'339932', 'C23492':'D02C75'}
    for time, fuel in fuel_for_time.items():
        assert evidence[time]['numbers'][4] == fuel and {3,4} <= set(evidence[fuel]['marked'])
    cases = {
        '888F31': ('Объём из №2', [2]), '908015': ('умножить на высоту 2 м', [2]),
        '8A06F1': ('другую дровяную модель', [1]), 'FEDFE6': ('той же дровяной модели', [3]),
        'EA5C1C': ('Площадь одного листа из №3', [3]), 'B1753A': ('№3 и №4 измеряют один отрезок', [1,3]),
        'FCA4C5': ('Антоновка — Горюново', [3,5]), 'F5D8CA': ('Вёсенка — Захарово', [3]),
        'D46403': ('путь по шоссе из №2', [2]), '7A6771': ('площадь кладовой', [2,3]),
        'E05F09': ('Площадь бани из №3', [3]), '4761FC': ('теплицы и всего огорода', [3]),
        'C80DB3': ('контур дома', [3]), 'BA4CA1': ('один и тот же дом', [2]),
        '0F3538': ('трафика за август', [1,2]), '800087': ('Платёж за август', [2])
    }
    for fid, (phrase, peers) in cases.items():
        row = evidence[fid]
        assert phrase in row['reason'] and set(peers) <= set(row['marked']), (fid, row)
    for fid in ['BE99C7','59DCD0','7C9302','3208D4','A92357','DB97BA','2041B7','8DDF65','9A1C92']:
        assert not evidence[fid]['marked'], fid
    print('9 остальных типов, 52 пятёрки, 260 карточек с проверкой связей в обе стороны — готово')


def check_story_menu(page):
    trigger = page.locator('#storySelect')
    menu = page.get_by_role('menu', name='Комплекты заданий')
    trigger.press('ArrowDown')
    checked = menu.get_by_role('menuitemradio', checked=True)
    assert checked.inner_text() == 'Комплект 9'
    page.wait_for_function("document.activeElement.matches('#storyMenu [aria-checked=true]')")
    surfaces = []
    for theme in ('light', 'dark'):
        page.emulate_media(color_scheme=theme)
        page.wait_for_function('theme => document.documentElement.dataset.theme === theme', arg=theme)
        colors = menu.evaluate("""el => {
          const selected = el.querySelector('[aria-checked=true]');
          return [getComputedStyle(el).backgroundColor, getComputedStyle(el.firstChild).color,
                  getComputedStyle(selected).backgroundColor, getComputedStyle(selected).color];
        }""")
        surface, normal, tint, selected = [[float(n) for n in re.findall(r'[\d.]+', color)] for color in colors]
        assert len(surface) == 3
        surfaces.append(surface)
        def luminance(rgb):
            channels = [n / 255 for n in rgb]
            return sum(weight * (n / 12.92 if n <= .04045 else ((n + .055) / 1.055) ** 2.4)
                       for weight, n in zip((.2126, .7152, .0722), channels))
        selected_bg = [a * tint[3] + b * (1 - tint[3]) for a, b in zip(tint, surface)]
        for bg, fg in [(surface, normal), (selected_bg, selected)]:
            low, high = sorted([luminance(bg), luminance(fg)])
            assert (high + .05) / (low + .05) >= 4.5, (theme, colors)
    assert surfaces[0] != surfaces[1]
    page.keyboard.press('End')
    assert page.evaluate('document.activeElement.textContent') == 'Комплект 19'
    page.keyboard.press('Escape')
    assert not menu.is_visible() and trigger.inner_text() == 'Комплект 9 из 19'
    assert trigger.evaluate('el => el === document.activeElement')
    trigger.click()
    trigger.click()
    assert not menu.is_visible()
    trigger.click()
    page.locator('#taskTitle').click()
    assert not menu.is_visible()
    trigger.press('Enter')
    checked.press('ArrowDown')
    page.keyboard.press('Enter')
    assert trigger.inner_text() == 'Комплект 10 из 19' and not menu.is_visible()
    choose_story(page, 9)
    page.emulate_media(color_scheme='light')
    print('Меню меняет палитру вместе с темой, контраст обеих строк ≥ 4,5:1, клавиатура и закрытие — готово')


def check_story_controls(page, open_id):
    parts = page.locator('#storyIds button')
    select = page.locator('#storySelect')
    prev = page.get_by_role('button', name='Предыдущий комплект', exact=True)
    following = page.get_by_role('button', name='Следующий комплект', exact=True)

    page.click('#storySummary')
    assert select.inner_text() == 'Комплект 9 из 19'
    assert not page.is_visible('#nextTypeBtn')
    parts.nth(2).click()
    following.click()
    assert page.evaluate('curTask.fipi') == '151198'
    assert select.inner_text() == 'Комплект 10 из 19'
    for i, fid in enumerate(['42B2D2', 'D0C499', '151198', 'A077D2', 'B2024C']):
        parts.nth(i).click()
        assert page.evaluate('curTask.fipi') == fid
        assert parts.nth(i).get_attribute('aria-current') == 'step'
    prev.click()
    assert page.evaluate('curTask.fipi') == '640A4D'
    choose_story(page, 19)
    assert following.is_disabled() and page.evaluate('curTask.fipi') == '46C72B'
    parts.nth(0).focus()
    parts.nth(0).press('Enter')
    assert page.evaluate('curTask.fipi') == '89A022'
    page.wait_for_timeout(60)
    assert parts.nth(0).evaluate('el => el === document.activeElement')

    page.set_viewport_size({'width': 375, 'height': 812})
    for fid, count, last_fid in [('C8C2FC', 4, '3860EB'), ('888F31', 2, '908015')]:
        open_id(fid)
        page.click('#storySummary')
        select.click()
        page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
        page.wait_for_function("""() => {
            const menu = document.getElementById('storyMenu').getBoundingClientRect();
            return menu.height > 0 && menu.top >= 0 && menu.bottom <= innerHeight;
        }""")
        page.get_by_role('menuitemradio', name=f'Комплект {count}', exact=True).click()
        assert page.evaluate('curTask.fipi') == last_fid
        assert select.inner_text() == f'Комплект {count} из {count}'
        parts.nth(4).click()
        assert parts.nth(4).get_attribute('aria-current') == 'step'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size({'width': 1280, 'height': 900})

    open_id('A01377')
    page.click('#storySummary')
    assert select.inner_text() == 'Неполный комплект'
    assert parts.nth(3).is_disabled()
    parts.nth(4).click()
    assert page.evaluate('curTask.fipi') == 'DBE024'
    following.click()
    assert page.evaluate('curTask.fipi') == 'AEDE0E' and prev.is_disabled()
    assert parts.nth(3).is_enabled()
    print('Переход по пяти номерам и смена комплектов шин, бумаги и печей на компьютере и телефоне — готово')


def run():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = new_context(browser, cards=True, viewport={'width': 1280, 'height': 900})
        user = {'user': {k: TEACHER[k] for k in ('id', 'email')}}
        ctx.add_init_script("localStorage.setItem('__fakesb_session', JSON.stringify(" + json.dumps(user) + "))")
        page = ctx.new_page()
        page.on('dialog', lambda d: d.accept())
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        def open_id(fid):
            page.goto(BASE + '/oge1_5.html?fipi=' + fid)
            page.wait_for_selector('#storyEvidence')
            page.wait_for_function('id => curTask?.fipi === id', arg=fid)
        open_id('A8A4F2')
        check_registry(page)
        check_other_plots(page)
        open_id('A8A4F2')
        check_story_menu(page)
        check_story_controls(page, open_id)
        open_id('A8A4F2')
        for i, fid in enumerate(['A8A4F2', 'BA342C', '1506BA', '761268']):
            assert page.inner_text('#exampleCount') == ('9 из 19' if i == 3 else '9 из 20')
            assert page.evaluate('curTask.fipi') == fid
            if i < 3:
                page.click('#nextTaskBtn')
        open_id('29662A')
        page.click('#storySummary')
        assert 'та же замена' in page.inner_text('#storySummary') and '40A221' in page.inner_text('#storyIds')
        page.click('#nextTaskBtn')
        assert page.evaluate('curTask.fipi') == '40A221'
        open_id('A01377')
        assert 'отсутствует №4' in page.inner_text('#storySummary')
        page.click('#nextTaskBtn')
        assert page.evaluate('curTask.fipi') == 'DBE024'
        page.click('#examVariantBtn')
        assert page.is_disabled('#vbAddAll')
        open_id(PAPER[2])
        page.click('#prevTaskBtn'); page.click('#prevTaskBtn')
        for i, fid in enumerate(PAPER):
            assert page.evaluate('curTask.fipi') == fid
            if i < 4:
                page.click('#nextTaskBtn')
        open_id('8972EA')
        page.click('#nextStory')
        assert page.evaluate('curTask.fipi') == PAPER[2]
        page.click('#examVariantBtn'); page.click('#vbAddAll'); page.click('#vbGo')
        page.wait_for_selector('#bdPreview .pl')
        preview = page.inner_text('#bdPreview')
        assert all(text in preview for text in ('Листы бумаги', 'сюжет целиком · ФИПИ', '5 заданий')), preview
        assert page.locator('.bd-row .bd-step b').first.inner_text() == '×5'
        page.fill('#bdVars', '2'); page.click('#bdGo'); ready(page, 5)
        assert cards(page) == PAPER
        page.click('#wkVariants button[data-v="1"]')
        page.wait_for_function("() => !window.__works.gens.size && window.__works.E.variants[1].blocks.every(b=>b.card)")
        second = page.evaluate("() => window.__works.E.variants[1].blocks.map(b => b.card.slice(5))")
        assert set(second).isdisjoint(PAPER)
        assert page.evaluate('ids => ids.every((id,i) => OgeStories.forTask(ids[0]).ids[i] === id)', second)
        page.click('#wkVariants button[data-v="0"]')
        print('От карточки бумаги до двух целых вариантов — готово')

        page.click('#edBack')
        page.wait_for_selector('#scrList:not([hidden])')
        page.click('#newWork')
        page.wait_for_selector('#scrEdit:not([hidden])')
        page.locator('.cat-item[data-id="oge1_5"]').click()
        fr = page.frame_locator('#trFrame')
        fr.locator('[data-id="paper_fipi"]').click()
        choose_story(fr, 1)
        choose_story(fr, 2)
        fr.locator('#nextTaskBtn').click(); fr.locator('#nextTaskBtn').click()
        assert PAPER[2] in fr.locator('#sourceNote').inner_text()
        page.click('#addBtn'); ready(page, 1)
        old = page.evaluate('window.__works.E.blocks[0].id')
        page.click('#addStory'); ready(page, 5)
        assert cards(page) == PAPER and page.evaluate('window.__works.E.blocks[2].id') == old
        page.locator('#wkTasks [data-m="train"]').nth(2).click()
        page.fill('#wkTitle', 'Пять заданий по одному условию')
        page.click('#wkView button[data-v="list"]')
        page.click('#wkSave'); page.wait_for_selector('#wkLinkBox:not([hidden])')
        student = new_context(browser, cards=True).new_page()
        student.goto(BASE + '/work.html?c=' + page.input_value('#wkLink').split('=')[-1])
        student.fill('#wName','Ученик'); student.click('#wStart')
        student.wait_for_selector('#scrTask:not([hidden])')
        student.wait_for_function("() => document.querySelectorAll('.cr').length >= 5")
        student.locator('.b-trainer').nth(2).click()
        trainer = student.frame_locator('.trainer-box iframe').nth(2)
        trainer.locator('#sourceNote').filter(has_text='C8C2FC').wait_for()
        # Проверяем случайный выбор на реальной панели и тот же результат при сборке.
        page.goto(BASE + '/works.html#/build')
        page.wait_for_selector('#scrBuild:not([hidden])')
        page.evaluate("VariantSet.replace([]); VariantSet.add({slug:'oge1_5', exam:'oge', count:2})")
        page.locator('[data-r="proto"]').select_option('story:paper_fipi')
        page.select_option('#bdSource','random')
        assert '10 заданий' in page.inner_text('#bdPreview')
        page.click('#bdGo'); ready(page, 10)
        groups = cards(page)
        assert len(set(groups)) == 10
        for pack in (groups[:5], groups[5:]):
            assert page.evaluate("ids => { const s = OgeStories.forTask(ids[0]); return s.set === 'paper_fipi' && ids.every((id, i) => id === s.ids[i]); }", pack)
        assert not errors, errors
        print('Добавление поверх выбранной карточки и открытие всей работы учеником — готово')
        browser.close()


if __name__ == '__main__':
    run()
