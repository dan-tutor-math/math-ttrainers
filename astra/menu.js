// Имя помощника может меняться независимо от профиля, истории и адреса службы.
export const assistantName='AI';

export function addConnectionMenu(session,openChat,inLesson) {
  const menu=window.MathhMenu.mount();
  const trigger=document.createElement('button');
  trigger.id='menuAI';
  trigger.type='button';
  trigger.textContent=assistantName;
  trigger.setAttribute('aria-haspopup','menu');
  trigger.setAttribute('aria-expanded','false');
  trigger.setAttribute('aria-controls','mai-connections');
  const item=menu.adopt(trigger,{label:'Подключение',keepOpen:true,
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
    <p role="status" hidden></p>`;
  menu.el.append(panel);
  const local=panel.querySelector('#mai-launch'),mcp=panel.querySelector('#mai-partner');
  const error=panel.querySelector('p');
  const {signal}=session;
  const motion=window.MathhFlyout?.(panel,trigger);
  const isOpen=()=>trigger.getAttribute('aria-expanded')==='true';
  const actions=()=>[mcp,local].filter(b=>!b.disabled);
  let loading=false;
  function refresh(){
    const connected=document.getElementById('mx-open')?.dataset.connected==='true';
    const reason=!session.openPartner?'Недоступно в этой вкладке':
      inLesson()?'Недоступно на уроке':!document.documentElement.classList.contains('bd-workspace')?'Откройте личную доску':'';
    mcp.disabled=!!reason || loading;
    mcp.dataset.connected=connected;
    mcp.querySelector('small').textContent=reason || (loading?'Открываю…':connected?'Подключено':'Внешний агент');
  }
  function position(){
    const r=trigger.getBoundingClientRect();
    const h=panel.offsetHeight;
    panel.style.top=Math.round(Math.max(8,Math.min(r.top+(r.height-h)/2,innerHeight-h-8))-menu.el.getBoundingClientRect().top)+'px';
  }
  function change(show,animate=true){
    if(show===isOpen())return;
    trigger.setAttribute('aria-expanded',String(show));
    item.setActive(show);
    panel.inert=!show;
    if(show){
      error.hidden=true;
      refresh();
      panel.hidden=false;
      position();
    }
    const finish=()=>{panel.hidden=!isOpen();};
    if(motion)motion(show,animate,finish);else finish();
  }
  const close=()=>{change(false,false);menu.close();};
  trigger.onclick=e=>{
    change(!isOpen(),e.detail!==0);
    if(isOpen()&&!e.detail)actions()[0].focus({preventScroll:true});
  };
  local.onclick=e=>{
    if(!e.isTrusted)return;
    close();openChat();
  };
  mcp.onclick=async e=>{
    if(!e.isTrusted || mcp.disabled || loading)return;
    loading=true;refresh();error.hidden=true;
    try{
      // Подготовка окна не выдаёт прав. Они по-прежнему подтверждаются в самом MCP.
      const show=await session.openPartner();
      if(isOpen() && !signal.aborted){show();close();}
    }catch(err){
      error.textContent=err.message;
      error.hidden=false;
      position();
    }finally{loading=false;refresh();}
  };
  function outside(e){
    if(isOpen()&&!trigger.contains(e.target)&&!panel.contains(e.target))change(false,false);
  }
  document.addEventListener('pointerdown',outside,{signal,capture:true});
  menu.el.addEventListener('click',outside,{signal,capture:true});
  document.addEventListener('keydown',e=>{
    if(!isOpen()||e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();
    change(false,false);trigger.focus({preventScroll:true});
  },{signal,capture:true});
  function navigate(e){
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    change(true,false);
    const list=actions(),i=list.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?list.length-1:e.key==='ArrowDown'?i+1:(i<0?list.length-1:i-1);
    list[(next+list.length)%list.length].focus({preventScroll:true});
  }
  trigger.onkeydown=panel.onkeydown=navigate;
  document.addEventListener('focusin',outside,{signal});
  const watch=new MutationObserver(()=>{
    if(!menu.el.classList.contains('is-open'))change(false,false);
    else if(isOpen())refresh();
  });
  for(const el of [menu.el,document.documentElement])watch.observe(el,{attributes:true,attributeFilter:['class']});
  const size=new ResizeObserver(()=>{if(isOpen())position();});
  size.observe(menu.el);size.observe(panel);
  window.addEventListener('resize',()=>{if(isOpen())position();},{signal});
  return {
    panel,close,
    remove(){watch.disconnect();size.disconnect();item.row.remove();panel.remove();menu.measure();}
  };
}
