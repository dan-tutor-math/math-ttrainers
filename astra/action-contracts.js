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
  open_section:read('navigation','section'),section_list:read('navigation'),
  board_find:read('board','','target'),board_read:read('board','','target page'),board_review:read('board','page','target'),
  deck_list:read('deck'),deck_read:read('deck','target','page'),
  task_codes:rule('draft','catalog','number codes','','source-count-key',120000),
  task_filter:rule('draft','catalog','count grade difficulty answerKind student','query','source-count-key',60000),
  task_pair:rule('draft','catalog','count','number grade difficulty answerKind query student','source-count-key',180000),
  task_find:read('catalog','query','count'),task_pick:rule('draft','catalog','number count','source','source-count-key',60000),
  task_check:read('catalog','code value'),task_exact:read('catalog','code'),
  task_similar:rule('draft','catalog','code count','source','source-count-key',60000),
  math_equivalent:read('catalog','text value'),
  math_steps:read('catalog','text'),
  math_linear_step:read('catalog','text value'),
  board_from_pick:board('','title format','editor-cards'),basket_add:write('basket','','text','basket-ids'),
  board_object:read('board','object','target'),board_space:read('board','','target page width height'),
  board_figure:board('shape',''),
  board_relocate:board('','ids page count position'),
  board_select:board('ids','','editor'),board_move:board('','dx dy','editor'),board_resize:board('scale','','editor'),
  board_edit:board('text','','editor'),board_align:board('edge','','editor'),
  board_group:board('','','editor'),board_ungroup:board('','','editor'),board_replace:board('object','','editor'),
  board_text:board('text','','editor'),board_graph:board('a b c','object','editor'),board_formula:board('formula','object','editor'),
  board_table:board('matrix','','editor'),
  board_undo:board('','','editor'),board_copy:write('board','target title','','board-id',120000),
  deck_quiz:write('deck','target','','slide-count',120000),
  deck_new:write('deck','title','text','deck-id',60000),deck_slide:write('deck','','target title text','slide-count',60000),
  deck_move:write('deck','target page position','','slide-order',60000),
  deck_from_notes:write('deck','target title','','deck-id',120000),
  deck_to_board:write('deck','target title','','board-id',120000),
  work_list:read('work','','target'),work_read:read('work','target'),work_new:write('work','','title student items','recipient-link',200000),
  work_repeat:write('work','target','object','lesson-draft',90000),work_deadline:read('work','target student'),
  work_replace_pair:write('work','target matrix','page','variant-version',160000),
  work_results:read('work','target'),work_print:read('work','target'),
  work_mark_issued:write('work','target student','','work-journal',60000),
  work_assign:write('work','target student day time','page','recipient-link',60000),
  work_replace:write('work','target position code','page','recipient-link',120000),
  notes_material:write('notes','title','','note-pages',120000),
  deck_material:write('deck','title','','deck-id',120000),
  notes_list:read('notes'),notes_read:read('notes','target','page'),notes_new:write('notes','title text','','note-pages'),
  notes_append:write('notes','target text','','note-pages'),
  student_find:read('students','','student'),student_new:write('students','student','grade','student-id'),
  student_payments:read('students','student'),student_rate:write('students','student day amount','','future-rate',60000),
  student_recent:read('students','student'),group_review:rule('read','students','target','','scoped-result',120000),
  student_read:read('students','student'),group_list:read('students','','target'),
  template_create:write('schedule','title','','schedule-template'),template_rename:write('schedule','target title','','schedule-template'),
  lesson_list:read('schedule','','day end'),lesson_new:write('schedule','student day time','minutes','student-slot'),
  lesson_free:read('schedule','day time until','minutes'),
  lesson_next:read('schedule','','student day'),lesson_templates:read('schedule'),
  lesson_move:write('schedule','student day time end until','whole','student-slot',60000),
  lesson_cancel:write('schedule','student day time','','student-slot',60000),
  lesson_repeat:write('schedule','student day time repetitions','minutes','student-slot',60000),
  report_list:read('reports','student'),
  student_progress:read('reports','student day end'),student_report_draft:read('reports','student day end'),
  lesson_evidence:read('reports','student'),lesson_draft_new:write('work','','','lesson-draft'),
  new_board:board('name','','board-id'),worksheet:board('','blocks change board'),
  author_cards:board('items','format integerAnswers fromFile manualKeys','reviewed-cards'),exam_set:board('exams',''),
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
  if(id==='board_from_pick')assert([undefined,'image','interactive'].includes(args.format),'Укажите картинку или карточку из банка.');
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
  if(applied && ['recipient-link','student-id','note-pages','lesson-draft'].includes(policy.verify))assert(result.href,'Не подтверждена ссылка на результат.');
}
