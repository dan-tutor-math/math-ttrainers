// Редактор работ и Harness используют один предпросмотр и сверку назначения.
export const assignmentDate = value => new Intl.DateTimeFormat('ru-RU', {
  dateStyle:'medium', timeStyle:'short'
}).format(new Date(value));

export function assignmentDeadline(value){
  const match=/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value);
  if(!match)throw Error('Укажите дату и время сдачи.');
  const due=new Date(value);
  const local=new Date(due.getTime()-due.getTimezoneOffset()*60000);
  if(!Number.isFinite(due.getTime()) || local.toISOString().slice(0,16)!==value || due<=new Date())
    throw Error('Укажите будущую дату и время сдачи.');
  return due.toISOString();
}

const tasks=blocks=>blocks.filter(b=>['task','card'].includes(b.type));
const canonical=value=>JSON.stringify(value,(_,part)=>part && typeof part==='object' && !Array.isArray(part)
  ?Object.fromEntries(Object.keys(part).sort().map(key=>[key,part[key]])):part);
export function assignmentWorkSource(row,variant){
  if(!row?.id || row.kind!=='hw' || !row.updated_at || !variant?.id || !variant.updated_at)
    throw Error('Откройте сохранённый вариант домашней работы.');
  return {type:'work',id:variant.id,work_id:row.id,work_version:row.updated_at,version:variant.updated_at};
}

export function assignmentPlan({works,person,source,title,blocks,due,check,guard=()=>{},readGuard=guard}){
  if(!person?.id || person.archived_at || !person.updated_at || !person.account_email)
    throw Error('В карточке активного ученика должен быть привязан аккаунт.');
  const items=tasks(blocks), ids=items.map(b=>b.id);
  if(!ids.length || ids.some(id=>!id) || new Set(ids).size!==ids.length)
    throw Error('Перед назначением сохраните домашнюю с заданиями.');
  const draft=structuredClone(source), id=crypto.randomUUID();
  const student=person.id, version=person.updated_at;
  const expected=canonical(blocks), versions=JSON.stringify([source.version,source.work_version]);
  const href='works.html';
  let started=false;
  const matches=row=>row?.student_id===student && row?.source_type===draft.type && row.source_id===draft.id &&
    Date.parse(row.due_at)===Date.parse(due) && row.title===title &&
    JSON.stringify(row.tasks)===JSON.stringify(ids) && canonical(row.blocks)===expected &&
    JSON.stringify(row.source_versions)===versions && !!row.work_id && !!row.id;
  const reconcile=async()=>{
    readGuard();
    const saved=await works.assignmentReceipt(student,draft.type,draft.id);
    readGuard();
    if(!matches(saved))return {message:'Проверьте назначение в списке работ перед повтором.',href};
    return {result:{message:'Домашняя «'+title+'» назначена · '+person.name+' · до '+assignmentDate(due)+
      ' · заданий '+ids.length+'. Работа появится в личном списке ученика.',
      href:'works.html#/edit/'+encodeURIComponent(saved.work_id),section:'works'}};
  };
  return {summary:'Назначить «'+title+'» · '+person.name+' · до '+assignmentDate(due)+
    '\nЗаданий: '+ids.length+'\n'+items.map((b,i)=>(i+1)+'. '+(b.tkey||b.name||'Задание')).join('\n'),
  started:()=>started,reconcile,async apply(){
    await check();
    guard();
    started=true;
    await works.assignHomework({id,student,version,due,source:draft});
    const state=await reconcile();
    if(!state.result)throw Error(state.message);
    return state.result;
  }};
}
