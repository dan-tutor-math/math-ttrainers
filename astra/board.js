import {activeSheet,currentSheet,nearby,placementLimits,placementPicker,requestedSheet,sheetTile,validPositions} from './placement.js?v=95';
const ensure=(test,text)=>{if (!test) throw Error(text);};
const labelOf=p=>'('+p.col+', '+p.row+')';
const at=(col,row)=>{
  const tile = sheetTile(col, row);
  return { col, row, x: tile.col * sheetWpx(), y: tile.row * sheetHpx() };
};
// Камера задаёт только начальный лист. Поиск места и вставка её не перемещают.
export function lessonKey() {
  const ts=window.TrainerSession;
  return JSON.stringify([ts?.getCode?.()||'',window.StudentMemory?.lessonRun?.()||'',
    !!ts?.isShared?.(),!!window.GroupLesson?.active?.()]);
}
export function liveLesson() {
  return !!(window.TrainerSession?.isShared?.() || window.StudentMemory?.lessonRun?.() || window.GroupLesson?.active?.());
}
export async function attach(session) {
  await session.check();
  const b=getCurrentBoard();
  const board={id:b?.id,name:b?.name};
  requireBoard({board});
  await privateBoard(session,b);
  ensure(requireBoard({board})===b,'Доска сменилась.');
  return board;
}
function requireBoard(context) {
  const b=getCurrentBoard();
  ensure(context.board && b && !window.boardsStorageLocked() && !guestBoardSession && boardActive && viewReady && !guidedView && !boardIsDeck(b) && b?.id===context.board.id &&
    b.name===context.board.name && !b.trashedAt && !b.cloudPendingId && (!b.cloudBoardId || b.cloudRole==='owner') &&
    getBoardAccess()==='full' && Array.isArray(b.objects),'Откройте личную доску этого диалога. Другие доски менять нельзя.');
  return b;
}
function version(b) {
  return JSON.stringify([b.id,b.name,b.cloudBoardId,sheetWpx(),sheetHpx(),b.pageOrder,placementLimits(b),lessonKey()]);
}
async function saved(context,objects) {
  const ok=await idbSaveDB();
  const b=requireBoard(context);
  ensure(ok && !window.boardsStorageLocked() && objects.every(o=>b.objects.some(v=>v.id===o.id)),
    'Не удалось подтвердить сохранение. Проверьте эту же доску, не повторяйте добавление.');
  undoCloseOpen();
  boardsRedraw();
  return b.cloudBoardId?'Проверьте синхронизацию при повторном открытии.':'Сохранено в браузере. Перенос в облако начнётся после выхода к списку досок.';
}
async function create(context,name,session) {
  ensure(!liveLesson() && !boardActive && !context.board && !liveBoards().some(b=>b.name===name),'Такое имя уже есть или открыта доска. Проверьте список досок.');
  const before=new Set(liveBoards().map(b=>b.id));
  const btn=document.getElementById('blCreateBoard');
  ensure(btn?.getClientRects().length && !curRealFolderId() && !inTrashView(),'Откройте основной список досок.');
  // Геометрию берём из уже сверенного редактором оригинала, вне аргументов модели.
  const paper=context.copyPaper;
  if(paper?.vertical)createBoard(structuredClone(paper.vertical));
  else btn.click();
  const b=liveBoards().find(b=>!before.has(b.id));
  ensure(b,'Проверьте список перед повтором.');
  context.board={id:b.id,name};
  context.remember();
  const end=performance.now()+15000;
  while (!boardActive || !viewReady || getCurrentBoard()?.id!==b.id) {
    await new Promise(resolve=>setTimeout(resolve,60));
    session.guard();
    ensure(performance.now()<end,'Доска уже создана. Проверьте её в списке перед продолжением.');
  }
  session.guard();
  if(paper&&!paper.vertical){
    b.sheetCols=paper.cols;b.sheetRows=paper.rows;b.cellSize=paper.cell;b.pageOrder=paper.order;
    updateSettingsUI();
  }
  const field=document.getElementById('bdName');
  field.value=name;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  requireBoard(context);
  return 'Создана личная доска «'+name+'». '+await saved(context,[]);
}
// Для каждого масштаба ищем самое узкое разбиение последовательности
// на колонки. Номера идут сверху вниз, колонки — слева направо.
function examLayout(items,width,height){
  const gap=12,n=items.length;
  function fit(scale){
    const dp=[{width:0}];
    for(let to=1;to<=n;to++){
      let w=0,h=0,best;
      for(let from=to-1;from>=0;from--){
        const o=items[from].object;
        h+=o.h*scale+(to-1===from?0:gap);
        if(h>height-76)break;
        w=Math.max(w,o.w*scale);
        const size=dp[from].width+w+(from?gap:0);
        if(!best||size<best.width)best={width:size,from,w,h};
      }
      if(!best||best.width>width-40)return null;
      dp.push(best);
    }
    const columns=[];
    for(let end=n;end;end=dp[end].from)columns.unshift({...dp[end],end});
    return columns;
  }
  let lo=15,hi=100,columns,scale;
  while(lo<=hi){
    const percent=Math.floor((lo+hi)/2),layout=fit(percent/100);
    if(layout){columns=layout;scale=percent/100;lo=percent+1;}else hi=percent-1;
  }
  ensure(columns,'Вариант слишком велик для этого листа. Увеличьте размер листа. Доска не изменена.');
  const positions=[];
  let x=20;
  for(const {from,end,w,h} of columns){
    const spacing=gap+Math.min(24,(height-76-h)/Math.max(1,end-from-1));
    let y=56;
    for(const {object} of items.slice(from,end)){
      positions.push({x,y});y+=object.h*scale+spacing;
    }
    x+=w+gap;
  }
  return {positions,scale};
}
function layout(sections,context,mode,anchor) {
  const candidates=nearby(anchor,getCurrentBoard().pageOrder==='v');
  const width=sheetWpx(),height=sheetHpx(),objects=[],pages=[];
  const sourceObjects=getCurrentBoard().objects;
  const obstacles=(typeof isBoardContent === 'function' ? sourceObjects.filter(isBoardContent) : sourceObjects).map(objectBBox);
  const taken=(x,y,w,h)=>obstacles.some(b=>x<b.maxX && b.minX<x+w && y<b.maxY && b.minY<y+h);
  let page, col=0;
  const pageFor=(title,existing)=>{
    let p=existing;
    while (!p && col<candidates.length) {
      const {col:x,row:y}=candidates[col++];
      const candidate=at(x,y);
      if(!taken(candidate.x,candidate.y,width,height))p=candidate;
    }
    const bounds = placementLimits();
    ensure(p && p.x >= bounds.first * width && p.x < (bounds.last + 1) * width &&
      p.y >= bounds.top * height && p.y < (bounds.bottom + 1) * height,
      'Не найден свободный лист поблизости. Доска не изменена.');
    page={...p,title,width,height,items:[]}; pages.push(page);
    if (!existing) {
      const o={id:uid(),type:'text',fontSize:18,boxW:width-76,content:title,color:'--pencil'};
      measureTextObj(o);
      put(o,48,13);
    }
  };
  function put(o,x,y,item) {
    const {w,h}=o;
    ensure(x>=0 && y>=0 && w>0 && h>0 && x+w<=width && y+h<=height &&
      !taken(page.x+x,page.y+y,w,h),'Нарушена граница листа или задания пересеклись. Доска не изменена.');
    o.points=[{x:page.x+x,y:page.y+y}];
    obstacles.push({minX:page.x+x,minY:page.y+y,maxX:page.x+x+w,maxY:page.y+y+h});
    objects.push(o);
    if (item) {
      // Закрепляем все форматы задания, включая обычный текст и формулы. Заголовок листа остаётся свободным.
      o.locked=true;
      const {object,...meta}=item;
      page.items.push({...meta,id:o.id,w,h,x,y,interactive:!!o.task});
    }
  }
  // На начатом листе ищем свободное место между записями. Вручную
  // выделенная область ограничивает весь набор, выход за неё требует нового выбора.
  const start=at(anchor.col,anchor.row);
  if(!anchor.area && sections.some(s=>s.space))anchor={...anchor,emptySheet:true};
  if(!anchor.emptySheet && ['author_cards','picked_cards','worksheet'].includes(mode) &&
     (anchor.area || taken(start.x,start.y,width,height))){
    const area=anchor.area||{x:24,y:24,w:width-48,h:height-48};
    const right=area.x+area.w,bottom=area.y+area.h;
    const free=(w,h)=>{
      const boxes=obstacles.filter(b=>b.minX<start.x+right && b.minY<start.y+bottom &&
        b.maxX>start.x+area.x && b.maxY>start.y+area.y);
      const xs=[area.x,...new Set(boxes.map(b=>Math.ceil(b.maxX-start.x+16)))].sort((a,b)=>a-b);
      boxes.sort((a,b)=>a.minY-b.minY);
      for(const x of xs){
        if(x+w>right)break;
        let y=area.y;
        for(const b of boxes){
          if(b.minY>=start.y+y+h)break;
          if(b.minX>=start.x+x+w || b.maxX<=start.x+x)continue;
          if(b.maxY>start.y+y)y=Math.ceil(b.maxY-start.y+16);
        }
        if(y+h<=bottom)return {x,y};
      }
    };
    col=1;
    const rest=[];
    for(const s of sections){
      const items=[];
      for(const it of s.items){
        const o=it.object;
        const scale=Math.min(1,(width-48)/o.w,(height-80)/o.h);
        const pos=rest.length||items.length?null:free(o.w*scale,o.h*scale);
        if(!pos){
          ensure(!anchor.area,'Набор не помещается в выделенной области. Выберите область побольше или весь лист.');
          items.push(it);
          continue;
        }
        if(!page)pageFor(s.title,{...start,partial:true,area:anchor.area});
        o.w*=scale;o.h*=scale;
        put(o,pos.x,pos.y,it);
      }
      if(items.length)rest.push({...s,items});
    }
    sections=rest;
  }
  if (mode==='interactive_copy') {
    const img=getCurrentBoard().objects.find(o=>o.id===context.image.id);
    ensure(img && img.type==='image','Исходная картинка не найдена.');
    const first=at(context.image.col,context.image.row);
    let x=img.points[0].x+img.w+32-first.x;
    const adjacent=sections.every((s,i)=>s.items.every((it,j)=> {
      const {w,h}=it.object, left=x+i*(w+24), top=60+j*(h+20);
      return left+w<=width-20 && top+h<=height-20 && !taken(first.x+left,first.y+top,w,h);
    }));
    if (adjacent) pageFor(context.set.title+' · Практика',first);
    for (const section of sections) {
      const w=section.items[0].object.w;
      if (!page || x+w>width-20) {pageFor(context.set.title+' · Практика');x=24;}
      let y=60;
      for (const item of section.items) {
        const o=item.object;
        if (y+o.h>height-20) {
          x+=w+24; y=60;
          if (x+w>width-20) {pageFor(context.set.title+' · Практика');x=24;}
        }
        put(o,x,y,item);
        y+=o.h+20;
      }
      x+=w+24;
    }
  } else for (const s of sections) {
    pageFor(s.title);
    if(s.space&&!anchor.area){
      // Для импортированных условий оставляем нижнюю часть каждой области для решения.
      const unit=height-80;
      let y=56;
      for(const it of s.items){
        const o=it.object,k=Math.min(1,(width-48)/o.w,unit*.68/o.h);
        o.w*=k;o.h*=k;
        const area=o.h+Math.min(unit*.32,Math.max(150,o.h));
        if(y+area>height-20){pageFor(s.title+' · продолжение с №'+it.number);y=56;}
        put(o,24,y,it);y+=area;
      }
      continue;
    }
    if(s.exam){
      const {scale,positions}=examLayout(s.items,width,height);
      page.exam=s.exam;page.scale=scale;
      for(const [i,it] of s.items.entries()){
        const {x,y}=positions[i];
        it.object.w*=scale;it.object.h*=scale;
        put(it.object,x,y,it);
      }
      continue;
    }
    if (s.available) {
      Object.assign(page,{available:s.available,omitted:s.omitted,measurements:s.measurements,number:s.number});
      for (const it of s.items) put(it.object,it.x,it.y,it);
      continue;
    }
    let x=24,y=56,maxW=0;
    // У однотипных карточек выравниваем столбцы по высоте. Одинаковый
    // зазор по обеим осям оставляет место для полей без уменьшения текста.
    let gap=24,rows=Infinity,inColumn=0;
    if(mode==='worksheet'){
      gap=20;
      const tallest=Math.max(...s.items.map(it=>it.object.h));
      const capacity=Math.max(1,Math.floor((height-56)/(tallest+gap)));
      rows=Math.ceil(s.items.length/Math.ceil(s.items.length/capacity));
    }
    for (const it of s.items) {
      const o=it.object,scale=Math.min(1,(width-48)/o.w,(height-80)/o.h);
      o.w*=scale; o.h*=scale;
      if (inColumn>=rows || y+o.h>height-20) {x+=maxW+gap;maxW=0;y=56;inColumn=0;}
      if (x+o.w>width-20) {pageFor(s.title+' · продолжение с №'+it.number);x=24;y=56;maxW=0;}
      put(o,x,y,it);
      maxW=Math.max(maxW,o.w); y+=o.h+20;inColumn++;
    }
  }
  ensure(objects.length && new Set(objects.map(o=>o.id)).size===objects.length,'Проверьте набор объектов.');
  return {objects,pages,next:col};
}

