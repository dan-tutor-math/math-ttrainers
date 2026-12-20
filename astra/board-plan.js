import {authorCards,matches,requestModel,reviewAuthorCards} from './agent.js?v=semantic1';
import {quantity} from './harness-pick.js?v=semantic1';

const str={type:'string'};
const integer={type:'integer'};
const formats=['interactive','image','text'];
const sources=['fipi','generator','author'];
const fail=(ok,message)=>{if(!ok)throw Error(message);};
const norm=text=>String(text||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/gu,' ');
const taskWords=/задани|задач|пример|упражнен|уравн|карточ|банк|фипи|огэ|тренаж/iu;
const verbs=/добав|размест|помест|перенес|полож|встав|подбер|подбир|собер|придум|состав|созда|сдела|возьм|подготов|дай|нужн|хочу/iu;
const sourceWords=/фипп?и|банк|генератор|придум|авторск|сгенерир|сво[ихёяе]+\s+(?:задани|пример|задач)|самостоятельно/iu;
const clauses=text=>text.split(/(?:^|\s)(?:сначала|затем|потом|после этого|далее|следом|а ещ[её]|и ещ[её])(?:\s|[,.:])|[;\n]+|(?:^|\s)\d+\)\s*/iu)
  .map(part=>part.trim().replace(/^[,.;\s]+|[,.;\s]+$/gu,'')).filter(Boolean);
