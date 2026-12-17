// Qwen задаёт параметры блоков. Ни условия, ни ключи от модели не принимаем.
const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const range=(n,min,max)=>Number.isInteger(n) && n>=min && n<=max;
const random=n=>Math.floor(Math.random()*n);
const signed=n=>(1+random(n))*(random(2)?1:-1);
function shuffle(rows){
  const copy=rows.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=random(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

// Проверяем заново именно видимую запись. Узкая грамматика исключает
// степени, скобки и пропущенные части, даже если у задания верный ключ.
function parseSide(text) {
  const clean=text.replace(/−/g,'-').replace(/\s/g,'');
  const term='(?:[1-9][0-9]*x?|x)';
  if(!new RegExp('^[+-]?'+term+'(?:[+-]'+term+')*$').test(clean))return null;
  const tokens=clean.match(/[+-]?[^+-]+/g);
  let a=0,b=0,x=0;
  for(const t of tokens){
    if(t.endsWith('x')){const k=t.slice(0,-1);a+=k==='-'?-1:k==='+' || !k?1:Number(k);x++;}
    else b+=Number(t);
  }
  return {a,b,x,n:tokens.length,key:tokens.map(t=>t.replace(/^\+/, '')).sort().join(',')};
}
// Для сравнения шагов нужны множества решений, включая тождество
// и противоречие. Коэффициенты целые, сравнение корней — без округления.
export function sameLinearStep(before,after){
  const solution=value=>{
    if(typeof value!=='string' || value.length>240 || /\d{7}/.test(value))return null;
    const sides=value.replace(/[хХ]/g,'x').split('=').map(part=>
      part.trim()==='0'?{a:0,b:0}:parseSide(part));
    if(sides.length!==2 || !sides.every(Boolean))return null;
    const [left,right]=sides;
    return {a:BigInt(left.a-right.a),b:BigInt(right.b-left.b)};
  };
  const first=solution(before),second=solution(after);
  if(!first || !second)return null;
  if(!first.a || !second.a)return !first.a && !second.a && Boolean(first.b)===Boolean(second.b);
  return first.b*second.a===second.b*first.a;
}
export function checkEquation(row,block){
  const sides=row.prompt.split('=').map(parseSide);
  if(sides.length!==2 || !sides.every(Boolean))return null;
  const [l,r]=sides;
  const root=(r.b-l.b)/(l.a-r.a);
  if(!Number.isFinite(root) || root!==row.answer ||
    Math.abs(l.a*root+l.b-r.a*root-r.b)>1e-8)return null;
  if(block.source==='author'){
    if(row.fipi || !Number.isInteger(root) || sides.some(s=>s.n!==block.terms ||
      s.x<1 || s.x>=s.n || !s.a || !s.b || block.xTerms && s.x!==block.xTerms))return null;
  } else if(!row.fipi)return null;
  return sides.map(s=>s.key).sort().join('=');
}
function format(terms){
  return terms.map(({n,x},i)=>(i?(n<0?' − ':' + '):n<0?'−':'')+
    (x && Math.abs(n)===1?'':String(Math.abs(n)))+(x?'x':'')).join('');
}
function generate(block) {
  const side=()=>{
    const x=block.xTerms || 1+random(block.terms-1);
    return Array.from({length:block.terms},(_,i)=>({x:i<x,n:signed(i<x?8:12)}));
  };
  const left=side(), right=side(), answer=signed(9);
  const sum=terms=>terms.reduce((s,t)=>s+t.n*(t.x?answer:1),0);
  // Последнее число подбираем по подстановке. Нулевые члены, исчезновение
  // иксов после приведения и тождества отсекает независимый разбор.
  const tail=right.pop();
  tail.n=sum(left)-sum(right);
  if(!tail.n || Math.abs(tail.n)>45)return null;
  right.push(tail);
  return {prompt:format(shuffle(left))+' = '+format(shuffle(right)),answer};
}

async function bank(){
  await import('../oge9-fipi-bank.js');
  const data=window.OGE9_FIPI;
  const linear=new Set(data.groups.filter(g=>g.sec==='lin').map(g=>g.id));
  const options=[];
  for(const t of data.tasks){
    if(!linear.has(t.g) || t.checked!==true || t.which || !t.fipi)continue;
    const row={fipi:t.fipi,prompt:t.eq.replace(/<\/?i>/g,''),answer:t.ans};
    if(!checkEquation(row,{source:'fipi9'}))continue;
    const card=await BoardVariantCard.bankCard({slug:'oge9',id:'fipi:'+row.fipi});
    const field=card?.answer?.fields?.[0];
    const template=document.createElement('template');
    template.innerHTML=card?.text||'';
    const prompt=template.content.querySelector('.c-eq')?.textContent;
    if(card?.n===9 && card.exam==='oge' && card.slug==='oge9' && prompt===row.prompt &&
        field?.type==='num' && Number(field.value)===row.answer)options.push(row);
  }
  return shuffle(options);
}

export function normalize(blocks){
  ensure(Array.isArray(blocks) && range(blocks.length,1,6),'Можно подготовить от одного до шести блоков.');
  const result=blocks.map(({source,count,terms=2,xTerms})=>{
    ensure(range(count,1,60),'Укажите от 1 до 60 заданий в блоке.');
    if(source==='fipi9')return {source,count};
    ensure(source==='author' && range(terms,2,5) && (xTerms==null || range(xTerms,1,terms-1)),
      'Для авторских уравнений доступны от двух до пяти слагаемых с каждой стороны, включая x и число.');
    return {source,count,terms,...(xTerms?{xTerms}:{})};
  });
  ensure(result.reduce((n,b)=>n+b.count,0)<=60,'За один раз можно подготовить до 60 уравнений.');
  return result;
}
const same=(a,b)=>a?.source===b.source && a.terms===b.terms && a.xTerms===b.xTerms;
export async function compose(blocks,previous,replace){
  blocks=normalize(blocks);
  const pool=blocks.some(b=>b.source==='fipi9')?await bank():[];
  const byCode=new Map(pool.map(row=>[row.fipi,row]));
  const taken=new Set(),codes=new Set();
  const total=blocks.reduce((n,b)=>n+b.count,0);
  ensure(replace==null || range(replace,1,total),'Такого номера в черновике нет.');
  const take=(row,b)=>{
    if(!row)return false;
    const key=checkEquation(row,b);
    if(!key || taken.has(key))return false;
    if(row.fipi){
      const original=byCode.get(row.fipi);
      if(!original || original.prompt!==row.prompt || original.answer!==row.answer || codes.has(row.fipi))return false;
      codes.add(row.fipi);
    }
    taken.add(key);
    return true;
  };
  // Сначала резервируем все оставшиеся строки, в том числе из последующих
  // блоков, чтобы замена одной строки не вытеснила другую.
  let number=0;
  const groups=blocks.map((b,i)=>Array.from({length:b.count},(_,j)=>{
    ++number;
    const old=same(previous?.blocks[i],b) && previous.groups?.[i]?.[j];
    if(!old)return null;
    ensure(take(old,b),'Не удалось повторно проверить исходный черновик.');
    return replace===number?null:old;
  }));
  for(const [i,b] of blocks.entries()){
    for(let j=0;j<b.count;j++){
      if(groups[i][j])continue;
      if(b.source==='fipi9'){
        const row=pool.find(r=>take(r,b));
        if(!row)return {blocks,shortage:'В банке доступно '+codes.size+' разных уравнений без скобок'+
          (replace?' и нет свободного задания для замены.':'. Сколько взять из банка?')};
        groups[i][j]=row;
      }else{
        let row;
        for(let tries=0;tries<400;tries++){
          const candidate=generate(b);
          if(take(candidate,b)){row=candidate;break;}
        }
        ensure(row,'Не удаётся подобрать разные уравнения с этими условиями.');
        groups[i][j]=row;
      }
    }
  }
  return {blocks,groups};
}

export const title=b=>b.source==='fipi9'?'ОГЭ №9 · ФИПИ':'Авторские · перенос слагаемых';
export async function materialize(client,draft,progress,guard){
  const sections=[];
  let number=0;
  for(const [i,group] of draft.groups.entries()){
    const items=[];
    for(const row of group){
      progress('Проверяю поля и ответы · '+(++number));
      const {fipi,prompt,answer}=row;
      ensure(checkEquation(row,draft.blocks[i]),'Не удалось проверить уравнение №'+number);
      let card;
      if(fipi){
        const original=(await client.tasks.search({fipi})).find(task=>task.page==='oge9');
        ensure(original,'В каталоге Mathh нет задания ФИПИ '+fipi+'.');
        card=await client.tasks.exact(original,fipi);
        ensure(card.kind==='number' && Number(card.answer)===answer,'Не совпал ключ ФИПИ '+fipi+'.');
      }else{
        card=client.cards.validate({kind:'number',answer,blocks:[
          {type:'text',value:number+'. Решите уравнение'},
          {type:'formula',value:prompt.replaceAll('−','-')}
        ]});
      }
      const object=await client.board.renderCard(card,guard);
      const hot=object.task?.hot, field=object.task?.fields?.[0];
      ensure(object.task?.fields?.length===1 && [hot?.fields?.[0],hot?.check].every(r=>r && r.w>0 && r.h>0 &&
        r.x>=0 && r.y>=0 && r.x+r.w<=1.001 && r.y+r.h<=1.001) &&
        taCheckField(field,String(answer))===true && taCheckField(field,String(answer+1))===false,
        'Не удалось проверить поле задания №'+number);
      items.push({object,number,prompt,answer,source:fipi?'ФИПИ ОГЭ №9 · '+fipi:'Авторское'});
    }
    sections.push({title:title(draft.blocks[i]),items});
  }
  return sections;
}