export async function plan(session,context,call,progress,worksheet) {
  const {name,args}=call;
  session.guard();
  if (name==='new_board') {
    ensure(!context.board && typeof args.name==='string' && args.name.trim() && args.name.length<=100 && !/[\n\r]/.test(args.name),
      'Для новой доски требуется уникальное короткое название.');
    return {preview:'Новая личная доска «'+args.name+'». Без общего доступа.',apply:()=>create(context,args.name.trim(),session)};
  }
  const b=requireBoard(context), stamp=version(b);
  const source=()=>name==='interactive_copy' && context.image
    ? b.objects.find(o=>o.id===context.image.id) : null;
  const original=source();
  const unchanged=()=>JSON.stringify([source()?.points,source()?.w,source()?.h]);
  const imageURL=original?.src;
  const imageStamp=unchanged();
  const check=()=>{
    session.guard();
    ensure(requireBoard(context)===b && version(b)===stamp && source()===original && original?.src===imageURL && unchanged()===imageStamp,
      'Изменились доска, занятие или исходная карточка. Запросите новый предпросмотр.');
  };
  let sections,set,preview;
  const saveCardSnapshots=[];
  const start=session.sheet||currentSheet();
  const anchor=requestedSheet(call.text||session.prompt||'',start);
  const sheet={width:sheetWpx(),height:sheetHpx()};
  const update=title=>{check();progress(title);};
  if (name==='board_fill_answers' || name==='board_check_answers') {
    await privateBoard(session,b);
    check();
    const {previewAnswers}=await import('../ai/board-answers.js');
    const verify=name==='board_check_answers';
    const prepared=previewAnswers(args,verify,check);
    return {...prepared, async apply(){
      await privateBoard(session,b);
      const message=prepared.apply();
      if(verify)await saved(context,[]);
      context.remember();
      return message;
    }};
  }
  if (name==='author_cards') {
    ensure(session.info.authorCards===true,'Для авторских карточек обновите подключение локальной модели на Mac.');
    await privateBoard(session,b);
    check();
    const {authorDraft}=await import('./author-cards.js?v=semantic1');
    const draft=await authorDraft(session,await session.cards(),args,update,check,session.authorReview);
    check();
    return {preview:draft.preview,summary:'Заданий в наборе · '+args.items.length,edit:draft.edit,warnings:draft.warnings,
      async prepare(skip){
        check();
        sections=await draft.prepare(skip);
        if(!sections)return null;
        return prepareLayout();
      }};
  }
  if (name==='worksheet' && worksheet) {
    await privateBoard(session,b);
    check();
    const {materialize}=await import('./equations.js?v=stage2');
    sections=await materialize(await session.cards(),worksheet,update,check);
  } else if (name==='picked_cards') {
    await privateBoard(session,b);
    check();
    const client=await session.cards(),items=[];
    for (const [i,card] of args.cards.entries()) {
      update('Открываю задание '+(i+1)+' из '+args.cards.length+'…');
      const render=args.format==='image'?client.board.renderStaticCard:client.board.renderCard;
      ensure(typeof render==='function','Формат размещения банка недоступен.');
      const object=await render(card,check,(id,value)=>{
        saveCardSnapshots.push(()=>client.cards.snapshot(id,value));
      });
      items.push({object,number:i+1,prompt:card.title,source:card.source,answer:card.answer});
    }
    sections=[{title:args.title,items}];
  } else if (name==='exam_set') {
    ensure(Array.isArray(args.exams) && args.exams.length && args.exams.length<=2 && new Set(args.exams).size===args.exams.length &&
      args.exams.every(e=>['oge','base'].includes(e)),'Укажите экзамены без повторов.');
    await import('./variants.js');
    check();
    sections=await AstraVariants.build(args.exams,update);
  } else if (name==='type_sheets') {
    sheet.size=args.size??100;
    await import('./types.js');
    check();
    sections=await AstraTypes.build(args.numbers,sheet,update);
  } else if (name==='monomial_sheet') {
    await import('./monomials.js');
    check();
    set=await AstraMonomials.create(args);
    preview=AstraMonomials.preview(set);
    sections=await AstraMonomials.image(set);
  } else if (name==='interactive_copy') {
    ensure(context.image && context.set && !context.image.copied,'Для копии нужно исходное изображение без готовой копии.');
    await import('./monomials.js');
    check();
    sections=await AstraMonomials.interactive(context.set);
  } else throw Error('Действие недоступно.');
  check();
  return prepareLayout();
  async function prepareLayout(place=anchor){
    check();
    // Новый выбор не должен менять координаты уже подтверждаемого предпросмотра.
    const copy=sections.map(s=>({...s,items:s.items.map(it=>({...it,object:{...it.object}}))}));
    const {objects,pages,next}=layout(copy,context,name,place);
    const signatures=[];
    for(const o of objects) signatures.push([o.id,await fingerprint(o)]);
    check();
    const map=(name==='type_sheets'?'Размер заданий '+sheet.size+'%\n':'')+pages.map(p=>labelOf(p)+'  '+p.title+' · '+p.items.length+(p.scale?' · масштаб '+Math.round(p.scale*100)+'%':'')+(p.omitted?.length?' · не поместилось '+p.omitted.length:'')).join('\n');
    let used=false;
    const cards=name==='picked_cards' && args.format!=='image'?objects.filter(o=>o.task):null;
    const previews=cards && cards.map(o=>new Map([[0,o]]));
    const author=o=>!b.cloudBoardId && window.MAI?.board?.canReflow?.(o);
    const canReflow=o=>!!(o.css?.w && (o.gen?.html!=null || window.BoardVariantCard?.isOgeStory?.(o.variantSource) || author(o)));
    function describe(o,version=0){
      const {w,h,pad=0}=o.css;
      return {src:o.src,css:{w,h,pad},canReflow:canReflow(o),bank:o.variantBlock?.startsWith('mc-bank-'),version};
    }
    // Ключи и рецепт генератора остаются в редакторе. Боковая ручка
    // запрашивает у него тот же повторный снимок, что и панель банка.
    async function resize(index,version,cw){
      check();
      const variants=previews[index],o=variants?.get(version);
      ensure(!used && Number.isInteger(index) && o && canReflow(o) && Number.isInteger(cw) &&
        cw===taskCwFor(o.css,1,cw+2*(o.css.pad||0)),'Недопустимая ширина карточки.');
      const job=genChain.then(()=>{
        check();
        if(author(o))return window.MAI.board.reflow(o,cw);
        return o.css.boardTemplate && /^fipi:/.test(o.variantSource?.id||'')
          ? reflowBankTask(o.variantSource,o.task,cw,!!o.sol)
          : shotTaskAtWidth(o.gen,o.task,!!o.sol,cw,o.css.boardTemplate);
      });
      genChain=job.catch(()=>{});
      const shot=await job;
      check();
      ensure(shot.hot && shot.css?.w && shot.css.h && !used,'Не удалось перестроить задание.');
      const next={...o,src:shot.dataUrl,css:{...shot.css,cw},task:{...o.task,hot:shot.hot},
        ...(shot.card?.r>0 && {card:shot.card}),...(o.sol && shot.solHot && {sol:{...o.sol,hot:shot.solHot}})};
      const size=await taskImageSize(next.src);
      next.natW=size.natW;next.natH=size.natH;
      check();
      // Если перестроенная карточка не поместится, прежняя всё ещё доступна.
      const id=crypto.randomUUID();
      variants.clear();variants.set(version,o);variants.set(id,next);
      return describe(next,id);
    }
    const prepared={pages,set,preview,signatures,summary:map,
      ...(cards && {images:{list:()=>cards.map(o=>describe(o)),resize}}),
      apply:async(positions)=>{
      ensure(!used,'Этот предпросмотр уже использован.');
      used=true;
      await privateBoard(session,b);
      check();
      ensure(!window.boardsStorageLocked() && !saveFailedWarned && !penStroke && !dragMode && !textEditSession,
        'Завершите текущее действие и проверьте сохранение доски.');
      // От доски принимаем геометрию и номер снимка. Объекты и ключи берём
      // из проверенного набора. В ручном режиме нет невидимых заголовков.
      const manual=cards && positions!=null;
      if(manual){
        ensure(cards.length===positions.length && validPositions(pages,positions,b),
          'Размещение изменилось. Проверьте свободное место и повторите подбор.');
        signatures.length=0;
        for(const [i,o] of cards.entries()){
          const {x,y,w,h,version,col,row}=positions[i];
          const page=at(col,row);
          const shot=previews[i].get(version);
          const scale=w/shot?.css.w;
          ensure(shot && scale>=TASK_MIN_S-1e-6 && scale<=TASK_MAX_S+1e-6 &&
            Math.abs(h-shot.css.h*scale)<.01,'Размер или версия задания изменились.');
          Object.assign(o,shot,{w,h});
          o.points=[{x:page.x+x,y:page.y+y}];
          o.locked=true;
          signatures.push([o.id,await fingerprint(o)]);
        }
        check();
      }
      // Прочие записи учителя не делают предпросмотр устаревшим. Занятый
      // после показа лист нельзя тихо заменить другим без согласия учителя.
      const areas=pages.map(p=>({x:p.x,y:p.y,w:p.width,h:p.height}));
      const intersects=(o,r)=>{
        const box=objectBBox(o);
        return box.minX<r.x+r.w && box.maxX>r.x && box.minY<r.y+r.h && box.maxY>r.y;
      };
      if(!manual)for(const o of b.objects) for(const [i,area] of areas.entries()){
        if(!intersects(o,area))continue;
        const p=pages[i];
        if((p.partial || original && context.image.col===p.col && context.image.row===p.row) &&
            !p.items.some(it=>intersects(o,{x:p.x+it.x,y:p.y+it.y,w:it.w,h:it.h})))continue;
        const conflict=Error('Лист уже занят. Проверьте новое место для тех же заданий.');
        conflict.replacement=await prepareLayout({col:place.col,row:place.row});
        throw conflict;
      }
      // Одна штатная операция в истории, без промежуточного состояния листов.
      // Отзыв разрешения возможен и во время асинхронной подготовки раскладки.
      for(const save of saveCardSnapshots){check();await save();}
      check();
      const added=manual?cards:objects;
      if(manual)ensure(validPositions(pages,positions,b),'Место уже занято. Повторите подбор.');
      session.beforeCommit?.();
      commitObjects(added);
      const counts=new Map();
      if(manual)for(const p of positions)counts.set(labelOf(p),(counts.get(labelOf(p))||0)+1);
      context.next=manual?counts.size:next;
      if (set) {context.set=set;context.image={id:pages[0].items[0].id,col:pages[0].col,row:pages[0].row};}
      if (name==='interactive_copy') context.image.copied=true;
      context.remember();
      const result=await saved(context,added);
      session.onSaved?.();
      const placed=manual?[...counts].map(([label,count])=>label+'  '+args.title+' · '+count).join('\n'):map;
      return 'Добавлено на доску «'+b.name+'».\n'+placed+'\n'+result;
    }};
    if(name!=='interactive_copy'){
      prepared.picker=(onChange,resume)=>{
        const readSheet=async()=>top===self?currentSheet():
          await activeSheet(session.user,{id:b.id,cloud:b.cloudBoardId})||currentSheet();
        const picker=placementPicker(readSheet,check,async value=>{
          check();
          const replacement=await prepareLayout(value);
          if(replacement.pages[0].col!==value.col || replacement.pages[0].row!==value.row)
            throw Error('На листе не хватает места. Выберите другой лист.');
          onChange(replacement);
          picker.update(replacement.pages);
        },['author_cards','picked_cards','worksheet'].includes(name),resume);
        picker.update(pages);
        return picker.root;
      };
    }
    return prepared;
  }
}

