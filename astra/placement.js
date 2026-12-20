function verticalPlacement(){
  return typeof verticalLayout === 'function' && verticalLayout();
}
export function placementLimits(board){
  // Открытая до обновления доска может загрузить новый модуль агента.
  if (typeof boardSheetLimits === 'function') return boardSheetLimits(board);
  return { first: 0, last: SHEET_COLS - 1, top: 0, bottom: SHEET_ROWS - 1 };
}
function origin(){
  return verticalPlacement() ? { col: 0, row: 0 } : { col: Math.floor(SHEET_COLS / 2), row: Math.floor(SHEET_ROWS / 2) };
}
export function sheetTile(col, row){
  const o = origin();
  return { col: col + o.col, row: o.row - row };
}
export function currentSheet(){
  const area=visibleBoardRect(), o=origin(), limits=placementLimits();
  const col=clamp(Math.floor((area.x+area.w/2)/sheetWpx()),limits.first,limits.last);
  const row=clamp(Math.floor((area.y+area.h/2)/sheetHpx()),limits.top,limits.bottom);
  return {col:col-o.col,row:o.row-row};
}
const channel=user=>'mathh:ai:sheet:'+user;
const supported=()=>typeof BroadcastChannel==='function';
// Между вкладками того же преподавателя передаём только позицию для запрошенной доски.
export function shareSheet(user,valid,signal){
  if(!supported())return;
  receiveLayouts(user,valid,signal);
  const port=new BroadcastChannel(channel(user));
  signal.addEventListener('abort',()=>port.close(),{once:true});
  port.onmessage=({data})=>{
    if(!data?.request || !valid() || !boardActive || !viewReady || guidedView || guestBoardSession)return;
    const b=getCurrentBoard();
    if(!b || boardIsDeck(b) || getBoardAccess()!=='full' || b.trashedAt ||
       (data.cloud?b.cloudBoardId!==data.cloud:b.id!==data.id))return;
    port.postMessage({reply:data.request,...currentSheet(),live:!!window.TrainerSession?.isShared?.(),
      focused:document.hasFocus(),visible:!document.hidden});
  };
}
// Вкладки независимо находят ту же последовательность пустых листов.
// Начало задаёт проверенный предпросмотр. За границы доски не выходим.
function emptySheets(pages,board,axis,count,boxes){
  if(axis==='source')return pages;
  if(axis!=='right' && axis!=='down')return [];
  const width=sheetWpx(),height=sheetHpx(),list=[];
  let {col,row}=pages[0];
  for(let n=0;n<Math.max(SHEET_COLS,SHEET_ROWS) && list.length<count && within({col,row});n++){
    const tile=sheetTile(col,row),x=tile.col*width,y=tile.row*height;
    if(!boxes.some(b=>x<b.maxX && x+width>b.minX && y<b.maxY && y+height>b.minY))list.push({col,row});
    if(axis==='right')col++;else row--;
  }
  return list;
}
const obstacles=board=>board.objects.filter(o=>typeof isBoardContent!=='function' || isBoardContent(o)).map(objectBBox);
export function validPositions(pages,positions,board){
  if(!Array.isArray(positions) || !positions.length || positions.length!==pages.reduce((n,p)=>n+p.items.length,0))return false;
  const boxes=obstacles(board),axis=positions[0]?.axis;
  const keys=new Set(positions.map(p=>p?.col+','+p?.row));
  const sheets=emptySheets(pages,board,axis,keys.size,boxes);
  if(sheets.length!==keys.size || sheets.some(p=>!keys.has(p.col+','+p.row)))return false;
  const width=sheetWpx(),height=sheetHpx();
  for(const p of positions){
    if(!p || p.axis!==axis || !within(p))return false;
    const {x,y,w,h,col,row}=p;
    const tile=sheetTile(col,row);
    if(!Number.isFinite(w) || !Number.isFinite(h) || w<=0 || h<=0)return false;
    if(!Number.isFinite(x) || !Number.isFinite(y) || x<0 || y<0 || x+w>width || y+h>height)return false;
    const left=tile.col*width+x,top=tile.row*height+y;
    if(boxes.some(b=>left<b.maxX && left+w>b.minX && top<b.maxY && top+h>b.minY))return false;
    boxes.push({minX:left,maxX:left+w,minY:top,maxY:top+h});
  }
  return true;
}
const previewChannel=user=>channel(user)+':preview';
const lease=8000;
export function layoutStamp(b){
  return JSON.stringify([b.pageOrder,sheetWpx(),sheetHpx(),placementLimits(b),b.objects.map(o=>o.id)]);
}
async function versionOf(target,stamp){
  const bytes=new TextEncoder().encode(JSON.stringify([target.name,target.cloud,stamp.rev,stamp.layout]));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
}
export function offerLayout(user,target,stamp,pages,images,actions,guard,invalidate,signal){
  const link=node('a','Открыть «'+target.name+'»');
  link.href='boards.html#board='+encodeURIComponent(target.id);
  link.target='_blank';
  link.rel='noopener';
  actions.append(link);
  if(!supported())return {close:()=>link.remove()};
  // Не показываем ссылку на мгновение, если доска уже открыта.
  link.hidden=true;
  const fallback=setTimeout(()=>{link.hidden=false;},300);
  const port=new BroadcastChannel(previewChannel(user)),draft=crypto.randomUUID();
  const layout=pages.map(({col,row,items})=>({col,row,items:items.map(({x,y,w,h,number})=>({x,y,w,h,number}))}));
  const confirm=actions.querySelector('button.primary');
  const picker=actions.parentElement.querySelector('.mai-place');
  let closed=false,peer,version,last,probe,resolveProbe,manual=false,positions,challenge,resizing=false;
  const status=node('span','Разместите задания на доске «'+target.name+'».');
  const post=message=>port.postMessage({draft,id:target.id,...message});
  function close(){
    if(closed)return;
    closed=true;
    clearInterval(timer);
    clearTimeout(fallback);
    status.remove();
    if(manual){
      confirm.disabled=false;
      if(picker)picker.inert=false;
    }
    signal.removeEventListener('abort',close);
    window.removeEventListener('pagehide',revoke);
    link.remove();
    post({type:'withdraw'});
    port.close();
    resolveProbe?.(false);
  }
  function revoke(){
    if(closed)return;
    close();
    invalidate();
  }
  function current(){
    if(closed)return false;
    try{guard();return true;}catch{revoke();return false;}
  }
  function advertise(){
    if(!current())return;
    if(peer && Date.now()-last>lease)return revoke();
    post({type:'offer',version,peer});
  }
  port.onmessage=({data:m})=>{
    if(m?.draft!==draft || m.id!==target.id || !m.peer || peer && peer!==m.peer || !current())return;
    if(m.type==='stale')return revoke();
    if(m.type==='request' && !peer){
      peer=m.peer;
      last=Date.now();
      post({type:'layout',peer,layout});
    }else if(peer && m.type==='accept' && !manual){
      if(!confirm || confirm.disabled || !actions.contains(confirm))return revoke();
      manual=true;
      confirm.disabled=true;
      if(picker)picker.inert=true;
      actions.prepend(status);
      post({type:'images',peer,images:images.list()});
    }else if(manual && !challenge && !resizing && m.type==='resize'){
      resizing=true;
      images.resize(m.index,m.version,m.cw).catch(()=>null).then(image=>{
        resizing=false;
        if(current())post({type:'resized',peer,request:m.request,image});
      });
    }else if(manual && !resizing && m.type==='ready' && !challenge){
      // Старый ответ или повторное событие не могут закрепить набор.
      challenge=crypto.randomUUID();
      post({type:'read',peer,challenge});
    }else if(manual && challenge && m.type==='positions' && m.challenge===challenge && !positions){
      if(!actions.contains(confirm) || !Array.isArray(m.positions))return revoke();
      positions=m.positions;
      // Единственный исполнитель — тот же ожидающий шаг чата, со всеми
      // проверками владельца, режима, версии и повторного запуска.
      confirm.disabled=false;
      confirm.click();
    }else if(peer && m.type==='seen'){
      link.remove();
      last=Date.now();
      if(probe && m.probe===probe)resolveProbe(true);
    }
  };
  const timer=setInterval(()=>{if(version)advertise();},1200);
  signal.addEventListener('abort',close,{once:true});
  window.addEventListener('pagehide',revoke,{once:true});
  versionOf(target,stamp).then(value=>{version=value;advertise();},close);
  return {close,get positions(){return positions;},async verify(){
    if(!current() || manual && !positions)return false;
    if(!peer)return true;
    // Отсутствие ответа после закрытия вкладки не считается подтверждением версии.
    probe=crypto.randomUUID();
    const seen=new Promise(resolve=>{resolveProbe=resolve;});
    const timeout=setTimeout(()=>resolveProbe(false),2500);
    post({type:'check',peer,probe});
    const ok=await seen;
    clearTimeout(timeout);
    return ok && current();
  }};
}

