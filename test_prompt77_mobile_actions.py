"""Узкая панель: длинная подпись комплекта и соседние кнопки."""
from playwright.sync_api import sync_playwright
import test_prompt_board_link_remote as R
import test_prompt68_board_task_layout as T
R.PORT,R.RELAY=19144,19145
R.BASE=f'http://127.0.0.1:{R.PORT}'
R.FAKE_SB=R.FAKE_SB.replace('127.0.0.1:9217',f'127.0.0.1:{R.RELAY}')
T.PORT,T.BASE=R.PORT,R.BASE


def story(page, frame):
    page.frame_locator(frame).locator('.mode-card[data-id="tire_fipi"]').click()
    page.evaluate('''sel => {const w=document.querySelector(sel).contentWindow;
      w.eval("selectStory(OgeStories.forSet(currentStory().set).findIndex(s => s.complete))");}''',frame)
    page.wait_for_function("() => {let b=document.querySelector('[data-linked-set-add]');return b && !b.hidden && !b.disabled}", timeout=10000)


def check(page, actions, buttons):
    res=page.evaluate('''([actions,buttons]) => {
      const container=document.querySelector(actions); container.querySelector('[data-linked-set-add]').textContent='Добавить все 5 заданий · Подборка Mathh по условию ФИПИ'; const parent=container.getBoundingClientRect();
      const els=[...container.querySelectorAll(buttons)].filter(x=>!x.hidden && getComputedStyle(x).display!=='none');
      const rect=els.map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent.trim(),l:r.left,r:r.right,t:r.top,b:r.bottom,w:e.clientWidth,scroll:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight};});
      const overlap=rect.some((a,i)=>rect.slice(i+1).some(b=>a.l < b.r-1 && a.r > b.l+1 && a.t < b.b-1 && a.b > b.t+1));
      return {parent:{l:parent.left,r:parent.right},rect,overlap};
    }''',[actions,buttons])
    assert len(res['rect']) == 4, res
    assert not res['overlap'], res
    assert all(x['l'] >= -1 and x['r'] <= page.viewport_size['width']+1 and x['scroll'] <= x['w']+2 and x['sh']<=x['h']+2 for x in res['rect']), res
    print('[OK]',page.viewport_size['width'],actions,flush=True)


def run():
    with R.servers(),sync_playwright() as pw:
        browser=pw.chromium.launch()
        ctx=browser.new_context(viewport={'width':390,'height':820})
        phone_ctx=browser.new_context(viewport={'width':390,'height':820},is_mobile=True,has_touch=True)
        for c in (ctx,phone_ctx):
            c.route('https://**/*',lambda r:r.abort())
            c.add_init_script(R.FAKE_SB)
        board=R.new_board(ctx,seed=True)
        T.open_panel(board)
        T.open_trainer(board,'oge1_5','oge1_5.html')
        story(board,'#bdTrainersIframe')
        for width in (320,390):
            board.set_viewport_size({'width':width,'height':820})
            board.wait_for_timeout(600)
            check(board,'#bdTrainersActions','button')
        board.set_viewport_size({'width':1400,'height':900})
        board.click('#bdTrainersLinkBtn')
        url=board.evaluate('() => boardLinkPanelUrl(boardLink.code)')
        phone=phone_ctx.new_page()
        phone.goto(R.BASE+'/boards-panel.html'+url[url.index('#'):])
        phone.wait_for_function('() => window.__boardPanel')
        phone.fill('#bpName','Телефон')
        phone.click('#bpPairBtn')
        board.wait_for_selector('#linkAsk.show',timeout=15000)
        board.click('#linkAskAllow')
        assert R.wait_text(phone,'#bpStatusText','Подключено к доске')
        board.click('#linkModalClose')
        R.open_trainer(phone,'oge1_5','oge1_5.html',pick=False)
        story(phone,'#bpIframe')
        for width in (320,390):
            phone.set_viewport_size({'width':width,'height':820})
            phone.wait_for_timeout(600)
            check(phone,'.bp-actions','button')
        browser.close()


if __name__=='__main__':
    run()