// При переносе в облако Mathh заменяет data URL на ключ с SHA-256 исходного
// изображения. Сравниваем содержимое, не завися от представления ссылки.
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  x=>x.toString(16).padStart(2,'0')).join('');
function ordered(x){
  if (Array.isArray(x)) return x.map(ordered);
  return x && typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])])):x;
}
export async function fingerprint(o) {
  const {type,content,points,w,h,fontSize,task,tkey,variantSource,gen}=o;
  let picture=null;
  if (type==='image') {
    picture=/^img:[^/]+\/([a-f0-9]{64})\./.exec(o.src)?.[1];
    if (!picture) {
      ensure(/^data:image\/[a-z]+;base64,/.test(o.src),'Не удалось сверить изображение.');
      picture=await digest(Uint8Array.from(atob(o.src.split(',')[1]),x=>x.charCodeAt(0)));
    }
  }
  const normalized=ordered({type,content,points,w,h,fontSize,picture,task,tkey,variantSource,gen});
  return digest(new TextEncoder().encode(JSON.stringify(normalized)));
}
export async function privateBoard(session,b,filter=false) {
  if (!b.cloudBoardId) return;
  const [board,grants]=await Promise.all([
    window.SB.from('boards').select('id,owner,title,trashed_at').eq('id',b.cloudBoardId).single(),
    window.SB.from('board_access').select('board_id').eq('board_id',b.cloudBoardId).limit(1)
  ]);
  session.guard();
  ensure(!board.error && !grants.error,'Не удалось проверить доступ к доске. Попробуйте ещё раз.');
  const personal=board.data?.owner===session.user && board.data.id===b.cloudBoardId &&
    board.data.title===b.name && !board.data.trashed_at && grants.data?.length===0;
  ensure(filter || personal,'Не подтверждены владелец и личный доступ доски. Действие остановлено.');
  return personal;
}

