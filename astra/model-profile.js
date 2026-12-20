// Объявления транспорта и наблюдения модели разделены. Отсутствие поля не означает отказ.
const flag=value=>typeof value==='boolean'?value:null;
const natural=value=>Number.isSafeInteger(value) && value>0?value:null;
const observed=new WeakMap();
export function profile(info){
  const cloud=info.cloud===true;
  const seen=observed.get(info)||{};
  const attachments=info.attachments;
  return {
    id:info.model,execution:cloud?'cloud':'local',transport:cloud?(info.provider||'gigachat'):'mac',
    route:info.external?'mac-mcp':cloud?(info.provider==='openrouter'?(info.viaMac?'mac-relay':'cloud-worker'):'cloud.ru'):'mac-bridge',
    protocol:'ndjson',declared:{
      // Старый мост без авторских карточек умеет выполнять базовые команды доски.
      tools:flag(info.tools)??(cloud || info.authorCards===true?flag(info.authorCards):null),
      authorCards:flag(info.authorCards),answers:flag(info.answerFields),stream:flag(info.stream),
      batch:cloud?flag(info.multiple):false,files:attachments && typeof attachments==='object'?Object.keys(attachments):null,
      effort:Array.isArray(info.reasoningEfforts)?info.reasoningEfforts.slice():null
    },
    verified:{stream:null,tools:null,structured:null,single:null,batch:null,usage:null,files:null,vision:null,effort:null,...seen},
    contextTokens:natural(info.contextTokens),outputTokens:natural(info.outputTokens),price:null
  };
}
export function identify(info){
  if(!info?.model || typeof info.model!=='string')throw Error('Не удалось проверить модель.');
  // Пересчитываем при чтении, чтобы повторное подключение не унаследовало чужую проверку.
  Object.defineProperty(info,'capabilities',{configurable:true,get:()=>profile(info)});
  return info;
}
export function usageOf(value){
  const input=value?.prompt_tokens,output=value?.completion_tokens;
  if(![input,output,input+output].every(n=>Number.isSafeInteger(n) && n>=0) ||
    value.total_tokens!=null && value.total_tokens!==input+output)return null;
  return {input,output};
}
export function observe(info,result){
  const seen=observed.get(info)||{};
  for(const key of ['stream','tools','structured','single','batch','usage','effort'])if(result[key]===true)seen[key]=true;
  observed.set(info,seen);
}
export function validateTransport(info,tools,multiple,effort){
  const {declared}=profile(info);
  if(tools.length && declared.tools===false)throw Error('Подключение не поддерживает команды.');
  if(declared.authorCards===false && tools.some(t=>['author_cards','review_author_cards'].includes(t.name)))
    throw Error('Авторские карточки недоступны на этом подключении.');
  if(multiple && declared.batch===false)throw Error('Пакет команд недоступен.');
  if(effort && declared.effort && !declared.effort.includes(effort))throw Error('Выбранное усилие недоступно.');
  if(tools.some(t=>['board_fill_answers','board_check_answers'].includes(t.name)) && declared.answers!==true)
    throw Error('Редактирование ответов не подтверждено.');
}
