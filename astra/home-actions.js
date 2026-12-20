import {contracts} from './action-contracts.js?v=stage2';
import {reviewAuthorCards} from './agent.js';
import {scheduleAction} from './schedule-actions.js';
import {workResults,issueWork,replaceWorkTask} from './work-results.js';
import {assignmentPlan,assignmentDeadline,assignmentWorkSource} from '../work-assignment.js';

const sections={
  boards:['Доски','boards.html'], decks:['Презентации','boards.html#decks'],
  trainers:['Тренажёры','index.html'], basket:['Подборка','index.html'],
  works:['Работы и домашние задания','works.html'], notes:['Конспекты','notes.html'],
  schedule:['Расписание','cabinet.html#/schedule'], students:['Ученики','cabinet.html#/students'],
  stats:['Статистика','cabinet.html#/stats'], settings:['Настройки','cabinet.html#/settings']
};
const actions={
  open_section:'открыть раздел по section',
  section_list:'показать доступные разделы Mathh',
  board_find:'найти личную доску или посмотреть список, target — точное название, если есть',
  board_read:'прочитать первые объекты выделения или текущего листа личной доски, target — точное название при наличии',
  board_object:'прочитать объект открытой локальной доски по точному ID object',
  board_space:'проверить свободное место под width × height на открытой локальной доске, page — номер листа',
  board_select:'выделить объекты локальной доски по массиву точных ID ids',
  board_move:'сдвинуть текущее выделение на dx по горизонтали и dy по вертикали',
  board_resize:'изменить размер выделения, scale — коэффициент (1.25 увеличивает на 25%)',
  board_edit:'заменить текст одной выделенной записи на text',
  board_align:'выровнять выделенные объекты по краю edge',
  board_group:'объединить выделенные объекты в группу',
  board_ungroup:'разгруппировать выделенные объекты',
  board_replace:'заменить одно задание тем же типом по точному ID объекта object',
  board_text:'добавить запись text на открытую локальную доску',
  board_formula:'добавить на открытую локальную доску формулу formula в LaTeX',
  board_graph:'добавить на открытую локальную доску график y=ax²+bx+c по a, b, c',
  board_table:'добавить на открытую локальную доску таблицу matrix, строки как массивы ячеек',
  board_undo:'отменить последнюю проверенную правку этого диалога на текущей локальной доске',
  deck_list:'показать презентации',
  deck_read:'прочитать один слайд личной презентации target, номер слайда page (начиная с 1)',
  task_find:'найти тренажёры и типы заданий, query — тема, номер или код ФИПИ',
  task_pick:'подобрать задания ОГЭ по number, count и source; источник по умолчанию fipi',
  task_check:'проверить предложенный ответ value по ключу точного кода ФИПИ code',
  task_exact:'прочитать условие и проверяемый ключ оригинала по коду ФИПИ code',
  task_similar:'подобрать count заданий того же типа, что ФИПИ code. source=fipi для других оригиналов или generator для новых чисел',
  math_equivalent:'точно сравнить дроби или одночлены из text и value. Для многочленов, уравнений и решений этот способ не подходит',
  math_linear_step:'сверить равносильность шага уравнения: text до шага, value после, линейная запись с целыми коэффициентами без скобок',
  board_from_pick:'поместить последний подобранный набор ФИПИ или генератора на доску',
  basket_add:'добавить последнее подобранное или текст в Подборку',
  deck_new:'создать презентацию с title',
  deck_slide:'добавить слайд в презентацию target, title и text; без text — последний подобранный набор',
  deck_move:'переставить слайд page на позицию position в презентации target, оба номера с 1',
  deck_from_notes:'создать личную презентацию title из страниц текстового конспекта target',
  deck_to_board:'скопировать слайды текстовой презентации target на отдельные листы новой личной доски title',
  work_list:'показать список работ',
  work_read:'прочитать состав сохранённой работы target по точному названию или ID',
  work_results:'показать результаты попыток работы target по точному названию или ID',
  work_print:'подготовить ссылку на штатное окно печати или PDF работы target',
  work_assign:'назначить выбранную домашнюю работу target одному ученику student до day YYYY-MM-DD и time ЧЧ:ММ. page — номер варианта работы. При просьбе о последнем черновике по уроку укажи target=последний',
  work_mark_issued:'отметить сохранённую работу target выданной в журнале student, только при прямой просьбе. Ссылку не отправляет',
  work_replace:'заменить задание position варианта page в закрытой работе target заданием ФИПИ code, если нет попыток',
  work_new:'собрать домашнюю работу по ссылке из последнего набора или из items с условиями и ключами; student при явном указании получателя',
  notes_list:'показать конспекты, которые агент сохранил под этим аккаунтом',
  notes_read:'прочитать страницу личного конспекта target по точному названию или ID, page (начиная с 1)',
  notes_new:'сохранить новый конспект с title и text',
  notes_append:'добавить страницу с текстом text в личный конспект target',
  student_find:'найти ученика по student или показать учеников',
  student_read:'прочитать карточку активного ученика по точному имени student',
  group_list:'показать пары и группы кабинета. Для состава одной группы укажи её точное название target',
  student_new:'создать карточку ученика с именем student и необязательным grade',
  lesson_list:'посмотреть расписание на дату day или с day по end включительно (до 31 дня)',
  lesson_free:'найти свободное время на дату day с time до until; minutes — минимальная длительность окна',
  lesson_next:'показать ближайшее занятие с даты day, student — только если указан ученик',
  lesson_templates:'показать шаблоны недели и основной шаблон',
  lesson_move:'перенести запланированное занятие student с day и time на end и until. whole=true только при переносе всех участников',
  lesson_cancel:'отметить запланированное занятие student на day и time отменённым для этого ученика',
  lesson_repeat:'создать еженедельные занятия для student с day в time, repetitions — число занятий в серии, minutes — длительность',
  lesson_new:'запланировать урок для student на day, time, minutes',
  report_list:'показать отчёты по ученику student в этом браузере',
  student_progress:'сверить динамику событий ученика student с day по end с разбивкой по неделям',
  student_report_draft:'подготовить текст черновика для родителей ученика student по событиям с day по end. Никому не отправляет'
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
    end:{...string,description:'Последняя дата диапазона или новая дата при переносе. YYYY-MM-DD.'},
    time:{...string,description:'Местное время преподавателя в формате ЧЧ:ММ.'},until:string,minutes:integer,
    repetitions:{type:'integer',minimum:2,maximum:20},whole:{type:'boolean'},
    grade:integer,number:integer,count:integer,source:{...string,enum:['fipi','generator']},
    page:{type:'integer',minimum:1},position:{type:'integer',minimum:1},code:string,value:string,
    object:string,ids:{type:'array',maxItems:50,items:string},
    dx:{type:'number'},dy:{type:'number'},a:{type:'number'},b:{type:'number'},c:{type:'number'},
    width:{type:'number'},height:{type:'number'},formula:string,edge:{...string,enum:['left','right','top','bottom','center']},
    scale:{type:'number'},matrix:{type:'array',minItems:1,maxItems:50,items:{type:'array',minItems:1,maxItems:20,items:string}},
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
function exactMatch(rows,target,label){
  const found=rows.find(row=>row.id===target);
  if(found)return found;
  const matches=rows.filter(row=>norm(row.title||row.name)===norm(target));
  require(matches.length===1,matches.length?'Есть несколько совпадений. Укажите ID.':label+' не найден.');
  return matches[0];
}
function pageIndex(page,count){
  const n=page??1;
  require(Number.isInteger(n) && n>=1 && n<=count,'Укажите номер от 1 до '+count+'.');
  return n-1;
}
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
const occupied=row=>row.start_min!=null && (row.is_event ||
  row.people.some(p=>!['skip','move'].includes(p.status)));
function minutesOf(value){
  require(/^([01]\d|2[0-3]):[0-5]\d$/.test(value),'Укажите время в формате ЧЧ:ММ.');
  const [hours,minutes]=value.split(':').map(Number);
  return hours*60+minutes;
}
function notePages(notes,title,text){
  const wrapped=text.split('\n').flatMap(line=>line.match(/.{1,76}(?:\s|$)|.{1,76}/g)||['']);
  const pages=[];
  for(let i=0;i<wrapped.length;i+=23)pages.push({
    id:notes.uid(),v:1,result:'blank',trainerTitle:title,proto:'',objects:[{
      type:'text',id:notes.uid(),points:[{x:82,y:85}],boxW:notes.PAGE_W-164,color:'--pencil',
      fontSize:31,content:wrapped.slice(i,i+23).join('\n')
    }]
  });
  return pages;
}
const stable=value=>JSON.stringify(value,(_,v)=>v && typeof v==='object' && !Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);

async function findStudent(name,session){
  require(norm(name),'Укажите имя ученика.');
  const rows=(await window.CabinetCloud.listStudents()).filter(r=>!r.archived_at && (r.id===name || norm(r.name)===norm(name)));
  session.guard();
  require(rows.length===1,rows.length?'В кабинете несколько учеников с таким именем. Уточните ученика в кабинете.':'Ученик с таким именем не найден.');
  return rows[0];
}

async function prepareHomeworkAssignment(works,args,session,request){
  require(/назнач(?:ь|ить|ьте)|выдай[а-яё]*/iu.test(request) && !/не\s+(?:назнач|выда)/iu.test(request),
    'Попросите назначить домашнюю конкретному ученику и укажите срок.');
  const person=await findStudent(args.student,session);
  const due=assignmentDeadline(args.day+'T'+args.time);
  const target=val(args.target,'название или ID домашней');
  const guard=()=>session.guard(), readGuard=()=> (session.readGuard||session.guard)();
  const check=async()=>{
    await session.check();
    const current=await findStudent(args.student,session);
    require(current.id===person.id && current.updated_at===person.updated_at,'Карточка ученика изменилась. Запросите новый предпросмотр.');
  };
  if(/черновик/iu.test(request)){
    const hw=await loadScript('lesson-homework','LessonHomework','stage2');
    const rows=hw.lessons(session.user).filter(r=>r.studentId===person.id);
    const getDraft=report=>{
      const key=session.user+':'+encodeURIComponent(hw.lessonId(report));
      return hw.draft(key);
    };
    const all=await Promise.all(rows.slice(0,30).map(async r=>({report:r,value:await getDraft(r)})));
    guard();
    const drafts=all.filter(x=>x.value?.editor && x.value.creationId && !x.value.workId);
    const matched=norm(target)==='последний' && /последн/iu.test(request)
      ?drafts.slice(0,1):drafts.filter(x=>norm(x.value.editor.title)===norm(target) || x.value.creationId===target);
    require(matched.length===1,matched.length?'Есть два черновика с этим названием. Укажите его ID.':'Черновик этого ученика не найден в браузере.');
    const {value,report}=matched[0], e=value.editor;
    const v=e.variants.find(x=>x.num===(args.page??1));
    require(v?.blocks.length && !v.blocks.some(b=>b.type==='lesson-slot' && !b.optional || b._up || b._gen),
      'Откройте черновик и завершите подготовку заданий перед назначением.');
    const blocks=v.blocks.filter(b=>b.type!=='lesson-slot').map(b=>Object.fromEntries(Object.entries(b).filter(([k])=>!k.startsWith('_'))));
    const source={type:'draft',id:value.creationId,version:value.version,title:e.title.trim(),settings:e.settings,blocks};
    return assignmentPlan({works,person,source,title:source.title,blocks,due,guard,readGuard,async check(){
      await check();
      const fresh=await getDraft(report);
      require(!fresh?.workId && fresh?.version===value.version && fresh?.creationId===value.creationId,
        'Черновик изменился. Запросите новый предпросмотр.');
    }});
  }
  const ref=exactMatch((await works.listWorks()).filter(row=>!row.settings?.personalAssignment),target,'Домашняя работа');
  const row=await works.getWork(ref.id);
  guard();
  const variants=row?.work_variants||[];
  require(variants.length===1 || Number.isInteger(args.page),'Укажите номер варианта домашней.');
  const v=variants.find(x=>x.num===(args.page??variants[0]?.num));
  return assignmentPlan({works,person,source:assignmentWorkSource(row,v),title:row.title,blocks:v.blocks,due,check,guard,readGuard});
}

const loading=new Map();
export async function loadScript(name,api,version=''){
  if(window[api])return window[api];
  if(!loading.has(api)){
    loading.set(api,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('../'+name+'.js'+(version?'?v='+encodeURIComponent(version):''),import.meta.url);
      script.onload=()=>window[api]?resolve(window[api]):reject(Error('Не загрузился раздел Mathh.'));
      script.onerror=()=>reject(Error('Не загрузился раздел Mathh.'));
      document.head.append(script);
    }).catch(error=>{loading.delete(api);throw error;}));
  }
  return loading.get(api);
}