const conditions=text=>text.replace(/доск[ауеи]\s+[«"][^»"]+[»"]/giu,'');
// Ссылка на уже подготовленный набор — следующий шаг того же блока.
const dependent=part=>/(?:размест|помести|добав|перенес|встав|полож)\S*\s+(?:(?:все|всё)\s+)?(?:эти|те же|их|найденн\S*|подобранн\S*|полученн\S*)/iu.test(part) && !sourceWords.test(part);
const taskClause=clause=>{
  const part=conditions(clause);
  return !dependent(part) && (taskWords.test(part)||sourceWords.test(part)) &&
    (quantity(part)!=null || sourceWords.test(part)&&verbs.test(part));
};

// Обнаружение нескольких самостоятельных блоков до обработчика одной подборки.
// «Подбери и добавь» — один блок, а разные количества и источники — несколько.
export function compoundBoardRequest(text,target){
  if(!/доск[ауеи]|досок|холст/iu.test(text) && target?.kind!=='board')return false;
  if(!taskWords.test(text))return false;
  const parts=clauses(text).filter(taskClause);
  if(parts.length>1)return true;
  const mixed=/фипп?и|банк|генератор/iu.test(conditions(text))&&/придум|авторск|самому|самостоятельно состав|сво[ихёяе]+\s+(?:задач|задани|пример)/iu.test(conditions(text));
  return mixed && quantity(text)===null;
}

const blockSchema={type:'object',additionalProperties:false,required:['instruction','source','count','format'],properties:{
  instruction:{...str,description:'Дословный фрагмент поручения, содержащий условие этого блока. Сохрани тему, ограничения и формат.'},
  source:{...str,enum:sources,description:'fipi — подлинники из банка ОГЭ, generator — штатный генератор, author — новые авторские задания.'},
  number:{...integer,minimum:1,maximum:25,description:'Номер ОГЭ для банка или генератора. Для авторских пропусти.'},
  count:{...integer,minimum:1,maximum:20},
  format:{...str,enum:formats,description:'interactive — поле ответа; image — статическая картинка; text — текст. По умолчанию interactive.'}
}};
export const compositionTool={name:'clarify',description:'Разбить одно поручение на все самостоятельные блоки заданий для одной доски. Для каждой части сохранить источник, условие, количество, формат, порядок. Уточнить вопрос, если данных не хватает.',parameters:{
  type:'object',additionalProperties:false,required:['kind'],properties:{
    kind:{...str,enum:['board_plan','question']},text:notEmpty(),
    blocks:{type:'array',minItems:2,maxItems:8,items:blockSchema}
  }
}};
function notEmpty(){return {...str,description:'Один точный вопрос к преподавателю при неоднозначности.'};}

function explicitFormat(text){
  text=text.replace(/не\s+(?:в виде\s+)?(?:картинк\S*|изображени\S*|скриншот\S*)/giu,'');
  if(/интерактивн|с (?:полем|полями|местом) (?:для )?(?:ввода|ответа)|с проверкой ответ/iu.test(text))return 'interactive';
  if(/картинк|изображени|скриншот/iu.test(text))return 'image';
  if(/(?:простым|обычным) текстом|в виде текста|текстов\S* блок/iu.test(text))return 'text';
}
function sourceFlags(text){
  const cleaned=text.replace(/не\s+(?:из\s+)?(?:авторск\S*|банк\S*|фипп?и|генератор\S*)/giu,'');
  const author=/придум|авторск|сво[ихёяе]+\s+(?:задани|пример|задач)|самому|самостоятельно состав/iu.test(cleaned);
  const generator=/генератор/iu.test(cleaned);
  const bank=/фипп?и|банк/iu.test(cleaned);
  return [author&&'author',generator&&'generator',bank&&'fipi'].filter(Boolean);
}
function explicitSource(text){
  const flags=sourceFlags(text);
  return flags.length===1?flags[0]:null;
}
function normalizeBlock(block,part){
  // Числа и явно названные форматы берём из дословного фрагмента самой
  // реплики. Модель разделяет цели, а не переопределяет условия учителя.
  const count=quantity(part),source=explicitSource(part),format=explicitFormat(part);
  if(count!==null)block.count=count;
  else if(typeof block.count==='string' && /^\d+$/.test(block.count))block.count=Number(block.count);
  if(source)block.source=source;
  if(format)block.format=format;
  else if(block.format==null)block.format='interactive';
  if(block.source==='author')delete block.number;
  else{
    const numbers=[...part.matchAll(/(?:№|номер[ауе]?)\s*(\d+)/giu)].map(m=>Number(m[1]));
    if(numbers.length===1)block.number=numbers[0];
    else if(typeof block.number==='string' && /^\d+$/.test(block.number))block.number=Number(block.number);
  }
}
export function validateComposition(value,request){
  fail(value && typeof value==='object' && !Array.isArray(value),'Не удалось проверить состав большого поручения.');
  value=structuredClone(value);
  if(value.kind==='question'){
    fail(matches(value,compositionTool.parameters) && typeof value.text==='string' && value.text.trim() && !value.blocks,'Уточните большое поручение.');
    return {question:value.text.trim()};
  }
  fail(value.kind==='board_plan' && Array.isArray(value.blocks) && value.blocks.length>=2 && value.blocks.length<=8 && !value.text,'Не получены все блоки поручения.');
  const updates=[...request.matchAll(/\nУточнение преподавателя(?: для блока (\d+))?:\s*([\s\S]*?)(?=\nУточнение преподавателя(?: для блока \d+)?:|$)/gu)];
  const originalRequest=updates.length?request.slice(0,updates[0].index):request;
  const names=[...request.matchAll(/доск[ауеи]\s+[«"]([^»"]+)[»"]/giu)].map(m=>norm(m[1]));
  fail(new Set(names).size<=1,'Сформулируйте полное поручение с одной доской для всех блоков.');
  const original=norm(originalRequest),ranges=[];
  function checkBlock(block,part){
    part=conditions(part);
    normalizeBlock(block,part);
    fail(matches(block,blockSchema),'Не удалось проверить параметры отдельного блока.');
    if(block.source!=='author'){
      fail([6,7,8,9,10,12,13,14,19].includes(block.number),'Выберите доступный номер ОГЭ для банка или генератора (6, 7, 8, 9, 10, 12, 13, 14, 19).');
      fail(block.format!=='text','Для задач из банка или генератора выберите картинку или карточку с ответом.');
      const numbers=[...part.matchAll(/(?:№|номер[ауе]?)\s*(\d+)/giu)].map(m=>Number(m[1]));
      fail(numbers.length<=1 && (!numbers.length||numbers[0]===block.number),'Номер из банка отличается от запроса.');
      if(/кроме|исключ|аналог|сложност|подтип|только\s+с\s+|только\s+без\s+|квадратн|линейн/iu.test(part))
        fail(/линейн/iu.test(part) && block.number===9 && !/кроме|исключ|аналог|сложност|подтип|только/iu.test(part),'Уточните точный тип заданий из банка перед подготовкой этого блока.');
    }else fail(block.number===undefined,'Номер банка не относится к авторскому блоку.');
  }
  for(const block of value.blocks){
    fail(block && typeof block==='object' && !Array.isArray(block) && typeof block.instruction==='string','Не получено условие блока.');
    const part=norm(block.instruction);
    fail(!dependent(part),'Размещение уже выбранных заданий входит в предыдущий блок.');
    const position=original.indexOf(part,ranges.at(-1)?.end||0);
    fail(part && position>=0,'Сверьте порядок и дословные условия всех блоков.');
    ranges.push({start:position,end:position+part.length});
    checkBlock(block,part);
  }
  for(const clause of clauses(originalRequest)){
    if(!taskClause(clause)){
      fail(!/отправ|разошл|выда[йт]|удал|обнови расписани|создай\s+(?:новую\s+)?доску/iu.test(clause),
        'Уточните отдельное действие за пределами подготовки заданий на одной доске.');
      continue;
    }
    const part=norm(clause),at=original.indexOf(part),end=at+part.length;
    const overlaps=ranges.flatMap((r,i)=>r.start<end&&r.end>at?[i]:[]);
    fail(overlaps.length,'Один из самостоятельных блоков пропущен.');
    if(overlaps.length===1){
      fail(sourceFlags(conditions(part)).length<=1,'В одном блоке оказались разные источники заданий.');
      // Если модель процитировала только часть одного блока, берём всю
      // исходную реплику этого блока, включая его условия после запятой.
      const i=overlaps[0];
      if(ranges[i].start>=at && ranges[i].end<=end){
        value.blocks[i].instruction=clause;
        checkBlock(value.blocks[i],part);
      }
    }else{
      let uncovered=part;
      for(const i of overlaps){
        const fragment=norm(value.blocks[i].instruction);
        uncovered=uncovered.replace(fragment,' ');
      }
      fail(!/[\p{L}\p{N}]/u.test(uncovered.replace(/(?<!\p{L})(?:и|также|пожалуйста|сначала|потом|затем|далее|после этого)(?!\p{L})/giu,'')),'Не удалось подтвердить все ограничения составного блока.');
    }
  }
  // Уточнение недобора привязано к исходному номеру блока. Старые
  // параметры не имеют приоритета над явно исправленным количеством.
  for(const [,index,answer] of updates){
    if(!index){
      fail(!/вместо|замени|поменяй|исправь количество|не\s+\d+\s*,?\s*а\s+\d+/iu.test(answer),
        'Укажите полное изменённое поручение или уточните, какой блок меняется.');
      continue;
    }
    const block=value.blocks[Number(index)-1];
    fail(block,'Не подтверждён номер уточняемого блока.');
    fail(!/вместо|не\s+\d+|убери ограничен|любые типы|другой тип/iu.test(answer)||quantity(answer)!==null,
      'Укажите новое количество или сформулируйте изменённый блок целиком.');
    const source=explicitSource(answer);
    fail(!source||source===block.source,'Для смены источника сформулируйте всё новое поручение.');
    checkBlock(block,norm(answer));
    block.instruction+='\nПоследнее уточнение преподавателя: '+answer.trim();
  }
  fail(matches(value,compositionTool.parameters),'Не удалось проверить состав большого поручения.');
  const total=value.blocks.reduce((sum,block)=>sum+block.count,0);
  fail(total<=60,'В одном поручении можно подготовить до 60 заданий.');
  return {blocks:value.blocks.map(block=>({...block})),total};
}

// Повторяем только ответ, который шлюз явно отклонил по форме или длине.
// Для генерации короткого набора допустимо снизить усилие при переполнении.
function recoverable(error){return /достиг лимита длины|достиг ограничения длины|неподдерживаемые действия|незавершённые действия|нет однозначного ответа модели/iu.test(error?.message||'');}
function retrySession(session,issue){
  if(/длин/iu.test(issue) && session.info.reasoningEfforts?.includes('low'))return {...session,reasoningEffort:()=> 'low'};
  return session;
}
export async function planComposition(session,request,notify=()=>{}){
  const system='Разбери всё поручение преподавателя на последовательные блоки заданий. Один блок — один источник, количество и способ размещения. '+
    'Сохрани все условия, в том числе числа и форматы; instruction копируй дословно из исходного запроса, оставляя блоки в том же порядке. '+
    'Номер ОГЭ указывай для банка/генератора. Придумай, составь сам, авторские — source=author, генератор только при явной просьбе о штатном генераторе. ФИПИ и авторские задания всегда разные блоки. Если содержание или количество неясно, задай вопрос. '+
    'При уточнении сохрани дословные фрагменты первого поручения; обновлённые условия относятся к указанному блоку. Это только план, действия ещё не выполнены.';
  let issue='';
  for(let attempt=0;attempt<2;attempt++){
    notify('Разбираю все части поручения…');
    let reply;
    try{
      reply=await requestModel(retrySession(session,issue),[compositionTool],[{role:'system',content:system+(issue?' Исправь: '+issue+' Верни только короткий структурированный план.':'')},{role:'user',content:request}],()=>{},true,false);
    }catch(error){
      if(!recoverable(error))throw error;
      issue=error.message;
      continue;
    }
    try{
      fail(reply.calls.length===1 && reply.calls[0].name==='clarify','Верни один план целиком.');
      return validateComposition(JSON.parse(reply.calls[0].arguments),request);
    }catch(error){issue=error.message;}
  }
  return {question:issue+' Уточните, как разбить поручение на блоки.'};
}

export async function generateBlock(session,block,notify=()=>{},initialIssue=''){
  const schema=structuredClone(authorCards);
  schema.parameters.properties.format={...str,enum:[block.format],description:'Служебное значение. Mathh оформит готовый текст в запрошенном виде.'};
  const instruction=conditions(block.instruction).replace(/(?:в виде |как )?(?:картинк(?:ой|ами)|изображени(?:ем|ями))|(?:с пол(?:ем|ями)|с местом) для ответа|с проверкой ответ(?:а|ов)/giu,'').trim();
  schema.parameters.properties.items.minItems=block.count;
  schema.parameters.properties.items.maxItems=block.count;
  schema.parameters.required=['items','format'];
  if(block.format==='interactive')schema.parameters.properties.items.items.required=['prompt','answer'];
  let issue=initialIssue;
  for(let attempt=0;attempt<2;attempt++){
    notify('Готовлю авторские задания · '+block.count+'…');
    let reply;
    try{
      reply=await requestModel(retrySession(session,issue),[schema],[{role:'system',content:'Составь ровно '+block.count+' разных авторских заданий для указанной части поручения. '+
        'Сохрани тему и уровень. Напиши обычные текстовые условия, например «Вычислите 1/3 + 1/4», а для сюжетной задачи укажи все числа в тексте. Mathh сам оформит условия в запрошенном виде. '+
        (block.format==='interactive'?'Каждое задание должно требовать один однозначный короткий ответ. Если не просят другое, для уравнений — один корень x, для сравнения — один знак <, > или =. В answer запиши только значение (например 6, 3/4 или >), без LaTeX, объяснений и самого уравнения. ':'')+
        'Вызови author_cards: items — массив ровно '+block.count+' объектов, каждый содержит prompt'+(block.format==='interactive'?' и answer':'')+'. Не вставляй рассуждения, ключи или ссылки на рисунок в prompt.'+(issue?' Исправь: '+issue+' Верни только короткий вызов, без объяснений.':'')},{role:'user',content:instruction}],()=>{},true,false);
    }catch(error){
      if(!recoverable(error))throw error;
      issue=error.message;
      continue;
    }
    let args;
    try{
      fail(reply.calls.length===1 && reply.calls[0].name==='author_cards','Верни один набор авторских заданий.');
      args=JSON.parse(reply.calls[0].arguments);
      if(typeof args.items==='string'){
        try{args.items=JSON.parse(args.items);}catch{}
      }
      fail(matches(args,schema.parameters)&&args.items.length===block.count && args.format===block.format,
        'items должен быть массивом ровно '+block.count+' отдельных объектов с условиями.');
      fail(args.items.every(row=>row.prompt.trim() && row.prompt.length<=1800 &&
        !/(?:на рисунке|на изображении|как показано на (?:рисунке|картинке)|tool call|assistant message|system message|вызов инструмента)/iu.test(row.prompt) &&
        (block.format!=='interactive'||row.answer?.trim()&&row.answer.length<=280&&!row.issue?.trim())) &&
        new Set(args.items.map(row=>norm(row.prompt))).size===block.count,
        'Условия должны быть разными, без ссылок на рисунки, внутренних рассуждений и слишком длинного текста. Для карточек нужны короткие ключи.');
    }catch(error){issue=error.message;continue;}
    const reviews=[];
    if(block.format==='interactive'){
      const remaining=args.items.map(item=>item.prompt.trim());
      try{
        notify('Сверяю ключи авторских заданий…');
        while(remaining.length){
          const batch=[remaining.shift()];
          while(remaining.length && JSON.stringify([...batch,remaining[0]]).length<=4500)batch.push(remaining.shift());
          const verdicts=await reviewAuthorCards(retrySession(session,issue),batch);
          batch.forEach((prompt,i)=>reviews.push({prompt,verdict:verdicts[i]}));
        }
      }catch(error){
        if(!recoverable(error)&&!error.message?.startsWith('Не удалось сверить ключи.'))throw error;
        issue=error.message;continue;
      }
    }
    return {...block,call:{name:'author_cards',args},reviews};
  }
  throw Error(issue);
}

// Авторские блоки не зависят друг от друга и ничего не пишут на доску.
// Для облачного транспорта, подтвердившего пакетные вызовы, готовим по два.
export async function prepareComposition(session,plan,notify=()=>{}){
  const blocks=plan.blocks.slice();
  const parallel=session.info.cloud===true && session.info.multiple===true;
  const indices=blocks.flatMap((block,index)=>block.source==='author'?[index]:[]);
  const width=parallel?2:1;
  for(let i=0;i<indices.length;i+=width){
    const group=indices.slice(i,i+width);
    const results=await Promise.allSettled(group.map(index=>generateBlock(session,blocks[index],notify)));
    for(const [offset,result] of results.entries()){
      if(result.status==='rejected')throw result.reason;
      blocks[group[offset]]=result.value;
    }
  }
  return {...plan,blocks};
}
