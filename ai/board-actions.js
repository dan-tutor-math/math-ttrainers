/* Общее для Астры и внешнего клиента. Это адаптер открытого редактора:
   хранение досок, синхронизацию и штатный стек отмены ведёт сам редактор. */
(() => {
  'use strict';
  const M=window.MAI, D=M?.board, C=M?.cards;
  if (!D || D.state || !M.teacher()) return;
  const local=/\/boards\.html$/.test(location.pathname);
  // В личном окне оставляем место, чтобы учитель видел полное
  // название тестовой доски и мог отличить её от соседней вкладки.
  if(local && !M.background){
    const name=document.getElementById('bdName');
    if(name) name.size=28;
  }
  const fail=reason=>{throw Error(reason);};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const selected=()=>currentSelectionIds();
  const byId=id=>B.objects.find(o=>o.id===id);
  const requireBoard=write=>{
    D.access(write);
    if(!D.active() || B.cloudBoardId || guestBoardSession) fail('Откройте личную локальную доску.');
  };
  const requireVersion=version=>{
    if(version!==D.version())fail('Доска, урок или выделение изменились. Обновите предпросмотр.');
  };
  const idList=ids=>{
    if(!Array.isArray(ids)||ids.length>50||new Set(ids).size!==ids.length||
      ids.some(id=>typeof id!=='string'||!id||!byId(id))) fail('Укажите уникальные ID объектов открытой доски.');
    return ids.slice();
  };
  // В редакторе первый лист находится в центре полотна, на отметке (0,0).
  // Следующий идёт в направлении печати. Для остальных рядов оставляем
  // координаты, чтобы объекты выше или левее не выдать за первый лист.
  const center=()=>typeof verticalLayout==='function'&&verticalLayout()?[0,0]:[Math.floor(SHEET_COLS/2),Math.floor(SHEET_ROWS/2)];
  function sheetAt(x,y){
    const [col,row]=center();
    const dx=Math.floor(x/sheetWpx())-col,dy=Math.floor(y/sheetHpx())-row;
    return B.pageOrder==='v'?1+dy+dx*SHEET_ROWS:1+dx+dy*SHEET_COLS;
  }
  function bounds(col,row){
    const x=col*sheetWpx(), y=row*sheetHpx(), [cx,cy]=center();
    return {sheet:sheetAt(x,y),column:col-cx,row:cy-row,x,y,w:sheetWpx(),h:sheetHpx()};
  }
  function sheetBounds(sheet){
    if(!Number.isInteger(sheet)||sheet<1||sheet>100)fail('Укажите номер листа от 1 до 100.');
    const [col,row]=center();
    return B.pageOrder==='v'?bounds(col,row+sheet-1):bounds(col+sheet-1,row);
  }
  const intersects=(b,r,g=0)=>b.minX<r.x+r.w+g-.01 && b.maxX>r.x-g+.01 && b.minY<r.y+r.h+g-.01 && b.maxY>r.y-g+.01;
  function freeSheet(){
    const boxes=B.objects.filter(o=>o.type!=='vertical-layout').map(objectBBox);
    for(let i=1;i<=100;i++)if(!boxes.some(b=>intersects(b,sheetBounds(i)))) return i;
    fail('Нет свободного листа среди первых 100.');
  }
  const taskType=c=>c?.catalogue?.type||c?.generated?.type||c?.tags?.[0]||'';
  async function state({id,sheet}={}){
    requireBoard(false);
    if(sheet!=null)sheetBounds(sheet);
    if(id!=null)idList([id]);
    const version=D.version(), choice=selected(), groups=new Map(), objects=[];
    const visible=D.openView();
    const view=bounds(Math.floor((visible.x+visible.w/2)/sheetWpx()),Math.floor((visible.y+visible.h/2)/sheetHpx()));
    // Не выдаём черновой ввод, ответы ученика, медиа, авторов или снимок редактора.
    for(const o of B.objects){
      const bb=objectBBox(o), x=bb.minX, y=bb.minY, w=bb.maxX-x, h=bb.maxY-y;
      const col=Math.floor(x/sheetWpx()), row=Math.floor(y/sheetHpx());
      const key=sheetAt(x,y);
      const group=groups.get(key)||{...bounds(col,row),ids:[]};
      group.ids.push(o.id); groups.set(key,group);
      if((id!=null&&id!==o.id)||(sheet!=null&&sheet!==key))continue;
      if(objects.length>=100 && !choice.includes(o.id)) continue;
      const card=await D.fetchCard(o.variantBlock);
      const obj={id:o.id,sheet:key,x,y,w,h,type:o.type,selected:choice.includes(o.id),
        text:String(D.selectedText(o,card)||'').slice(0,2000)};
      if(card){
        obj.cardId=card.id; obj.kind=card.kind;
        if(card.kind!=='note') {
          obj.taskType=taskType(card);
          obj.fipi=card.fipi||''; obj.source=card.source;
          obj.answer=structuredClone(card.answer);
          if((id||obj.selected)&&card.solution) obj.solution=card.solution.slice(0,2200);
        }
      }
      objects.push(obj);
    }
    requireBoard(false);requireVersion(version);
    const sheets=[...groups.values()].sort((a,b)=>a.sheet-b.sheet);
    return {id:B.id,name:B.name,rev:B.rev||0,version:B.rev||0,zoom:cam.zoom,
      direction:B.pageOrder==='v'?'down':'right',view,visible,selected:choice,sheets,
      total:B.objects.length,objects,detailLimit:100};
  }
  function pageLayout(objects,boxes,sheet,right){
    const sw=sheetWpx(),sh=sheetHpx(),g=Math.min(24,sw/12,sh/12);
    if(objects.some(o=>o.w>sw-2*g+.1||o.h>sh-2*g+.1))fail('Разделите материал. Его размер превышает границы листа.');
    const base=right?getSelectedObjects().map(objectBBox):[];
    if(base.length){
      const x=Math.max(...base.map(b=>b.maxX))+g, y=Math.min(...base.map(b=>b.minY));
      // В приоритете место на той же строке. Следуем вправо и не
      // пересекаем ни границы листов, ни более ранние пояснения.
      const result=[];
      const row=Math.floor(y/sh);
      for(const o of objects){
        let spot;
        for(let col=Math.floor(x/sw);col<SHEET_COLS&&!spot;col++){
          let left=Math.max(x,col*sw+g),top=Math.min(Math.max(y,row*sh+g),(row+1)*sh-o.h-g);
          while(left<(col+1)*sw-g){
            const factor=Math.min(1,((col+1)*sw-g-left)/o.w);
            if(factor<(o.type==='image' ? .84 : 1))break;
            const r={x:left,y:top,w:o.w*factor,h:o.h*factor}, hit=boxes.find(b=>intersects(b,r,g));
            if(!hit){o.w=r.w;o.h=r.h;spot={x:left,y:top};break;}
            left=hit.maxX+g;
          }
        }
        if(!spot)fail('Справа нет свободного места для пояснения.');
        result.push(spot);
        boxes.push({minX:spot.x,minY:spot.y,maxX:spot.x+o.w,maxY:spot.y+o.h});
      }
      return result;
    }
    // Не уменьшаем мелкий текст ради плотности. Переходим на соседний
    // свободный лист, оставляя отступы для подписи и ответов.
    // У задач в пакете оставляем справа место под пояснение преподавателя.
    // На узком листе приоритет у самого задания.
    const noteWidth=360;
    const reserve=objects.length>1 && objects.every(o=>o.variantBlock?.startsWith('mc-bank-')) &&
      sw>=2*Math.max(...objects.map(o=>o.w))+4*g+noteWidth ? noteWidth+g : 0;
    let p=sheet, x=g,y=g,bottom=g;
    const positions=[];
    for(const o of objects){
      for(;;){
        if(p>100)fail('На доступных листах нет места. Выберите более ранний лист.');
        const area=sheetBounds(p);
        if(y+o.h>sh-g+.01 || (p!==sheet && boxes.some(b=>intersects(b,area)))){
          p++;x=g;y=bottom=g;continue;
        }
        if(x+o.w>sw-g-reserve+.01){x=g;y=bottom+g;bottom=y;continue;}
        const r={x:area.x+x,y:area.y+y,w:o.w,h:o.h};
        const hit=boxes.find(b=>intersects(b,r,g));
        if(hit){x=hit.maxX-area.x+g;bottom=Math.max(bottom,hit.maxY-area.y);continue;}
        positions.push({x:r.x,y:r.y});
        x+=o.w+g;bottom=Math.max(bottom,y+o.h);break;
      }
    }
    return positions;
  }
  // У выделения редактор по умолчанию показывает меню справа. При вставке
  // пояснения туда же временно скрываем именно меню. Само выделение нужно
  // для следующего уточнения. Касание холста возвращает штатное поведение.
  let restoreMenu;
  function showExplanation(){
    restoreMenu?.();
    const menu=document.getElementById('bdCtxMenu');
    if(!menu?.classList.contains('open'))return;
    const previous=menu.style.visibility;
    menu.style.visibility='hidden';
    const ctrl=new AbortController();
    restoreMenu=()=>{
      menu.style.visibility=previous;ctrl.abort();restoreMenu=null;
    };
    for(const ev of ['pointerdown','wheel','keydown']){
      document.addEventListener(ev,e=>{
        if(e.target.closest?.('#mai-chat,#mai-external,[data-ts-nomirror]'))return;
        restoreMenu?.();
      },{capture:true,signal:ctrl.signal});
    }
  }
  function focus(first,right){
    const v=D.openView(), bb=objectBBox(first), area={...bb};
    const px=v.w*cam.zoom,py=v.h*cam.zoom;
    const base=right?getSelectedObjects().map(objectBBox):[];
    for(const b of base){
      area.minX=Math.min(area.minX,b.minX);area.minY=Math.min(area.minY,b.minY);
      area.maxX=Math.max(area.maxX,b.maxX);area.maxY=Math.max(area.maxY,b.maxY);
    }
    const fit=b=>Math.min(px/(b.maxX-b.minX+32),py/(b.maxY-b.minY+32));
    const show=fit(area)<.75?bb:area;
    const zoom=Math.min(Math.max(1,cam.zoom),fit(show));
    cancelTaskFollow();
    if(base.length)showExplanation();
    setZoom(zoom, show.minX, show.minY, (v.x-cam.x)*cam.zoom+15,(v.y-cam.y)*cam.zoom+15);
  }
  // Ожидаем штатное автосохранение. Никакой второй записи в хранилище
  // или снятия предупреждения при сбое. Проверяем именно затронутые ID.
  function signature(items,ids){
    return JSON.stringify(ids.map(id=>{
      const o=items.find(obj=>obj.id===id);
      return o?[D.fingerprint([o]),o.tkey,o.task,o.ctrl,o.bgOf,o.css?.quarterTurns]:null;
    }));
  }
  async function persisted(ids){
    const {id,name,rev,objects}=B, before=signature(objects,ids);
    const until=Date.now()+6500;
    while(Date.now()<until){
      if(window.boardsStorageLocked?.()||saveFailedWarned)break;
      const index=(await idbGet('db'))?.boards?.find(b=>b.id===id);
      if(index && index.name===name && (index.rev||0)>=(rev||0)){
        const records=ids.length?(await idbGet(IDB_BOARD_PREFIX+id))?.objects:[];
        if(records && signature(records,ids)===before && D.active()?.id===id &&
           signature(B.objects,ids)===before && !saveFailedWarned && !window.boardsStorageLocked?.())return;
      }
      await new Promise(resolve=>setTimeout(resolve,35));
    }
    fail('Не удалось подтвердить сохранение. Оставьте вкладку открытой. Проверьте доску и предупреждение редактора до повтора.');
  }
  function checked(plan,type,ctx){
    if(!plan.apply)return plan;
    let used=false,applied=false,receipt,after,initial,affected;
    const select=type==='board_select', open=type==='board_open';
    async function run(undo){
      if(undo?!applied:used)fail('Повторная запись заблокирована. Проверьте результат операции.');
      D.access(!open);ctx.guardWrite?.();restoreMenu?.();
      if(undo) {
        if(D.active()?.id!==receipt.boardId||initial!==JSON.stringify([M.account(),M.lesson()])) fail('Изменились доска, аккаунт или урок.');
        if((ctx.external||ctx.strictUndo) && !select && (after!==signature(B.objects,affected)||affected.some(id=>taskDrafts.has(id))))fail('После операции были изменения. Проверьте объекты.');
        applied=false;
      }else{
        used=true;
        initial=JSON.stringify([M.account(),M.lesson()]);
      }
      const message=await (undo?plan.undo():plan.apply());
      if(open && !D.active())return message;
      requireBoard(false);
      if(!undo)affected=plan.affected?.()||[];
      const ids=select?selected():affected.filter(id=>byId(id));
      if(!open&&!select&&!plan.transient)await persisted(affected);
      receipt={boardId:B.id,rev:B.rev||0,ids};
      after=signature(B.objects,affected);
      applied=!undo;
      return message+(ids.length?' ID объектов — '+ids.join(', ')+'.':'');
    }
    const wrapped={...plan,apply:()=>run(false),result:()=>receipt&&structuredClone(receipt)};
    if(plan.undo)wrapped.undo=()=>run(true);
    return wrapped;
  }
  function changeSelection(ids){
    const version=D.version(),previous=selected(),target=idList(ids);
    function choose(values){
      requireBoard(true);
      setSelectionIds(idList(values));updateContextMenu();boardsRedraw();
      if(!same(selected(),values))fail('Не удалось изменить выделение.');
    }
    return {preview:target.length?'Выделить на доске «'+B.name+'» объекты '+target.join(', '):'Снять выделение на доске «'+B.name+'».',
      version:D.version,affected:()=>target,
      apply(){requireVersion(version);choose(target);return 'Выделение обновлено.';},
      undo(){if(!same(selected(),target))fail('Выделение изменилось.');choose(previous);return 'Выделение восстановлено.';}};
  }
  async function replacementCard(old){
    const position=B.objects.indexOf(old);
    const copies=await Promise.all(B.objects.map(o=>D.fetchCard(o.variantBlock)));
    const cards=copies.filter(c=>c&&c.kind!=='note'),card=copies[position],index=cards.indexOf(card)+1;
    if(!index || !taskType(card)) fail('Для этого объекта нет подтверждённого типа задания.');
    const proposed=await M.tasks.replacePicked(index,cards);
    const next=await C.sourceCheck(proposed.cards[index-1]);
    if(taskType(next)!==taskType(card)||cards.some(c=>(next.fipi && next.fipi===c.fipi)||same(next.blocks,c.blocks)))
      fail('Нет свободного задания этого же типа. Изменений нет.');
    return next;
  }
  // Номер карточки считаем только среди заданий на указанном листе, сверху вниз.
  // Все изменения собираем до pushUndo, чтобы ошибка подбора не оставила полупереноса.
  async function relocate(args,ctx){
    const before=D.version(),dest=freeSheet(),area=sheetBounds(dest);
    const dims=()=>[sheetWpx(),sheetHpx(),B.pageOrder];
    const layout=dims();
    let ids=args.ids;
    if(ids!=null){
      if(args.page!=null||args.count!=null)fail('Укажите ID или лист и количество.');
    }else{
      const from=sheetBounds(args.page);
      if(!Number.isInteger(args.count)||args.count<1||args.count>20)fail('Укажите количество от 1 до 20.');
      ids=B.objects.filter(o=>o.task).map(o=>({id:o.id,...objectBBox(o)}))
        .filter(o=>sheetAt(o.minX,o.minY)===from.sheet)
        .sort((a,b)=>a.minY-b.minY||a.minX-b.minX).slice(0,args.count).map(o=>o.id);
      if(ids.length!==args.count)fail('На листе недостаточно карточек.');
    }
    const items=idList(ids).map(byId);
    if(!items.length||items.length>20)fail('Выберите от 1 до 20 заданий.');
    const pos=args.position;
    if(pos!=null&&(!Number.isInteger(pos)||pos<1||pos>items.length))fail('Уточните номер замены среди переносимых заданий.');
    const original=signature(B.objects,ids);
    function verify(){
      requireBoard(true);requireVersion(before);ctx.guardWrite?.();
      if(typeof boardSheetLimits==='function'){
        const {first,last,top,bottom}=boardSheetLimits();
        const c=Math.round(area.x/area.w),r=Math.round(area.y/area.h);
        if(c<first||c>last||r<top||r>bottom)fail('Свободный лист вне границ доски.');
      }
      if(items.some(o=>o.locked))fail('Сначала открепите переносимые карточки на доске.');
      if(!same(layout,dims())||original!==signature(B.objects,ids)||B.objects.some(o=>o.type!=='vertical-layout'&&intersects(objectBBox(o),area))||
         items.some(o=>byId(o.id)!==o||!o.task||o.task.st||taskDrafts.has(o.id)||!mayTouch(o)||o.locked||
           o.rot||o.css?.quarterTurns||o.groupId||o.bgOf||!o.points?.length||o.type!=='image'))
        fail('Нужны отдельные доступные карточки без ответов и свободный лист. Обновите предпросмотр.');
    }
    verify();
    const next=pos?await replacementCard(items[pos-1]):null;
    verify();
    const gap=24;
    let top=area.y+gap;
    const offsets=items.map(o=>{
      const bb=objectBBox(o),dx=area.x+gap-bb.minX,dy=top-bb.minY;
      top+=bb.maxY-bb.minY+gap;
      if(!(bb.maxX+dx<=area.x+area.w-gap&&top<=area.y+area.h))
        fail('Карточки не помещаются на один лист. Уменьшите количество.');
      return {dx,dy};
    });
    let entry,after,updated;
    const label=items.map((o,i)=>(i+1)+'. '+o.id+(i===pos-1?' → '+next.source+' · '+D.selectedText(o,next):'')).join('\n');
    return {preview:'Доска «'+B.name+'». Перенести на свободный лист '+dest+' и выровнять слева. Заданий — '+items.length+
      (pos?'. Заменить №'+pos+' тем же типом.':'. Без замены.')+'\n'+label,
      version:D.version,sensitive:true,affected:()=>updated,
      async apply(){
        verify();
        const replacement=next?(await D.prepare([next],ctx.guardWrite))[0]:null;
        verify();
        const changes=items.map((o,i)=>{
          const {dx,dy}=offsets[i],move=p=>({...p,x:p.x+dx,y:p.y+dy});
          const value=i===pos-1?replacement:{...o};
          if(value===replacement){
            const k=Math.min(1,o.w/value.w,o.h/value.h);
            if(!(k>=.74))fail('Для замены не хватает места. Изменений нет.');
            value.w*=k;value.h*=k;
          }
          value.points=o.points.map(move);
          if(o.ctrl)value.ctrl=move(o.ctrl);
          return value;
        });
        updated=[...ids,...(replacement?[replacement.id]:[])];
        const indices=items.map(o=>B.objects.indexOf(o));
        const selection=selected().map(id=>id===ids[pos-1]?replacement.id:id);
        pushUndo({ids});
        indices.forEach((index,i)=>{B.objects[index]=changes[i];});
        setSelectionIds(selection);updateContextMenu();D.finish();
        entry=undoStack.at(-1);after=signature(B.objects,updated);
        return 'Лист '+dest+'. Перенесено и выровнено заданий — '+ids.length+'.'+(pos?' Заменено №'+pos+' · '+next.source+'.':'');
      },
      undo(){
        requireBoard(true);
        if(!entry||undoStack.at(-1)!==entry||after!==signature(B.objects,updated)||updated.some(id=>taskDrafts.has(id)))
          fail('После операции были изменения. Проверьте доску.');
        doUndo();flushPendingSave();entry=null;
        if(original!==signature(B.objects,ids))fail('Не удалось подтвердить восстановление карточек.');
        return 'Карточки восстановлены на исходных местах.';
      }};
  }
  async function replace(id,ctx){
    const before=D.version(), old=byId(idList([id])[0]);
    if(old.locked||!mayTouch(old)||old.groupId||old.rot||old.css?.quarterTurns||
       !old.task||old.task.st||taskDrafts.has(id)) fail('Выберите отдельное доступное задание без начатого ответа.');
    const next=await replacementCard(old);
    const card=await D.fetchCard(old.variantBlock);
    requireBoard(true);requireVersion(before);
    let replacement;
    function swap(a,b){
      requireBoard(true);ctx.guardWrite?.();
      const pos=B.objects.indexOf(a);
      if(pos<0||!mayTouch(a)||a.locked||a.task.st||taskDrafts.has(a.id))fail('Объект изменён или уже содержит ответ.');
      const ids=selected().map(x=>x===a.id?b.id:x);
      pushUndo({ids:[a.id]});
      B.objects.splice(pos,1,b);
      setSelectionIds(ids);updateContextMenu();D.finish();
    }
    const label=c=>c.source+' · '+D.selectedText(old,c)+'\nКлюч '+c.answer;
    return {preview:'Доска «'+B.name+'». Заменить только '+id+' того же типа '+taskType(card)+'.\nБыло\n'+label(card)+'\nБудет\n'+label(next),
      cards:[structuredClone(next)],sensitive:true,version:D.version,affected:()=>[id,replacement.id],
      async apply(){
        requireVersion(before);
        const [item]=await D.prepare([next],ctx.guardWrite);
        requireVersion(before);
        const k=Math.min(1,old.w/item.w,old.h/item.h);
        if(k<.74) fail('Новая карточка стала бы слишком мелкой. Увеличьте свободное место.');
        item.w*=k;item.h*=k;item.points=structuredClone(old.points);
        swap(old,item);replacement=item;
        return 'Заменено '+id+' на '+item.id+' · '+next.source+'.';
      },
      undo(){
        swap(replacement,old);return 'Восстановлено исходное задание '+id+' · '+card.source+'.';
      }};
  }
  const superDigits='⁰¹²³⁴⁵⁶⁷⁸⁹';
  function cleanMath(s){
    return s.replace(/[−–]/g,'-').replace(/\\(?:cdot|times)|[·⋅×]/g,'*').replace(/\\(?:left|right)|[ $\t]/g,'')
      .replace(/\^\{(\d+)\}/g,'^$1').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,m=>'^'+[...m].map(x=>superDigits.indexOf(x)).join(''));
  }
  function monomial(src){
    const value=cleanMath(src).replace(/^\(([^()]+)\)$/,'$1');
    const match=value.match(/^([+-]?)(\d*)([a-z](?:\^\d+)?(?:\*?[a-z](?:\^\d+)?)*)$/i);
    if(!match)return null;
    const powers=new Map();
    for(const [,letter,n] of match[3].matchAll(/([a-z])(?:\^(\d+))?/ig)){
      if(n&&(+n>100||+n<1))return null;
      powers.set(letter,(powers.get(letter)||0)+Number(n||1));
    }
    return {coefficient:Number(match[1]+(match[2]||1)),powers};
  }
  function exercise(value,answer,i){
    if(typeof value!=='string'||typeof answer!=='string'||!value.trim()||!answer.trim()||
       value.length>350||answer.length>100)fail('Проверьте условие и ответ примера №'+(i+1)+'.');
    const aliases=[], plain=cleanMath(answer);
    const factors=cleanMath(value).replace(/=$/,'').split('*').map(monomial);
    if(factors.length>1&&factors.every(Boolean)){
      const result=monomial(plain);
      const power=new Map();
      for(const f of factors)for(const [v,n] of f.powers)power.set(v,(power.get(v)||0)+n);
      const product=factors.reduce((a,f)=>a*f.coefficient,1);
      if(!Number.isSafeInteger(product)||!result||result.coefficient!==product||power.size!==result.powers.size||
          [...power].some(([v,n])=>n!==result.powers.get(v)))fail('Проверьте произведение одночленов в задании №'+(i+1)+'.');
      aliases.push(plain,plain.replace(/\^(\d+)/g,(_,n)=>[...n].map(x=>superDigits[+x]).join('')));
    }
    const title='Задание '+(i+1);
    const source='Авторское задание';
    return C.validate({title,text:title+'. '+value.trim(),kind:'text',answer:aliases[0]||answer,
      alternatives:[...new Set([answer,...aliases])],source});
  }
  function examples(args,ctx){
    const {examples,answers}=args;
    if(!Array.isArray(examples)||!Array.isArray(answers)||examples.length!==answers.length||
       !examples.length||examples.length>12)fail('Укажите от 1 до 12 условий и столько же ответов.');
    const sheet=args.sheet??freeSheet(),area=sheetBounds(sheet);
    if(B.objects.some(o=>o.type!=='vertical-layout'&&intersects(objectBBox(o),area)))fail('Выбранный лист занят. Пропустите sheet для поиска свободного.');
    const cards=examples.map((s,i)=>exercise(s,answers[i],i));
    if(new Set(examples.map(cleanMath)).size!==examples.length)fail('В примерах есть повтор.');
    const image={...C.validate({kind:'manual',blocks:cards.flatMap(c=>c.blocks)}),kind:'note'};
    const version=D.version();
    let batch;
    return {preview:'Доска «'+B.name+'» · лист №'+sheet+'. Одна картинка с условиями и '+cards.length+' интерактивных карточек.\n'+
      cards.map(c=>c.blocks[0].value+'   Ключ '+c.answer).join('\n'),sensitive:true,cards:structuredClone(cards),
      version:D.version,affected:()=>batch?.ids,
      async apply(){
        requireVersion(version);
        const objects=[await D.one(image,ctx.guardWrite),...await D.prepare(cards,ctx.guardWrite)];
        requireVersion(version);ctx.guardWrite?.();
        const ids=D.place(objects,{sheet});
        batch={id:B.id,ids,signature:D.fingerprint(objects)};
        return 'Добавлена картинка и интерактивные карточки. Первый лист №'+sheet+'.';
      },
      undo(){return D.removeBatch(batch.id,batch.ids,batch.signature);}};
  }
  function drawFigure(kind,ctx){
    const labels={'tri-iso':'равнобедренный треугольник','tri-eq':'равносторонний треугольник',
      'tri-right':'прямоугольный треугольник',tri:'треугольник',sq:'квадрат',rect:'прямоугольник',
      rhomb:'ромб',par:'параллелограмм','trap-iso':'равнобедренную трапецию','trap-right':'прямоугольную трапецию',
      trap:'трапецию',circle:'окружность',hex:'шестиугольник'};
    if(!Object.hasOwn(labels,kind)||typeof figCreate!=='function')fail('Уточните вид фигуры.');
    const before=D.version(),sheet=freeSheet(),area=sheetBounds(sheet);
    const make=()=>figCreate(kind,{x:area.x+area.w/2,y:area.y+area.h/2},Math.min(400,area.w*.65,area.h*.65));
    let entry,object,stamp;
    return {preview:'Доска «'+B.name+'». Построить '+labels[kind]+' на листе '+sheet+'. Вершины и подписи можно менять в редакторе.',
      version:D.version,affected:()=>[object.id],
      apply(){
        requireBoard(true);requireVersion(before);ctx.guardWrite?.();
        if(sheet!==freeSheet()||!same(area,sheetBounds(sheet)))fail('Лист изменился.');
        object=make();
        if(!object?.fig||object.fig.k!==kind)fail('Редактор не создал фигуру.');
        commitObjects([object]);flushPendingSave();undoCloseOpen();boardsRedraw();
        if(byId(object.id)!==object)fail('Проверьте добавление фигуры на доске.');
        entry=undoStack.at(-1);stamp=JSON.stringify(object);
        return 'На листе '+sheet+' добавлена фигура — '+labels[kind]+'.';
      },
      undo(){
        requireBoard(true);
        if(!entry||entry!==undoStack.at(-1)||stamp!==JSON.stringify(byId(object.id)))fail('Фигура или доска изменились.');
        doUndo();flushPendingSave();entry=null;return 'Добавление фигуры отменено.';
      }};
  }
  async function extra(type,args,ctx){
    requireBoard(type!=='board_state');
    if(type==='board_state'){
      const data=await state(args);
      return {data,preview:JSON.stringify(data)};
    }
    if(type==='board_select')return changeSelection(args.ids);
    if(type==='board_figure')return drawFigure(args.shape,ctx);
    if(type==='board_relocate')return relocate(args,ctx);
    if(type==='board_replace')return replace(args.id,ctx);
    if(type==='board_examples')return examples(args,ctx);
    if(type==='board_fill_answers'||type==='board_check_answers'){
      const {previewAnswers}=await import('./board-answers.js');
      return previewAnswers(args,type==='board_check_answers',()=>{requireBoard(true);ctx.guardWrite?.();});
    }
    fail('Неизвестная команда доски.');
  }
  Object.assign(D,{state,checked,extra,freeSheet,sheetBounds,sheetAt,pageLayout,focus});
  const tools=[
    ['state','Прочитать содержимое листов, выделение, исходные задания и ключи открытой доски',{sheet:'номер листа 1–100',id:'ID объекта для точного чтения'},'read'],
    ['select','Выделить объекты по ID, пустой список снимает выделение',{ids:'массив ID объектов'},'write'],
    ['replace','Заменить одно задание на доске другим того же типа без сдвига остальных',{id:'ID объекта, не код ФИПИ'},'sensitive'],
    ['fill_answers','Вписать ответы в поля карточек без проверки',
      {scope:'выделение или текущий лист',numbers:'номера карточек',values:'ответы по полям карточек',replace:'заменить черновики'},'sensitive'],
    ['check_answers','Вписать ответы в поля карточек и запустить проверку',
      {scope:'выделение или текущий лист',numbers:'номера карточек',values:'ответы по полям карточек',replace:'заменить черновики'},'sensitive'],
    ['examples','Добавить примеры одной картинкой и интерактивными карточками на свободном листе',
      {examples:'массив разных условий, например 2x² · 3x³',answers:'массив ответов строками, например 6x^5',sheet:'свободный лист 1–100, необязательно'},'sensitive']
  ];
  for(const [suffix,description,params,risk] of tools){
    const name='board_'+suffix;
    M.register({name,description,params,risk,reversible:risk!=='read'&&!suffix.endsWith('_answers'),keywords:/лист|выдел|замен|интерактивн|одночлен/i,
      async prepare(args={},ctx={}){
        if(ctx.external&&!local)fail('Привяжите вкладку доски преподавателя.');
        const win=await D.frame();
        if(win.MAI.account()!==M.account())fail('Изменился преподаватель.');
        return win.MAI.board.proposal(name,args,ctx);
      }});
  }
})();
