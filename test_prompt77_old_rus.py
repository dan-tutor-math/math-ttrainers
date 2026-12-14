"""Восстановление общего текста старых карточек русского ОГЭ."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T
T.PORT=19146
T.BASE=f'http://127.0.0.1:{T.PORT}'


def run():
    with T.local_server(),sync_playwright() as pw:
        browser=pw.chromium.launch()
        ctx=browser.new_context(viewport={'width':1400,'height':900})
        page, errors=T.open_board(ctx)
        T.open_panel(page)
        page.evaluate("() => openTrainerInPanel('rus2','rus_oge.html?n=2','rus2')")
        page.wait_for_function("() => document.querySelector('#bdTrainersIframe')?.contentWindow.__trainerCatalog",timeout=20000)
        result=page.evaluate('''async () => {const w=document.querySelector('#bdTrainersIframe').contentWindow;
          for(const p of await w.__trainerCatalog.list(2)){const i=p.fipi.indexOf('0CF80C'); if(i>=0)return w.__trainerCatalog.openAt(p.id,i,2)} }''')
        assert result['ok']
        T.add_to_board(page)
        original=page.evaluate('() => getCurrentBoard().objects[0]')
        expected=page.evaluate('async (s) => (await BoardVariantCard.story(s)).textContent',original['variantSource']['story'])
        page.close()
        for variant in ('source_without_story','canonical_key'):
            obj=dict(original)
            if variant=='source_without_story':
                obj['variantSource']={'slug':'rus_oge_n2','id':'fipi:0CF80C'}
            else:
                obj.pop('variantSource',None)
                obj['tkey']='fipi:rus:0CF80C'
            p=ctx.new_page()
            p.goto(T.BASE+'/boards.html')
            p.evaluate(T.SEED_JS,[[T.LITE],{'bA':{'objects':[obj],'imageLib':[]}}])
            p.reload()
            p.evaluate(T.BOOT_JS)
            p.wait_for_function('() => window.getDB && window.getDB().boards.length >= 1')
            p.evaluate("() => openBoard('bA')")
            sel=f'.bd-task[data-id="{obj["id"]}"]'
            p.wait_for_selector(sel+' .bd-story-toggle',state='attached',timeout=15000)
            p.evaluate('(s) => document.querySelector(s+" .bd-story-toggle").click()',sel)
            p.wait_for_function('(s) => {const p=document.querySelector(s+" .bd-story-panel"); return p && !p.hidden && p.textContent.trim().length>30}',arg=sel,timeout=20000)
            text=p.evaluate('(s) => document.querySelector(s+" .bd-story-panel").lastElementChild.textContent',sel)
            assert text==expected
            print('[OK]',variant,': кнопка и точный общий текст',flush=True)
            p.close()
        assert not errors, errors[:5]
        browser.close()


if __name__=='__main__':
    run()
