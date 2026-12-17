// Схемы транспорта проверяются при разборе ответа. Здесь действуют ограничения
// конкретной операции, в том числе для локальных команд и каждого элемента пакета.
const split=s=>s?s.split(' '):[];
function rule(effect,scope,required,optional,verify,timeout=30000){
  const read=effect==='read' || effect==='draft';
  return Object.freeze({effect,scope,required:Object.freeze(split(required)),fields:Object.freeze(split(required+' '+optional).filter(Boolean)),
    rights:scope==='board'||scope==='deck'?'private-owner':'teacher',timeout,repeat:read?'explicit-read':'never',
    result:read?'message':'preview → message',verify,undo:read?'discard':'cancel-before-apply'});
}
const read=(scope,fields='',optional='')=>rule('read',scope,fields,optional,'scoped-result');
const write=(scope,fields,optional,verify,timeout)=>rule('write',scope,fields,optional,verify,timeout);
const board=(fields,optional,verify='editor')=>write('board',fields,[optional,'target'].filter(Boolean).join(' '),verify,200000);
export const contracts=Object.freeze({
  open_section:read('navigation','section'),board_find:read('board','','target'),deck_list:read('deck'),
  task_find:read('catalog','query','count'),task_pick:rule('draft','catalog','number count','source','source-count-key',60000),
  board_from_pick:board('','title','editor-cards'),basket_add:write('basket','','text','basket-ids'),
  deck_new:write('deck','title','text','deck-id',60000),deck_slide:write('deck','','target title text','slide-count',60000),
  work_list:read('work'),work_new:write('work','','title student items','recipient-link',200000),
  notes_list:read('notes'),notes_new:write('notes','title text','','note-pages'),
  student_find:read('students','','student'),student_new:write('students','student','grade','student-id'),
  lesson_list:read('schedule','','day'),lesson_new:write('schedule','student day time','minutes','student-slot'),
  report_list:read('reports','student'),
  new_board:board('name','','board-id'),worksheet:board('','blocks change board'),
  author_cards:board('items','format integerAnswers','reviewed-cards'),exam_set:board('exams',''),
  type_sheets:board('numbers','size'),monomial_sheet:board('title counts',''),interactive_copy:board('',''),
  board_fill_answers:board('','scope numbers values replace','fields'),
  board_check_answers:board('','scope numbers values replace','checked-fields')
});
export const operation=call=>call?.name==='platform_action'?call.args?.kind:call?.name;
const assert=(ok,message)=>{if(!ok)throw Error(message);};
export function permit(call,mode,session,phase){
  session.guard();
  const id=operation(call),args=call?.args;
  assert(Object.hasOwn(contracts,id) && args && typeof args==='object' && !Array.isArray(args),'Неизвестная команда.');
  const policy=contracts[id];
  assert(mode==='agent' || mode==='plan' && (policy.effect!=='write' || id==='notes_new' && phase==='preview'),
    mode==='plan'?'В режиме «План» доступно только чтение. Изменений нет.':'В режиме «Чат» действия недоступны.');
  assert(session.user && session.info.authorCards===true,'Подключение не подтвердило права на команды.');
  if(id.startsWith('board_') && id.endsWith('_answers'))assert(session.info.answerFields===true,'Нет доступа к ответам.');
  assert(policy.required.every(k=>Object.hasOwn(args,k) && args[k]!=null && args[k]!=='') &&
    Object.keys(args).every(k=>policy.fields.includes(k) || k==='kind' && call.name==='platform_action'),
    'Уточните параметры действия. Изменений нет.');
  if(id==='notes_new')assert(typeof args.title==='string' && typeof args.text==='string' &&
    args.title.trim().length>0 && args.title.trim().length<=100 && args.text.trim().length>0 && args.text.length<=5000,
    'Уточните название и текст конспекта.');
  if(id==='worksheet')assert(!!args.change!==!!args.blocks,'Уточните изменения листа.');
  if(id==='task_pick')assert(Number.isInteger(args.number) && args.number>0 && Number.isInteger(args.count) &&
    args.count>=1 && args.count<=20 && ['fipi','generator',undefined].includes(args.source),'Укажите номер и количество от 1 до 20.');
  return policy;
}
export function preflight(calls,mode,session){
  assert(calls.length>0 && calls.length<=6,'Недопустимый размер пакета.');
  const writes=new Set();
  for(const call of calls){
    const rule=permit(call,mode,session);
    if(rule.effect!=='write')continue;
    const canonical=v=>v && typeof v==='object' && !Array.isArray(v)
      ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;
    const key=operation(call)+JSON.stringify(call.args,(_,v)=>canonical(v));
    assert(!writes.has(key),'В пакете повторяется запись. Уточните поручение.');
    writes.add(key);
  }
}
export function verifyOutcome(policy,result,applied){
  assert(typeof result?.message==='string' && result.message.trim(),'Результат действия не подтверждён.');
  if(applied)assert(policy.effect==='write','Неожиданная попытка записи.');
  if(applied && ['board-id','editor-cards'].includes(policy.verify))assert(result.target?.id,'Не подтверждён адрес доски.');
  if(applied && ['recipient-link','student-id','note-pages'].includes(policy.verify))assert(result.href,'Не подтверждена ссылка на результат.');
}
