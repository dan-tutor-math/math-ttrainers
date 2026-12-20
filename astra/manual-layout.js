import {layoutPresets} from './layout-presets.js?v=97';
import {arrange,spacing} from './packing.js';

// Карточки остаются в штатном слое ручного размещения до одной общей записи.
// У миниатюры и холста общие координаты в единицах листа.
const node=(tag,cls,text='')=>{
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  if(tag==='button')el.type='button';
  return el;
};

const isImage=image=>typeof image?.src==='string' && /^data:image\/(png|webp|jpeg);base64,/.test(image.src) &&
  Number.isFinite(image.css?.w) && image.css.w>0 && Number.isFinite(image.css.h) && image.css.h>0;

export async function placeSet(root,pages,images,valid,close,ready,allowed,sheetTile,resize,freeSheets,user){
  const cards=pages.flatMap(page=>page.items.map(item=>({...item,page})));
  if(!Array.isArray(images) || images.length!==cards.length || !images.every(isImage))throw Error();
  const sizes=await Promise.all(images.map(shot=>placeGhostStartSize({shot})));
  if(!valid()){close();return;}
  const layer=placeGhostLayer(),ghosts=node('div','mai-ghosts');
  ghosts.dataset.tsNomirror='';
  const width=sheetWpx(),height=sheetHpx(),selected=new Set();
  const scheme=node('button','mai-scheme','Схема'),confirm=node('button','mai-add','Подтвердить');
  const cancel=node('button','mai-cancel','Отмена'),panel=node('div','mai-map');
  const note=node('p','mai-map-note'),error=node('p','mai-position-error');
  error.setAttribute('role','status');
  const life=new AbortController();
  const tools=node('div','mai-layout-tools');
  const more=node('button','mai-more','Расширенные настройки');
  const drawer=node('div','mai-advanced'),inside=node('div','mai-advanced-body');
  drawer.id='mai-advanced-'+crypto.randomUUID();
  more.setAttribute('aria-controls',drawer.id);
  more.setAttribute('aria-expanded','false');
  drawer.inert=true;
  drawer.setAttribute('aria-hidden','true');
  drawer.append(inside);
  const maps=node('div','mai-maps'),strip=node('div','mai-pages');
  const pagesTitle=node('div','mai-pages-title'),pageName=node('strong',''),total=node('span','');
  pagesTitle.append(pageName,total);
  const preset=node('select','mai-preset'),direction=node('select','mai-direction');
  function field(text,select,choices){
    const label=node('label','',text);
    select.setAttribute('aria-label',text);
    for(const [value,name] of choices)select.add(new Option(name,value));
    label.append(select);
    (select===preset?tools:inside).append(label);
  }
  field('Размещение',preset,[['source','Как в чате'],['tight','Вплотную'],['below','Место снизу'],
    ['right','Место справа'],['both','Снизу и справа']]);
  const custom=new Option('Свои настройки','custom');
  custom.disabled=true;
  preset.add(custom);
  let editing=null,savingPreset=false;
  const syncNote=node('div','mai-map-note');
  syncNote.hidden=true;
  syncNote.setAttribute('role','status');
  const library=cards.length>1?layoutPresets(user,preset,life.signal,{
    valid,
    notice:text=>{syncNote.textContent=text;syncNote.hidden=!text;},
    changed:()=>{
      if(!editing || library.current(editing))return;
      selectEditor(null);
      preset.value=mode='custom';
      status.textContent='Пресет изменился в другой вкладке или на другом устройстве. Раскладка осталась прежней.';
    }
  }):null;
  const transfer=node('button','mai-transfer','Перенести сюда');
  transfer.hidden=true;
  panel.append(tools);
  const cell=getCurrentBoard().cellSize;
  const sliders={};
  function slider(key,text,min,max,step){
    const row=node('label','mai-adjust'),input=node('input',''),value=node('span','mai-adjust-value');
    Object.assign(input,{type:'range',min,max,step});
    input.setAttribute('aria-label',text);
    row.append(node('span','',text),input,value);
    (key==='size'?tools:inside).append(row);
    sliders[key]={input,value};
    input.oninput=()=>changeLayout(key);
  }
  if(cards.length>1){
    slider('x','По горизонтали',0,24,.25);
    slider('y','По вертикали',0,24,.25);
  }
  slider('size','Размер заданий',40,150,5);
  const nameInput=node('input','mai-preset-name'),save=node('button','mai-preset-save','Сохранить');
  const status=node('div','mai-preset-status');
  const naming=node('form','mai-preset-form'),actions=node('div','mai-preset-actions');
  const copy=node('button','','Сохранить как новый'),remove=node('button','mai-remove','Удалить');
  const question=node('div','mai-preset-question'),prompt=node('strong','');
  const keep=node('button','','Оставить'),erase=node('button','mai-remove','Удалить');
  function confirmRemoval(asking){
    question.hidden=!asking;
    naming.hidden=asking;
    actions.hidden=asking || !editing;
    if(asking){
      prompt.textContent='Удалить пресет «'+editing.name+'»?';
      status.textContent='';
      keep.focus({preventScroll:true});
    }
  }
  function selectEditor(row){
    editing=row;
    nameInput.value=row?.name??'';
    save.textContent=row?'Обновить':'Сохранить';
    save.setAttribute('aria-label',save.textContent+' пресет');
    confirmRemoval(false);
  }
  if(library){
    field('Листы',direction,[['right','Вправо →'],['down','Вниз ↓']]);
    nameInput.type='text';
    nameInput.maxLength=48;
    nameInput.placeholder='Название пресета';
    nameInput.autocomplete='off';
    nameInput.setAttribute('aria-label',nameInput.placeholder);
    save.type='submit';
    status.setAttribute('role','status');
    naming.append(nameInput,save);
    actions.append(copy,remove);
    // Кнопка подтверждения не должна попадать под повторный тап по «Удалить».
    question.append(prompt,erase,keep);
    question.setAttribute('role','group');
    question.setAttribute('aria-label','Удаление пресета');
    inside.append(naming,actions,question,status);
    tools.append(more,drawer,syncNote);
    selectEditor(null);
    const canEdit=()=>!savingPreset && valid() && !positions && !busy && !drag && !drawer.inert && !panel.hidden;
    async function write(action){
      if(!canEdit())return;
      const deleting=action==='delete',updating=action==='update';
      const asking=!question.hidden;
      if(deleting!==asking || ((deleting || updating) && !editing))return;
      const {x,y,columns}=gaps[0];
      savingPreset=tools.inert=true;
      status.textContent='Сохраняю в аккаунте…';
      let result;
      try{
        result=await (deleting?library.remove(editing):library.save(nameInput.value,
          {x:x/cell,y:y/cell,columns,scale,axis:direction.value},updating?editing:null));
      }finally{
        savingPreset=tools.inert=false;
      }
      if(life.signal.aborted || !valid())return;
      if(result.error){
        status.textContent=result.error;
        if(!deleting){nameInput.focus();nameInput.select();}
        return;
      }
      preset.value=mode=result.id;
      selectEditor(library.find(mode));
      status.textContent=deleting?'Пресет удалён. Раскладка осталась прежней.':
        updating?'Пресет обновлён.':'Пресет сохранён в аккаунте.';
      save.focus({preventScroll:true});
    }
    naming.onsubmit=e=>{
      e.preventDefault();
      write(editing?'update':'create');
    };
    copy.onclick=()=>{
      if(!canEdit() || !editing)return;
      if(nameInput.value.trim()===editing.name){
        const title=editing.name;
        selectEditor(null);
        mode=preset.value='custom';
        nameInput.value=title;
        status.textContent='Введите название нового пресета.';
        nameInput.focus();
        nameInput.select();
      }else write('create');
    };
    remove.onclick=()=>{if(canEdit() && editing)confirmRemoval(true);};
    keep.onclick=()=>{confirmRemoval(false);remove.focus({preventScroll:true});};
    erase.onclick=()=>write('delete');
    nameInput.oninput=()=>{status.textContent='';};
    nameInput.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();more.focus();}
    };
  }
  panel.append(pagesTitle,strip,maps,note,transfer);
  panel.hidden=true;
  scheme.setAttribute('aria-expanded','false');
  root.replaceChildren(scheme,confirm,cancel,panel,error);
  // У одиночного задания панель идёт за рамкой, у подборки одна на всех.
  const bar=cards.length===1?node('div','bd-ghost-bar'):null;
  if(bar){
    confirm.className='bd-ghost-pin';
    confirm.textContent='Закрепить';
    cancel.className='bd-ghost-cancel';
    bar.append(node('span','bd-ghost-who',images[0].bank?'Задание с тренажёра':'Задание от Harness'),confirm,cancel);
  }
  let drag,frame,positions,previous='',busy=false;
  const source=pages;
  let axis='source',mode='source',active=0;
  const coords=()=>cards.map(({x,y,w,h,version,page})=>({x,y,w,h,version,axis,col:page.col,row:page.row}));
  const board=getCurrentBoard(),view={...cam};
  const initialDirection=board.pageOrder==='v'?'down':'right';
  direction.value=initialDirection;
  const visibleCards=()=>panel.hidden?cards:cards.filter(c=>c.page===pages[active]);
  function destroy(){
    life.abort();
    cancelAnimationFrame(frame);
    ghosts.remove();
    if(!positions && boardActive && board===getCurrentBoard() && !guidedView && !window.TrainerSession?.isShared?.())
      setZoom(view.zoom,view.x,view.y,0,0);
  }
  function focus(list,ceiling=1){
    const l=Math.min(...list.map(c=>c.left+c.x)),r=Math.max(...list.map(c=>c.left+c.x+c.w));
    const t=Math.min(...list.map(c=>c.top+c.y)),b=Math.max(...list.map(c=>c.top+c.y+c.h));
    const v=visibleBoardRect(),origin=layer.getBoundingClientRect();
    let x=(v.x-cam.x)*cam.zoom,y=(v.y-cam.y)*cam.zoom;
    let w=v.w*cam.zoom,h=v.h*cam.zoom;
    // Оставляем место для схемы сбоку или сверху на телефоне.
    const box=root.getBoundingClientRect();
    const left=box.left-origin.left-x-12,below=box.bottom-origin.top-y+12;
    if(!panel.hidden && left>=360)w=Math.min(w,left);
    else if(h-below>=110){h-=below;y+=below;}
    setZoom(Math.min(ceiling,(w-32)/(r-l),(h-32)/(b-t)),(l+r)/2,(t+b)/2,x+w/2,y+h/2);
  }
  function paint(){
    for(const c of cards){
      // Размер и обрезка снимка совпадают с syncPlaceGhost. Вся обводка,
      // ручки и прозрачность берутся из штатных правил .bd-ghost.
      // При тесной раскладке ручки соседних рамок перекрывают друг друга.
      // Доступны при наведении или выборе карточки на схеме и на холсте.
      c.ghost.hidden=!panel.hidden && c.page!==pages[active];
      const crowded=cards.length>2 && (c.h*cam.zoom<62 || cards.some(o=>o!==c && o.page===c.page &&
        Math.max(c.x-o.x-o.w,o.x-c.x-c.w,c.y-o.y-o.h,o.y-c.y-c.h)*cam.zoom<23));
      c.ghost.classList.toggle('mai-crowded',crowded && !selected.has(c));
      const z=cam.zoom,west=c.previewX!=null && c.previewX!==c.x;
      Object.assign(c.ghost.style,{left:(c.left+(c.previewX??c.x)-cam.x)*z+'px',top:(c.top+c.y-cam.y)*z+'px',
        width:(c.previewW??c.w)*z+'px',height:c.h*z+'px'});
      Object.assign(c.img.style,{width:c.w*z+'px',height:c.h*z+'px',left:west?'auto':'0px',right:west?'0px':'auto'});
      if(bar){
        const bw=bar.offsetWidth,bh=bar.offsetHeight;
        const x=(c.left+(c.previewX??c.x)-cam.x+(c.previewW??c.w)/2)*z-bw/2;
        const y=(c.top+c.y-cam.y)*z;
        const below=y+c.h*z+10,bottom=(canvas.clientHeight||cssH)-bh-76;
        bar.style.left=Math.max(8,Math.min((canvas.clientWidth||cssW)-bw-8,x))+'px';
        bar.style.top=Math.max(62,Math.min(bottom,below>bottom?y-bh-10:below))+'px';
      }
      if(c.marker){
        c.marker.setAttribute('aria-pressed',String(selected.has(c)));
        const style={left:100*c.x/width+'%',top:100*c.y/height+'%',
          width:100*c.w/width+'%',height:100*c.h/height+'%'};
        Object.assign(c.marker.style,style);
        Object.assign(c.dot.style,style);
      }
    }
    transfer.hidden=!selected.size || [...selected].some(c=>c.page===pages[active]);
    note.hidden=!transfer.hidden;
    note.textContent=selected.size?'Выбрано '+selected.size+' из '+cards.length+'. Перетащите за любой выбранный блок.':
      'Перетащите задание или выделите несколько рамкой.';
  }
  function sync(){
    if(life.signal.aborted)return;
    if(!valid()){close();return;}
    const key=[cam.x,cam.y,cam.zoom].join('/');
    if(previous!==key){previous=key;paint();}
    frame=requestAnimationFrame(sync);
  }
  function down(e,card,map,page){
    if(drag || busy || positions || !e.isPrimary || !valid())return;
    if(e.button!==0){
      if(!map)canvas.dispatchEvent(new PointerEvent('pointerdown',e));
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const el=e.currentTarget;
    el.setPointerCapture(e.pointerId);
    error.textContent='';
    const rect=map?.getBoundingClientRect();
    const box=card?null:node('i','mai-marquee');
    if(box)map.append(box);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,card,page,rect,box,start:coords(),moved:false};
    if(!map){
      card.ghost.classList.add('dragging');
      drag.corner=e.target.dataset.c;
      drag.side=e.target.dataset.s;
      if(drag.corner)setPlaceGhostLimits(card);
    }
    confirm.disabled=true;
  }
  function move(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {x,y,card,rect,page,box,start}=drag;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(!drag.moved && Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    if(drag.corner || drag.side){
      const o=start[card.index],west=(drag.corner||drag.side).includes('w');
      const w=o.w+(west?-dx:dx)/cam.zoom;
      if(drag.side){
        const scale=o.w/card.it.shot.css.w;
        card.previewW=clamp(w,TASK_MIN_CW*scale,TASK_MAX_CW*scale);
        card.previewX=west?o.x+o.w-card.previewW:o.x;
      }else{
        const north=drag.corner.includes('n'),ratio=o.w/o.h;
        const h=o.h+(north?-dy:dy)/cam.zoom;
        card.w=clamp(Math.max(w,h*ratio),card.minW,card.maxW);
        card.h=card.w/ratio;
        if(west)card.x=o.x+o.w-card.w;
        if(north)card.y=o.y+o.h-card.h;
      }
    }else if(box){
      const l=Math.min(x,e.clientX)-rect.left,t=Math.min(y,e.clientY)-rect.top;
      Object.assign(box.style,{left:l+'px',top:t+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'});
      selected.clear();
      for(const c of cards)if(c.page===page && c.x*rect.width/width<l+Math.abs(dx) &&
        (c.x+c.w)*rect.width/width>l && c.y*rect.height/height<t+Math.abs(dy) &&
        (c.y+c.h)*rect.height/height>t)selected.add(c);
    }else{
      if(!selected.has(card)){selected.clear();selected.add(card);}
      let mx=dx*(rect?width/rect.width:1/cam.zoom),my=dy*(rect?height/rect.height:1/cam.zoom);
      // На миниатюре трудно попасть в одну строку с точностью до пикселя.
      if(rect && selected.size===1){
        const p=start[card.index];
        for(const c of cards)if(c!==card && c.page===page){
          if(Math.abs(p.x+mx-c.x)<5*width/rect.width)mx=c.x-p.x;
          if(Math.abs(p.y+my-c.y)<5*height/rect.height)my=c.y-p.y;
        }
      }
      for(const c of selected){
        const p=start[c.index];
        mx=clamp(mx,-p.x,width-c.w-p.x);
        my=clamp(my,-p.y,height-c.h-p.y);
      }
      for(const c of selected){
        c.x=start[c.index].x+mx;
        c.y=start[c.index].y+my;
      }
    }
    paint();
  }
  async function reflow(card,side){
    const css=card.it.shot.css,scale=card.w/css.w;
    const cw=taskCwFor(css,scale,card.previewW);
    busy=true;
    card.ghost.classList.add('busy');
    try{
      const shot=await resize(card.index,card.version,cw);
      if(!isImage(shot))throw Error();
      const img=new Image();
      img.src=shot.src;
      await img.decode();
      if(life.signal.aborted || !valid())return;
      const w=shot.css.w*scale,h=shot.css.h*scale;
      const next={axis,col:card.page.col,row:card.page.row,x:side==='w'?card.x+card.w-w:card.x,y:card.y,w,h,version:shot.version};
      const trial=coords();
      trial[card.index]=next;
      if(!allowed(trial)){error.textContent='Не хватает места для новой ширины.';return;}
      Object.assign(card,next);
      card.it.shot=shot;
      card.img.src=shot.src;
    }catch{error.textContent='Не получилось изменить ширину задания.';}
    finally{
      card.ghost.classList.remove('busy');
      busy=false;
    }
  }
  async function up(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {card,box,start,moved,corner,side}=drag;
    drag=null;
    box?.remove();
    card?.ghost.classList.remove('dragging');
    if(e.type==='pointercancel')cards.forEach((c,i)=>Object.assign(c,start[i]));
    else if(side){
      if(moved && Math.abs(card.previewW-card.w)>=1)await reflow(card,side);
    }else if(corner){
      if(!allowed(coords())){
        Object.assign(card,start[card.index]);
        error.textContent='Не хватает места для нового размера.';
      }
    }else if(!moved){
      if(!card)selected.clear();
      else if(selected.has(card))selected.delete(card);
      else selected.add(card);
    }else if(card && !allowed(coords())){
      // При сбросе на другую карточку пробуем обменять их местами.
      const other=selected.size===1 && cards.find(c=>c!==card && c.page===card.page &&
        Math.abs(c.x-card.x)<c.w/2 && Math.abs(c.y-card.y)<c.h/2);
      if(other){
        const {x,y}=start[other.index];
        Object.assign(card,{x,y});
        Object.assign(other,{x:start[card.index].x,y:start[card.index].y});
      }
      if(!other || !allowed(coords())){
        cards.forEach((c,i)=>Object.assign(c,start[i]));
        error.textContent='Место занято. Выберите свободное место.';
      }
    }
    if(side)card.previewX=card.previewW=null;
    confirm.disabled=false;
    if(moved && card && !panel.hidden)focus(visibleCards());
    paint();
  }
  function bind(el,card,map,page){
    el.onpointerdown=e=>down(e,card,map,page);
    el.onpointermove=move;
    el.onpointerup=el.onpointercancel=up;
    el.oncontextmenu=e=>e.preventDefault();
  }
  for(const [index,c] of cards.entries()){
    const tile=sheetTile(c.page.col,c.page.row);
    c.index=index;c.left=tile.col*width;c.top=tile.row*height;
    c.ghost=node('div','bd-ghost');
    const clip=node('div','bd-ghost-clip'),img=node('img','');
    img.alt='Задание '+c.number;
    img.draggable=false;
    img.onerror=()=>{if(!life.signal.aborted)close();};
    const shot=images[index];
    c.it={shot};c.img=img;c.version=shot.version;
    img.src=shot.src;
    clip.append(img);c.ghost.append(clip);
    for(const corner of ['nw','ne','sw','se']){
      const handle=node('span','bd-ghost-h');
      handle.dataset.c=corner;
      c.ghost.append(handle);
    }
    if(shot.canReflow)for(const side of ['w','e']){
      const handle=node('span','bd-ghost-s');
      handle.dataset.s=side;handle.title='Ширина задания';
      c.ghost.append(handle);
    }
    ghosts.append(c.ghost);
    bind(c.ghost,c);
  }
  // У одиночной карточки та же стартовая точка, что в банке. В подборке
  // сохраняем готовую раскладку, если смена масштаба вызвала бы пересечение.
  const original=coords();
  cards.forEach((c,i)=>Object.assign(c,sizes[i]));
  let centered=false;
  if(cards.length===1){
    const c=cards[0],v=taskViewRect();
    c.x=v.x+(v.w-c.w)/2-c.left;
    c.y=v.y+Math.max(0,(v.h-c.h)/2)-c.top;
    centered=allowed(coords());
    if(!centered){c.x=original[0].x;c.y=original[0].y;}
  }
  if(!allowed(coords()) || pages.length>1)cards.forEach((c,i)=>Object.assign(c,original[i]));
  const initial=cards.map(c=>({x:c.x,y:c.y,w:c.w,h:c.h,version:c.version,sheet:source.indexOf(c.page)}));
  let scale=100,gaps=cards.map(c=>spacing('source',c.w));
  function syncSliders(){
    for(const [key,{input,value}] of Object.entries(sliders)){
      const size=key==='size';
      const n=size?scale:gaps[0][key]/cell;
      const label=Number(n.toFixed(2)).toLocaleString('ru-RU')+(size?'%':' кл.');
      if(!size)input.max=Math.max(24,Math.ceil(n));
      input.value=n;
      input.style.setProperty('--mai-progress',100*(input.valueAsNumber-input.min)/(input.max-input.min)+'%');
      input.setAttribute('aria-valuetext',label);
      value.textContent=label;
    }
  }
  syncSliders();
  function locate(c,page,x,y){
    const tile=sheetTile(page.col,page.row);
    Object.assign(c,{page,x,y,left:tile.col*width,top:tile.row*height});
  }
  function showSheet(i,ceiling=1){
    active=i;
    const list=cards.filter(c=>c.page===pages[i]);
    pageName.textContent='Лист '+(i+1)+' из '+pages.length;
    total.textContent='Заданий на листе · '+list.length+' из '+cards.length;
    Array.from(maps.children).forEach((el,j)=>el.hidden=j!==i);
    Array.from(strip.children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
    focus(list,ceiling);
    paint();
  }
  function changeLayout(key){
    const adjusting=key==='size' || key==='x' || key==='y';
    const saved=key==='preset' && library?.find(preset.value);
    const changedSaved=key==='axis' && library?.find(mode);
    const nextMode=adjusting || changedSaved?'custom':preset.value;
    const nextAxis=saved?.axis??direction.value;
    const reset=()=>{
      preset.value=mode;
      direction.value=axis==='source'?initialDirection:axis;
      syncSliders();
    };
    if(savingPreset || !valid() || positions || busy || drag)return reset();
    const restore=key==='preset' && nextMode==='source';
    const nextSize=saved?.scale??(restore?100:key==='size'?sliders.size.input.valueAsNumber:scale);
    const trial=coords();
    const nextGaps=cards.map((c,i)=>{
      const p=trial[i],o=initial[i];
      if(restore && o.version===c.version){
        p.w=o.w;
        p.h=o.h;
      }else if(nextSize!==scale){
        const ratio=nextSize/scale;
        p.w*=ratio;
        p.h*=ratio;
      }
      if(saved)return {x:saved.x*cell,y:saved.y*cell,columns:saved.columns};
      if(key==='preset')return spacing(nextMode,p.w);
      if(key==='x' || key==='y')return {...gaps[i],[key]:sliders[key].input.valueAsNumber*cell};
      return gaps[i];
    });
    if(trial.some((p,i)=>{
      const factor=p.w/cards[i].it.shot.css.w;
      return factor<TASK_MIN_S-1e-6 || factor>TASK_MAX_S+1e-6;
    })){
      error.textContent='Достигнут предел размера одной из карточек.';
      return reset();
    }
    let groups;
    if(key==='axis'){
      // При смене направления сохраняем и ручные правки.
      groups=pages.map(p=>cards.filter(c=>c.page===p).map(({index,x,y})=>({index,x,y})));
    }else if(restore){
      groups=source.map((_,i)=>initial.flatMap(({x,y,sheet},index)=>sheet===i?[{index,x,y}]:[]));
    }else if(cards.length===1){
      // Одиночная карточка меняет размер вокруг своего центра.
      const c=cards[0],{w,h}=trial[0];
      groups=[[{index:0,x:clamp(c.x+(c.w-w)/2,0,width-w),y:clamp(c.y+(c.h-h)/2,0,height-h)}]];
    }else{
      const items=trial.map((p,i)=>({...p,dx:nextGaps[i].x,dy:nextGaps[i].y}));
      groups=arrange(items,width,height,nextGaps[0]);
    }
    const route=(nextMode==='source' && nextAxis===initialDirection || cards.length===1)?'source':nextAxis;
    const targets=groups && freeSheets(route,groups.length);
    if(!groups || targets.length!==groups.length){
      error.textContent=groups?'В этом направлении не хватает свободных листов.':'Уменьшите карточку, чтобы она поместилась на листе.';
      return reset();
    }
    groups.forEach((items,i)=>{
      const {col,row}=targets[i];
      for(const {index,x,y} of items)Object.assign(trial[index],{axis:route,col,row,x,y});
    });
    if(!allowed(trial)){
      error.textContent='Для этой раскладки не хватает места. Проверьте размеры карточек.';
      return reset();
    }
    // Пока состав листов тот же, не перерисовываем фон миниатюр на каждом движении.
    const reuse=targets.length===pages.length && trial.every((p,i)=>
      cards[i].page.col===p.col && cards[i].page.row===p.row);
    const ceiling=adjusting?cam.zoom:1;
    axis=route;
    if(!reuse)pages=targets;
    groups.forEach((items,i)=>items.forEach(({index,x,y})=>{
      const c=cards[index];
      c.w=trial[index].w;
      c.h=trial[index].h;
      locate(c,pages[i],x,y);
    }));
    active=key==='preset'?0:Math.min(active,pages.length-1);
    mode=preset.value=nextMode;
    direction.value=nextAxis;
    status.textContent='';
    if(key==='preset')selectEditor(saved);
    else if(!question.hidden)confirmRemoval(false);
    gaps=nextGaps;
    scale=nextSize;
    syncSliders();
    error.textContent='';
    selected.clear();
    if(reuse)showSheet(active,ceiling);
    else buildMaps(ceiling);
  }
  preset.onchange=()=>changeLayout('preset');
  direction.onchange=()=>changeLayout('axis');
  transfer.onclick=()=>{
    if(!valid() || positions || busy || drag || !selected.size)return;
    const page=pages[active],trial=coords();
    // У выделенных карточек сохраняем размер. Перенос всей группы атомарный.
    const occupants=cards.filter(c=>c.page===page);
    for(const c of selected){
      const xs=[12,...occupants.map(o=>o.x+o.w+12)].sort((a,b)=>a-b);
      const ys=[12,...occupants.map(o=>o.y+o.h+12)].sort((a,b)=>a-b);
      let spot;
      for(const y of ys){
        const x=xs.find(x=>x+c.w<=width && y+c.h<=height && !occupants.some(o=>
          x<o.x+o.w+12 && x+c.w+12>o.x && y<o.y+o.h+12 && y+c.h+12>o.y));
        if(x!=null){spot={x,y};break;}
      }
      if(!spot){error.textContent='На этом листе не хватает места для выбранных заданий.';return;}
      Object.assign(trial[c.index],spot,{col:page.col,row:page.row});
      occupants.push(trial[c.index]);
    }
    if(!allowed(trial)){
      error.textContent='Оставьте хотя бы одно задание на каждом листе.';
      return;
    }
    for(const c of selected)locate(c,page,trial[c.index].x,trial[c.index].y);
    error.textContent='';
    buildMaps();
  };
  function buildMaps(ceiling=1){
    strip.replaceChildren();
    maps.replaceChildren();
    strip.hidden=pages.length===1;
    for(const [i,page] of pages.entries()){
      const map=node('div','mai-sheet');
      const list=cards.filter(c=>c.page===page);
      const tab=node('button','mai-page'),mini=node('span','mai-mini');
      mini.style.aspectRatio=width+'/'+height;
      tab.setAttribute('aria-label','Лист '+(i+1)+', заданий '+list.length);
      tab.append(mini,node('span','',String(i+1)));
      tab.onclick=()=>{if(!drag && !busy && !positions){error.textContent='';showSheet(i);}};
      strip.append(tab);
      maps.append(map);
      renderSheetThumb(map,sheetTile(page.col,page.row));
      bind(map,null,map,page);
      for(const c of list){
        const marker=c.marker=node('button','mai-block',String(c.number));
        marker.setAttribute('aria-label','Задание '+c.number);
        marker.onclick=e=>{
          if(e.detail || positions)return;
          if(selected.has(c))selected.delete(c);else selected.add(c);
          paint();
        };
        c.dot=node('i','');
        mini.append(c.dot);
        map.append(marker);
        bind(marker,c,map,page);
      }
    }
    showSheet(active,ceiling);
  }
  function refocus(){
    if(!panel.hidden && !life.signal.aborted && valid() && !drag && !positions)focus(visibleCards());
  }
  more.onclick=()=>{
    if(!valid() || drag || busy || positions)return;
    const opening=drawer.inert;
    drawer.inert=!opening;
    drawer.setAttribute('aria-hidden',String(!opening));
    more.setAttribute('aria-expanded',String(opening));
    if(!opening){status.textContent='';confirmRemoval(false);}
    // Переставляем камеру один раз в конце раскрытия, без скачков на каждом кадре.
    requestAnimationFrame(()=>{
      if(!drawer.getAnimations().length)refocus();
    });
  };
  drawer.ontransitionend=e=>{
    if(e.target===drawer && e.propertyName==='grid-template-rows')refocus();
  };
  scheme.onclick=()=>{
    if(!valid() || drag || busy || positions)return;
    panel.hidden=!panel.hidden;
    if(panel.hidden)confirmRemoval(false);
    else library?.refresh();
    scheme.setAttribute('aria-expanded',String(!panel.hidden));
    if(!panel.hidden && !cards[0].marker)return buildMaps();
    focus(visibleCards());
    paint();
  };
  cancel.onclick=()=>close();
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape' || positions || tools.querySelector('[data-mathh-open]') || e.defaultPrevented || e.target===nameInput)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if(!question.hidden){keep.click();return;}
    close();
  },{capture:true,signal:life.signal});
  confirm.onclick=e=>{
    if(!e.isTrusted || positions || !valid() || drag || busy)return;
    if(!allowed(coords())){error.textContent='Проверьте свободное место на листе.';return;}
    positions=coords();
    confirm.disabled=scheme.disabled=cancel.disabled=true;
    confirm.textContent='Сохраняю…';
    ready();
  };
  window.addEventListener('resize',()=>{if(!drag && valid())focus(visibleCards());},{signal:life.signal});
  if(bar)ghosts.append(bar);
  layer.append(ghosts);
  if(!centered)focus(cards);
  sync();
  return {destroy,get positions(){return positions;}};
}