export async function inspect(session,context) {
  await session.check();
  const b=requireBoard(context);
  const known=context.turns.filter(t=>t.applied).flatMap(t=>t.signatures||[]);
  ensure(known.length || !b.objects.length,'На этой доске ещё нет заданий из журнала чата.');
  const values=new Map(known);
  const verify=async objects=>{
    const checked=new Set();
    for (const o of objects) {
      ensure(o && !checked.has(o.id) && values.get(o.id)===await fingerprint(o),'Объекты, расположение или ответы отличаются от журнала.');
      checked.add(o.id);
    }
    ensure(checked.size===values.size && known.length===values.size,'Состав доски отличается от журнала.');
  };
  // В журнал входят только задания из чата. На уроке рядом остаются
  // рисунки учителя и материалы из внешнего клиента.
  await verify(b.objects.filter(o=>values.has(o.id)));
  if (!b.cloudBoardId) return {count:values.size,cloud:false};
  await privateBoard(session,b);
  const ids=[...values.keys()], objects=[];
  // Только собственные известные ID. Не выгружаем соседние доски и не читаем чужие ответы.
  for(let i=0;i<ids.length;i+=20){
    session.guard();
    const chunk=ids.slice(i,i+20);
    const {data,error}=await window.SB.from('board_objects').select('obj_id,data').eq('board_id',b.cloudBoardId).in('obj_id',chunk);
    ensure(!error && data?.length===chunk.length && data.every(r=>chunk.includes(r.obj_id) && r.data?.id===r.obj_id),
      'Сервер пока не подтвердил все объекты. Проверьте синхронизацию, не добавляйте повторно.');
    objects.push(...data.map(r=>r.data));
  }
  await verify(objects);
  session.guard();
  ensure(b===requireBoard(context),'Доска сменилась.');
  return {count:values.size,cloud:true,ref:b.cloudBoardId};
}

