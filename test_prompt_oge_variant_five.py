"""Одна галочка на главной и в конструкторе выбирает целую проверенную пятёрку ОГЭ."""
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from test_prompt15_works_stage1 import BASE, TEACHER, local_server, new_context


def assembled(page, variants=1):
    page.wait_for_function("""n => __works.E.variants.length === n && !__works.gens.size &&
        __works.E.variants.every(v => v.blocks.length && v.blocks.every(b => b.type === 'card'))""",
                           arg=variants, timeout=30000)
    return page.evaluate("""() => __works.E.variants.map(v => v.blocks.map(b => ({
      id: b.card.slice(5), part: b.series.link.part, set: b.series.link.set,
      index: b.series.pos, instance: b.series.link.instance
    })))""")


def validate_blocks(variants, reference):
    for blocks in variants:
        assert len(blocks) % 5 == 0
        for start in range(0, len(blocks), 5):
            five = blocks[start:start + 5]
            assert [b['part'] for b in five] == [1, 2, 3, 4, 5]
            assert len({(b['set'], b['index'], b['instance']) for b in five}) == 1
            assert reference[five[0]['set']][five[0]['index']] == [b['id'] for b in five]


def run_home(browser, landscape):
    ctx = new_context(browser, cards=True, viewport={'width': 1440, 'height': 950})
    teacher = {'user': {k: TEACHER[k] for k in ('id', 'email')}}
    ctx.add_init_script(f"localStorage.setItem('__fakesb_session', {json.dumps(json.dumps(teacher))});")
    if landscape:
        ctx.add_init_script("localStorage.setItem('mathh:experimental-landscape','on')")
    page = ctx.new_page()
    page.goto(BASE + '/index.html')
    assert page.locator('html[data-home-landscape]').count() == int(landscape)
    page.click('#subjBar [data-id="math"]')
    page.click('#subTabs [data-id="oge"]')
    page.click('#vbToggle')
    card = page.locator('a[href="oge1_5.html"].topic-item:not(.vb-off)')
    card.locator('.vb-box').click()
    expect(card.locator('input')).to_have_value('5')
    expect(page.locator('#vbPlateText')).to_have_text('Выбрано 5 номеров · 5 заданий')
    card.locator('input').click()
    card.locator('input').press('ArrowUp')
    expect(page.locator('#vbPlateText')).to_have_text('Выбрано 5 номеров · 10 заданий')
    card.locator('.vb-box').click()
    expect(page.locator('#vbPlateText')).to_have_text('Выбрано 0 номеров · 0 заданий')
    page.click('#vbFull')
    expect(card.locator('input')).to_have_value('5')
    selected = page.locator('.topic-item.vb-sel')
    total = selected.count() + 4
    expect(page.locator('#vbPlateText')).to_contain_text(f'· {total} задани')
    page.click('#vbBuild')
    page.wait_for_selector('#bdPreview .pl[data-ok="1"]')
    expect(page.locator('#bdGoNote')).to_contain_text(f'заданий: {total}')
    row = page.locator('#bdTree .bd-num').filter(has_text='ОГЭ №1–5')
    expect(row.locator('.bd-step b')).to_have_text('×5')
    if landscape:
        # У «Бумаги» четыре пятёрки, а места пяти вопросов в банке разные.
        # Два блока этой темы проверяют связь и отсутствие повторов между вариантами.
        page.evaluate("""() => {
            const draw = OgeStories.drawOrder;
            OgeStories.drawOrder = () => draw().sort((a,b) =>
                Number(b.set === 'paper_fipi') - Number(a.set === 'paper_fipi'));
        }""")
        page.click('#bdClear')
        page.locator('#bdGrid [data-slug="oge1_5"] input[type=checkbox]').check()
    else:
        first_five = page.evaluate("""() => __works.planRow(
            VariantSet.all().find(r => r.slug === 'oge1_5')).stories[0].ids""")
        page.click('#bdGo')
        page.wait_for_function("""n => __works.E.blocks.length === n &&
            __works.E.blocks.slice(0, 5).every(b => b.type === 'card' && !b._gen)""", arg=total, timeout=120000)
        assert page.evaluate("() => __works.E.blocks.slice(0, 5).map(b => b.card.slice(5))") == first_five
        # Собираем ещё одну работу с единственным выбранным блоком через обычную главную.
        page.close()
        page = ctx.new_page()
        page.goto(BASE + '/index.html?subject=math&exam=oge')
        page.click('#vbToggle')
        page.locator('a[href="oge1_5.html"].topic-item:not(.vb-off) .vb-box').click()
        page.click('#vbBuild')
    expect(page.locator('#bdGoNote')).to_contain_text('заданий: 5')
    if landscape:
        row.locator('[data-r="plus"]').click()
        expect(page.locator('#bdGoNote')).to_contain_text('заданий: 10')
    page.fill('#bdVars', '2')
    plan = page.evaluate("""() => __works.planRow(VariantSet.all()[0]).stories.map(x => x.ids)""")
    reference = page.evaluate("""() => {
      const sets = new Set(OgeStories.drawOrder().map(s => s.set));
      return Object.fromEntries([...sets].map(s => [s, OgeStories.forSet(s).map(b => b.ids)]));
    }""")
    cards = json.loads((Path(__file__).parent / 'cards/oge1_5.json').read_text())['cards']
    bank = {c['id'][5:]: c for c in cards}
    assert len(reference) == 10 and sum(map(len, reference.values())) == 71
    for theme in reference.values():
        for ids in theme:
            assert [bank[id]['n'] for id in ids] == [1, 2, 3, 4, 5]
    page.click('#bdGo')
    variants = assembled(page, 2)
    assert [b['id'] for b in variants[0]] == sum(plan, [])
    validate_blocks(variants, reference)
    assert len(variants[0]) == (10 if landscape else 5)
    if landscape:
        assert {b['set'] for b in variants[0]} == {'paper_fipi'}
        assert len({b['id'] for v in variants for b in v}) == 20
    if not landscape:
        page.locator('#wkTasks [data-m="train"]').nth(2).click()
        page.click('#wkView button[data-v="list"]')
        page.click('#wkSave')
        page.wait_for_selector('#wkLinkBox:not([hidden])')
        student_context = new_context(browser, cards=True)
        student = student_context.new_page()
        student.goto(BASE + '/work.html?c=' + page.input_value('#wkLink').split('=')[-1])
        student.fill('#wName', 'Ученик')
        student.click('#wStart')
        student.wait_for_selector('#scrTask:not([hidden])')
        expect(student.locator('.titem .cr')).to_have_count(5)
        student.locator('.b-trainer').nth(2).click()
        frame = student.frame_locator('.trainer-box iframe').nth(2)
        expect(frame.locator('#sourceNote')).to_contain_text(variants[0][2]['id'], timeout=15000)
        student_context.close()
    print('Проверено:', 'экспериментальная' if landscape else 'обычная',
          'главная, полный вариант, предпросмотр и две собранные работы')
    ctx.close()


if __name__ == '__main__':
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        for landscape in (False, True):
            run_home(browser, landscape)
        browser.close()
    print('ГОТОВО')
