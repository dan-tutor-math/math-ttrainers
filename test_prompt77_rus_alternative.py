"""Русский ОГЭ: альтернативы связанной карточки на доске."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T
T.PORT=19142
T.BASE=f'http://127.0.0.1:{T.PORT}'


def run():
    with T.local_server(), sync_playwright() as pw:
        browser=pw.chromium.launch()
        page, errors=T.open_board(browser.new_context(viewport={'width':1400,'height':900}))
        T.open_panel(page)
        page.evaluate("() => openTrainerInPanel('rus2','rus_oge.html?n=2','rus2')")
        page.wait_for_function("() => document.querySelector('#bdTrainersIframe')?.contentWindow.__trainerCatalog", timeout=20000)
        result=page.evaluate('''async () => { const w=document.querySelector('#bdTrainersIframe').contentWindow;
          const list=await w.__trainerCatalog.list(2); for(const p of list){const pos=p.fipi.indexOf('0CF80C');
          if(pos>=0) return w.__trainerCatalog.openAt(p.id,pos,2);} }''')
        assert result['ok'], result
        T.add_to_board(page)
        first=T.obj(page)
        alt=T.more(page,first,dir_key='down')
        assert alt['variantSource']['id'] == 'fipi:4DB5DA', alt.get('variantSource')
        assert alt['variantSource'].get('story') != first['variantSource'].get('story')
        assert alt.get('task',{}).get('hot')
        sel=f'.bd-task[data-id="{alt["id"]}"]'
        for i in alt['task']['correct']:
            page.locator(sel + f' .bd-task-opt[data-i="{i}"]').click()
        page.locator(sel + ' .bd-task-btn').click()
        page.wait_for_function('(id) => getCurrentBoard().objects.find(o=>o.id===id).task.st?.res === "ok"', arg=alt['id'], timeout=5000)
        forbidden=page.evaluate('() => BoardExamGroups.alternatives({slug:"rus_oge_n3",id:"fipi:75B08B"})')
        assert not any(x['id']=='fipi:697CC3' for x in forbidden)
        assert not errors, errors[:5]
        print('[OK] другой №2 с собственным текстом и полями; несовместимый №3 исключён',flush=True)
        browser.close()


if __name__ == '__main__':
    run()
