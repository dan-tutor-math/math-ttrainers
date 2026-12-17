"""Проверка изоляции и запоздалых действий в двух открытых диалогах."""
from test_prompt_ai_harness import (REQUEST,OTHER,connect,create,action,ids,codes,run,send,wait,
                                     approval,expect)


def scope(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        assert p.evaluate(r"""async()=>{
          const {execution,choice}=await import('./astra/harness.js');
          const session={guard(){},signal:new AbortController().signal,info:{model:'test'},
            post:async()=>new Response(JSON.stringify({call:{name:'clarify',arguments:'{"kind":"read"}'}})+'\n'+
              JSON.stringify({done:true,model:'test'})+'\n')};
          const create=()=>execution({session,thread:{id:'test'},check(){}});
          const e=create(),call=()=>e.decide('t',choice(['read'],'read'),{},'test');
          for(let i=0;i<6;i++)await e.active(call);
          const remaining=e.run.remaining;
          await new Promise(resolve=>setTimeout(resolve,30));
          if(e.run.remaining!==remaining)return false;
          try{await e.active(call);return false;}catch(err){if(!/предел/.test(err.message))throw err;}
          const slow=create();
          slow.run.remaining=25;
          try{await slow.active(()=>new Promise(()=>{}));return false;}
          catch(err){return /Истекло/.test(err.message) && slow.signal.aborted;}
        }""")
        f=create(p,'Один')
        one=send(p,REQUEST)
        wait(one,'Подтвердить')
        first=codes(one)
        p.click('#startChat')
        create(p,'Два')
        two=send(p,OTHER)
        wait(two,'Подтвердить')
        second=codes(two)
        assert len(first)==5 and len(second)==4
        p.locator('#chatList button').filter(has_text='Создай доску «Один»').click()
        assert codes(one)==first
        action(one,'Подтвердить').click()
        wait(one,'Состав проверен')
        assert ids(f)==first and f.evaluate('getCurrentBoard().name')=='Один'
        p.locator('#chatList button').filter(has_text='Создай доску «Два»').click()
        assert codes(two)==second
        action(two,'Подтвердить').click()
        wait(two,'Состав проверен')
        assert ids(f)==second and f.evaluate('getCurrentBoard().name')=='Два'
        wait(send(p,OTHER),'Подтвердить')
        old=action(two,'Подтвердить').element_handle()
        p.get_by_role('button',name='Два',exact=True).click()
        dialog=p.get_by_role('dialog',name='Выбор материала')
        dialog.locator('select').select_option(value=f.evaluate("liveBoards().find(b=>b.name==='Один').id"))
        action(dialog,'Выбрать').click()
        expect(p.locator('.home-workspace')).to_contain_text('Один')
        old.evaluate('b=>b.click()')
        assert ids(f)==first
        wait(send(p,OTHER),'Подтвердить')
        f.evaluate('window.TrainerSession={isShared:()=>true}')
        action(one,'Подтвердить').click()
        wait(one,'ничего не записано')
        assert ids(f)==first
        f.evaluate('window.TrainerSession=undefined')
        approval(p,'full')
        provider.delay=0.7
        output=send(p,REQUEST)
        wait(output,'Подбираю')
        approval(p,'ask')
        wait(output,'Изменились разрешения')
        p.wait_for_timeout(900)
        assert ids(f)==first
        provider.delay=0
        wait(send(p,REQUEST),'Подтвердить')
        f.evaluate("window.CURRENT_USER={id:'другой'}")
        action(one,'Подтвердить').click()
        wait(one,'ничего не записано')
        assert ids(f)==first
        assert not errors,errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— изоляция, смена цели, урока, прав и аккаунта')
    finally:
        provider.delay=0
        p.context.close()


if __name__=='__main__':
    run(scope)
