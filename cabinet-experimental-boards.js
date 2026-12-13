// Каталог кабинета читает ссылки на доступные доски и их лёгкий индекс. Холсты открываются в редакторе.
(() => {
  if (!document.documentElement.hasAttribute('data-experimental-cabinet')) return;
  const kinds = {boards:'Основные доски', all:'Все доски и презентации', decks:'Презентации'};
  const sorts = {schedule:'По расписанию', my:'Мой порядок', work:'По дате работы', newest:'Сначала новые', oldest:'Сначала старые', name:'По названию (А—Я)'};
  const collator = new Intl.Collator('ru', {numeric:true});
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const href = id => 'boards.html#board='+encodeURIComponent(id);
  const localKey = owner => 'mathh:experimental-board-catalog:'+owner;
  async function pages(make){
    const rows=[];
    for (let from=0; ; from+=500){
      const {data,error}=await make().range(from,from+499);
      if (error) throw error;
      rows.push(...data);
      if (data.length<500) return rows;
    }
  }
  async function cloudBoards(){
    const db=CabinetCloud.client();
    const read=cols=>pages(()=>db.from('boards').select(cols).order('id'));
    try { return await read('id,title,created_at,trashed_at'); }
    catch (error){
      if (!/trashed_at/.test(error.message || '')) throw error;
      return read('id,title,created_at');
    }
  }
  function diskIndex(){
    // У старой базы запись db содержит все холсты. Читаем её лишь при наличии раздельных записей.
    return new Promise(resolve=>{
      if (!window.indexedDB) {resolve(null);return;}
      const req=indexedDB.open('ogeBoardsDB');
      req.onupgradeneeded=()=>req.transaction.abort();
      req.onerror=req.onblocked=()=>resolve(null);
      req.onsuccess=()=>{
        const db=req.result;
        if(!db.objectStoreNames.contains('state')){db.close();resolve(null);return;}
        const tx=db.transaction('state','readonly'), store=tx.objectStore('state');
        tx.oncomplete=()=>db.close();
        tx.onerror=tx.onabort=()=>{db.close();resolve(null);};
        const first=store.openKeyCursor(IDBKeyRange.bound('boarddata:', 'boarddata:\uffff'));
        first.onsuccess=()=>{
          if (!first.result){resolve(null);return;}
          const get=store.get('db');
          get.onsuccess=()=>resolve(get.result?.__v===2 ? get.result : null);
        };
      };
    });
  }
  async function load(){
    const db=CabinetCloud.client();
    const [remote,index]=await Promise.all([cloudBoards(),diskIndex().catch(()=>null)]);
    const ids=remote.filter(r=>!r.trashed_at).map(r=>r.id), groups=[];
    // Составной ключ объектов начинается с board_id. Нужен лишь маркер презентации, без данных слайда.
    for(let i=0;i<ids.length;i+=100){
      groups.push(pages(()=>db.from('board_objects').select('board_id').in('board_id',ids.slice(i,i+100)).eq('obj_id','deck').order('board_id')));
    }
    const decks=(await Promise.all(groups)).flat();
    const deckIds=new Set(decks.map(row=>row.board_id));
    const local=new Map((index?.boards || []).map((b,position)=>[b.cloudBoardId,{...b,position}]));
    const folders=new Map((index?.folders || []).map(f=>[f.id,f.name]));
    return remote.filter(b=>!b.trashed_at && !local.get(b.id)?.trashedAt).map(b=>{
      const copy=local.get(b.id), created=copy?.createdAt || Date.parse(b.created_at) || 0;
      return {id:b.id,title:b.title || 'Без названия',deck:deckIds.has(b.id) || copy?.kind==='deck',
        folder:folders.has(copy?.folderId)?copy.folderId:'',folderName:folders.get(copy?.folderId),
        localId:copy?.id,position:copy ? copy.position : undefined,created,worked:Math.max(created,copy?.updatedAt||0),
        opened:copy?.lastOpenedAt || 0};
    });
  }
  const drawings={
    curve:'<path opacity=".42" d="M22 51h147M77 9v61"/><path d="M49 10q41 96 87 0"/><circle cx="92" cy="58" r="2" fill="currentColor"/>',
    wave:'<path opacity=".42" d="M20 39h148M90 8v62"/><path d="M41 62c28-90 53-33 71-16s29-10 42-38"/>',
    powers:'<text x="96" y="49" text-anchor="middle" fill="currentColor" stroke="none" font-family="Georgia,serif" font-size="32">2³ = 8</text>',
    roots:'<path d="m51 37 10-6 10 18 13-38h42M92 29h25M92 41h18"/>',
    circle:'<circle cx="95" cy="37" r="27"/><path d="m95 37 22-16"/><circle cx="95" cy="37" r="1.8" fill="currentColor"/>',
    lines:'<path opacity=".45" d="M23 51h143M71 8v58"/><path d="m34 59 113-44m-79 0 90 43"/>',
    angle:'<path d="M27 50h143M94 50l38-37M119 50a25 25 0 0 0-7-17"/>',
    triangle:'<path d="M60 55V13l81 42ZM60 44h10v11"/>',
    ruler:'<path transform="rotate(-16 98 37)" d="M37 24h120v25H37z M47 24v11m10-11v6m10-6v10m10-10v6m10-6v10m10-10v6m10-6v10m10-10v6m10-6v10m10-10v6"/>',
    compass:'<circle cx="95" cy="21" r="5"/><path d="M95 16V9m-3 17L72 61l7-1 16-28 18 27 5 4-2-9-18-28M84 42q11 6 22-1"/>',
    setSquare:'<path d="m49 56 33-44 64 44z M69 47l16-22 32 22z M61 55l3-4m9 4 2-4m10 4 2-4m10 4 2-4m10 4 2-4"/>',
    sheets: '<path d="M62 15h65v44H62zM56 23h-4v44h64v-3M73 29h32m-32 10h43m-43 10h23"/>'
  };
  const patterns=[[/парабол|квадратич|вершин/i,'curve'],[/экстрем|производн/i,'wave'],[/степен|степень/i,'powers'],
    [/корн|корен/i,'roots'],[/окруж|радиус/i,'circle'],[/треуголь|пифагор/i,'triangle'],[/угл|угол/i,'angle'],[/линейн|прямы|график/i,'lines']];
  function art(label,id,schoolArt){
    if(schoolArt) return '<span class="cb-art cb-art-'+schoolArt.paper+'" aria-hidden="true">'+CabinetTopicArt.svg(schoolArt)+'</span>';
    const covers=['sheets','setSquare','ruler','compass'];
    const seed=Array.from(id).reduce((sum,c)=>sum+c.codePointAt(0),0);
    const key=patterns.find(([re])=>re.test(label))?.[1] || covers[seed % covers.length];
    return '<span class="cb-art cb-art-'+key+'" aria-hidden="true"><svg viewBox="0 0 195 74" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+drawings[key]+'</svg></span>';
  }
  function mount(host,{owner,rows,students,boardTimes,lessons,grade,recent,icon}){
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(localKey(owner)))||{};}catch{}
    let kind=Object.hasOwn(kinds,saved.kind)?saved.kind:'boards', sort=Object.hasOwn(sorts,saved.sort)?saved.sort:'schedule';
    let folder='',query='',panelId='',panelKind='',pinned=false, visible=[];
    let order=Array.isArray(saved.order)?saved.order:[];
    const restore=history.state?.boardCatalog;
    if(restore?.owner===owner){folder=restore.folder;query=restore.query;}
    const store=()=>{try{localStorage.setItem(localKey(owner),JSON.stringify({kind,sort,order}));}catch{}};
    const byId=new Map(rows.map(row=>[row.id,row]));
    const aliases=new Map(rows.filter(r=>r.localId).map(r=>[r.localId,r.id]));
    const canonical=id=>aliases.get(id)||id;
    const people=new Map(), peopleByBoard=new Map(), lessonsByBoard=new Map();
    function attach(id,student){
      const key=canonical(id);if (!byId.has(key) || !student || student.archived_at) return;
      if (!peopleByBoard.has(key)) peopleByBoard.set(key,new Set());
      peopleByBoard.get(key).add(student);
    }
    for(const student of students){
      people.set(student.id,student);
      for(const id of student.boards||[]) attach(id,student);
    }
    for(const lesson of lessons){
      if(lesson.is_event)continue;
      for(const person of lesson.people){
        const student=people.get(person.student_id), id=canonical(lesson.board_id || student?.boards?.[0]);
        if(lesson.board_id) attach(id,student);
        if(id && student){
          if(!lessonsByBoard.has(id)) lessonsByBoard.set(id,new Set());
          lessonsByBoard.get(id).add(lesson.id);
        }
      }
    }
    let times={};try{times=JSON.parse(localStorage.getItem('mathh:recent-board-times:'+owner))||{};}catch{}
    const legacy=new Map(recent.map((id,i)=>[canonical(id),recent.length-i]));
    const folders=new Map(), items=new Map();
    for(const row of rows){
      const pupils=[...(peopleByBoard.get(row.id)||[])];
      const schedule=boardTimes.get(row.id) || boardTimes.get(row.localId);
      const student=pupils.length===1?pupils[0]:null;
      const title=student?[student.name,grade(student)].filter(Boolean).join(' · '):row.title;
      const opened=Math.max(row.opened,times[row.id]||0,legacy.get(row.id)||0);
      items.set(row.id,{...row,heading:title,opened,pupils,schedule});
      if(row.folder) folders.set(row.folder,row.folderName);
    }
    function topicName(t){
      return (typeof t==='string'?t:t?.label || t?.name) || CabinetTopicArt.resolve(t)?.name || '';
    }
    function readReportTopics(){
      const reports=window.LessonReports.savedByStudent(owner);
      for(const row of items.values()){
        // У персональной доски берём сессию ученика. На общей доске личный урок
        // участника относится к ней только при явной связи через расписание.
        row.historyRows=row.pupils.flatMap(p=>reports.get(p.id) || [])
          .sort((a,b)=>b.startedAt-a.startedAt || b.savedAt-a.savedAt);
        const last=row.pupils.length>1 ? row.historyRows.find(r=>lessonsByBoard.get(row.id)?.has(r.lessonId)) : row.historyRows[0];
        const topics=Array.isArray(last?.topics)?last.topics:[];
        row.topicNames=[...new Set(topics.map(topicName).filter(Boolean))];
        row.subject=row.topicNames.join(', ');
        row.schoolArt=row.pupils.length ? topics.map(CabinetTopicArt.resolve).find(Boolean) : CabinetTopicArt.resolve(row.title);
      }
    }
    readReportTopics();
    if(folder && folder!=='@recent' && !folders.has(folder)) folder='';
    const recentItems=[...items.values()].filter(r=>r.opened).sort((a,b)=>b.opened-a.opened);
    const chosen=(yes)=>' aria-pressed="'+Boolean(yes)+'"';
    function caption(row){ return (row.topicNames.length>2 ? row.topicNames[0] : row.subject) || (row.pupils.length>1 ? row.pupils.map(s=>s.name).join(', ') : ''); }
    function list(){
      const term=query.trim().toLocaleLowerCase('ru'), positions=new Map(order.map((id,i)=>[id,i]));
      const filtered=[...items.values()].filter(row=>{
        if(kind!=='all' && !!row.deck!==(kind==='decks')) return false;
        if(term) return [row.title,row.heading,row.subject,...row.pupils.map(s=>s.name)].join(' ').toLocaleLowerCase('ru').includes(term);
        if(folder==='@recent') return !!row.opened;
        if(folder) return row.folder===folder;
        return !row.folder || kind==='decks' || sort==='schedule' && row.schedule;
      });
      const byName=(a,b)=>collator.compare(a.heading,b.heading);
      const compare={schedule:(a,b)=>(a.schedule?.index??Infinity)-(b.schedule?.index??Infinity)||b.created-a.created,
        my:(a,b)=>(positions.get(a.id)??Infinity)-(positions.get(b.id)??Infinity)||(a.position??Infinity)-(b.position??Infinity),
        work:(a,b)=>Math.max(b.worked,b.opened)-Math.max(a.worked,a.opened),newest:(a,b)=>b.created-a.created,
        oldest:(a,b)=>a.created-b.created,name:byName};
      return filtered.sort((a,b)=>compare[sort](a,b)||byName(a,b));
    }
    function cards(){
      visible=list();
      return visible.map((r,i)=>{
        const id=esc(r.id);
        const open='<a class="cb-open" data-board="'+id+'" href="'+esc(href(r.id))+'">'+art(r.pupils.length?'':r.title,r.id,r.schoolArt)+
          '<span class="cb-copy"><strong>'+esc(r.heading)+'</strong>'+(caption(r)?'<small>'+esc(caption(r))+'</small>':'')+
          (sort==='schedule'&&r.schedule?'<span class="cb-time">'+icon('clock')+esc(r.schedule.when)+'</span>':'')+'</span></a>';
        const topics=r.topicNames.length>2?'<button type="button" data-topics="'+id+'" aria-expanded="false">Все темы · '+r.topicNames.length+'</button>':'';
        const button=r.pupils.length?'<button type="button" class="cb-report" data-report="'+id+'" aria-expanded="false">'+icon('report')+'Отчёт</button>':'';
        const arrows=sort==='my'?[-1,1].map(n=>'<button type="button" data-move="'+n+'" aria-label="'+(n<0?'Выше':'Ниже')+' — '+esc(r.heading)+'" '+(!visible[i+n]?'disabled':'')+'>'+(n<0?'↑':'↓')+'</button>').join(''):'';
        return '<article class="cb-card" data-card="'+id+'">'+open+((button||topics||arrows)?'<div class="cb-actions">'+button+topics+arrows+'</div>':'')+'</article>';
      }).join('') || '<p class="ex-empty">По этому запросу ничего нет.</p>';
    }
    function recentPanel(){
      return '<h2>Недавно открыты</h2>'+ (recentItems.slice(0,3).map(r=>'<a class="cb-recent" href="'+esc(href(r.id))+'">'+icon(r.deck?'boards':'panel')+esc(r.heading)+'</a>').join('') || '<p class="ex-empty">Здесь появятся доски после открытия.</p>');
    }
    function reportPanel(r){
      return '<header><h2>Последние уроки</h2><button type="button" data-close-panel aria-label="Закрыть отчёт">×</button></header><small>'+esc(r.heading)+'</small>'+
        (r.historyRows.slice(0,6).map(row=>'<section class="cb-record"><time>'+esc(new Date(row.startedAt).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}))+'</time>'+
          (r.pupils.length>1?'<small>'+esc(people.get(row.studentId)?.name)+'</small>':'')+
          '<strong>'+esc((row.topics||[]).map(topicName).filter(Boolean).join(', '))+'</strong>'+
          (row.note?'<p>'+esc(row.note)+'</p>':'')+(row.rating?'<small>Оценка '+esc(row.rating)+' / '+esc(row.ratingScale||5)+'</small>':'')+'</section>').join('') || '<p class="ex-empty">Сохранённых отчётов пока нет.</p>');
    }
    function topicsPanel(r){
      return '<header><h2>Все темы</h2><button type="button" data-close-panel aria-label="Закрыть список тем">×</button></header>'+
        '<small>'+esc(r.heading)+'</small><ul class="cb-topic-list">'+r.topicNames.map(name=>'<li>'+esc(name)+'</li>').join('')+'</ul>';
    }
    const narrow=matchMedia('(max-width:920px)');
    const panelButton=(kind,id)=>id?host.querySelector('[data-'+kind+'="'+CSS.escape(id)+'"]'):null;
    function showPanel(id='',type='report',pin=false,force=false){
      const side=host.querySelector('.cb-side');if(!side)return;
      const r=items.get(id);
      const next=(type==='topics'?r?.topicNames.length>2:r?.pupils.length)?id:'';
      const nextKind=next?type:'', nextPinned=!!next && pin;
      if(!force && panelId===next && panelKind===nextKind && pinned===nextPinned)return;
      const restoreClose=document.activeElement?.matches('[data-close-panel]');
      const previousButton=panelButton(panelKind,panelId);
      previousButton?.setAttribute('aria-expanded','false');
      previousButton?.closest('article').removeAttribute('data-active');
      panelId=next;panelKind=nextKind;pinned=nextPinned;
      const button=panelButton(panelKind,panelId);
      button?.setAttribute('aria-expanded','true');
      button?.closest('article').setAttribute('data-active','');
      host.querySelector('.cb-inline')?.remove();
      const content=panelId?(panelKind==='topics'?topicsPanel(r):reportPanel(r)):'';
      side.innerHTML=content && !narrow.matches?content:recentPanel();
      side.scrollTop=0;
      if(content && narrow.matches){
        const grid=host.querySelector('.cb-grid'), cards=[...grid.querySelectorAll('[data-card]')];
        const i=cards.findIndex(c=>c.dataset.card===id);
        const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        if(i>=0)cards[Math.min(cards.length-1,Math.floor(i/cols)*cols+cols-1)]
          .insertAdjacentHTML('afterend','<section class="cb-inline">'+content+'</section>');
      }
      if(restoreClose)(host.querySelector('[data-close-panel]') || previousButton)?.focus({preventScroll:true});
    }
    function draw(scrollTop=0){
      panelId='';panelKind='';pinned=false;
      const folderButton=(key,name,glyph)=>'<button data-folder="'+esc(key)+'"'+chosen(key===folder)+'>'+icon(glyph)+esc(name)+'</button>';
      host.innerHTML='<div class="cb-top"><div>'+Object.entries(kinds).map(([k,name])=>'<button data-kind="'+k+'"'+chosen(k===kind)+'>'+name+(k==='decks'?'<small>Бета</small>':'')+'</button>').join('')+
        '</div><a class="cb-full" href="boards.html">'+icon('external')+'Полное меню досок</a></div>'+
        '<div class="cb-layout"><section class="ex-glass cb-main"><div class="cb-tools"><label>'+icon('search')+'<input type="search" aria-label="Поиск по названию" placeholder="Поиск по названию" value="'+esc(query)+'"></label>'+
        '<label class="cb-sort">'+icon('sort')+'<select aria-label="Сортировка досок">'+Object.entries(sorts).map(([v,n])=>'<option value="'+v+'" '+(sort===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'+
        '<div class="cb-folders">'+folderButton('','Мои доски','panel')+folderButton('@recent','Недавние','clock')+[...folders].map(([v,n])=>folderButton(v,n,'folder')).join('')+'</div>'+
        '<div class="ex-scroll cb-scroll" tabindex="0" role="region" aria-label="Список досок"><div class="cb-grid">'+cards()+'</div></div></section><aside class="ex-glass cb-side">'+recentPanel()+'</aside></div>';
      host.querySelector('.cb-scroll').scrollTop=scrollTop;
    }
    const controller=new AbortController(), options={signal:controller.signal};
    const drafts=new Set();
    function reportsChanged(event){
      const inStorage=event.type==='storage', key=inStorage?event.key:event.detail;
      if(key!==null && (typeof key!=='string' || !key.startsWith('lessonReports:v1:'+owner+':report:')))return;
      if(key){
        // Редактор черновика пишет при каждом вводе. Для обложки меняются
        // только первое снятие сохранённой версии и следующее сохранение.
        let record;
        try{record=JSON.parse(inStorage?event.newValue:localStorage.getItem(key));}catch{}
        if(record && !record.savedAt){
          if(drafts.has(key))return;
          drafts.add(key);
        }else drafts.delete(key);
      }else drafts.clear();
      readReportTopics();
      const focused=document.activeElement?.closest('[data-board],[data-report],[data-topics],[data-move]');
      const card=focused?.closest('[data-card]');
      const restoreInlineClose=document.activeElement?.matches('.cb-inline [data-close-panel]');
      const grid=host.querySelector('.cb-grid');
      grid.innerHTML=cards();
      if(panelId) showPanel(visible.some(r=>r.id===panelId)?panelId:'',panelKind,pinned,true);
      if(restoreInlineClose) host.querySelector('.cb-inline [data-close-panel]')?.focus({preventScroll:true});
      if(card){
        const attr=Object.keys(focused.dataset)[0], value=focused.dataset[attr];
        grid.querySelector('[data-card="'+CSS.escape(card.dataset.card)+'"] [data-'+attr+'="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
      }
    }
    window.addEventListener('lessonreportschange',reportsChanged,options);
    window.addEventListener('storage',reportsChanged,options);
    function closePanel(){
      panelButton(panelKind,panelId)?.focus({preventScroll:true});
      showPanel();
    }
    host.addEventListener('input',e=>{
      if(e.target.type!=='search')return;
      query=e.target.value;
      showPanel();
      host.querySelector('.cb-grid').innerHTML=cards();
      host.querySelector('.cb-scroll').scrollTop=0;
    },options);
    host.addEventListener('change',e=>{if(e.target.matches('select')){sort=e.target.value;store();draw();host.querySelector('select').focus();}},options);
    host.addEventListener('click',e=>{
      const a=e.target.closest('a');
      if(a){history.replaceState({...history.state,boardCatalog:{owner,folder,query}},'');return;}
      const b=e.target.closest('button');if(!b)return;
      const d=b.dataset;
      if(d.kind || 'folder' in d){
        kind=d.kind||kind;folder=d.folder||'';query='';store();draw();
        host.querySelector(d.kind?'[data-kind][aria-pressed=true]':'[data-folder][aria-pressed=true]')?.focus({preventScroll:true});
      }else if(d.report || d.topics){
        const type=d.topics?'topics':'report', id=d[type];
        if(pinned && panelId===id && panelKind===type)closePanel();
        else{
          showPanel(id,type,true);
          if(type==='topics')host.querySelector('[data-close-panel]')?.focus();
        }
      }else if('closePanel' in d)closePanel();
      else if(d.move){
        const id=b.closest('[data-card]').dataset.card;
        const neighbor=visible[visible.findIndex(r=>r.id===id)+Number(d.move)];if(!neighbor)return;
        const oldPositions=new Map(order.map((id,i)=>[id,i]));
        order=[...items.values()].sort((a,b)=>(oldPositions.get(a.id)??Infinity)-(oldPositions.get(b.id)??Infinity)||
          (a.position??Infinity)-(b.position??Infinity)||collator.compare(a.heading,b.heading)).map(r=>r.id);
        const i=order.indexOf(id),j=order.indexOf(neighbor.id);[order[i],order[j]]=[order[j],order[i]];
        store();draw(host.querySelector('.cb-scroll').scrollTop);host.querySelector('[data-card="'+CSS.escape(id)+'"] a').focus({preventScroll:true});
      }
    },options);
    function hover(e){
      if(pinned || narrow.matches || e.pointerType==='touch')return;
      const card=e.target.closest('[data-card]');if(!card||card.contains(e.relatedTarget))return;
      showPanel(card.dataset.card);
    }
    host.addEventListener('pointerover',hover,options);host.addEventListener('focusin',hover,options);
    host.addEventListener('pointerleave',()=>{if(!pinned)showPanel();},options);
    host.addEventListener('keydown',e=>{if(e.key==='Escape' && panelId)closePanel();},options);
    function reflow(){
      if(!panelId)return;
      showPanel(panelId,panelKind,pinned,true);
      if(panelKind==='topics' && document.activeElement?.matches('[data-close-panel]')){
        document.activeElement.scrollIntoView({block:'nearest'});
      }
    }
    window.addEventListener('resize',reflow,options);
    draw();
    return ()=>controller.abort();
  }
  window.CabinetBoardCatalog={load,mount};
})();