const sectionsByText=[
  [/дос[ок]/iu,'board'],[/слайд|презентац/iu,'deck'],[/тренаж|задан|фипи|огэ|номер|подбор|дроб|выражен|одночл|уравнен/iu,'catalog'],
  [/подборк/iu,'basket'],[/работ|домаш/iu,'work'],[/конспект/iu,'notes'],
  [/учен|учащ|групп|пар[уы]/iu,'students'],[/заняти|урок|расписан|шаблон[а-яё]*\s+недел/iu,'schedule'],
  [/отч[её]т|динам|успеваем|попытк|родител/iu,'reports']
];
export function workspaceTools(thread,target,text='',small=false){
  const plan=thread.mode==='plan';
  const state={today:today(),section:thread.section||'boards',selected:target?.name||null,picked:plan?0:thread.pickedCount||0};
  const notesOnly=/^(?:сохрани(?:ть)?|запиши|записать|создай|создать|добавь)\s+(?:(?:новый|короткий)\s+)?конспект(?:\s|[«":]|$)/iu.test(text) &&
    !/\sи\s+(?:создай|добавь|размести|подбери|запланируй|открой)\s/iu.test(text);
  if(!small && !plan && !notesOnly)return {tool,operations,guide,state};
  const scopes=sectionsByText.filter(([pattern])=>pattern.test(text)).map(([,scope])=>scope);
  const offered=notesOnly?['notes_new']:operations.filter(k=>(!plan || contracts[k].effect!=='write' || k==='notes_new') &&
    (!small || scopes.includes(contracts[k].scope) || contracts[k].scope==='navigation'));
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
  if(kind==='section_list')return {message:'Разделы Mathh',links:Object.keys(sections).map(section=>({
    href:sections[section][1],label:sections[section][0]
  }))};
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
  if(kind==='board_read' || kind==='deck_read'){
    const type=kind==='board_read'?'board':'deck';
    const target=await choose(type,args.target);
    const w=(type==='board' && await env.boardWorkspace?.(target)) || await workspace();
    const excerpt=await w.readMaterial(target,args.page,session.guard);
    return {...excerpt,section:type==='board'?'boards':'decks'};
  }
  if(['board_object','board_space','board_select','board_move','board_edit','board_align','board_group',
    'board_ungroup','board_replace','board_text','board_formula','board_graph','board_resize','board_table','board_undo'].includes(kind)){
    const target=await choose('board',args.target);
    // Для уже открытой доски редактируем видимый экземпляр. У фоновой
    // вкладки может быть более ранняя версия тех же объектов.
    const w=await env.boardWorkspace?.(target) || await workspace();
    return w.objectAction(thread.id,target,args,session.guard);
  }
  if(['task_check','task_exact','task_similar'].includes(kind)){
    const code=val(args.code,'код ФИПИ',6).toUpperCase();
    require(/^[A-F0-9]{6}$/.test(code),'Укажите шестизначный код ФИПИ.');
    const w=await workspace();
    if(kind==='task_check')return w.checkTask(code,val(args.value,'ответ',200),session.guard);
    if(kind==='task_exact')return w.readTask(code,session.guard);
    require(Number.isInteger(args.count) && args.count>=1 && args.count<=20,'Укажите от 1 до 20 заданий.');
    const rows=await w.similarTasks(code,args.count,args.source||'fipi',session.guard);
    session.guard();
    await env.setPicked(rows);
    const number=Number(/^oge(\d+)$/.exec(rows[0]?.catalogue?.page || rows[0]?.generated?.page || '')?.[1])||null;
    return {selection:rows,number,message:'Подобрано заданий · '+rows.length+'\n'+rows.map((card,i)=>
      (i+1)+'. '+titleOf(card)).join('\n'),section:'trainers'};
  }
  if(kind==='math_equivalent'){
    // Если преподаватель написал оба одночлена в явном виде, берём их из
    // реплики. Модель выбирает инструмент и не меняет запись сравнения.
    const written=env.request?.match(/(?:одночл[а-яё]*|выражени[а-яё]*)\s+([^\n?]+?)\s+и\s+([^\n?]+?)(?:[.!?](?=\s|$)|$)/iu);
    const a=val(written?.[1]||args.text,'первое выражение',256);
    const b=val(written?.[2]||args.value,'второе выражение',256);
    const math=await loadScript('mathh-monomial','MathhMonomial','stage2');
    session.guard();
    const result=math.check(a,b);
    return {message:result===null?'Нужна проверка преподавателем. Штатная точная проверка распознаёт дроби и одночлены.':
      result?'Выражения равны. Дробные коэффициенты и степени сверены точно.':
        'Выражения различаются. Дробные коэффициенты и степени сверены точно.'};
  }
  if(kind==='math_linear_step'){
    const a=val(args.text,'уравнение до шага',240),b=val(args.value,'уравнение после шага',240);
    const {sameLinearStep}=await import('./equations.js?v=stage2');
    session.guard();
    const result=sameLinearStep(a,b);
    return {message:result===null?'Нужна проверка преподавателем. Поддерживаются линейные уравнения с целыми коэффициентами без скобок.':
      result?'Уравнения равносильны. Множества решений совпадают.':'Уравнения имеют разные множества решений.'};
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
    const links=result.filter(r=>/^[\w-]+\.html(?:\?n=\d+)?(?:#[\w-]+)?$/.test(r.href))
      .sort((a,b)=>Number(a.href.includes('?'))-Number(b.href.includes('?')));
    return {message:lines(result.map(r=>r.title+' · '+r.name),'Подходящих тренажёров не нашлось.'),
      links:[...new Map(links.map(r=>[r.href,{href:r.href,label:r.title}])).values()].slice(0,10),
      section:'trainers'};
  }
  if(kind==='deck_from_notes'){
    const notes=await loadScript('notes-store','NotesStore');
    const matches=(await notes.listSessions()).filter(row=>row.owner===session.user && row.pageIds?.length);
    session.guard();
    const row=exactMatch(matches,val(args.target,'название или ID конспекта'),'Конспект');
    const pages=await notes.getPages(row.id);
    const title=val(args.title,'название презентации');
    session.guard();
    require(pages.length===row.pageIds.length && pages.every((page,i)=>page.id===row.pageIds[i] &&
      page.objects?.every(object=>object.type==='text' && object.points?.length)),
      'Конспект содержит объекты, для которых перенос в презентацию не подтверждён.');
    const source={pages,width:notes.PAGE_W,height:notes.PAGE_H,name:row.name,async verify(){
      const current=await notes.getSession(row.id);
      const content=current?.owner===session.user?await notes.getPages(row.id):[];
      session.guard();
      require(current?.owner===session.user && current.updatedAt===row.updatedAt &&
        stable(content)===stable(pages),'Конспект изменился. Запросите новый предпросмотр.');
    }};
    return (await workspace()).deckAction(null,{kind:'deck_new',title,source},[],session.guard);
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
  if(kind==='deck_new' || kind==='deck_slide' || kind==='deck_move' || kind==='deck_to_board'){
    const w=await workspace();
    const target=kind!=='deck_new'?await choose('deck',args.target):null;
    if(kind==='deck_move')return w.deckAction(target,args,[],session.guard);
    if(kind==='deck_to_board')return w.deckAction(target,{kind,title:val(args.title,'название новой доски')},[],session.guard);
    const title=args.title==null && target?'Задания':val(args.title,'название');
    const text=args.text?val(args.text,'содержимое слайда',3500):'';
    const rows=((!text && await env.picked())||[]).map(r=>({prompt:titleOf(r)}));
    return w.deckAction(target,{kind,title,text},rows,session.guard);
  }
  if(['work_list','work_read','work_new','work_results','work_print','work_mark_issued','work_replace','work_assign'].includes(kind)){
    const works=await loadScript('works-cloud','WorksCloud','assignments');
    await session.check();
    if(kind==='work_assign')return prepareHomeworkAssignment(works,args,session,env.request||'');
    if(kind==='work_list'){
      const rows=await works.listWorks();
      session.guard();
      return {...route('works'),message:lines(rows.map(r=>r.title+(r.closed?' · закрыта':'')),'Сохранённых работ пока нет.')};
    }
    if(['work_read','work_results','work_print','work_mark_issued','work_replace'].includes(kind)){
      const target=exactMatch(await works.listWorks(),val(args.target,'название или ID работы'),'Материал');
      session.guard();
      const row=await works.getWork(target.id);
      session.guard();
      require(row?.id===target.id,'Работа недоступна.');
      if(kind==='work_results')return workResults(works,row,session);
      if(kind==='work_print'){
        require(row.work_variants?.some(variant=>variant.blocks.some(block=>['task','card'].includes(block.type))),
          'Для печати нужно хотя бы одно задание.');
        return {message:'Печать работы «'+row.title+'»',href:'works.html#/edit/'+encodeURIComponent(row.id)+'?print=1',
          linkLabel:'Открыть печать / PDF',section:'works'};
      }
      if(kind==='work_replace'){
        const code=val(args.code,'код ФИПИ',6).toUpperCase();
        require(/^[A-F0-9]{6}$/.test(code),'Укажите шестизначный код ФИПИ.');
        const w=await workspace();
        const card=await w.exactTask(code,session.guard);
        return replaceWorkTask({works,row,session,card,page:args.page,position:args.position,
          capture:async value=>(await w.workImages([value],session.guard))[0]});
      }
      if(kind==='work_mark_issued'){
        const student=()=>findStudent(args.student,session);
        const person=await student();
        return issueWork({session,works,row,student,person,request:env.request||''});
      }
      const groups=(row.work_variants||[]).slice().sort((a,b)=>a.num-b.num);
      return {message:row.title+' · '+(row.closed?'Закрыта':'Открыта')+'\n'+lines(groups.map(group=>{
        const tasks=group.blocks.filter(block=>['task','card'].includes(block.type));
        const labels=tasks.slice(0,20).map(block=>block.tkey||block.card||block.name||'Задание');
        return 'Вариант '+group.num+' · заданий: '+tasks.length+(labels.length?' · '+labels.join(', '):'');
      }),'В этой работе пока нет вариантов.'),href:'works.html#/edit/'+encodeURIComponent(row.id),section:'works'};
    }
    // Явное ограничение учителя действует даже при выборе модели в пользу работы по ссылке.
    const request=env.request||'';
    const draftOnly=/только\s+черновик|черновик[а-яё]*\s+(?:(?:отдельн|нов)[а-яё]*\s+)?(?:домаш|работ|дз)/iu.test(request);
    const noLink=/без\s+ссылки|не\s+(?:создава(?:й|ть)|дела(?:й|ть))\s+ссылку|ссылку\s+не\s+(?:создава(?:й|ть)|дела(?:й|ть))/iu.test(request);
    require(!draftOnly && !noLink,
      'Для черновика домашней укажите урок. Команда работы по ссылке здесь не применяется.');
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
    const blocks=[];
    let started=false;
    const pickedFor=recipient?[recipient.id]:[];
    const reconcile=async()=>{
      const read=session.readGuard||session.guard;
      read();
      const saved=await works.getWork(creationId);
      read();
      const [variant,...other]=saved?.work_variants||[];
      if(saved?.id!==creationId || saved.title!==title || saved.kind!=='hw' || other.length ||
        variant?.num!==1 || !variant.code || stable(saved.settings?.pickFor||[])!==stable(pickedFor) ||
        stable(variant.blocks)!==stable(blocks))
        return {message:'Проверьте состав работы в редакторе.',href:'works.html#/edit/'+encodeURIComponent(creationId)};
      return {result:{message:'Создана домашняя работа «'+title+'».',href:works.linkFor(variant.code),
        linkLabel:'Открыть работу по ссылке',section:'works'}};
    };
    return {summary:'Домашняя работа «'+title+'» · '+rows.length+(recipient?' · для '+recipient.name:'')+
      '\n'+rows.map(titleOf).join('\n'),started:()=>started,reconcile,async apply(){
      await session.check();
      if(recipient)require((await findStudent(recipient.name,session)).id===recipient.id,
        'Ученик изменился. Запросите новый предпросмотр.');
      for(const shot of shots){
        const blob=await (await fetch(shot.src)).blob();
        session.guard();
        const url=await works.uploadImage(blob);
        session.guard();
        blocks.push({id:crypto.randomUUID(),type:'task',task:shot.task,css:shot.css,hot:shot.hot,
          ...(shot.tkey && {tkey:shot.tkey}),img:{light:{url},dark:{url}}});
      }
      started=true;
      await works.saveWork({creationId,title,kind:'hw',
        settings:{feedback:'each',attempts:2,view:'one',viewSwitch:true,
          ...(recipient && {pickFor:[recipient.id]})},variants:[{num:1,blocks}],deleted:[]});
      session.guard();
      const state=await reconcile();
      require(state.result,state.message);
      return state.result;
    }};
  }
  if(kind==='notes_list' || kind==='notes_read' || kind==='notes_new' || kind==='notes_append'){
    const notes=await loadScript('notes-store','NotesStore');
    session.guard();
    if(kind==='notes_list' || kind==='notes_read'){
      const rows=(await notes.listSessions()).filter(r=>r.owner===session.user && r.pageIds?.length);
      session.guard();
      if(kind==='notes_read'){
        const row=exactMatch(rows,val(args.target,'название или ID конспекта'),'Конспект');
        const index=pageIndex(args.page,row.pageIds.length);
        const page=await notes.getPage(row.pageIds[index]);
        const fresh=await notes.getSession(row.id);
        session.guard();
        require(page && fresh?.owner===session.user && fresh.pageIds?.[index]===page.id,'Страница изменилась или недоступна.');
        return {message:row.name+' · страница '+(index+1)+' из '+row.pageIds.length+'\n'+lines(
          (page.objects||[]).filter(o=>o.type==='text').map(o=>String(o.content||'').slice(0,240)),
          'На этой странице нет текстовых блоков.'),href:'notes.html?s='+encodeURIComponent(row.id),section:'notes'};
      }
      return {...route('notes'),message:lines(rows.map(r=>r.name),'Конспектов этого аккаунта из агента пока нет.')};
    }
    if(kind==='notes_append'){
      const rows=(await notes.listSessions()).filter(r=>r.owner===session.user);
      session.guard();
      const row=exactMatch(rows,val(args.target,'название или ID конспекта'),'Конспект');
      const text=val(args.text,'текст страницы',1200);
      const pages=notePages(notes,row.name,text);
      require(pages.length===1,'Разбейте текст на отдельные страницы.');
      const [page]=pages,href='notes.html?s='+encodeURIComponent(row.id);
      let started=false;
      const reconcile=async()=>{
        const read=session.readGuard||session.guard;
        read();
        const fresh=await notes.getSession(row.id);
        const saved=fresh?.owner===session.user?await notes.getPage(page.id):null;
        read();
        if(!saved || saved.sessionId!==row.id || !fresh.pageIds?.includes(page.id) ||
          stable(saved.objects)!==stable(page.objects))return {message:'Проверьте страницу в конспекте.',href};
        const index=fresh.pageIds.indexOf(page.id)+1;
        return {result:{message:'Конспект «'+row.name+'» · сверена новая страница '+index+'.',href,section:'notes'}};
      };
      return {summary:'Добавить страницу в «'+row.name+'»\n'+text,started:()=>started,reconcile,async apply(){
        await session.check();
        const fresh=await notes.getSession(row.id);
        session.guard();
        require(fresh?.owner===session.user && fresh.updatedAt===row.updatedAt &&
          stable(fresh.pageIds)===stable(row.pageIds),'Конспект изменился. Запросите новый предпросмотр.');
        started=true;
        await notes.addPage(row.id,page);
        const result=await reconcile();
        require(result.result,result.message);
        return result.result;
      }};
    }
    const title=val(args.title,'название конспекта');
    const text=val(args.text,'текст конспекта',5000);
    const id=notes.uid(),now=Date.now();
    const href='notes.html?s='+encodeURIComponent(id);
    const pages=notePages(notes,title,text);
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
    let started=false;
    return {summary:'Создать карточку ученика «'+name+'»'+(grade?' · '+grade+' класс':''),started:()=>started,async apply(){
      await session.check();
      const current=await c.listStudents();
      session.guard();
      require(!current.some(r=>norm(r.name)===norm(name)),'Ученик с таким именем уже есть в кабинете.');
      started=true;
      const row=await c.addStudent({name,...(grade && {grade:String(grade)})});
      session.guard();
      return {message:'Создана карточка «'+row.name+'».',href:sections.students[1]+'/'+encodeURIComponent(row.id),section:'students'};
    }};
  }
  const exact=()=>findStudent(args.student,session);
  if(kind==='student_read'){
    const person=await exact();
    return {message:[person.name,person.grade && person.grade+' класс',person.exam,
      person.dur_min && 'занятие · '+person.dur_min+' мин'].filter(Boolean).join(' · '),
      href:sections.students[1]+'/'+encodeURIComponent(person.id),section:'students'};
  }
  if(kind==='group_list'){
    const schedule=await loadScript('schedule-cloud','ScheduleCloud','stage2');
    await session.check();
    const [groups,students]=await Promise.all([schedule.listGroups(),c.listStudents()]);
    session.guard();
    const names=new Map(students.filter(row=>!row.archived_at).map(row=>[row.id,row.name]));
    const current=groups.map(group=>({...group,people:group.members.map(id=>names.get(id)).filter(Boolean)}));
    if(!args.target)return {...route('students'),message:lines(current.map(group=>
      group.name+' · участников: '+group.people.length),'В кабинете пока нет групп.')};
    const group=exactMatch(current,val(args.target,'название или ID группы'),'Группа');
    return {...route('students'),message:group.name+'\n'+lines(group.people,'В группе нет активных учеников.')};
  }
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
  if(kind==='student_progress' || kind==='student_report_draft'){
    const person=await exact(),from=dateOf(args.day),to=dateOf(args.end);
    require(from<=to,'Последняя дата должна быть после первой.');
    require(window.StudentMemory?.fetchLog,'Журнал попыток недоступен.');
    const start=new Date(from+'T00:00:00').getTime(),end=new Date(to+'T00:00:00');
    end.setDate(end.getDate()+1);
    const rows=await StudentMemory.fetchLog(person.id,undefined,start);
    session.guard();
    const good=new Set(),difficult=new Set(),weeks=new Map();
    for(const entry of rows){
      const time=Date.parse(entry.at);
      if(!(time>=start && time<+end) || !['ok','bad'].includes(entry.event) || !entry.task_key)continue;
      const day=new Date(time);
      day.setDate(day.getDate()-(day.getDay()+6)%7);
      const week=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
      if(!weeks.has(week))weeks.set(week,{ok:0,bad:0});
      weeks.get(week)[entry.event]++;
      (entry.event==='ok'?good:difficult).add(entry.task_key);
    }
    const summary=weeks.size?'Зафиксировано успешное решение для '+good.size+
      ' разных ключей заданий. У '+difficult.size+' ключей отмечены затруднения.':
      'В журнале за указанный период нет событий проверки.';
    const title=kind==='student_report_draft'?'Черновик для родителей · '+person.name:'Журнал ученика «'+person.name+'»';
    const buckets=kind==='student_progress'?lines([...weeks.entries()].sort().map(([week,w])=>
      'Неделя с '+week+' · успешно: '+w.ok+' · затруднения: '+w.bad),''):'';
    return {message:[title,from+' — '+to,summary,buckets].filter(Boolean).join('\n'),
      href:sections.students[1]+'/'+encodeURIComponent(person.id),section:'students'};
  }
  const extraSchedule=['lesson_next','lesson_templates','lesson_move','lesson_cancel','lesson_repeat'];
  require(['lesson_list','lesson_new','lesson_free',...extraSchedule].includes(kind),'Команда кабинета недоступна.');
  const schedule=await loadScript('schedule-cloud','ScheduleCloud','stage2');
  await session.check();
  if(extraSchedule.includes(kind))return scheduleAction(args,{session,schedule,student:exact,today,dateOf,minutesOf});
  const day=dateOf(kind==='lesson_list'?(args.day||today()):args.day);
  if(kind==='lesson_free'){
    const from=minutesOf(args.time),to=args.until==='24:00'?1440:minutesOf(args.until);
    const minimum=args.minutes??1;
    require(to>from && Number.isInteger(minimum) && minimum>0 && minimum<=to-from,'Укажите окно и допустимую длительность.');
    const rows=(await schedule.listRange(day,day)).filter(occupied).sort((a,b)=>a.start_min-b.start_min);
    session.guard();
    const gaps=[];
    let cursor=from;
    for(const slot of rows){
      const next=Math.min(to,slot.start_min);
      if(next-cursor>=minimum)gaps.push([cursor,next]);
      cursor=Math.max(cursor,Math.min(to,slot.start_min+slot.dur_min));
      if(cursor>=to)break;
    }
    if(to-cursor>=minimum)gaps.push([cursor,to]);
    return {...route('schedule'),message:day+' · '+clock(from)+'–'+clock(to)+'\n'+lines(gaps.map(([start,end])=>
      clock(start)+'–'+clock(end)+' · '+(end-start)+' мин'),'В этом диапазоне нет свободного окна нужной длительности.')};
  }
  if(kind==='lesson_list'){
    const end=args.end?dateOf(args.end):day;
    const days=(Date.parse(end)-Date.parse(day))/86400000;
    require(days>=0 && days<31,'Укажите диапазон до 31 дня включительно.');
    const rows=await schedule.listRange(day,end);
    session.guard();
    return {...route('schedule'),message:day+(end===day?'':' — '+end)+'\n'+lines(rows.map(r=>(end===day?'':r.day+' · ')+
      (r.start_min==null?'Без времени':clock(r.start_min)+'–'+clock(r.start_min+r.dur_min))+
      ' · '+(r.title||'Занятие')),'Запланированных занятий нет.')};
  }
  const person=await exact();
  const start=minutesOf(args.time);
  const duration=args.minutes??person.dur_min??60;
  require(Number.isInteger(duration) && duration>=5 && duration<=720 && start+duration<=1440,'Проверьте длительность занятия.');
  let started=false,id;
  const reconcile=async()=>{
    const message='Проверьте расписание перед повтором.';
    if(!id)return {message};
    (session.readGuard||session.guard)();
    const saved=(await schedule.listRange(day,day)).find(row=>row.id===id);
    (session.readGuard||session.guard)();
    if(saved?.day!==day || saved.start_min!==start || saved.dur_min!==duration ||
      !saved.people.some(p=>p.student_id===person.id))return {message};
    return {result:{...route('schedule'),message:'Урок для «'+person.name+'» запланирован на '+day+' в '+args.time+'.'}};
  };
  return {summary:'Урок · '+person.name+'\n'+day+' · '+args.time+' · '+duration+' мин',started:()=>started,reconcile,async apply(){
    await session.check();
    const [fresh,rows]=await Promise.all([exact(),schedule.listRange(day,day)]);
    session.guard();
      require(fresh.id===person.id,'Ученик изменился. Запросите новый предпросмотр.');
      require(!rows.some(r=>occupied(r) && r.start_min<start+duration && start<r.start_min+r.dur_min),
        'В расписании есть пересечение по времени. Укажите другой интервал.');
      started=true;
      const created=await schedule.addLesson({day,start_min:start,dur_min:duration,title:person.name,format:'single'},[{student_id:person.id}]);
      id=created?.id;
    session.guard();
      const state=await reconcile();
      require(state.result,state.message);
      return state.result;
  }};
}
