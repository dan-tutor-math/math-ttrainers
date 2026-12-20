import {externalAgents,externalGroup} from './external-agent.js?v=side3';
import {deepSeekLabels} from './deepseek.js?v=96';
import {nemoChoices} from './nemotron.js?v=98';
// Имя помощника может меняться независимо от профиля, истории и адреса службы.
export const assistantName='AI';

// У тренажёров уже есть своё меню «⋯». Вспомогательные страницы без
// панели получают одну компактную кнопку, только после проверки роли.
function host(signal){
  const list=document.getElementById('trainerToolsItems');
  if(!list && window.MathhMenu && document.querySelector('link[href*="liquid-glass.css"]'))
    return window.MathhMenu.mount();
  const el=list?.parentElement || document.createElement('div');
  if(!list){
    el.id='mai-tools';
    el.dataset.tsNomirror='';
    el.innerHTML='<button type="button" aria-label="Ещё" aria-expanded="false" aria-controls="mai-items">⋯</button><div id="mai-items" hidden></div>';
    document.body.append(el);
  }
  const toggle=el.querySelector('button'),items=list||el.lastElementChild;
  const opened=()=>toggle.getAttribute('aria-expanded')==='true';
  const set=show=>{
    if(list){if(opened()!==show)toggle.click();return;}
    toggle.setAttribute('aria-expanded',String(show));items.hidden=!show;
  };
  if(!list){
    toggle.onclick=()=>set(!opened());
    document.addEventListener('pointerdown',e=>{if(!el.contains(e.target))set(false);},{signal});
    document.addEventListener('keydown',e=>{if(opened()&&e.key==='Escape'){set(false);toggle.focus();}},{signal});
  }
  return {el,toggle,opened,measure(){},close:()=>set(false),open:()=>set(true),
    destroy(){if(!list)el.remove();},
    adopt(btn){
      const row=document.createElement('div');
      row.className=list?'trainer-tools-item':'';
      row.append(btn);
      items.append(row);
      return {row,setActive:on=>btn.classList.toggle('is-on',on)};
    }
  };
}

