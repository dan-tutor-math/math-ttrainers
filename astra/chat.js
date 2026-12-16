import {ask} from './agent.js';
import {plan,inspect} from './board.js';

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
    <button id="mai-launch" hidden>ИИ</button>
    <aside id="mai-panel" aria-label="Астра">
      <header class="mai-head">
        <div id="mai-model"><strong class="mai-model-title">Астра</strong><span class="mai-model-state">Локально · Qwen4 · Splash M1</span></div>
        <button class="mai-icon" id="mai-opts" aria-label="Настройки">⚙</button>
        <button class="mai-icon" id="mai-hide" aria-label="Свернуть">×</button>
      </header>
      <section class="mai-settings" hidden>
        <strong>Оформление окна</strong>
        <div class="mai-row"><button data-tone="tone">Тонированное</button><button data-tone="clear">Прозрачное</button></div>
        <label class="mai-row">Прозрачность<input id="mai-trans" type="range" min="0" max="90"></label>
        <label class="mai-row">Матовость<input id="mai-blur" type="range" min="0" max="42"></label>
        <span class="mai-note">История и ключи этого диалога остаются на вашем Mac. Отключение не меняет материалы на доске.</span>
        <button class="mai-action" id="mai-inspect">Сверить сохранение доски</button>
        <button class="mai-action" id="mai-export">Скачать журнал и ключи</button>
        <button class="mai-danger" id="mai-off">Отключить Астру</button>
      </section>
      <div id="mai-messages"><div class="mai-greeting"><h2>Что подготовить?</h2>
      <p class="mai-note">В режиме «Агент» можно создать личную доску, собрать варианты и листы по типам, сделать карточку на умножение одночленов. Перед записью вы увидите состав.</p></div></div>
      <div id="mai-status" role="status"></div>
      <div id="mai-footer"><div class="mai-compose">
        <textarea id="mai-prompt" aria-label="Сообщение Астре" rows="3" maxlength="4500" placeholder="Напишите Астре…"></textarea>
        <div class="mai-compose-tools mai-row">
          <select id="mai-mode" aria-label="Режим"><option value="chat">Чат</option><option value="agent">Агент</option></select>
          <span class="mai-note">Только на этом Mac</span>
          <button id="mai-send" class="mai-primary" aria-label="Отправить">↑</button>
        </div>
      </div></div>
    </aside>`;
  const q=selector=>root.querySelector(selector);
  const feed=q('#mai-messages'),editor=q('#mai-prompt'),status=q('#mai-status'),panel=q('#mai-panel'),launch=q('#mai-launch');
  const settings=q('.mai-settings');
  let busy=false;
  const context={board:null,next:0,turns:[],remember:()=>{}};
  const pref='mathh:astra:glass:'+session.key;
  let tone='tone';
  const trans=q('#mai-trans'),blur=q('#mai-blur');
  let cfg;
  try {cfg=JSON.parse(localStorage.getItem(pref));} catch {}
  trans.value=cfg?.trans??14;blur.value=cfg?.blur??22;
  function glass(choice) {
    tone=root.dataset.glass=choice==='clear'?'clear':'tone';
    root.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tone===tone)));
    root.style.setProperty('--mai-opacity',100-Number(trans.value)+'%');
    root.style.setProperty('--mai-blur',blur.value+'px');
    blur.closest('label').hidden=tone!=='clear';
    try {localStorage.setItem(pref,JSON.stringify({tone,trans:trans.value,blur:blur.value}));} catch {}
  }
  glass(cfg?.tone);
  root.querySelectorAll('[data-tone]').forEach(b=>b.onclick=()=>glass(b.dataset.tone));
  trans.oninput=blur.oninput=()=>glass(tone);
  function toggle(value) {
    launch.hidden=value;panel.hidden=!value;
    if (value) editor.focus({preventScroll:true});
  }
  launch.onclick=()=>toggle(true);q('#mai-hide').onclick=()=>toggle(false);
  q('#mai-opts').onclick=()=>{settings.hidden=!settings.hidden;};
  q('#mai-off').onclick=session.close;
  q('#mai-inspect').onclick=async()=>{
    if (busy) return;
    lock(true,'Сверяю состав с журналом…');
    try {
      const result=await inspect(session,context);
      context.comparison={...result,at:new Date().toISOString()};
      await record();
      lock(false,'Объекты совпадают · '+result.count+'. '+(result.cloud?'Личный доступ и чтение из облака подтверждены.':'Пока только в браузере.'));
    } catch (e) {lock(false,e.message);}
  };
  q('#mai-export').onclick=async()=>{
    await session.check();
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(context,null,2)],{type:'application/json'}));
    a.download='Астра — журнал и ключи.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey && e.code==='KeyI'){e.preventDefault();toggle(panel.hidden);}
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
      toggle(false);setZoom(2,p.x,p.y,85,110);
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
    assistant.append(node('div','mai-author','Астра · Qwen4'),node('div','mai-body',turn.answer));
    feed.append(user,assistant);end();
    return assistant;
  }
  async function record(){
    if (context.board) await session.post('journal',{dialog:context});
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
      const prepared=await plan(session,context,result.call,title=>{status.textContent=title;});
      session.guard();
      const pane=node('div','mai-preview');
      turn.preview=prepared.summary||prepared.preview;
      if (prepared.preview instanceof Node) pane.append(prepared.preview);
      pane.append(node('div','mai-pre',turn.preview));
      const actions=node('div','mai-actions');
      box.append(pane,actions);
      let used=false;
      const apply=async()=>{
        if (used) return;
        used=true;actions.remove();
        turn.wait=elapsed()-turn.ready;
        status.textContent='Сохраняю…';
        try {
          await session.verify();
          turn.pages=prepared.pages; turn.set=prepared.set; turn.signatures=prepared.signatures;
          context.remember=()=>{turn.applied=true;};
          turn.result=await prepared.apply();
          turn.total=elapsed();
          await record();
          box.append(node('div','mai-outcome',turn.result));
          showPages(box,turn);lock(false);end();
        } catch(e){failure(box,turn,e);}
      };
      const cancel=()=>{
        if(used)return;
        used=true;actions.remove();turn.cancelled=true;
        lock(false,'Отменено. На доске ничего не изменилось.');
      };
      const confirm=()=>actions.replaceChildren(button('Подтвердить',apply,'mai-primary mai-confirm'),button('Отмена',cancel));
      actions.append(button('Применить',confirm,'mai-primary mai-apply'),button('Отмена',cancel));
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
    for (const turn of context.turns) {
      const box=message(turn);
      if (turn.applied && turn.set) {
        await import('./monomials.js');
        box.append(AstraMonomials.preview(turn.set));
      }
      box.append(node('div','mai-outcome',turn.result||turn.error||''));
      showPages(box,turn);
    }
    end();
  }).then(()=>lock(false),e=>lock(true,e.message));
  return ()=>{root.remove();style.remove();};
}
