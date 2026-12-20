"""ЕГЭ профиль №2: генерация, проверка ответа, карточки, ссылки и снимок."""

from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from math import isqrt
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


GROUPS = ('len', 'dot', 'dot2', 'angle')
HERE = Path(__file__).resolve().parent


class LocalHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def server_url():
    handler = partial(LocalHandler, directory=HERE)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()


def expected_answer(task):
    group, args = task['group'], task['args']
    a, b = args['a'], args['b']
    if group == 'angle':
        return a * b * {60: 0.5, 90: 0, 120: -0.5}[args['angle']]
    if group == 'dot':
        return sum(x * y for x, y in zip(a, b))
    k, m = args['k'], args['m']
    combined = [k * x + m * y for x, y in zip(a, b)]
    if group == 'len':
        square = sum(x * x for x in combined)
        length = isqrt(square)
        assert length > 0 and length * length == square
        return length
    return sum((x + y) * z for x, y, z in zip(a, b, combined))


def check_generated_math(page):
    tasks = page.evaluate(r'''groups => groups.flatMap(group =>
      Array.from({ length: 200 }, (_, i) => {
        const seed = Math.imul(i, 2654435769) >>> 0;
        const task = findProto(2, `2.gen-v1.${group}.${seed}`);
        const formulas = [task.text, ...task.steps].flatMap(text =>
          [...text.matchAll(/\$\$([^$]+)\$\$|\$([^$]+)\$/g)].map(match => match[1] || match[2]));
        formulas.forEach(tex => katex.renderToString(tex, { throwOnError: true }));
        const field = fieldsOf(task)[0];
        if (!checkField(field, task.answer, {}) || checkField(field, '123456', {})) throw Error(task.id);
        if (!formulas.length || /<img|\[\[fig:/.test(task.text) || task.fipi || task.fig) throw Error(task.id);
        if (JSON.stringify(findProto(2, task.id)) !== JSON.stringify(task)) throw Error(task.id);
        return task;
      }))''', list(GROUPS))
    for task in tasks:
        assert float(task['answer'].replace(',', '.')) == expected_answer(task), task
    for group in GROUPS:
        assert len({t['text'] for t in tasks if t['group'] == group}) > 50, group
    assert page.evaluate("!findProto(2, '2.gen-v1.grid.12') && !findProto(2, '2.gen-v1.dot.4294967296')")
    print(f'Математика, формулы и формат бланка: {len(tasks)} вариантов')


def new_page(browser, url, width=1300):
    context = browser.new_context(viewport={'width': width, 'height': 900})
    context.route('https://**/*', lambda route: route.abort())
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    return context, page, errors


