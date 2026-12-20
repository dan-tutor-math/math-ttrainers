// В очереди только время, номер экзамена и коды банка. Здесь нет имён,
// текстов переписки, токенов, назначения ученикам или вызовов модели.
const day=86400000;
const check=ok=>{if(!ok)throw Error('Проверьте параметры фонового задания.');};
const keys=(value,list)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).every(key=>list.includes(key));
export function command(data){
  check(keys(data,['action','id','number','count','codes','times','zone']));
  if(data.action==='list'){check(Object.keys(data).length===1);return {action:'list'};}
  check(typeof data.id==='string'&&/^[a-z0-9-]{16,64}$/i.test(data.id));
  const {action,id}=data;
  if(action==='cancel'){check(Object.keys(data).length===2);return {action,id};}
  const {number,count,codes,times,zone}=data;
  check(action==='schedule'&&[6,7,8,9,10,14,19].includes(number)&&
    Number.isInteger(count)&&count>0&&count<=20&&Array.isArray(codes)&&codes.length>=count&&codes.length<=200&&
    new Set(codes).size===codes.length&&codes.every(code=>typeof code==='string'&&/^[A-F0-9]{6}$/.test(code)));
  check(typeof zone==='string'&&zone.length<=64&&new Intl.DateTimeFormat('ru',{timeZone:zone}).resolvedOptions().timeZone);
  check(Array.isArray(times)&&times.length>0&&times.length<=14&&times.every((t,i)=>Number.isSafeInteger(t)&&
    t>0&&t<Date.now()+day*32&&(!i||t-times[i-1]>=3600000)));
  return {action,id,number,count,codes,times,zone};
}
export function tick(rows,now){
  // Один идентификатор события порождает не более одного черновика.
  for(const row of rows){
    if(row.cancelled)continue;
    for(const [index,due] of row.times.entries()){
      if(due>now||row.drafts.some(d=>d.due===due))continue;
      const codes=Array.from({length:row.count},(_,i)=>row.codes[(index*row.count+i)%row.codes.length]);
      row.drafts.push({due,ready:now,codes});
    }
  }
  return rows.filter(r=>r.times.at(-1)+7*day>now);
}
export function processDrafts(stored,data,now){
  let rows=data.action==='tick'?tick(stored,now):stored;
  const known=rows.find(r=>r.id===data.id);
  if(data.action==='schedule'){
    if(known){
      const {drafts,cancelled,...spec}=known;
      if(JSON.stringify(spec)!==JSON.stringify(data))return {error:'Задание изменилось. Обновите список.'};
    }else{
      if(rows.length>=16||data.times[0]<=now)return {error:'Выберите будущее время. Допустимо до 16 заданий.'};
      rows.push({...data,drafts:[],cancelled:false});
    }
  }else if(data.action==='cancel'){
    if(!known)return {error:'Задание не найдено.'};
    known.cancelled=true;
  }
  const next=rows.flatMap(r=>[r.times.at(-1)+7*day,...(r.cancelled?[]:r.times.filter(t=>!r.drafts.some(d=>d.due===t)))]);
  return {rows,alarm:next.length?Math.min(...next):null,output:rows.map(({codes,action,...r})=>r)};
}
