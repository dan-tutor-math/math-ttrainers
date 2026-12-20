import {mountPicks} from './selection.js?v=stage2';
import {messageQueue} from './queue.js';
import {typeset} from './math.js';
import {mountAppearance} from './appearance.js?v=side3';
import {floatingWindow} from './window.js';
import {caption,pageInfo} from './page.js';
import {assistantName,addConnectionMenu} from './menu.js?v=side3';
import {worksheet,preview} from './worksheet.js';
import {ask,numberedEdit} from './agent.js?v=semantic1';
import {approvalLevel,approvalSnapshot,addsBoardTasks,forbidsPlacement,requestsBoardPreview,canAutoApply,mountApproval} from './approvals.js?v=105';
import {mountWorkspace,boardReference,boardTitleMatches} from './home-workspace.js?v=semantic1';
import {choose as nemotronVariant,nemoChoices,picture} from './nemotron.js?v=105';
import {deepSeekLabels,deepSeekPaid,deepSeekImageTypes,mountDeepSeekMeter} from './deepseek.js?v=96';
import {bankRequest} from './harness-pick.js?v=semantic1';
import {lessonPrepRequest} from './home-lesson-prep.js?v=93';
import {plan,inspect,attach,liveLesson,lessonKey,screenBoardId,privateBoard} from './board.js?v=semantic1';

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
  const agentAvailable=session.info.cloud?session.info.authorCards===true:workspace || session.platform===true;
  const journal=workspace && session.info.journal!==false;
  let style;
  if(!document.getElementById('mai-style')){
    style=node('link');
    style.rel='stylesheet';style.href=new URL('./chat.css?v=101',import.meta.url);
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
        <div id="mai-model"><strong class="mai-model-title">${assistantName}</strong><span class="mai-context"></span></div>
        <button class="mai-icon" id="mai-new" title="Новый чат" aria-label="Новый чат">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
        </button>
        <button class="mai-icon" id="mai-history" title="История чатов" aria-label="История чатов" aria-controls="mai-archive" aria-expanded="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v5h5M3.6 9a9 9 0 1 1 .3 7M12 7v5l3 2"/></svg>
        </button>
        <button class="mai-icon" id="mai-detach" type="button" title="Открыть чат отдельно" aria-label="Открыть чат отдельно" hidden>↗</button>
        <button class="mai-icon" id="mai-opts" aria-label="Настройки" aria-expanded="false" aria-controls="mai-settings">⚙</button>
        <button class="mai-icon" id="mai-minimize" title="Свернуть" aria-label="Свернуть">−</button>
        <button class="mai-icon" id="mai-hide" title="Закрыть окно" aria-label="Закрыть окно">×</button>
      </header>
      <section class="mai-settings" id="mai-settings" hidden>
        <div class="mai-pref-head"><h2>Настройки ИИ</h2><button id="mai-pref-back" type="button">К чату</button></div>
        <div id="mai-appearance">
          <label class="mai-pref-scope">Оформление окна ИИ<select id="mai-scope" disabled>
            <option value="page">Как на странице</option><option value="own">Настроить окно ИИ</option>
          </select></label>
          <div data-group="chatStyle"></div>
          <label class="mai-pref-line">Размер текста<input id="mai-size" type="range" min="14" max="24" step="1" value="17"><output>17 px</output></label>
          <div id="mai-own" hidden>
            <div data-group="mode"></div><div data-group="accent"></div>
            <label class="mai-pref-line" hidden>Свой цвет<input type="color" id="mai-color" value="#5760ac"></label>
            <div data-group="background"></div><div data-group="fx"></div>
            <details id="mai-dark"><summary>Настройки тёмной темы</summary><div data-group="base"></div><div data-group="contrast"></div></details>
            <div data-group="tone"></div>
            <label class="mai-pref-line">Прозрачность<input id="mai-trans" type="range" min="0" max="90"><output></output></label>
            <label class="mai-pref-line">Матовость<input id="mai-blur" type="range" min="0" max="42"><output></output></label>
          </div>
          <p role="status" class="mai-pref-error" hidden></p>
        </div>
        <details id="mai-board-log"><summary>Доска и журнал</summary>
          <button class="mai-action" id="mai-attach">Работать на открытой доске</button>
          <span class="mai-note">Для другой личной доски будет открыт её диалог.</span>
          <button class="mai-action" id="mai-inspect">Сверить сохранение доски</button>
          <button class="mai-action" id="mai-export">Скачать журнал и ключи</button>
          <span class="mai-note" id="mai-log-note"></span>
        </details>
        <button class="mai-danger" id="mai-off">Отключить ${assistantName}</button>
      </section>
      <section id="mai-archive" hidden aria-label="История чатов">
        <div class="mai-row"><h2>История чатов</h2><button id="mai-back">К чату</button></div>
        <p class="mai-note"></p><div id="mai-list"></div>
      </section>
      <div id="mai-messages"><div class="mai-greeting"><h2>Что подготовить?</h2>
      <p class="mai-note">В режиме «Агент» можно создать личную доску, собрать варианты и листы по типам, подобрать линейные уравнения или подготовить авторские карточки.</p></div></div>
      <div id="mai-status" role="status"></div>
      <div id="mai-footer"><div class="mai-compose">
        <textarea id="mai-prompt" aria-label="Сообщение для ${assistantName}" rows="3" maxlength="4500" placeholder="Напишите сообщение…"></textarea>
        <div id="mai-deepseek-notice" class="mai-note" role="status" hidden><strong></strong> <span></span></div>
        <div class="mai-compose-tools mai-row">
          <input id="mai-image" type="file" accept="${deepSeekImageTypes.join(',')}" hidden>
          <button id="mai-image-pick" type="button" class="mai-action" hidden>Изображение</button>
          <button id="mai-image-clear" type="button" class="mai-action" aria-label="Убрать изображение" hidden></button>
          <select id="mai-mode" aria-label="Режим"><option value="chat">Чат</option><option value="agent" selected>Агент</option></select>
          <select id="mai-approval"></select>
          <select id="mai-board-approval" hidden></select>
          <div id="mai-model-line">
            <button type="button" id="mai-model-choice" disabled aria-expanded="false" aria-controls="mai-effort-panel" aria-label="Модель и усилие" aria-describedby="mai-model-name">
              <strong id="mai-model-name">Qwen4 35B</strong><span id="mai-effort-name" hidden>Усилие недоступно</span>
            </button>
          </div>
          <button id="mai-send" class="mai-primary" aria-label="Отправить">↑</button>
        </div>
      </div>
      <div id="mai-under">
        <button type="button" id="mai-connection-choice" aria-label="Сменить модель или подключение AI"
          aria-haspopup="menu" aria-expanded="false" aria-controls="mai-connections" aria-describedby="mai-model-state" hidden>
          <span class="mai-model-state" id="mai-model-state" role="status">Локально · Qwen4</span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
        </button>
      </div>
      </div>
      <section id="mai-effort-panel" aria-label="Модель и усилие" hidden>
        <div class="mai-effort-title"><strong>Усилие</strong><button type="button" id="mai-effort-reset" title="Вернуть исходное усилие" aria-label="Вернуть исходное усилие">↺</button></div>
        <div class="mai-effort-slider"><output for="mai-effort-range">Отключено</output>
          <input id="mai-effort-range" type="range" min="0" max="0" step="1" value="0" aria-label="Усилие рассуждений"></div>
        <label class="mai-effort-list"><span id="mai-effort-model"></span><select id="mai-effort-list" aria-label="Усилие рассуждений"></select></label>
        <p class="mai-effort-error" role="status" hidden></p>
      </section>
    </aside><button type="button" id="mai-bubble" aria-label="Развернуть чат с ИИ" title="Развернуть чат с ИИ" hidden>ИИ</button>`;
  const q=selector=>root.querySelector(selector);
  const feed=q('#mai-messages'),editor=q('#mai-prompt'),status=q('#mai-status'),panel=q('#mai-panel');
  const connectionChoice=q('#mai-connection-choice');
  mountPicks(feed,editor,session.signal);
  const settings=q('.mai-settings');
  const connections=session.connections||addConnectionMenu(session,()=>toggle(true),liveLesson);
  const bubble=q('#mai-bubble'),layout=floatingWindow(root,session);
  let view='open';
  session.show=()=>toggle(true);
  session.hide=()=>toggle(false);
  if(!agentAvailable){
    q('#mai-mode').remove();
    q('#mai-approval').remove();
    q('#mai-board-approval').remove();
  }
  if(!workspace){
    q('#mai-attach').hidden=q('#mai-inspect').hidden=true;
    q('#mai-attach').nextElementSibling.hidden=true;
    q('.mai-greeting h2').textContent='Чем помочь?';
    q('.mai-greeting .mai-note').textContent=agentAvailable?
      'В режиме «Агент» можно подготовить задания и сохранить их в Mathh.':
      'Можно обсудить текущую страницу или попросить объяснить задание.';
  }
  if(workspace && !agentAvailable){
    q('.mai-greeting h2').textContent='Чем помочь?';
    q('.mai-greeting .mai-note').textContent='Можно обсудить материал доски.';
  }
  if(workspace && agentAvailable && session.info.authorCards!==true)
    q('.mai-greeting .mai-note').textContent='В режиме «Агент» можно создать личную доску, собрать варианты и листы по типам, подобрать линейные уравнения или сделать карточку на умножение одночленов.';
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
  let platformPending=null,platform;
  const hasPlatform=agentAvailable && session.platform===true;
  const modeField=q('#mai-mode');
  const planOption=hasPlatform && workspace?new Option('План','plan'):null;
  if(planOption)modeField.add(planOption);
  const allowPlan=()=>!!planOption && !liveLesson();
  const chatMode=()=>modeField?.value==='plan' && !allowPlan()?'chat':modeField?.value||'chat';
  let boardEditor;
  function platformAgent(){
    if(!platform){
      platform=mountWorkspace(null,session.signal,thread=>{
        if(modeField)modeField.disabled=working() || editor.disabled;
        if(!platformPending || thread!==platformPending || platform.status(thread))return;
        platformPending=null;
        pending=null;
        detach.disabled=!canDetach();
        if(!busy){
          record().catch(()=>{status.textContent='Не удалось обновить журнал.';});
          queue.resume();
        }
      },{onMode:value=>{modeField.value=value;showApproval?.();},async boardWorkspace(target){
        if(screenId()!==target.id)return null;
        await import('./home-board.js?v=semantic1');
        if(!boardEditor || boardEditor.id!==target.id){
          const api=await window.MathhHomeBoard.connect(session,session.signal,target.id);
          boardEditor={id:target.id,api};
        }
        return boardEditor.api;
      }});
      platform.setSession(session);
    }
    return platform;
  }
  const working=()=>busy || !!platform?.blocked();
  session.working=()=>working() || !!pending;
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
      showSettings(false);
      lock(false,'Выбрана доска «'+board.name+'». До подтверждения задания видны только вам.');
    } catch(e){lock(false,e.message);}
  };
  root.toggleAttribute('data-cloud',session.info.cloud===true);
  const agentModel=session.agentPicker;
  q('#mai-model-line').hidden=session.info.cloud && !(session.info.reasoningEfforts?.length>1);
  mountAppearance(root,session);
  modeField?.addEventListener('change',()=>{
    queue.clear();
    platform?.setMode(chatMode());
    if(pending)dismiss();
    showApproval?.();
  });
  const boardApproval=q('#mai-board-approval');
  const showApproval=agentAvailable?mountApproval(q('#mai-approval'),()=>session,error=>{status.textContent=error.message;},session.signal,
    boardApproval,visible=>{boardApproval.hidden=!visible || chatMode()==='chat';}):null;
  const effort=q('#mai-effort-panel'),choice=q('#mai-model-choice');
  function placeEffort(){
    if(effort.hidden)return;
    const frame=panel.getBoundingClientRect(),anchor=choice.getBoundingClientRect();
    const left=Math.max(6,Math.min(frame.width-effort.offsetWidth-6,anchor.right-frame.left-effort.offsetWidth));
    const top=Math.max(6,anchor.top-frame.top-effort.offsetHeight-6);
    effort.style.left=left+'px';
    effort.style.top=top+'px';
  }
  const effortSize=new ResizeObserver(placeEffort);
  for(const el of [panel,choice,effort])effortSize.observe(el);
  session.signal.addEventListener('abort',()=>effortSize.disconnect(),{once:true});
  function showEffort(open){
    effort.hidden=!open;
    choice.setAttribute('aria-expanded',String(open));
    placeEffort();
    if(open)(root.dataset.chatStyle==='claude' && !session.info.cloud?q('#mai-effort-list'):q('#mai-effort-range')).focus({preventScroll:true});
  }
  session.closeEffort=()=>showEffort(false);
  choice.onclick=()=>showEffort(effort.hidden);
  function outsideEffort(e){
    if(!effort.hidden && !choice.contains(e.target) && !effort.contains(e.target))showEffort(false);
  }
  document.addEventListener('pointerdown',outsideEffort,{signal:session.signal,capture:true});
  document.addEventListener('focusin',outsideEffort,{signal:session.signal});
  let scopeTimer;
  function toggle(value,minimized=false,focus=true) {
    view=value?'open':minimized?'minimized':'closed';
    bubble.hidden=!minimized;
    if(!value){
      showEffort(false);
      if(connectionChoice.getAttribute('aria-expanded')==='true')connections.close();
    }
    panel.hidden=!value;
    layout();
    monitor();
    if (value){syncScope();showContext();checkIdle();if(focus)(!settings.hidden?q('#mai-pref-back'):archive.hidden?editor:q('#mai-back')).focus({preventScroll:true});}
  }
  q('#mai-minimize').onclick=()=>{toggle(false,true);bubble.focus({preventScroll:true});};
  bubble.onclick=session.show;
  q('#mai-hide').onclick=()=>{toggle(false);document.querySelector('#lgMenuToggle,.trainer-tools-toggle,#mai-tools>button')?.focus({preventScroll:true});};
  function showSettings(open){
    if(open)showEffort(false);
    settings.hidden=!open;
    q('#mai-opts').setAttribute('aria-expanded',String(open));
  }
  q('#mai-pref-back').onclick=()=>{showSettings(false);editor.focus({preventScroll:true});};
  q('#mai-opts').onclick=()=>{
    closeHistory();
    q('#mai-log-note').textContent=canArchive() && !context.temporary?
      'История и ключи этого диалога остаются на вашем Mac. Отключение не меняет материалы на доске.':
      'Диалог доступен до отключения AI или смены урока и доски. Вы можете скачать его на Mac.';
    showSettings(settings.hidden);
    if(!settings.hidden){
      settings.scrollTop=0;
      q('#mai-pref-back').focus({preventScroll:true});
      window.MathhThemeProfile?.refreshAccount?.();
    }else editor.focus({preventScroll:true});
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
    if(e.key==='Escape' && !effort.hidden && !root.querySelector('[data-mathh-open]')){
      e.preventDefault();e.stopPropagation();showEffort(false);choice.focus();return;
    }
    if(e.key==='Escape' && !panel.hidden && !settings.hidden && !root.querySelector('[data-mathh-open]')){
      e.preventDefault();e.stopPropagation();showSettings(false);q('#mai-opts').focus();return;
    }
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
  const qwen4=session.info.model==='mlx-community/Qwen4-35B-A3B-4bit';
  const nemo=session.info.model==='nemotron';
  const deepSeek=deepSeekLabels.get(session.info.model);
  const paid=session.info.model===deepSeekPaid;
  const imageInput=q('#mai-image'),imagePick=q('#mai-image-pick'),imageClear=q('#mai-image-clear');
  const imageState=()=>{
    imageClear.hidden=!imageInput.files.length;
    imageClear.textContent=imageInput.files[0]?.name || '';
  };
  const clearImage=()=>{imageInput.value='';imageState();};
  const canAttachImage=paid || nemo && ['vl','auto'].includes(session.info.nemoVariant);
  if(canAttachImage){
    imagePick.hidden=false;
    imagePick.onclick=()=>imageInput.click();
    imageClear.onclick=clearImage;
    imageInput.onchange=imageState;
    editor.addEventListener('paste',event=>{
      const file=event.clipboardData?.files[0];
      if(!deepSeekImageTypes.includes(file?.type))return;
      event.preventDefault();
      const transfer=new DataTransfer();
      transfer.items.add(file);
      imageInput.files=transfer.files;
      imageState();
    },{signal:session.signal});
  }
  if(deepSeek){
    const notice=q('#mai-deepseek-notice');
    q('#mai-under').append(notice);
    const render=mountDeepSeekMeter(notice,session.signal);
    session.observeDeepSeek?.(usage=>render(session.info.model,usage));
    window.addEventListener('focus',()=>session.refresh().catch(()=>{}),{signal:session.signal});
  }
  const cloudName=session.info.label || deepSeek || (nemo?'Nemotron':'GigaChat');
  const model=session.info.label || deepSeek || (nemo?nemoChoices.get(session.info.modelChoice) || 'Nemotron':session.info.cloud?'GigaChat 4':qwen4?'Qwen4':session.info.model?.split('/').at(-1)||'Локальный ИИ');
  if(connections.attach && session.connections)connections.attach(connectionChoice,panel,session.signal);
  else connectionChoice.replaceWith(state);
  q('#mai-model-name').textContent=q('#mai-effort-model').textContent=qwen4?'Qwen4 35B':session.info.agentLabel || model;
  if(agentModel)connections.bindAgent(agentModel,session.signal,async(id,stop)=>{
    if(session.working())throw Error('Завершите или отмените текущее поручение.');
    session.guard();
    if(stop)lock(true);
    try{await agentModel.choose(id,stop);}
    finally{if(stop && !session.signal.aborted)lock(false);}
    q('#mai-model-name').textContent=q('#mai-effort-model').textContent=session.info.agentLabel;
    session.onMemory(session.info);
  });
  session.onMemory=info=>{
    Object.assign(session.info,info);
    session.renderEffort?.();
    revision++;
    clearTimeout(idleTimer);
    idleAt=Infinity;
    state.dataset.error=String(info.memory==='error');
    state.textContent=({loaded:model+' · в памяти',sleep:model+' · спит',loading:'Загружаю '+model+'…',
      error:model+' · нет связи'})[info.memory] || (info.ready?(agentModel && info.reasoningEfforts.length<2?info.agentLabel:model):'Модель выключена');
    state.title=info.memory==='sleep'?'Модель загрузится при отправке сообщения.':
      info.memory==='loaded'?'Через 90 минут без сообщений модель освободит память Mac.':state.textContent;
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
  if(paid)q('#mai-send').setAttribute('aria-label','Отправить платный запрос');
  document.addEventListener('visibilitychange',checkIdle,{signal:session.signal});
  const queue=messageQueue(editor,()=>!working() && canSend() && (!pending || context.turns.at(-1)?.question),
    item=>{
      if(item.lesson!==lessonKey() || item.screen!==screenId()){queue.clear();syncScope();return;}
      send(null,item);
    },session.signal);
  const canSend=()=>session.info.ready || ['sleep','loading'].includes(session.info.memory);
  function lock(value,message=''){
    busy=value;
    if(!busy)session.showStop?.(false);
    clock.disabled=q('#mai-new').disabled=busy;
    q('#mai-detach').disabled=busy || !!pending;
    editor.disabled=q('#mai-send').disabled=!canSend();
    q('#mai-send').setAttribute('aria-label',busy?'В очередь':paid?'Отправить платный запрос':'Отправить');
    if(!busy)queue.resume();
    if(agentAvailable)q('#mai-mode').disabled=working() || editor.disabled;
    status.textContent=message;
    if(!busy)checkIdle();
  }
  const end=()=>{feed.scrollTop=feed.scrollHeight;};
  function solution(text) {
    return typeset(node('p'),text);
  }
  function showPages(box,turn) {
    const pages=turn.pages||[];
    if (!pages.length) return;
    const nav=node('details','mai-detail');
    nav.append(node('summary','','Перейти к листу'));
    const links=node('div','mai-nav');
    for (const p of pages) links.append(button('('+p.col+', '+p.row+')  '+p.title,()=>{
      session.guard();
      if (!workspace || !boardActive || getCurrentBoard()?.id!==context.board?.id) {status.textContent='Откройте доску этого диалога.';return;}
      toggle(false);
      const zoom=2;
      if (typeof followTaskView==='function') followTaskView(p.x-85/zoom,p.y-110/zoom,zoom);
      else setZoom(zoom,p.x,p.y,85,110);
    }));
    if(workspace){nav.append(links);box.append(nav);}
    if(turn.call?.name==='worksheet' || turn.call?.name==='author_cards' && pages.some(p=>p.items.some(item=>item.interactive))){
      const key=node('details','mai-detail');
      key.append(node('summary','',turn.call.name==='worksheet'?'Уравнения и ключ преподавателя':'Ключи преподавателя'));
      for(const row of pages.flatMap(p=>p.items).filter(item=>item.interactive))key.append(typeset(node('p'),'№'+row.number+'   '+row.prompt+'\n'+row.source+(turn.call.name==='worksheet'?' · x = ':' · ')+(turn.call.name==='worksheet'?String(row.answer).replace('.',',').replace('-','−'):row.answer)));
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
    user.append(typeset(node('div','mai-body'),turn.text));
    assistant.append(node('div','mai-author',assistantName+' · '+(turn.modelLabel||model)),typeset(node('div','mai-body'),turn.answer));
    if(turn.textOnly && !turn.error && !turn.cancelled)assistant.append(node('p','mai-note','Изменений в Mathh нет.'));
    if((turn.outcome || turn.batch) && hasPlatform){
      const output=node('div','mai-platform home-agent-result');
      platformAgent().renderOutcome(turn,output);
      assistant.append(output);
    }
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
    if(working())return;
    dismiss();
    const last=context.turns.at(-1);
    if(last && !last.applied)last.cancelled=true;
    delete context.intent;
    context.historyStart=context.turns.length;
    lock(false,'Отменено. На доске ничего не изменилось.');
    record().catch(()=>{status.textContent='Не удалось обновить журнал.';});
  }
  const detach=q('#mai-detach');
  const canDetach=()=>!!session.openElsewhere && agentAvailable && !working() && !pending && !liveLesson();
  detach.onclick=()=> {
    if (!canDetach()) return;
    syncScope();
    const draft=editor.value;
    const turns=context.turns.map(turn=>({
      question:turn.text,answer:turn.answer || '',
      id:turn.modelId||turn.model||session.info.model,model:turn.modelLabel||q('#mai-model-name').textContent,
      agent:turn.agent,error:turn.error,stopped:turn.cancelled,
      selection:turn.selection,outcome:turn.outcome||(turn.result?{message:turn.result}:undefined),batch:turn.batch
    }));
    const current=screenId();
    const selected=context.platform?.target;
    session.openElsewhere(async ()=>{
      let target=null;
      if (current) {
        const board=getCurrentBoard();
        if (board?.id!==current || lesson!==lessonKey() || !boardActive || !viewReady ||
            board.trashedAt || board.cloudPendingId || window.boardsStorageLocked() ||
            guestBoardSession || guidedView || getBoardAccess()!=='full')
          throw Error('Перед переносом откройте нужную личную доску.');
        await privateBoard(session,board);
        if (screenId()!==current) throw Error('Доска сменилась. Откройте чат отдельно ещё раз.');
        target={id:board.id,name:board.name,cloud:board.cloudBoardId||null,kind:boardIsDeck(board)?'deck':'board'};
      }
      if(selected?.kind==='board' && selected.id!==current){
        const request=await platform.request(context.platform);
        const verified=request.context.board;
        if(screenId()!==current || context.platform?.target!==selected || verified?.id!==selected.id || verified.name!==selected.name)
          throw Error('Выбранная доска изменилась. Откройте чат отдельно ещё раз.');
        target=selected;
      }
      return {title:turns[0]?.question?.slice(0,100),turns,draft,target};
    },canDetach).catch(error=>{status.textContent=error.message;});
  };
  function syncScope(){
    const current=screenId(),key=lessonKey();
    if(lesson===key && screen===current)return;
    queue.clear();
    clearImage();
    const changed=lesson!==key;
    screen=current;lesson=key;
    closeHistory();
    if(changed)local.clear();
    if(!changed && current===context.board?.id)return;
    if(!changed && (!current || !context.board && !context.intent)){
      dismiss();
      return;
    }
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
    detach.hidden=!session.openElsewhere || !agentAvailable || liveLesson();
    if(!bubble.hidden)layout();
    if(planOption){planOption.disabled=!allowPlan();if(!allowPlan() && modeField.value==='plan'){modeField.value='chat';showApproval?.();}}
    if(!panel.hidden)showContext();
  };
  // Смена кода ведущей вкладки не всегда вызывает событие. Пока панель
  // видна, сверяем только локальные идентификаторы, без сети и без Qwen.
  function monitor(){
    detach.hidden=!session.openElsewhere || !agentAvailable || liveLesson();
    detach.disabled=!canDetach();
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
  async function send(choice,item){
    if(!canSend())return;
    if(working() || queue.length && !item){
      const file=canAttachImage?imageInput.files[0]:null;
      const text=editor.value.trim() || (file?'Разбери изображение.':'');
      if(!choice && text){
        queue.push({text,file,screen,lesson,mode:chatMode(),...approvalSnapshot(session)});
        clearImage();editor.value='';editor.focus();
        if(session.stopReply)editor.dispatchEvent(new Event('input'));
      }
      return;
    }
    syncScope();
    const resume=choice==='resume';
    const file=item?.file || (!item && !choice && canAttachImage?imageInput.files[0]:null);
    const text=item?.text || (resume?'Вернуться к черновику':choice?'Доска '+choice:editor.value.trim() || (file?'Разбери изображение.':''));
    if(!text)return;
    const mode=item?.mode||(choice && agentAvailable?'agent':chatMode());
    if(mode==='plan' && !allowPlan())return;
    if(!choice && platformPending && platform?.answer(text)){
      editor.value='';end();return;
    }
    // Если условие прислал тренажёр, оно не может вызвать инструмент.
    const requested=!choice&&!file&&!workspace&&location.pathname.endsWith('/neg_pos.html')&&
      text.match(/^(?:объясни|разбери|реши|поясни)(?:те)?\s+(?:мне\s+)?(?:пример|задание)\s*№?\s*(\d{1,2})[.?!]?$/iu);
    const number=requested?Number(requested[1]):null;
    const explain=!!requested||!choice&&!file&&!workspace&&/^(?:пожалуйста,?\s+)?(?:объясни|разбери|реши|поясни)(?:те)?\s+(?:мне\s+)?(?:это|этот|эту|текущее|текущую|текущий|открытое)\s+(?:задание|задачу|пример)[.?!]?$/iu.test(text);
    const taskAtSend=explain&&!session.info.cloud?pageInfo(true,number).task:null;
    const agent=agentAvailable && mode!=='chat'&&!explain;
    if(agent && (pending || context.intent) && /^(?:отмена|отмени(?: всё| все| поручение| черновик)?|стоп|не надо)[.! ]*$/iu.test(text)){
      editor.value='';cancel();return;
    }
    const submitted=item?{approval:item.approval,boardTasksAuto:item.boardTasksAuto}:approvalSnapshot(session);
    const submittedApproval=submitted.approval;
    const start=performance.now(), elapsed=()=>Math.round(performance.now()-start);
    const variant=nemo?nemotronVariant(text,file,session.info.nemoVariant):undefined;
    const turn={text:file?'[Изображение]\n'+text:text,mode,variant,effort:nemo && variant!==session.info.nemoVariant?undefined:session.reasoningEffort?.(),agent,modelId:session.info.model,agentIdentity:session.info.agentIdentity,backendModel:session.info.backendModel,modelLabel:session.info.agentLabel || model,...submitted,
      started:new Date().toISOString(),requests:0,corrections:0,firstText:null,action:null};
    const box=message(turn),reply=box.querySelector('.mai-body');
    const write=s=>{turn.firstText??=elapsed();turn.answer=s;typeset(reply,s);end();};
    // Поручение по личному журналу исполняется в браузере. Его текст
    // с именем ученика не должен попасть в следующий запрос модели.
    const earlier=context.turns.slice(context.historyStart||0),prior=earlier.at(-1);
    const history=earlier.filter(row=>!row.file && !String(row.text||'').startsWith('[Изображение]\n') && !lessonPrepRequest(row.text||'') &&
      (!row.modelId || row.modelId===turn.modelId) && (!turn.agentIdentity || (row.agentIdentity||row.modelId)===turn.agentIdentity) && (!row.material || row.variant===turn.variant && row.backendModel===turn.backendModel)).map(row=>({...row,
      continuation:!file && row===prior && row.modelId===turn.modelId && row.variant===turn.variant && row.backendModel===turn.backendModel && !row.cancelled && !row.error,
      material:row.material
    }));
    const currentLesson=lesson,from=screen;
    let expectedScreen=from;
    const check=()=>{
      session.guard();
      if(currentLesson!==lessonKey() || expectedScreen!==screenId())throw Error('Доска или урок изменились. Запросите новый предпросмотр.');
    };
    dismiss();
    context.turns.push(turn);
    lock(true,'Проверяю подключение…');if(!item){editor.value='';clearImage();}showSettings(false);
    try {
      await session.verify();
      check();
      showContext();
      if(explain&&(session.info.cloud||!taskAtSend||taskAtSend!==pageInfo(true,number).task)){
        write(session.info.cloud?'Эта модель не получает текст с экрана. Вставьте условие задания в чат.':
          location.pathname.endsWith('/neg_pos.html')?'Укажите номер открытого примера, например «Объясни пример №2». Вставьте условие задания, если его нет на экране.':
          'Не вижу однозначного условия на этом экране. Вставьте условие задания в чат.');
        turn.total=elapsed();await record();lock(false);return;
      }
      if((agent || canArchive()) && from && !context.board && session.workspace){
        // В контекст поручения попадает только проверенная личная доска.
        // Поиск другой доски остаётся доступен из режима просмотра.
        try{const b=await attach(session);check();context.board=b;context.temporary=!canArchive();}
        catch{check();}
      }
      status.textContent=session.info.cloud?'Собираю контекст…':model+' отвечает…';
      const usePlatform=agent && hasPlatform && (!workspace || !liveLesson());
      let platformThread,request,engine;
      const bindOutput=()=>{
        write('');
        const output=node('div','mai-platform home-agent-result');
        box.append(output);
        platformPending=platformThread;
        pending=()=>{
          platformPending=null;
          platform.cancel();
        };
        return output;
      };
      if(usePlatform){
        platformThread=context.platform??={id:crypto.randomUUID()};
        platformAgent().setThread(platformThread);
        platform.setMode(mode);
        if(workspace && from && context.board?.id===from && !platformThread.target){
          const board=getCurrentBoard();
          platform.setInitialTarget({id:board.id,name:board.name,cloud:board.cloudBoardId||null,kind:'board'});
        }
        if(!choice && !file && (lessonPrepRequest(text) || bankRequest(text,mode==='plan' || !!context.board))){
          dismiss();
          const output=bindOutput();
          const work=platform.harness(platformThread,turn,output,null,check);
          lock(false);end();
          await work;
          await record();
          end();return;
        }
        request=workspace?{workspace:{...platform.tools(platformThread,text),onBoard:true}}:await platform.request(platformThread);
        engine=platform.runFor(platformThread,turn,check);
        check();
      }
      const previous=workspace?context.intent:request?.active;
      const edit=agent && !file && (usePlatform && !pending && platform.editPick(platformThread,text) || numberedEdit(previous,text));
      let result;
      if(edit){
        result=edit;
      }else if(resume && previous){
        result={call:{name:'worksheet',args:{change:{}}}};
      }else if(choice && previous?.choices?.[choice-1]){
        result={call:{name:'worksheet',args:{change:{choice}}}};
      }else{
        turn.requests++;
        const here=pageInfo(!session.info.cloud&&!agent,number);
        if(explain&&here.task!==taskAtSend)throw Error('Задание изменилось. Повторите вопрос.');
        if(session.info.cloud)delete here.name;
        if(session.info.cloud)status.textContent='Жду '+cloudName+'…';
        const image=file?await picture(file):undefined;
        check();
        const adapter=turn.variant || image?{...session,attached:!!image,post:(action,args,stop)=>session.post(action,{...args,variant:turn.variant,image},stop)}:session;
        const requestAnswer=()=>ask(engine?engine.modelSession(adapter):adapter,request?.context||context,history,text,agent,write,
          agent?previous:null,here,request?.workspace,stage=>{
            check();
            if(stage==='generating')status.textContent='Получаю ответ '+cloudName+'…';
          });
        session.showStop?.(true);
        try{result=await (engine?engine.active(requestAnswer):requestAnswer());}
        finally{session.showStop?.(false);}
      }
      check();
      const {calls,...response}=result;
      Object.assign(turn,response);
      if(file)delete turn.material;
      if (!result.call && !calls) {
        if(turn.textOnly)box.append(node('p','mai-note','Изменений в Mathh нет.'));
        turn.total=elapsed();
        engine?.stop();
        if(agent && turn.question && !pending){
          const stop=button('Отмена',cancel);
          box.append(stop);pending=()=>stop.remove();
        }
        await record();lock(false);return;
      }
      dismiss();
      turn.action=elapsed();
      const remoteTaskBoard=usePlatform && result.call && addsBoardTasks(result.call) &&
        platformThread.target && platformThread.target.id!==from;
      if(calls || usePlatform && (!workspace || mode==='plan' || result.call.name==='platform_action' || remoteTaskBoard)){
        const output=bindOutput();
        const post=(action,args,signal)=>session.post(action,{...args,variant:turn.variant},signal);
        const work=calls?platform.dispatchBatch(platformThread,calls,text,turn,output,post,check,engine):
          platform.dispatch(platformThread,result.call,text,turn,output,post,check,null,engine);
        lock(false);end();
        await work;
        turn.total=elapsed();
        await record();
        lock(false);end();return;
      }
      write('Готовлю предпросмотр…');
      if(engine){engine.authorize(result.call,mode,'preview');engine.step();}
      const progress=title=>{check();status.textContent=title;};
      const taskBoard=addsBoardTasks(result.call);
      if(taskBoard&&forbidsPlacement(text))throw Error('Размещение на доске запрещено в поручении.');
      const currentBoard=taskBoard && context.board?.id===from && from?getCurrentBoard():null;
      const ref=taskBoard?boardReference(text,true):null;
      const named=result.call.args.board || result.call.args.target;
      const explicitName=typeof named==='string' && text.toLocaleLowerCase('ru').includes(named.toLocaleLowerCase('ru'));
      const other=currentBoard && ((ref?!boardTitleMatches(currentBoard.name,ref):
        explicitName && named.toLocaleLowerCase('ru')!==currentBoard.name.toLocaleLowerCase('ru')) ||
        /(?:другую|новую|иную|вторую|другой)\s+доск/iu.test(text));
      if(other && result.call.name!=='worksheet')throw Error('Выберите нужную доску заново.');
      if(other && result.call.name==='worksheet' && (ref?!boardTitleMatches(result.call.args.board,ref):!explicitName))
        throw Error('Уточните название другой доски.');
      if(taskBoard && from && (!currentBoard || currentBoard.name!==context.board.name))
        throw Error('Выбранная доска изменилась или недоступна. Выберите её заново.');
      const selected=currentBoard && !other?{id:currentBoard.id,name:currentBoard.name,cloud:currentBoard.cloudBoardId||null}:null;
      let autoWriting=false;
      const base=engine && result.call.name==='author_cards'?engine.modelSession(session):session;
      const editorSession={...base,get info(){return base.info;},guard(){
        base.guard();
        if(autoWriting && !canAutoApply(session,submittedApproval,result.call,liveLesson(),submitted.boardTasksAuto))
          throw Error('Изменились разрешения. Начните заново.');
      }};
      const withBudget=work=>engine?engine.active(work):work();
      progress('Проверяю материалы…');
      let prepared,proposal;
      if(result.call.name==='worksheet'){
        proposal=await withBudget(()=>worksheet(editorSession,context,result.call.args,previous,text,progress,
          choice || result.call.args.change && previous?.target?.id!==from?null:selected));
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
          if(engine){engine.event('question','wait');turn.trace=engine.trace();engine.stop();}
          turn.total=elapsed();await record();lock(false);end();return;
        }
        prepared=proposal.prepared;
        turn.answer='Проверены условия, ответы и поля ввода.';
        write(turn.answer);
      }else{
        delete context.intent;
        prepared=await withBudget(()=>plan(editorSession,context,{...result.call,text},progress));
        check();
        write('Подготовил состав.');
      }
      const previewApproval=Math.min(submittedApproval,approvalLevel(session));
      const author=prepared.prepare?prepared:null;
      const pane=node('div','mai-preview');
      const describe=()=>{
        const count=taskBoard && !proposal?(prepared.set?.rows?.length ?? prepared.pages?.reduce((total,page)=>total+page.items.length,0)):0;
        return [taskBoard && !proposal && context.board?.name?'Доска «'+context.board.name+'»':'',
          count?'Заданий к добавлению · '+count:'',prepared.summary || prepared.preview].filter(Boolean).join('\n');
      };
      turn.preview=describe();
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
        engine?.stop();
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
      pane.addEventListener('placementchange',e=>{
        const apply=actions.querySelector('.mai-primary');
        if(apply)apply.disabled=e.target.hasAttribute('data-invalid');
      });
      const placement=()=>{
        pane.querySelector('.mai-place')?.remove();
        if(prepared.picker)description.before(prepared.picker(next=>{
          if(busy || pending!==invalidate)throw Error('Закройте предыдущий предпросмотр.');
          prepared=next;
          description.textContent=turn.preview=describe();
        }));
      };
      const namedTarget=proposal?.draft.board?.trim().toLocaleLowerCase('ru');
      const mayOpen=!prepared.activate || !!choice || !!namedTarget && text.toLocaleLowerCase('ru').includes(namedTarget);
      let paused=false,confirming=false,reviewRevision=0;
      const mayAuto=()=>!paused && mayOpen && !other &&
        !(taskBoard && requestsBoardPreview(text)) && canAutoApply(session,previewApproval,result.call,liveLesson(),submitted.boardTasksAuto);
      const apply=async(automatic=false)=>{
        if (paused || (!automatic && busy) || pending!==invalidate) return;
        lock(true,automatic?'Сохраняю автоматически…':'Сохраняю…');
        try {
          await session.verify();
          check();
          if(approvalLevel(session)<previewApproval)
            throw Error('Изменились разрешения. Начните заново.');
          if(automatic && !mayAuto()){lock(false,'Проверьте перед добавлением.');return;}
          autoWriting=automatic;
          pending=null;actions.remove();visibility.remove();pane.querySelector('.mai-place')?.remove();
          turn.wait=elapsed()-turn.ready;
          context.remember=()=>{
            if(result.call.name==='new_board')expectedScreen=context.board?.id;
            turn.pages=prepared.pages;turn.set=prepared.set;turn.signatures=prepared.signatures;
            turn.applied=true;
            delete context.intent;
          };
          turn.result=engine?(await engine.apply(result.call,mode,prepared,{result:message=>({message,target:context.board})})).message:
            await prepared.apply();
          screen=screenId();
          turn.total=elapsed();
          if(engine){engine.event('done','ok');turn.trace=engine.trace();engine.stop();}
          await record();
          box.append(node('div','mai-outcome',turn.result));
          showPages(box,turn);lock(false);end();
        } catch(e){
          if(!e.replacement){
            if(engine){
              turn.trace=engine.trace();
              engine.stop();
              if(e.outcome){
                turn.outcome={...e.outcome,href:e.outcome.href||(from?'boards.html#board='+encodeURIComponent(from):'boards.html')};
                const output=node('div','mai-platform home-agent-result');
                platform.renderOutcome(turn,output);
                box.append(output);
                lock(false);end();
                await record();
                return;
              }
            }
            dismiss();failure(box,turn,e);return;
          }
          prepared=e.replacement;
          confirming=false;
          description.textContent=turn.preview=describe();
          pane.prepend(visibility);box.append(actions);
          review();lock(false,e.message);end();
        } finally {autoWriting=false;context.remember=()=>{};}
      };
      const editAuthor=()=>{
        prepared=author;
        confirming=false;
        author.edit();
        description.textContent=describe();
        review();
      };
      const confirm=async(skip=false,automatic=false)=>{
        if(paused || (!automatic && busy) || pending!==invalidate)return false;
        if(prepared.prepare){
          lock(true,'Проверяю карточки…');
          try{
            const next=await withBudget(()=>prepared.prepare(skip));
            if(!next){lock(false,'Сверьте отмеченные условия и ключи.');return false;}
            prepared=next;
            placement();
            description.textContent=turn.preview=describe();
            if(!automatic)lock(false);
          }catch(e){author.edit();lock(false,e.message);return false;}
        }
        confirming=true;
        review();
        return true;
      };
      const activate=async(automatic=false)=>{
        if(paused || (!automatic && busy) || pending!==invalidate)return false;
        lock(true,'Проверяю место на доске…');
        try{
          expectedScreen=proposal.draft.target.id;
          prepared=await prepared.activate();
          screen=screenId();
          enterDestination();
          description.textContent=turn.preview=describe();
          review();
          if(!automatic){await record();lock(false,'Проверьте размещение.');end();}
          return true;
        }catch(e){dismiss();failure(box,turn,e);return false;}
      };
      const skip=button('Пропустить сверку',()=>confirm(true));
      const showSkip=()=>{skip.hidden=!author?.warnings() || author!==prepared;};
      author?.preview.addEventListener('reviewchange',showSkip);
      function review(){
        pending=invalidate;
        const stamp=++reviewRevision;
        const control=(label,fn,cls)=>button(label,()=>{
          if(stamp===reviewRevision && pending===invalidate)fn();
        },cls);
        if(paused){
          actions.replaceChildren(control('Продолжить',()=>{
            paused=false;
            engine.event('resume','ok');
            review();status.textContent='Проверьте перед добавлением.';
          },'mai-primary'),control('Отмена',cancel));
          return;
        }
        placement();
        showSkip();
        if(confirming){
          actions.replaceChildren(control('Подтвердить',()=>apply(),'mai-primary mai-confirm'),control('Отмена',cancel));
          if(author)actions.append(control('Редактировать',editAuthor));
        }else{
          const label=prepared.activate?'Открыть «'+proposal.draft.board+'»':
            draft?(liveLesson()?'Показать ученику':'Добавить на доску'):'Применить';
          actions.replaceChildren(control(label,prepared.activate?()=>activate():()=>confirm(),'mai-primary mai-apply'),skip,control('Отмена',cancel));
          if(draft)actions.append(control('Оставить в черновике',()=>toggle(false)));
        }
        if(engine)actions.append(control('Пауза',()=>{
          paused=true;
          engine.event('paused','wait');
          turn.trace=engine.trace();
          review();status.textContent='Пауза';
        }));
      }
      engine?.event('draft','ok');
      if(!prepared.activate)enterDestination();
      review();
      turn.ready=elapsed();
      if(mayAuto()){
        if(prepared.activate && !await activate(true))return;
        if(!await confirm(false,true)){await record();return;}
        if(mayAuto()){await apply(true);return;}
      }
      await record();
      lock(false,proposal?'Можно изменить черновик сообщением.':'Проверьте перед добавлением.');end();
    } catch(e){
      if(session.info.external && e.name==='AbortError'){turn.cancelled=true;e=Error('Ответ остановлен.');}
      failure(box,turn,e);
    }
  }
  editor.onkeydown=e=>{
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing){e.preventDefault();send();}
  };
  const submit=q('#mai-send');
  submit.onclick=()=>send();
  if(session.stopReply){
    let streaming=false;
    const showStop=()=>{
      // При вводе следующего сообщения остаётся доступна обычная очередь.
      const stop=streaming && !editor.value.trim();
      submit.textContent=stop?'■':'↑';
      submit.setAttribute('aria-label',stop?'Остановить ответ':busy?'В очередь':'Отправить');
      submit.onclick=stop?()=>{queue.clear();session.stopReply();}:()=>send();
    };
    session.showStop=visible=>{streaming=visible;showStop();};
    editor.addEventListener('input',showStop,{signal:session.signal});
  }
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
    queue.clear();
    if(!canArchive() || context.temporary)snapshot();
    dismiss();
    closeHistory();
    showSettings(false);
    original=context=dialog;
    editor.value='';clearImage();
    feed.replaceChildren(greeting.cloneNode(true));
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
    showSettings(false);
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
      box.append(node('div','mai-outcome',turn.result||turn.error||turn.preview||''));
      if(turn.applied)showPages(box,turn);
    }
    // После перезапуска ни снимок, ни право записи из журнала не берём.
    // Явный возврат заново сверяет банк, доску, права и свободные листы.
    if(workspace && context.intent && session.info.ready){
      const controls=node('div','mai-actions');
      controls.append(button('Вернуться к черновику',()=>send('resume')),button('Отмена',cancel));
      feed.append(controls);pending=()=>controls.remove();
    }
    end();
  }
  session.snapshot=(switching=false)=>{
    if(switching)syncScope();
    if(lesson!==lessonKey() || liveLesson() && !switching)return null;
    snapshot();
    let dialog=context;
    if(switching){
      // Переписку показываем целиком, но не отправляем её другому провайдеру.
      dialog={...blank(),board:context.board,temporary:true,
        turns:context.turns.map(turn=>({...turn,modelId:turn.modelId||turn.model||session.info.model,
          modelLabel:turn.modelLabel||model})),historyStart:context.turns.length};
    }else if(busy && context.turns.length){
      const turns=context.turns.slice();
      const last=turns.at(-1);
      turns[turns.length-1]={...last,error:last.error||'Страница сменилась до завершения операции. Проверьте результат перед повтором.'};
      dialog={...context,turns};
    }
    return {view,dialog,chatMode:q('#mai-mode')?.value,draft:editor.value,
      archive:[...local.values()].filter(row=>row.id!==context.dialogId)};
  };
  const saved=session.saved;
  if(saved && (!liveLesson() || session.switching)){
    for(const row of saved.archive||[])local.set(row.id,row);
    const dialog=saved.dialog;
    if(Array.isArray(dialog?.turns)){
      context=original={...dialog,travelUntil:dialog.turns.length,remember:()=>{}};
      if(screen && context.board && screen!==context.board.id)context=original=blank();
      restoreHistory();
    }
    editor.value=saved.draft||'';
    toggle(saved.view==='open',saved.view==='minimized',false);
  }
  showContext();
  return ()=>{clearTimeout(idleTimer);clearInterval(scopeTimer);watch.disconnect();dispose?.();dismiss();local.clear();if(!session.connections)connections.remove();root.remove();style?.remove();};
}