def check_trainer(browser, base):
    url = f'{base}/ege_prof.html?n=2'
    context, page, errors = new_page(browser, url)
    page.locator('.mode-card[data-gid="grid"]').click()
    expect(page.locator('#egeQuestion img')).to_be_visible()
    expect(page.locator('#genTaskBtn')).to_be_hidden()
    page.locator('#cornerTypesBtn').click()
    page.locator('.mode-card[data-pid="2.2"]').click()
    expect(page.locator('#genTaskBtn')).to_be_visible()
    page.locator('#cornerTypesBtn').click()

    for group in GROUPS:
        page.locator(f'.mode-card[data-gid="{group}"]').click()
        expect(page.locator('#egeQuestion .ege-source')).to_contain_text('открытый банк')
        page.locator('#genTaskBtn').click()
        assert page.evaluate('curProto.generated && curProto.group === ' + repr(group))
        expect(page.locator('#egeQuestion .ege-source')).to_have_text('На основе ФИПИ')
        expect(page.locator('#egeQuestion img')).to_have_count(0)
        page.locator('#tabPractice').click()
        page.locator('#showSolutionBtn').click()
        expect(page.locator('#solSteps .katex').first).to_be_visible()
        expect(page.locator('#solAnswer')).to_be_visible()
        page.locator('#showSolutionBtn').click()
        answer = page.evaluate('curProto.answer')
        page.locator('#answerArea input').fill('123456')
        page.locator('#answerArea .check-btn').click()
        assert page.evaluate('S.hadWrong && !S.answered')
        page.locator('#answerArea input').fill(answer.replace(',', '.'))
        page.locator('#answerArea .check-btn').click()
        assert page.evaluate('S.correct && S.answered')
        old_text = page.evaluate('curProto.text')
        page.locator('#genTaskBtn').click()
        assert page.evaluate('curProto.text') != old_text
        assert not page.evaluate('S.answered')
        if group != 'angle':
            page.locator('#cornerTypesBtn').click()

    expect(page.locator('#addRail')).to_be_hidden()
    page.evaluate('appendCards(10)')  # восстановление прежнего снимка с карточками
    expect(page.locator('.added-task-card')).to_have_count(10)
    first = page.evaluate('cardProto(S.cards[0]).text')
    page.locator('.added-refresh-btn').first.click()
    assert page.evaluate('cardProto(S.cards[0]).text') != first
    assert page.evaluate('new Set([curProto.text, ...S.cards.map(c => cardProto(c).text)]).size') == 11
    answer = page.evaluate('cardProto(S.cards[0]).answer')
    card = page.locator('.added-task-card').first
    card.locator('input').fill(answer)
    card.locator('.check-btn').click()
    expect(card.locator('.added-explain')).to_be_visible()
    assert page.evaluate('S.cards[0].correct')

    state = page.evaluate('tsGetState()')
    saved_text = page.evaluate('[curProto.text, ...S.cards.map(c => cardProto(c).text)]')
    link = page.url
    assert 't=' + state['egePid'] in link
    page.reload()
    page.wait_for_function('S.screen === "task"')
    assert page.evaluate('curProto.text') == saved_text[0]
    page.locator('#cornerTypesBtn').click()
    assert 't=' not in page.url

    peer_context, peer, peer_errors = new_page(browser, url, width=375)
    peer.evaluate('(state) => tsApplyState(state)', state)
    expect(peer.locator('.added-task-card')).to_have_count(10)
    assert peer.evaluate('[curProto.text, ...S.cards.map(c => cardProto(c).text)]') == saved_text
    assert peer.evaluate('S.cards[0].correct')
    assert peer.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(peer.locator('#genTaskBtn')).to_be_visible()
    assert not errors and not peer_errors, (errors, peer_errors)
    peer_context.close()
    context.close()
    print('Тренажёр: четыре типа, разбор, ответы, десять карточек, ссылка, снимок и 375 px')
    return state


def check_board_recipe(page, state):
    page.add_script_tag(url='trainer-tasks.js')
    page.evaluate('''async state => {
      const saved = { kind: 'ege', tid: 'ege2', n: state.egeN, pid: state.egePid };
      await ttShowEgeRecipe(window, saved, false);
      if (curProto.id !== saved.pid) throw Error('Условие не восстановилось');
      const key = TaskKey.fromRecipe(saved);
      if (key !== TaskKey.fromTask('ege_prof', curProto) || key !== TaskKey.fromState('ege_prof', state)) {
        throw Error('Ключ задания в журнале расходится с ключом рецепта или снимка');
      }
      const old = curProto.text;
      await ttShowEgeRecipe(window, saved, true);
      if (curProto.text === old || curProto.group !== 'angle' || !curProto.generated) throw Error('Другой тип');
    }''', state)
    print('Рецепт доски: восстановление, новый вариант того же типа и ключ журнала')


if __name__ == '__main__':
    with server_url() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        context, page, errors = new_page(browser, f'{base}/ege_prof.html?n=2')
        check_generated_math(page)
        check_board_recipe(page, check_trainer(browser, base))
        assert not errors, errors
        context.close()
        browser.close()
