// Пресет принадлежит преподавателю в этом браузере. В нём нет карточек,
// координат доски или разрешений на их размещение.
const normalize=name=>name.normalize('NFC').trim().replace(/\s+/gu,' ');
const keyOf=name=>normalize(name).toLocaleLowerCase('ru-RU');
const valid=row=>typeof row?.name==='string' && row.name.length<=48 && !!normalize(row.name) &&
  Number.isInteger(row.scale) && row.scale>=40 && row.scale<=150 && row.scale%5===0 &&
  [row.x,row.y].every(n=>Number.isFinite(n) && n>=0 && n<=512) &&
  ['down','right'].includes(row.axis) && typeof row.columns==='boolean';

export function layoutPresets(user,select,signal,onRefresh){
  const key='mathh:astra:layout-presets:v1:'+user;
  const builtIn=new Set(Array.from(select.options,o=>keyOf(o.text)));
  const group=document.createElement('optgroup');
  group.label='Мои пресеты';
  const choices=new Map();
  function read(){
    const items=JSON.parse(localStorage.getItem(key)??'[]');
    if(!Array.isArray(items) || !items.every(valid))throw Error();
    return items;
  }
  function display(items){
    const current=select.value;
    choices.clear();
    group.replaceChildren();
    for(const row of items){
      const id='saved:'+keyOf(row.name);
      const option=new Option(row.name,id);
      const cells=n=>Number(n.toFixed(2)).toLocaleString('ru-RU');
      option.dataset.description=row.scale+'% · '+cells(row.x)+' × '+cells(row.y)+' кл. · '+(row.axis==='down'?'вниз':'вправо');
      choices.set(id,row);
      group.append(option);
    }
    if(items.length)select.prepend(group);
    else group.remove();
    select.value=current.startsWith('saved:') && !choices.has(current)?'custom':current;
  }
  function refresh(){
    try{display(read());}catch{display([]);}
  }
  refresh();
  window.addEventListener('storage',e=>{
    if(e.key!==key && e.key!==null)return;
    refresh();
    onRefresh?.();
  },{signal});

  function write(previous,row){
    try{
      const items=read();
      // В другой вкладке могли заменить пресет, пока здесь открыт вопрос об удалении.
      const index=previous?items.findIndex(item=>JSON.stringify(item)===JSON.stringify(previous)):-1;
      if(previous && index<0)return {error:'Пресет изменился в другой вкладке. Выберите его заново.'};
      if(row){
        if(!row.name)return {error:'Введите название пресета.'};
        if(!valid(row))return {error:'Проверьте название и параметры пресета.'};
        const id=keyOf(row.name);
        if(builtIn.has(id) || items.some((item,i)=>i!==index && keyOf(item.name)===id))
          return {error:'Это название уже занято. Выберите другое.'};
        if(previous)items[index]=row;
        else items.unshift(row);
      }else if(previous)items.splice(index,1);
      else return {error:'Выберите свой пресет.'};
      localStorage.setItem(key,JSON.stringify(items));
      display(items);
      return {id:row?'saved:'+keyOf(row.name):'custom'};
    }catch{
      return {error:'Не удалось сохранить изменения в этом браузере.'};
    }
  }
  return {
    find:id=>choices.get(id),
    current:row=>JSON.stringify(choices.get('saved:'+keyOf(row.name)))===JSON.stringify(row),
    save(name,{x,y,scale,axis,columns},previous){
      return write(previous,{name:normalize(name),x,y,scale,axis,columns});
    },
    remove:previous=>write(previous,null)
  };
}
