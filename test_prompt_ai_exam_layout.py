"""Д-07. Полные варианты двух экзаменов, отдельные листы и сохранённые ключи."""
from test_prompt_ai_harness import connect,run
from test_prompt_ai_harness_board import board_page,prompt,expect

def check(browser,cloud,endpoint,provider):
    home,errors=connect(browser,endpoint,cloud)
    old=provider.choose
    try:
        board=board_page(home,endpoint,cloud)
        board.locator('#mai-mode').select_option('agent',force=True)
        provider.choose=lambda d: ('exam_set',{'exams':['oge','base']}) if d.get('tools') else old(d)
        prompt(board,'Добавь полный вариант ОГЭ и вариант базового ЕГЭ')
        board.locator('.mai-apply:visible,.mai-confirm:visible,.mai-chaterror:visible').first.wait_for(timeout=150000)
        print(board.locator('#mai-messages').inner_text()[-450:],flush=True)
        if board.locator('.mai-apply:visible').count():
            board.locator('.mai-apply:visible').last.click()
        board.get_by_role('button',name='Подтвердить',exact=True).last.click(timeout=10000)
        expect(board.locator('#mai-messages .mai-outcome').last).to_contain_text('Добавлено на доску',timeout=65000)
        counts=board.evaluate("""async()=>{
          const b=getCurrentBoard(),stored=(await idbGet(IDB_BOARD_PREFIX+b.id)).objects;
          if(!stored.some(o=>o.id==='original'&&o.content==='Прежний текст'))throw Error('прежний объект');
          const boxes=[],pages=new Map(),sw=sheetWpx(),sh=sheetHpx();
          for(const o of b.objects.filter(o=>o.task||o.variantSource)){
            const saved=stored.find(s=>s.id===o.id);
            if(!saved||!o.tkey||o.tkey!==saved.tkey||JSON.stringify(o.task)!==JSON.stringify(saved.task))throw Error('ключ');
            const r=objectBBox(o),x=Math.floor(r.minX/sw),y=Math.floor(r.minY/sh),page=x+','+y;
            if(r.maxX>(x+1)*sw||r.maxY>(y+1)*sh||boxes.some(p=>r.minX<p.maxX&&r.minY<p.maxY&&r.maxX>p.minX&&r.maxY>p.minY))throw Error('границы');
            boxes.push(r);pages.set(page,(pages.get(page)||0)+1);
          }
          return [...pages.values()];
        }""")
        assert sorted(counts)==[21,25],counts
        assert not errors,errors
        print(browser.browser_type.name,'два полных варианта',counts)
    finally:
        provider.choose=old
        home.context.close()

if __name__=='__main__':
    run(check)