const normalized=name=>String(name||'').trim().replace(/^[«"“]|[»"”]$/g,'').trim()
  .replace(/\s+/g,' ').toLocaleLowerCase('ru').replace(/ё/g,'е');
const candidate=b=>!boardIsDeck(b) && !b.trashedAt && !b.cloudPendingId &&
  (!b.cloudBoardId || b.cloudRole==='owner') && (!liveLesson() || boardActive && b===getCurrentBoard()) &&
  !(boardActive && b===getCurrentBoard() && (getBoardAccess()!=='full' || guidedView));
const reference=b=>({id:b.id,name:b.name,cloud:b.cloudBoardId||null});
const sameBoard=(ref,b)=>b && ref.id===b.id && ref.name===b.name && ref.cloud===(b.cloudBoardId||null);
export function screenBoardId(){return boardActive?getCurrentBoard()?.id:null;}

// Поиск идёт только по лёгкому индексу. Список досок и внутренние
// идентификаторы модели не передаются. При выборе номер привязан к ID.
export async function resolveBoard(session,name,selected){
  await session.check();
  ensure(!window.boardsStorageLocked() && !guestBoardSession,'Нет доступа к личным доскам.');
  const query=normalized(name);
  if(!query && !selected && !boardActive)return {question:'Как называется доска для этих заданий?'};
  const choices=[];
  for(const b of liveBoards()){
    if(!candidate(b) || !(selected?sameBoard(selected,b):query?normalized(b.name)===query:b===getCurrentBoard()))continue;
    const ref=reference(b);
    if(b.cloudBoardId && !await privateBoard(session,b,true))continue;
    session.guard();
    ensure(sameBoard(ref,b) && candidate(b),'Доска изменилась. Выберите её ещё раз.');
    const folder=getDB().folders.find(f=>f.id===b.folderId)?.name;
    const date=new Date(b.updatedAt||b.createdAt||0);
    const label=[folder?'Папка «'+folder+'»':'Без папки',b===getCurrentBoard() && boardActive?'открыта':'',
      date.getTime()>0?date.toLocaleString('ru-RU'):''].filter(Boolean).join(' · ');
    choices.push({...ref,label});
  }
  if(!choices.length)return {question:(liveLesson()?'На уроке доступна только открытая личная доска.':
    'Такой доски нет среди доступных личных досок.')+' Какую доску использовать?'};
  if(choices.length>1)return {choices,question:'На какую из досок «'+choices[0].name+'» добавить задания?'};
  return {target:choices[0]};
}

// Переход на выбранную доску возможен только по кнопке после показа
// состава. Загрузка и восстановление вида остаются у штатного openBoard.
export async function openTarget(session,target,lesson,from){
  const found=await resolveBoard(session,target.name,target);
  ensure(found.target && lesson===lessonKey() && !liveLesson() && from===screenBoardId() &&
    !saveFailedWarned && !penStroke && !dragMode && !textEditSession && !placeGhost,
    'Не удалось перейти к выбранной доске. Завершите текущее действие и проверьте доступ.');
  await openBoard(target.id);
  const end=performance.now()+12000;
  while(!viewReady && screenBoardId()===target.id && performance.now()<end){
    session.guard();
    await new Promise(resolve=>setTimeout(resolve,40));
  }
  const b=requireBoard({board:target});
  ensure(lesson===lessonKey() && sameBoard(target,b),'Изменились доска или урок. Запросите новый предпросмотр.');
  await privateBoard(session,b);
  session.guard();
}
