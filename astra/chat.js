import {caption,pageInfo} from './page.js';
import {assistantName,addConnectionMenu} from './menu.js';
import {worksheet,preview} from './worksheet.js';
import {ask,numberedEdit} from './agent.js';
import {plan,inspect,attach,liveLesson,lessonKey,screenBoardId} from './board.js';

const node=(tag,cls='',text='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
};
const button=(text,action,cls='mai-action',label=text)=>{
  const el=node('button',cls,text);
  el.type='button';el.title=label;el.setAttribute('aria-label',label);
  el.onclick=e=>{if(e.isTrusted)action();};
  return el;
};

export function mount(session) {
  const workspace=session.workspace!==false;
  const journal=workspace && session.info.journal!==false;
  let style;
  if(!document.getElementById('mai-style')){
    style=node('link');
    style.rel='stylesheet';style.href=new URL('./chat.css',import.meta.url);
    document.head.append(style);
  }
  const screenId=()=>workspace?screenBoardId():null;
  const root=node('div');
  root.setAttribute('data-ts-nomirror','');
  root.id='mai-chat';
  // Только постоянная разметка панели. Ни слова модели, ни данные задания сюда не подставляются.
  root.innerHTML=`
    <aside id="mai-panel" aria-label="${assistantName}">
      <header class="mai-head">
        <div id="mai-model"><strong class="mai-model-title">${assistantName}</strong><span class="mai-model-state" role="status">Локально · Qwen4</span><span class="mai-context"></span></div>
        <button class="mai-icon" id="mai-new" title="Новый чат" aria-label="Новый чат">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
        </button>
        <button class="mai-icon" id="mai-history" title="История чатов" aria-label="История чатов" aria-controls="mai-archive" aria-expanded="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v5h5M3.6 9a9 9 0 1 1 .3 7M12 7v5l3 2"/></svg>
        </button>
        <button class="mai-icon" id="mai-opts" aria-label="Настройки">⚙</button>
        <button class="mai-icon" id="mai-hide" aria-label="Свернуть">×</button>
      </header>
      <section class="mai-settings" hidden>
        <strong>Оформление окна</strong>
        <div class="mai-row"><button data-tone="tone">Тонированное</button><button data-tone="clear">Прозрачное</button></div>
        <label class="mai-row">Прозрачность<input id="mai-trans" type="range" min="0" max="90"></label>
        <label class="mai-row">Матовость<input id="mai-blur" type="range" min="0" max="42"></label>
        <span class="mai-note">История и ключи этого диалога остаются на вашем Mac. Отключение не меняет материалы на доске.</span>
        <button class="mai-action" id="mai-attach">Работать на открытой доске</button>
        <span class="mai-note">При ручной смене доски новый диалог доступен до отключения AI или смены урока. Можно скачать журнал.</span>
        <button class="mai-action" id="mai-inspect">Сверить сохранение доски</button>
        <button class="mai-action" id="mai-export">Скачать журнал и ключи</button>
        <button class="mai-danger" id="mai-off">Отключить ${assistantName}</button>
      </section>
      <section id="mai-archive" hidden aria-label="История чатов">
        <div class="mai-row"><h2>История чатов</h2><button id="mai-back">К чату</button></div>
        <p class="mai-note"></p><div id="mai-list"></div>
      </section>
      <div id="mai-messages"><div class="mai-greeting"><h2>Что подготовить?</h2>
      <p class="mai-note">В режиме «Агент» можно создать личную доску, собрать варианты и листы по типам, подобрать линейные уравнения или сделать карточку на умножение одночленов. Перед записью вы увидите состав.</p></div></div>
      <div id="mai-status" role="status"></div>
      <div id="mai-footer"><div class="mai-compose">
        <textarea id="mai-prompt" aria-label="Сообщение для ${assistantName}" rows="3" maxlength="4500" placeholder="Напишите сообщение…"></textarea>
        <div class="mai-compose-tools mai-row">
          <select id="mai-mode" aria-label="Режим"><option value="chat">Чат</option><option value="agent">Агент</option></select>
          <span class="mai-note">Только на этом Mac</span>
          <button id="mai-send" class="mai-primary" aria-label="Отправить">↑</button>
        </div>
      </div></div>
    </aside>`;
  const q=selector=>root.querySelector(selector);
  const feed=q('#mai-messages'),editor=q('#mai-prompt'),status=q('#mai-status'),panel=q('#mai-panel');
  const settings=q('.mai-settings');
  const connections=session.connections||addConnectionMenu(session,()=>toggle(true),liveLesson);
  session.show=()=>toggle(true);
  if(!workspace){
    q('#mai-mode').remove();
    q('#mai-attach').hidden=q('#mai-inspect').hidden=true;
    q('#mai-attach').nextElementSibling.hidden=true;
    q('.mai-greeting h2').textContent='Чем помочь?';
    q('.mai-greeting .mai-note').textContent='Можно обсудить текущую страницу или попросить объяснить задание. Для изменений на доске откройте AI на самой доске.';
  }
  const greeting=q('.mai-greeting').cloneNode(true);
  const archive=q('#mai-archive'),list=q('#mai-list'),clock=q('#mai-history');
  function showContext(){
    const label=q('.mai-context');
    const text=caption();
    if(label.textContent!==text)label.textContent=label.title=text;
  }
  let busy=false;
  const blank=()=>({board:null,next:0,turns:[],remember:()=>{},temporary:liveLesson()});
  let context=blank();
  let original=context;
  q('#mai-attach').onclick=async e=>{
    if(!e.isTrusted || busy)return;
    lock(true,'Проверяю открытую доску…');
    try {
      const board=await attach(session);
      syncScope();
      if(context.board?.id!==board.id || context.board.name!==board.name){
        dismiss();delete context.intent;
        context=original?.board?.id===board.id && original.board.name===board.name ? original : {board,temporary:true,next:0,turns:[],remember:()=>{}};
        feed.replaceChildren();
        restoreHistory();
      }
      settings.hidden=true;
      lock(false,'Выбрана доска «'+board.name+'». До подтверждения задания видны только вам.');
    } catch(e){lock(false,e.message);}
  };
  const pref='mathh:astra:glass:'+session.key;
  let tone='tone';
  const trans=q('#mai-trans'),blur=q('#mai-blur');
  let cfg;
  try {cfg=JSON.parse(localStorage.getItem(pref));} catch {}
  trans.value=cfg?.trans??14;blur.value=cfg?.blur??22;
  function glass(choice) {
    tone=connections.panel.dataset.glass=root.dataset.glass=choice==='clear'?'clear':'tone';
    root.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tone===tone)));
    for(const layer of [root,connections.panel]){
      layer.style.setProperty('--mai-opacity',100-Number(trans.value)+'%');
      layer.style.setProperty('--mai-blur',blur.value+'px');
    }
    blur.closest('label').hidden=tone!=='clear';
    try {localStorage.setItem(pref,JSON.stringify({tone,trans:trans.value,blur:blur.value}));} catch {}
  }
  glass(cfg?.tone);
  root.querySelectorAll('[data-tone]').forEach(b=>b.onclick=()=>glass(b.dataset.tone));
  trans.oninput=blur.oninput=()=>glass(tone);
  let scopeTimer;
  function toggle(value) {
    panel.hidden=!value;
    monitor();
    if (value){syncScope();showContext();checkIdle();(archive.hidden?editor:q('#mai-back')).focus({preventScroll:true});}
  }
  q('#mai-hide').onclick=()=>{toggle(false);document.querySelector('#lgMenuToggle,.trainer-tools-toggle,#mai-tools>button')?.focus({preventScroll:true});};
  q('#mai-opts').onclick=()=>{
    closeHistory();
    q('.mai-settings .mai-note').textContent=canArchive() && !context.temporary?
      'История и ключи этого диалога остаются на вашем Mac. Отключение не меняет материалы на доске.':
      'Диалог доступен до отключения AI или смены урока и доски. Вы можете скачать его на Mac.';
    settings.hidden=!settings.hidden;
  };
  q('#mai-off').onclick=session.close;
  q('#mai-inspect').onclick=async()=>{
    if (busy) return;
    lock(true,'Сверяю состав с журналом…');
    try {
      const result=await inspect(session,context);
      context.comparison={...result,at:new Date().toISOString()};
      await record();
      lock(false,'Объекты из журнала совпадают · '+result.count+'. '+(result.cloud?'Личный доступ и чтение из облака подтверждены.':'Пока только в браузере.'));
    } catch (e) {lock(false,e.message);}
  };
  q('#mai-export').onclick=async()=>{
    await session.check();
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(context,null,2)],{type:'application/json'}));
    a.download=assistantName+' — журнал и ключи.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !panel.hidden && !archive.hidden){
      e.preventDefault();e.stopPropagation();closeHistory();clock.focus();return;
    }
    if(e.altKey && e.code==='KeyI'){e.preventDefault();connections.close();toggle(panel.hidden);}
  },{signal:session.signal,capture:true});
  document.body.append(root);
  // Одна проверка у границы простоя. Закрытая вкладка не опрашивает Mac,
  // а сама проверка никогда не запускает модель.
  let idleTimer,idleAt=Infinity,revision=0;
  const state=q('.mai-model-state');
  session.onMemory=info=>{
    revision++;
    clearTimeout(idleTimer);
    idleAt=Infinity;
    state.dataset.error=String(info.memory==='error');
    state.textContent=({loaded:'Qwen4 · в памяти',sleep:'Qwen4 · спит',loading:'Загружаю Qwen4…',
      error:'Qwen4 · нет связи'})[info.memory] || (info.ready?'Локально · Qwen4':'Qwen выключена · доступна доска');
    state.title=info.memory==='sleep'?'Модель загрузится при отправке сообщения.':
      info.memory==='loaded'?'Через 90 минут без сообщений Qwen4 освободит память Mac.':state.textContent;
    if(info.memory==='loaded' && info.idleLeft>0){
      const delay=(info.idleLeft+2)*1000;
      idleAt=Date.now()+delay;
      idleTimer=setTimeout(checkIdle,delay);
    }
  };
  async function checkIdle(){
    if(panel.hidden || document.hidden || Date.now()<idleAt || busy)return;
    const before=revision;
    idleAt=Infinity;
    try{
      const info=await session.post('check');
      if(before===revision && !session.signal.aborted)session.onMemory(info);
    }catch{if(before===revision)session.onMemory({memory:'error'});}
  }
  session.onMemory(session.info);
  document.addEventListener('visibilitychange',checkIdle,{signal:session.signal});
  function lock(value,message=''){
    busy=value;
    clock.disabled=q('#mai-new').disabled=busy;
    editor.disabled=q('#mai-send').disabled=busy || !session.info.ready;
    if(workspace)q('#mai-mode').disabled=editor.disabled;
    status.textContent=message;
    if(!busy)checkIdle();
  }
  const end=()=>{feed.scrollTop=feed.scrollHeight;};
  function solution(text) {
    const p=node('p');
    for (const part of (text||'').split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g)) {
      if (!part.startsWith('$') || !part.endsWith('$')) {p.append(part);continue;}
      const span=node('span','mai-formula');
      katex.render(part.replace(/^\$+|\$+$/g,''),span,{throwOnError:false,trust:false,output:'html'});
      p.append(span);
    }
    return p;
  }
  function showPages(box,turn) {
    const pages=turn.pages||[];
    if (!pages.length) return;
    const nav=node('details','mai-detail');
    nav.append(node('summary','','Перейти к листу'));
    const links=node('div','mai-nav');
    for (const p of pages) links.append(button('('+p.col+', '+p.row+')  '+p.title,()=>{
      session.guard();
      if (!boardActive || getCurrentBoard()?.id!==context.board.id) {status.textContent='Откройте доску этого диалога.';return;}
      toggle(false);
      const zoom=2;
      if (typeof followTaskView==='function') followTaskView(p.x-85/zoom,p.y-110/zoom,zoom);
      else setZoom(zoom,p.x,p.y,85,110);
    }));
    nav.append(links);box.append(nav);
    if(turn.call?.name==='worksheet'){
      const key=node('details','mai-detail');
      key.append(node('summary','','Уравнения и ключ преподавателя'));
      for(const row of pages.flatMap(p=>p.items))key.append(node('p','','№'+row.number+'   '+row.prompt+'\n'+row.source+' · x = '+String(row.answer).replace('.',',').replace('-','−')));
      box.append(key);
    }
    if (turn.call?.name!=='exam_set') return;
    for(const exam of turn.call.args.exams) {
      const key=node('details','mai-detail');
      const items=pages.filter(p=>p.exam===exam).flatMap(p=>p.items);
      key.append(node('summary','','Ключ преподавателя · '+(exam==='oge'?'ОГЭ':'ЕГЭ база')));
      for(const row of items) {
        const d=node('details','mai-detail');
        d.append(node('summary','','№'+row.number+'   '+row.answer),node('p','mai-note',row.source),
          solution(row.solution),node('p','mai-note',row.criteria||''));
        key.append(d);
      }
      box.append(key);
    }
  }
  function message(turn) {
    q('.mai-greeting')?.remove();
    const user=node('div','mai-user'),assistant=node('div','mai-assistant');
    user.append(node('div','mai-body',turn.text));
    assistant.append(node('div','mai-author',assistantName+' · Qwen4'),node('div','mai-body',turn.answer));
    feed.append(user,assistant);end();
    return assistant;
  }
  // Личный журнал принадлежит только основной вкладке досок. Вторая
  // вкладка, тренажёр и урок не получают даже заголовков из него.
  const canArchive=()=>journal && session.info.history===true && !liveLesson() && lesson===lessonKey();
  const local=new Map();
  function snapshot(){
    if(!context.turns.length || lesson!==lessonKey())return;
    context.dialogId??=crypto.randomUUID().replaceAll('-','');
    const id=context.dialogId;
    local.set(id,{id,dialog:JSON.parse(JSON.stringify(context)),at:Date.now(),
      title:context.turns[0].text.slice(0,100),board:context.board?.name});
  }
  async function record(){
    if(lesson!==lessonKey() || screen!==screenId())return;
    snapshot();
    if(!canArchive() || context.temporary || !context.dialogId)return;
    if(screen && context.board?.id!==screen)return;
    if(context.board && context.intent?.target && context.intent.target.id!==context.board.id)return;
    const id=context.dialogId,copy=local.get(id);
    await session.post('journal',{dialogId:id,dialog:copy.dialog});
    if(local.get(id)===copy)local.delete(id);
  }
  function failure(box,turn,error) {
    turn.error=error.message;
    box.append(node('p','mai-chaterror',error.message));
    lock(false);end();
    record().catch(()=>{status.textContent='Журнал не сохранён. Проверьте доску перед повтором.';});
  }
  // Никакая старая кнопка (включая «Подтвердить») не должна сработать
  // после уточнения. Само поручение живёт отдельно от DOM предпросмотра.
  let pending=null,lesson=lessonKey(),screen=screenId();
  function dismiss(){
    pending?.();
    pending=null;
  }
  function cancel(){
    if(busy)return;
    dismiss();
    const last=context.turns.at(-1);
    if(last && !last.applied)last.cancelled=true;
    delete context.intent;
    context.historyStart=context.turns.length;
    lock(false,'Отменено. На доске ничего не изменилось.');
    record().catch(()=>{status.textContent='Не удалось обновить журнал.';});
  }
  function syncScope(){
    const current=screenId(),key=lessonKey();
    if(lesson===key && screen===current)return;
    const changed=lesson!==key;
    screen=current;lesson=key;
    closeHistory();
    local.clear();
    if(!changed && current===context.board?.id)return;
    dismiss();delete context.intent;
    if(changed)original=null;
    context=!changed && original?.board?.id===current?original:blank();
    editor.value='';
    feed.replaceChildren();
    restoreHistory();
    status.textContent=changed?'Начат новый диалог для этого урока.':'Доска изменилась. Открыт отдельный диалог.';
  }
  // При смене задания обновляем только подпись.
  // Содержимое условия читаем один раз при отправке сообщения.
  const changed=()=>{
    if(!busy)syncScope();
    if(!panel.hidden)showContext();
  };
  // Смена кода ведущей вкладки не всегда вызывает событие. Пока панель
  // видна, сверяем только локальные идентификаторы, без сети и без Qwen.
  function monitor(){
    clearInterval(scopeTimer);
    if(workspace && !panel.hidden && !document.hidden)
      scopeTimer=setInterval(()=>{if(!busy)syncScope();},1000);
  }
  document.addEventListener('visibilitychange',monitor,{signal:session.signal});
  monitor();
  const dispose=window.StudentMemory?.onChange?.(changed);
  const watch=new MutationObserver(changed);
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  const title=document.querySelector('title');
  if(title)watch.observe(title,{childList:true,characterData:true,subtree:true});
  for(const el of document.querySelectorAll('#taskTitle,#taskNum,#modeTitle,#taskArea,#screenList,#screenBoard,#scrList,#scrEdit,#scrBuild,#scrResults,.subj-bar')){
    watch.observe(el,{childList:true,attributes:true,attributeFilter:['hidden','class','style']});
  }
  for(const event of ['hashchange','popstate','focus'])window.addEventListener(event,changed,{signal:session.signal});
  async function send(choice){
    if (busy || !session.info.ready) return;
    syncScope();
    const resume=choice==='resume';
    const text=resume?'Вернуться к черновику':choice?'Доска '+choice:editor.value.trim();
    if(!text)return;
    const agent=workspace && (!!choice || q('#mai-mode').value==='agent');
    if(agent && (pending || context.intent) && /^(?:отмена|отмени(?: всё| все| поручение| черновик)?|стоп|не надо)[.! ]*$/iu.test(text)){
      editor.value='';cancel();return;
    }
    const start=performance.now(), elapsed=()=>Math.round(performance.now()-start);
    const turn={text,agent,started:new Date().toISOString(),requests:0,corrections:0,firstText:null,action:null};
    const box=message(turn),reply=box.querySelector('.mai-body');
    const write=s=>{turn.firstText??=elapsed();reply.textContent=s;end();};
    const history=context.turns.slice(context.historyStart||0);
    const currentLesson=lesson,from=screen;
    const check=()=>{
      session.guard();
      if(currentLesson!==lessonKey() || from!==screenId())throw Error('Доска или урок изменились. Запросите новый предпросмотр.');
    };
    context.turns.push(turn);
    lock(true,'Проверяю подключение…');editor.value='';settings.hidden=true;
    try {
      await session.verify();
      check();
      showContext();
      if((agent || canArchive()) && from && !context.board && session.workspace){
        // В контекст поручения попадает только проверенная личная доска.
        // Поиск другой доски остаётся доступен из режима просмотра.
        try{const b=await attach(session);check();context.board=b;context.temporary=!canArchive();}
        catch{check();}
      }
      status.textContent='Qwen отвечает…';
      const previous=context.intent;
      const edit=agent && numberedEdit(previous,text);
      let result;
      if(edit){
        result=edit;
      }else if(resume && previous){
        result={call:{name:'worksheet',args:{change:{}}}};
      }else if(choice && previous?.choices?.[choice-1]){
        result={call:{name:'worksheet',args:{change:{choice}}}};
      }else{
        turn.requests++;
        const here=pageInfo(true);
        result=await ask(session,context,history,text,agent,write,agent?previous:null,here);
      }
      check();
      Object.assign(turn,result);
      if (!result.call) {
        turn.total=elapsed();
        if(agent && turn.question && !pending){
          const stop=button('Отмена',cancel);
          box.append(stop);pending=()=>stop.remove();
        }
        await record();lock(false);return;
      }
      dismiss();
      turn.action=elapsed();
      write('Готовлю предпросмотр…');
      const progress=title=>{check();status.textContent=title;};
      progress('Проверяю материалы…');
      let prepared,proposal;
      if(result.call.name==='worksheet'){
        proposal=await worksheet(session,context,result.call.args,previous,text,progress);
        check();
        const draft=context.intent=proposal.draft;
        if(draft.question){
          turn.answer=draft.question;
          turn.question=true;
          write(turn.answer);
          const controls=node('div','mai-actions');
          draft.choices?.forEach((c,i)=>controls.append(button((i+1)+'. '+c.label,()=>send(i+1))));
          controls.append(button('Отмена',cancel));
          box.append(controls);pending=()=>controls.remove();
          turn.total=elapsed();await record();lock(false);end();return;
        }
        prepared=proposal.prepared;
        turn.answer='Проверены условия, ответы и поля ввода.';
        write(turn.answer);
      }else{
        delete context.intent;
        prepared=await plan(session,context,result.call,progress);
        check();
        write('Проверьте состав перед добавлением.');
      }
      const pane=node('div','mai-preview');
      turn.preview=prepared.summary||prepared.preview;
      if(proposal)pane.append(preview(proposal.draft));
      if(prepared.preview instanceof Node)pane.append(prepared.preview);
      const description=node('div','mai-pre',turn.preview);
      pane.append(description);
      const actions=node('div','mai-actions');
      const draft=result.call.name!=='new_board';
      const visibility=node('p','mai-note','Черновик виден только вам. На доске его пока нет.');
      if(draft)pane.prepend(visibility);
      box.append(pane,actions);
      function invalidate(){
        actions.remove();pane.remove();
        if(!turn.applied)reply.textContent='Черновик снят с подтверждения.';
      }
      function enterDestination(){
        if(!proposal || context===proposal.destination)return;
        // Запрос из списка после проверки адресата остаётся тем же диалогом.
        // При переходе между двумя досками не переносим чужие ключи.
        if(!context.board && !from && canArchive()){
          proposal.destination.dialogId=context.dialogId;
          proposal.destination.temporary=false;
          proposal.destination.turns=context.turns.slice(0,-1);
        }
        delete context.intent;
        context=proposal.destination;
        context.intent=proposal.draft;
        context.turns.push(turn);
        feed.replaceChildren(box.previousElementSibling,box);
      }
      const apply=async()=>{
        if (busy || pending!==invalidate) return;
        pending=null;actions.remove();visibility.remove();
        turn.wait=elapsed()-turn.ready;
        lock(true,'Сохраняю…');
        try {
          await session.verify();
          if(currentLesson!==lessonKey() || screen!==screenId())throw Error('Урок изменился. Запросите новый предпросмотр.');
          context.remember=()=>{
            turn.pages=prepared.pages;turn.set=prepared.set;turn.signatures=prepared.signatures;
            turn.applied=true;
            delete context.intent;
          };
          turn.result=await prepared.apply();
          screen=screenId();
          turn.total=elapsed();
          await record();
          box.append(node('div','mai-outcome',turn.result));
          showPages(box,turn);lock(false);end();
        } catch(e){
          if(!e.replacement){failure(box,turn,e);return;}
          prepared=e.replacement;
          description.textContent=turn.preview=prepared.summary;
          pane.prepend(visibility);box.append(actions);
          review();lock(false,e.message);end();
        } finally {context.remember=()=>{};}
      };
      const confirm=()=>{if(!busy && pending===invalidate)actions.replaceChildren(
        button('Подтвердить',apply,'mai-primary mai-confirm'),button('Отмена',cancel));};
      const activate=async()=>{
        if(busy || pending!==invalidate)return;
        lock(true,'Проверяю место на доске…');
        try{
          prepared=await prepared.activate();
          screen=screenId();
          enterDestination();
          description.textContent=turn.preview=prepared.summary;
          review();await record();lock(false,'Проверьте размещение.');end();
        }catch(e){dismiss();failure(box,turn,e);}
      };
      function review(){
        pending=invalidate;
        const label=prepared.activate?'Открыть «'+proposal.draft.board+'»':
          draft?(liveLesson()?'Показать ученику':'Добавить на доску'):'Применить';
        actions.replaceChildren(button(label,prepared.activate?activate:confirm,'mai-primary mai-apply'),button('Отмена',cancel));
        if(draft)actions.append(button('Оставить в черновике',()=>toggle(false)));
      }
      if(!prepared.activate)enterDestination();
      review();
      turn.ready=elapsed();
      await record();
      lock(false,proposal?'Можно изменить черновик сообщением.':'Проверьте перед добавлением.');end();
    } catch(e){failure(box,turn,e);}
  }
  editor.onkeydown=e=>{
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing){e.preventDefault();send();}
  };
  q('#mai-send').onclick=()=>send();
  // Открытие окна никогда не читает прежний разговор. Выбор из истории
  // восстанавливает переписку, но не кнопки подтверждения старого снимка.
  let pageRequest=0;
  function closeHistory(){
    pageRequest++;
    archive.hidden=true;
    clock.setAttribute('aria-expanded','false');
    list.replaceChildren();
  }
  function switchChat(dialog){
    dismiss();
    closeHistory();
    settings.hidden=true;
    original=context=dialog;
    editor.value='';
    feed.replaceChildren(greeting.cloneNode(true));
    if(workspace && context.turns.length)q('#mai-mode').value=context.turns.at(-1).agent?'agent':'chat';
    restoreHistory();
    lock(false);
    editor.focus({preventScroll:true});
  }
  async function readArchive(run){
    const request=++pageRequest;
    const current=()=>request===pageRequest && !session.signal.aborted && lesson===lessonKey() && screen===screenId();
    list.inert=true;
    try{
      await session.check();
      if(current())await run(current);
    }catch(e){
      if(current())archive.querySelector('.mai-note').textContent=e.message;
    }finally{
      if(current())list.inert=false;
    }
  }
  function resume(item){
    readArchive(async current=>{
      const {dialog}=item.dialog?item:await session.post('resume',{dialogId:item.id});
      if(!current())return;
      if(!Array.isArray(dialog?.turns))throw Error('Диалог недоступен на этом Mac.');
      if(dialog.turns.some(t=>t.applied && t.set))await import('./monomials.js');
      session.guard();
      if(!current())return;
      const ref=dialog.board || dialog.intent?.target;
      if(ref){
        const b=workspace && boardByRef(ref.id);
        if(!b || b.name!==ref.name || b.trashedAt || b.cloudBoardId && b.cloudRole!=='owner')
          throw Error('Личная доска этого диалога больше не доступна.');
      }
      if(screen && (ref || !item.dialog) && screen!==ref?.id)
        throw Error('Откройте историю в списке досок или на доске этого диалога.');
      switchChat({...dialog,dialogId:item.id,remember:()=>{}});
    });
  }
  function historyPage(offset=0,more){
    readArchive(async current=>{
      const data=canArchive()?await session.post('history',{offset}):{items:[]};
      if(!current())return;
      more?.remove();
      const items=data.items.filter(row=>!local.has(row.id));
      if(!offset)items.push(...local.values());
      for(const row of items.sort((a,b)=>b.at-a.at)){
        const el=button('',()=>resume(row),'mai-history-row',row.title);
        el.disabled=!!row.unavailable;
        const date=row.at?new Date(row.at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}):'';
        el.append(node('span','',row.title),node('span','mai-note',[row.board,date,row.dialog?'Временно':''].filter(Boolean).join(' · ')));
        list.append(el);
      }
      if(data.more){
        const next=button('Показать ещё',()=>historyPage(offset+data.items.length,next));
        list.append(next);
      }
      if(!list.childElementCount)list.append(node('p','mai-note','Здесь появятся ваши диалоги.'));
    });
  }
  clock.onclick=e=>{
    if(!e.isTrusted || busy)return;
    syncScope();
    if(!archive.hidden){closeHistory();editor.focus();return;}
    settings.hidden=true;
    archive.hidden=false;
    clock.setAttribute('aria-expanded','true');
    archive.querySelector('.mai-note').textContent=canArchive()?'Диалоги на этом Mac':'Только для текущего подключения и урока.';
    q('#mai-back').focus({preventScroll:true});
    historyPage();
  };
  q('#mai-back').onclick=()=>{closeHistory();editor.focus();};
  q('#mai-new').onclick=e=>{
    if(!e.isTrusted || busy)return;
    syncScope();
    switchChat(blank());
  };
  lock(false);
  function restoreHistory(){
    for (const turn of context.turns) {
      const box=message(turn);
      if (turn.applied && turn.set) {
        box.append(AstraMonomials.preview(turn.set));
      }
      box.append(node('div','mai-outcome',turn.result||turn.error||''));
      if(turn.applied)showPages(box,turn);
    }
    // После перезапуска ни снимок, ни право записи из журнала не берём.
    // Явный возврат заново сверяет банк, доску, права и свободные листы.
    if(context.intent && session.info.ready){
      const controls=node('div','mai-actions');
      controls.append(button('Вернуться к черновику',()=>send('resume')),button('Отмена',cancel));
      feed.append(controls);pending=()=>controls.remove();
    }
    end();
  }
  showContext();
  return ()=>{clearTimeout(idleTimer);clearInterval(scopeTimer);watch.disconnect();dispose?.();dismiss();local.clear();if(!session.connections)connections.remove();root.remove();style?.remove();};
}