export function addConnectionMenu(session,openChat,inLesson,openCloud,openMcp) {
  const menu=host(session.signal);
  const trigger=document.createElement('button');
  trigger.id='menuAI';
  trigger.type='button';
  trigger.textContent=assistantName;
  trigger.setAttribute('aria-label','AI');
  trigger.setAttribute('aria-haspopup','menu');
  trigger.setAttribute('aria-expanded','false');
  trigger.setAttribute('aria-controls','mai-connections');
  const item=menu.adopt(trigger,{label:'AI',keepOpen:true,
    before:document.getElementById('mnUpdatesBtn')?.closest('.lg-item')});
  item.row.dataset.tsNomirror='';
  const panel=document.createElement('div');
  panel.id='mai-connections';
  panel.dataset.tsNomirror='';
  panel.setAttribute('role','menu');
  panel.setAttribute('aria-label','Подключение '+assistantName);
  panel.hidden=true;
  panel.innerHTML=`
    <button type="button" role="menuitem" id="mai-partner" aria-label="MCP">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7 4-4M17 10l4-4M12 5l7 7M13 6l-2 2a4.25 4.25 0 0 0 6 6l2-2M3 21l4-4m-2-5 7 7M6 13l2-2m3 7 2-2"/></svg>
      <span>MCP<small></small></span>
    </button>
    <button type="button" role="menuitem" id="mai-launch" aria-label="Локальный AI">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4.5" width="16" height="12" rx="2"/><path d="M4.5 16.5 2 19a.6.6 0 0 0 .5 1h19a.6.6 0 0 0 .5-1l-2.5-2.5M10 16.5h4"/></svg>
      <span>Локальный AI<small>ИИ на этом устройстве</small></span>
    </button>
    <button type="button" role="menuitem" id="mai-gigachat" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18h11a4 4 0 0 0 0-8h-.4A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7Z"/></svg>
      <span>GigaChat 4</span>
    </button>
    <button type="button" role="menuitem" id="mai-nemotron" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18h11a4 4 0 0 0 0-8h-.4A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7Z"/></svg>
      <span>Nemotron</span>
    </button>
    <p role="status" hidden></p>
    <button type="button" role="menuitem" id="mai-cancel-launch" hidden>Отменить подключение</button>`;
  if(menu.toggle)panel.classList.add('mai-anchored');
  menu.el.append(panel);
  const local=panel.querySelector('#mai-launch'),mcp=panel.querySelector('#mai-partner');
  const cloud=panel.querySelector('#mai-gigachat');
  const nemo=panel.querySelector('#mai-nemotron');
  nemo.hidden=cloud.hidden=!openCloud;
  const cloudModels=new Map([['gigachat-4',cloud]]);
  const families=new Map();
  let agentFamily;
  if(openCloud || session.openAgent){
    const deepSeek=nemo.cloneNode(true);
    deepSeek.id='mai-deepseek';
    deepSeek.querySelector('span').textContent='DeepSeek';
    nemo.after(deepSeek);
    const groups=openCloud?[[nemo,nemoChoices],[deepSeek,deepSeekLabels]]:[];
    if(session.openAgent){
      agentFamily=nemo.cloneNode(true);
      agentFamily.id='mai-codex-family';
      agentFamily.hidden=true;
      agentFamily.querySelector('span').textContent='Codex';
      deepSeek.after(agentFamily);
      groups.push([agentFamily,[]]);
      const external=nemo.cloneNode(true);
      external.id='mai-external';
      external.hidden=false;
      external.querySelector('span').textContent=externalGroup;
      agentFamily.after(external);
      groups.push([external,externalAgents]);
    }
    for(const [parent,choices] of groups){
      const label=parent.querySelector('span').textContent;
      const list=document.createElement('div');
      list.id=parent.id+'-models';
      list.className='mathh-options mai-model-submenu';
      list.setAttribute('role','menu');
      list.setAttribute('aria-label',label);
      list.setAttribute('popover','manual');
      const back=document.createElement('button');
      back.type='button';
      back.className='ms-submenu-back';
      back.setAttribute('role','menuitem');
      back.textContent='‹ '+label;
      list.append(back);
      parent.dataset.aiModel='';
      parent.setAttribute('aria-label',label);
      parent.setAttribute('aria-haspopup','menu');
      parent.setAttribute('aria-expanded','false');
      parent.setAttribute('aria-controls',list.id);
      parent.after(list);
      const options=[];
      for(const [id,title] of choices){
        const option=document.createElement('button');
        option.type='button';
        option.id='mai-'+(id==='nemotron'?'nemotron-auto':id);
        option.setAttribute('role','menuitem');
        option.dataset.aiModel='';
        option.textContent=title;
        list.append(option);
        options.push(option);
        cloudModels.set(id,option);
      }
      families.set(parent,{parent,list,options,back});
    }
    for(const option of [local,cloud])option.dataset.aiModel='';
  }
  const error=panel.querySelector('p'),cancel=panel.querySelector('#mai-cancel-launch');
  const {signal}=session;
  const motion=window.MathhFlyout?.(panel,trigger);
  let anchor=trigger,chatTrigger,chatFrame;
  const isOpen=()=>anchor.getAttribute('aria-expanded')==='true';
  let branch;
  const actions=()=>[mcp,local,cloud,...families.keys(),cancel].filter(b=>!b.hidden && !b.disabled);
  function closeBranch(focus=false){
    if(!branch)return;
    const {parent,list}=branch;
    branch=null;
    list.hidePopover();
    parent.setAttribute('aria-expanded','false');
    if(focus)parent.focus({preventScroll:true});
  }
  function positionBranch(){
    if(branch)window.MathhSelect.positionSubmenu(branch.list,branch.parent,panel);
  }
  function showBranch(family,focus=false){
    if(family.parent.disabled || !isOpen())return;
    if(branch!==family){
      closeBranch();
      branch=family;
      family.list.showPopover();
      family.parent.setAttribute('aria-expanded','true');
      positionBranch();
    }
    if(focus)(family.options.find(option=>option.hasAttribute('aria-current')) || family.options[0]).focus({preventScroll:true});
  }
  for(const [parent,family] of families){
    parent.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')showBranch(family);},{signal});
    parent.onclick=()=>showBranch(family,true);
    family.back.onclick=()=>closeBranch(true);
  }
  for(const option of [mcp,local,cloud,cancel]){
    option.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')closeBranch();},{signal});
  }
  let loading=false,modelStop;
  function connected(on,partner,model){
    session.openPartner=partner;
    const label=openCloud?'Qwen4 35B':on?'Локальный AI':'Подключить AI на этом Mac';
    local.setAttribute('aria-label',label);
    local.querySelector('span').firstChild.textContent=label;
    local.querySelector('small').hidden=!!openCloud;
    local.querySelector('small').textContent=on?'Открыть чат с Qwen4':'Qwen4 · только это устройство';
    local.dataset.connected=on;
    for(const [option,active] of [[local,on],...Array.from(cloudModels,([id,button])=>[button,model===id])]){
      if(active && !(externalAgents.has(model) && agentFamily && !agentFamily.hidden))option.setAttribute('aria-current','true');
      else option.removeAttribute('aria-current');
    }
    for(const [parent,family] of families){
      if(family.options.some(option=>option.hasAttribute('aria-current')))parent.setAttribute('aria-current','true');
      else parent.removeAttribute('aria-current');
    }
  }
  connected(!!session.info,session.openPartner);
  function note(text,failed=false){
    error.textContent=text;
    error.hidden=!text;
    error.dataset.failed=failed;
    if(isOpen())position();
  }
  function refresh(){
    const connected=document.getElementById('mx-open')?.dataset.connected==='true';
    const canOpenMcp=session.openPartner || (anchor===chatTrigger && openMcp);
    const reason=inLesson()?'Недоступно на уроке':!document.documentElement.classList.contains('bd-workspace')?'Откройте личную доску':'';
    mcp.hidden=!canOpenMcp;
    mcp.disabled=!!reason || loading;
    for(const option of [...cloudModels.values(),...families.keys()])option.disabled=loading;
    if(session.openAgent)panel.querySelector('#mai-external').disabled=loading || inLesson();
    if(agentFamily)agentFamily.disabled=loading || inLesson();
    mcp.dataset.connected=connected;
    mcp.querySelector('small').textContent=reason || (connected?'Подключено':session.openPartner?'Внешний агент':'Внешний агент · через Mac');
  }
  function position(){
    const r=anchor.getBoundingClientRect();
    if(anchor===chatTrigger){
      const frame=chatFrame.getBoundingClientRect();
      panel.style.top='';
      panel.style.right='';
      panel.style.bottom=Math.round(frame.bottom-r.top+5)+'px';
      panel.style.maxHeight=Math.max(0,Math.floor(r.top-frame.top-12))+'px';
      positionBranch();
      return;
    }
    panel.style.bottom=panel.style.maxHeight='';
    const h=panel.offsetHeight;
    if(menu.toggle){
      const t=menu.toggle.getBoundingClientRect();
      const left=r.left>panel.offsetWidth+22;
      const bounds=trigger.closest('#trainerToolsItems')?.getBoundingClientRect() || r;
      const below=bounds.bottom+8+h<innerHeight-8;
      const top=left?r.top+(r.height-h)/2:below?bounds.bottom+8:bounds.top-h-8;
      panel.style.top=Math.max(8,Math.min(innerHeight-h-8,top))+'px';
      panel.style.right=Math.max(8,left?innerWidth-r.left+10:innerWidth-t.right)+'px';
      positionBranch();
      return;
    }
    panel.style.top=Math.round(Math.max(8,Math.min(r.top+(r.height-h)/2,innerHeight-h-8))-menu.el.getBoundingClientRect().top)+'px';
    positionBranch();
  }
  function change(show,animate=true){
    if(show===isOpen())return;
    anchor.setAttribute('aria-expanded',String(show));
    item.setActive(show && anchor===trigger);
    panel.inert=!show;
    if(!show)closeBranch();
    if(show){
      if(!loading)error.hidden=true;
      refresh();
      panel.hidden=false;
      position();
    }
    const finish=()=>{panel.hidden=!isOpen();};
    if(anchor===trigger && motion && !menu.toggle)motion(show,animate,finish);else finish();
    if(!show && anchor!==trigger){
      panel.classList.remove('mai-chat-connections');
      menu.el.append(panel);
      anchor=trigger;
    }
  }
  const close=()=>{change(false,false);menu.close();};
  function activate(el){
    if(anchor===el && isOpen()){change(false,false);return;}
    change(false,false);
    anchor=el;
    if(el===chatTrigger){
      chatFrame.append(panel);
      panel.classList.add('mai-chat-connections');
    }
    change(true,false);
    actions()[0]?.focus({preventScroll:true});
  }
  trigger.onclick=e=>{
    if(anchor!==trigger)change(false,false);
    change(!isOpen(),e.detail!==0);
    if(isOpen()&&!e.detail)actions()[0]?.focus({preventScroll:true});
  };
  local.onclick=async e=>{
    if(!e.isTrusted || loading)return;
    loading=local.disabled=true;
    cancel.hidden=!session.cancel || local.dataset.connected==='true';
    refresh();
    note(local.dataset.connected==='true'?'Проверяю Qwen4…':'Запускаю Qwen4 на Mac…');
    try{await openChat();close();}
    catch(err){note(err.message,true);}
    finally{cancel.hidden=true;loading=local.disabled=false;refresh();}
  };
  for(const [id,option] of cloudModels)option.onclick=async e=>{
    const external=externalAgents.has(id);
    const open=external?session.openAgent:openCloud;
    if(!open || external && inLesson())return;
    if(!e.isTrusted || loading)return;
    loading=local.disabled=true;
    refresh();
    closeBranch(true);
    const family=external && panel.querySelector('#mai-external');
    const label=externalAgents.get(id) || deepSeekLabels.get(id) || nemoChoices.get(id) || 'GigaChat';
    if(external){
      note('');
      family.setAttribute('aria-busy','true');
      family.querySelector('span').textContent=label;
      cancel.hidden=false;
    }else note('Подключаю '+label+'…');
    try{await open(id);close();}
    catch(error){note(error.name==='AbortError'?'Подключение отменено.':error.message,true);}
    finally{
      if(external){
        family.removeAttribute('aria-busy');
        family.querySelector('span').textContent=externalGroup;
      }
      cancel.hidden=true;loading=local.disabled=false;refresh();
    }
  };
  cancel.onclick=e=>{
    if(!e.isTrusted || cancel.hidden)return;
    if(modelStop)modelStop.abort();else session.cancel();
    close();
  };
  mcp.onclick=async e=>{
    if(!e.isTrusted || mcp.disabled || loading)return;
    const previous=chatTrigger;
    const fromChat=anchor===previous;
    loading=true;local.disabled=true;refresh();
    cancel.hidden=!!session.openPartner || !session.cancel;
    note(session.openPartner?'Открываю MCP…':'Подключаю MCP на Mac…');
    try{
      // Подготовка окна не выдаёт прав. Они по-прежнему подтверждаются в самом MCP.
      const open=session.openPartner || openMcp;
      const show=await open();
      if(!signal.aborted && (isOpen() || fromChat && chatTrigger!==previous)){show();close();}
    }catch(err){
      if(fromChat && chatTrigger && chatTrigger!==previous)activate(chatTrigger);
      note(err.message,true);
    }finally{cancel.hidden=true;loading=local.disabled=false;refresh();}
  };
  function outside(e){
    if(isOpen()&&!anchor.contains(e.target)&&!panel.contains(e.target))change(false,false);
  }
  document.addEventListener('pointerdown',outside,{signal,capture:true});
  menu.el.addEventListener('click',outside,{signal,capture:true});
  document.addEventListener('keydown',e=>{
    if(!isOpen()||e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();
    if(branch){closeBranch(true);return;}
    const button=anchor;
    change(false,false);button.focus({preventScroll:true});
  },{signal,capture:true});
  function navigate(e){
    const active=document.activeElement, family=families.get(active);
    if(family && ['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();e.stopPropagation();showBranch(family,true);return;
    }
    const inBranch=branch?.list.contains(active);
    if(inBranch && e.key==='ArrowLeft'){
      e.preventDefault();e.stopPropagation();closeBranch(true);return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(!isOpen()){
      if(e.currentTarget===chatTrigger){activate(chatTrigger);return;}
      change(true,false);
    }
    const list=inBranch?branch.options:actions(),i=list.indexOf(document.activeElement);
    if(!inBranch)closeBranch();
    if(!list.length)return;
    const next=e.key==='Home'?0:e.key==='End'?list.length-1:e.key==='ArrowDown'?i+1:(i<0?list.length-1:i-1);
    list[(next+list.length)%list.length].focus({preventScroll:true});
  }
  trigger.onkeydown=panel.onkeydown=navigate;
  document.addEventListener('focusin',outside,{signal});
  const watch=new MutationObserver(()=>{
    if(anchor===trigger && (menu.opened?!menu.opened():!menu.el.classList.contains('is-open')))change(false,false);
    else if(isOpen())refresh();
  });
  for(const el of [menu.el,document.documentElement])watch.observe(el,{attributes:true,attributeFilter:['class']});
  if(menu.toggle)watch.observe(menu.toggle,{attributes:true,attributeFilter:['aria-expanded']});
  const size=new ResizeObserver(()=>{if(isOpen())position();});
  size.observe(menu.el);size.observe(panel);
  window.addEventListener('resize',()=>{if(isOpen())position();},{signal});
  return {
    panel,close,connected,note,
    bindAgent(picker,chatSignal,select){
      const family=families.get(agentFamily);
      if(!family)return;
      const original=cloudModels.get(picker.agent);
      const oldLabel=original.textContent;
      original.textContent='Подключить заново · '+oldLabel;
      agentFamily.querySelector('span').textContent=picker.label;
      agentFamily.setAttribute('aria-label',picker.label);
      family.list.setAttribute('aria-label',picker.label);
      family.back.textContent='‹ '+picker.label;
      const hint=document.createElement('p');
      hint.style.cssText='font-size:13px;margin:6px;overflow-wrap:anywhere';
      panel.append(hint);
      const mark=()=>{
        hint.textContent=picker.notice;
        hint.hidden=!picker.notice;
        for(const button of family.options){
          if(button.dataset.backend===picker.value)button.setAttribute('aria-current','true');
          else button.removeAttribute('aria-current');
        }
      };
      for(const [id,title] of picker.choices){
        const button=document.createElement('button');
        button.type='button';
        button.setAttribute('role','menuitem');
        button.dataset.aiModel='';
        button.dataset.backend=id;
        button.textContent=title;
        button.onclick=async e=>{
          if(!e.isTrusted || loading || inLesson() || chatSignal.aborted)return;
          const lookup=picker.needsLookup(id);
          if(lookup){
            modelStop=new AbortController();
            loading=true;
            closeBranch(true);
            cancel.hidden=false;
            agentFamily.setAttribute('aria-busy','true');
            refresh();
          }
          try{await select(id,modelStop?.signal);mark();note('');close();}
          catch(err){if(!chatSignal.aborted){closeBranch(true);note(err.name==='AbortError'?'Выбор отменён.':err.message,true);}}
          finally{
            if(lookup){
              agentFamily.removeAttribute('aria-busy');
              modelStop=null;loading=false;cancel.hidden=true;refresh();
            }
          }
        };
        family.list.append(button);
        family.options.push(button);
      }
      mark();
      agentFamily.hidden=picker.choices.size<2;
      chatSignal.addEventListener('abort',()=>{
        hint.remove();
        original.textContent=oldLabel;
        if(branch===family)closeBranch();
        agentFamily.hidden=true;
        agentFamily.removeAttribute('aria-current');
        for(const option of family.options)option.remove();
        family.options.length=0;
      },{once:true});
    },
    attach(button,frame,chatSignal){
      chatTrigger=button;chatFrame=frame;
      button.onclick=()=>activate(button);
      button.onkeydown=navigate;
      button.hidden=false;
      size.observe(frame);
      chatSignal.addEventListener('abort',()=>{
        if(anchor===button)change(false,false);
        size.unobserve(frame);
        if(chatTrigger===button)chatTrigger=chatFrame=null;
      },{once:true});
    },
    hint(){menu.open();change(true,false);},
    remove(){watch.disconnect();size.disconnect();item.row.remove();panel.remove();menu.measure();menu.destroy?.();}
  };
}
