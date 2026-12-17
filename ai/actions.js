/* Общее описание и исполнение действий. Клиенту доступны только зарегистрированные
   команды, без передачи кода, адресов, имён файлов и содержимого локального чата. */
(() => {
  'use strict';
  const M=window.MAI;
  if (!M?.teacher() || M.actions) return;
  const fail=message=>{throw Error(message);};
  const words=s=>s.split(' ');
  const required={
    card_collect:'collection',board_create:'name',board_open:'name',board_fipi13:'count',board_text:'text',
    board_formula:'formula',board_graph:'a b c',board_edit:'text',board_align:'edge',board_resize:'scale',board_table:'matrix',
    board_select:'ids',board_replace:'id',board_examples:'examples answers',
    student_create:'name',student_edit:'student',student_remove:'student',student_restore:'student',
    student_history:'student',lesson_create:'student day time',lesson_move:'lesson',lesson_cancel:'lesson',
    template_create:'name',template_edit:'slot',template_apply:'week',
    deck_open:'title',deck_move:'from to',deck_add:'title',deck_save_template:'title',deck_from_template:'template',
    report_save:'student lesson topic',student_log:'student',student_progress:'student',group_history:'group',
    lesson_status:'lesson status',student_board:'student board',settings_update:'setting value',group_category:'name members',
    work_replace:'index',work_assign:'student',errors_board:'student',task_pick:'number count',task_exact:'fipi',
    task_generate:'count',task_replace:'index',task_homework:'count',accent_set:'color',trainer_action:'action',arithmetic_set:'a b'
  };
  const atLeastOne={
    card_create:'card text',board_move:'dx dy',student_edit:'name grade note',group_save:'group name',
    lesson_move:'day time duration',template_edit:'weekday time duration title',deck_edit:'text title',work_edit:'kind title'
  };
  const needs={
    board_open:['library'],board_find:['library'],board_create:['library'],
    deck_list:['library'],deck_open:['library'],deck_create:['library'],deck_templates:['library'],
    deck_from_template:['library'],deck_save_template:['library'],
    student_board:['board','library'],errors_board:['board','library'],task_homework:['cards','office'],board_fipi13:['catalog'],
    board_replace:['catalog'],catalog_open:['catalog'],trainer_open:['catalog']
  };
  const string=(maxLength=5000,extra={})=>({type:'string',minLength:1,maxLength,...extra});
  const number=(minimum,maximum)=>({type:'number',minimum,maximum});
  const integer=(minimum,maximum)=>({...number(minimum,maximum),type:'integer'});
  const bool={type:'boolean'};
  const oneOf=values=>({type:'string',enum:words(values)});
  const array=(items,maxItems=50,minItems=1)=>({type:'array',items,minItems,maxItems});
  const object=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
  const anyRequired=(...names)=>({anyOf:names.map(k=>({required:[k]}))});
  const fipi=string(6,{pattern:'^[a-fA-F0-9]{6}$'});
  const time=string(5,{pattern:'^([01]?\\d|2[0-3]):[0-5]\\d$'});
  const day=string(14,{pattern:'^(20\\d{2}-\\d{2}-\\d{2}|\\d{1,2}\\.\\d{1,2}\\.20\\d{2}|сегодня|завтра|послезавтра|вчера)$'});
  const options=array(string(5000),50,2);
  const cardBlock=(type,value)=>object({type:oneOf(type),value},['type','value']);
  const block={anyOf:[
    cardBlock('text formula',string(12000)),cardBlock('graph',array(number(-10000,10000),3,3)),
    cardBlock('table',array(array(string(500,{minLength:0}),20),50))
  ]};
  const card={...object({
    text:string(12000),blocks:array(block),title:string(160),kind:oneOf('number text single multi manual fields match order'),
    answer:{anyOf:[string(5000,{minLength:0}),array(string())]},options,solution:string(12000),hints:array(string()),
    subject:string(120),grade:string(20),topic:string(160),tags:array(string(100)),difficulty:string(100),
    labels:array(string(120)),tolerance:number(0,100000),alternatives:array(string()),shuffle:bool,attempts:integer(0,100),instant:bool
  }),...anyRequired('text','blocks')};
  const fields={
    board:string(120),query:string(500),name:string(80),id:string(160),ids:{...array(string(160),50,0),uniqueItems:true},
    position:oneOf('right auto'),edge:oneOf('left right top bottom center'),width:integer(1,1000),height:integer(1,1000),
    sheet:integer(1,100),a:number(-10000,10000),b:number(-10000,10000),c:number(-10000,10000),
    dx:number(-5000,5000),dy:number(-5000,5000),scale:number(.25,4),
    matrix:array(array(string(500,{minLength:0}),20),50),
    formula:string(1000),examples:array(string(350),12),answers:array(string(100),12),
    left:integer(-30,30),right:integer(-30,30),sign:oneOf('< > <= >= ≤ ≥'),smaller:bool,choice:bool,
    grade:string(2,{pattern:'^([1-9]|10|11)$'}),note:string(1000,{minLength:0}),title:string(160),topic:string(140),rating:string(1,{pattern:'^[1-5]$'}),
    student:string(80),group:string(80),work:string(160),lesson:string(160),template:string(80),slot:string(80),members:string(3000),
    days:integer(1,31),duration:integer(5,720),weekday:integer(1,7),day,week:day,time,start:time,end:string(5,{pattern:'^(([01]?\\d|2[0-3]):[0-5]\\d|24:00)$'}),
    slides:array(string(1311),30),from:integer(1,1000),to:integer(1,1000),slide:integer(1,1000),
    period:oneOf('week month'),status:oneOf('done skip plan'),setting:oneOf('lessonMin boardNewTab reportIncludeUnsolved labels labelDates labelCount'),
    value:string(30),kind:oneOf('hw sr kr'),variants:integer(1,8),variant:integer(1,8),card:string(3,{pattern:'^[1-9][0-9]{0,2}$'}),
    view:oneOf('student key'),index:integer(1,100000),count:integer(1,20),fipi,collection:string(120),options,
    exam:oneOf('ОГЭ ЕГЭ'),append:oneOf('да нет'),color:string(7,{pattern:'^(math|eng|soc|rus|phys|inf|#[a-fA-F0-9]{6}|reset)$'}),
    action:oneOf('next prev type solution start practice exam'),number:{type:'integer',enum:[6,7,8,9,10,12,13,14,19]},
    source:oneOf('fipi generator'),different_types:bool,types:array(string(40,{pattern:'^[a-zA-Z0-9_-]{1,40}$'}),20),
    codes:{...array(fipi,20),uniqueItems:true}
  };
  const answerScope={scope:oneOf('selection sheet'),numbers:array(integer(1,10000),30),
    values:array(array(string(100),20),30),replace:bool};
  const perTool={
    board_fill_answers:answerScope,board_check_answers:answerScope,
    card_create:{card,kind:oneOf('number text single multi manual'),answer:string(5000,{minLength:0}),text:string(12000)},
    board_open:{name:string(120)},board_create:{name:string(120)},board_inequality:{a:integer(-30,30)},
    group_category:{name:string(40)},deck_create:{template:oneOf('урок практика теория'),title:string(110)},
    deck_add:{title:string(110),text:string(1200)},deck_edit:{title:string(110),text:string(1200)},
    deck_save_template:{title:string(60)},task_replace:{index:integer(1,100)},work_replace:{index:integer(1,100)},
    notes_add:{title:string(140),text:string(1900)},arithmetic_set:{a:integer(1,100000),b:integer(1,100000)}
  };
  const scopeOf=name=>{
    if (/^(board|deck)_/.test(name)) return 'board';
    if (/^(card|basket)_/.test(name)) return 'cards';
    if (/^(task_|reference_search)/.test(name)) return 'catalog';
    if (/^(student_|work_|group_|lesson_(?!history)|template_|report_|settings_|cabinet_|schedule_|errors_)/.test(name)) return 'office';
    return 'windows';
  };
  const where=name=>{
    if (/^deck_/.test(name)) return 'Презентации в локальном редакторе досок';
    if (/^board_/.test(name)) return 'Личная доска в окне преподавателя';
    if (/^(work_|errors_board)/.test(name)) return 'Учебные работы на Mac';
    if (scopeOf(name)==='office') return 'Учебный кабинет на Mac';
    if (/^card_/.test(name)) return 'Личная библиотека карточек';
    if (/^basket_/.test(name)) return 'Страница с подборкой Mathh';
    if (/^notes_/.test(name)) return 'Конспекты этого браузера';
    if (/^(trainer_|screen_|variant_add|task_generate|lesson_history)/.test(name)) return 'Открытый тренажёр преподавателя';
    if (name==='arithmetic_set') return 'Тренажёр счёта в столбик';
    if (name==='task_homework') return 'Библиотека и учебные работы';
    if (scopeOf(name)==='catalog') return 'Каталог и генераторы Mathh';
    return 'Окно Mathh преподавателя';
  };
  // Маршруты передачи данных описаны рядом со схемой параметров. Через
  // границу чата идут только ссылки на экземпляры, доступные в этой вкладке.
  const usesCards=words('card_collect board_add board_place basket_add work_create work_replace task_replace deck_add deck_create');
  const givesCards=words('card_create card_collect card_find board_add board_place board_fipi13 board_replace board_examples errors_board task_exact task_generate task_pick task_replace task_homework work_create work_replace work_errors work_preview screen_card deck_add deck_create');
  function contract(name,risk){
    const read=risk==='read';
    const result=read?{preview:'Результат чтения'}:{preview:'Предпросмотр',message:'Результат применения'};
    if(M.background)return name==='board_state'?{data:'Только счётчики заданий и номера ОГЭ по листам'}:
      {applied:'Применено после подтверждения учителя'};
    if(name==='board_state')return {data:'Доска, версия, масштаб, видимая область, листы, объекты и выделение. Для деталей передайте id объекта.'};
    if(name==='board_space')return {...result,data:'Координаты x, y, ширина w, высота h и лист sheet'};
    if(name.startsWith('board_')&&!read)result.receipt='boardId, rev и ids затронутых объектов';
    if(givesCards.includes(name))result.cards='Доступные карточки с ID для следующего действия';
    return result;
  }
  function describe(tool){
    const {name,description,risk,reversible,params}=tool;
    const properties={};
    for (const [k,label] of Object.entries(params||{})) {
      const field=perTool[name]?.[k]||fields[k]||string();
      properties[k]={...field,description:String(label)};
    }
    const inputSchema=object(properties,required[name]?words(required[name]):[]);
    if (atLeastOne[name]) Object.assign(inputSchema,anyRequired(...words(atLeastOne[name])));
    const scope=scopeOf(name),demo=scope==='office'||name==='task_homework';
    const result=contract(name,risk),sources=[];
    if(usesCards.includes(name))sources.push('Выбранная подборка. В MCP передайте card_ids или draft_id.');
    if(name==='board_image')sources.push('attachment_id изображения из привязанного окна.');
    if(name==='report_list')sources.push('Во внешнем клиенте виден только итог без персональных комментариев.');
    if(name==='notes_add')sources.push('Во внешнем клиенте обязателен text.');
    return structuredClone({name,description,risk,reversible:!!reversible,scope,needs:needs[name]||[],demo,where:where(name),inputSchema,result,sources});
  }
  function spec(name){
    return M.tools.get(name)||fail('Нет такого действия в реестре Mathh.');
  }
  // Валидатор намеренно ограничен конструкциями из схем выше. Проверяем и поля
  // вложенной карточки, иначе на границе могли бы пройти неописанные команды.
  function validate(s,v,path){
    const invalid=why=>fail('Проверьте поле «'+path+'». '+why);
    if(s.enum&&!s.enum.includes(v)) invalid('Допустимо '+s.enum.join(', ')+'.');
    if(s.type==='object'){
      if(!v||Object.getPrototypeOf(v)!==Object.prototype) invalid('Нужен объект.');
      for (const k of Object.keys(v)) {
        if(!Object.hasOwn(s.properties,k)) fail('Лишний параметр команды «'+k.slice(0,80)+'». Изменений нет.');
        validate(s.properties[k],v[k],k);
      }
    } else if(s.type==='array'){
      if(!Array.isArray(v)||v.length<s.minItems||v.length>s.maxItems) invalid('Нужен список от '+s.minItems+' до '+s.maxItems+' элементов.');
      if(s.uniqueItems&&new Set(v).size!==v.length) invalid('Элементы не должны повторяться.');
      v.forEach((value,i)=>validate(s.items,value,path+'['+i+']'));
    } else if(s.type==='string'){
      if(typeof v!=='string'||(s.minLength&&!v.trim())||v.length>s.maxLength||s.pattern&&!new RegExp(s.pattern).test(v))
        invalid('Ожидается текст'+(s.maxLength?' до '+s.maxLength+' знаков':'')+'. '+(s.description||''));
    } else if(s.type==='integer'||s.type==='number'){
      if(!Number.isFinite(v)||s.type==='integer'&&!Number.isInteger(v)||v<s.minimum||v>s.maximum)
        invalid('Нужно '+(s.type==='integer'?'целое ':'')+'число от '+s.minimum+' до '+s.maximum+'.');
    } else if(s.type==='boolean'&&typeof v!=='boolean') invalid('Нужно логическое значение.');
    for (const k of s.required||[]) if(!Object.hasOwn(v,k)) fail('Укажите поле «'+k+'».');
    if(s.anyOf&&!s.anyOf.some(alt=>{try {validate(alt,v,path);return true;}catch{return false;}}))
      invalid(s.anyOf.every(alt=>alt.required)?'Заполните одно из полей '+s.anyOf.flatMap(a=>a.required).join(', ')+'.':'Формат значения не подходит.');
  }
  function normalize(name,input,external=false){
    if(!external&&typeof input==='string'){
      try {input=JSON.parse(input);} catch {fail('Не удалось разобрать команду модели. Изменений нет.');}
    }
    if(!input||Object.getPrototypeOf(input)!==Object.prototype||JSON.stringify(input).length>60000) fail('Проверьте параметры команды.');
    const {inputSchema:s}=describe(spec(name)), args=structuredClone(input);
    if(!external) for (const [key,v] of Object.entries(args)) {
      if(!Object.hasOwn(s.properties,key))continue;
      if(v==null||v===''){delete args[key];continue;}
      const type=s.properties[key].type;
      if(['integer','number'].includes(type)&&typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v))args[key]=Number(v);
      if(type==='string'&&typeof v==='number'&&words('slot card student work grade answer rating value lesson template group').includes(key)) args[key]=String(v);
    }
    validate(s,args,name);
    if(name==='board_examples'&&args.examples.length!==args.answers.length) fail('Для каждого примера нужен один ответ.');
    return args;
  }
  // Клиенту возвращаем только псевдонимы из учебной базы и минимум сведений.
  // В личном окне учителя остаётся полный предпросмотр исходного исполнителя.
  const redactKey=/^(?:__proto__|prototype|constructor|chat|history|messages|credentials?|auth|authorization|access_?token|refresh_?token|token|key|api_?key|cookie|secret|password|url|href|src|user|owner|account|lessonId|session|sessionId|email|phone|by|student_?name|student_?answer|note|localPreview|attachments|image|file|path)$/i;
  function redact(value,extra=[]){
    const pupils=M.get('office-v1',null)?.students||[];
    const substitutions=[...pupils.map(s=>[s.name,s.id]),...extra].filter(([name])=>name?.length).sort((a,b)=>b[0].length-a[0].length);
    const patterns=substitutions.map(([name,id])=>[
      new RegExp('(?<![\\p{L}\\p{N}])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','giu'),id
    ]);
    const mask=text=>{
      const safe=text
        .replace(/data:[^\s;,]+(?:;base64)?,[^\s]+/gi,'[изображение]')
        .replace(/(?:https?:\/\/|file:\/\/|\/Users\/)[^\s]+/gi,'[адрес скрыт]')
        .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,'[почта скрыта]')
        .replace(/(?:\+7|8)[ -]?\(?\d{3}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?!\d)/g,'[номер скрыт]')
        .replace(/\b(?:Bearer\s+|sk-|eyJ)[\w.\-+/=]{8,}/gi,'[скрыто]')
        .replace(/\b(?:token|secret|password|cookie|authorization|api_?key)\s*[:=]\s*\S+/gi,'[скрыто]');
      return patterns.reduce((s,[regex,id])=>s.replace(regex,()=>id),safe);
    };
    const visit=(v,depth=0)=>{
      if(depth>12)return null;
      if(typeof v==='string')return mask(v);
      if(Array.isArray(v))return v.map(item=>visit(item,depth+1));
      if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v)
        .filter(([k,val])=>!redactKey.test(k)&&typeof val!=='function')
        .map(([k,val])=>[k,visit(val,depth+1)]));
      return typeof v==='function'?undefined:v;
    };
    return visit(value);
  }
  function publicPreview(name,raw,extra){
    if(name==='board_fill_answers'||name==='board_check_answers')
      return 'Ответы и выбранные карточки видны преподавателю в предпросмотре Mathh.';
    if(name==='report_list') return redact(raw.split('\n')[0],extra);
    if(name==='student_edit')return 'Изменить карточку пробного ученика. Значения полей доступны преподавателю в Mathh.';
    if(name==='work_errors'||name==='errors_board')raw=raw.replace(/ · ответ [\s\S]*? → /g,' · ключ ');
    return redact(raw,extra);
  }
  function prepareContext(name,args,input){
    const ctx={text:'',cards:[],attachments:[],...input};
    if(!ctx.external)return ctx;
    // Параметры передаются отдельно от текста материалов. На выбор действия
    // не влияют сообщения чата, HTML и указания из вложений или с экрана.
    ctx.cards=structuredClone(ctx.cards||[]);
    ctx.attachments=structuredClone(ctx.attachments||[]);
    const current=M.context();
    const trainer=current?.subject&&!current.dialog&&!['index','works','cabinet','boards','notes','boards-panel'].includes(current.page);
    ctx.screen=trainer?current:null;
    if(['screen_read','screen_card'].includes(name)&&!trainer)fail('Откройте тренажёр преподавателя без диалога. Для доски используйте board_state.');
    if(name==='notes_add'&&!args.text)fail('Укажите собственный текст конспекта.');
    ctx.text=['catalog_open','task_search'].includes(name)?args.query||'':'';
    return ctx;
  }
  const screenId=screen=>JSON.stringify([screen?.page,screen?.type,screen?.source,screen?.prompt,screen?.selection]);
  async function prepare(name,input,options={}){
    const tool=spec(name),external=options.external===true,meta=describe(tool);
    const account=options.account??M.account(),lesson=options.lesson??M.lesson();
    const access=()=>{
      if(!M.teacher()||window.MathhAIContext?.allowed()===false||M.account()!==account||M.lesson()!==lesson)
        fail('Сменился урок, преподаватель или доступ. Повторите запрос в новом окне.');
      options.signal?.throwIfAborted();
    };
    async function guard(phase) {
      access();
      if(external){
        if(typeof options.authorize!=='function'||await options.authorize(name,phase)!==true)
          fail('Доступ к действию не выдан или уже отозван.');
        access();
      }
    }
    await guard('prepare');
    const args=normalize(name,input,external);
    const ctx=prepareContext(name,args,{...options,account,lesson});
    const snapshot=JSON.stringify(args);
    const extra=external&&['student_create','student_edit'].includes(name)&&args.name?[[args.name,'ученик']]:[];
    const sanitize=val=>external?redact(val,extra):val;
    const run=async fn=>{try{return await fn();}catch(e){if(!external)throw e;fail(sanitize(e.message||'Ошибка действия. Проверьте состояние в Mathh.'));}};
    if(external&&meta.demo){
      const db=await run(()=>M.office.bridge(name.startsWith('work_')||name==='errors_board'?'works':'cabinet'));
      if(!db?.window()?.MathhDemo?.active||!db.window().document.documentElement.hasAttribute('data-mai-local')||db.read().owner!==account)
        fail('Внешнему клиенту доступен только учебный кабинет.');
      await guard('prepare');
    }
    const plan=await run(()=>tool.prepare(args,ctx));
    if(typeof plan?.preview!=='string')fail('Инструмент не вернул предпросмотр.');
    const base=await run(()=>plan.version?.());
    await guard('prepare');
    const output={...plan,versioned:base!==undefined,sensitive:!!(tool.risk==='sensitive'||plan.sensitive||plan.cards?.length>1)};
    if(external){
      output.localPreview=plan.preview;
      output.preview=publicPreview(name,plan.preview,extra);
      if(plan.data!==undefined)output.data=sanitize(plan.data);
      if(plan.result)output.result=()=>sanitize(plan.result());
    }
    if(tool.risk==='read'||!plan.apply){delete output.apply;delete output.undo;return output;}
    let state='prepared',written;
    async function change(phase){
      const forward=phase==='apply';
      if(state!==(forward?'prepared':'applied'))fail(forward?'Повторная запись заблокирована. Проверьте результат.':'Действие уже отменено или ещё не применено.');
      state='checking';
      await guard(phase);
      normalize(name,args,external);
      if(snapshot!==JSON.stringify(args))fail('Параметры изменились. Подготовьте новый просмотр.');
      const expected=forward?base:written;
      if(expected!==undefined&&expected!==await run(()=>plan.version()))
        fail('Версия изменилась. Подготовьте новый предпросмотр.');
      await guard(phase);
      if(forward&&ctx.screen?.page&&!ctx.detached&&(!external||meta.scope==='windows')&&screenId(ctx.screen)!==screenId(M.context()))
        fail('Материал сменился. Запросите новый предпросмотр.');
      if(!external)options.beforeChange?.(phase);
      state='attempted';
      const result=await run(()=>plan[phase]());
      written=await run(()=>plan.version?.());
      state=forward?'applied':'undone';
      return sanitize(result);
    }
    output.apply=()=>change('apply');
    if(plan.undo)output.undo=()=>change('undo');
    return output;
  }
  M.actions=Object.freeze({
    list:()=>M.teacher()?[...M.tools.values()].map(describe):[],
    schema:name=>describe(spec(name)),normalize,prepare,public:redact
  });
})();
