import {permit} from './action-contracts.js';
import {execution,fail} from './harness.js?v=69';
import {picking} from './harness-pick.js?v=69';
import {approvalLevel,canAutoApply} from './approvals.js';
import {node,historyLine,planView,tasks} from './home-progress.js?v=69';
const applyPick={name:'platform_action',args:{kind:'board_from_pick'}};

export function startHarness({session,sessionId,thread,turn,output,workspace,scopeCheck,target,lock,finish,transfer}){
  let w,closed=false,running=false,revision=0,prepared;
  let planning=turn.mode==='plan';
  const engine=execution({session,sessionId,thread,request:turn.question,effort:turn.effort,check(){
    scopeCheck();
    fail(!closed && approvalLevel(session)>=turn.approval,'Изменились разрешения. Начните заново.');
    fail(session.info.authorCards===true && session.info.model===run.model,'Модель или доступ изменились.');
    if(run.watch && !run.watch.started)w.unchanged(target,run.watch.stamp);
  }});
  const {run,guard,event}=engine;
  const pick=picking(engine,target);
  const pane=node('div','','home-agent-preview');
  let line;
  const body=node('div','','run-plan'),actions=node('div','','home-agent-buttons');
  pane.append(body,actions);
  output.replaceChildren(pane);
  function show(message,note='',state='current'){
    revision++;
    turn.trace=engine.trace();
    line=historyLine(output,turn.trace,message);
    planView(body,{run,cursor,planning,prepared,state,note,rows:pick.detail()});
    if(actions.contains(document.activeElement))line.parentElement.focus({preventScroll:true});
    actions.replaceChildren();
    // В истории остаётся контрольная точка без вопроса с устаревшими кнопками.
    turn.outcome={message:[target && 'Доска «'+target.name+'»',run.count && pick.label(),
      run.watch?.started?receipt():'Сеанс завершён. На доску ничего не записано.'].filter(Boolean).join(' · ')};
  }
  function button(label,fn,primary=false){
    const stamp=revision;
    const el=node('button',label,primary?'primary':'');
    el.type='button';
    el.onclick=()=>{if(!closed && revision===stamp)fn();};
    actions.append(el);
  }
  function end(status,message,href){
    if(closed)return;
    closed=true;
    const watch=run.watch;
    if(watch?.started){
      // В журнал попадает только число ID после сверки, без названия доски и содержимого.
      event('receipt',watch.verified?'ok':'stop',watch.verified?String(watch.ids.length):'unknown');
      message=['Доска «'+target.name+'»',message].filter(Boolean).join('. ');
    }
    event(status,status==='done'?'ok':'stop',status==='failed'?cursor:status);
    engine.stop();
    window.removeEventListener('mathh:theme-profile',permissions);
    turn.trace=engine.trace();
    finish({message,href});
  }
  function receipt(){
    const a=run.watch;
    if(!a?.started)return 'На доску ничего не записано.';
    return (a.verified?'Состав проверен · '+run.count+'. ':'Проверьте состав доски вручную. ')+
      (a.saved?'Сохранено в браузере. ':'Сохранение в браузере не подтверждено. ')+
      (a.cloudCount?'В облаке проверено объектов · '+a.cloudCount+'.':'Сохранение в облаке не подтверждено.');
  }
  let cursor='plan',paused=false,stopAfter=false,result;
  const labels={
    missing:'Уточняю условия…',plan:'Подбираю задания из ФИПИ…',catalog:'Читаю каталог…',next:'Сверяю количество и источник…',
    refill:'Ищу дополнительные задания…',question:'Нужно уточнение',preview:'Готовлю предпросмотр…',
    review:'Осталось подтвердить размещение',apply:'Сохраняю и сверяю карточки…',receipt:'Осталось показать итог'
  };
  function cancel(){
    if(running && run.watch?.started){
      stopAfter=true;
      show('Проверяю начатую запись перед остановкой…');
    }else end('cancelled',run.watch?.started?'':'На доску ничего не записано.',result?.href);
  }
  function permissions(){
    if(approvalLevel(session)>=turn.approval)return;
    if(running && run.watch?.started){
      stopAfter=true;
      show('Изменились разрешения. Проверяю начатую запись…');
    }else end('access',run.watch?.started?'':'На доску ничего не записано.');
  }
  window.addEventListener('mathh:theme-profile',permissions);
  function pause(){
    paused=true;
    if(running)show('Дожидаюсь результата текущего шага…');
    else checkpoint();
  }
  function resume(){
    if(!paused || running)return;
    paused=false;
    event('resume','ok');
    perform(advance);
  }
  function checkpoint(note=''){
    paused=true;
    if(cursor==='apply')cursor='review';
    event('paused','wait',cursor);
    const remaining={plan:'разобрать запрос',catalog:'прочитать каталог',next:'выбрать следующий шаг',
      refill:'проверить остаток',question:'уточнить количество',preview:'подготовить предпросмотр',review:'перед записью'};
    const hint=run.watch?.started?receipt():run.set.cards.length?
      'Измените количество в чате или продолжите до перезагрузки.':'Продолжить можно до перезагрузки.';
    show('Пауза · '+(planning && cursor==='review'?'передать агенту':remaining[cursor]||labels[cursor]),
      [note,hint].filter(Boolean).join(' '),'paused');
    button('Продолжить',resume,true);
    button('Отменить',cancel);
  }
  function working(message){
    show(message);
    button('Пауза',pause);
    button('Отменить',cancel);
  }
  async function perform(task){
    if(closed || running)return;
    running=true;
    lock(true);
    // Во время долгого ответа меняются счётчики. Подписка нужна только до остановки шага.
    let checking=false;
    const refresh=setInterval(()=>{
      if(closed || !line)return;
      if(line.closest('details').open)historyLine(output,engine.trace(),line.textContent);
      if(cursor==='apply' && run.watch?.saved && !paused && !stopAfter){
        const status=run.watch.verified && target.cloud?'Проверяю сохранение в облаке…':'Сверяю состав доски…';
        if(line.textContent!==status)line.textContent=status;
        if(!checking)planView(body,{run,cursor,planning,prepared,state:'current',rows:pick.detail()});
        checking=true;
      }
    },500);
    try{
      await engine.active(async()=>{
        working('Проверяю доступ…');
        await session.check();
        guard();
        w=await workspace();
        guard();
        if(paused)return checkpoint();
        await task();
      });
    }catch(error){
      if(!closed){
        const reason=error.name==='TimeoutError'?'Время ожидания модели истекло.':error.message;
        if(run.watch?.started && !run.watch.verified && prepared?.reconcile){
          try{await prepared.reconcile();}catch{/* Частичное состояние не выдаём за успешную вставку. */}
        }
        if(run.watch?.started)end('uncertain',reason,result?.href);
        else end('failed',reason+' На доску ничего не записано.');
      }
    }finally{
      clearInterval(refresh);
      running=false;
      lock(false);
    }
  }
  function question(){
    run.status='question';
    const n=run.set.cards.length;
    show('Найдено '+n+' из '+run.count,n?
      'Использовать найденные задания? Количество можно изменить в чате.':
      'Подходящих заданий не нашлось. Отмените подбор и уточните условия.','wait');
    if(n)button('Использовать найденные · '+n,()=>perform(async()=>{
      cursor=pick.take(n);
      await advance();
    }),true);
    button('Пауза',pause);
    button('Отменить',cancel);
  }
  function handoff(){
    if(!planning || running || closed || cursor!=='review' || paused)return;
    perform(async()=>{
      guard();
      // Подтверждение и объекты редактора никогда не переходят вместе с планом.
      // После повторной проверки готовим новую раскладку по тем же ID.
      const latest=await w.inspect(target);
      fail(JSON.stringify(latest.previous)===JSON.stringify(run.watch.previous),'Прежние объекты доски изменились. Подберите задания заново.');
      guard();
      fail(!run.watch.started && run.watch.ids.length===run.set.cards.length &&
        run.watch.ids.every((id,i)=>id===run.set.cards[i].id),'Состав плана изменился.');
      if(paused)return checkpoint();
      transfer();
      planning=false;
      event('handoff','ok','explicit');
      prepared=null;
      cursor='preview';
      await advance();
    });
  }
  function review(){
    event('review','wait',planning?'plan':'agent');
    if(planning){
      const auto=canAutoApply(session,turn.approval,applyPick);
      show('Подобрано '+tasks(run.count),auto?
        'Передать набор агенту? Он добавит задания без дополнительного подтверждения.':
        'Передать агенту? Запись только после подтверждения.','wait');
      button('Передать агенту',handoff,true);
      button('Пауза',pause);
      button('Отменить',cancel);
      return;
    }
    show('Жду подтверждения','Добавить '+tasks(run.count)+' на доску и проверить сохранение?','wait');
    button('Подтвердить',()=>{
      event('confirm','ok');
      cursor='apply';
      perform(advance);
    },true);
    button('Пауза',pause);
    button('Отменить',cancel);
  }
  // Курсор передвигается только по итогам выполненного шага. После начала записи
  // он может перейти исключительно к сверке и показу квитанции.
  async function advance(){
    while(!closed){
      if(stopAfter)return end('cancelled','',result?.href);
      guard();
      if(paused)return checkpoint();
      engine.step();
      working(labels[cursor]);
      switch(cursor){
        case 'plan':
          if(!await pick.start(w)){
            if(run.missing==='both')return end('question','Укажите один номер ОГЭ и количество от 1 до 20 в новом поручении.');
            cursor='missing';
            break;
          }
          cursor='catalog';
          break;
        case 'missing':
          show(run.missing==='count'?'Сколько заданий подобрать? Укажите количество от 1 до 20.':'Укажите номер задания ОГЭ.','','wait');
          button('Отменить',cancel);
          return;
        case 'catalog':
        case 'refill':
          await pick.read(w,cursor==='refill');
          cursor='next';
          break;
        case 'next':
          cursor=await pick.next();
          break;
        case 'question':return question();
        case 'preview':
          prepared=await pick.prepare(w,message=>{if(!paused)line.textContent=message;});
          cursor='review';
          break;
        case 'review':
          if(planning || !canAutoApply(session,turn.approval,applyPick))return review();
          cursor='apply';
          break;
        case 'apply':
          permit(applyPick,planning?'plan':'agent',session);
          fail(prepared && !run.watch.started,'Предпросмотр устарел.');
          event('apply','start');
          turn.trace=engine.trace();
          turn.outcome={message:'Начата запись на доску «'+target.name+'». Проверьте доску перед повтором. Подтверждение недействительно.'};
          lock(true);
          result=await prepared.apply();
          guard();
          fail(run.watch.verified && run.watch.saved,'Результат не подтверждён.');
          turn.applied=true;
          event('verified','ok');
          cursor='receipt';
          break;
        case 'receipt':return end('done','',result.href);
        default:throw Error('Неизвестный шаг поручения.');
      }
    }
  }
  function answer(text){
    if(closed || running)return false;
    if(planning && !paused && cursor==='review' && /^переда(?:й|ть) (?:это |план |набор )?агенту[.!]?$/iu.test(text)){
      handoff();return true;
    }
    if(/^отмен(?:а|ить|и)[.!]?$/iu.test(text)){cancel();return true;}
    if(paused && /^продолж(?:ить|и|ай)[.!]?$/iu.test(text)){resume();return true;}
    if(cursor==='missing'){
      if(!pick.supplement(text))return false;
      cursor='plan';
      perform(advance);
      return true;
    }
    if(!paused && cursor!=='question' && !(cursor==='review' && /остав|сократ|уменьш/iu.test(text)))return false;
    if(!run.set.cards.length || run.watch.started){
      checkpoint('Это действие уже нельзя исправить. Продолжите или отмените поручение.');
      return true;
    }
    const hold=paused;
    paused=false;
    perform(async()=>{
      const next=await pick.refine(text);
      guard();
      if(next==='cancel')return cancel();
      if(next==='unsupported')return checkpoint('Здесь можно оставить первые задания. Для других условий начните новое поручение.');
      if(next==='preview')prepared=null;
      cursor=next;
      if(hold || paused)return checkpoint();
      await advance();
    });
    return true;
  }
  return {cancel,answer,start:()=>perform(advance)};
}
