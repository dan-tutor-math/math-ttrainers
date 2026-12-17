import {choice,fail} from './harness.js?v=69';

// Маршрутизация ограничивает каталог. Условия и следующее действие извлекает модель.
export function bankRequest(text,plan=false){
  return /фипп?и/iu.test(text) && (plan || /дос(?:к|о)/iu.test(text)) &&
    /возьм|подбер|подбир|перенес|добав|размест|встав|собер|нужн|постав|полож|вылож|отбер|найд|заполн|сдела|выбер|подготов|дай/iu.test(text) &&
    !/авторск|генератор|аналог|создай (?:новую )?доску/iu.test(text);
}

const words='ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать'.split(' ');
export function quantity(text){
  const digits=text.toLowerCase().replace(/ё/g,'е')
    .replace(/(?:№|номер[ауе]?|огэ)\s*#?\s*\d+/gu,' ').replace(/\d+\s*[-–]?\s*(?:го|й|ый|ое)\s*(?:номер|задан)/gu,' ')
    .split(/[^а-я0-9]+/u).map(w=>/^\d+$/.test(w)?Number(w):['одно','одну'].includes(w)?1:w==='две'?2:words.indexOf(w))
    .filter(n=>n>=0);
  return new Set(digits).size===1?digits[0]:null;
}
const countField={type:'integer',minimum:1,maximum:20};
const validCount=n=>Number.isSafeInteger(n) && n>=1 && n<=20;
const originals='Только подлинники ФИПИ по математике ОГЭ, без повторов. Без отправки.';
const lookup=choice(['task_pick','question'],'task_pick — прочитать каталог. Обязательны source=fipi, number (номер ОГЭ), count (сколько). Если не указаны, выбери question.',
  {source:{type:'string',enum:['fipi']},number:{type:'integer'},count:countField});
const preview=choice(['board_from_pick','question'],'board_from_pick — подготовить выбранный набор к размещению. При неясности question.');
const summaryRow=card=>card.blocks.map(block=>block.value||'').join(' ').slice(0,320);
export function picking(engine,target){
  const {run,guard,decide,event}=engine;
  const selection=run.set={id:crypto.randomUUID(),cards:[],duplicates:0,refilled:false};
  run.target={...target};
  run.constraints={source:'fipi',unique:true,send:false};
  const summary=reason=>({
    set:selection.id,number:run.number,requested:run.count,unique:selection.cards.length,
    duplicates:selection.duplicates,source:'fipi',reason
  });
  const label=()=> 'ФИПИ · ОГЭ №'+run.number+' · '+selection.cards.length+' из '+run.count;
  const detail=()=>selection.cards.map(card=>({code:card.fipi,text:summaryRow(card)}));

  function validate(row){
    fail(row?.id==='oge'+run.number+'-'+row.fipi && /^[A-F0-9]{6}$/i.test(row.fipi) &&
      /^ФИПИ\s/u.test(row.source) && row.blocks?.length &&
      (!row.catalogue || row.catalogue.page==='oge'+run.number) &&
      row.kind!=='manual' && row.answer!=null,'Не подтверждены номер, источник или ключ задания.');
  }
  let full;
  async function replace(w,index){
    const cards=selection.cards;
    fail(Number.isInteger(index) && cards[index] && !run.watch.started,'Подборка изменилась.');
    const exclude=full||cards;
    const rows=await w.catalog('',1,run.number,'fipi',{exclude:structuredClone(exclude)});
    guard();
    if(!rows?.length)return false;
    fail(rows.length===1,'Каталог вернул неверное количество.');
    const row=rows[0];
    validate(row);
    if(exclude.some(c=>c.id===row.id || JSON.stringify(c.blocks)===JSON.stringify(row.blocks)))return false;
    cards[index]=structuredClone(row);
    if(full)full[index]=cards[index];
    event('catalog','ok','replace');
    return true;
  }
  function restore(){
    if(!full || full.length<=selection.cards.length)return false;
    const previous=run.count;
    selection.cards=full.slice();
    run.count=full.length;
    event('adjust','ok',previous+' → '+run.count);
    return true;
  }
  async function read(w,more){
    const cards=selection.cards;
    if(more){
      fail(!selection.refilled,'Повторный добор недоступен.');
      selection.refilled=true;
    }
    const needed=run.count-cards.length;
    let rows;
    try{rows=await w.catalog('',needed,run.number,'fipi',{exclude:structuredClone(cards)});}
    catch{throw Error('Поиск в каталоге не завершён. Количество доступных заданий неизвестно.');}
    guard();
    fail(Array.isArray(rows) && rows.length<=needed,'Каталог вернул неверное количество.');
    const seen=new Set(cards.map(row=>JSON.stringify(row.blocks)));
    for(const row of rows){
      validate(row);
      const key=JSON.stringify(row.blocks);
      if(seen.has(key) || cards.some(c=>c.id===row.id || c.fipi===row.fipi)){
        selection.duplicates++;
        continue;
      }
      seen.add(key);
      cards.push(structuredClone(row));
    }
    event(more?'refill':'catalog','ok',cards.length===run.count?'complete':'short');
  }
  async function start(w){
    const requested=quantity(run.request);
    const numbers=[...run.request.matchAll(/(?:№|номер[ауе]?|огэ)\s*#?\s*(\d+)/giu)];
    const number=numbers[0]?.[1];
    fail(target?.kind==='board','Сначала выберите личную доску.');
    const named=run.request.match(/доск[уе]\s+[«"]([^»"]+)[»"]/iu)?.[1] ||
      run.request.match(/доск[уе]\s+([А-ЯЁ][а-яёА-ЯЁ0-9 -]*)(?:[.!?,]|$)/u)?.[1]?.trim();
    fail((!named || named===target.name) && !/(?:другую|новую|иную|вторую|другой)\s+доск/iu.test(run.request),'Название отличается от выбранной доски. Выберите нужную доску заново.');
    fail(!/не\s+(?:перенос|добав|размещ|встав|запис)|егэ|не\s+на\s+дос/iu.test(run.request),'Уточните действие с доской.');
    if(!run.watch)run.watch=await w.inspect(target);
    guard();
    if(new Set(numbers.map(m=>m[1])).size!==1 || !validCount(requested)){
      run.missing=number && numbers.length===1 && requested===null?'count':!number && validCount(requested)?'number':'both';
      return false;
    }
    run.missing=null;
    guard();
    const args=await decide('plan',lookup,{constraints:originals,selected:true},run.request,a=>
      a.kind==='question' || (a.source==='fipi' && validCount(a.count) && a.count===requested &&
        [6,7,8,9,10,12,13,14,19].includes(a.number) && a.number===Number(number)) ||
        'Сверьте с просьбой количество, источник и номер ОГЭ.');
    fail(args.kind==='task_pick','Уточните номер ОГЭ и количество заданий в новом поручении.');
    run.number=args.number;
    run.count=run.originalCount=args.count;
    Object.assign(run.constraints,{number:args.number,count:args.count});
    return true;
  }
  function supplement(text){
    // Продолжение без нового адресата, смены источника или неявной команды на запись.
    const short=text.trim().toLowerCase().replace(/[.!?]$/u,'');
    if(run.missing==='count' && /^(?:возьми |нужно )?[а-яё0-9]+(?: задан(?:ия|ий|ие))?$/u.test(short) && validCount(quantity(short))){
      run.request+=' Количество заданий '+quantity(short)+'.';
    }else if(run.missing==='number' && /^(?:№|номер)?\s*\d{1,2}$/u.test(short)){
      run.request+=' Номер ОГЭ №'+short.match(/\d+/u)[0]+'.';
    }else return false;
    return true;
  }
  async function next(){
    const full=selection.cards.length===run.count;
    const more=!selection.refilled && selection.cards.length>0;
    const kinds=more?['task_more','question']:['question'];
    const tool=full?preview:choice(kinds,'При недоборе task_more — один добор с исключением повторов, question — уточнить количество у преподавателя.');
    const action=await decide('next',tool,summary(full?'complete':more?'short':'exhausted'),run.request);
    return {board_from_pick:'preview',question:'question',task_more:'refill'}[action.kind];
  }
  async function refine(text){
    if(/доск|замен|последн|вместо|генератор|отправ|друг|номер|№|не\s+(?:добав|остав)|кроме|пропус|исключ/iu.test(text))
      return 'unsupported';
    const n=quantity(text);
    const available=selection.cards.length;
    const change=choice(['take','question','cancel'],'take — оставить первые count из найденных по просьбе преподавателя. cancel — отменить. Иначе question.',{count:countField});
    const result=await decide('clarify',change,summary('teacher'),text,a=>a.kind!=='take' ||
      (validCount(a.count) && a.count<=available && (a.count===n ||
        n===null && /эти|найденн|все/iu.test(text) && a.count===available)) || 'Не меняй состав или количество без прямого указания.');
    if(result.kind==='cancel')return 'cancel';
    if(result.kind!=='take')return 'question';
    return take(result.count);
  }
  function take(count){
    fail(validCount(count) && count<=selection.cards.length,'Уточните количество.');
    const change=run.count+' → '+count;
    run.count=count;
    full??=selection.cards.slice();
    selection.cards=selection.cards.slice(0,run.count);
    event('adjust','ok',change);
    return 'preview';
  }
  async function prepare(w,progress){
    const rows=selection.cards;
    fail(rows.length===run.count && validCount(run.count),'Количество заданий не подтверждено.');
    run.watch.ids=rows.map(c=>c.id);
    const call={name:'picked_cards',args:{cards:rows,title:'ФИПИ · ОГЭ №'+run.number}};
    const prepared=await w.prepareBoard(run.id,target,call,'',progress,guard,run.watch);
    guard();
    event('preview','ok');
    return prepared;
  }
  return {replace,restore,available:()=>full?.length,start,supplement,read,next,refine,take,prepare,label,detail};
}
