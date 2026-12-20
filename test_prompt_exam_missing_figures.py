"""Восстановленные чертежи базового ЕГЭ №10–13, ОГЭ №9 по физике и в карточках работ."""

import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from test_prompt_fipi_ege_base import generated, server

CASES = {
    10: ('057DF6', '14DE59', '247B5E', '4F20A0', '65668C', '7A5105', '7C2B16',
         '92E774', '943129', '9FFB25', 'B1CA65', 'E2F338', 'F72BD0'),
    11: ('0F6682', '3DA6BB', 'A1EBD9', 'CACC2A', 'D21FFF'),
    12: ('201DB5', '2E7580', '2EE070', '320650', '413C70', '4E2187', '535B0F', '5EFAD3',
         '689E76', '7169E7', '7337B8', '79ED23', '80D245', '93AD81', 'A03373', 'AB62C2',
         'B8D16A', 'D48493', 'DABFC1', 'DC1608', 'F48A8A', 'F5B52C'),
    13: ('09A429', '0EF121', '1CCE66', '41E02B', '5B7EDF', '7CF072', '7DEB57', '9312EA',
         'BD9364', 'D1369C', 'D65016', 'D8505C', 'DC7EC7', 'E95B09', 'EAAA22'),
}


def selected_cards():
    selected = []
    for number, ids in CASES.items():
        rows = generated(f'ege-base-fipi{number}.js')['protos']
        bank = {p['fipi']: p for p in rows}
        data = json.loads(Path(f'cards/ege_base_n{number}.json').read_text(encoding='utf-8'))
        cards = {c['id']: c for c in data['cards']}
        for fid in ids:
            task = bank[fid]
            card = cards['fipi:' + fid]
            assert task['text'].count('<img') == 1 and 'Чертёж к заданию' in task['text'], fid
            assert len(card['figs']) == 1 and '[[fig:0]]' in card['text'], fid
            assert card['answer']['fields'][0]['value'] == task['answer'], fid
            assert (Path('cards') / card['figs'][0]['file']).is_file(), fid
            selected.append(card)
    assert len(selected) == 55
    phys = json.JSONDecoder().raw_decode(Path('phys-oge-fipi9.js').read_text().split(' = ', 1)[1])[0]
    bank = {p['fipi']: p for p in phys['protos']}
    data = json.loads(Path('cards/phys_oge.json').read_text(encoding='utf-8'))
    cards = {c['id']: c for c in data['cards']}
    for fid in ('550BBA', '7367BF'):
        card = cards['fipi:' + fid]
        assert bank[fid]['text'].count('<img') == 1 and len(card['figs']) == 1, fid
        assert card['answer']['fields'][0]['value'] == bank[fid]['fields'][0]['value'], fid
        selected.append(card)
    return selected


