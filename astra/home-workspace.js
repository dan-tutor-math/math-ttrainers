import {platformAction,workspaceTools} from './home-actions.js';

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
const aborted=()=>new DOMException('Черновик закрыт.','AbortError');
const safeHref=value=>{
  if(typeof value!=='string')return null;
  try {
    const url=new URL(value,location.href);
    return url.origin===location.origin && /\.html$/.test(url.pathname)?url.href:null;
  }catch{return null;}
};
const same=(a,b)=>a?.id===b?.id && a?.name===b?.name && a?.cloud===b?.cloud;

export function mountWorkspace(form,signal,changed,{detached=false}={}) {
  const toolbar=node('div','','home-workspace');
  toolbar.hidden=true;
  const mode=node('select');
  mode.setAttribute('aria-label','Режим работы ИИ');
  mode.add(new Option('Агент','agent'));
  mode.add(new Option('Чат','chat'));
  const material=button('Выбрать доску',()=>pickManually().catch(showProblem));
  const open=button('Показать редактор',()=>showEditor().catch(showProblem));
  const status=node('span','','home-workspace-status');
  status.setAttribute('role','status');
  toolbar.append(mode,material,open,status);
  form.append(toolbar);

  const dialog=node('dialog','','home-target-dialog');
  dialog.setAttribute('aria-label','Выбор материала');
  form.after(dialog);
  const editor=node('section','','home-workspace-editor');
  editor.hidden=true;
  const closeEditor=button('Свернуть редактор',()=>toggleEditor(false));
  editor.append(closeEditor);
  document.body.append(editor);

  const picked=new Map();
  let live=null,thread=null,target=null,client=null,frame=null,frameLife=null,decision=null,pending=null;
  let busy=false,streaming=false,version=0,modeRevision=0;
  let initial=null;
  const render=()=>{
    toolbar.hidden=live?.info.authorCards!==true;
    material.hidden=mode.value==='chat';
    material.textContent=target?.name||'Выбрать доску';
    material.title=target?target.name:'Выбрать личную доску или презентацию';
    open.hidden=mode.value==='chat'||!target;
    open.disabled=material.disabled=mode.disabled=busy || streaming;
  };
  const cancel=()=>{
    version++;
    if(decision)decision.reject();
    pending?.();
    pending=null;
    status.textContent='';
  };
  const blocked=()=>busy;
  const lock=on=>{
    busy=on;
    render();
    changed();
  };
  const showProblem=error=>{
    if(error.name!=='AbortError' && !signal.aborted)status.textContent=error.message;
  };
  const setTarget=r=>{
    target=r;
    if(thread)thread.target=r;
    render();
    changed();
  };
  const toggleEditor=on=>{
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
      f.src=new URL('../boards.html?agent_workspace=1',import.meta.url);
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
  async function resolve(kind,name,forceChoice=false) {
    const w=await workspace();
    const matches=w.list().filter(r=>(!kind || r.kind===kind) && (!name || normal(r.name)===normal(name)));
    if(name && !matches.length)throw Error('Материал «'+name+'» не найден среди доступных личных досок и презентаций.');
    if(name && matches.length===1)return matches[0];
    if(!forceChoice && !name && kind && target) {
      const current=matches.find(r=>same(r,target) || target.cloud && r.cloud===target.cloud);
      if (current) return current;
    }
    return select(matches);
  }
  function select(rows){
    if(!rows.length)throw Error('В этом разделе пока нет личных материалов.');
    return new Promise((resolve,reject)=>{
      const select=node('select');
      select.setAttribute('aria-label','Доска или презентация');
      const ordered=rows.sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name,'ru'));
      select.add(new Option('Выберите материал',''));
      ordered.forEach((r,i)=>select.add(new Option(r.name+' · '+(r.kind==='deck'?'Презентация · ':'')+r.label,String(i))));
      const accept=button('Выбрать',()=>{
        if(select.value!=='')finish(ordered[Number(select.value)]);
      },true);
      accept.disabled=true;
      select.onchange=()=>{accept.disabled=!select.value;};
      const dismiss=button('Отмена',()=>finish());
      function finish(result){
        if(!decision)return;
        decision=null;
        dialog.close();
        dialog.replaceChildren();
        if(result)resolve(result);else reject(aborted());
      }
      decision={reject:()=>finish()};
      dialog.oncancel=event=>{event.preventDefault();finish();};
      const heading=node('h2','Куда направить агента?');
      const buttons=node('div','','home-agent-buttons');
      buttons.append(accept,dismiss);
      dialog.replaceChildren(heading,select,buttons);
      dialog.showModal();
      select.focus();
    });
  }
  async function pickManually(){
    if(busy)return;
    cancel();
    const stamp=version;
    lock(true);
    try{
      const selected=await resolve(null,null);
      if(stamp!==version)throw aborted();
      await (await workspace()).open(selected);
      if(stamp!==version)throw aborted();
      setTarget(selected);
      if(!editor.hidden)toggleEditor(true);
    }finally{lock(false);}
  }
  async function showEditor(){
    if(!target || busy)return;
    const stamp=version;
    lock(true);
    try{
      await (await workspace()).open(target);
      if(stamp!==version)throw aborted();
      toggleEditor(true);
    }finally{lock(false);}
  }
  mode.onchange=async()=>{
    cancel();
    if(mode.value==='chat')toggleEditor(false);
    render();
    const revision=++modeRevision,session=live;
    try{
      await window.MathhThemeProfile?.writeAIWindow(session.user,{chatMode:mode.value});
    }catch(error){
      if(revision===modeRevision && session===live)showProblem(error);
    }
  };
  window.addEventListener('mathh:theme-profile',()=>{
    if(!live || busy)return;
    const next=window.MathhThemeProfile?.aiWindow()?.chatMode==='chat'?'chat':'agent';
    if(next!==mode.value){cancel();mode.value=next;render();}
  },{signal});
  signal.addEventListener('abort',()=>{
    cancel();resetFrame();dialog.remove();editor.remove();
  },{once:true});

  function record(outcome,turn,output) {
    if(outcome.target)setTarget(outcome.target);
    if(outcome.section && thread)thread.section=outcome.section;
    turn.outcome={message:outcome.message||'',href:safeHref(outcome.href),linkLabel:outcome.linkLabel,
      section:outcome.section,links:outcome.links?.map(l=>({...l,href:safeHref(l.href)})).filter(l=>l.href)};
    output.replaceChildren();
    renderOutcome(turn,output);
    changed();
  }
  function renderOutcome(turn,output){
    const value=turn.outcome;
    if(!value)return;
    if(value.message)output.append(node('p',value.message));
    const links=(value.links||[]).slice();
    if(value.href)links.unshift({href:value.href,label:value.linkLabel||'Открыть в Mathh'});
    if(value.section==='basket'){
      output.append(button('Открыть Подборку',()=>document.getElementById('basketToggle').click()));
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
  async function dispatch(call,text,turn,output,requestModel) {
    const stamp=version,session=live,current=thread;
    const life=new AbortController();
    const check=()=>{
      session.guard();
      if(stamp!==version || current!==thread || life.signal.aborted)throw aborted();
    };
    const executor={
      ...session,guard:check,
      async check(){check();await session.check();check();},
      post:(action,args)=>requestModel(action,args,life.signal)
    };
    let progressNode=output;
    const progress=message=>{check();progressNode.textContent=message;};
    const choose=async(kind,name)=>{
      const named=name && normal(text).includes(normal(name))?name:null;
      const r=await resolve(kind,named,Boolean(name && !named));
      check();
      setTarget(r);
      return r;
    };
    const env={session:executor,workspace,thread:current,choose,progress,
      async picked(){
        if(!picked.has(current.id) && current.pickedCount){
          const rows=await (await workspace()).picked(current.id);
          check();
          if(Array.isArray(rows))picked.set(current.id,rows);
        }
        return picked.get(current.id);
      },
      async setPicked(rows){
        const w=await workspace();
        check();
        await w.picked(current.id,rows);
        check();
        picked.set(current.id,rows);
        current.pickedCount=rows.length;
      }};
    const clear=()=>{
      life.abort();
      output.replaceChildren(node('p','Черновик закрыт.'));
    };
    pending=clear;
    lock(true);
    try{
      await executor.check();
      let prepared;
      if(call.name==='platform_action')prepared=await platformAction(call.args,env);
      else {
        const w=await workspace();
        const r=call.name==='new_board'?null:await choose('board',call.args.target||call.args.board);
        prepared=await w.prepareBoard(current.id,r,call,text,progress,check);
      }
      check();
      if(!prepared?.apply && !prepared?.prepare){
        pending=null;
        record(prepared,turn,output);
        return;
      }
      const pane=node('div','','home-agent-preview');
      const summary=node('p','','home-agent-summary');
      const error=node('p','','home-agent-error');
      error.setAttribute('role','status');
      progressNode=error;
      const actions=node('div','','home-agent-buttons');
      const editable=prepared.prepare?prepared:null;
      for(const child of [prepared.detail,prepared.preview])if(child?.nodeType===1)pane.append(child);
      pane.append(summary,error,actions);
      output.replaceChildren(pane);
      const dismiss=()=>{if(pending!==clear || busy)return;cancel();};
      const prepare=async()=>{
        if(busy || pending!==clear)return;
        lock(true);
        error.textContent='';
        try{
          await executor.check();
          const next=await prepared.prepare();
          check();
          if(!next){error.textContent='Сверьте отмеченные условия и ключи.';return;}
          prepared=next;
          error.textContent='';
          review();
        }catch(e){if(e.name!=='AbortError')error.textContent=e.message;}
        finally{lock(false);}
      };
      const apply=async()=>{
        if(busy || pending!==clear)return;
        lock(true);
        actions.replaceChildren();
        error.textContent='Сохраняю…';
        try{
          await executor.check();
          const result=await prepared.apply();
          check();
          pending=null;
          record(result,turn,output);
        }catch(e){
          if(e.name==='AbortError')return;
          error.textContent=e.message;
          if(e.replacement){prepared=e.replacement;review();}
          else {pending=null;summary.textContent='Проверьте состояние в соответствующем разделе Mathh.';}
        }finally{lock(false);}
      };
      function review(){
        const description=prepared.summary || (typeof prepared.preview==='string'?prepared.preview:'');
        summary.textContent=[prepared.target?'Доска «'+prepared.target.name+'»':'',description].filter(Boolean).join('\n');
        actions.replaceChildren(button(prepared.prepare?'Проверить карточки':'Подтвердить',prepared.prepare?prepare:apply,true),
          button('Отмена',dismiss));
        if(editable && prepared!==editable)actions.append(button('Редактировать',()=>{
          prepared=editable;editable.edit();review();
        }));
      }
      review();
    }catch(error){
      if(pending===clear){
        pending=null;
        output.replaceChildren(node('p',error.name==='AbortError'?'Черновик закрыт.':error.message));
      }
    }finally{lock(false);}
  }

  return {cancel,blocked,dispatch,renderOutcome,
    target:()=>target,
    setInitialTarget(value){initial=value;setTarget(value);},
    setStreaming(active){streaming=active;render();},
    setSession(session){
      if(live===session)return;
      cancel();resetFrame();
      live=session;
      mode.value=window.MathhThemeProfile?.aiWindow()?.chatMode==='chat'?'chat':'agent';
      render();
    },
    setThread(item){
      if(item===thread)return;
      cancel();toggleEditor(false);
      thread=item;
      setTarget(item?.target || (!item?null:initial));
      if(item)initial=null;
    },
    active:()=>live?.info.authorCards===true && mode.value==='agent',
    async request(){
      initial=null;
      let context={board:target?.kind==='board'?target:null};
      if(target?.kind==='board' && client)context=(await client).context(thread.id,target);
      return {context,active:context.intent,workspace:workspaceTools(thread,target)};
    },
    newThread(item){
      initial=target;
      this.setThread(item);
    }
  };
}
