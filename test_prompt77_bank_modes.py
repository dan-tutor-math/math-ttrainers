"""Банковская пятёрка: разборы в тренировке и экзамене."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T
T.PORT = 9145
T.BASE = f'http://127.0.0.1:{T.PORT}'


def run():
    with T.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        for mode in ('exam', 'practice'):
            ctx = browser.new_context(viewport={'width': 1440, 'height': 950})
            page, errors = T.open_board(ctx)
            T.open_panel(page)
            T.open_trainer(page, 'oge1_5', 'oge1_5.html')
            f = page.frame_locator('#bdTrainersIframe')
            f.locator('.mode-card[data-id="tire_fipi"]').click()
            page.evaluate(f"() => {T.FRAME}.contentWindow.eval(\"selectStory(OgeStories.forSet(currentStory().set).findIndex(s => s.complete))\")")
            f.locator('#nextTaskBtn').click()
            f.locator('#nextTaskBtn').click()
            if mode == 'practice':
                f.locator('#tabPractice').click()
            ids = page.evaluate(f'() => {T.FRAME}.contentWindow.eval("currentStory().ids")')
            page.locator('[data-linked-set-add]').click(timeout=15000)
            page.wait_for_function('() => getCurrentBoard().objects.length === 5', timeout=90000)
            cards = page.evaluate('() => getCurrentBoard().objects')
            assert [x['variantSource']['id'] for x in cards] == ['fipi:' + x for x in ids]
            assert all(bool(x.get('sol')) == (mode == 'practice') for x in cards), [(x['variantNumber'], bool(x.get('sol'))) for x in cards]
            assert not errors, errors[:5]
            print(f'[OK] {mode}: точные пять ID и соответствующий режим решения', flush=True)
            ctx.close()
        browser.close()


if __name__ == '__main__':
    run()
