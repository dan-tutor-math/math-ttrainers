import {quotedBoardText} from './explicit-read.js?v=semantic1';
import {execution} from './harness.js?v=semantic1';
import {generateBlock} from './board-plan.js?v=semantic1';
import {rememberPick,renderPicks} from './selection.js?v=stage2';
import {historyLine,renderReceipt} from './home-progress.js?v=80';
import {preflight,verifyOutcome} from './action-contracts.js?v=semantic1';
import {mountSkillEditor} from './skill-editor.js?v=105';
import {locate} from './skills.js';
import {startSkill} from './home-skill-run.js';
import {startHarness} from './home-harness.js?v=semantic1';
import {lessonPrepRequest,startLessonPrep} from './home-lesson-prep.js?v=93';
import {platformAction,workspaceTools,semanticWorkspaceTools} from './home-actions.js?v=semantic1';
import {approvalLevel,approvalSnapshot,boardTasksAuto,addsBoardTasks,requestsBoardPreview,canAutoApply,mountApproval} from './approvals.js?v=105';

const node=(tag,text='',cls='')=>{
  const el=document.createElement(tag);
  el.textContent=text;
  if(cls)el.className=cls;
  return el;
};
const button=(text,fn,primary=false)=>{
  const el=node('button',text,primary?'primary':'');
  el.type='button';
  el.onclick=fn;
  return el;
};
const normal=value=>String(value||'').trim().replace(/^[«"]|[»"]$/g,'').trim()
  .replace(/\s+/g,' ').toLocaleLowerCase('ru').replace(/ё/g,'е');
