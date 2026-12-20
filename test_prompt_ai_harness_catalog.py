"""Выборочный каталог. Модель может запросить один раздел без выполнения действий."""
from test_prompt_ai_harness import run,connect


def test(browser,cloud,endpoint,provider):
    if cloud:
        return
    p,errors=connect(browser,endpoint,False)
    try:
        count=p.evaluate(r"""async()=>{
          const {workspaceTools}=await import('./astra/home-actions.js?v=102');
          const {ask}=await import('./astra/agent.js?v=80');
          const {contracts,preflight}=await import('./astra/action-contracts.js?v=stage2');
          const check=(ok,why)=>{if(!ok)throw Error(why)};
          const select=(text,mode='agent')=>workspaceTools({mode},null,text,true);
          const samples={
            board:'Проверь холст|Перемести выделенное|Выровняй объекты|Построй параболу|Нарисуй ромб|Покажи список досок|Добавь формулу|Таблица из трёх строк|Откати правку',
            deck:'Покажи презы|Поменяй слайды местами|Нужна викторина|Открой деку',
            catalog:'Банк ФИПИ|Подбери аналог|Проверь переход|Сравни дроби|Равны ли выражения|Упражнения по ОГЭ|Что за код ABC123?|x = 5',
            basket:'Сохрани в избранное|В корзину|Добавь в подборку|Оставь в закладках',
            work:'Покажи ДЗ Максима|Список д/з|Какие д.з. я выдал?|Дай контрольную|Какие самостоятельные сохранены?|Что задано на дом?|Кто сдал?|Когда дедлайн?|Отправь на печать',
            notes:'Мои заметки|Покажи список конспектов|Сделай шпаргалку|Записи лекции',
            students:'Покажи задолженность Максима|Сколько Максим заплатил за занятия?|Платёж ученика|Какой баланс?|А сколько он должен?|Ставка с января|Пары и группы|Остаток абонемента',
            schedule:'Что в календаре?|Свободные окна|Отмени занятие|Перенеси урок|Заготовка недели',
            reports:'Краткая сводка|Отчёт за неделю|Какой прогресс?|Напиши маме|Сравни по неделям|Статистика'
          };
          const all=workspaceTools({},null);
          const covered=new Set();
          for(const [scope,phrases] of Object.entries(samples)){
            for(const q of phrases.split('|')){
              const ws=select(q);
              for(const k of all.operations)if(contracts[k].scope===scope || contracts[k].scope==='navigation'){
                check(ws.operations.includes(k),q+' → '+k);
                covered.add(k);
              }
            }
          }
          check(covered.size===all.operations.length,'Не все разделы проверены');
          check(!select('Построй параболу').operations.includes('group_list'),'Парабола не пара');
          check(!select('Открой конспект «Работа с графиками»').operations.includes('work_list'),'Название');
          check(!select('Как работает дробь?').operations.includes('work_list'),'Совпадение части слова');
          check(!select('Сгруппируй объекты').operations.includes('group_list'),'Группировка');
          check(!all.expand && !all.continueWith,'Полный каталог');
          const note=select('Создай конспект «ДЗ»');
          check(!note.expand && note.operations.join()==='notes_new','Отдельный маршрут конспекта');
          const past=[{agent:true,text:'Покажи оплаты ученика',answer:'На доске расписание и конспект'}];
          const visible=[];
          async function request(text,replies,history=[],mode='agent'){
            visible.length=0;
            const session={guard(){},info:{model:'Qwen3.5-9B-4bit',authorCards:true,answerFields:true},user:'lab',
              async post(_,body){
                const tool=body.tools.find(t=>t.name==='clarify');
                check(tool && body.messages.at(-1).content===text,'Подмена запроса');
                visible.push(tool.parameters.properties.kind.enum);
                const args=replies.shift();
                check(args,'Лишнее обращение');
                return new Response([ {call:{name:'clarify',arguments:JSON.stringify(args)}}, {done:true,model:this.info.model} ].map(x=>JSON.stringify(x)+'\n').join(''));
              }};
            const result=await ask(session,{},history,text,true,()=>{},null,null,select(text,mode));
            if(result.call)preflight([result.call],mode,session);
            return result.call?.args.kind;
          }
          const answer={kind:'answer',text:'Ок'};
          await request('А у него?',[answer],past);
          check(visible[0].includes('student_payments')&&!visible[0].includes('board_find')&&!visible[0].includes('lesson_list'),'Только вопрос');
          for(const previous of [[],[{...past[0],cancelled:true}],[{...past[0],error:true}],[{...past[0],agent:false}]]){
            await request('А у него?',[answer],previous);
            check(!visible[0].includes('student_payments'),'Изоляция истории');
          }
          await request('А теперь покажи слайды',[answer],past);
          check(visible[0].includes('deck_list')&&!visible[0].includes('student_payments'),'Смена темы');
          await request('А на 2026-03-04?',[answer],[{agent:true,text:'Покажи расписание'},{agent:true,text:'А на 2026-03-02?'}]);
          check(visible[0].includes('lesson_list'),'Два продолжения');
          const more={kind:'more_tools',section:'works'};
          await request('Перечисли всё за вчера',[more,{kind:'work_list'}]);
          check(!visible[0].includes('open_section')&&visible[0].includes('more_tools')&&visible[1].includes('work_list'),'Запрос данных');
          check(select('Покажи разделы').operations.includes('section_list'),'Список разделов');
          const action=await request('Дай перечень',[more,{kind:'work_list'}]);
          check(action==='work_list'&&visible.length===2&&!visible[0].includes('work_list')&&visible[1].includes('work_list')&&!visible[1].includes('more_tools'),'Поиск');
          await request('Дай перечень',[more,answer],[],'plan');
          check(visible[1].includes('work_list')&&!visible[1].includes('work_new'),'Запись в плане');
          for(const [replies,n] of [[[more,more],2],[[{...more,section:'all'}],1],[[{...more,student:'Маша'}],1],[[more,{kind:'board_undo'}],2]]){
            let failed=false;
            try{await request('Дай перечень',replies)}catch{failed=true}
            check(failed && visible.length===n,'Запрещённое расширение');
          }
          return covered.size;
        }""")
        assert not errors,errors
        print(browser.browser_type.name,'OK',count)
    finally:
        p.context.close()


if __name__=='__main__':
    run(test)
