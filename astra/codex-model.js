// Имя файла сохранено для совместимости со старой панелью. Один выбор для обоих чатов.
const nameOf=item=>String(item.name||item.model).replace(/^gpt-(\d+(?:\.\d+)?)-/i,'GPT-$1 ');
const levelNames={none:'Отключено',on:'Включено',low:'Низкое',medium:'Среднее',high:'Высокое',
  xhigh:'Очень высокое',max:'Максимальное',ultra:'Ультра',persistent:'Длительное'};
export function effortName(info,value){
  if(value==='')return 'Авто';
  if(Object.hasOwn(levelNames,value))return levelNames[value];
  return info.effortNames?.[value]||value||'Усилие недоступно';
}
export function agentLevels(info){
  const next=[...info.reasoningEfforts];
  if(next.length && !info.defaultReasoningEffort)next.unshift('');
  return next;
}
function read(key){
  try{return localStorage.getItem(key);}catch{return null;}
}
function remember(key,value){
  try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key);}catch{}
}
export async function agentChoices(info,key,profile,configure,guard){
  const models=profile.models||[];
  const main=models.find(item=>item.model===profile.model)||profile;
  const storage='mathh:'+info.agentIdentity+'-model:'+key;
  const named=item=>item.model && !(item.model==='default' && info.model==='claude-code');
  const choices=new Map([['','По умолчанию'+(named(main)?' · '+nameOf(main):'')]]);
  for(const item of models)if(named(item))choices.set(item.model,nameOf(item));
  let selected='',notice='';
  function apply(id,item){
    selected=id;
    info.backendModel=item.model;
    info.agentLabel=info.label+(models.length && named(item)?' · '+nameOf(item):'');
    info.reasoningEfforts=item.efforts;
    info.effortNames=item.effortNames||{};
    info.defaultReasoningEffort=item.defaultEffort;
    notice=profile.reason || (!models.length?'Панель не передала список моделей. Используется настройка клиента.':'');
    if(!item.efforts.length)notice+=' Агент не сообщил доступные уровни усилия.';
    else if(item.efforts.length===1)notice+=' Усилие задано агентом · '+effortName(info,item.efforts[0])+'.';
  }
  async function choose(id,signal){
    guard();
    if(!choices.has(id))throw Error('Модель недоступна. Подключитесь заново.');
    const item=id?models.find(entry=>entry.model===id):main;
    if(item.lazy){
      const updated=await configure(id,signal);
      guard();
      signal?.throwIfAborted();
      if(updated.model!==id || !Array.isArray(updated.efforts))throw Error('Не удалось проверить модель.');
      Object.assign(item,updated);
    }
    apply(id,item);
    remember(storage,id);
  }
  const saved=read(storage);
  apply('',main);
  if(saved){
    try{await choose(saved);}
    catch{
      // Не запираем преподавателя в цикле повторных подключений к пропавшей модели.
      guard();
      notice='Сохранённая модель недоступна. Выбрана модель по умолчанию. '+notice;
    }
  }
  const effortKey=()=>storage+':effort:'+JSON.stringify(info.backendModel);
  return {choices,choose,label:info.label,agent:info.model,get value(){return selected;},
    get notice(){return notice.trim();},
    get effort(){return read(effortKey());},
    set effort(value){remember(effortKey(),value);},
    needsLookup:id=>models.some(item=>item.model===id && item.lazy)};
}

export function bindHomeAgent(field,session,refresh,lookup){
  const picker=session.agentPicker;
  if(!picker)return;
  const {agent,label}=picker;
  const original=field.querySelector('option[value="'+agent+'"]');
  const previous=original.textContent;
  const reconnect='Подключить заново · '+previous;
  if(picker.choices.size<2){
    const retry=new Option(reconnect,agent+'-reconnect');
    original.after(retry);
    session.signal.addEventListener('abort',()=>retry.remove(),{once:true});
    return;
  }
  const group=document.createElement('optgroup');
  group.label=label;
  group.dataset.submenu='';
  for(const [id,title] of picker.choices){
    const option=new Option(title);
    option.dataset.backend=id;
    group.append(option);
  }
  function mark(){
    for(const option of group.children){
      const id=option.dataset.backend;
      option.value=id===picker.value?agent:agent+':'+id;
    }
    field.value=agent;
  }
  original.value=agent+'-reconnect';
  original.textContent=reconnect;
  original.parentElement.before(group);
  mark();
  session.signal.addEventListener('abort',()=>{
    group.remove();
    original.value=agent;
    original.textContent=previous;
  },{once:true});
  return option=>{
    if(!group.contains(option))return false;
    const id=option.dataset.backend;
    if(!field.disabled)lookup(picker,id,()=>{
      if(!session.signal.aborted){mark();refresh();}
    });
    mark();
    return true;
  };
}
