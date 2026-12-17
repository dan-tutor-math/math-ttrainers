import {execution,fail} from './harness.js';
import {executeSkill} from './skills.js';

export function startSkill({session,sessionId,thread,turn,output,workspace,scopeCheck,target,lock,finish,rules}){
  const engine=execution({session,sessionId,thread,request:turn.question,effort:turn.effort,check:scopeCheck});
  const {run,guard}=engine;
  let closed=false,busy=false,current;
  const line=document.createElement('p'),buttons=document.createElement('div');
  buttons.className='home-agent-buttons';
  output.replaceChildren(line,buttons);
  function button(label,fn){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.onclick=()=>{if(!closed && !busy && buttons.contains(b))fn();};
    buttons.append(b);
  }
  function end(message){
    if(closed)return;
    closed=true;
    engine.stop();
    finish({message});
  }
  const cancel=()=>end('Запуск отменён. Материалы не изменены.');
  async function launch(rule,text){
    if(busy || closed)return;
    current=rule;
    busy=true;
    lock(true);
    buttons.replaceChildren();
    line.textContent=rule.name+' · Проверяю выделение…';
    try{
      const answer=await engine.active(async()=>{
        fail(target?.kind==='board','Сначала выберите личную доску.');
        const w=await workspace();
        guard();
        return executeSkill(engine,session,rule,text,()=>w.selection(target));
      });
      guard();
      if(answer.question){
        line.textContent=answer.question;
        button('Повторить',()=>launch(rule,text));
        button('Отменить',cancel);
        turn.outcome={message:answer.question};
      }else{
        turn.skill={id:rule.id,version:rule.version};
        end(rule.name+' · версия '+rule.version+'\n'+answer.message);
      }
    }catch(error){end(error.message);}
    finally{busy=false;lock(false);}
  }
  function start(){
    if(rules.length===1)return launch(rules[0],turn.question);
    line.textContent='Подходит несколько навыков. Выберите один.';
    turn.outcome={message:line.textContent};
    for(const rule of rules)button(rule.name+' · '+rule.command,()=>launch(rule,turn.question));
    button('Отменить',cancel);
    lock(false);
  }
  return {start,cancel,answer(text){
    if(!current || busy || closed || !/поряд|обратн|наоборот|с конца|исходн/iu.test(text))return false;
    launch(current,text);
    return true;
  }};
}
