import {typeset,loadKatex} from './math.js';
import {loadScript} from './home-actions.js?v=105';

const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const allowed=[6,7,8,9,10,14,19];
const norm=v=>String(v??'').trim().replace(/−/g,'-').replace(',','.');
const matches=(item,row)=>{
  if(item.proto!==row.catalogue.type||!item.solution||!item.answer?.value)return false;
  const answer=item.answer;
  if(row.kind==='number'||row.kind==='text')return answer.kind==='fields'&&answer.fields?.length===1&&
    norm(answer.fields[0].value)===norm(row.answer);
  return ['single','multi'].includes(row.kind)&&answer.n===row.options?.length&&
    [].concat(answer.correct).map(n=>Number(n)+1).sort().join()===workspaceAnswer(row);
};
const workspaceAnswer=row=>[].concat(row.answer).sort().join();
async function originals(number){
  ensure(allowed.includes(number),'Выберите номер ОГЭ 6–10, 14 или 19.');
  const result=await fetch(new URL('../cards/oge'+number+'.json',import.meta.url));
  ensure(result.ok,'Не удалось загрузить источник варианта.');
  const data=await result.json();
  return new Map(data.cards.filter(c=>c.exam==='oge'&&c.slug==='oge'+number&&c.n===number).map(c=>[c.id,c]));
}
// Один тип иногда содержит короткие и длинные решения. Для каждой
// позиции дополнительно совпадают объём разбора и число вариантов ответа.
const steps=item=>(item.solution.match(/class="c-line"|<br\s*\/?>/gi)||[]).length;
// У №19 заголовок один и тот же. Условие определяется набором
// утверждений, перестановка вариантов новой задачей не считается.
const identity=item=>JSON.stringify([item.text,(item.opts||[]).map(o=>JSON.stringify(o)).sort(),item.figs,item.table]);
const shape=item=>[item.proto,item.answer.kind,item.answer.n||0,item.answer.fields?.length||0,steps(item)].join(':');
export async function makePair(w,{number,count,excluded=[]},session){
  ensure(Number.isInteger(count)&&count>0&&count<=10,'Укажите от 1 до 10 заданий в каждом варианте.');
  const source=await originals(number);
  const a=[],b=[],seen=new Set(),skip=[];
  const excludeCodes=excluded.map(key=>/^(?:fipi:(?:oge:)?|oge\d+-)([0-9a-f]{6})$/iu.exec(key)?.[1]?.toUpperCase()).filter(Boolean);
  for(let attempt=0;attempt<4&&a.length<count;attempt++){
    const first=await w.catalog('',count-a.length,number,'fipi',{exclude:skip,excludeCodes});
    session.guard();
    if(!first.length)break;
    skip.push(...first);
    for(const row of first){
      const original=source.get('fipi:'+row.fipi);
      if(!original||seen.has(identity(original))||excludeCodes.includes(row.fipi)||!matches(original,row))continue;
      const more=await w.catalog('',8,number,'fipi',{types:[row.catalogue.type],exclude:skip,excludeCodes});
      session.guard();
      const other=more.find(r=>{
        const item=source.get('fipi:'+r.fipi);
        return item&&shape(item)===shape(original)&&!excludeCodes.includes(r.fipi)&&r.kind===row.kind&&r.catalogue.type===row.catalogue.type&&!seen.has(identity(item))&&
          identity(original)!==identity(item)&&matches(item,r);
      });
      if(!other)continue;
      skip.push(other);seen.add(identity(original));seen.add(identity(source.get('fipi:'+other.fipi)));
      a.push(row);b.push(other);
    }
  }
  ensure(a.length===count,'Проверенных пар — '+a.length+' из '+count+'. Уменьшите количество или смените номер.');
  const pair={number,sets:[a,b].map(rows=>rows.map(r=>({code:r.fipi,type:r.catalogue.type,answer:String(r.answer),shape:shape(source.get('fipi:'+r.fipi))})))};
  return {pair,section:'trainers',message:'ОГЭ №'+number+' · два варианта по '+count+
    '. В каждой паре совпадают тип задания и формат ответа. Совпадают также число вариантов ответа и количество строк разбора.\n'+
    a.map((r,i)=>(i+1)+'. '+r.catalogue.type+' · '+r.fipi+' / '+b[i].fipi).join('\n')};
}

const clean=value=>String(value||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/gu,' ');
const tag=row=>JSON.stringify([clean(row.subject),row.grade,clean(row.topic),clean(row.difficulty),
  row.kind,row.options.length,row.catalogue?.type||row.generated?.type||'',row.labels.length]);
