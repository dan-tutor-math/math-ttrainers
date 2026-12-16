const string={type:'string'};
const list=items=>({type:'array',items});
const spec=(name,description,props)=>({name,description,parameters:{
  type:'object',properties:props,required:Object.keys(props),additionalProperties:false
}});
function toolsFor(context) {
  if (!context.board) return [spec('new_board','Создать и открыть одну личную доску. Имя скопируй буквально, без внешних кавычек.',{name:string})];
  return [
    spec('exam_set','Полные варианты математики в указанном порядке, каждый с нового листа, с отдельными ключами. oge — ОГЭ, base — ЕГЭ базового уровня.',{exams:list({type:'string',enum:['oge','base']})}),
    spec('type_sheets','Тематические листы ОГЭ по разным типам. numbers — все номера заданий в нужном порядке. zoom — масштаб в процентах.',{numbers:list({type:'integer',minimum:6,maximum:14}),zoom:{type:'integer'}}),
    spec('monomial_sheet','Составить новый набор на умножение одночленов по уровням сложности. counts — три количества примеров по блокам. Показать карточку и ключ перед добавлением единого изображения.',{title:string,counts:list({type:'integer'})}),
    ...(context.image?[spec('interactive_copy','Превратить последние показанные одночлены в отдельные интерактивные задания без изменения примеров. Исходная картинка остаётся.',{})]:[])
  ];
}
const instructions='Ты Астра в Mathh. Обязательно вызови ровно одну функцию. Отвечай преподавателю по-русски. При поручении выбери одну функцию и вызови её сразу. На вопрос отвечай словами. Если нет нужной функции или данных, уточни. У функций есть предпросмотр, подтверждение и проверка результата. Не утверждай, что что-либо выполнено. Числа и порядок бери из запроса, диапазоны разверни. Масштаб по умолчанию 200 процентов. Не меняй названия и не добавляй параметры.';
export async function ask(session,context,history,text,agent,onText) {
  const tools=agent?[...toolsFor(context),spec('clarify','Только для вопроса, неподдерживаемой операции или недостающих данных. Не сообщай о записи.',{text:string})]:[];
  const state=context.board?'Открыта личная доска этого диалога.'+(context.image?' Сохранён набор для интерактивной копии.':''):'Личная доска ещё не создана.';
  const messages=[{role:'system',content:agent?instructions+' '+state:'Ты Астра в Mathh. Отвечай по-русски. В режиме чата доступно только обсуждение.'},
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
