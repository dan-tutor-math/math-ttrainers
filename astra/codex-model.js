// Полный список даёт Codex на Mac только после подтверждения доступа.
// Запоминаем выбор преподавателя, но не разрешение и не перечень моделей.
const nameOf=item=>String(item.name||item.model).replace(/^gpt-(\d+(?:\.\d+)?)-/i,'GPT-$1 ');
export function codexChoices(session){
  const {info,signal}=session;
  const models=info.codexModels;
  const main=models?.find(item=>item.model===info.codexDefault);
  if(!main || !info.external || info.model!=='codex')return;
  const storage='mathh:codex-model:'+session.key;
  const choices=new Map([['','По умолчанию · '+nameOf(main)]]);
  for(const item of models)choices.set(item.model,nameOf(item));
  let selected='';
  function apply(id){
    const item=models.find(entry=>entry.model===id)||main;
    selected=id;
    info.backendModel=item.model;
    info.codexLabel='Codex · '+nameOf(item);
    info.reasoningEfforts=item.efforts;
    info.defaultReasoningEffort=item.defaultEffort;
  }
  let saved;
  try{saved=localStorage.getItem(storage);}catch{}
  apply(choices.has(saved)?saved:'');
  return {
    choices,get value(){return selected;},
    choose(id){
      if(signal.aborted || !choices.has(id))return;
      apply(id);
      try{
        if(id)localStorage.setItem(storage,id);
        else localStorage.removeItem(storage);
      }catch{}
    }
  };
}

// Активный пункт сохраняет значение codex для общего маршрута Harness.
// У остальных временные значения только на время открытого подключения.
export function bindHomeCodex(field,session,refresh){
  const picker=codexChoices(session);
  if(!picker)return;
  const original=field.querySelector('option[value="codex"]');
  const group=document.createElement('optgroup');
  group.label='Codex';
  group.dataset.submenu='';
  for(const [id,title] of picker.choices){
    const option=new Option(title);
    option.dataset.codex=id;
    group.append(option);
  }
  function mark(){
    for(const option of group.children){
      const id=option.dataset.codex;
      option.value=id===picker.value?'codex':'codex:'+id;
    }
    field.value='codex';
  }
  original.value='codex-reconnect';
  original.textContent='Подключить Codex заново';
  original.parentElement.before(group);
  mark();
  session.signal.addEventListener('abort',()=>{
    group.remove();
    original.value='codex';
    original.textContent='Codex';
  },{once:true});
  return option=>{
    if(!group.contains(option))return false;
    if(!field.disabled)picker.choose(option.dataset.codex);
    mark();
    refresh();
    return true;
  };
}
