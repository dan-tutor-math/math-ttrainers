// Здесь описаны возможности редактора, а не готовые правила преподавателя.
import {choice,fail} from './harness.js';

const terms={
  selection:'Выделенные объекты',order:'Порядок',forward:'Исходный',reverse:'Обратный',
  read_selection:'Прочитать выделение',list_names:'Показать названия',count_selection:'Посчитать объекты'
};
export const titleOf=id=>terms[id]||id;
export const libraryKey=user=>'mathh:ai-skills:v1:'+encodeURIComponent(user);
const norm=text=>String(text).toLowerCase().replace(/ё/g,'е').trim();
const personal=/(?:https?:|javascript:|data:|www\.|[\u0000-\u0008<>{}\x60@]|(?:fetch|eval|function|import)\s*\(|(?:ученик|учениц|доск|диалог|студент|ответ)[а-я]*\s*(?:id|[=:])|(?:student|board|thread|dialog|user)[_-]?id|[0-9a-f]{8}-[a-f0-9-]{20,}|(?:ответ|ключ)\s*[-–—]?\s*\d)/iu;
export function clean(text,max=1000){
  fail(typeof text==='string' && text.length<=max && !personal.test(text),
    'Оставьте только общее правило без кода, ссылок, личных данных, ответов и идентификаторов.');
  return text.trim();
}
export function orderOf(text){
  if(/обратн|наоборот|с конца|реверс/iu.test(text))return 'reverse';
  if(/исходн|прямо[мй]|начальн|первоначальн|как есть|по порядку/iu.test(text))return 'forward';
  return '';
}
function operation(text){
  if(/не (?:показыв|вывод|перечисл|счита)|отправ|запиш|добав|удали|назнач|доступ|загруз|откро|измен[ия]|рассыл|опублик|сохрани/iu.test(text))return '';
  if(!/выбран|выдел|отмечен/iu.test(text))return '';
  if(/названи|наименован|заголов|имена|имён/iu.test(text))return 'list_names';
  if(/сколько|количеств|посчита|число/iu.test(text))return 'count_selection';
  return '';
}

// Сохраняем только перечисленные поля. Новые действия требуют собственного проверяемого исполнителя.
export function describe({name='',command='',instruction='',original='',order=null,editable=true}){
  name=clean(name,80);
  command=clean(command,40);
  instruction=clean(instruction);
  fail(!command || /^\/[\p{L}0-9_-]+$/u.test(command),'Введите команду через / без пробелов.');
  if(order===null)order=orderOf(instruction);
  fail(['','forward','reverse'].includes(order),'Неизвестный порядок.');
  const action=operation(instruction);
  const names=action==='list_names';
  const questions=[];
  if(!name)questions.push('Как назвать навык?');
  if(!command)questions.push('Какой короткой командой его вызывать?');
  if(!action)questions.push('Какое действие выполнить? Поддерживается только чтение названий или количества выбранных объектов.');
  if(names && !order)questions.push('В каком порядке выводить результат? Уточнить можно при запуске.');
  const steps=action?['read_selection',action]:[];
  return {name,command,instruction,original:clean(original||instruction),goal:action?titleOf(action):instruction,steps,
    tools:[...steps],required:names?['selection','order']:['selection'],
    editable:names && editable?['order']:[],order:names?order:'',
    check:names?'Сравнить количество и порядок с выделением':action?'Сверить число с размером выделения':'',
    expected:names?'Названия всех выбранных объектов':action?'Количество выбранных объектов':'',
    questions,ready:!!(action && name && command && (!names || order || editable))};
}

export function versionOf(id,version,source){
  fail(typeof id==='string' && /^[a-z0-9-]{1,60}$/i.test(id) && Number.isSafeInteger(version) && version>0,
    'Некорректная версия навыка.');
  const rule=describe({...source,editable:Array.isArray(source.editable)?source.editable.includes('order'):source.editable});
  fail(rule.ready,'Уточните действие, название и команду до включения навыка.');
  return {...rule,id,version};
}
export function shelf(session){
  session.guard();
  fail(session.user && window.MathhThemeProfile?.info().ownerId===session.user,'Нет доступа к личным навыкам.');
  const rows=JSON.parse(localStorage.getItem(libraryKey(session.user))||'[]');
  fail(Array.isArray(rows),'Не удалось прочитать личные навыки.');
  return rows;
}
export function enabled(session){
  return shelf(session).flatMap(row=>{
    const v=row.versions?.find(v=>v.version===row.active);
    return v?[versionOf(row.id,v.version,v)]:[];
  });
}
export function locate(session,text,chosen){
  // Отказ в доступе к localStorage не должен блокировать обычные команды агента.
  session.guard();
  if(!chosen){
    try{if(!localStorage.getItem(libraryKey(session.user)))return [];}
    catch{if(!text.startsWith('/'))return [];}
  }
  const rules=enabled(session);
  if(chosen)return rules.filter(rule=>rule.id===chosen);
  const query=norm(text);
  if(query.startsWith('/'))return rules.filter(rule=>norm(rule.command)===query.split(/\s+/)[0]);
  const exact=rules.filter(rule=>[rule.name,rule.instruction].some(t=>query===norm(t)));
  if(exact.length)return exact;
  if(/[«"“\n]/u.test(query) || !/^(?:пожалуйста[, ]+)?(?:покаж|вывед|назови|перечисл|дай|отобраз|посчита|сколько|список)/u.test(query))return [];
  const action=operation(query);
  return action?rules.filter(rule=>rule.steps.at(-1)===action):[];
}

export function simulate(rule,selection,order=rule.order){
  fail(rule.ready,'Есть открытые вопросы к правилу.');
  if(!selection.length)return {question:'Выберите объекты в редакторе и повторите запуск.'};
  const items=selection.map(o=>String(o.title||'').trim());
  if(rule.steps.at(-1)==='count_selection')return {message:'Выделено объектов · '+items.length};
  fail(rule.steps.at(-1)==='list_names','Действие недоступно.');
  if(!order)return {question:'Укажите исходный или обратный порядок.'};
  fail(items.every(Boolean),'Не у всех объектов есть название.');
  const result=order==='reverse'?[...items].reverse():items;
  fail(result.length===selection.length && result.every((s,i)=>s===items[order==='reverse'?items.length-1-i:i]),
    'Порядок или состав не подтверждён.');
  return {message:result.join('\n')};
}

export async function executeSkill(engine,session,rule,text,read){
  const {guard,run,event,decide}=engine;
  const verify=()=>{
    guard();
    const actual=enabled(session).find(r=>r.id===rule.id);
    fail(actual && JSON.stringify(actual)===JSON.stringify(rule),'Навык изменён или выключен. Выберите его заново.');
  };
  verify();
  run.skill={id:rule.id,version:rule.version};
  const requested=orderOf(text);
  if(requested && requested!==rule.order && !rule.editable.includes('order'))
    return {question:'Порядок закреплён в этой версии. Измените правило в редакторе.'};
  const order=requested || rule.order;
  if(rule.required.includes('order') && !order)return {question:'Укажите исходный или обратный порядок.'};
  const step=rule.steps.at(-1);
  const tool=choice([step,'question'],'Выбери действие из правила или запроси уточнение. Нет права на изменения.');
  // Задаём модели только выбранную инструкцию. Названия и содержимое объектов остаются в редакторе.
  const decision=await decide('skill',tool,{goal:rule.goal,instruction:rule.instruction,order,step},text);
  if(decision.kind==='question')return {question:'Уточните параметры запуска навыка.'};
  verify();
  await session.check();
  verify();
  const selection=await read();
  verify();
  event('read_selection','ok');
  const result=simulate(rule,selection,order);
  event(step,result.question?'question':'ok');
  return result;
}

// Ввод и подтверждение — разные операции. Сохранение черновика не меняет активную версию.
export async function saveSkill(session,base,source,action){
  await session.check();
  const rows=shelf(session);
  const old=base && rows.find(row=>row.id===base.id);
  if(base)fail(old && old.stamp===base.stamp,'Правило изменилось. Откройте свежую версию.');
  const row=old||{id:crypto.randomUUID(),active:null,versions:[]};
  const proposed=describe({...source,editable:Array.isArray(source.editable)?source.editable.includes('order'):source.editable});
  if(action==='draft'){
    fail(proposed.instruction,'Введите свою инструкцию.');
    row.draft=proposed;
  }else if(action==='confirm'){
    const v=versionOf(row.id,row.versions.length+1,proposed);
    row.active=v.version;
    row.versions.push(v);
    row.draft=null;
  }else if(action==='off' && old){
    row.active=null;
  }else throw Error('Эта операция с навыком недоступна.');
  if(!old)rows.unshift(row);
  row.stamp=crypto.randomUUID();
  session.guard();
  localStorage.setItem(libraryKey(session.user),JSON.stringify(rows));
  return row;
}
