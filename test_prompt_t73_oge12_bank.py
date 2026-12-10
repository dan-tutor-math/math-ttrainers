"""№73: банк №12, журнал доски и прогресс двух учеников."""
from fractions import Fraction
from pathlib import Path
import json

from playwright.sync_api import expect, sync_playwright
import test_prompt_b3_board_memory as memory
from test_prompt_oge12_fraction_toggle import answer_from_shown, shown

R = memory.R
TYPE = '.mode-card[data-id="f7"]'
BANK_COUNT = TYPE + ' .fipi-count'


def select_student(page, student):
    page.evaluate('StudentMemory.end({report:false})')
    page.evaluate('StudentMemory.start', {'id': student['id'], 'name': student['name']})


def check_bank(page):
    rows = page.evaluate("""() => {
        const w = document.getElementById('bdTrainersIframe').contentWindow;
        return w.eval(`ALL_MODES.flatMap(mode => (mode.fipiList || []).map(row => ({
            mode:mode.id, id:row.fipi, ...row.make(),
        })))`);
    }""")
    index = json.loads(Path(__file__).with_name('catalog-index.json').read_text())['oge12|']['protos']
    catalog_order = [task for mode in index for task in mode['fipi']]
    assert catalog_order == [row['id'] for row in rows] and len(rows) == 175
    for row in rows:
        mode = row['mode']
        values = shown(row['prompt'])
        expected = (
            2 * values['S'] / (values.get('d_2', values.get('d_1')) * values['sin'])
            if mode == 'f5' else answer_from_shown(mode, values)
        )
        assert expected == Fraction(str(row['correctValue'])), row['id']
    print('OK: порядок каталога и ответы по числам условия для всех 175 заданий')


def main():
    with R.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context()
        context.route('**/cabinet-cloud.js', lambda route: route.fulfill(
            content_type='application/javascript', body=memory.STUB_JS))
        page, errors = R.open_board(context)
        R.open_trainer(page, 'oge12', 'oge12.html', f'!!d.querySelector({TYPE!r})')
        check_bank(page)
        frame = page.frame_locator('#bdTrainersIframe')
        bank = frame.locator(BANK_COUNT)
        expect(bank).not_to_contain_text('Решено')
        select_student(page, memory.VANYA)
        expect(bank).to_contain_text('Решено 0 из 20')
        frame.locator(TYPE).click()
        data = page.evaluate('''() => {
            const w = document.getElementById('bdTrainersIframe').contentWindow;
            const ex = w.tsGetState().curTask;
            const list = w.oge12BankType(ex.fipi).examples;
            return { id: ex.fipi, answer: ex.correctValue, count: list.length,
                index: list.indexOf(ex.fipi) + 1 };
        }''')
        expect(frame.locator('#tnCount')).to_have_text(f"Пример {data['index']} из {data['count']}")
        label = page.locator('#bdTrainersMem')
        expect(label).to_contain_text('Этого примера нет на этой доске')
        before = page.evaluate('getCurrentBoard().objects.length')
        page.evaluate("document.getElementById('bdTrainersAddBtn').click()")
        page.wait_for_function('n => getCurrentBoard().objects.length > n', arg=before)
        expect(label).to_contain_text('Этот пример на этой доске')

        def solve_current(answer):
            frame.locator('#answerInput').fill(str(answer))
            frame.locator('#checkAnswerBtn').click()

        solve_current(data['answer'])
        frame.locator('#tnNextTask').click()
        expect(frame.locator('#tnCount')).to_have_text(
            f"Пример {data['index'] % data['count'] + 1} из {data['count']}")
        expect(label).to_contain_text(f"По этому типу добавляли: {data['id']}")
        expect(label).to_contain_text('Этого примера нет на этой доске')
        frame.locator('#tnPrevTask').click()
        expect(label).to_contain_text('Этот пример на этой доске')
        solve_current(data['answer'])
        # Если карточку убрали с доски, журнал по-прежнему хранит факт добавления.
        page.evaluate('getCurrentBoard().objects.pop()')
        expect(label).to_contain_text('Этого примера нет на этой доске')
        expect(label).to_contain_text(f"По этому типу добавляли: {data['id']}")
        page.evaluate('''() => {
            const output = document.createElement('span');
            output.id = 'externalBankLabel';
            document.body.append(output);
            BoardMemory.mountPanelLabel({el:output, tid:() => 'oge12',
                win:() => document.getElementById('bdTrainersIframe').contentWindow});
        }''')
        expect(page.locator('#externalBankLabel')).to_contain_text('Этот пример уже добавляли')
        frame.locator('#cornerTypesBtn').click()
        expect(bank).to_contain_text('Решено 1 из 20')
        select_student(page, memory.PETYA)
        expect(bank).to_contain_text('Решено 0 из 20')
        select_student(page, memory.VANYA)
        expect(bank).to_contain_text('Решено 1 из 20')
        assert not errors, errors
        print('OK: банк открыт до сессии, два примера, история доски, повтор, два ученика')


if __name__ == '__main__':
    main()
