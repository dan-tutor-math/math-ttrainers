import {execution,fail} from './harness.js?v=stage2';
import {quantity} from './harness-pick.js?v=stage2';
import {loadScript} from './home-actions.js?v=stage2';
import {node,historyLine} from './home-progress.js?v=80';
import {typeset} from './math.js';
import {approvalLevel,canAutoApply} from './approvals.js?v=stage2';
import {draftBlocks,evidenceTopics,lessonDate,lessonEvidence} from './lesson-prep-data.js';

const command=(kind,args={})=>({name:'platform_action',args:{kind,...args}});
const boardCall=command('board_from_pick');
const draftCall=command('lesson_draft_new');
// Первый проход использует типы, для которых оба редактора читают готовую карточку.
const supported=[6,7,8,9,10,14,19];
const range=/(?:последн[а-яё]*|прошл[а-яё]*)\s+(?:(тр[её][хм]|три|3|двум|двух|два|2|одному|одного|один|1)\s+)?(?:урок[а-яё]*|заняти[а-яё]*)/iu;
export function lessonPrepRequest(text){
  return range.test(text) &&
    /доск/iu.test(text) && /черновик[а-яё]*\s+(?:домаш|дз)/iu.test(text);
}
function specification(text){
  const found=range.exec(text);
  const person=found && text.slice(found.index+found[0].length).match(/^\s+(?:учени(?:ка|цы)\s+)?(?:[«"]([^»"]+)[»"]|([\p{Lu}][\p{L}-]*(?:\s+[\p{Lu}][\p{L}-]*){0,2}))/u);
  const count=quantity(text.match(/(?:^|\s)(?:двадцать\s+)?([а-яё]+|\d+)\s+(?:(?:разн|уникальн|проверенн)[а-яё]*\s+){0,3}задани(?:й|я|е)(?=[^\p{L}]|$)/iu)?.[0]||'');
  fail(person && count>=1 && count<=20,'Укажите имя ученика и количество заданий от 1 до 20.');
  fail(found[1] || /(?:урок[уе]?|заняти[еюи])$/iu.test(found[0]),'Укажите, сколько последних уроков разобрать: один, два или три.');
  const lessons=/^(?:тр|3)/iu.test(found[1]||'')?3:/^(?:дв|2)/iu.test(found[1]||'')?2:1;
  // Границы пилота явные: команды отправки и запреты на размещение требуют уточнения.
  const request=text.replace(/(?:ничего\s+(?:учени(?:ку|кам)\s+)?не\s+(?:отправляй|отправлять|назначай|выдавай)|без\s+(?:отправки|назначения|выдачи)|не\s+(?:отправляй|отправлять|назначай|выдавай)(?:\s+(?:ученику|никому|ничего))?)/giu,'');
  fail(!/отправ|назнач|выда(?:й|ть)|опублику|поделись|разошл|не\s+(?:добав|запис|сохраня|размещ|созда)/iu.test(request),
    'Уточните действие. Можно подготовить личную доску и черновик домашней без выдачи.');
  return {name:person[1]||person[2],literal:!!person[1],count,lessons,
    excludeSolved:/не\s+бери\s+реш[её]н|исключи\s+(?:уже\s+)?реш[её]н|без\s+(?:уже\s+)?реш[её]н/iu.test(text)};
}

async function pickCards(w,engine,topics,count,excluded){
  const rows=[],used=new Set();
  const groups=topics.filter(topic=>supported.includes(topic.number));
  const excludeCodes=[...excluded].filter(key=>key.startsWith('fipi:oge:')).map(key=>key.split(':').at(-1).toUpperCase());
  const search=async(topic,wanted)=>{
    engine.step();
    const number=topic.number;
    const type=topic.group.proto.id;
    const found=await engine.read(command('task_pick',{number,count:wanted,source:'fipi'}),'plan',
      ()=>w.catalog('',wanted,number,'fipi',{exclude:rows,excludeCodes,types:[type]}));
    fail(Array.isArray(found) && found.length<=wanted,'Каталог вернул неверное количество заданий.');
    for(const card of found){
      fail(topic.group.proto.fipi.includes(card.fipi) && card.catalogue?.page==='oge'+number &&
        card.catalogue.type===type && card.id==='oge'+number+'-'+card.fipi && card.kind!=='manual' &&
        card.blocks?.length && card.answer!=null,'Источник, тип или ключ задания не подтверждён.');
      const signature=JSON.stringify([card.blocks,card.options?.map(option=>option.text).sort()]);
      if(used.has(card.id) || used.has(signature) || excluded.has('fipi:oge:'+card.fipi.toLowerCase()))continue;
      used.add(card.id);
      used.add(signature);
      rows.push(card);
    }
  };
  // Первый проход даёт задания по каждой подтверждённой теме. Остаток
  // добирается из тех же типов, если где-то закончились оригиналы.
  for(const [i,topic] of groups.entries()){
    if(rows.length===count)break;
    await search(topic,Math.ceil((count-rows.length)/(groups.length-i)));
  }
  for(const topic of groups){
    if(rows.length===count)break;
    await search(topic,count-rows.length);
  }
  return rows;
}

export function startLessonPrep({session,sessionId,thread,turn,output,workspace,scopeCheck,bindTarget,selectStudent,selectBoard,lock,finish,transfer}){
  const request=turn.text||turn.question;
  const model=session.info.model;
  let mode=turn.mode,busy=false,closed=false,stopped=false,pause=false,stage='preview';
  let board,boardPlan,draftPlan,draftResult,boardResult,w,watch,recheck,prepareBoard,taskSet,details='';
  const engine=execution({session,sessionId,thread,request,check(){
    scopeCheck();
    fail(approvalLevel(session)>=(turn.approval??0) && session.info.model===model &&
      session.info.authorCards===true,'Изменились права, модель или аккаунт.');
  }});
  const {guard,event,run}=engine;
  const pane=node('div','','home-agent-preview');
  const summary=node('p','','home-agent-summary');
  const actions=node('div','','home-agent-buttons');
  pane.append(summary,actions);
  output.replaceChildren(pane);

  function show(message,text=''){
    turn.trace=engine.trace();
    historyLine(output,turn.trace,message);
    summary.textContent=text;
    if(taskSet)taskSet.hidden=true;
    actions.replaceChildren();
  }
  function button(label,fn,primary=false){
    const el=node('button',label,primary?'primary':'');
    el.type='button';
    el.onclick=()=>{if(!closed && actions.contains(el))fn();};
    actions.append(el);
  }
  function end(status,message){
    if(closed)return;
    closed=true;
    window.removeEventListener('mathh:theme-profile',permissions);
    event(status,status==='done'?'ok':'stop');
    turn.trace=engine.trace();
    const links=[];
    const facts=[];
    if(boardResult){
      facts.push('Доска «'+board.name+'» · ФИПИ · сверено заданий: '+watch.ids.length+
        (Number.isInteger(watch.revision)?' · версия '+watch.revision:'')+'.');
      if(board.cloud && !watch.cloudCount)facts.push('Сохранение в облаке пока не подтверждено.');
      links.push({href:boardResult.href,label:'Открыть доску'});
    }else if(watch?.started && boardPlan?.href)links.push({href:boardPlan.href,label:'Проверить доску'});
    if(draftResult){
      facts.push(draftResult.message);
      links.push({href:draftResult.href,label:'Открыть черновик домашней'});
    }
    engine.stop();
    finish({message:[...facts,message].filter(Boolean).join(' '),links});
  }
  function checkWrite(){
    guard();
    fail(!stopped,'Поручение остановлено.');
  }
  function stop(message='Поручение отменено.'){
    stopped=true;
    if(busy && (watch?.started || draftPlan?.started())){
      show('Остановка после сверки',message);
    }else end('cancelled',message);
  }
  function permissions(){
    if(approvalLevel(session)<(turn.approval??0))stop('Изменились разрешения. Начните заново.');
  }
  window.addEventListener('mathh:theme-profile',permissions);
  async function perform(task){
    if(busy || closed)return;
    busy=true;
    lock(true);
    try { await engine.active(task); }
    catch(error){
      if(error.name==='AbortError' || stopped)end('cancelled',
        boardResult && !draftPlan?.started()?'Поручение остановлено до сохранения черновика.':'Поручение отменено.');
      else end(error.outcome?'uncertain':'failed',error.message+(boardResult && !draftResult?' Черновик домашней не подтверждён.':''));
    }
    finally{
      busy=false;
      if(!closed)lock(false);
    }
  }
  const canWrite=()=>[boardCall,draftCall].every(call=>canAutoApply(session,turn.approval,call));
  function review(){
    if(pause){
      show('Пауза',details);
      button('Продолжить',()=>{pause=false;review();},true);
    }else if(mode==='plan'){
      show('План · без записи',details);
      button('Передать агенту',()=>perform(async()=>{
        await recheck();
        checkWrite();
        transfer();
        mode='agent';
        event('handoff','ok','explicit');
        if(canWrite())await apply();else review();
      }),true);
    }else{
      show('Жду подтверждения',details);
      button('Подтвердить',()=>perform(apply),true);
    }
    taskSet.hidden=false;
    if(!pause){
      button('Сменить доску',()=>perform(async()=>{
        const chosen=await selectBoard(engine.signal);
        board=chosen.target;
        w=chosen.editor;
        await prepareBoard();
        review();
      }));
      button('Пауза',()=>{pause=true;event('paused','wait');review();});
    }
    button('Отменить',()=>stop());
  }

  async function apply(){
    engine.step();
    await recheck();
    checkWrite();
    stage='board';
    show('Сохраняю и сверяю доску…',details);
    button('Отменить',()=>stop());
    boardResult=await engine.apply(boardCall,mode,boardPlan,{started:()=>watch.started});
    if(stopped)return end('cancelled','Черновик домашней не сохранён.');
    await recheck(false);
    checkWrite();
    stage='draft';
    engine.step();
    show('Сохраняю и сверяю черновик домашней…',details);
    button('Отменить',()=>stop());
    draftResult=await engine.apply(draftCall,mode,draftPlan,{started:draftPlan.started});
    turn.applied=true;
    end(stopped?'cancelled':'done','Назначений и отправок не было.');
  }

  async function start(){
    engine.step();
    show('Читаю историю уроков…');
    button('Отменить',()=>stop());
    const spec=specification(request);
    await loadScript('task-key','TaskKey');
    const hw=await loadScript('lesson-homework','LessonHomework','stage2');
    const matching=await selectStudent(spec,engine.signal);
    checkWrite();
    const person=matching;
    const history=()=>engine.read(command('lesson_evidence',{student:person.id}),mode,()=>lessonEvidence(session,person,hw,spec.lessons));
    const evidence=await history();
    const {selected,byLesson}=evidence;
    const dates=selected.map((lesson,i)=>lessonDate(lesson)+' · событий попыток: '+byLesson[i].length).join('\n');
    if(selected.length!==spec.lessons || byLesson.some(events=>!events.length))
      return end('question','У «'+person.name+'» недостаточно истории. Запрошено уроков: '+spec.lessons+
        '. '+(dates||'Уроки не найдены.')+'\nУкажите доступное число последних уроков или темы для отдельного подбора.');
    const {topics,missing}=await evidenceTopics(hw,evidence);
    guard();
    const [lesson]=selected;
    if(lesson.ambiguous)
      return end('question','Нет однозначной привязки последнего урока '+lessonDate(lesson)+
        ' для открытия черновика. Уточните урок для домашней.');
    if(!topics.length)
      return end('question','В журнале нет зафиксированных затруднений, связанных с типами из каталога. Укажите темы для подбора.');
    const topicText=topics.map(t=>t.name+' · событий затруднений: '+t.events+' · уроков: '+t.lessons.size).join('\n');
    w=await workspace();
    show('Подбираю задания по истории…',topicText);
    button('Отменить',()=>stop());
    const rows=await pickCards(w,engine,topics,spec.count,spec.excludeSolved?evidence.solved:new Set());
    if(rows.length<spec.count)return end('question','Подобрано '+rows.length+' из '+spec.count+' проверяемых заданий. '+
      'Уточните количество или темы.\n'+topicText);
    const uncovered=topics.filter(t=>!rows.some(row=>row.catalogue.page===t.group.slug &&
      row.catalogue.type===t.group.proto.id));
    if(uncovered.length || missing)return end('question','Набрано '+rows.length+' заданий, но есть затруднения без проверяемой подборки. '+
      uncovered.map(t=>t.name).join(', ')+(missing?' Не сопоставлено ключей: '+missing+'.':'')+
      ' Уточните, по каким темам продолжить.');
    const blocks=await draftBlocks(hw,rows,topics,checkWrite);
    fail(blocks.every((block,i)=>block.tkey?.toUpperCase()==='FIPI:OGE:'+rows[i].fipi),'Коды для черновика не совпали с набором.');
    taskSet=node('details');
    const list=node('ol','','run-set');
    for(const row of rows){
      const item=node('li');
      const content=row.blocks.map(block=>block.value).join('\n');
      const options=(row.options||[]).map((option,i)=>(i+1)+'. '+option.text).join('\n');
      const key=[].concat(row.answer).join(', ');
      item.append(typeset(node('span'),[content,options,'Ответ · '+key].filter(Boolean).join('\n')),node('code',row.fipi));
      list.append(item);
    }
    taskSet.append(node('summary','Условия и ключи'),list);
    summary.after(taskSet);
    board=await bindTarget(w,engine.signal);
    fail(board?.kind==='board','Выберите личную доску.');
    const route=encodeURIComponent(hw.lessonId(lesson));
    const key=session.user+':'+route, href='works.html#/lesson/'+route;
    const existing=await hw.draft(key);
    checkWrite();
    fail(!existing?.workId,'По этому уроку уже сохранена работа по ссылке. Выберите другой урок для черновика.');
    fail(!existing?.editor?.variants?.some(variant=>variant.blocks.length),
      'По этому уроку уже есть черновик с заданиями. Откройте его в «Работах» перед заменой.');
    const version=existing?.version||0, creationId=existing?.creationId||crypto.randomUUID();
    const editor={title:'Домашняя по уроку · '+lessonDate(lesson),kind:'hw',cur:0,
      settings:{feedback:'each',attempts:2,view:'one',viewSwitch:true,pickFor:[person.id]},
      variants:[{id:null,code:null,num:1,blocks}]};
    let writingDraft=false;
    const readBack=async()=>{
      session.guard();
      const saved=await hw.draft(key);
      session.guard();
      if(saved?.version===version+1 && saved.creationId===creationId && !saved.workId &&
        JSON.stringify(saved.editor)===JSON.stringify(editor)){
        return {result:{message:'Черновик урока '+lessonDate(lesson)+' для «'+person.name+
          '» · сверено заданий: '+rows.length+' · версия '+saved.version+'.',href}};
      }
      return {message:'Проверьте черновик этого урока в «Работах».',href};
    };
    draftPlan={href,started:()=>writingDraft,reconcile:readBack,async apply(){
      const write=async()=>{
        checkWrite();
        writingDraft=true;
        await hw.writeDraft(key,version,{editor,creationId},checkWrite);
      };
      if(navigator.locks)await navigator.locks.request('lesson-homework:'+key,write);
      else await write();
      const state=await readBack();
      fail(state.result,state.message);
      return state.result;
    }};
    recheck=async(checkBoard=true)=>{
      await session.check();
      checkWrite();
      const [fresh,actual,stored]=await Promise.all([CabinetCloud.getStudent(person.id),history(),hw.draft(key)]);
      checkWrite();
      fail(fresh?.id===person.id && !fresh.archived_at && fresh.updated_at===person.updated_at &&
        fresh.name===person.name,'Карточка ученика или доступ к ней изменились. Начните заново.');
      fail(actual.stamp===evidence.stamp && (!spec.excludeSolved || rows.every(row=>!actual.solved.has('fipi:oge:'+row.fipi.toLowerCase()))),
        'История ученика изменилась. Подберите задания заново.');
      fail((stored?.version||0)===version && !stored?.workId,'Черновик изменён в другой вкладке. Откройте его снова.');
      if(checkBoard)w.unchanged(board,watch.stamp);
      else await boardPlan.reconcile();
    };
    prepareBoard=async()=>{
      engine.step();
      run.watch=watch=await w.inspect(board);
      watch.ids=rows.map(row=>row.id);
      details=['Ученик «'+person.name+'»',dates,topicText,
        'Личная доска «'+board.name+'»',
        'Черновик домашней по уроку '+lessonDate(lesson)+' · в этом браузере',
        'ФИПИ · '+rows.length+' заданий · '+rows.map(row=>row.fipi).join(', '),
        'В поручении разрешено сохранить доску и черновик.'].filter(Boolean).join('\n');
      show('Готовлю предпросмотр…',details);
      button('Отменить',()=>stop());
      boardPlan=await w.prepareBoard(run.id,board,{name:'picked_cards',args:{cards:rows,
        title:spec.lessons===1?'По итогам урока':spec.lessons===2?'По итогам двух уроков':'По итогам трёх уроков'}},
        '',message=>{if(!closed)summary.textContent=message+'\n'+details;},checkWrite,watch);
      checkWrite();
      fail(boardPlan.pages?.flatMap(page=>page.items).length===rows.length,
        'В выбранное место не помещается весь набор. Выберите другую доску.');
      const coords=boardPlan.pages.map(page=>'('+page.col+', '+page.row+')').join(', ');
      details+='\n'+(boardPlan.pages.length===1?'Лист доски ':'Листы доски ')+coords;
      event('preview','ok');
    };
    await prepareBoard();
    if(mode==='agent' && canWrite())await apply();else review();
  }
  return {cancel:stop,start:()=>perform(start),answer(text){
    if(closed || busy || stage!=='preview' || !boardPlan || pause || mode!=='plan' ||
      !/^переда(?:й|ть) (?:это |план )?агенту[.!]?$/iu.test(text.trim()))return false;
    actions.querySelector('.primary')?.click();
    return true;
  }};
}
