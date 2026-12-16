import {assistantName} from './menu.js';
const identity='Ты — '+assistantName+', помощник преподавателя в Mathh. ';
const string={type:'string'};
const list=items=>({type:'array',items});
const spec=(name,description,props)=>({name,description,parameters:{
  type:'object',properties:props,required:Object.keys(props),additionalProperties:false
}});
function toolsFor(context) {
  if (!context.board) return [spec('new_board','Создать и открыть одну личную доску. Имя скопируй буквально, без внешних кавычек.',{name:string})];
  return [
    spec('exam_set','Полные варианты математики в указанном порядке, каждый с нового листа, с отдельными ключами. oge — ОГЭ, base — ЕГЭ базового уровня.',{exams:list({type:'string',enum:['oge','base']})}),
    spec('type_sheets','Один вызов создаёт сразу от 1 до 9 соседних тематических листов ОГЭ на открытой доске. numbers — массив всех номеров в порядке учителя, по одному листу на номер. Функция сама получает все типы из каталога Mathh, выбирает задания и проверяет разметку и поля. Список типов запрашивать не нужно. size — относительный размер задания в процентах, обычно 100. На 20% крупнее — 120, на 20% мельче — 80. Масштаб экрана не учитывай.',{numbers:{...list({type:'integer',minimum:6,maximum:14}),minItems:1,maxItems:9,uniqueItems:true},size:{type:'integer',minimum:75,maximum:150}}),
    spec('monomial_sheet','Составить новый набор на умножение одночленов по уровням сложности. counts — три количества примеров по блокам. Показать карточку и ключ перед добавлением единого изображения.',{title:string,counts:list({type:'integer'})}),
    ...(context.image && !context.image.copied && context.set?.rows?.length
      ?[spec('interactive_copy','Из уже сохранённой карточки автоматически создать '+context.set.rows.length+
        ' интерактивных заданий Mathh с полями и проверкой. Все исходные примеры и ответы доступны инструменту. Он сохраняет изображение, нумерацию и уровни и сам находит место рядом.',{})]:[])
  ];
}
const instructions=identity+'Обязательно вызови ровно одну функцию. Отвечай преподавателю по-русски. При поручении выбери одну функцию и вызови её сразу. На вопрос отвечай словами. Если нет нужной функции или данных, уточни. У функций есть предпросмотр, подтверждение и проверка результата. Не утверждай, что что-либо выполнено. Числа и порядок бери из запроса, диапазоны разверни. Когда просят листы по номерам с разными типами, передай ВСЕ номера одним массивом в type_sheets. Каждый элемент массива задаёт отдельный лист. Инструмент сам видит всю доску и подбирает свободные листы. Размер задания по умолчанию 100 процентов. Эталон при 200% на доске означает размер 100. Не проси менять масштаб. Не меняй названия и не добавляй параметры.';
export async function ask(session,context,history,text,agent,onText) {
  const tools=agent?[...toolsFor(context),spec('clarify','Только для вопроса, неподдерживаемой операции или недостающих данных. Не сообщай о записи.',{text:string})]:[];
  // Достаточно количества и места последнего набора. Примеры и ключи
  // уже есть в инструменте, частные записи с остальной доски модели не нужны.
  let state=context.board?'Открыта личная доска этого диалога.':'Личная доска ещё не создана.';
  if(context.image && context.set?.rows?.length){
    state+=' На этой доске сохранено изображение с '+context.set.rows.length+
      ' примерами умножения одночленов. По уровням — '+context.set.counts.join(', ')+'. Лист ('+
      context.image.col+', '+context.image.row+').';
    state+=context.image.copied?' Для него уже есть интерактивные копии.':
      ' Чтобы превратить эти же примеры в отдельные задания с проверкой, вызови interactive_copy с пустым объектом {}. Все данные уже сохранены, пересылать картинку не требуется.';
  }
  const messages=[{role:'system',content:agent?instructions+' '+state:identity+'Отвечай по-русски. В режиме чата доступно только обсуждение.'},
    ...(agent?[]:history.slice(-5)).flatMap(m=>[{role:'user',content:m.text},{role:'assistant',content:m.result||m.answer||'Без изменений.'}]),
    {role:'user',content:text}];
  const response=await session.post('stream',{tools,messages});
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let buffer='',answer='',model=null;
  const calls=[];
  for (;;) {
    const {value,done}=await reader.read();
    session.guard();
    if (done) break;
    buffer+=decoder.decode(value,{stream:true});
    const lines=buffer.split('\n'); buffer=lines.pop();
    for (const line of lines) {
      if (!line) continue;
      const event=JSON.parse(line);
      if (event.error) throw Error(event.error);
      if (event.text) {answer+=event.text;if (!agent) onText(answer);}
      if (event.call) calls.push(event.call);
      if (event.done) model=event.model;
    }
  }
  if (model!==session.info.model || calls.length>1 || !calls.length && !answer.trim())
    throw Error('Нет однозначного ответа Qwen. Запись отменена.');
  if (!calls.length && agent) throw Error('Qwen не вызвала инструмент. Изменений нет.');
  if (!calls.length) return {answer,model};
  const {name,arguments:raw}=calls[0];
  const params=tools.find(t=>t.name===name)?.parameters;
  const args=JSON.parse(raw);
  if (!params || !args || Array.isArray(args) || typeof args!=='object' ||
      Object.keys(args).some(k=>!params.required.includes(k)) || params.required.some(k=>!Object.hasOwn(args,k)))
    throw Error('Не удалось проверить параметры вызова. Изменений нет.');
  if (name==='clarify') {onText(args.text);return {answer:args.text,model};}
  return {answer,model,call:{name,args}};
}
