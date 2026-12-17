import {contracts} from './action-contracts.js?v=80';
import {reviewAuthorCards} from './agent.js';

const sections={
  boards:['Доски','boards.html'], decks:['Презентации','boards.html#decks'],
  trainers:['Тренажёры','index.html'], basket:['Подборка','index.html'],
  works:['Работы и домашние задания','works.html'], notes:['Конспекты','notes.html'],
  schedule:['Расписание','cabinet.html#/schedule'], students:['Ученики','cabinet.html#/students'],
  stats:['Статистика','cabinet.html#/stats'], settings:['Настройки','cabinet.html#/settings']
};
const actions={
  open_section:'открыть раздел по section',
  board_find:'найти личную доску или посмотреть список, target — точное название, если есть',
  deck_list:'показать презентации',
  task_find:'найти тренажёры и типы заданий, query — тема, номер или код ФИПИ',
  task_pick:'подобрать задания ОГЭ по number, count и source; источник по умолчанию fipi',
  board_from_pick:'поместить последний подобранный набор ФИПИ или генератора на доску',
  basket_add:'добавить последнее подобранное или текст в Подборку',
  deck_new:'создать презентацию с title',
  deck_slide:'добавить слайд в презентацию target, title и text; без text — последний подобранный набор',
  work_list:'показать список работ',
  work_new:'собрать домашнюю работу по ссылке из последнего набора или из items с условиями и ключами; student при явном указании получателя',
  notes_list:'показать конспекты, которые агент сохранил под этим аккаунтом',
  notes_new:'сохранить новый конспект с title и text',
  student_find:'найти ученика по student или показать учеников',
  student_new:'создать карточку ученика с именем student и необязательным grade',
  lesson_list:'посмотреть расписание на дату day',
  lesson_new:'запланировать урок для student на day, time, minutes',
  report_list:'показать отчёты по ученику student в этом браузере'
};
const operations=Object.keys(actions);
const string={type:'string'};
const integer={type:'integer'};
const tool={
  // Мост разрешает имя clarify. Операция передаётся в kind и остаётся
  // данными до проверки и подтверждения на стороне Mathh.
  name:'clarify',
  description:'Ответить, уточнить или выбрать команду платформы. '+operations.map(k=>k+' — '+actions[k]).join('; '),
  parameters:{type:'object',additionalProperties:false,required:['kind'],properties:{
    kind:{...string,enum:['question','answer','unavailable',...operations]},
    text:{...string,description:'Текст ответа или содержимое слайда, конспекта, подборки.'},
    section:{...string,enum:Object.keys(sections)},target:string,title:string,query:string,student:string,
    day:{...string,description:'Дата YYYY-MM-DD. Используй сегодняшнюю дату из контекста.'},
    time:{...string,description:'Местное время преподавателя в формате ЧЧ:ММ.'},minutes:integer,
    grade:integer,number:integer,count:integer,source:{...string,enum:['fipi','generator']},
    items:{type:'array',minItems:1,maxItems:20,items:{type:'object',additionalProperties:false,
      required:['prompt','answer'],properties:{prompt:string,answer:string}}}
  }}
};
const guide=' В Mathh доступны команды всей платформы через clarify (kind определяет действие). Для карточек на доске используй author_cards, для переноса готового набора из банка — board_from_pick. Для презентации, работы, конспекта и расписания используй соответствующие kind. Если просят продолжить с последним подобранным набором, оставь items пустым, используя данные Mathh. Подтверждение выводит Mathh. Не сообщай, что команда уже выполнена.';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const norm=value=>String(value||'').trim().replace(/^[«"]|[»"]$/g,'').trim()
  .replace(/\s+/g,' ').toLocaleLowerCase('ru').replace(/ё/g,'е');
const val=(value,label,max=100)=>{
  const text=String(value||'').trim();
  require(text && text.length<=max,'Укажите '+label+' (до '+max+' знаков).');
  return text;
};
const lines=(rows,empty)=>rows.length ? rows.slice(0,20).join('\n') : empty;
const route=(section)=>({message:'Раздел «'+sections[section][0]+'».',href:sections[section][1],
  linkLabel:section==='basket'?'Открыть Подборку':undefined,section});
const titleOf=(row)=>row.blocks?.filter(b=>b.type==='text' || b.type==='formula').map(b=>b.value).join(' ').slice(0,480)
  || row.prompt || row.title || row.name;
