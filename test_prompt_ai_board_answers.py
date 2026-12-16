"""Два запроса чата и два действия MCP на приватном стенде."""
from playwright.sync_api import expect, sync_playwright

from test_prompt66_board_live_tasks import BASE, open_board, local_server


def exercise(browser):
    context = browser.new_context()
    context.route("**/*", lambda route: route.continue_()
                  if route.request.url.startswith(BASE + "/") else route.abort())
    page, errors = open_board(context)
    run = page.evaluate
    run("""async()=>{
      const {setup}=await import('./astra/partner.js');
      const {mount}=await import('./astra/chat.js');
      const controller=new AbortController();
      const session={guard:()=>{},check:async()=>{},verify:async()=>{},signal:controller.signal,
        user:'test',key:'test',workspace:true,info:{ready:true,model:'Qwen4',answerFields:true},
        async post(action,request){
          if(action==='journal'||action==='resume')return {};
          if(action!=='stream')throw Error('Неожиданный запрос '+action);
          const accepted=request.tools.filter(x=>x.name.startsWith('board_'));
          if(accepted.length!==1)throw Error('Ожидалась ровно одна команда ответа');
          window.lastAnswerTool=accepted[0].name;
          const call={name:lastAnswerTool,arguments:JSON.stringify({scope:'selection'})};
          return new Response(JSON.stringify({call})+'\\n'+JSON.stringify({done:true,model:'Qwen4'})+'\\n');
        }};
      const shared=setup(session,()=>{});
      session.cards=shared.cards;
      const client=await shared.cards();
      await shared.open();
      const [bank]=await client.tasks.pick({number:9,count:1,codes:['320006']});
      const author=client.cards.validate({kind:'number',text:'Решите уравнение 2x = 10',answer:'5'});
      await client.board.add([bank,author,bank,author],{sheet:1});
      window.cardsInTest=B.objects.map(o=>o.id);
      if(B.objects.length!==4)throw Error('Не добавлены учебные карточки.');
      if(!B.objects.every(o=>o.locked))throw Error('Карточки из банка и авторские задания должны быть закреплены.');
      window.choose=i=>setSelectionIds([cardsInTest[i]]);
      window.state=i=>{
        const o=taskObjById(cardsInTest[i]);
        return {value:taskAnswerValues(o)[o.task.fields[0].id],state:o.task.st||null};
      };
      window.prepareMcp=async(name,args)=>await client.actions.prepare(name,args,{
        external:true,authorize:()=>true,guardWrite:()=>true,mode:'agent',untrusted:true
      });
      window.reject=async apply=>{try{await apply();return false;}catch{return true;}};
      mount(session);
    }""")
    page.locator("#mai-mode").select_option("agent", force=True)

    def send(text, index, mode, before, value, checked):
        run("choose", index)
        page.locator("#mai-prompt").fill(text)
        page.locator("#mai-send").click()
        page.locator(".mai-apply, .mai-chaterror").first.wait_for()
        assert page.locator(".mai-apply").count(), page.locator("#mai-messages").inner_text()
        assert run("()=>lastAnswerTool")==mode
        assert run("state", index)==before
        page.locator(".mai-apply").click()
        page.get_by_role("button", name="Подтвердить", exact=True).click()
        expect(page.locator(".mai-outcome").last).to_contain_text("Ответы вписаны")
        after=run("state", index)
        assert after["value"]==value
        if checked:
            assert after["state"]["res"]=="ok" and after["state"]["tries"]==1
        else:
            assert after["state"] is None

    send("Впиши ответ в выделенную карточку.",0,"board_fill_answers",{"value":"","state":None},"14",False)
    send("Впиши ответ в выделенную карточку и проверь.",1,"board_check_answers",{"value":"","state":None},"5",True)
    result=run("""async()=>{
      choose(0);
      const stale=await prepareMcp('board_check_answers',{scope:'selection'});
      choose(2);
      if(!await reject(stale.apply) || state(0).state || state(2).state)return false;
      const fill=await prepareMcp('board_fill_answers',{scope:'selection',values:[['15']]});
      if(!fill.sensitive || state(2).value)return false;
      await fill.apply();
      if(state(2).value!=='15'||state(2).state||!await reject(fill.apply))return false;
      if(!await reject(()=>prepareMcp('board_check_answers',{scope:'selection'})))return false;
      const check=await prepareMcp('board_check_answers',{scope:'selection',replace:true});
      await check.apply();
      if(state(2).state?.tries!==1||state(2).state.res!=='ok')return false;
      choose(3);
      const bad=await prepareMcp('board_check_answers',{scope:'selection',values:[['4']]});
      await bad.apply();
      return state(3).value==='4'&&state(3).state?.res==='bad'&&state(3).state.tries===1;
    }""")
    assert result
    assert not errors,errors


if __name__=="__main__":
    with local_server(), sync_playwright() as playwright:
        for engine in ("chromium","webkit"):
            with getattr(playwright,engine).launch() as browser:
                exercise(browser)
                print(engine,"чат и MCP, ввод, отдельная проверка, черновик, отказ при смене карточки",flush=True)