function receiveLayouts(user,valid,signal){
  const port=new BroadcastChannel(previewChannel(user)),pending=new Map();
  const stack=node('aside');
  stack.className='mai-board-drafts';
  stack.dataset.tsNomirror='';
  stack.setAttribute('aria-label','Подборки Harness');
  const personal=()=>!signal.aborted && valid() && boardActive && viewReady && !guidedView && !guestBoardSession &&
    getBoardAccess()==='full' && !window.TrainerSession?.isShared?.() &&
    !window.StudentMemory?.lessonRun?.() && !window.GroupLesson?.active?.();
  function receive({data:m}){
    if(typeof m?.draft!=='string')return;
    const item=pending.get(m.draft);
    if(item)return item.receive(m);
    if(m.type!=='offer' || m.peer || !personal())return;
    const b=getCurrentBoard();
    if(!b || b.id!==m.id || boardIsDeck(b) || !Array.isArray(b.objects))return;
    const peer=crypto.randomUUID(),rev=b.rev,layout=layoutStamp(b),name=b.name,cloud=b.cloudBoardId||null;
    const send=(type,values)=>port.postMessage({type,peer,...values,id:b.id,draft:m.draft});
    let last=Date.now(),root,requested=false,pages,editor,accepted=false,loading=false,resizeJob;
    function resize(index,version,cw){
      return new Promise(resolve=>{
        const request=crypto.randomUUID();
        resizeJob={request,resolve};
        send('resize',{index,version,cw,request});
      });
    }
    function close(stale=true){
      if(pending.get(m.draft)?.close!==close)return;
      pending.delete(m.draft);
      editor?.destroy();
      resizeJob?.resolve(null);
      root?.remove();
      if(!stack.childElementCount)stack.remove();
      if(stale)send('stale');
    }
    function check(full=true){
      if(pending.get(m.draft)?.close!==close)return false;
      if(personal() && getCurrentBoard()===b && b.id===m.id && b.name===name && (b.cloudBoardId||null)===cloud &&
         !b.trashedAt && !b.cloudPendingId && (!cloud || b.cloudRole==='owner') && !boardIsDeck(b) &&
         rev===b.rev && Array.isArray(b.objects) && (!full || layout===layoutStamp(b)) && Date.now()-last<lease)return true;
      close();
      return false;
    }
    function accept(){
      if(accepted || !check())return;
      if(placeGhost || stack.querySelector('[data-placing]')){
        showTrainersToast('Завершите текущее размещение.');
        return;
      }
      root.dataset.placing='';
      accepted=true;
      send('accept');
    }
    pending.set(m.draft,{close,check,receive(msg){
      if(msg.type==='withdraw')return close(false);
      if(msg.peer!==peer || !requested || !check())return;
      if(msg.type==='layout' && !root){
        pages=msg.layout;
        if(!Array.isArray(pages) || !pages.length || !pages.every(p=>p && within(p) && Array.isArray(p.items) &&
          p.items.length && p.items.every(it=>it && [it.number,it.x,it.y,it.w,it.h].every(Number.isFinite))))return close();
        root=layoutNotice(pages,accept,close);
        stack.append(root);
        if(!stack.isConnected)document.body.append(stack);
      }
      if(msg.type==='images' && accepted && !loading){
        loading=true;
        import('./manual-layout.js').then(async({placeSet})=>{
          if(check())editor=await placeSet(root,pages,msg.images,()=>check(false) && !placeGhost,close,
            ()=>send('ready'),positions=>validPositions(pages,positions,b),sheetTile,resize,
            (axis,count)=>emptySheets(pages,b,axis,count,obstacles(b)),user);
        }).catch(()=>close());
      }
      if(msg.type==='resized' && resizeJob && msg.request===resizeJob.request){
        resizeJob.resolve(msg.image);
        resizeJob=null;
      }
      if(msg.type==='read' && editor?.positions && msg.challenge)
        send('positions',{challenge:msg.challenge,positions:editor.positions});
      if(root && ['layout','offer','check'].includes(msg.type)){
        if(msg.type==='check' && accepted && !editor?.positions)return close();
        last=Date.now();
        send('seen',{probe:msg.probe});
      }
    }});
    (async()=>{
      const version=await versionOf({name,cloud},{rev,layout});
      if(version!==m.version)return close();
      if(cloud){
        const {privateBoard}=await import('./board.js?v=95');
        await privateBoard({user,guard:check},b);
      }
      if(!check())return;
      requested=true;
      send('request');
    })().catch(()=>close());
  }
  port.onmessage=receive;
  // В фоне достаточно сверять rev. Полную раскладку сверяем перед показом и записью.
  const timer=setInterval(()=>pending.forEach(item=>item.check(false)),400);
  const clear=()=>pending.forEach(item=>item.close());
  window.addEventListener('pagehide',clear,{signal});
  window.addEventListener('hashchange',()=>pending.forEach(item=>item.check()),{signal});
  signal.addEventListener('abort',()=>{clearInterval(timer);clear();port.close();},{once:true});
}