const today=()=>{
  const now=new Date();
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
};
const dateOf=value=>{
  const parsed=new Date(value+'T00:00:00Z');
  require(/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(+parsed) && parsed.toISOString().slice(0,10)===value,
    'Укажите дату занятия.');
  return value;
};
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');

async function findStudent(name,session){
  require(norm(name),'Укажите имя ученика.');
  const rows=(await window.CabinetCloud.listStudents()).filter(r=>!r.archived_at && norm(r.name)===norm(name));
  session.guard();
  require(rows.length===1,rows.length?'В кабинете несколько учеников с таким именем. Уточните ученика в кабинете.':'Ученик с таким именем не найден.');
  return rows[0];
}

const loading=new Map();
export async function loadScript(name,api){
  if(window[api])return window[api];
  if(!loading.has(api)){
    loading.set(api,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('../'+name+'.js',import.meta.url);
      script.onload=()=>window[api]?resolve(window[api]):reject(Error('Не загрузился раздел Mathh.'));
      script.onerror=()=>reject(Error('Не загрузился раздел Mathh.'));
      document.head.append(script);
    }).catch(error=>{loading.delete(api);throw error;}));
  }
  return loading.get(api);
}

const sectionsByText=[
  [/дос[ок]/iu,'board'],[/слайд|презентац/iu,'deck'],[/тренаж|задан|фипи|огэ|номер|подбор/iu,'catalog'],
  [/подборк/iu,'basket'],[/работ|домаш/iu,'work'],[/конспект/iu,'notes'],
  [/учен|учащ/iu,'students'],[/заняти|урок|расписан/iu,'schedule'],[/отч[её]т/iu,'reports']
];
export function workspaceTools(thread,target,text='',small=false){
  const plan=thread.mode==='plan';
  const state={today:today(),section:thread.section||'boards',selected:target?.name||null,picked:plan?0:thread.pickedCount||0};
  const notesOnly=/^(?:сохрани(?:ть)?|запиши|записать|создай|создать|добавь)\s+(?:(?:новый|короткий)\s+)?конспект(?:\s|[«":]|$)/iu.test(text) &&
    !/\sи\s+(?:создай|добавь|размести|подбери|запланируй|открой)\s/iu.test(text);
  if(!small && !plan && !notesOnly)return {tool,operations,guide,state};
  const scopes=sectionsByText.filter(([pattern])=>pattern.test(text)).map(([,scope])=>scope);
  const offered=notesOnly?['notes_new']:operations.filter(k=>(!plan || contracts[k].effect!=='write' || k==='notes_new') &&
    (!small || scopes.includes(contracts[k].scope) || k==='open_section'));
  const keys=new Set(['kind','text',...offered.flatMap(k=>contracts[k].fields)]);
  const props=Object.fromEntries(Object.entries(tool.parameters.properties).filter(([k])=>keys.has(k)));
  props.kind={...props.kind,enum:['question','answer','unavailable',...offered]};
  const description='Ответить или уточнить через text. '+offered.map(k=>k+' — '+actions[k]).join('; ');
  return {tool:{...tool,description,parameters:{...tool.parameters,properties:props}},operations:offered,state,plan,small,focused:notesOnly,
    guide:plan?' Режим «План». Разрешены чтение и подбор в памяти. Для конспекта можно подготовить notes_new для предпросмотра. Остальные изменения только опиши как предложение.':
      ' Используй доступные команды. Если нужного действия нет или условия неясны, уточни запрос.'};
}

export async function platformAction(args,env) {
  const {kind}=args;
  const {session,workspace,thread,choose,progress}=env;
  await session.check();
  if(kind==='open_section'){
    require(Object.hasOwn(sections,args.section),'Укажите раздел Mathh.');
    return route(args.section);
  }
  if(kind==='board_find' || kind==='deck_list'){
    const type=kind==='board_find'?'board':'deck';
    if(args.target && type==='board')return {message:'Выбрана доска.',target:await choose(type,args.target),section:'boards'};
    const w=await workspace();
    await Promise.all([w.refresh,w.schedule()]);
    return {...route(type==='board'?'boards':'decks'),message:lines(
      w.list().filter(r=>r.kind===type).map(r=>r.name+' · '+r.label),'В списке пока пусто.')};
  }
  if(kind==='task_find' || kind==='task_pick'){
    const w=await workspace();
    const isPick=kind==='task_pick';
    const count=args.count??5;
    require(Number.isInteger(count) && count>=1 && count<=20,'Укажите от 1 до 20 заданий.');
    require(!isPick || Number.isInteger(args.number),'Укажите номер задания ОГЭ по математике.');
    let result;
    if(isPick && env.edit){
      const {rows,index}=env.edit;
      require(await env.picked()===rows,'Подборка изменилась.');
      result=rows.slice(0,count);
      if(index!==null){
        const [other]=await w.catalog('',1,args.number,'fipi',{exclude:structuredClone(rows)});
        require(other && !rows.some(r=>r.id===other.id || JSON.stringify(r.blocks)===JSON.stringify(other.blocks)),
          'Другого задания не нашлось. Состав сохранён.');
        result[index]=other;
      }
    }else result=await w.catalog(isPick?'':val(args.query,'тему или номер'),count,isPick?args.number:0,args.source||'fipi');
    session.guard();
    if(isPick){
      require(result.length===count && new Set(result.map(r=>r.id)).size===count &&
        result.every(r=>r.id && r.blocks?.length && r.answer!=null && (args.source==='generator' ||
          r.id==='oge'+args.number+'-'+r.fipi && /^ФИПИ\s/u.test(r.source))),
        'Состав подбора не подтверждён. Уточните источник, номер и количество.');
      await env.setPicked(structuredClone(result));
      return {selection:result,message:'Подобрано заданий · '+result.length+'\n'+result.map((r,i)=>(i+1)+'. '+titleOf(r)).join('\n'),
        section:'trainers'};
    }
    return {message:lines(result.map(r=>r.title+' · '+r.name),'Подходящих тренажёров не нашлось.'),
      links:result.filter(r=>/^[\w-]+\.html(?:#[\w-]+)?$/.test(r.href)).slice(0,10).map(r=>({href:r.href,label:r.title})),
      section:'trainers'};
  }
  if(kind==='board_from_pick'){
    const rows=await env.picked();
    require(rows?.length,'Сначала подберите задания из банка или генератора.');
    const w=await workspace();
    const target=await choose('board',args.target);
    const watch=await w.inspect(target);
    watch.ids=rows.map(row=>row.id);
    return w.prepareBoard(thread.id,target,{name:'picked_cards',args:{cards:rows,title:args.title||'Подобранные задания'}},'',progress,session.guard,watch);
  }
  if(kind==='basket_add'){
    const rows=args.text?[val(args.text,'текст задания',5000)]:(await env.picked())?.map(titleOf);
    require(rows?.length,'Сначала подберите задания или дайте текст для Подборки.');
    const basket=await loadScript('basket-core','Basket');
    return {summary:'Добавить в Подборку · '+rows.length+'\n'+rows.join('\n'),async apply(){
      await session.check();
      const items=rows.map(text=>basket.add({title:'Задание',text}));
      require(items.every(item=>basket.all().some(saved=>saved.id===item.id)),'Браузер не подтвердил сохранение в Подборке.');
      const badge=document.getElementById('basketBadge');
      if(badge)badge.textContent=basket.count();
      return {...route('basket'),message:'Добавлено в Подборку · '+items.length};
    }};
  }
  if(kind==='deck_new' || kind==='deck_slide'){
    const w=await workspace();
    const target=kind==='deck_slide'?await choose('deck',args.target):null;
    const title=args.title==null && target?'Задания':val(args.title,'название');
    const text=args.text?val(args.text,'содержимое слайда',3500):'';
    const rows=((!text && await env.picked())||[]).map(r=>({prompt:titleOf(r)}));
    return w.deckAction(target,{kind,title,text},rows,session.guard);
  }
  if(kind==='work_list' || kind==='work_new'){
    const works=await loadScript('works-cloud','WorksCloud');
    await session.check();
    if(kind==='work_list'){
      const rows=await works.listWorks();
      session.guard();
      return {...route('works'),message:lines(rows.map(r=>r.title+(r.closed?' · закрыта':'')),'Сохранённых работ пока нет.')};
    }
    const title=val(args.title||'Домашняя работа','название работы');
    const recipient=args.student?await findStudent(args.student,session):null;
    const rows=args.items?.length?args.items.map(r=>({
      prompt:val(r.prompt,'условие задания',1600),answer:val(r.answer,'короткий ответ',120)
    })):await env.picked();
    require(rows?.length,'Подберите задания или укажите условия и ключи.');
    if(args.items?.length){
      progress('Сверяю ключи домашней работы…');
      const remaining=rows.slice();
      while(remaining.length){
        const batch=[remaining.shift()];
        while(remaining.length && JSON.stringify([...batch,remaining[0]].map(r=>r.prompt)).length<=4500)
          batch.push(remaining.shift());
        const verdicts=await reviewAuthorCards(session,batch.map(r=>r.prompt));
        session.guard();
        batch.forEach((row,i)=>{
          const {issue,answer}=verdicts[i];
          require(!issue && answer,'Уточните условие «'+row.prompt+'»'+(issue?' · '+issue:'.'));
          row.reviewedAnswer=answer;
        });
      }
    }
    progress('Готовлю карточки работы…');
    const shots=await (await workspace()).workImages(rows,session.guard);
    const creationId=crypto.randomUUID();
    return {summary:'Домашняя работа «'+title+'» · '+rows.length+(recipient?' · для '+recipient.name:'')+
      '\n'+rows.map(titleOf).join('\n'),async apply(){
      await session.check();
      if(recipient)require((await findStudent(recipient.name,session)).id===recipient.id,
        'Ученик изменился. Запросите новый предпросмотр.');
      const blocks=[];
      for(const shot of shots){
        const blob=await (await fetch(shot.src)).blob();
        session.guard();
        const url=await works.uploadImage(blob);
        session.guard();
        blocks.push({id:crypto.randomUUID(),type:'task',task:shot.task,css:shot.css,hot:shot.hot,img:{light:{url},dark:{url}}});
      }
      const result=await works.saveWork({creationId,title,kind:'hw',
        settings:{feedback:'each',attempts:2,view:'one',viewSwitch:true,
          ...(recipient && {pickFor:[recipient.id]})},variants:[{num:1,blocks}],deleted:[]});
      session.guard();
      require(result.variants[0]?.code,'Сервер не подтвердил ссылку. Проверьте раздел «Работы».');
      return {message:'Создана домашняя работа «'+title+'».',href:works.linkFor(result.variants[0].code),linkLabel:'Открыть работу по ссылке',section:'works'};
    }};
  }
  if(kind==='notes_list' || kind==='notes_new'){
    const notes=await loadScript('notes-store','NotesStore');
    session.guard();
    if(kind==='notes_list'){
      const rows=(await notes.listSessions()).filter(r=>r.owner===session.user && r.pageIds?.length);
      session.guard();
      return {...route('notes'),message:lines(rows.map(r=>r.name),'Конспектов этого аккаунта из агента пока нет.')};
    }
    const title=val(args.title,'название конспекта');
    const text=val(args.text,'текст конспекта',5000);
    const wrapped=text.split('\n').flatMap(line=>line.match(/.{1,76}(?:\s|$)|.{1,76}/g)||['']);
    const id=notes.uid(),now=Date.now();
    const href='notes.html?s='+encodeURIComponent(id);
    const pages=[];
    for(let i=0;i<wrapped.length;i+=23)pages.push({
      id:notes.uid(),v:1,result:'blank',trainerTitle:title,proto:'',objects:[{
        type:'text',id:notes.uid(),points:[{x:82,y:85}],boxW:notes.PAGE_W-164,color:'--pencil',
        fontSize:31,content:wrapped.slice(i,i+23).join('\n')
      }]
    });
    let started=false;
    const reconcile=async()=>{
      // Читаем только ID этого предпросмотра. Повторный вызов не дописывает страницы.
      (session.readGuard||session.guard)();
      const saved=await notes.getSession(id);
      const rows=saved?.owner===session.user?await notes.getPages(id):[];
      (session.readGuard||session.guard)();
      const matches=rows.filter(row=>pages.some(page=>page.id===row.id && row.sessionId===id &&
        row.trainerTitle===title && JSON.stringify(row.objects)===JSON.stringify(page.objects)));
      if(saved?.name===title && matches.length===pages.length && rows.length===pages.length &&
        saved.pageIds?.length===pages.length && pages.every((page,i)=>saved.pageIds[i]===page.id))
        return {result:{message:'Сохранён конспект «'+title+'». Проверено страниц · '+matches.length+'.',href,section:'notes'}};
      return {partial:matches.length>0,href:saved?.owner===session.user?href:'notes.html',
        message:'Подтверждено страниц · '+matches.length+' из '+pages.length+'. Откройте конспекты и проверьте результат.'};
    };
    return {summary:'Конспект «'+title+'»\n'+text,href,started:()=>started,reconcile,async apply(){
      await session.check();
      const existing=await notes.getSession(id);
      session.guard();
      require(!started && !existing,'Конспект уже записывался. Проверьте раздел «Конспекты».');
      started=true;
      await notes.putSession({id,owner:session.user,name:title,createdAt:now,updatedAt:now,endedAt:now,pageIds:[]});
      for(const page of pages){
        session.guard();
        await notes.addPage(id,{...page});
      }
      const state=await reconcile();
      require(state.result,state.message);
      return state.result;
    }};
  }
  return cabinetAction(args,session);
}

async function cabinetAction(args,session){
  const c=window.CabinetCloud;
  const {kind}=args;
  const student=norm(args.student);
  require(c,'Кабинет недоступен.');
  if(kind==='student_new'){
    const name=val(args.student,'имя ученика');
    const grade=args.grade;
    require(grade==null || Number.isInteger(grade) && grade>=1 && grade<=11,'Укажите класс от 1 до 11.');
    return {summary:'Создать карточку ученика «'+name+'»'+(grade?' · '+grade+' класс':''),async apply(){
      await session.check();
      const current=await c.listStudents();
      session.guard();
      require(!current.some(r=>norm(r.name)===norm(name)),'Ученик с таким именем уже есть в кабинете.');
      const row=await c.addStudent({name,...(grade && {grade:String(grade)})});
      session.guard();
      return {message:'Создана карточка «'+row.name+'».',href:sections.students[1]+'/'+encodeURIComponent(row.id),section:'students'};
    }};
  }
  const exact=()=>findStudent(args.student,session);
  if(kind==='student_find'){
    const rows=(await c.listStudents()).filter(r=>!r.archived_at && norm(r.name).includes(student));
    session.guard();
    return {...route('students'),message:lines(rows.map(r=>r.name+(r.grade?' · '+r.grade+' класс':'')),'Ученики не найдены.'),
      links:rows.slice(0,10).map(r=>({href:sections.students[1]+'/'+encodeURIComponent(r.id),label:r.name}))};
  }
  if(kind==='report_list'){
    const person=await exact();
    const reports=await loadScript('lesson-reports','LessonReports');
    session.guard();
    const rows=reports.savedByStudent(session.user).get(person.id)||[];
    return {message:lines(rows.map(r=>new Date(r.startedAt).toLocaleDateString('ru-RU')+' · '+(r.topics||[]).map(t=>t.title||t).join(', ')),
      'На этом устройстве нет сохранённых отчётов об уроках ученика «'+person.name+'».'),
      href:sections.students[1]+'/'+encodeURIComponent(person.id),section:'students'};
  }
  require(kind==='lesson_list' || kind==='lesson_new','Команда кабинета недоступна.');
  const schedule=await loadScript('schedule-cloud','ScheduleCloud');
  const day=dateOf(kind==='lesson_list'?(args.day||today()):args.day);
  await session.check();
  if(kind==='lesson_list'){
    const rows=await schedule.listRange(day,day);
    session.guard();
    return {...route('schedule'),message:day+'\n'+lines(rows.map(r=>(r.start_min==null?'Без времени':clock(r.start_min))+
      ' · '+(r.title||'Занятие')),'Запланированных занятий нет.')};
  }
  const person=await exact();
  require(/^([01]\d|2[0-3]):[0-5]\d$/.test(args.time),'Укажите время занятия.');
  const [hours,minutes]=args.time.split(':').map(Number),start=hours*60+minutes;
  const duration=args.minutes??person.dur_min??60;
  require(Number.isInteger(duration) && duration>=5 && duration<=720 && start+duration<=1440,'Проверьте длительность занятия.');
  return {summary:'Урок · '+person.name+'\n'+day+' · '+args.time+' · '+duration+' мин',async apply(){
    await session.check();
    const [fresh,rows]=await Promise.all([exact(),schedule.listRange(day,day)]);
    session.guard();
    require(fresh.id===person.id && !rows.some(r=>r.start_min===start && r.people.some(p=>p.student_id===person.id)),
      'Ученик изменился или в это время уже есть его занятие.');
    await schedule.addLesson({day,start_min:start,dur_min:duration,title:person.name,format:'single'},[{student_id:person.id}]);
    session.guard();
    return {...route('schedule'),message:'Урок для «'+person.name+'» запланирован на '+day+' в '+args.time+'.'};
  }};
}
