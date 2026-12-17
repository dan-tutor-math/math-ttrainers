// Исполняем операции в штатном редакторе досок с его проверками доступа.
import {attach,fingerprint,inspect as inspectSaved,lessonKey,liveLesson,openTarget,plan,privateBoard,screenBoardId} from './board.js?v=85';
import {activeSheet,currentSheet,placementLimits} from './placement.js?v=85';
import {setup} from './partner.js';
import {worksheet,preview} from './worksheet.js';

const require = (ok,message) => {if(!ok)throw Error(message);};
const normal = name => name.trim().replace(/^[«"]|[»"]$/g,'').trim()
  .replace(/\s+/g,' ').toLocaleLowerCase('ru').replace(/ё/g,'е');
const ref = b => ({id:b.id,name:b.name,cloud:b.cloudBoardId||null,kind:boardIsDeck(b)?'deck':'board'});
const same = (b,r) => b && r && b.id===r.id && b.name===r.name && (b.cloudBoardId||null)===r.cloud;
const eligible = b => !b.trashedAt && !b.cloudPendingId && (!b.cloudBoardId || b.cloudRole==='owner');
const href = r => 'boards.html#board='+encodeURIComponent(r.id);

window.MathhHomeBoard = Object.freeze({
  async connect(link,signal,pinned) {
    const home = new URL(parent.location.href);
    require((pinned ? parent===self && screenBoardId()===pinned : parent!==self && parent===top) && new URL('./',home).href===new URL('./',location.href).href,
      'Рабочая область доступна из личного чата Mathh.');
    await link.check();
    const timeout = new Promise((_,reject) => {
      const timer=setTimeout(()=>reject(Error('Редактор досок не подтвердил вход.')),12000);
      signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason);},{once:true});
      window.boardsBootReady.then(()=>clearTimeout(timer));
    });
    await Promise.race([window.boardsBootReady,timeout]);
    const guard = () => {
      link.guard();
      require(!signal.aborted && window.CURRENT_USER?.id===link.user && ['teacher','owner'].includes(window.mathhRole?.()) &&
        (!pinned || screenBoardId()===pinned) && !window.MathhDemo?.active && !window.boardsStorageLocked() && !guestBoardSession && !liveLesson(),
        'В редакторе нет доступа преподавателя к личным материалам.');
    };
    const session = {
      get info(){return link.info;}, user:link.user,key:link.key,signal,guard,
      async check(){guard();await link.check();guard();},
      post:(action,args)=>link.post(action,args,signal),
      reasoningEffort:()=>undefined
    };
    guard();
    session.cards = pinned?link.cards:setup(session,()=>{}).cards;
    // Для ручного выбора достаточно локального индекса. Облако пополняет уже открытый список.
    const refresh=Promise.resolve(pinned?undefined:window.cloudImportSharedBoards?.()).then(guard);
    refresh.catch(()=>{});
    const list = () => {
      guard();
      return sortBoards(liveBoards().filter(eligible),'schedule')
        .sort((a,b)=>Number(boardIsDeck(a))-Number(boardIsDeck(b))).map(b=>{
        const lesson=boardLesson(b);
        const time=lesson && new Date(lesson.start).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
        return {...ref(b),
        label:[lesson && (lesson.rank===0?'Сейчас · ':'')+time,getDB().folders.find(f=>f.id===b.folderId)?.name,b.cloudBoardId?'В облаке':'В браузере',
          b.updatedAt?new Date(b.updatedAt).toLocaleDateString('ru-RU'):null].filter(Boolean).join(' · ')
      };});
    };
    const schedule=()=>window.BoardLessonSchedule?.refreshForPicker();
    const open = async r => {
      guard();
      require(!pinned || r.id===pinned,'Доска сменилась. Выберите её заново.');
      const b=liveBoards().find(b=>same(b,r) && eligible(b) && ref(b).kind===r.kind);
      require(b,'Материал изменился или больше недоступен. Выберите его заново.');
      if(r.kind==='board'){
        // openTarget уже проверяет вход и личный доступ до и после открытия.
        if(screenBoardId()!==r.id)await openTarget(session,r,lessonKey(),screenBoardId());
        else await attach(session);
      }else{
        await session.check();
        await privateBoard(session,b);
        guard();
        if(screenBoardId()!==r.id)await openBoard(r.id);
        require(viewReady && deckMayEdit(),'Презентация недоступна для редактирования.');
      }
      guard();
      require(same(getCurrentBoard(),r),'Материал изменился. Выберите его заново.');
      return b;
    };
    // У чатов один редактор. Сериализуем только работу с его состоянием,
    // не удерживая очередь во время ожидания подтверждения преподавателя.
    let tail=Promise.resolve();
    function exclusive(run){
      const task=tail.then(()=>{guard();return run();});
      tail=task.catch(()=>{});
      return task;
    }
    const contexts = new Map();
    const contextOf = (thread,r) => {
      const key=thread+':'+r?.id;
      if(!contexts.has(key))contexts.set(key,{board:r,turns:[],next:0,remember(){}});
      return contexts.get(key);
    };
    function operation(check) {
      return {...session,
        guard(){guard();check();},
        async check(){this.guard();await session.check();this.guard();}
      };
    }
    const revision=b=>({rev:b.rev,lesson:lessonKey(),layout:JSON.stringify([
      b.pageOrder,sheetWpx(),sheetHpx(),placementLimits(b),b.objects.map(o=>o.id)])});
    function unchanged(r,stamp){
      guard();
      const b=liveBoards().find(b=>same(b,r) && eligible(b));
      // При переключении диалога редактор выгружает тяжёлые поля. Полную сверку
      // повторяем после штатного открытия и непосредственно перед вставкой.
      require(b && b.rev===stamp.rev && lessonKey()===stamp.lesson &&
        (screenBoardId()!==r.id || getBoardAccess()==='full' && Array.isArray(b.objects) && revision(b).layout===stamp.layout),
        'Доска или урок изменились. Подберите задания заново.');
    }
    // Сверяем запись в той же очереди редактора, в том числе при потере ответа.
    async function verifyPick(p,r,watch){
      guard();
      const b=getCurrentBoard();
      require(same(b,r) && getBoardAccess()==='full','Проверьте доступ к доске.');
      const byId=new Map(b.objects.map(o=>[o.id,o]));
      const expected=p.pages.flatMap(page=>page.items);
      const old=new Set(watch.before);
      const added=b.objects.filter(o=>!old.has(o.id) && o.task);
      require(byId.size===b.objects.length && watch.before.every(id=>byId.has(id)) &&
        p.signatures.every(([id])=>!old.has(id) && byId.has(id)) &&
        added.length===watch.ids.length && expected.length===added.length,'Состав доски не подтверждён.');
      for(const [id,digest] of watch.previous){
        require(await fingerprint(byId.get(id))===digest,'Изменилось содержимое прежнего объекта.');
      }
      for(const [id,digest] of p.signatures){
        require(await fingerprint(byId.get(id))===digest,'Изменилось содержимое добавленного объекта.');
      }
      const client=await session.cards();
      for(const [index,item] of expected.entries()){
        const object=byId.get(item.id);
        const card=object?.task && await client.board.fetchCard(object.variantBlock);
        require(card && card.id===watch.ids[index],'Не удалось подтвердить код карточки.');
      }
      guard();
      require(b===getCurrentBoard() && same(b,r),'Сменилась доска.');
      watch.verified=true;
      if(!r.cloud)return;
      // Синхронизация может закончиться позднее локальной записи. Читаем по ID
      // только добавленные объекты. Даже при неопределённом исходе запись не повторяем.
      const deadline=AbortSignal.timeout(10000);
      const current=()=>{
        guard();
        require(b===getCurrentBoard() && same(b,r) && getBoardAccess()==='full','Сменилась доска или доступ.');
      };
      const context={board:r,turns:[{applied:true,signatures:p.signatures}]};
      const read={...session,guard(){current();deadline.throwIfAborted();}};
      for(const delay of [450,1600]){
        await new Promise(done=>setTimeout(done,delay));
        current();
        if(deadline.aborted)break;
        try{
          const checked=await Promise.race([inspectSaved(read,context),
            new Promise((_,reject)=>deadline.addEventListener('abort',()=>reject(deadline.reason),{once:true}))]);
          current();
          if(checked.cloud && checked.ref===r.cloud && checked.count===p.signatures.length){
            watch.cloudCount=checked.count;
            break;
          }
        }catch(error){
          current();
          if(deadline.aborted || !error.message?.startsWith('Сервер пока не подтвердил'))break;
        }
      }
    }
    async function prepareBoard(thread,r,call,text,progress,check,watch) {
      const task=operation(check);
      if(call.name==='new_board'){
        await task.check();
        if(boardActive)backToList();
        const context={turns:[],next:0,remember(){}};
        const p=await plan(task,context,call,progress);
        return {...p,async apply(){
          return exclusive(async()=>{
            task.guard();
            if(boardActive)backToList();
            const message=await p.apply();
            return {message,target:ref(getCurrentBoard()),href:href(context.board)};
          });
        }};
      }
      await open(r);
      task.guard();
      const context=contextOf(thread,r);
      task.sheet=await activeSheet(session.user,r)||currentSheet();
      if(watch){
        // Подбор целым набором занимает чистый лист. Учебные записи и ответы
        // не перемешиваются с новыми карточками даже на частично занятом листе.
        task.sheet={...task.sheet,emptySheet:true};
        task.beforeCommit=()=>{
          task.guard();
          unchanged(r,watch.stamp);
          watch.started=true;
        };
        task.onSaved=()=>{watch.saved=true;};
      }
      task.prompt=text;
      task.guard();
      let prepared,detail;
      if(call.name==='worksheet'){
        const args=call.args.blocks?{...call.args,board:r.name}:call.args;
        const p=await worksheet(task,context,args,context.intent,text,progress,r);
        context.intent=p.draft;
        if(p.draft.question)return {message:p.draft.question,needsInput:true};
        prepared=p.prepared;
        detail=preview(p.draft);
      }else{
        delete context.intent;
        prepared=await plan(task,context,call,progress);
      }
      const resume=run=>exclusive(async()=>{
        task.guard();
        await open(r);
        task.guard();
        return run();
      });
      function wrap(p) {
        return {...p,detail,target:r,
          ...(watch && {href:href(r),started:()=>watch.started,reconcile:()=>exclusive(async()=>{
            await open(r);
            await verifyPick(p,r,watch);
            if(!watch.saved){
              // Ответ сохранения мог потеряться уже после записи в IndexedDB.
              const stored=await idbGet(IDB_BOARD_PREFIX+r.id);
              guard();
              const byId=new Map((stored?.objects||[]).map(o=>[o.id,o]));
              for(const [id,digest] of [...watch.previous,...p.signatures]){
                const o=byId.get(id);
                require(o && await fingerprint(o)===digest,'Сохранённые объекты не подтверждены.');
              }
              guard();
              watch.saved=true;
            }
            return {result:{message:'Добавлено на доску «'+r.name+'».',target:r,href:href(r)}};
          })}),
          ...(p.picker && {picker:change=>p.picker(next=>change(wrap(next)),resume)}),
          async apply(){
          try{
            const message=await resume(async()=>{
              if(!watch)return p.apply();
              try{return await p.apply();}
              finally{if(watch.started)await verifyPick(p,r,watch);}
            });
            if(watch)require(watch.verified && watch.saved,'Сохранение карточек не подтверждено.');
            delete context.intent;
            return {message,target:r,href:href(r)};
          }catch(error){
            if(error.replacement)error.replacement=wrap(error.replacement);
            throw error;
          }
        },...(p.prepare && {async prepare(skip){const next=await resume(()=>p.prepare(skip));return next && wrap(next);}})};
      }
      return wrap(prepared);
    }
    async function catalog(query,count,number,source,partial){
      await session.check();
      const {tasks}=await session.cards();
      if(number){
        const cards=await tasks.pick({number,count,source,types:partial?.types??[]},partial);
        guard();
        return cards;
      }
      const result=await tasks.search(query,count);
      guard();
      return result;
    }
    async function deckAction(r,args,rows,check) {
      const task=operation(check);
      if(args.kind==='deck_new'){
        const title=args.title;
        require(!list().some(b=>b.kind==='deck' && normal(b.name)===normal(title)),
          'Презентация с таким названием уже есть.');
        return {summary:'Создать презентацию «'+title+'».',async apply(){
          await task.check();
          await ensureDeckModule();
          task.guard();
          require(!list().some(b=>b.kind==='deck' && normal(b.name)===normal(title)),
            'Презентация с таким названием уже есть.');
          if(boardActive)backToList();
          require(!curRealFolderId() && !inTrashView(),'Откройте основной список презентаций.');
          const previous=new Set(list().map(b=>b.id));
          deckCreate();
          const created=liveBoards().find(b=>!previous.has(b.id) && boardIsDeck(b));
          require(created,'Проверьте список презентаций перед повтором.');
          const until=performance.now()+12000;
          while(screenBoardId()!==created.id || !viewReady){
            task.guard();
            require(performance.now()<until,'Презентация уже создана. Проверьте её в списке.');
            await new Promise(resolve=>setTimeout(resolve,50));
          }
          const field=document.getElementById('bdName');
          field.value=title;
          field.dispatchEvent(new Event('input',{bubbles:true}));
          require(await idbSaveDB(),'Проверьте сохранение презентации в редакторе.');
          const target=ref(created);
          return {message:'Создана презентация «'+title+'».',target,href:href(target)};
        }};
      }
      await open(r);
      const body=args.text || rows.map(row=>row.prompt).join('\n\n');
      require(body,'Добавьте текст слайда или сначала подберите задания.');
      const title=args.title||'Задания';
      function objects(rect) {
        const x=rect.x+rect.w*.07,y=rect.y+rect.h*.08,boxW=rect.w*.86;
        const fontSize=Math.max(16,Math.floor(rect.h/26));
        const create=(content,top,size)=>{
          const obj={id:uid(),type:'text',content,points:[{x,y:top}],boxW,fontSize:size,color:'--pencil'};
          measureTextObj(obj);
          return obj;
        };
        const heading=create(title,y,fontSize*1.35);
        const details=create(body,y+heading.h+fontSize,fontSize);
        require(details.points[0].y+details.h<=rect.y+rect.h*.93,
          'Текст не помещается на один слайд. Разбейте его на части или сократите.');
        return [heading,details];
      }
      objects(deckSlideRect(deckCur()));
      return {summary:'Новый слайд в «'+r.name+'»\n'+title+'\n'+body,async apply(){
        await task.check();
        require(screenBoardId()===r.id && same(getCurrentBoard(),r) && deckMayEdit(),
          'Презентация сменилась. Запросите новый предпросмотр.');
        await privateBoard(session,getCurrentBoard());
        task.guard();
        require(screenBoardId()===r.id && same(getCurrentBoard(),r) && deckMayEdit(),
          'Презентация сменилась. Запросите новый предпросмотр.');
        const current=deckSlideRect(deckCur());
        const items=objects(current);
        const before=deckObj().slides.length;
        deckAddSlide(rect=>items.map(o=>({...o,points:[{x:o.points[0].x,y:o.points[0].y+rect.y-current.y}]})));
        require(deckObj().slides.length===before+1 && await idbSaveDB(),'Проверьте сохранение слайда в редакторе.');
        return {message:'Слайд добавлен в «'+r.name+'».',href:href(r),target:r};
      }};
    }
    return {refresh,schedule,list,unchanged,
      selection:r=>exclusive(async()=>{
        await open(r);
        await session.check();
        require(same(getCurrentBoard(),r) && getBoardAccess()==='full','Проверьте выбранную доску.');
        return getSelectedObjects().map(o=>({
          title:String(o.title || o.name || o.content || o.variantSource?.slug || o.tkey || '').slice(0,200)
        }));
      }),
      inspect:r=>exclusive(async()=>{
        await open(r);
        const b=getCurrentBoard();
        const stamp=revision(b);
        const previous=[];
        for(const o of b.objects)previous.push([o.id,await fingerprint(o)]);
        unchanged(r,stamp);
        return {stamp,before:previous.map(([id])=>id),previous};
      }),
      open:(r,hold)=>exclusive(async()=>{await open(r);await hold?.();}),
      catalog:(...args)=>exclusive(()=>catalog(...args)),
      prepareBoard:(...args)=>exclusive(()=>prepareBoard(...args)),
      deckAction:(r,args,rows,check)=>exclusive(async()=>{
        const draft=await deckAction(r,args,rows,check);
        return {...draft,apply:()=>exclusive(async()=>{
          check();
          if(r)await open(r);
          return draft.apply();
        })};
      }),
      async picked(threadId,rows) {
        await session.check();
        const {cards}=await session.cards();
        const result=await cards.snapshot('home-pick:'+threadId,rows);
        guard();
        return result;
      },
      async workImages(rows,check) {
        await session.check();
        const task=operation(check);
        const client=await session.cards(),shots=[];
        for(const row of rows){
          const card=row.blocks?row:client.cards.validate({text:row.prompt,answer:row.answer,
            kind:Number.isFinite(client.cards.num(row.answer))?'number':'text'});
          if(!row.blocks)require(client.cards.check(card,row.reviewedAnswer),
            'Сверьте ключ. При повторном решении задачи «'+row.prompt+'» получился ответ «'+row.reviewedAnswer+'».');
          const shot=await client.board.renderCard(card,task.guard);
          require(shot.task && shot.src?.startsWith('data:image/'),'Не удалось подготовить задание с полем ответа.');
          shots.push({task:shot.task,src:shot.src,css:shot.css,hot:shot.task.hot||shot.hot});
        }
        return shots;
      },
      async context(thread,r){
        const c=contextOf(thread,r);
        const sheet=await activeSheet(session.user,r)||(screenBoardId()===r.id && viewReady?currentSheet():undefined);
        guard();
        return {board:c.board,sheet,image:c.image,set:c.set,intent:c.intent};
      }};
  }
});