async function stamp(row){
  const data=JSON.stringify([row.id,row.rev,tag(row),row.blocks,row.options,row.labels,row.answer,row.solution,row.fipi]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function libraryPair(rows,count){
  const singles=new Map(),sets=[[],[]],labels=[],seen=new Set();
  for(const row of rows){
    const text=clean(row.blocks.map(b=>b.value).join(' '));
    if(!text||seen.has(text)||/(?:^|\s)(?:ответ[ыа]?|решение|ключ)\s*[:.\-—]/iu.test(text))continue;
    const type=tag(row),other=singles.get(type);
    seen.add(text);
    if(!other){singles.set(type,row);continue;}
    singles.delete(type);
    for(const [i,item] of [other,row].entries())sets[i].push({id:item.id,stamp:await stamp(item)});
    labels.push(row.topic+' · '+row.grade+' класс · '+row.difficulty+' · '+row.kind+' · '+other.id+' / '+row.id);
    if(labels.length===count)break;
  }
  ensure(labels.length===count,'Доступно пар с одинаковой разметкой и разбором — '+labels.length+' из '+count+'. Проверьте тему, класс, сложность и ключи в «Моих заданиях».');
  return {pair:{personal:true,sets},section:'trainers',message:'Мои задания · два варианта по '+count+
    '. В каждой паре совпадают предмет, класс, тема, сложность и формат ответа.\n'+labels.join('\n')};
}
function printPersonal(item,index,teacher){
  const el=document.createElement('article');
  el.className='cr';el.dataset.card=crypto.randomUUID();
  const prompt=item.blocks.map(b=>b.type==='formula'?'$'+b.value.replace(/^\$|\$$/g,'')+'$':b.value).join('\n');
  const choices=item.options.map((o,i)=>(i+1)+') '+o.text).join('\n');
  el.append(typeset(document.createElement('div'),(index+1)+'. '+prompt+(choices?'\n'+choices:'')));
  if(teacher){
    const answer=typeset(document.createElement('p'),'Ответ · '+[].concat(item.answer).join(', '));
    const solution=typeset(document.createElement('p'),item.solution);
    answer.className='cr-ans';solution.className='cr-sol';el.append(answer,solution);
  }
  return el;
}
// По сохранённому запросу загружаем исходники заново. Полученный из
// истории текст нельзя сам по себе использовать как документ печати.
export async function printPair(pair,teacher,guard,workspace){
  ensure(pair.sets?.length===2&&pair.sets[0].length&&pair.sets[0].length<=10&&
    pair.sets[0].length===pair.sets[1].length,'Состав вариантов изменился.');
  let sets,make;
  if(pair.personal){
    const refs=pair.sets.flat();
    const rows=await (await workspace()).printSources(refs.map(r=>r.id));
    guard();
    for(const [i,row] of rows.entries()){
      ensure(await stamp(row)===refs[i].stamp,'Карточка изменилась. Соберите варианты заново.');
    }
    const size=pair.sets[0].length;
    sets=[rows.slice(0,size),rows.slice(size)];
    ensure(sets[0].every((r,i)=>tag(r)===tag(sets[1][i])),'Разметка заданий изменилась.');
    if(!window.katex)await loadKatex();
    make=(item,i,j)=>printPersonal(item,j,teacher);
  }else{
    const source=await originals(pair.number);
    const render=await loadScript('card-render','CardRender');
    const seen=new Set();
    sets=pair.sets.map(rows=>rows.map(({code,type,answer,shape:prior})=>{
      const item=source.get('fipi:'+code);
      ensure(item&&item.proto===type&&item.solution&&!seen.has(code)&&(!prior||prior===shape(item))&&
        (norm(item.answer.value)===norm(answer.replaceAll(', ',''))||
          item.answer.kind==='multi'&&[].concat(item.answer.correct).map(n=>n+1).join(',')===answer),
        'Банк изменился. Подготовьте варианты заново.');
      seen.add(code);return item;
    }));
    ensure(sets[0].every((row,i)=>shape(row)===shape(sets[1][i])),'Состав банка изменился. Подготовьте варианты заново.');
    await render.ready(sets.flat());
    make=(item,i,j)=>render.render(item,{num:j+1,print:true,answer:teacher,solution:teacher});
  }
  guard();
  const iframe=document.createElement('iframe');
  iframe.title=teacher?'Ключи и разборы':'Два варианта без ответов';
  iframe.style.cssText='position:fixed;left:-1200px;top:0;width:800px;height:1100px;border:0';
  document.body.append(iframe);
  const d=iframe.contentDocument;
  try{
    d.title=iframe.title;
    const style=d.createElement('style');
    style.textContent='@page{size:A4;margin:16mm}body{color:black;background:white;font:16px/1.5 sans-serif}section+section{break-before:page}.cr{break-inside:avoid;margin:18px 0}.cr img{max-width:100%}article.cr{white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:24mm}';
    sets.forEach((items,i)=>{
      const section=d.createElement('section'),title=d.createElement('h2');
      title.textContent='Вариант '+(i+1)+(teacher?' · Ключи и разборы':'');
      section.append(title);
      items.forEach((item,j)=>section.append(make(item,i,j)));
      d.body.append(section);
    });
    const styles=[];
    for(const el of document.querySelectorAll('style,link[rel=stylesheet]')){
      if(el.textContent.includes('.cr-')||el.href?.includes('katex')){
        const copy=el.cloneNode(true);
        if(copy.tagName==='LINK')styles.push(new Promise((resolve,reject)=>{
          copy.onload=resolve;copy.onerror=()=>reject(Error('Не удалось загрузить оформление формул.'));
        }));
        d.head.append(copy);
      }
    }
    d.head.append(style);
    await Promise.all([...styles,...[...d.images].map(img=>img.decode())]);
    // Разметка должна сформировать страницы до ожидания гарнитур формул.
    void d.body.offsetHeight;
    await d.fonts.ready;guard();
    iframe.contentWindow.onafterprint=()=>iframe.remove();
    iframe.contentWindow.print();
    setTimeout(()=>iframe.remove(),120000);
  }catch(e){iframe.remove();throw e;}
}
