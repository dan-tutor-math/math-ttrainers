// Окно привязано к этой загрузке документа. Никаких токенов в URL и Web Storage.
(() => {
  'use strict';
  const M=window.MAI,H=window.MathhExternalHost;
  if(window!==top||!H||!M?.actions||H.identity()?.role!=='teacher'||H.identity().origin!==location.origin||document.getElementById('mx-panel'))return;
  const fail=text=>{throw Error(text);}, identity=()=>JSON.stringify(H.identity());
  const board=()=>M.board?.active?.(), boardId=()=>board()?.id||null;
  const isBoard=location.pathname.endsWith('/boards.html');
  const alias=M.background?M.id():null;
  const current=()=>board()?(M.background?{id:alias,name:'Доска'}:
    M.actions.public({id:boardId(),name:board().name,rev:board().rev||0})):null;
  const clients={codex:'Codex',standard:'Локальный MCP',test:'Проверка'};
  const labels={catalog:'Каталог и локальные черновики',board:'Открытая доска и её объекты',library:'Список досок, создание и открытие',
    cards:'Библиотека карточек и подборки',windows:'Тренажёр и материалы окна',office:'Кабинет, работы и отчёты · учебные'};
  if(M.background){
    for(const key of ['library','cards','windows','office'])delete labels[key];
    labels.board='Сводка открытой доски и добавление заданий';
  }
  const modes={read:'Чтение',prepare:'Черновики и предпросмотр',write:'Изменения с моим подтверждением'};
  const el=(tag,text,id)=>{
    const n=document.createElement(tag);if(text)n.textContent=text;if(id)n.id='mx-'+id;return n;
  };
  const button=(label,id,click)=>{
    const b=el('button',label,id);b.type='button';
    b.onclick=e=>{if(e.isTrusted)Promise.resolve().then(click).catch(err=>notice(err.message));};
    return b;
  };
  let link=null,client='codex',pending=null;
  const plans=new Map(),cards=new Map(),files=new Map();
  const panel=el('section','','panel'),open=button('MCP','open',()=>visible(panel.hidden));
  open.setAttribute('aria-controls',panel.id);
  panel.setAttribute('aria-label','Внешний агент');panel.setAttribute('data-ts-nomirror','');panel.hidden=true;
  const status=el('p','','status'),note=el('p','','notice'),summary=el('p','','summary');
  note.setAttribute('role','status');
  const notice=text=>{note.textContent=text||'';};
  const form=el('div','','form'),tools=el('div','','tools'),review=el('section','','review'),pre=el('pre','','preview');
  const bar=el('header'),close=button('Закрыть','close',()=>visible(false));
  bar.append(el('strong','Внешний агент'),close);
  function checks(dict,target,radio=false){
    const inputs={};
    for(const [key,text] of Object.entries(dict)){
      const label=el('label'),input=el('input','','opt-'+key);
      input.type=radio?'radio':'checkbox';input.name=radio?'mx-client':key;
      input.checked=radio?key===client:key==='read';inputs[key]=input;
      if(radio)input.onchange=()=>{client=key;check();};
      label.append(input,document.createTextNode(text));target.append(label);
    }
    return inputs;
  }
  const who=el('div','','who');checks(clients,who,true);
  form.append(el('strong','Доступные материалы'));
  const scope=checks(labels,form);form.append(el('strong','Права'));
  const mode=checks(modes,form);mode.read.disabled=true;
  mode.write.onchange=()=>{if(mode.write.checked)mode.prepare.checked=true;};
  mode.prepare.onchange=()=>{if(!mode.prepare.checked)mode.write.checked=false;};
  if(scope.library)scope.library.onchange=()=>{if(scope.library.checked)scope.board.checked=true;};
  const timeLabel=el('label','На '),ttl=el('input','','ttl');ttl.type='number';ttl.value=60;ttl.min=15;ttl.max=120;
  timeLabel.append(ttl,document.createTextNode('минут (15, 60 или 120)'));
  const bind=button('Подключить эту вкладку','bind',connect);
  const revoke=button('Отключить и отозвать доступ','revoke',disconnect);
  form.append(timeLabel,el('p',M.background?'С доски передаются только счётчики по листам. Для каждого добавления нужно ваше подтверждение. Во время урока внешний доступ закрыт.':'Облачный клиент увидит разрешённые учебные материалы, условия и ключи ответов. Не добавляйте личные данные. Каталог остаётся доступен после закрытия окна до отзыва или конца срока.'),bind);
  const confirm=button('Применить','apply',()=>pending?.decide(true));
  review.append(el('strong','Проверьте изменение','title'),pre,confirm,button('Отклонить','deny',()=>pending?.decide(false)));
  review.hidden=tools.hidden=revoke.hidden=true;
  const file=el('input','','file');file.type='file';file.accept='image/png,image/jpeg,image/webp';
  const fileLabel=el('label','Картинка для агента');fileLabel.append(file);
  file.onchange=async()=>{
    const f=file.files[0];if(!link||!f)return;
    if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>3000000)return notice('Выберите PNG, JPEG или WebP до 3 МБ.');
    const saved=link,reader=new FileReader();
    reader.onload=()=>{
      if(link!==saved)return;
      const id=M.id();files.set(id,{name:'Вложение '+(files.size+1),data:reader.result,type:f.type});
      notice('Прикреплено к этой вкладке. ID для board_image — '+id);
    };
    reader.readAsDataURL(f);
  };
  const drafts=el('div','','drafts'),refresh=button('Мои черновики','refresh',async()=>{
    const list=await send(link,'drafts');
    drafts.replaceChildren();
    for(const d of list.drafts){
      const row=el('p','ОГЭ №'+d.number+' · '+d.count+' шт. · '+d.draft_id);
      const detail=el('div');
      row.append(button('Состав','show-'+d.draft_id,async()=>{
        const draft=await send(link,'drafts',{draft_id:d.draft_id});
        detail.replaceChildren(...draft.items.map((c,i)=>el('p',(i+1)+'. '+c.source+' · '+c.prompt)));
        if(link.scopes.includes('board')&&link.modes.includes('write')&&board()){
          const label=el('label','С листа'),input=el('input');input.type='number';input.min=1;input.max=100;input.value=1;
          label.append(input);
          detail.append(label,button('Разместить на открытой доске','place-'+d.draft_id,async()=>{
            if(!input.checkValidity()||!input.value)fail('Укажите номер листа от 1 до 100.');
            await send(link,'place',{draft_id:d.draft_id,sheet:+input.value});
          }));
        }
      }));
      drafts.append(row,detail);
    }
    drafts.append(el('p',list.drafts.length?'Чтобы открыть черновик, укажите его ID в чате и попросите разместить на этой доске.':'Черновиков пока нет.'));
  });
  tools.append(refresh,drafts,fileLabel);
  const glass=el('details'),clear=el('input','','clear'),opacity=el('input','','opacity'),blur=el('input','','blur');
  glass.append(el('summary','Стекло панели'));
  for(const [field,title,max,def] of [[clear,'Прозрачное',0,false],[opacity,'Прозрачность MCP',65,8],[blur,'Матовость MCP',32,16]]){
    const label=el('label',title);
    field.type=max?'range':'checkbox';
    if(max){field.min=0;field.max=max;field.value=M.get(field.id,def);}else field.checked=M.get(field.id,def);
    label.append(field);glass.append(label);
    field.oninput=()=>{M.set(field.id,max?field.value:field.checked);style();};
  }
  function style(){
    panel.style.setProperty('--mx-opacity',(100-Number(opacity.value))+'%');
    panel.style.setProperty('--mx-blur',(clear.checked?blur.value:22)+'px');
    clear.parentNode.firstChild.textContent=clear.checked?'Прозрачное':'Тонированное';
    blur.parentNode.hidden=!clear.checked;panel.classList.toggle('mx-clear',clear.checked);
  }
  style();
  panel.append(bar,status,summary,review,note,revoke,who,form,tools,glass);
  // Во встроенном режиме подключение вызывается из общего меню на доске.
  const integrated=!!H.registerPanel;
  open.hidden=integrated;
  H.registerPanel?.(()=>visible(true));
  document.body.append(open,panel);
  // Модальные окна браузера делают соседние узлы недоступными для клавиатуры.
  function layer(){
    const dialogs=document.querySelectorAll('dialog:modal');
    const parent=(link&&dialogs[dialogs.length-1])||document.body;
    if(parent!==panel.parentElement||!open.isConnected)parent.append(open,panel);
  }
  const observer=new MutationObserver(rows=>{
    if(!panel.isConnected||!open.isConnected||rows.some(change=>change.type==='attributes'))layer();
  });observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  function visible(show){
    layer();
    panel.hidden=!show;open.hidden=show||integrated;open.setAttribute('aria-expanded',String(show));
    if(show){close.focus({preventScroll:true});if(!link)check();}else (integrated?document.getElementById('lgMenuToggle'):open)?.focus({preventScroll:true});
  }
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();visible(false);}});
  const selected=inputs=>Object.keys(inputs).filter(k=>inputs[k].checked);
  function render(active){
    open.textContent=link?'MCP · '+clients[link.client]:'MCP';
    open.dataset.connected=!!link;
    form.hidden=!!active;tools.hidden=!link;who.hidden=!!link;revoke.hidden=!active;
    if(active){
      status.textContent=clients[client]+' · '+(link?'эта вкладка '+link.tab:active.connected?'другая вкладка '+active.tab:'без окна')+
        ' · до '+new Date(active.expires*1000).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
      summary.textContent=[link?.scopes.includes('board')?board()?.name||'Доска не выбрана':'',
        ...active.scopes.map(k=>labels[k]),...active.modes.map(k=>modes[k])].filter(Boolean).join(' · ');
      fileLabel.hidden=!link?.scopes.includes('board');refresh.hidden=!link?.scopes.includes('catalog');
      if(!link&&!active.connected)form.hidden=false;
    }else{
      status.textContent='Доступ закрыт';summary.textContent=isBoard?board()?.name||'Окно досок':document.title;
    }
  }
  async function check(){
    const c=client;
    try{
      const data=await H.send({kind:'access',client:c});
      if(!link&&client===c){render(data.access==='active'?data:null);notice(data.occupied?'Клиент привязан к другому профилю.':'');}
    }catch(e){notice(e.message);}
  }
  function send(l,kind,params={}){
    return H.send({kind,client:l.client,binding:l.binding,board:l.scopes.includes('board')?current():null,...params});
  }
  async function connect(){
    const who=H.identity();if(!who||who.role!=='teacher'||who.origin!==location.origin||link)fail('Нужно окно преподавателя.');
    const scopes=selected(scope),rights=selected(mode);
    if(!scopes.length)fail('Выберите хотя бы один материал.');
    if(scopes.includes('board')&&!isBoard)fail('Привяжите вкладку «Доски».');
    if(![15,60,120].includes(+ttl.value))fail('Укажите 15, 60 или 120 минут.');
    if(M.background && !board())fail('Откройте личную доску.');
    const specs=M.actions.list();
    bind.disabled=true;
    try{
      const snapshot=identity(),target=boardId(),c=client;
      const grant=await H.send({client:c,kind:'bind',role:who.role,scopes,modes:rights,ttl:+ttl.value,
        specs,board:scopes.includes('board')?current():null});
      client=c;link={...grant,snapshot,target};
      notice('');render(link);listen(link);
    }finally{bind.disabled=false;}
  }
  function clearLink(){
    link=null;pending?.decide(false);plans.clear();cards.clear();files.clear();file.value='';
    drafts.replaceChildren();review.hidden=true;pre.textContent='';render(null);
  }
  async function disconnect(){
    const c=client;clearLink();await H.send({kind:'revoke',client:c});notice('Доступ отозван.');
  }
  function guard(l,s,phase){
    if(l!==link||!H.identity()||identity()!==l.snapshot||Date.now()>=l.expires*1000)fail('Сменились права, преподаватель или урок.');
    if(!l.scopes.includes(s.scope)||s.needs.some(k=>!l.scopes.includes(k))||
       (s.risk!=='read'&&!l.modes.includes('prepare'))||(phase!=='prepare'&&!l.modes.includes('write')))
      fail('Действие не разрешено.');
    if(l.scopes.includes('board')&&boardId()!==l.target)fail('Доска сменилась. Подключите окно заново.');
    return true;
  }
  function approve(l,j,text){
    if(pending)fail('Проверьте предыдущий предпросмотр.');
    visible(true);review.hidden=false;pre.textContent=text;
    review.querySelector('strong').textContent=clients[client]+' · '+(j.target?'Отмена · ':'')+j.action;
    confirm.disabled=false;review.scrollIntoView({block:'nearest'});
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>pending?.decide(false),120000);
      pending={decide(ok){
        clearTimeout(timeout);confirm.disabled=true;review.hidden=true;pending=null;resolve(ok);
      }};
    });
  }
  async function perform(l,j){
    const s=M.actions.schema(j.action);
    guard(l,s,'prepare');
    const chosen=j.cardIds?j.cardIds.map(id=>cards.get(id)||fail('Карточка недоступна в этой вкладке.')):j.cards||[];
    const att=j.attachment?[files.get(j.attachment)||fail('Укажите ID прикреплённой картинки.')]:[];
    const plan=j.target?plans.get(j.target):await M.actions.prepare(j.action,j.params,{
      external:true,authorize:(_,phase)=>guard(l,s,phase),guardWrite:()=>guard(l,s,'apply'),
      cards:chosen,attachments:att,mode:'agent',untrusted:true
    });
    if(!plan||(j.target&&!plan.undo))fail('Нет доступной отмены в этом окне.');
    guard(l,s,'prepare');
    const refs=(plan.cards||[]).map(c=>{cards.set(c.id,c);return {id:c.id,title:c.title,code:c.fipi,source:c.source,condition:c.blocks?.filter(b=>b.type!=='image').map(b=>b.value).join(' ').slice(0,2000),options:c.options?.map(o=>o.text),answer:c.answer};});
    const result={action:j.action};
    if(refs.length)result.cards=refs;
    if(!j.target&&(!plan.apply||!l.modes.includes('write'))){
      if(plan.data!==undefined)result.data=plan.data;else result.preview=plan.preview;
      return result;
    }
    const caption=(j.target?'Отменить операцию '+j.target+'\n':'')+(plan.localPreview||plan.preview);
    if(!await approve(l,j,caption))fail('Учитель не подтвердил действие.');
    guard(l,s,'apply');
    await send(l,'confirm',{id:j.id});
    guard(l,s,'apply');
    const move=['board_create','board_open','deck_create','deck_open','errors_board'].includes(j.action);
    l.changing=move;
    try{
      const message=await (j.target?plan.undo():plan.apply());
      if(move)l.target=boardId();
      guard(l,s,'apply');
      if(j.target)plans.delete(j.target);else if(plan.undo)plans.set(j.id,plan);
      Object.assign(result,plan.result?.()||{},{message,undone:j.target,canUndo:!!plan.undo&&!j.target});
      if(s.scope==='board'&&board()){
        result.boardId=boardId();result.rev=board().rev||0;
      }
      notice('Готово · '+message);render(l);
      return result;
    }finally{l.changing=false;}
  }
  async function handle(l,j){
    let result;
    try{result=await perform(l,j);}catch(e){
      result={error:e.message,before_write:/Версия изменилась|не подтвердил|изменились|Доска сменилась/.test(e.message)};
      if(l===link)notice(e.message);
    }
    if(l!==link)return;
    // В совместной сборке внешнему агенту не нужны имена, ключи,
    // содержание предпросмотра, снимки или тексты локальных ошибок.
    const safe=M.background ? (result.error ? {error:'Действие не выполнено. Проверьте окно Mathh.',before_write:!!result.before_write}
      : {action:j.action,...(j.action==='board_state'?{data:result.data}:
        {canUndo:!!result.canUndo,undone:!!result.undone,applied:!!result.message})}) : M.actions.public(result);
    for(let i=0;i<5&&link===l;i++){
      try{await send(l,'done',{id:j.id,result:safe});return;}
      catch{await new Promise(r=>setTimeout(r,350*(i+1)));}
    }
  }
  async function listen(l){
    let errors=0;
    while(l===link){
      if(identity()!==l.snapshot||Date.now()>=l.expires*1000||(!l.changing&&l.scopes.includes('board')&&boardId()!==l.target)){
        await disconnect().catch(()=>{});notice('Контекст изменился. Подключите окно заново.');break;
      }
      try{
        const data=await send(l,'poll');errors=0;
        if(l!==link)break;
        if(data.closed){clearLink();break;}
        if(data.job)handle(l,data.job);
      }catch(e){
        if(++errors>3){if(l===link){clearLink();notice('Связь закрыта. Подключите окно заново.');}break;}
        await new Promise(r=>setTimeout(r,500));
      }
    }
  }
  H.signal?.addEventListener('abort',()=>{
    observer.disconnect();clearLink();open.remove();panel.remove();
  },{once:true});
  addEventListener('pagehide',()=>{
    if(!link)return;
    H.leave({kind:'close',client,binding:link.binding});clearLink();
  });
})();
