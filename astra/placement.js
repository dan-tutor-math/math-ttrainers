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
