// В аккаунт попадают только параметры раскладки. Черновики и права остаются во вкладках.
const normalize=name=>name.normalize('NFC').trim().replace(/\s+/gu,' ');
const keyOf=name=>normalize(name).toLocaleLowerCase('ru-RU');
const valid=row=>typeof row?.name==='string' && row.name.length<=48 && !!normalize(row.name) &&
  Number.isInteger(row.scale) && row.scale>=40 && row.scale<=150 && row.scale%5===0 &&
  [row.x,row.y].every(n=>Number.isFinite(n) && n>=0 && n<=512) &&
  ['down','right'].includes(row.axis) && typeof row.columns==='boolean';

const fields=({name,x,y,scale,axis,columns})=>({name:normalize(name),x,y,scale,axis,columns});
const same=(a,b)=>a && b && a.version===b.version && JSON.stringify(fields(a))===JSON.stringify(fields(b));
const makeRow=row=>({...fields(row),version:crypto.randomUUID()});
const unavailable='Пресеты аккаунта недоступны. Проверьте соединение и откройте схему снова.';
class PresetError extends Error {}

function accountData(settings){
  const data=settings?.harnessLayoutPresets;
  if(data===undefined)return {items:[],imported:[]};
  if(!Array.isArray(data?.items) || !Array.isArray(data.imported) ||
     !data.items.every(row=>valid(row) && typeof row.version==='string') ||
     !data.imported.every(key=>typeof key==='string'))throw Error();
  return {items:data.items.map(row=>({...fields(row),version:row.version})),imported:[...data.imported]};
}

// Метка переноса остаётся после переименования и удаления. Старая вкладка или
// другой браузер с такой же копией не восстановят удалённый пресет при входе.
async function legacyRows(user){
  let raw;
  try{raw=localStorage.getItem('mathh:astra:layout-presets:v1:'+user);}catch{return [];}
  if(!raw)return [];
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows) || !rows.every(valid))throw new PresetError('Не удалось прочитать старые пресеты этого браузера.');
  return Promise.all(rows.map(async item=>{
    const row=fields(item);
    const bytes=new TextEncoder().encode(JSON.stringify(row));
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return {row,key:Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')};
  }));
}

export function layoutPresets(user,select,signal,{valid:active,changed,notice}){
  // В уже открытой вкладке редактор выпуска 95 ждёт синхронный ответ.
  // Не показываем там ложное подтверждение до обновления страницы.
  if(!active){
    const retry=()=>({error:'Обновите страницу, чтобы сохранять пресеты в аккаунте.'});
    return {find:()=>undefined,save:retry,remove:retry};
  }
  const builtIn=new Set(Array.from(select.options,o=>keyOf(o.text)));
  const group=document.createElement('optgroup');
  group.label='Мои пресеты';
  const choices=new Map();
  const channel=new BroadcastChannel('mathh:astra:layout-presets:'+user);
  const current=()=>!signal.aborted && active();
  const guard=()=>{if(!current())throw Error();};
  let started=false,queue=Promise.resolve();
  function enqueue(work){
    queue=queue.then(work,work);
    return queue;
  }
  async function checkOwner(){
    guard();
    const owner=await window.CabinetCloud.currentUser();
    guard();
    if(!user || owner?.id!==user || !(owner.app_metadata?.is_owner===true || owner.app_metadata?.mathh_role==='teacher'))
      throw new PresetError('Войдите в аккаунт преподавателя.');
  }
  function taken(items,name,except=-1){
    const id=keyOf(name);
    return builtIn.has(id) || items.some((item,i)=>i!==except && keyOf(item.name)===id);
  }
  async function change(edit){
    await checkOwner();
    const settings=await window.CabinetCloud.changeSettings(user,latest=>{
      // При конфликте CabinetCloud повторит только эту операцию на свежей версии.
      guard();
      const data=accountData(latest);
      edit(data);
      return {...latest,harnessLayoutPresets:data};
    });
    if(!signal.aborted)channel.postMessage('refresh');
    guard();
    return accountData(settings);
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
    started=true;
    return enqueue(async()=>{
      try{
        await checkOwner();
        let data=accountData(await window.CabinetCloud.getSettings(user));
        guard();
        let legacy=[];
        let warning='';
        try{legacy=await legacyRows(user);}catch(e){warning=e instanceof PresetError?e.message:unavailable;}
        if(legacy.some(({key})=>!data.imported.includes(key))){
          data=await change(({items,imported})=>{
            for(const {row,key} of legacy){
              if(imported.includes(key))continue;
              imported.push(key);
              if(items.some(item=>JSON.stringify(fields(item))===JSON.stringify(row)))continue;
              let name=row.name;
              for(let i=2;taken(items,name);i++){
                const suffix=' ('+i+')';
                name=row.name.slice(0,48-suffix.length).trimEnd()+suffix;
              }
              items.push(makeRow({...row,name}));
            }
          });
        }
        guard();
        display(data.items);
        notice(warning);
        changed();
      }catch(e){
        if(current())notice(e instanceof PresetError?e.message:unavailable);
      }
    });
  }
  function wake(){
    if(started && current() && !document.hidden)refresh();
  }
  channel.onmessage=wake;
  window.addEventListener('focus',wake,{signal});
  window.addEventListener('online',wake,{signal});
  document.addEventListener('visibilitychange',wake,{signal});
  signal.addEventListener('abort',()=>channel.close(),{once:true});

  function write(previous,row){
    return enqueue(async()=>{
      try{
        if(row && !row.name)throw new PresetError('Введите название пресета.');
        if(row && !valid(row))throw new PresetError('Проверьте название и параметры пресета.');
        const data=await change(({items})=>{
          const index=previous?items.findIndex(item=>same(item,previous)):-1;
          if(previous && index<0)throw new PresetError('Пресет изменился на другом устройстве. Выберите его заново.');
          if(row){
            if(taken(items,row.name,index))throw new PresetError('Это название уже занято. Выберите другое.');
            if(previous)items[index]=makeRow(row);
            else items.unshift(makeRow(row));
          }else if(previous)items.splice(index,1);
          else throw new PresetError('Выберите свой пресет.');
        });
        display(data.items);
        notice('');
        return {id:row?'saved:'+keyOf(row.name):'custom'};
      }catch(e){
        if(current())refresh();
        return {error:e instanceof PresetError?e.message:'Сохранение в аккаунте не подтверждено. Проверьте соединение.'};
      }
    });
  }
  return {
    refresh,
    find:id=>choices.get(id),
    current:row=>same(choices.get('saved:'+keyOf(row.name)),row),
    save:(name,values,previous)=>write(previous,fields({...values,name})),
    remove:previous=>write(previous,null)
  };
}
