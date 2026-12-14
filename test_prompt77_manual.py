"""Ручная вставка №3 через встроенный и сопряжённый банк."""
from playwright.sync_api import sync_playwright
import test_prompt_board_link_remote as R
import test_prompt68_board_task_layout as T

R.PORT, R.RELAY = 19140, 19141
R.BASE = f'http://127.0.0.1:{R.PORT}'
R.FAKE_SB = R.FAKE_SB.replace('127.0.0.1:9217', f'127.0.0.1:{R.RELAY}')
T.PORT, T.BASE = R.PORT, R.BASE


def select_three(frame):
    frame.locator('.mode-card[data-id="tire_fipi"]').click()
    frame.locator('#nextTaskBtn').click()
    frame.locator('#nextTaskBtn').click()


def inspect(board, number):
    board.wait_for_function(f'() => getCurrentBoard().objects.length === {number}', timeout=30000)
    obj = board.evaluate('() => getCurrentBoard().objects.at(-1)')
    assert obj.get('variantSource', {}).get('story'), 'потерян источник общего материала'
    sel = f'.bd-task[data-id="{obj["id"]}"]'
    board.wait_for_selector(sel + ' .bd-story-toggle', state='attached')
    board.evaluate('(s) => document.querySelector(s + " .bd-story-toggle").click()', sel)
    try:
        board.wait_for_function('(s) => {const e=document.querySelector(s + " .bd-story-panel"); return e && !e.hidden && e.textContent.trim().length > 30}', arg=sel, timeout=8000)
    except Exception:
        print('DEBUG', board.evaluate('(s) => ({panel:document.querySelector(s + " .bd-story-panel").outerHTML, button:document.querySelector(s + " .bd-story-toggle").outerHTML, story:typeof openedVariantStory === "undefined" ? null : openedVariantStory, text:document.body.innerText.slice(-1000)})', sel), flush=True)
        raise
    board.keyboard.press('Escape')
    board.wait_for_function('(s) => document.querySelector(s + " .bd-story-panel").hidden', arg=sel)


def run():
    with R.servers(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        phone_ctx = browser.new_context(viewport={'width': 390, 'height': 820}, is_mobile=True, has_touch=True)
        for c in (ctx, phone_ctx):
            c.route('https://**/*', lambda r: r.abort())
            c.add_init_script(R.FAKE_SB)
        board = R.new_board(ctx, seed=True)
        T.open_panel(board)
        T.open_trainer(board, 'oge1_5', 'oge1_5.html')
        select_three(board.frame_locator('#bdTrainersIframe'))
        board.click('#bdTrainersManualBtn')
        board.wait_for_function('() => !!placeGhost', timeout=30000)
        board.click('.bd-ghost-pin')
        inspect(board, 1)
        print('[OK] встроенная панель: ручная вставка, материал и Esc', flush=True)
        board.click('#bdTrainersLinkBtn')
        url = board.evaluate('() => boardLinkPanelUrl(boardLink.code)')
        phone = phone_ctx.new_page()
        phone.goto(R.BASE + '/boards-panel.html' + url[url.index('#'):])
        phone.wait_for_function('() => window.__boardPanel')
        phone.fill('#bpName', 'Телефон')
        phone.click('#bpPairBtn')
        board.wait_for_selector('#linkAsk.show', timeout=15000)
        board.click('#linkAskAllow')
        assert R.wait_text(phone, '#bpStatusText', 'Подключено к доске')
        board.click('#linkModalClose')
        R.open_trainer(phone, 'oge1_5', 'oge1_5.html', pick=False)
        select_three(phone.frame_locator('#bpIframe'))
        phone.click('#bpManualBtn')
        board.wait_for_function('() => !!placeGhost', timeout=30000)
        board.click('.bd-ghost-pin')
        inspect(board, 2)
        print('[OK] сопряжённая панель: ручная вставка, материал и Esc', flush=True)
        browser.close()


if __name__ == '__main__':
    run()
