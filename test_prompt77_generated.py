"""Задача 77: комплект демоверсии и собственной шины из №3."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T

T.PORT = 9138
T.BASE = f'http://127.0.0.1:{T.PORT}'


def run():
    with T.local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        for mode, submode in (('tire_demo2027', 'exam'), ('tire_set1', 'practice')):
            ctx = browser.new_context(viewport={'width': 1440, 'height': 950})
            page, errors = T.open_board(ctx)
            T.open_panel(page)
            T.open_trainer(page, 'oge1_5', 'oge1_5.html')
            frame = page.frame_locator('#bdTrainersIframe')
            frame.locator(f'.mode-card[data-id="{mode}"]').click()
            frame.locator('#nextTaskBtn').click()
            frame.locator('#nextTaskBtn').click()
            if submode == 'practice':
                frame.locator('#tabPractice').click()
            page.wait_for_timeout(300)
            state = page.evaluate(f'() => {T.FRAME}.contentWindow.__trainerState.get()')
            page.evaluate(f"() => {{ const w={T.FRAME}.contentWindow; const original=w.__trainerState.linkedGenerated; w.__trainerState.linkedGenerated=()=>{{const value=original(); w.__testSpec=value; return value}}; }}")
            n = page.evaluate('() => getCurrentBoard().objects.length')
            page.locator('[data-linked-set-add]').click(timeout=15000)
            page.wait_for_function(f'() => getCurrentBoard().objects.length === {n + 5}', timeout=90000)
            cards = page.evaluate('() => getCurrentBoard().objects')
            spec = page.evaluate(f'() => {T.FRAME}.contentWindow.__testSpec')
            if mode == 'tire_set1':
                assert all(x['task'].get('factoryTire') == state['factoryTire'] for x in spec['tasks'][2:])
            assert spec['tasks'][2]['task'] == state['curTask']
            assert [o.get('variantNumber') for o in cards] == [1, 2, 3, 4, 5]
            assert all(o.get('task', {}).get('hot') for o in cards)
            assert all(bool(o.get('sol')) == (submode == 'practice') for o in cards), [(o.get('variantNumber'), bool(o.get('sol'))) for o in cards]
            assert len({str(o['variantSource']['story']) for o in cards}) == 1
            assert page.evaluate(f'() => {T.FRAME}.contentWindow.__trainerState.get()') == state
            page.evaluate('() => doUndo()')
            page.wait_for_function('() => getCurrentBoard().objects.length === 0', timeout=5000)
            assert not errors, errors[:5]
            print(f'[OK] {mode}: 5 заданий, общая теория, исходное состояние, одна отмена', flush=True)
            ctx.close()
        browser.close()


if __name__ == '__main__':
    run()