function layoutNotice(pages,accept,close){
  const root=node('section'),count=pages.reduce((n,p)=>n+p.items.length,0);
  const title=node('button',count+(count===1?' задание':count>=2 && count<=4?' задания':' заданий')+' от Harness');
  const cancel=node('button','×');
  title.type=cancel.type='button';
  title.append(node('span','Принять'));
  cancel.title='Отменить подборку';
  cancel.setAttribute('aria-label',cancel.title);
  cancel.onclick=()=>close();
  title.onclick=accept;
  root.append(title,cancel);
  return root;
}

export async function activeSheet(user,board){
  if(!supported() || !board)return;
  const port=new BroadcastChannel(channel(user)),request=crypto.randomUUID();
  let best=-1,sheet;
  port.onmessage=({data})=>{
    if(data?.reply!==request || !within(data))return;
    const score=(data.live?4:0)+(data.focused?2:0)+(data.visible?1:0);
    if(score>best){best=score;sheet={col:data.col,row:data.row};}
  };
  port.postMessage({request,id:board.id,cloud:board.cloud});
  await new Promise(resolve=>setTimeout(resolve,110));
  port.close();
  return sheet;
}
function within({col,row}){
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  const tile = sheetTile(col, row), limits = placementLimits();
  return tile.col >= limits.first && tile.col <= limits.last && tile.row >= limits.top && tile.row <= limits.bottom;
}
export function nearby(anchor,vertical=false){
  if (verticalPlacement()){
    const out = [];
    // Сначала текущий лист, затем соседние под ним. Горизонтальная раскладка
    // переходит на следующий ряд у последнего доступного столбца.
    const { first, last, bottom } = placementLimits();
    let { col, row } = anchor;
    if (!within(anchor)) return out;
    while (out.length < SHEET_ROWS && -row <= bottom){
      out.push({ col, row });
      if (vertical || ++col > last){ row--; if (!vertical) col = first; }
    }
    return out;
  }
  const list=[anchor];
  for(let n=1;n<Math.max(SHEET_COLS,SHEET_ROWS);n++){
    const {col,row}=anchor;
    const pair=[{col:col+n,row},{col:col-n,row}];
    const other=[{col,row:row-n},{col,row:row+n}];
    list.push(...(vertical?other:pair),...(vertical?pair:other));
  }
  return list.filter(within);
}
export function requestedSheet(text,sheet){
  const pos=text.match(/(?:лист|страниц)[а-я]*\s*\(\s*([−-]?\d+)\s*[,;]\s*([−-]?\d+)\s*\)/iu);
  if(pos){
    const [col,row]=pos.slice(1).map(s=>Number(s.replace('−','-')));
    if(within({col,row}))return {col,row};
    throw Error('Координаты за границей доски. Укажите другой лист.');
  }
  const left=/левее|(?:лист|страниц)[а-я]* слева/iu.test(text);
  const right=/правее|(?:лист|страниц)[а-я]* справа/iu.test(text);
  if(left===right)return sheet;
  const next={col:sheet.col+(left?-1:1),row:sheet.row};
  return within(next)?next:sheet;
}
const label=p=>'('+p.col+', '+p.row+')';
const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
export function placementPicker(getSheet,guard,onPick,canSelectArea,resume=run=>run()){
  // Между жестами другой чат может открыть в общем редакторе доску другого размера.
  const width=sheetWpx(),height=sheetHpx();
  const root=node('details'),summary=node('summary'),nav=node('div'),map=node('div'),hint=node('p'),error=node('p');
  root.className='mai-place';
  root.dataset.tsNomirror='';
  error.setAttribute('role','status');
  root.append(summary,nav,map,hint,error);
  hint.textContent=canSelectArea?'Нажмите в точке начала или выделите прямоугольник для заданий.':'Выберите лист для набора.';
  let selected,pages=[],moving=false,drag;
  const controls=[];
  const button=(name,action)=>{
    const b=node('button',name);
    b.type='button'; b.onclick=action; nav.append(b);controls.push(b);
    return b;
  };
  function draw(){
    summary.textContent='Размещение · лист '+label(selected)+(selected.area?' · область':'');
    if(!root.open)return;
    renderSheetThumb(map, sheetTile(selected.col, selected.row));
    const canvas=map.firstChild,ctx=canvas.getContext('2d');
    canvas.setAttribute('aria-label','Предпросмотр листа '+label(selected));
    ctx.scale(canvas.width/width,canvas.height/height);
    // Цвет бумаги может быть светлым даже в тёмном окне чата.
    const sample=document.createElement('canvas');
    sample.width=sample.height=1;
    const swatch=sample.getContext('2d');
    swatch.fillStyle=boardPaperColor();
    swatch.fillRect(0,0,1,1);
    const paper=swatch.getImageData(0,0,1,1).data;
    const accent=root.ownerDocument.defaultView.getComputedStyle(summary).color;
    ctx.strokeStyle=ctx.fillStyle='color-mix(in srgb, '+accent+' 64%, '+
      (paper[0]+paper[1]+paper[2]>390?'black':'white')+')';
    ctx.lineWidth=2*width/canvas.width;
    for(const item of pages.find(p=>p.col===selected.col && p.row===selected.row)?.items||[]){
      ctx.globalAlpha=.23;ctx.fillRect(item.x,item.y,item.w,item.h);
      ctx.globalAlpha=1;ctx.strokeRect(item.x,item.y,item.w,item.h);
      const size=Math.min(item.h*.65,Math.max(28,11*width/canvas.width));
      ctx.font='bold '+size+'px sans-serif';
      ctx.fillText(String(item.number),item.x+10,item.y+size+4);
    }
    const a=selected.area;
    if(a){ctx.setLineDash([12,8]);ctx.strokeRect(a.x,a.y,a.w,a.h);}
  }
  async function pick(value){
    if(moving)return;
    error.textContent='';
    moving=true;controls.forEach(b=>b.disabled=true);
    const valid=ok=>{
      root.toggleAttribute('data-invalid',!ok);
      root.dispatchEvent(new Event('placementchange',{bubbles:true}));
    };
    valid(false);
    try{
      await resume(async()=>{
        guard();
        if(!value)value=await getSheet();
        guard();
        if(!within(value))throw Error('Это край доски. Выберите другой лист.');
        selected=value;
        pages=[];
        draw();
        await onPick(value);
      });
      valid(true);
    }catch(e){error.textContent=e.message;}
    finally{moving=false;controls.forEach(b=>b.disabled=false);}
  }
  for(const [name,x,y] of [['←',-1,0],['↑',0,1],['↓',0,-1],['→',1,0]]){
    button(name,()=>pick({col:selected.col+x,row:selected.row+y})).setAttribute('aria-label',
      'Лист '+({'←':'левее','→':'правее','↑':'выше','↓':'ниже'})[name]);
  }
  button('Текущий',()=>pick());
  if(canSelectArea)button('Весь лист',()=>pick({col:selected.col,row:selected.row}));
  root.ontoggle=async()=>{
    if(!root.open || moving)return;
    try{await resume(()=>{guard();draw();});}
    catch(e){error.textContent=e.message;map.replaceChildren();}
  };
  if(canSelectArea){
    const point=e=>{
      const r=map.firstChild.getBoundingClientRect();
      return {x:Math.round(clamp((e.clientX-r.left)/r.width,0,1)*width),
        y:Math.round(clamp((e.clientY-r.top)/r.height,0,1)*height)};
    };
    const rect=p=>({x:Math.min(drag.x,p.x),y:Math.min(drag.y,p.y),w:Math.abs(drag.x-p.x),h:Math.abs(drag.y-p.y)});
    map.onpointerdown=e=>{
      if(moving || e.button!==0 || !e.isPrimary || e.target!==map.firstChild)return;
      map.setPointerCapture(e.pointerId);drag=point(e);
      drag.mark=node('i');map.append(drag.mark);
    };
    map.onpointermove=e=>{
      if(!drag||!e.isPrimary)return;
      const r=rect(point(e));
      Object.assign(drag.mark.style,{left:100*r.x/width+'%',top:100*r.y/height+'%',
        width:100*r.w/width+'%',height:100*r.h/height+'%'});
    };
    map.onpointercancel=()=>{drag?.mark.remove();drag=null;};
    map.onpointerup=e=>{
      if(!drag||!e.isPrimary)return;
      const area=rect(point(e));
      if(area.w<20&&area.h<20)Object.assign(area,{w:width-area.x,h:height-area.y});
      map.onpointercancel();
      pick({...selected,area});
    };
  }
  return {root,update(next){
    pages=next;
    if(next.length)selected={col:next[0].col,row:next[0].row,area:next[0].area};
    draw();
  }};
}
