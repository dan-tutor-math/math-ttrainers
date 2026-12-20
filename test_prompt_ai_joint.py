"""Д-16. Два окна общей сцены, подмена Supabase и ответа модели."""
from test_prompt_stage_card_answers import participant,local_server,new_ctx,url_of,BOOT_JS,wait_stage
from playwright.sync_api import sync_playwright,expect
from test_prompt_ai_window import LITE

MOUNT=r"""async()=>{
  const {setup}=await import('./astra/partner.js');
  const {mount}=await import('./astra/chat.js');
  const controller=new AbortController();
  const guard=()=>{if(controller.signal.aborted)throw Error('Сеанс закрыт');};
  const session={workspace:true,guard,verify:async()=>guard(),check:async()=>guard(),signal:controller.signal,user:'test',key:'test',
    info:{ready:true,model:'Qwen4'},close:()=>controller.abort(),
    async post(action){
      if(action==='resume'||action==='journal')return {};
      if(action!=='stream')throw Error('Неожиданный запрос '+action);
      const call={name:'type_sheets',arguments:JSON.stringify({board:B.name,blocks:[{source:'fipi9',count:1}]})};
      return new Response(JSON.stringify({call})+'\n'+JSON.stringify({done:true,model:'Qwen4'})+'\n');
    }};
  const partner=setup(session,()=>{});
  session.cards=partner.cards;
  mount(session);
}"""

def check(browser):
    context=new_ctx(browser)
    try:
        p=participant(context,'T',1366,840)
        p.set_default_timeout(16000)
        p.goto(url_of('boards.html?tsnew=QZXYABCD'))
        p.wait_for_function('()=>window.TrainerSession?.getCode()')
        p.evaluate(BOOT_JS)
        p.evaluate('()=>window.boardsBootReady')
        p.evaluate('async b=>{DB.boards.push(b);await openBoard(b.id)}',dict(LITE,id='joint',name='Урок',objects=[],imageLib=[]))
        p.wait_for_function('()=>boardActive&&viewReady&&getCurrentBoard()?.id==="joint"')
        code=p.evaluate('TrainerSession.getCode()')
        q=participant(context,'S',980,700)
        q.goto(url_of('boards.html?s='+code))
        viewer=wait_stage(q)
        p.wait_for_function('()=>TrainerSession.isShared()')
        p.evaluate(MOUNT)
        p.locator('#mai-mode').select_option('agent',force=True)
        def preview():
            p.fill('#mai-prompt','Добавь одно задание ФИПИ ОГЭ №9')
            p.click('#mai-send')
            p.locator('.mai-apply:visible,.mai-chaterror:visible').first.wait_for(timeout=20000)
            p.get_by_role('button',name='Показать ученику',exact=True).click(timeout=5000)
        preview()
        assert p.evaluate('B.objects.length')==0
        confirm=p.get_by_role('button',name='Подтвердить',exact=True)
        confirm.click()
        expect(p.locator('.mai-outcome').last).to_contain_text('Добавлено на доску',timeout=20000)
        print(p.evaluate('B.objects.map(o=>[o.id,o.type,!!o.task,o.tkey])'))
        oid,key=p.evaluate('()=>{const o=B.objects.find(o=>o.task);return [o.id,o.tkey]}')
        assert key.startswith('fipi:oge:')
        viewer.wait_for_function('id=>B?.objects?.some(o=>o.id===id&&o.task)',arg=oid,timeout=20000)
        assert viewer.evaluate('B.objects.filter(o=>o.task).map(o=>[o.id,o.tkey])')==[[oid,key]]
        before=p.evaluate('B.objects.map(o=>o.id)')
        preview()
        expect(confirm).to_be_visible()
        p.evaluate("()=>window.setBoardAccess('own','S')")
        if confirm.is_visible():confirm.click(timeout=2000)
        p.wait_for_timeout(1600)
        assert p.evaluate('B.objects.map(o=>o.id)')==before
        assert viewer.evaluate('B.objects.map(o=>o.id)')==before
        print(browser.browser_type.name,'Общая сцена. Учитель и ученик видят одну карточку с тем же ID. После отзыва права добавления нет.')
    except Exception:
        print(p.locator('#mai-messages').all_inner_texts().__str__()[-380:])
        raise
    finally:
        context.close()

if __name__=='__main__':
    with local_server(),sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            with engine.launch() as browser:check(browser)
