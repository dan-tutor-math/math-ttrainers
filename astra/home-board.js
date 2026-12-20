// Исполняем операции в штатном редакторе досок с его проверками доступа.
import {attach,fingerprint,inspect as inspectSaved,lessonKey,liveLesson,openTarget,plan,privateBoard,screenBoardId} from './board.js?v=semantic1';
import {activeSheet,currentSheet,sheetTile,layoutStamp,offerLayout} from './placement.js?v=95';
import {setup} from './partner.js?v=stage2';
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
    async function waitForMaterial(id,check){
      const until=performance.now()+12000;
      const from=screenBoardId();
      while((screenBoardId()===from || screenBoardId()===id) &&
        (screenBoardId()!==id || !viewReady) && performance.now()<until){
        check();
        await new Promise(resolve=>setTimeout(resolve,40));
      }
      check();
      require(screenBoardId()===id && viewReady,'Редактор не открыл выбранный материал.');
    }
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
        await waitForMaterial(r.id,guard);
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
    const revision=b=>({rev:b.rev,lesson:lessonKey(),layout:layoutStamp(b)});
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
      const expectedIds=new Set(expected.map(item=>item.id));
      const staticImage=watch.format==='image', staticText=watch.format==='text';
      const count=watch.ids?.length??watch.expectedCount;
      const rightFormat=o=>staticImage?o.type==='image'&&!o.task:staticText?!o.task&&(o.type==='text'||o.type==='image'):!!o.task;
      const added=b.objects.filter(o=>!old.has(o.id));
      const taskObjects=added.filter(o=>expectedIds.has(o.id) && rightFormat(o));
      const signed=new Set(p.signatures.map(([id])=>id));
      require(byId.size===b.objects.length && watch.before.every(id=>byId.has(id)) &&
        p.signatures.every(([id])=>!old.has(id) && byId.has(id)) &&
        added.every(o=>signed.has(o.id)) && taskObjects.length===count && expected.length===taskObjects.length,'Состав доски не подтверждён.');
      for(const [id,digest] of watch.previous){
        require(await fingerprint(byId.get(id))===digest,'Изменилось содержимое прежнего объекта.');
      }
      for(const [id,digest] of p.signatures){
        require(await fingerprint(byId.get(id))===digest,'Изменилось содержимое добавленного объекта.');
      }
      const client=await session.cards();
      for(const [index,item] of expected.entries()){
        const object=byId.get(item.id);
        require(object && rightFormat(object),'Формат записанного задания не подтверждён.');
        if(watch.ids){
          const card=await client.board.fetchCard(object.variantBlock);
          require(card && card.id===watch.ids[index],'Не удалось подтвердить код карточки.');
        }
      }
      guard();
      require(b===getCurrentBoard() && same(b,r),'Сменилась доска.');
      watch.verified=true;
      watch.revision=b.rev;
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
    async function verifyStoredPick(p,r,watch){
      // Читаем запись по ID и после обычного ответа редактора, и при потере ответа.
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
      let notice,revoked=false;
      const validDraft=()=>{
        task.guard();
        require(!revoked,'Доска или условия просмотра изменились. Подберите задания заново.');
        unchanged(r,watch.stamp);
      };
      task.sheet=await activeSheet(session.user,r)||currentSheet();
      if(watch){
        // Подбор целым набором занимает чистый лист. Учебные записи и ответы
        // не перемешиваются с новыми карточками даже на частично занятом листе.
        task.sheet={...task.sheet,emptySheet:true};
        if(watch.reviews)task.authorReview=watch.reviews;
        task.beforeCommit=()=>{
          validDraft();
          notice?.close();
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
          ...(watch && call.name==='picked_cards' && p.images && {notify(actions,cancel){
            notice?.close();
            notice=offerLayout(session.user,r,watch.stamp,p.pages,p.images,actions,validDraft,()=>{
              revoked=true;
              cancel();
            },signal);
            const current=notice;
            return ()=>{
              current.close();
              if(notice===current)notice=null;
            };
          }}),
          ...(watch && {href:href(r),started:()=>watch.started,reconcile:()=>exclusive(async()=>{
            await open(r);
            await verifyPick(p,r,watch);
            await verifyStoredPick(p,r,watch);
            return {result:{message:'Добавлено на доску «'+r.name+'».',target:r,href:href(r)}};
          })}),
          ...(p.picker && {picker:change=>p.picker(next=>change(wrap(next)),resume)}),
          async apply(){
          try{
            const message=await resume(async()=>{
              if(!watch)return p.apply();
              try{
                validDraft();
                require(p.pages.flatMap(page=>page.items).length===(watch.ids?.length??watch.expectedCount),'Не все задания поместились в предпросмотр. Измените размещение.');
                if(notice?.verify)require(await notice.verify(),'Предпросмотр закрыт или устарел.');
                const message=await p.apply(notice?.positions);
                await verifyStoredPick(p,r,watch);
                return message;
              }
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
        const cards=await tasks.pick({number,count,source,types:partial?.types??[],codes:partial?.codes??[],different_types:partial?.differentTypes??false},partial);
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
        const {title,source}=args;
        require(!list().some(b=>b.kind==='deck' && normal(b.name)===normal(title)),
          'Презентация с таким названием уже есть.');
        const summary='Создать презентацию «'+title+'»'+(source?
          (source.material?' из условий':' из конспекта «'+source.name+'»')+' · слайдов: '+source.pages.length:'.');
        return {summary,async apply(){
          await task.check();
          await source?.verify();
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
          await waitForMaterial(created.id,task.guard);
          const field=document.getElementById('bdName');
          field.value=title;
          field.dispatchEvent(new Event('input',{bubbles:true}));
          const expected=[];
          if(source){
            // Слайды получают собственные ID. Масштабируем штатным
            // преобразованием доски, исходные страницы остаются в конспекте.
            const copy=(page,rect)=>{
              const k=Math.min(rect.w/source.width,rect.h/source.height);
              const dx=rect.x+(rect.w-source.width*k)/2,dy=rect.y+(rect.h-source.height*k)/2;
              return page.objects.map(object=>{
                const item=structuredClone(object);
                item.id=uid();
                scaleBoardObject(item,k);
                item.points=item.points.map(point=>({...point,x:point.x+dx,y:point.y+dy}));
                expected.push([item.id,item.content]);
                return item;
              });
            };
            const [first,...rest]=source.pages;
            commitObjects(copy(first,deckSlideRect(deckCur())));
            for(const page of rest){
              task.guard();
              deckAddSlide(rect=>copy(page,rect));
            }
          }
          require(await idbSaveDB(),'Проверьте сохранение презентации в редакторе.');
          if(source){
            const stored=await idbGet(IDB_BOARD_PREFIX+created.id);
            task.guard();
            const objects=stored?.objects||[];
            require(objects.find(object=>object.type==='deck')?.slides.length===source.pages.length &&
              expected.every(([id,text])=>objects.some(object=>object.id===id && object.content===text)),
              'Не удалось сверить слайды презентации.');
          }
          const target=ref(created);
          return {message:'Создана презентация «'+title+'»'+(source?' · сверено слайдов: '+source.pages.length:'.'),
            target,href:href(target)};
        }};
      }
      await open(r);
      if(args.kind==='deck_quiz'){
        require(!r.cloud&&rows?.length&&rows.length<=12&&rows.every(c=>c.fipi&&c.answer!=null),
          'Выберите от 1 до 12 оригиналов ФИПИ и локальную презентацию.');
        const client=await session.cards(),items=[],saves=[];
        const stamp=()=>JSON.stringify([deckCur().id,deckSlides(),getCurrentBoard().rev]);
        const before=stamp(),original=deckSlides().map(s=>s.id),at=deckCurIndex()+1;
        for(const row of rows){
          const image=await client.board.renderCard(row,task.guard,(id,value)=>saves.push(()=>client.cards.snapshot(id,value)));
          require(image.task&&image.w>0&&image.h>0,'Нужна карточка с проверяемым ответом.');
          items.push(image);
        }
        let started=false;
        const added=[];
        const reconcile=async()=>{
          const stored=await idbGet(IDB_BOARD_PREFIX+r.id);
          guard();
          const slides=stored?.objects?.find(o=>o.type==='deck')?.slides,expected=[...original];
          expected.splice(at,0,...added);
          const found=items.every(item=>stored?.objects?.some(o=>o.id===item.id&&o.task&&o.variantBlock===item.variantBlock&&o.tkey===item.tkey));
          if(!found||added.length!==items.length||JSON.stringify(slides?.map(s=>s.id))!==JSON.stringify(expected))
            return {message:'Проверьте добавленные слайды и задания.',href:href(r)};
          return {result:{message:'Интерактивная проверка · слайдов с заданиями '+added.length+'.',href:href(r),target:r}};
        };
        return {summary:'В «'+r.name+'» после слайда '+at+' · по заданию на слайд.\n'+rows.map(c=>c.source).join('\n'),
          started:()=>started,reconcile,async apply(){
            await task.check();
            await privateBoard(session,getCurrentBoard());
            for(const save of saves){task.guard();await save();}
            task.guard();
            require(!started&&same(getCurrentBoard(),r)&&deckMayEdit()&&stamp()===before,'Слайды изменились. Обновите предпросмотр.');
            started=true;
            for(const item of items){
              deckAddSlide(rect=>{
                const k=Math.min(rect.w/item.w,rect.h/item.h)*.82;
                item.w*=k;item.h*=k;item.locked=true;
                item.points=[{x:rect.x+(rect.w-item.w)/2,y:rect.y+(rect.h-item.h)/2}];
                return [item];
              });
              added.push(deckCur().id);
            }
            require(await idbSaveDB(),'Откройте презентацию для проверки сохранения.');
            const state=await reconcile();
            require(state.result,state.message);
            return state.result;
          }};
      }
      if(args.kind==='deck_to_board'||args.kind==='board_copy'){
        const title=args.title,structure=args.kind==='board_copy';
        require(!r.cloud&&!pinned,'Откройте локальный материал в чате на главной.');
        function paperOf(b){
          if(!structure)return null;
          const source=verticalLayout(b),{sheetCols:cols,sheetRows:rows,cellSize:cell,pageOrder:order}=b;
          if(!source)return {cols,rows,cell,order};
          const {first,last}=boardSheetLimits(b);
          // У служебного объекта фиксированный ID. В новую доску переносим только геометрию.
          const vertical={...verticalNewLayout(last-first+1,cols,rows,cell),first,last,order,gap:source.gap??0};
          return {cols,rows,cell,order,vertical};
        }
        const paper=paperOf(getCurrentBoard());
        const getSlides=()=>structure?[{id:r.id,objects:getCurrentBoard().objects.filter(o=>o!==verticalLayout())}]:deckSlides().map(slide=>({id:slide.id,rect:deckSlideRect(slide),
          objects:deckSlotObjects(slide).filter(object=>!object.bgOf)}));
        const slides=getSlides();
        // Геометрические фигуры редактора хранятся как poly и circle.
        // Из изображений кроме задач берём только формулы и графики с исходником.
        const editableImages=new Set();
        const signed=JSON.stringify(slides);
        const pictures=slides.flatMap(slide=>slide.objects).filter(o=>
          o.type==='image'&&!o.task&&!o.tkey&&(o.mathhSource||o.variantBlock?.startsWith('mc-'))&&o.src?.startsWith('data:image/'));
        if(pictures.length){
          const client=await session.cards();
          for(const image of pictures){
            const source=image.mathhSource?{kind:'note',blocks:[image.mathhSource]}:await client.board.fetchCard(image.variantBlock);
            task.guard();
            if(source?.kind==='note'&&source.blocks.length===1&&['formula','graph'].includes(source.blocks[0].type))
              editableImages.add(image.id);
          }
          require(same(getCurrentBoard(),r)&&signed===JSON.stringify(getSlides()),'Материал изменился. Откройте его заново.');
        }
        require(slides.some(slide=>slide.objects.length) && slides.every(slide=>slide.objects.every(object=>
          object.points?.length&&!object.bgOf&&!object.stack&&
          (['text','box','table','poly','quad','circle','ellipse','angle','line','pen'].includes(object.type)||editableImages.has(object.id)||
            object.type==='image'&&object.task&&(structure||!object.task.st)&&!taskDrafts.has(object.id)&&
            object.src?.startsWith('data:image/')&&object.variantBlock?.startsWith('mc-')))),
          structure?'Поддерживаются записи, фигуры и карточки Mathh. Завершите ввод ответа или уберите неподдерживаемые объекты.':'Поддерживаются записи, фигуры и карточки Mathh без начатых ответов. Уберите неподдерживаемые объекты.');
        const size=()=>[sheetWpx(),sheetHpx(),getCurrentBoard().pageOrder,paperOf(getCurrentBoard())];
        const oldSize=size();
        require(JSON.stringify(oldSize[3])===JSON.stringify(paper),'Формат изменился. Откройте материал заново.');
        const snapshot=structuredClone(slides);
        const version=JSON.stringify(slides);
        const columns=SHEET_COLS-Math.floor(SHEET_COLS/2);
        require(snapshot.length<=columns*(SHEET_ROWS-Math.floor(SHEET_ROWS/2)),'Слайды не помещаются на полотне.');
        require(!list().some(row=>row.kind==='board' && normal(row.name)===normal(title)),
          'Доска с таким названием уже есть. Укажите новое название.');
        let started=false,created,expected=[];
        const reconcile=async()=>{
          guard();
          if(!created)return {message:'Проверьте список личных досок.'};
          const saved=await idbGet(IDB_BOARD_PREFIX+created.id);
          // Размеры листа живут в индексе, разметка вертикальной доски — среди объектов.
          const index=structure?(await idbGet('db'))?.boards?.find(o=>o.id===created.id):null;
          guard();
          if(structure&&(!index||!saved||index.name!==title||JSON.stringify(paperOf({...index,...saved}))!==JSON.stringify(paper)))
            return {message:'Проверьте формат созданной доски.',href:href(created)};
          const actual=new Map((saved?.objects||[]).filter(o=>o!==verticalLayout(saved)).map(object=>[object.id,object]));
          if(!expected.length || actual.size!==expected.length)
            return {message:'Проверьте созданную доску.',href:href(created)};
          for(const [id,digest] of expected){
            if(!actual.has(id) || await fingerprint(actual.get(id))!==digest)
              return {message:'Проверьте содержимое созданной доски.',href:href(created)};
          }
          guard();
          return {result:{message:'Доска «'+title+'» · сверено объектов: '+expected.length+
            (structure?' · структура урока.':' · слайдов: '+snapshot.length+'.'),href:href(created),target:created,section:'boards'}};
        };
        return {summary:'Скопировать «'+r.name+'» на новую доску «'+title+'»'+(structure?' · объектов: '+snapshot[0].objects.length+(paper.vertical?' · вертикальная доска':'')+' · без введённых ответов':' · слайдов: '+snapshot.length),
          started:()=>started,reconcile,async apply(){
            await task.check();
            await privateBoard(session,getCurrentBoard());
            task.guard();
            require(same(getCurrentBoard(),r) && JSON.stringify(getSlides())===version &&
              JSON.stringify(size())===JSON.stringify(oldSize)&&!snapshot.some(s=>s.objects.some(o=>taskDrafts.has(o.id))),
              'Материал изменился. Запросите новый предпросмотр.');
            require(!list().some(row=>row.kind==='board' && normal(row.name)===normal(title)),
              'Доска с таким названием уже есть. Укажите новое название.');
            const context={turns:[],next:0,remember(){},copyPaper:paper};
            const creation=await plan(task,context,{name:'new_board',args:{name:title}},()=>{});
            task.guard();
            started=true;
            backToList();
            try { await creation.apply(); }
            catch(error){created=context.board;throw error;}
            created=ref(getCurrentBoard());
            const w=sheetWpx(),h=sheetHpx();
            const objects=snapshot.flatMap(({rect,objects},i)=>{
              const x=(Math.floor(SHEET_COLS/2)+i%columns)*w,y=(Math.floor(SHEET_ROWS/2)+Math.floor(i/columns))*h;
              const scale=structure?1:Math.min(w/rect.w,h/rect.h)*.9;
              const dx=structure?0:x+(w-scale*rect.w)/2,dy=structure?0:y+(h-scale*rect.h)/2;
              const groups=new Map();
              return objects.map(object=>{
                const item=structuredClone(object);
                item.id=uid();
                if(item.groupId){
                  if(!groups.has(item.groupId))groups.set(item.groupId,uid());
                  item.groupId=groups.get(item.groupId);
                }
                if(structure){
                  // Проверенные ответы относятся только к исходному занятию.
                  if(item.task)delete item.task.st;
                  return item;
                }
                scaleBoardObject(item,scale,rect.x,rect.y);
                item.points=item.points.map(point=>({...point,x:point.x-rect.x+dx,y:point.y-rect.y+dy}));
                return item;
              });
            });
            task.guard();
            require(same(getCurrentBoard(),created),'Открылась другая доска. Проверьте созданный материал.');
            commitObjects(objects);
            for(const object of objects)expected.push([object.id,await fingerprint(object)]);
            require(await idbSaveDB(),'Проверьте сохранение созданной доски.');
            const state=await reconcile();
            require(state.result,state.message);
            return state.result;
          }};
      }
      if(args.kind==='deck_move'){
        const slideIds=deckSlides().map(slide=>slide.id);
        const from=args.page-1,to=args.position-1;
        require(Number.isInteger(from) && Number.isInteger(to) && slideIds[from] && slideIds[to],
          'Выберите номера слайдов от 1 до '+slideIds.length+'.');
        require(from!==to,'Слайд уже стоит на этой позиции.');
        const stamp=JSON.stringify(slideIds),expected=slideIds.slice();
        expected.splice(to,0,expected.splice(from,1)[0]);
        let started=false;
        const reconcile=async()=>{
          guard();
          const stored=await idbGet(IDB_BOARD_PREFIX+r.id);
          guard();
          const slides=stored?.objects?.find(o=>o.type==='deck')?.slides;
          if(!slides || JSON.stringify(slides.map(s=>s.id))!==JSON.stringify(expected))
            return {message:'Проверьте порядок слайдов.',href:href(r)};
          return {result:{message:'Сверен порядок слайдов «'+r.name+'». Слайд '+args.page+
            ' перемещён на позицию '+args.position+'.',href:href(r),target:r}};
        };
        return {summary:'Презентация «'+r.name+'» · слайд '+args.page+' → позиция '+args.position,
          started:()=>started,reconcile,async apply(){
            await task.check();
            await privateBoard(session,getCurrentBoard());
            task.guard();
            require(same(getCurrentBoard(),r) && deckMayEdit() && JSON.stringify(deckSlides().map(s=>s.id))===stamp,
              'Порядок слайдов изменился. Запросите новый предпросмотр.');
            started=true;
            deckMoveSlide(from,to>from?to+1:to);
            require(await idbSaveDB(),'Проверьте сохранение презентации в редакторе.');
            const state=await reconcile();
            require(state.result,state.message);
            return state.result;
          }};
      }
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
    const excerpts=items=>items.slice(0,20).map(o=>{
      const text=String(o.content || o.title || o.name || o.tkey || '').trim().slice(0,240);
      return o.id+' · '+o.type+(text?' · '+text:'');
    }).join('\n');
    async function bankCard(code,check){
      const task=operation(check);
      await task.check();
      const {tasks,cards}=await session.cards();
      const matches=await tasks.search({fipi:code});
      task.guard();
      require(matches.length===1,'Не удалось однозначно найти код ФИПИ.');
      const [row]=matches;
      const card=await cards.sourceCheck(await tasks.exact(row,code));
      task.guard();
      return {row,card,tasks,cards,task};
    }
    return {refresh,schedule,list,unchanged,
      objectAction:(thread,r,input,check)=>exclusive(async()=>{
        await open(r);
        const task=operation(check);
        await task.check();
        const client=await session.cards(),context=contextOf(thread,r);
        const {kind,target,object,page,...args}=input;
        const current=()=>same(getCurrentBoard(),r) && getBoardAccess()==='full';
        let currentCheck=task.guard;
        const {board}=client;
        task.guard();
        require(current() && !r.cloud,'Для этой операции откройте личную локальную доску.');
        if(kind==='board_object' || kind==='board_space'){
          const value=kind==='board_object'?
            await board.proposal('board_state',{id:object}):
            await board.proposal('board_space',{width:args.width,height:args.height,sheet:page});
          task.guard();
          const item=value.data?.objects?.[0];
          return {message:item?[item.id,item.type,item.fipi,item.text].filter(Boolean).join(' · '):value.preview,
            href:href(r),section:'boards'};
        }
        if(kind==='board_undo'){
          const original=context.edits?.at(-1);
          require(original?.plan.undo,'Нет подтверждённой правки этого диалога, которую можно отменить.');
          return {summary:'Отменить предыдущую правку на доске «'+r.name+'»\n'+original.plan.preview,async apply(){
            return exclusive(async()=>{
              await open(r);
              await task.check();
              require(current() && context.edits?.at(-1)===original,'Доска или последняя правка сменилась.');
              original.use(task.guard);
              const message=await original.plan.undo();
              task.guard();
              context.edits.pop();
              return {message,target:r,href:href(r),section:'boards'};
            });
          }};
        }
        const plan=await board.proposal(kind,kind==='board_relocate'?{...args,page}:object?{...args,id:object}:args,{strictUndo:true,guardWrite:()=>currentCheck()});
        task.guard();
        let started=false;
        return {summary:plan.preview,target:r,href:href(r),started:()=>started,async apply(){
          return exclusive(async()=>{
            await open(r);
            await task.check();
            require(current(),'Доска сменилась. Запросите новый предпросмотр.');
            started=true;
            const message=await plan.apply();
            task.guard();
            require(plan.result()?.boardId===r.id,'Редактор не подтвердил правку.');
            if(plan.undo){
              context.edits??=[];
              context.edits.push({plan,use:next=>{currentCheck=next;}});
              if(context.edits.length>10)context.edits.shift();
            }
            return {message,target:r,href:href(r),section:'boards'};
          });
        }};
      }),
      readMaterial:(r,page,check,review=false)=>exclusive(async()=>{
        await open(r);
        const task=operation(check);
        await task.check();
        const b=getCurrentBoard();
        require(same(b,r) && getBoardAccess()==='full','Материал недоступен.');
        if(r.kind==='deck'){
          const slides=deckSlides(),number=page??1;
          require(Number.isInteger(number) && number>=1 && number<=slides.length,
            'Укажите номер слайда от 1 до '+slides.length+'.');
          const items=deckSlotObjects(slides[number-1]).filter(o=>!o.bgOf);
          return {message:r.name+' · слайд '+number+' из '+slides.length+'\n'+(excerpts(items)||'Слайд пуст.'),href:href(r)};
        }
        if(page!=null||review)require(Number.isInteger(page)&&page>=1&&page<=100,'Укажите номер листа от 1 до 100.');
        const selected=page==null?getSelectedObjects():[];
        const active=page!=null?(b.pageOrder==='v'?{col:0,row:1-page}:{col:page-1,row:0}):
          await activeSheet(session.user,r)||currentSheet();
        task.guard();
        require(same(getCurrentBoard(),r) && getBoardAccess()==='full','Доска сменилась.');
        const {col,row}=active,tile=sheetTile(col,row);
        const width=sheetWpx(),height=sheetHpx(),x=tile.col*width,y=tile.row*height;
        const items=selected.length?selected:b.objects.filter(o=>{
          const box=objectBBoxRef(o);
          return box.minX<x+width && box.maxX>=x && box.minY<y+height && box.maxY>=y;
        });
        const label=selected.length?'выделение':page?'лист '+page:'лист ('+col+', '+row+')';
        if(review){
          const stamp=revision(b);
          const {checkSteps}=await import('./solution-check.js');
          task.guard();unchanged(r,stamp);
          const {solutionGroups,reviewStamp}=await import('./review-focus.js');
          task.guard();unchanged(r,stamp);
          const texts=solutionGroups(items,b.objects),links=[],lines=[];
          for(const rows of texts.slice(0,30)){
            const result=checkSteps(rows.map(o=>o.content).join('\n'));
            const at=rows[result?.index-1]||rows[0],box=objectBBoxRef(at);
            lines.push('Запись '+at.id+' · от края листа ('+Math.round(box.minX-x)+', '+Math.round(box.minY-y)+')\n'+
              (result?.message||'Недостаточно данных. Нужны строки одного решения в одной записи или вертикальной группе.'));
            if(result?.ok===false&&!b.cloudBoardId){
              const signature=await reviewStamp(rows);
              task.guard();unchanged(r,stamp);
              links.push({label:'Показать ошибку · '+at.id+' · строка '+result.index,
                href:href(r)+'&review='+encodeURIComponent(at.id)+'&stamp='+signature});
            }
          }
          const primary=links.shift();
          return {message:[r.name+' · '+label+' · проверка текстовых решений',
            ...lines,!lines.length?'На листе нет текстовых уравнений.':null,
            texts.length>30?'Показаны первые 30 записей.':null,
            'Рукопись и изображения требуют отдельной проверки.'].filter(Boolean).join('\n'),href:primary?.href||href(r),linkLabel:primary?.label,links};
        }
        return {message:r.name+' · '+label+' · объектов: '+items.length+'\n'+(excerpts(items)||'Здесь пока пусто.'),href:href(r)};
      }),
      checkTask:(code,value,check)=>exclusive(async()=>{
        const {row,card,cards}=await bankCard(code,check);
        require(card?.kind && card.kind!=='manual','Для этого условия нужна проверка преподавателем.');
        const valid=cards.check(card,value);
        return {message:'ФИПИ '+code+' · '+(valid?'ответ совпал с ключом.':'ответ отличается от ключа.')+
          (card.verification?' '+card.verification+'.':''),href:row.href,section:'trainers'};
      }),
      readTask:(code,check)=>exclusive(async()=>{
        const {row,card}=await bankCard(code,check);
        const condition=card.blocks.map(block=>block.value).join('\n');
        const options=card.options.map((option,i)=>(i+1)+'. '+option.text).join('\n');
        const key=card.kind==='manual'?'Нужна проверка преподавателем.':'Ключ · '+[].concat(card.answer).join(', ');
        return {message:[card.source,condition,options,key,card.verification].filter(Boolean).join('\n'),
          href:row.href,section:'trainers'};
      }),
      exactTask:(code,check)=>exclusive(async()=>{
        const {card}=await bankCard(code,check);
        require(card.kind!=='manual','Эта карточка требует ручной проверки.');
        return card;
      }),
      similarTasks:(code,count,source,check)=>exclusive(async()=>{
        const {row,card,tasks,cards,task}=await bankCard(code,check);
        const rows=source==='generator'?await tasks.generated(row,count,[card],false,card.blocks[0]?.value):
          await tasks.similar(count,row,[card]);
        const verified=[];
        for(const candidate of rows){
          const item=await cards.sourceCheck(candidate);
          task.guard();
          require(item.kind!=='manual' && item.answer!=null && item.id!==card.id,'Не подтверждён ключ аналога.');
          verified.push(item);
        }
        require(verified.length===count && new Set(verified.map(c=>c.id)).size===count,'Не удалось подтвердить весь набор.');
        return verified;
      }),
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
      printSources:ids=>exclusive(async()=>{
        await session.check();
        const {cards}=await session.cards(),library=await cards.list();guard();
        require(Array.isArray(ids)&&ids.length&&ids.length<=20&&new Set(ids).size===ids.length,'Проверьте состав вариантов.');
        const rows=[];
        for(const id of ids){
          const row=library.find(r=>r.id===id);
          require(row,'Карточка недоступна. Соберите варианты заново.');
          rows.push(await cards.sourceCheck(row));guard();
        }
        return rows;
      }),
      filtered:({count,grade,answerKind,difficulty,topic,excluded,pairs=false})=>exclusive(async()=>{
        await session.check();
        const {cards}=await session.cards(),seen=new Set(),result=[],skip=new Set(excluded);
        const library=await cards.list();guard();
        for(const row of library){
          if(String(row.grade)!==String(grade)||normal(row.difficulty||'')!==difficulty||row.kind!==answerKind||
             !normal(row.topic||'').includes(topic))continue;
          // Ключ типа gen: относится ко всему прототипу, а не к экземпляру.
          // Для банковских карточек сверяем код. Для личных сохраняем регистр ID.
          const keys=[row.id,'card:'+row.id,'mc:'+row.id,...[row.tkey,row.task_key]
            .filter(key=>key&&!key.startsWith('gen:')),row.fipi&&'fipi:oge:'+row.fipi,row.fipi&&'fipi:'+row.fipi]
            .filter(Boolean).map(key=>key.startsWith('fipi:')?normal(key):key);
          if(keys.some(key=>skip.has(key)))continue;
          if(pairs&&(!row.solution?.trim()||!row.topic?.trim()||!row.blocks.every(b=>['text','formula'].includes(b.type))||
            row.options?.some(o=>o.image)))continue;
          const checked=await cards.sourceCheck(row);guard();
          const key=JSON.stringify([checked.blocks,(checked.options||[]).map(o=>o.text).sort()]);
          if(seen.has(key)||checked.answer==null||!String(checked.answer).trim())continue;
          seen.add(key);result.push(checked);
          if(!pairs&&result.length===count)break;
        }
        return result;
      }),
      catalog:(...args)=>exclusive(()=>catalog(...args)),
      prepareBoard:(...args)=>exclusive(()=>prepareBoard(...args)),
      async checkAuthor(args,reviews){
        const {checkAuthorKeys}=await import('./author-cards.js?v=semantic1');
        const client=await session.cards();
        guard();
        return checkAuthorKeys(client.cards,args,reviews);
      },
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
          shots.push({task:shot.task,src:shot.src,css:shot.css,hot:shot.task.hot||shot.hot,tkey:shot.tkey});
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
