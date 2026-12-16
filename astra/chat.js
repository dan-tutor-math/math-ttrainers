import {assistantName,addConnectionMenu} from './menu.js';
import {ask} from './agent.js';
import {plan,inspect,attach,liveLesson,lessonKey} from './board.js';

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
  const style=node('link');
  style.rel='stylesheet';style.href=new URL('./chat.css',import.meta.url);
  document.head.append(style);
  const root=node('div');
  root.setAttribute('data-ts-nomirror','');
  root.id='mai-chat';
  // Только постоянная разметка панели. Ни слова модели, ни данные задания сюда не подставляются.
  root.innerHTML=`
    <aside id="mai-panel" aria-label="${assistantName}">
      <header class="mai-head">
        <div id="mai-model"><strong class="mai-model-title">${assistantName}</strong><span class="mai-model-state">Локально · Qwen4 · Splash M1</span></div>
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
        <span class="mai-note">Для выбранной вручную доски диалог хранится до закрытия вкладки. Можно скачать журнал.</span>
        <button class="mai-action" id="mai-inspect">Сверить сохранение доски</button>
        <button class="mai-action" id="mai-export">Скачать журнал и ключи</button>
        <button class="mai-danger" id="mai-off">Отключить ${assistantName}</button>
      </section>
      <div id="mai-messages"><div class="mai-greeting"><h2>Что подготовить?</h2>
      <p class="mai-note">В режиме «Агент» можно создать личную доску, собрать варианты и листы по типам, сделать карточку на умножение одночленов. Перед записью вы увидите состав.</p></div></div>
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
  const connections=addConnectionMenu(session,()=>toggle(true),liveLesson);
  let busy=false;
  let context={board:null,next:0,turns:[],remember:()=>{}};
  const original=context;
  q('#mai-attach').onclick=async e=>{
    if(!e.isTrusted || busy)return;
    lock(true,'Проверяю открытую доску…');
    try {
      const board=await attach(session);
      if(context.board?.id!==board.id){
        context=original.board?.id===board.id ? original : {board,temporary:true,next:0,turns:[],remember:()=>{}};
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
  function toggle(value) {
    panel.hidden=!value;
    if (value) editor.focus({preventScroll:true});
  }
  q('#mai-hide').onclick=()=>{toggle(false);document.getElementById('lgMenuToggle')?.focus({preventScroll:true});};
  q('#mai-opts').onclick=()=>{settings.hidden=!settings.hidden;};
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
    if(e.altKey && e.code==='KeyI'){e.preventDefault();connections.close();toggle(panel.hidden);}
  },{signal:session.signal});
  document.body.append(root);
  if (!session.info.ready) q('.mai-model-state').textContent='Qwen выключена · доступна доска';
  function lock(value,message=''){
    busy=value;
    editor.disabled=q('#mai-send').disabled=q('#mai-mode').disabled=busy || !session.info.ready;
    status.textContent=message;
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
  async function record(){
    if (context.board && !context.temporary) await session.post('journal',{dialog:context});
  }
  function failure(box,turn,error) {
    turn.error=error.message;
    box.append(node('p','mai-chaterror',error.message));
    lock(false);end();
    record().catch(()=>{status.textContent='Журнал не сохранён. Проверьте доску перед повтором.';});
  }
  async function send(){
    const text=editor.value.trim();
    if (busy || !text || !session.info.ready) return;
    const lesson=lessonKey();
    const start=performance.now(), elapsed=()=>Math.round(performance.now()-start);
    const turn={text,started:new Date().toISOString(),requests:0,corrections:0,firstText:null,action:null};
    const box=message(turn),reply=box.querySelector('.mai-body');
    const write=s=>{turn.firstText??=elapsed();reply.textContent=s;end();};
    context.turns.push(turn);
    lock(true,'Проверяю подключение…');editor.value='';settings.hidden=true;
    try {
      await session.verify();
      status.textContent='Qwen отвечает…';
      turn.requests++;
      const result=await ask(session,context,context.turns.slice(0,-1),text,q('#mai-mode').value==='agent',write);
      Object.assign(turn,result);
      if (!result.call) {turn.total=elapsed();await record();lock(false);return;}
      turn.action=elapsed();
      write('Подготовлю предпросмотр.');
      status.textContent='Проверяю материалы…';
      if(lesson!==lessonKey())throw Error('Урок изменился. Запросите новый предпросмотр.');
      let prepared=await plan(session,context,result.call,title=>{status.textContent=title;});
      session.guard();
      const pane=node('div','mai-preview');
      turn.preview=prepared.summary||prepared.preview;
      if (prepared.preview instanceof Node) pane.append(prepared.preview);
      const description=node('div','mai-pre',turn.preview);
      pane.append(description);
      const actions=node('div','mai-actions');
      const draft=result.call.name!=='new_board';
      const visibility=node('p','mai-note','Черновик виден только вам. На доске его пока нет.');
      if(draft)pane.prepend(visibility);
      box.append(pane,actions);
      let used=false;
      const apply=async()=>{
        if (used) return;
        used=true;actions.remove();visibility.remove();
        turn.wait=elapsed()-turn.ready;
        status.textContent='Сохраняю…';
        try {
          await session.check();
          if(lesson!==lessonKey())throw Error('Урок изменился. Запросите новый предпросмотр.');
          context.remember=()=>{
            turn.pages=prepared.pages;turn.set=prepared.set;turn.signatures=prepared.signatures;
            turn.applied=true;
          };
          turn.result=await prepared.apply();
          turn.total=elapsed();
          await record();
          box.append(node('div','mai-outcome',turn.result));
          showPages(box,turn);lock(false);end();
        } catch(e){
          if(!e.replacement){failure(box,turn,e);return;}
          prepared=e.replacement;
          used=false;
          description.textContent=turn.preview=prepared.summary;
          pane.prepend(visibility);
          box.append(actions);
          review();status.textContent=e.message;end();
        } finally {context.remember=()=>{};}
      };
      const cancel=()=>{
        if(used)return;
        used=true;actions.remove();pane.remove();turn.cancelled=true;
        lock(false,'Отменено. На доске ничего не изменилось.');
      };
      const confirm=()=>actions.replaceChildren(button('Подтвердить',apply,'mai-primary mai-confirm'),button('Отмена',cancel));
      const review=()=>{
        actions.replaceChildren();
        actions.append(button(draft ? (liveLesson()?'Показать ученику':'Добавить на доску') : 'Применить',
          confirm,'mai-primary mai-apply'),button('Отмена',cancel));
        if(draft)actions.append(button('Оставить в черновике',()=>toggle(false)));
      };
      review();
      turn.ready=elapsed();
      status.textContent='Проверьте перед добавлением.';end();
    } catch(e){failure(box,turn,e);}
  }
  editor.onkeydown=e=>{
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing){e.preventDefault();send();}
  };
  q('#mai-send').onclick=send;
  lock(true);
  session.post('resume').then(async({dialog})=>{
    session.guard();
    if (!dialog?.board) return;
    const b=boardByRef(dialog.board.id);
    if (!b || b.name!==dialog.board.name || b.cloudBoardId && b.cloudRole!=='owner') {
      throw Error('На Mac есть незавершённый диалог. Проверьте наличие его доски перед повтором.');
    }
    Object.assign(context,dialog);
    if(context.turns.some(t=>t.applied && t.set))await import('./monomials.js');
    restoreHistory();
  }).then(()=>lock(false),e=>lock(true,e.message));
  function restoreHistory(){
    for (const turn of context.turns) {
      const box=message(turn);
      if (turn.applied && turn.set) {
        box.append(AstraMonomials.preview(turn.set));
      }
      box.append(node('div','mai-outcome',turn.result||turn.error||''));
      showPages(box,turn);
    }
    end();
  }
  return ()=>{connections.remove();root.remove();style.remove();};
}