export function boardReference(text,task=false){
  if(quotedBoardText(text))return null;
  const literal=text.match(/(?:^|[^\p{L}])доск[ауеи]\s+[«"]([^»"]+)[»"]/iu);
  if(literal)return {name:normal(literal[1]),literal:true};
  const phrase=text.match(/(?:^|[^\p{L}])[Дд]оск[ауеи]\s+([^,!.?;«»"\n]+)/u)?.[1];
  if(!phrase||/^(?:не\s+(?:размещай|добавляй|переноси|выкладывай)(?:те)?|ничего\s+не\s+меняй(?:те)?|текст|надпись|запись|формулу|график|таблицу|фигуру|заголовок|первый лист|второй лист)(?:\s|$)/u.test(phrase.trim()))return null;
  const generic=/^(?:(?:эти|те|все|подобранные)\s+)?(?:задани|карточ|подбор|из\s|для\s|по\s|с\s|номер|№|фипи|[0-9])/iu;
  if(task && !/^[А-ЯЁ]/u.test(phrase.trim()) && generic.test(phrase.trim()))return null;
  const [name]=phrase.split(/(?:^|\s+)(?:найди|проверь|прочитай|покажи|выровняй|замени|построй|отмени|скопируй|отправ|подбер|перенес|добав|размест|встав|постав|полож|вылож|подготов|дай|возьми|сначала|затем|потом|далее|нужно|надо|пожалуйста|картинкой|изображением|текстом|обычным текстом|простым текстом|в виде |без |из |для |по |и |чтобы |с |в |после )\S*/iu,1);
  return /^[\p{L}][\p{L}0-9 -]*$/u.test(name.trim())?{name:normal(name),literal:false}:null;
}
function nameForm(base,word){
  if(base===word)return true;
  if(!/^[а-я]+$/u.test(base))return false;
  const endings={а:['ы','и','е','у','ой'],я:['и','е','ю','ей'],й:['я','ю','ем','е'],ь:['я','ю','ем','е','и']};
  const forms=endings[base.at(-1)];
  if(forms)return forms.some(suffix=>word===base.slice(0,-1)+suffix);
  return /[бвгджзклмнпрстфхцчшщ]$/u.test(base) && ['а','у','ом','е'].some(suffix=>word===base+suffix);
}
export function boardTitleMatches(title,reference){
  const name=normal(title);
  if(name===reference.name)return true;
  if(reference.literal)return false;
  // Неполное имя даёт список кандидатов. В кавычках учитываем точное название.
  const [given,surname,extra]=name.split(' ');
  const [first,last,other]=reference.name.split(' ');
  return !extra && !other && nameForm(given,first) && (!last || surname && nameForm(surname,last));
}
const aborted=()=>new DOMException('Черновик закрыт.','AbortError');
const safeHref=value=>{
  if(typeof value!=='string')return null;
  try {
    const url=new URL(value,location.href);
    return url.origin===location.origin && /\.html$/.test(url.pathname)?url.href:null;
  }catch{return null;}
};
const same=(a,b)=>a?.id===b?.id && a?.name===b?.name && a?.cloud===b?.cloud;

export function mountWorkspace(form,signal,changed,{detached=false,boardWorkspace=null,onMode=()=>{},template=null}={}) {
  const toolbar=node('div','','home-workspace');
  toolbar.hidden=true;
  const mode=node('select');
  mode.setAttribute('aria-label','Режим работы ИИ');
  mode.add(new Option('Агент','agent'));
  mode.add(new Option('План','plan'));
  mode.add(new Option('Чат','chat'));
  mode.title='Режим работы ИИ';
  const compactIcon=name=>window.MathhIcons.el(name,'home-toolbar-icon');
  const field=(select,icon)=>{
    const label=node('label','','home-toolbar-control');
    label.append(select,compactIcon(icon));
    return label;
  };
  const action=(text,icon,run)=>{
    const control=button('',run);
    control.className='home-toolbar-control';
    control.setAttribute('aria-label',text);
    control.title=text;
    control.append(node('span',text,'home-toolbar-label'),compactIcon(icon));
    return control;
  };
  const material=action('Выбрать доску','boards',()=>pickManually().catch(showProblem));
  const open=action('Показать редактор','pencil',()=>showEditor().catch(showProblem));
  const status=node('span','','home-workspace-status');
  status.setAttribute('role','status');
  const approval=node('select');
  approval.id='home-approval';
  const approvalControl=field(approval,'works');
  const boardApproval=node('select');
  boardApproval.id='home-board-approval';
  const boardApprovalControl=field(boardApproval,'check');
  boardApprovalControl.hidden=true;
  const library=action('Навыки','book',()=>{try{skills.open();}catch(error){showProblem(error);}});
  toolbar.append(field(mode,'effects'),approvalControl,boardApprovalControl,material,open);
  if(form)toolbar.append(library);
  if(form){
    const tools=node('div','','home-composer-tools');
    const attach=form.querySelector('.file-add');
    attach.before(tools);
    tools.append(attach,toolbar);
    form.append(status);
  }else if(!document.querySelector('link[href*="astra/home.css"]')){
    const styles=document.createElement('link');
    styles.rel='stylesheet';
    styles.href=new URL('./home.css?v=105',import.meta.url);
    document.head.append(styles);
  }
  const dialog=node('dialog','','home-target-dialog');
  dialog.setAttribute('aria-label','Выбор материала');
  if(form)form.after(dialog);
  const editor=node('section','','home-workspace-editor');
  editor.hidden=true;
  const closeEditor=button('Свернуть редактор',()=>toggleEditor(false));
  editor.append(closeEditor);
  if(form)document.body.append(editor);

  const picked=new Map();
  // Правки из интерфейса относятся только к последнему проверенному набору
  // этого диалога. Команда модели не может подложить свой индекс или карточки.
  const edits=new WeakMap();
  function editPick(thread,text){
    const state=scope(thread);
    const rows=picked.get(thread.id);
    if(!rows || !state.bank || state.pending || state.busy || state.batch)return;
    const change=text.trim().toLowerCase().match(/^(замени задание|оставь первые) (\d+|одно|два|три|четыре|пять)[.!]?$/u);
    if(!change)return;
    const n=Number(change[2]) || ['','одно','два','три','четыре','пять'].indexOf(change[2]);
    if(n<1 || n>rows.length)return;
    const replace=change[1]==='замени задание';
    const call={name:'platform_action',args:{kind:'task_pick',source:'fipi',number:state.bank.number,count:replace?rows.length:n}};
    edits.set(call,{rows,index:replace?n-1:null});
    return {call};
  }
  let live=null,client=null,frame=null,frameLife=null,decision=null;
  let streaming=false,modeRevision=0,manual=false;
  // Один комплект кнопок на экране. Черновики и их права на запись
  // принадлежат конкретному диалогу, даже когда его нет в DOM.
  const scopes=new Map();
  let sessionId;
  const defaultMode=()=>window.MathhThemeProfile?.aiWindow()?.chatMode==='chat'?'chat':'agent';
  function threadMode(thread){
    if(['chat','agent','plan'].includes(thread?.mode))return thread.mode;
    const last=thread?.turns?.findLast(turn=>typeof turn.agent==='boolean');
    return last ? (last.agent?'agent':'chat') : defaultMode();
  }
  function scope(thread){
    if(!scopes.has(thread))scopes.set(thread,{thread,target:thread?.target||null,
      busy:false,pending:null,version:0,mode:threadMode(thread)});
    return scopes.get(thread);
  }
  let active=scope(null),chosenRule=null;
  const skills=form && mountSkillEditor({session:()=>live,signal,
    async read(){
      const target=active.target;
      if(target?.kind!=='board')throw Error('Для пробы выберите доску и выделите объекты в редакторе.');
      const items=await (await workspace()).selection(target);
      if(!same(target,active.target))throw aborted();
      return items;
    },
    launch(rule){
      const input=form.querySelector('#question');
      if(input.value.trim() || form.querySelector('#chatFile').files.length)
        throw Error('Сохраните или отправьте текст в чате перед запуском.');
      chosenRule=rule.id;
      input.value=rule.command;
      input.dispatchEvent(new Event('input'));
      try{form.requestSubmit();}finally{chosenRule=null;}
    }
  });
  mode.value=active.mode;
  const render=()=>{
    const {target,busy,batch}=active;
    toolbar.hidden=live?.info.authorCards!==true;
    material.hidden=mode.value==='chat';
    library.hidden=mode.value!=='agent';
    approvalControl.hidden=mode.value==='chat';
    boardApprovalControl.hidden=mode.value==='chat' || approval.value!=='review';
    library.disabled=busy || batch || streaming || !!active.pending;
    const name=target?.name||'Выбрать доску';
    material.querySelector('.home-toolbar-label').textContent=name;
    material.setAttribute('aria-label',name);
    material.title=target?name:'Выбрать личную доску или презентацию';
    open.hidden=mode.value==='chat'||!target;
    open.disabled=material.disabled=mode.disabled=busy || batch || streaming;
  };
  const cancel=(state=active)=>{
    state.version++;
    state.planCards=null;
    if(state===active){
      decision?.reject();
      status.textContent='';
    }
    state.pending?.();
    state.pending=null;
    changed(state.thread);
  };
  const cancelAll=()=>{
    for(const state of scopes.values())if(state.pending || state.batch || state===active)cancel(state);
    resetFrame();
  };
  const blocked=()=>active.busy || active.batch;
  const lock=(on,state=active)=>{
    state.busy=on;
    if(state===active)render();
    changed(state.thread);
  };
  const showProblem=error=>{
    if(error.name!=='AbortError' && !signal.aborted)status.textContent=error.message;
  };
  const showApproval=mountApproval(approval,()=>live,showProblem,signal,boardApproval,visible=>{
    boardApprovalControl.hidden=!visible || mode.value==='chat';
  });
  const setTarget=(r,state=active)=>{
    state.target=r;
    if(state.thread)state.thread.target=r;
    if(state===active)render();
    changed(state.thread);
  };
  let releaseEditor;
  const toggleEditor=on=>{
    if(!on){releaseEditor?.();releaseEditor=null;}
    editor.hidden=!on;
    if(!frame)return;
    // Перестановка iframe перезагружает страницу. Положение меняет CSS.
    frame.classList.toggle('is-visible',on);
    frame.inert=!on;
    if(on)frame.removeAttribute('aria-hidden');
    else frame.setAttribute('aria-hidden','true');
    if(on)closeEditor.focus({preventScroll:true});
  };
  const resetFrame=()=>{
    toggleEditor(false);
    frameLife?.abort();
    frame?.remove();
    frameLife=frame=client=null;
  };
  async function workspace() {
    live?.guard();
    if(!live)throw aborted();
    if(!client){
      const session=live;
      frameLife=new AbortController();
      const f=frame=node('iframe','','home-workspace-frame');
      f.title='Редактор досок и презентаций Mathh';
      f.inert=true;
      f.setAttribute('aria-hidden','true');
      f.src=new URL('../boards.html?agent_workspace=1&v=stage2',import.meta.url);
      const closing=AbortSignal.any([signal,frameLife.signal,session.signal]);
      client=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Редактор досок не загрузился. Повторите попытку.')),18000);
        const done=(fn,value)=>{clearTimeout(timer);fn(value);};
        closing.addEventListener('abort',()=>done(reject,aborted()),{once:true});
        f.addEventListener('load',async()=>{
          try {
            const until=performance.now()+5000;
            while(!f.contentWindow?.MathhHomeBoard && !closing.aborted && performance.now()<until)
              await new Promise(resolve=>setTimeout(resolve,35));
            if(closing.aborted)throw aborted();
            session.guard();
            const api=await f.contentWindow?.MathhHomeBoard?.connect(session,closing);
            if(!api)throw Error('Редактор не подтвердил подключение.');
            done(resolve,api);
          }catch(error){done(reject,error);}
        },{once:true});
        document.body.append(f);
      }).catch(error=>{if(f===frame)resetFrame();throw error;});
    }
    return client;
  }
  async function resolve(kind,name,forceChoice=false,state=active,life,output,matchName,onlySelected=false) {
    const {target}=state;
    // Для команды на текущей доске проверяем ID прямо в её редакторе.
    // Фоновый редактор счёл бы её закрытой и мог бы начать отдельный перенос в облако.
    const here=!forceChoice && !name && kind==='board' && target?.kind==='board' && await boardWorkspace?.(target);
    life?.signal.throwIfAborted();
    if(here){
      const selected=here.list().find(r=>r.kind===kind && same(r,target));
      if(!selected)throw Error('Выбранная доска изменилась или недоступна. Выберите доску заново.');
      return selected;
    }
    const w=await workspace();
    life?.signal.throwIfAborted();
    const matching=()=>w.list().filter(r=>(!kind || r.kind===kind) && (!name || (matchName?matchName(r.name):normal(r.name)===normal(name))));
    if(!forceChoice && target && (!name || matchName?.(target.name))){
      const current=matching();
      const selected=current.find(r=>same(r,target));
      if(selected && (!name || current.length===1))return selected;
    }
    await w.refresh;
    life?.signal.throwIfAborted();
    const matches=matching();
    if(onlySelected){
      const current=matches.find(r=>same(r,target));
      if(current)return current;
      throw Error('Выбранная доска «'+target.name+'» недоступна. Выберите доску заново.');
    }
    if(name && !matches.length)throw Error('Материал «'+name+'» не найден среди доступных личных досок и презентаций.');
    if(name && matches.length===1 && !forceChoice)return matches[0];
    if(!forceChoice && !name && kind && target) {
      const current=matches.find(r=>same(r,target) || target.cloud && r.cloud===target.cloud);
      if (current) return current;
    }
    if(!matches.length)throw Error('В этом разделе пока нет личных материалов.');
    await w.schedule();
    life?.signal.throwIfAborted();
    if(state!==active){
      // Чужое окно выбора материала не должно перекрывать открытый чат.
      state.waiting=true;
      changed(state.thread);
      try{
        await new Promise((resume,reject)=>{
          const choose=button('Выбрать материал',()=>{
            if(state===active){choose.remove();resume();}
          });
          output.replaceChildren(choose,button('Отмена',()=>cancel(state)));
          life.signal.addEventListener('abort',()=>reject(aborted()),{once:true});
        });
      }finally{
        state.waiting=false;
        changed(state.thread);
      }
    }
    if(state!==active)throw aborted();
    return select(matching(),life?.signal);
  }
  function select(rows,stop,student=false){
    stop?.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const select=node('select'),info=node('p','Загружаю список досок…');
      info.setAttribute('role','status');
      select.setAttribute('aria-label',student?'Ученик':'Доска или презентация');
      select.disabled=true;
      const ordered=[];
      function update(rows,done){
        if(decision?.finish!==finish)return;
        // Время урока и облачный индекс могут прийти в разном порядке.
        // Сохраняем выбор по id, а не по позиции в обновившемся списке.
        const id=select.value;
        ordered.splice(0,ordered.length,...rows);
        select.replaceChildren(new Option(student?'Выберите ученика':'Выберите материал',''),...rows.map(r=>
          new Option([r.name,r.kind==='deck'?'Презентация':'',r.label].filter(Boolean).join(' · '),r.id)));
        select.value=rows.some(r=>r.id===id)?id:'';
        accept.disabled=!select.value;
        select.disabled=!ordered.length;
        info.textContent=done?(ordered.length?'':'Пока нет личных материалов.'):'Обновляю список из облака…';
        info.hidden=!info.textContent;
      }
      const accept=button('Выбрать',()=>{
        if(select.value!=='')finish(ordered.find(r=>r.id===select.value));
      },true);
      accept.disabled=true;
      select.onchange=()=>{accept.disabled=!select.value;};
      const dismiss=button('Отмена',()=>finish());
      function finish(result){
        if(decision?.finish!==finish)return;
        decision=null;
        stop?.removeEventListener('abort',cancelChoice);
        dialog.close();
        dialog.replaceChildren();
        if(!form)dialog.remove();
        if(result)resolve(result);else reject(aborted());
      }
      const cancelChoice=()=>finish();
      decision={finish,reject:cancelChoice};
      stop?.addEventListener('abort',cancelChoice,{once:true});
      dialog.oncancel=event=>{event.preventDefault();finish();};
      const heading=node('h2',student?'Уточните ученика':'Куда направить агента?');
      dialog.setAttribute('aria-label',student?'Уточните ученика':'Выбор материала');
      const buttons=node('div','','home-agent-buttons');
      buttons.append(accept,dismiss);
      dialog.replaceChildren(heading,select,info,buttons);
      if(!dialog.isConnected)document.body.append(dialog);
      dialog.showModal();
      if(rows)update(rows,true);
      else workspace().then(async w=>{
        if(decision?.finish!==finish)return;
        update(w.list(),false);
        await Promise.all([w.refresh,w.schedule()].map(async load=>{
          await load;
          if(decision?.finish===finish)update(w.list(),false);
        }));
        if(decision?.finish===finish)update(w.list(),true);
      }).catch(e=>{
        if(decision?.finish!==finish)return;
        info.hidden=false;
        info.textContent=ordered.length?'Не удалось обновить список из облака.':e.message;
      });
    });
  }
  // Начинаем загружать редактор при наведении или фокусе, пока учитель выбирает действие.
  const warm=()=>{if(!client && live && !blocked())workspace().catch(()=>{});};
  material.addEventListener('pointerenter',warm);
  material.addEventListener('focus',warm);
  async function pickManually(){
    if(blocked())return;
    cancel();
    const stamp=active.version;
    manual=true;
    lock(true);
    try{
      const selected=await select();
      if(stamp!==active.version)throw aborted();
      status.textContent='Открываю «'+selected.name+'»…';
      try{await (await workspace()).open(selected);}
      finally{if(stamp===active.version)status.textContent='';}
      if(stamp!==active.version)throw aborted();
      setTarget(selected);
      if(!editor.hidden)toggleEditor(true);
    }finally{manual=false;lock(false);}
  }
  async function showEditor(){
    const {target}=active;
    if(!target || blocked())return;
    const stamp=active.version;
    manual=true;
    lock(true);
    try{
      await (await workspace()).open(target,()=>{
        if(stamp!==active.version)throw aborted();
        toggleEditor(true);
        return new Promise(resolve=>{releaseEditor=resolve;});
      });
    }finally{manual=false;lock(false);}
  }
  mode.onchange=async()=>{
    active.mode=mode.value;
    if(active.thread){
      active.thread.mode=active.mode;
      active.thread.updated=Date.now();
    }
    cancel();
    if(mode.value==='chat')toggleEditor(false);
    render();
    const revision=++modeRevision,session=live;
    if(mode.value==='plan')return;
    try{
      await window.MathhThemeProfile?.writeAIWindow(session.user,{chatMode:mode.value});
    }catch(error){
      if(revision===modeRevision && session===live)showProblem(error);
    }
  };
  window.addEventListener('mathh:theme-profile',()=>{
    // Обновление палитры и подтверждений не должно снимать запрет записи в новом диалоге.
    if(!live || blocked() || streaming || active.pending || active.thread || active.mode==='plan')return;
    const next=defaultMode();
    if(next!==mode.value){active.mode=mode.value=next;render();}
  },{signal});
  signal.addEventListener('abort',()=>{
    cancelAll();dialog.remove();editor.remove();
  },{once:true});

  function record(state,outcome,turn,output) {
    const {thread}=state;
    if(outcome.target)setTarget(outcome.target,state);
    if(outcome.section && thread)thread.section=outcome.section;
    if(outcome.pair)turn.printPair=outcome.pair;
    if(outcome.section==='notes' && outcome.href){
      const url=new URL(outcome.href,location.href);
      if(url.pathname.endsWith('/notes.html'))turn.notesPDF=url.searchParams.get('s');
    }
    turn.outcome={message:outcome.message||'',href:safeHref(outcome.href),linkLabel:outcome.linkLabel,
      section:outcome.section,links:outcome.links?.map(l=>({...l,href:safeHref(l.href)})).filter(l=>l.href)};
    if(turn.trace && output.querySelector('.run-history'))output.querySelector('.home-agent-preview')?.remove();
    else output.replaceChildren();
    renderOutcome(turn,output,state.bank && state.bank===turn.selection);
    offerTemplate(turn,output);
    changed(thread);
  }
  // У загруженной истории не должно появляться новых кнопок действий.
  function offerTemplate(turn,output){
    if(turn.skill&&skills&&!turn.stopped&&!turn.error&&!turn.reference){
      const controls=node('div','','home-agent-buttons');
      controls.append(button('Уточнить навык',()=>{
        if(library.disabled||library.hidden||!active.thread?.turns.includes(turn))return;
        try{skills.refine(turn.skill);}catch(error){showProblem(error);}
      }));
      output.prepend(controls);
      return;
    }
    // Только выполненная правка личной доски. Текст учитель проверяет и меняет
    // отдельно, доступ к доске и параметры выполнения в шаблон не входят.
    if(!template||turn.reference||turn.stopped||turn.error||turn.file||turn.batch||turn.skillId||
        !turn.question||turn.question.length>1500||
        !(turn.outcome?.section==='boards'||turn.trace?.log?.some(row=>
          row.step==='done'&&row.status==='ok'&&row.command==='new_board'))||
        !(turn.applied||turn.trace?.saved&&turn.trace?.status==='done'))return;
    const controls=node('div','','home-agent-buttons');
    controls.append(button('Сделать шаблон',()=>template(turn)));
    output.append(controls);
  }
  function renderOutcome(turn,output,editable=false){
    if(turn.batch){
      for(const outcome of turn.batch.outcomes){
        const part=node('div');
        output.append(part);
        renderOutcome({outcome,trace:outcome.trace,selection:outcome.selection},part);
      }
      if(turn.batch.status)output.append(node('p',turn.batch.status));
      if(turn.batch.inFlight)renderOutcome({outcome:turn.batch.inFlight},output);
      return;
    }
    const value=turn.outcome;
    if(!value)return;
    if(turn.notesPDF){
      const controls=node('div','','home-agent-buttons'),status=node('p');
      status.setAttribute('role','status');
      const exportButton=button('Скачать конспект в PDF',async()=>{
        exportButton.disabled=true;
        const session=live;
        try{
          status.textContent='Готовлю PDF…';
          const {exportNotes}=await import('./notes-pdf.js');
          const count=await exportNotes(session,turn.notesPDF);
          status.textContent='PDF собран · страниц '+count+'.';
        }catch(e){status.textContent=e.message;}
        finally{exportButton.disabled=false;}
      });
      controls.append(exportButton,status);
      output.append(controls);
    }
    if(turn.printPair){
      const buttons=node('div','','home-agent-buttons'),status=node('p');
      status.setAttribute('role','status');
      for(const teacher of [false,true])buttons.append(button(teacher?'Ключи и разборы':'Печать без ответов',async()=>{
        const session=live;
        try{
          status.textContent='Готовлю листы…';
          const {printPair}=await import('./print-pair.js');
          await session.check();
          await printPair(turn.printPair,teacher,()=>session.guard(),workspace);
          status.textContent='';
        }catch(e){status.textContent=e.message;}
      }));
      output.append(buttons,status);
    }
    renderPicks(output,turn,editable?{bank:true}:null);
    if(turn.trace?.actions!=null && Array.isArray(turn.trace.log)){
      if(renderReceipt(output,turn.trace,value,safeHref(value.href),detached))return;
    }
    if(turn.selection && value.message){
      const text=node('details','','pick-text');
      text.append(node('summary','Условия текстом'),node('p',value.message));
      output.append(text);
    }else if(value.message)output.append(node('p',value.message));
    const links=(value.links||[]).slice();
    if(value.href)links.unshift({href:value.href,label:value.linkLabel||'Открыть в Mathh'});
    const basket=document.getElementById('basketToggle');
    if(value.section==='basket' && basket){
      output.append(button('Открыть Подборку',()=>basket.click()));
      return;
    }
    for(const entry of links){
      const href=safeHref(entry.href);
      if(!href)continue;
      const link=node('a',entry.label);
      link.href=href;
      if(detached){link.target='_blank';link.rel='noopener';}
      output.append(link);
    }
  }
  function runFor(thread,turn,check=()=>{}){
    const session=live,state=scope(thread),stamp=state.version,owner=session.user,model=session.info.model;
    return execution({session,sessionId,thread,request:turn.question||turn.text,effort:turn.effort,variant:turn.variant,composition:turn.composition===true,check(){
      if(live!==session || session.user!==owner || session.info.model!==model || state.version!==stamp ||
        !['agent','plan'].includes(state.mode) || state.mode!==thread.mode)
        throw Error('Аккаунт, модель или режим изменились. Начните заново.');
      check();
    }});
  }
  async function dispatch(current,call,text,turn,output,requestModel,checkScope=()=>{},settled=null,engine=runFor(current,turn,checkScope),onWrite=()=>{}) {
    const state=scope(current),stamp=state.version,session=live;
    const life=new AbortController();
    let modeAtStart=turn.mode||state.mode;
    const modeOf=()=>state.mode;
    let policy,timer,previewApproval=null,spent=0,since=null,expired=false,writing=false,paused=false,revision=0;
    let withdraw,autoWriting=false,changedDestination=false;
    const checkAccess=()=>{
      engine.scopeGuard();
      if(stamp!==state.version || session!==live || life.signal.aborted)throw aborted();
      checkScope();
      if(modeAtStart!==state.mode || current.mode!==state.mode)
        throw Error('Режим изменился. Начните заново.');
      if(previewApproval!==null && approvalLevel(session)<previewApproval ||
        autoWriting && !canAutoApply(session,previewApproval,call,false,turn.boardTasksAuto))
        throw Error('Изменились разрешения. Начните заново.');
    };
    const check=()=>{
      checkAccess();
      if(policy && (expired || spent+(since===null?0:performance.now()-since)>=policy.timeout))
        throw Error('Время действия истекло. Проверьте результат.');
      if(policy)engine.authorize(call,modeOf(),'preview');
    };
    function settle(status,message){
      withdraw?.();
      stopClock();
      engine.event(status,status==='done'?'ok':'stop');
      turn.trace=engine.trace();
      if(settled)settled(status,message);
      else engine.stop();
    }
    const stopClock=()=>{
      clearTimeout(timer);
      if(since!==null){
        const elapsed=performance.now()-since;
        spent+=elapsed;
        engine.spend(elapsed);
      }
      since=null;
    };
    const startClock=()=>{
      stopClock();
      since=performance.now();
      timer=setTimeout(()=>{
        if(state.pending!==clear)return;
        expired=true;
        const message=writing?'Нужна сверка. Время записи истекло. Проверяю фактическое состояние.':
          'Время действия истекло. Проверьте результат перед новым поручением.';
        if(writing){progressNode.textContent=message;return;}
        state.pending=null;
        life.abort();
        output.textContent=message;
        settle('failed',message);
        lock(false,state);
      },Math.max(0,Math.min(policy.timeout-spent,engine.timeLeft())));
    };
    const executor=engine.modelSession({
      ...session,guard:check,
      async check(){check();await session.check();check();},
      readGuard:checkAccess,
      post:(action,args,stop)=>requestModel(action,args,AbortSignal.any([life.signal,...(stop?[stop]:[])]))
    });
    let progressNode=output;
    const progress=message=>{check();progressNode.textContent=message;};
    const choose=async(kind,name)=>{
      if(kind==='board' && state.compositionTarget){
        if(!same(state.target,state.compositionTarget))throw Error('Доска большого поручения изменилась.');
        const selected=await resolve('board',null,false,state,life,output,null,true);
        check();
        if(!same(selected,state.compositionTarget))throw Error('Не подтверждена доска большого поручения.');
        return selected;
      }
      const ref=kind==='board' && boardReference(text,addsBoardTasks(call));
      const previousTarget=state.target;
      // При прямой ссылке на выбранную доску ID уже известен. Название,
      // добавленное моделью от себя, не должно переносить команду в другой материал.
      if(kind==='board'&&!ref&&previousTarget?.kind==='board'&&
        /(?:^|\s)на\s+(?:выбранн(?:ой|ую)|текущ(?:ей|ую)|эт(?:ой|у))\s+доск[еу](?=\s|$|[.,])/iu.test(text)&&
        !/друг|вторую|новую|вместо|кроме|\sне\s+на\s/iu.test(text))name=null;
      const named=name && normal(text).includes(normal(name))?name:null;
      const taskBoard=kind==='board' && addsBoardTasks(call) && previousTarget?.kind==='board';
      const useReference=ref && (taskBoard || !name || normal(name)===ref.name || boardTitleMatches(name,ref));
      const conflict=taskBoard && (useReference?!boardTitleMatches(state.target.name,ref):
        !!named && normal(named)!==normal(state.target.name));
      const another=taskBoard && /(?:другую|новую|иную|вторую|другой)\s+доск/iu.test(text);
      if(another && !conflict)throw Error('Выберите другую доску для заданий.');
      // Неоднозначное имя, которое учитель явно произнёс, по-прежнему проверяем
      // по списку; простой запрос без имени закреплён за выбранным ID.
      const partial=useReference && !ref.literal && ref.name!==normal(previousTarget?.name);
      const selected=taskBoard && !conflict && !partial;
      stopClock();
      const r=await resolve(kind,selected?null:useReference?ref.name:named,
        !selected && Boolean(name && !named && !useReference),state,life,output,
        !selected && useReference?title=>boardTitleMatches(title,ref):null,selected);
      startClock();
      check();
      changedDestination=taskBoard && !same(r,previousTarget);
      setTarget(r,state);
      return r;
    };
    const env={session:executor,workspace,boardWorkspace,thread:current,choose,progress,request:text,edit:edits.get(call),
      async picked(){
        if(!picked.has(current.id) && current.pickedCount){
          const rows=await (await workspace()).picked(current.id);
          check();
          if(Array.isArray(rows))picked.set(current.id,rows);
        }
        return picked.get(current.id);
      },
      async setPicked(rows){
        check();
        if(modeOf()==='plan'){state.planCards=structuredClone(rows);return;}
        const w=await workspace();
        check();
        await w.picked(current.id,rows);
        check();
        picked.set(current.id,rows);
        current.pickedCount=rows.length;
      }};
    const clear=()=>{
      if(writing)return;
      stopClock();life.abort();
      output.replaceChildren(node('p','Черновик закрыт.'));
      settle('cancelled');
    };
    state.pending=clear;
    lock(true,state);
    try{
      policy=engine.authorize(call,modeOf(),'preview');
      engine.step();
      startClock();
      await executor.check();
      let prepared;
      if(call.name==='platform_action')prepared=await platformAction(call.args,env);
      else {
        const w=await workspace();
        const r=call.name==='new_board'?null:await choose('board',call.args.target||call.args.board);
        let watch;
        if(state.compositionTarget && call.name==='author_cards'){
          watch=await w.inspect(r);
          watch.format=call.args.format||'interactive';
          watch.expectedCount=call.args.items.length;
          watch.reviews=turn.authorReviews;
        }
        prepared=await w.prepareBoard(current.id,r,call,text,progress,check,watch);
      }
      check();
      if(!prepared?.apply && !prepared?.prepare){
        verifyOutcome(policy,prepared,false);
        state.pending=null;
        if(prepared.selection){
          rememberPick(turn,prepared.selection,prepared.number??call.args.number,state.target);
          state.bank=modeOf()==='agent' && call.args.kind==='task_pick' && call.args.source!=='generator'?turn.selection:null;
        }
        settle(prepared?.needsInput?'question':'done',prepared?.message);
        record(state,prepared,turn,output);
        return;
      }
      if(policy.effect!=='write')throw Error('Команда чтения не может применять изменения.');
      previewApproval=Math.min(turn.approval??0,approvalLevel(session));
      const pane=node('div','','home-agent-preview');
      const summary=node('p','','home-agent-summary');
      const error=node('p','','home-agent-error');
      error.setAttribute('role','status');
      progressNode=error;
      const actions=node('div','','home-agent-buttons');
      pane.addEventListener('placementchange',e=>{
        withdraw?.();
        if(!e.target.hasAttribute('data-invalid'))notify();
        const apply=actions.querySelector('.primary');
        if(apply)apply.disabled=e.target.hasAttribute('data-invalid');
      });
      const editable=prepared.prepare?prepared:null;
      for(const child of [prepared.detail,prepared.preview])if(child?.nodeType===1)pane.append(child);
      pane.append(summary,error,actions);
      output.replaceChildren(pane);
      const log=title=>{
        turn.trace=engine.trace();
        historyLine(output,turn.trace,title);
      };
      const dismiss=()=>{if(state.pending!==clear || state.busy)return;cancel(state);};
      const prepare=async(skip=false,automatic=false)=>{
        if((!automatic && state.busy) || state.pending!==clear)return;
        lock(true,state);startClock();
        error.textContent='';
        try{
          await executor.check();
          const next=await prepared.prepare(skip);
          check();
          if(!next){error.textContent='Сверьте отмеченные условия и ключи.';return;}
          prepared=next;
          error.textContent='';
          review();
        }catch(e){editable.edit();if(e.name!=='AbortError')error.textContent=e.message;}
        finally{stopClock();if(!automatic && !life.signal.aborted)lock(false,state);}
      };
      const mayAuto=()=>!turn.file && modeOf()==='agent' && !paused && !changedDestination &&
        !(addsBoardTasks(call) && requestsBoardPreview(text)) && canAutoApply(session,previewApproval,call,false,turn.boardTasksAuto);
      const apply=async(automatic=false)=>{
        if((!automatic && state.busy) || state.pending!==clear)return;
        lock(true,state);startClock();
        actions.replaceChildren();
        error.textContent=automatic?'Сохраняю автоматически…':'Сохраняю…';
        try{
          await executor.check();
          if(automatic && !mayAuto()){error.textContent='';review();return;}
          if(paused)return;
          writing=true;
          autoWriting=automatic;
          const result=await engine.apply(call,modeOf(),prepared,{
            started:prepared.started,
            onStart(){
              turn.outcome={message:'Начата запись. Проверьте результат перед повтором.',href:prepared.href};
              onWrite(turn.outcome);
              log('Сохранение');
              changed(current);
            }
          });
          turn.applied=true;
          state.pending=null;
          settle('done');
          record(state,result,turn,output);
        }catch(e){
          if(e.name==='AbortError'){
            if(state.pending===clear)state.pending=null;
            settle('cancelled');
            return;
          }
          error.textContent=e.message;
          if(e.replacement){prepared=e.replacement;review();}
          else {
            state.pending=null;
            settle(e.outcome?'uncertain':'failed',e.message);
            record(state,e.outcome||{message:e.message},turn,output);
          }
        }finally{writing=autoWriting=false;stopClock();if(!life.signal.aborted)lock(false,state);}
      };
      const skip=button('Пропустить сверку',()=>prepare(true));
      const showSkip=()=>{skip.hidden=!editable?.warnings() || prepared!==editable;};
      editable?.preview.addEventListener('reviewchange',showSkip);
      function summaryText(){
        const description=prepared.summary || (typeof prepared.preview==='string'?prepared.preview:'');
        const count=addsBoardTasks(call)?(prepared.set?.rows?.length ?? prepared.pages?.reduce((total,page)=>total+page.items.length,0)):0;
        return [prepared.target?'Доска «'+prepared.target.name+'»':'',
          count?'Заданий к добавлению · '+count:'',description].filter(Boolean).join('\n');
      }
      function notify(){
        withdraw?.();
        if(state.pending===clear && !paused && modeOf()==='agent' && !prepared.prepare){
          withdraw=prepared.notify?.(actions,()=>{
            if(state.pending===clear && !state.busy)cancel(state);
          });
        }
      }
      function review(automatic=false){
        withdraw?.();
        pane.querySelector('.mai-place')?.remove();
        if(prepared.picker)summary.before(prepared.picker(next=>{
          if(state.busy || state.pending!==clear)throw aborted();
          prepared=next;
          summary.textContent=summaryText();
        }));
        summary.textContent=summaryText();
        const stamp=++revision;
        const action=(label,fn,primary=false)=>button(label,()=>{
          if(state.pending===clear && revision===stamp && !state.busy)fn();
        },primary);
        if(paused){
          log('Пауза');
          actions.replaceChildren(action('Продолжить',()=>{paused=false;engine.event('resume','ok');review();},true),
            action('Отмена',dismiss));
          return;
        }
        log(modeOf()==='plan'?'План · без записи':'Жду подтверждения');
        if(modeOf()==='plan'){
          actions.replaceChildren(action('Передать агенту',async()=>{
            lock(true,state);startClock();
            try{
              await executor.check();
              if(state!==active)throw aborted();
              modeAtStart=state.mode=current.mode=mode.value='agent';
              onMode('agent');render();changed(current);
              engine.event('handoff','ok','explicit');
              review();
            }catch(e){error.textContent=e.message;}
            finally{stopClock();lock(false,state);}
          },true));
        }else actions.replaceChildren(action(prepared.prepare?(prepared.reviewLabel||'Проверить карточки'):'Подтвердить',
          prepared.prepare?()=>prepare():()=>apply(),true),skip);
        actions.append(action('Пауза',()=>{paused=true;engine.event('paused','wait');review();}),action('Отмена',dismiss));
        showSkip();
        if(!automatic)notify();
        if(editable && prepared!==editable)actions.append(action('Редактировать',()=>{
          prepared=editable;editable.edit();review();
        }));
      }
      engine.event('draft','ok');
      review(mayAuto());
      if(mayAuto()){
        if(editable)await prepare(false,true);
        if(state.pending===clear && !prepared.prepare && mayAuto())await apply(true);
      }
    }catch(error){
      if(state.pending===clear){
        state.pending=null;
        output.replaceChildren(node('p',error.name==='AbortError'?'Черновик закрыт.':error.message));
        settle(error.name==='AbortError'?'cancelled':'failed',error.message);
      }
    }finally{stopClock();if(!life.signal.aborted)lock(false,state);}
  }

  // Большое поручение готовится целиком, привязывается к одному ID, затем
  // использует обычные предпросмотры и квитанции по каждому блоку.
  async function dispatchComposition(current,plan,text,turn,output,requestModel,engine){
    const state=scope(current),stamp=state.version,session=live;
    const life=new AbortController();
    const total=plan.blocks.length;
    const batch=turn.batch={outcomes:[],status:'',total,completed:0};
    const summary=node('p','');
    summary.setAttribute('role','status');
    const outline=node('ol');
    const formatLabels={interactive:'карточки с ответом',image:'картинки',text:'текст'};
    const sourceLabels={fipi:'Банк ФИПИ',generator:'Генератор',author:'Авторские задания'};
    for(const block of plan.blocks)outline.append(node('li',`${sourceLabels[block.source]} · ${block.count} · ${formatLabels[block.format]}${block.number?' · ОГЭ №'+block.number:''}`));
    output.append(summary,outline);
    const check=()=>{
      engine.scopeGuard();
      life.signal.throwIfAborted();
      if(live!==session || state.version!==stamp || state.compositionTarget && !same(state.target,state.compositionTarget))throw aborted();
    };
    const say=message=>{summary.textContent=batch.status=message;changed(current);};
    state.batch=true;
    state.pending=()=>life.abort();
    changed(current);
    try{
      say('Проверяю доску для всех блоков…');
      const reference=boardReference(text,true),old=state.target;
      const match=reference?title=>boardTitleMatches(title,reference):undefined;
      const target=await resolve('board',reference?.name||null,!!(reference&&old&&!match(old.name)),state,life,output,match);
      check();
      const references=plan.blocks.map(block=>boardReference(block.instruction,true)).filter(Boolean);
      if(references.some(ref=>!boardTitleMatches(target.name,ref))){
        turn.clarified=true;
        turn.compositionRequest=text;
        say('В поручении указаны разные доски. Уточните одну доску для всех блоков. На доске ничего не изменилось.');
        return;
      }
      setTarget(target,state);
      state.compositionTarget={...target};
      const w=await workspace();
      check();
      const prepared=[];
      const seen=[];
      // Сначала проверяем состав всех блоков. Последняя подборка диалога
      // не используется для подготовки соседнего блока.
      for(const [index,block] of plan.blocks.entries()){
        check();
        if(block.source==='author'){
          let ready=block;
          preflight([ready.call],state.mode,session);
          if(!await w.checkAuthor(ready.call.args,ready.reviews)){
            say(`Повторно готовлю авторские задания блока ${index+1}…`);
            const model=engine.modelSession({info:session.info,guard:check,reasoningEffort:()=>turn.effort||undefined,post:requestModel},0,true);
            ready=await engine.active(()=>generateBlock(model,block,say,'Независимое решение не подтвердило ключ. Составь новый однозначный набор с короткими правильными ответами.'));
            check();
            preflight([ready.call],state.mode,session);
            if(!await w.checkAuthor(ready.call.args,ready.reviews)){
              turn.clarified=true;
              turn.compositionRequest=text;
              turn.compositionPendingBlock=index+1;
              say(`Блок ${index+1}: не удалось подтвердить ключи. Уточните требования к авторским заданиям. На доске ничего не изменилось.`);
              return;
            }
          }
          prepared.push(ready);
          continue;
        }
        say(`Подбираю задания блока ${index+1} из ${total}…`);
        const call={name:'platform_action',args:{kind:'task_pick',source:block.source,number:block.number,count:block.count}};
        const instruction=block.instruction.replace(/доск[ауеи]\s+[«"][^»"]+[»"]/giu,'');
        const differentTypes=/разн\S*\s+тип|без повторов типов/iu.test(instruction);
        const types=block.number===9&&/линейн/iu.test(instruction)?['p1','p2','p3','p4','p5','p6','p7','p8']:[];
        const rows=await engine.active(()=>engine.read(call,'agent',()=>w.catalog('',block.count,block.number,block.source,{exclude:structuredClone(seen),types,differentTypes})));
        check();
        const unique=new Set(rows.map(row=>row.id));
        const rowType=row=>row.catalogue?.type||row.generated?.type;
        const condition=row=>JSON.stringify([row.blocks,row.options]);
        const hasDuplicate=rows.some((row,i)=>[...seen,...rows.slice(0,i)].some(old=>old.id===row.id||condition(old)===condition(row)));
        if(rows.length!==block.count || unique.size!==rows.length || hasDuplicate ||
          differentTypes && new Set(rows.map(rowType)).size!==rows.length || rows.some(row=>!row.id||!row.blocks?.length||row.answer==null||
          types.length&&!types.includes(rowType(row))||
          block.source==='fipi'&&(row.id!=='oge'+block.number+'-'+row.fipi||!/^ФИПИ\s/u.test(row.source))||
          block.source==='generator'&&(row.fipi||row.generated?.page!=='oge'+block.number||!/генератор Mathh/iu.test(row.source)))){
          turn.clarified=true;
          turn.compositionRequest=text;
          turn.compositionPendingBlock=index+1;
          say(`Блок ${index+1}: найдено ${rows.length} из ${block.count}. Уточните количество или условия подбора. На доске ничего не изменилось.`);
          return;
        }
        seen.push(...rows);
        prepared.push({...block,rows:structuredClone(rows)});
      }
      // Предпросмотр каждого блока открывается после сохранения предыдущего.
      // Последовательная запись защищает общую раскладку и сохраняет порядок.
      for(const [index,block] of prepared.entries()){
        check();
        say(`Блок ${index+1} из ${total}. Выполнено ${index} из ${total}.`);
        const part=node('div','');
        part.append(node('p',`${sourceLabels[block.source]} · ${block.count} · ${formatLabels[block.format]}`));
        const container=node('div','');part.append(container);output.append(part);
        let call=block.call;
        if(block.rows){
          picked.set(current.id,structuredClone(block.rows));
          current.pickedCount=block.rows.length;
          state.bank=null;
          call={name:'platform_action',args:{kind:'board_from_pick',format:block.format,title:sourceLabels[block.source]+' · ОГЭ №'+block.number}};
        }
        const step={approval:turn.approval,boardTasksAuto:turn.boardTasksAuto,mode:turn.mode,question:block.instruction,authorReviews:block.reviews};
        const result=await new Promise(resolve=>{
          dispatch(current,call,block.instruction,step,container,requestModel,check,(status,message)=>resolve({status,message}),engine,
            outcome=>{batch.inFlight=outcome;}).catch(error=>resolve({status:'failed',message:error.message}));
        });
        delete batch.inFlight;
        if(step.outcome)batch.outcomes.push({...step.outcome,trace:step.trace,selection:step.selection});
        if(result.status!=='done'){
          say(`Выполнено ${batch.completed} из ${total}. Блок ${index+1}: ${result.message||'остановлен'}`);
          return;
        }
        if(!step.outcome || !step.applied || !same(state.target,target))throw Error('Не подтверждена запись блока на выбранной доске.');
        batch.completed++;
        turn.applied=true;
      }
      say(`Выполнено ${total} из ${total} блоков. Доска «${target.name}».`);
    }catch(error){
      say(`Выполнено ${batch.completed} из ${total}. ${error.message}`);
    }finally{
      turn.trace=engine.trace();
      engine.stop();
      state.pending=null;
      state.compositionTarget=null;
      state.batch=false;
      lock(false,state);
      changed(current);
    }
  }

  async function dispatchBatch(current,calls,text,turn,output,requestModel,checkScope=()=>{},engine=runFor(current,turn,checkScope)) {
    const state=scope(current),stamp=state.version;
    const total=calls.length;
    const batch=turn.batch={outcomes:[],status:'',total,completed:0};
    const summary=node('p','');
    summary.setAttribute('role','status');
    output.append(summary);
    try{preflight(calls,state.mode,live);}
    catch(error){summary.textContent=batch.status=error.message;return;}
    state.batch=true;
    changed(current);
    try {
      for (const [index,call] of calls.entries()) {
        const label=`Действие ${index+1} из ${total}`;
        summary.textContent=batch.status=`${label}. Выполнено ${index} из ${total}.`;
        if(state.version!==stamp)throw aborted();
        checkScope();
        const container=node('div','');
        output.append(container);
        // Свой предпросмотр и квитанция на каждую команду. Следующая ждёт подтверждения предыдущей.
        const step={approval:turn.approval,boardTasksAuto:turn.boardTasksAuto,mode:turn.mode};
        const {status,message}=await new Promise(resolve=>{
          dispatch(current,call,text,step,container,requestModel,checkScope,(status,message)=>resolve({status,message}),engine,
            outcome=>{batch.inFlight=outcome;}).catch(error=>resolve({status:'failed',message:error.message}));
        });
        delete batch.inFlight;
        if(status!=='done'){
          if(status==='question')summary.textContent=batch.status=`Выполнено ${index} из ${total}. Нужно уточнение.`;
          else if(status==='cancelled')summary.textContent=batch.status=`Остановлено. Выполнено ${index} из ${total}.`;
          else summary.textContent=batch.status=`Выполнено ${index} из ${total}. ${label}: ${message}`;
          if(step.outcome)batch.outcomes.push({...step.outcome,trace:step.trace,selection:step.selection});
          else if(status==='question' && message)batch.outcomes.push({message});
          return;
        }
        batch.completed++;
        if(step.outcome)batch.outcomes.push({...step.outcome,trace:step.trace,selection:step.selection});
        if(step.applied)turn.applied=true;
      }
      summary.textContent=batch.status=`Выполнено ${total} из ${total}.`;
    }catch{
      summary.textContent=batch.status=`Остановлено. Выполнено ${batch.completed} из ${total}.`;
    }finally{
      turn.trace=engine.trace();
      engine.stop();
      state.batch=false;
      if(state===active)render();
      changed(current);
    }
  }

  function harness(thread,turn,output,rules,checkSource=()=>{}){
    const state=scope(thread),session=live,stamp=state.version;
    let target=state.target && {...state.target};
    let modeAtStart=turn.mode;
    const owner=session.user;
    if(!rules)state.bank=null;
    // В параллельных диалогах каждый запуск сохраняет свой выбор модели до последнего шага.
    const question=turn.text||turn.question;
    const lesson=!rules && lessonPrepRequest(question);
    const boardRun=!rules && !lesson;
    const scoped={...session,get info(){return session.info;},
      ...(boardRun && {boardTasksAuto:turn.boardTasksAuto,boardTaskPreview:requestsBoardPreview(question)}),
      ...(turn.variant && {post:(action,args,stop)=>session.post(action,{...args,variant:turn.variant},stop)})};
    const scopeCheck=()=>{
      checkSource();
      if(state.version!==stamp || state.task!==task || live!==session || session.user!==owner ||
        !['agent','plan'].includes(modeAtStart) || state.mode!==modeAtStart || thread.mode!==modeAtStart ||
        !same(state.target,target) || state.target?.kind!==target?.kind)
        throw Error('Диалог, аккаунт, режим или доска изменились. Начните заново.');
      // Отзыв автоматического добавления может прийти уже во время записи.
      if(boardRun && turn.approval===1 && turn.boardTasksAuto && !boardTasksAuto(session))
        throw Error('Изменились разрешения на добавление заданий. Начните заново.');
    };
    const ref=boardReference(question,boardRun);
    const editor=boardWorkspace && target?.kind==='board' && (!ref || ref.literal && boardTitleMatches(target.name,ref))?
      async()=>await boardWorkspace(target)||workspace():workspace;
    const task=(rules?startSkill:lesson?startLessonPrep:startHarness)({session:scoped,sessionId,thread,turn,output,workspace:editor,target,rules,scopeCheck,
      async selectStudent(spec,stop){
        scopeCheck();
        await session.check();
        const rows=await CabinetCloud.listStudents();
        scopeCheck();
        stop.throwIfAborted();
        const expected=normal(spec.name).split(' ');
        const candidates=rows.filter(row=>{
          const name=normal(row.name);
          if(row.archived_at)return false;
          if(spec.literal)return name===normal(spec.name);
          const words=name.split(' ');
          return expected.length<=words.length && expected.every((word,i)=>nameForm(words[i],word));
        });
        if(!candidates.length)throw Error('Ученик «'+spec.name+'» не найден. Уточните имя в кабинете.');
        if(candidates.length===1)return candidates[0];
        if(state!==active || decision)throw Error('Откройте исходный диалог, чтобы выбрать ученика.');
        return select(candidates.map(row=>({...row,label:[row.grade && row.grade+' класс',row.exam,
          candidates.some(other=>other.id!==row.id && other.name===row.name && other.grade===row.grade && other.exam===row.exam)?
            String(row.id).slice(-8):''].filter(Boolean).join(' · ')})),stop,true);
      },
      async selectBoard(stop){
        scopeCheck();
        const chosen=await resolve('board',null,true,state,{signal:stop},output);
        scopeCheck();
        target={...chosen};
        setTarget(target,state);
        return {target,editor:await workspace()};
      },
      async bindTarget(w,signal){
        scopeCheck();
        if(/(?:другую|новую|иную|вторую|другой)\s+доск/iu.test(question) ||
          target && target.kind!=='board')
          throw Error('Название отличается от выбранной доски. Выберите нужную доску заново.');
        if(!ref){
          if(!lesson || target)return target;
          const chosen=await resolve('board',null,false,state,{signal},output);
          scopeCheck();
          target={...chosen};
          setTarget(target,state);
          return target;
        }
        const matching=title=>boardTitleMatches(title,ref);
        const conflict=Boolean(target && !matching(target.name));
        if(target && ref.literal && !conflict)return target;
        // При явном конфликте смена закреплённой цели требует выбора преподавателя.
        const chosen=await resolve('board',ref.name,conflict,state,{signal},output,matching);
        scopeCheck();
        target={...chosen};
        setTarget(target,state);
        return target;
      },
      transfer(){
        if(state!==active || state.task!==task || modeAtStart!=='plan' || mode.value!=='plan')
          throw Error('Откройте исходный план. Передача остановлена.');
        modeAtStart=state.mode=thread.mode=mode.value='agent';
        thread.updated=Date.now();
        onMode('agent');
        render();
        changed(thread);
      },
      lock:value=>{if(state.task===task)lock(value,state);},
      finish(result){
        if(state.task!==task)return;
        state.task=state.pending=null;
        record(state,result,turn,output);
        lock(false,state);
      }
    });
    state.task=task;
    state.pending=task.cancel;
    return task.start();
  }

  function setMode(value){
    if(value!==active.mode){
      cancel();
      active.mode=mode.value=value;
      render();
    }
    if(active.thread)active.thread.mode=value;
  }
  return {cancel,blocked,runFor,setMode,editPick,dispatch,dispatchBatch,dispatchComposition,renderOutcome,harness,answer:text=>active.task?.answer(text),
    skills:(text,id)=>locate(live,text,id),
    chosen:()=>chosenRule,
    draft(text){
      if(!skills || library.disabled || library.hidden)return false;
      const match=text.match(/^(?:создай|сохрани|запиши|запомни|добавь)\s+(?:(?:новый|мой|как|личный|черновик)\s+)?навык(?:а)?(?:\s*[:—-]\s*|\s+|$)([\s\S]*)$/iu);
      if(!match)return false;
      skills.open(match[1]);
      return true;
    },
    approval:()=>approvalSnapshot(live),
    stopRuns(){for(const state of scopes.values())if(state.task)cancel(state);},
    picking:()=>manual,
    status(item){
      const state=scopes.get(item);
      return state?.waiting?'Выбрать':state?.busy?'Работает':state?.pending?'Проверить':state?.batch?'Работает':'';
    },
    target:()=>active.target,
    tools:(thread,text)=>workspaceTools(thread,scope(thread).target,text),
    setInitialTarget(value){setTarget(value);},
    setStreaming(value){streaming=value;render();},
    setSession(session){
      if(live===session)return;
      skills?.close();
      cancelAll();
      live=session;
      sessionId=crypto.randomUUID();
      showApproval();
      if(!active.thread && active.mode!=='plan')active.mode=mode.value=defaultMode();
      render();
    },
    setThread(item){
      if(item===active.thread)return;
      toggleEditor(false);
      status.textContent='';
      if(!item)scopes.delete(null);
      active=scope(item);
      mode.value=active.mode;
      if(item && form)item.mode=active.mode;
      render();
    },
    mode:()=>mode.value,
    active:()=>live?.info.authorCards===true && ['agent','plan'].includes(mode.value),
    async request(thread,text){
      const {target}=scope(thread);
      let context={board:target?.kind==='board'?target:null};
      if(target?.kind==='board')context=await (await workspace()).context(thread.id,target);
      return {context,active:context.intent,workspace:semanticWorkspaceTools(thread,target,text,!live.info.cloud && /(?:^|[-_])(?:[0-9](?:\.\d+)?|1[0-6])b(?:[-_]|$)/i.test(live.info.model))};
    },
    newThread(item){
      item.target=active.target;
      item.mode=active.mode;
      this.setThread(item);
    }
  };
}
