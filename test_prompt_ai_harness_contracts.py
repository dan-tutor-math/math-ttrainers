"""Декларация транспорта, фактические ответы и граница полномочий исполнителя."""
from test_prompt_ai_harness import run,connect,send,create,wait,ids,REQUEST,expect,action,bridge

def test(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        assert p.evaluate(r"""async()=>{
          const {contracts,preflight,permit}=await import('./astra/action-contracts.js?v=80');
          const {workspaceTools}=await import('./astra/home-actions.js?v=80');
          const {identify,profile,usageOf}=await import('./astra/model-profile.js?v=80');
          const {requestModel}=await import('./astra/agent.js?v=80');
          const info=identify({model:'test',authorCards:true});
          const session={guard(){},user:'test',info};
          const read={name:'platform_action',args:{kind:'board_find'}};
          const create={name:'new_board',args:{name:'A'}};
          const all=workspaceTools({},null);
          if(!['board_find','notes_new','work_assign','student_progress'].every(k=>all.operations.includes(k)) ||
             new Set(all.operations).size!==all.operations.length || !all.operations.every(k=>contracts[k]))return false;
          const few=workspaceTools({mode:'plan'},null,'Посмотри доски',true);
          if(!few.operations.includes('board_find') || few.operations.includes('notes_new') ||
             few.operations.includes('student_find'))return false;
          const reject=async fn=>{try{await fn();throw 'accepted';}catch(e){if(e==='accepted')throw Error('допущена опасная команда')}};
          if(profile(info).verified.structured!==null || profile(info).price!==null)return false;
          for(const [id,rule] of Object.entries(contracts)){
            if(!rule.timeout || !rule.verify || !rule.repeat || !rule.result || !rule.scope || !rule.rights || !rule.undo)return false;
            if(rule.effect==='write')await reject(()=>permit({name:'platform_action',args:{kind:id}},'plan',session));
          }
          permit(read,'plan',session);
          await reject(()=>preflight([read,create],'plan',session));
          await reject(()=>preflight([create,create],'agent',session));
          await reject(()=>permit(read,'chat',session));
          await reject(()=>permit({name:'platform_action',args:{kind:'lesson_new'}},'agent',session));
          const send=events=>requestModel({...session,post:async()=>new Response(events.map(x=>JSON.stringify(x)+'\n').join(''),
            {headers:{'Content-Type':'application/x-ndjson'}})},[all.tool],[],()=>{},true);
          const op={call:{name:'clarify',arguments:JSON.stringify(read.args)}},done={done:true,model:'test'};
          await reject(()=>send([op]));
          await reject(()=>send([op,{done:true,model:'unknown'}]));
          await reject(()=>send([op,done,op]));
          if(profile(info).verified.tools!==null)return false;
          await send([op,{...done,usage:{prompt_tokens:2,completion_tokens:3}}]);
          if(!info.capabilities.verified.tools || !info.capabilities.verified.single || !info.capabilities.verified.usage ||
            usageOf({prompt_tokens:1,completion_tokens:2,total_tokens:10})!==null)return false;
          const {execution,choice,limits,progress}=await import('./astra/harness.js?v=80');
          const fake={...session,signal:new AbortController().signal,post:async()=>new Response(
            [op,{...done,usage:{prompt_tokens:limits.tokens,completion_tokens:1}}].map(e=>JSON.stringify(e)+'\n').join(''))};
          const createRun=()=>execution({session:fake,request:'Метка урока',thread:{id:'personal'},check(){}});
          const budget=createRun();
          await reject(()=>budget.active(()=>budget.decide('plan',choice(['board_find'],'чтение'),{},'текст')));
          if(budget.run.tokens!==limits.tokens+1 || budget.run.calls!==1)return false;
          const limit=createRun();
          await reject(()=>limit.active(()=>limit.decide('plan',choice(['board_find'],'чтение'),{},'я'.repeat(limits.context))));
          if(limit.run.calls || !progress(limit.trace()).metrics.includes('Токены неизвестны'))return false;
          const partial=progress({log:[],tokens:27,cost:0.2,currency:'₽'}).metrics;
          if(partial.length!==2 || !partial[0].includes('27') || !partial[1].includes('0.2 ₽'))return false;
          const timeout=AbortSignal.timeout;
          const stalled=createRun();
          try{
            AbortSignal.timeout=ms=>timeout(ms===contracts.task_pick.timeout?15:ms);
            await reject(()=>stalled.active(()=>stalled.read({name:'platform_action',args:{
              kind:'task_pick',source:'fipi',number:9,count:5}},'plan',()=>new Promise(()=>{}))));
          }finally{AbortSignal.timeout=timeout;}
          if(stalled.trace().log.some(e=>e.step==='apply'))return false;
          for(let i=0;i<limits.steps;i++)limit.step();
          await reject(()=>limit.step());
          if(JSON.stringify(limit.trace()).match(/Метка урока|personal|текст/))return false;
          info.authorCards=false;
          if(profile(info).declared.tools!==null)return false;
          await send([op,done]);
          info.tools=false;
          await reject(()=>send([op,done]));
          return true;
        }""")
        f=create(p)
        provider.requests.clear()
        provider.failure={'kind':'work_new'}
        result=send(p,REQUEST)
        wait(result,'Дважды')
        assert len(provider.requests)==2 and not ids(f)
        provider.failure=None
        expect(result).to_contain_text('Токены неизвестны')
        expect(result).to_contain_text('Стоимость неизвестна')
        if not cloud:
            # Мост закрыл поток после вызова, но до завершающей записи. Вызывать инструмент нельзя.
            original=bridge.generate
            network=[]
            p.on('request',lambda r:network.append(r.url) if '/v1/chat' in r.url else None)
            def truncated(req):
                for event in original(req):
                    if event.get('done'):return
                    yield event
            bridge.generate=truncated
            provider.requests.clear()
            try:
                wait(send(p,REQUEST),'Запись отменена')
                assert len(provider.requests)==1 and not network and not ids(f)
            finally:bridge.generate=original
        result=send(p,REQUEST)
        wait(result,'Подтвердить')
        expect(result.locator('.run-log ol')).to_contain_text('Карточки сверены')
        # Штатный запрет непосредственно до записи, затем повтор старой кнопки.
        f.evaluate('window.restoreWarn=saveFailedWarned; saveFailedWarned=true')
        old=action(result,'Подтвердить').element_handle()
        old.evaluate('b=>b.click()')
        wait(result,'ничего не записано')
        f.evaluate('saveFailedWarned=restoreWarn')
        old.evaluate('b=>b.click()')
        assert not ids(f)
        assert not errors,errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— профиль, поток, каталог, команды доски, запреты и предел исправления')
    finally:
        provider.failure=None
        p.context.close()

if __name__=='__main__':run(test)
