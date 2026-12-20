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
          const wide=workspaceTools({},null,'Доска, презентация, задания, подборка, домашняя работа, конспект, ученики, расписание, платежи',true);
          for(const {tool,operations} of [all,wide]){
            if(tool.description.length>8000||operations.some(k=>!tool.description.includes(k)))
              throw Error('Каталог не пройдёт проверку шлюза без потери команд');
          }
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
          const {forbidsPlacement}=await import('./astra/approvals.js?v=93');
          const {readOnlyPick,bankRequest}=await import('./astra/harness-pick.js');
          if(!bankRequest('Помести на текущую доску 4 примера ФИПИ по математике ОГЭ №9.'))throw Error('Размещение из банка');
          const {explicitRead,quotedBoardText}=await import('./astra/explicit-read.js');
          const {studentMatch}=await import('./astra/teacher-reports.js');
          if(!studentMatch('Иван Смирнов','Смирнова')||studentMatch('Леонид Котов','Смирнова'))throw Error('Фамилия отдельно');
          if(readOnlyPick('Подбери 4 шт. из ФИПИ по номеру 8 ОГЭ. Нужен только список, на доску не размещай.')?.args.count!==4||
            readOnlyPick('Подбери 2 задания ФИПИ ОГЭ №9 только с корнями. Без размещения.'))throw Error('Ограничения подбора');
          for(const [text,kind] of [
            ['Дайте список домашних работ в кабинете.','work_list'],
            ['Покажи названия всех сохранённых работ.','work_list'],
            ['Прочитай работу «Алгебра».','work_read'],
            ['Верно ли решено: 5x-2=13 → x=3','math_steps'],
            ['Правильно ли решено: x²=1 → x=1?','math_steps'],
            ['Переведи меня в настройки.','open_section'],
            ['Какой текст на первом листе моей открытой доски?','board_read'],
            ['Прочитай первый лист на доске, которую я выбрала.','board_read'],
            ['Покажи содержимое первого листа на текущей доске.','board_read'],
            ['Скажи, равны ли выражения 5/15 и 1/3?','math_equivalent'],
            ['Проверь переход в решении: x-5=9 → x=4','math_steps'],
            ['Прочитай, что написано на листе 12 текущей доски.','board_read'],
            ['Покажи список моих личных досок с названиями.','board_find'],
            ['Хочу открыть тренажёры.','open_section'],
            ['Найди в списке учеников «Петрова», пожалуйста.','student_find'],
            ['Какие занятия стоят на 2031-02-11?','lesson_list'],
            ['Что внутри работы «Проценты»?','work_read']
          ])if(explicitRead(text)?.call.args.kind!==kind)throw Error(text);
          if(explicitRead('Не открывай расписание на 2026-01-03')||
            explicitRead('Прочитай, что записано на листе 1 выбранной доски, затем замени текст.')||
            quotedBoardText('На этой доске добавь текст «Не меняй, пожалуйста»')?.[1]!=='Не меняй, пожалуйста'||
            quotedBoardText('На этой доске добавь текст «Проценты» и удали старый.'))throw Error('Неоднозначное поручение');
          if(explicitRead('Найди среди работ «Название».')?.call.args.target!=='Название'||
            explicitRead('Есть ли в списке работа «Дроби»?')?.call.args.kind!=='work_list'||
            explicitRead('Открой и прочитай работу «Суммы».')?.call.args.kind!=='work_read'||
            explicitRead('Найди среди работ «Название», затем назначь её.'))throw Error('Название работы');
          const named=explicitRead('Прочитай лист №12 на доске «Схемы».')?.call.args;
          if(named?.page!==12||named.target!=='Схемы'||explicitRead('Прочитай лист №2 на доске «Схемы», потом поставь отметку.')||
            quotedBoardText('Напиши на доске «Общий знаменатель»')?.[1]!=='Общий знаменатель'||
            quotedBoardText('Помести на текущую доску надпись «Тема»')?.[1]!=='Тема'||
            quotedBoardText('Напиши на доске «Урок» текст «Задание»'))throw Error('Лист или надпись');
          for(const limit of ['Не помещай их на доску.','На доске ничего не меняй.','Доску не трогай.','Не переносите их на доску.','Не выкладывай на доску.','Без размещения.','На доску не добавляй.','Не добавляй ничего на доску.']){
            const text='Мне нужны 3 задания ФИПИ ОГЭ №9. '+limit;
            if(!forbidsPlacement(text)||readOnlyPick(text)?.args.count!==3)throw Error(limit);
          }
          if(forbidsPlacement('Добавь задания на доску, не добавляй ключи ученику.')||
            readOnlyPick('Не подбирай 3 задания ФИПИ ОГЭ №9. Без размещения.'))throw Error('Отрицание');
          if(explicitRead('Перейди к моим доскам')?.call.args.section!=='boards'||
             explicitRead('Покажи свободное время на 2026-02-13 с 15:00 до 16:00 длительностью от 30 минут')?.call.args.minutes!==30||
             explicitRead('Найди по фамилии Иванов')?.call.args.student!=='Иванов')throw Error('Явное чтение');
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
          const safe=execution({session:fake,request:'Доску не трогай.',thread:{id:'safe'},check(){}});
          const textOp={name:'platform_action',args:{kind:'board_text',text:'А'}};
          if(createRun().authorize(textOp,'agent').effect!=='write'||safe.authorize(read,'agent').effect!=='read')return false;
          await reject(()=>safe.authorize(textOp,'agent'));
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
