import {rememberPick,renderPicks} from './selection.js?v=stage2';
import {execution,fail} from './harness.js?v=stage2';
import {picking} from './harness-pick.js?v=semantic1';
import {approvalLevel,canAutoApply} from './approvals.js?v=93';
import {node,historyLine,planView,tasks} from './home-progress.js?v=80';
const applyPick={name:'platform_action',args:{kind:'board_from_pick'}};

export function startHarness({session,sessionId,thread,turn,output,workspace,scopeCheck,target,bindTarget,lock,finish,transfer}){
  let w,closed=false,running=false,revision=0,prepared;
  let planning=turn.mode==='plan';
  const engine=execution({session,sessionId,thread,request:turn.text||turn.question,effort:turn.effort,variant:turn.variant,check(){
    scopeCheck();
    fail(!closed && approvalLevel(session)>=turn.approval,'Изменились разрешения. Начните заново.');
    fail(session.info.authorCards===true && session.info.model===run.model,'Модель или доступ изменились.');
    if(run.watch && !run.watch.started)w.unchanged(target,run.watch.stamp);
  }});
  const {run,guard,event}=engine;
  run.target={...target};
  const pick=picking(engine);
  const pane=node('div','','home-agent-preview');
  let line,withdraw,questionText='';
  const body=node('div','','run-plan'),actions=node('div','','home-agent-buttons');
  pane.append(body,actions);
  output.replaceChildren(pane);
  function show(message,note='',state='current'){
    // WebKit успевает ограничить прокрутку по временной высоте пустого плана.
    const log=output.closest('#dialogLog');
    if(log && line?.closest('details').open && log.scrollHeight-log.scrollTop-log.clientHeight>28){
      const offset=log.scrollTop;
      queueMicrotask(()=>{if(log.contains(output))log.scrollTop=offset;});
    }
    if(cursor!=='apply')withdraw?.();
    revision++;
    turn.trace=engine.trace();
    line=historyLine(output,turn.trace,message);
    planView(body,{run,cursor,planning,prepared,state,note,rows:pick.detail()});
    if(actions.contains(document.activeElement))line.parentElement.focus({preventScroll:true});
    actions.replaceChildren();
    if(cursor==='review' && prepared && state==='wait' && !run.watch.started){
      rememberPick(turn,run.set.cards,run.number,target,questionText);
      questionText='';
    }
    const change=revision;
    renderPicks(output,turn,{actions,...(cursor==='review' && state==='wait' && {
      replace:index=>{if(revision===change)answer('Замени задание '+(index+1));},
      suggest:text=>{if(revision===change)answer(text);},available:pick.available()
    })});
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
    withdraw?.();
    if(turn.selection && status!=='done')turn.selection.cancelled=true;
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
        if(run.watch?.started)end('uncertain',reason,error.outcome?.href||result?.href||'boards.html#board='+encodeURIComponent(target.id));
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
      show('Ход работы',auto?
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
    withdraw=prepared.notify?.(actions,cancel);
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
          target=await bindTarget(w,engine.signal);
          run.target={...target};
          guard();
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
          fail(prepared && !run.watch.started,'Предпросмотр устарел.');
          result=await engine.apply(applyPick,planning?'plan':'agent',prepared,{
            started:()=>run.watch.started,
            onStart(){
              turn.trace=engine.trace();
              turn.outcome={message:'Начата запись на доску «'+target.name+'». Проверьте доску перед повтором. Подтверждение недействительно.'};
              lock(true);
            },
            result(value){
              fail(run.watch.verified && run.watch.saved,'Результат не подтверждён.');
              return value;
            }
          });
          turn.applied=true;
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
    if(cursor==='review' && !paused && prepared && !run.watch.started){
      const command=text.trim().toLowerCase().replace(/[.!]$/u,'');
      const replace=command.match(/^(?:замени|заменить|обнови|обновить) (?:задание )?(?:№\s*)?(\d+|первое|второе|третье|четвёртое|пятое)(?: задание)?$/u);
      const restore=pick.available()>run.count && ['верни','вернуть'].some(word=>command===word+' '+tasks(pick.available()));
      const discuss=/^(разбери|разобрать|объясни|поясни|почему|как |како|зачем|подскажи|расскажи|реши |что )/iu.test(command) ||
        output.closest('.pick-space.pick-open') && !/остав|сократ|уменьш|фипи|доск/iu.test(command);
      if(replace || restore || discuss){
        perform(async()=>{
          if(discuss && !replace && !restore){
            const index=['первое','второе','третье','четвёртое','пятое'].indexOf(command.split(' ')[1]);
            const solution=/^раз(бери|обрать) /u.test(command) && run.set.cards[index]?.solution;
            const details=pick.detail();
            const prompts=run.set.cards.map((row,i)=>[details[i].text,...(row.options||[]).map(o=>o.text)].join('\n'));
            const reply=solution || await engine.discuss(text,prompts);
            guard();
            rememberPick(turn,run.set.cards,run.number,target,text);
            turn.selection.versions.at(-1).answer=reply;
            if(paused)return checkpoint();
            return review();
          }
          if(replace){
            const i=Number(replace[1]) || ['','первое','второе','третье','четвёртое','пятое'].indexOf(replace[1]);
            if(!run.set.cards[i-1] || !await pick.replace(w,i-1))
              return checkpoint('Другого задания не нашлось. Состав сохранён.');
          }else pick.restore();
          guard();
          prepared=null;
          cursor='preview';
          questionText=text;
          await advance();
        });
        return true;
      }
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
      if(next==='preview'){prepared=null;questionText=text;}
      cursor=next;
      if(hold || paused)return checkpoint();
      await advance();
    });
    return true;
  }
  return {cancel,answer,start:()=>perform(advance)};
}