def check_trainer(browser, theme, width):
    context = browser.new_context(viewport={'width': width, 'height': 850}, color_scheme=theme)
    context.route('https://**/*', lambda route: route.abort())
    context.route('**/supabase-config.js', lambda route: route.fulfill(
        status=200, content_type='application/javascript', body='window.SUPABASE_CONFIG={};'))
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for number, ids in CASES.items():
        page.goto(f'{server.BASE}/ege_base.html?n={number}', wait_until='domcontentloaded')
        page.wait_for_function('() => window.__trainerCatalog && window.katex')
        issues = page.evaluate('''async ([n, ids]) => {
          const groups = await __trainerCatalog.list(n);
          const problems = [];
          for (const id of ids) {
            const group = groups.find(g => g.fipi.includes(id));
            const opened = await __trainerCatalog.openAt(group.id, group.fipi.indexOf(id), n);
            const images = document.querySelectorAll('#egeQuestion .ege-fig img');
            if (!opened.ok || opened.fipi !== id || images.length !== 1) {
              problems.push([id, 'открытие']); continue;
            }
            const image = images[0];
            try { await image.decode(); } catch { problems.push([id, 'загрузка']); continue; }
            const box = image.getBoundingClientRect();
            if (box.width <= 40 || box.height <= 30 || document.documentElement.scrollWidth > innerWidth + 1) {
              problems.push([id, 'размер']);
            }
            const p = protos(n).find(p => p.fipi === id), field = fieldsOf(p)[0];
            if (!checkField(field, p.answer, {}) || document.querySelector('#egeQuestion .katex-error')) {
              problems.push([id, 'ответ или формула']);
            }
          }
          return problems;
        }''', [number, list(ids)])
        assert not issues, (number, issues)
    page.goto(f'{server.BASE}/phys_oge.html?n=9', wait_until='domcontentloaded')
    page.wait_for_function('() => window.__trainerCatalog && window.katex')
    issues = page.evaluate('''async () => {
      const groups = await __trainerCatalog.list(9), problems = [];
      const expected = {'550BBA':'0,8', '7367BF':'0,6'};
      for (const [id, answer] of Object.entries(expected)) {
        const group = groups.find(g => g.fipi.includes(id));
        const opened = await __trainerCatalog.openAt(group.id, group.fipi.indexOf(id), 9);
        const figure = document.querySelector('#questionText img.fig');
        if (!opened.ok || opened.fipi !== id || !figure) { problems.push([id, 'открытие']); continue; }
        try { await figure.decode(); } catch { problems.push([id, 'загрузка']); continue; }
        if (document.documentElement.scrollWidth > innerWidth + 1 ||
            !checkField(fieldsOf(protos(9).find(p => p.fipi === id))[0], answer, {})) {
          problems.push([id, 'размер или ответ']);
        }
      }
      return problems;
    }''')
    assert not issues, issues
    # WebKit сообщает об отложенном ResizeObserver при быстрой смене карточек.
    # Размеры и загрузка каждого рисунка уже проверены выше.
    if browser.browser_type.name == 'webkit':
        errors = [e for e in errors if e != 'ResizeObserver loop completed with undelivered notifications.']
    assert not errors, errors
    print(f'{browser.browser_type.name}, {theme}, {width}px: 55 заданий ЕГЭ и 2 задания по физике с рисунками и корректными ответами')
    context.close()


def check_print(browser, cards):
    context = browser.new_context(viewport={'width': 1280, 'height': 900})
    context.route('https://**/*', lambda route: route.abort())
    context.route('**/supabase-config.js', lambda route: route.fulfill(
        status=200, content_type='application/javascript', body='window.SUPABASE_CONFIG={};'))
    page = context.new_page()
    page.goto(f'{server.BASE}/ege_base.html?n=10', wait_until='domcontentloaded')
    for script in ('card-render.js', 'lazy-libs.js', 'work-print.js'):
        page.add_script_tag(url=f'{server.BASE}/{script}')
    result = page.evaluate('''async cards => {
      await CardRender.ready(cards);
      for (const card of cards) {
        const rendered = CardRender.render(card);
        await rendered.querySelector('.cr-fig img').decode();
      }
      const blocks = cards.map(c => ({type:'card', slug:c.slug, card:c.id, task:c.answer,
        series:{n:c.n, proto:c.proto, fipi:c.id.slice(5)}}));
      const work = {title:'Геометрия ЕГЭ', variants:[{num:1, blocks}]};
      await WorkPrint.build(work, {tasks:true}, 'portrait');
      const printed = [...document.querySelectorAll('#wpPrint .cr-fig img')];
      await Promise.all(printed.map(i => i.decode()));
      const ids = printed.map(i => i.closest('.cr').dataset.card);
      const pdf = await WorkPrint.pdfFile(work, {tasks:true}, 'portrait', true);
      return {same:JSON.stringify(ids) === JSON.stringify(cards.map(c => c.id)),
        count:printed.length, images:WorkPrint.lastPdf.images, mode:WorkPrint.lastPdf.mode,
        pdf:pdf.bytes.length > 0};
    }''', cards)
    assert result == {'same': True, 'count': 57, 'images': 57, 'mode': 'vector', 'pdf': True}, result
    print('Работы и PDF: все 57 чертежей загружены и напечатаны')
    context.close()


if __name__ == '__main__':
    cards = selected_cards()
    with server.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        check_trainer(browser, 'light', 1400)
        check_trainer(browser, 'dark', 390)
        check_print(browser, cards)
        browser.close()
        browser = pw.webkit.launch()
        check_trainer(browser, 'dark', 390)
        check_trainer(browser, 'light', 1400)
        browser.close()
    print('Готово')
