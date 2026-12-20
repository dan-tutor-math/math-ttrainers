// Рациональная запись без вычисления пользовательского кода. ОДЗ сохраняем
// до сокращений, корни сравниваем по несократимым дробям или многочленам.
const check=ok=>{if(!ok)throw Error('Нужна проверка преподавателем');};
const abs=n=>n<0n?-n:n;
const gcd=(a,b)=>b?gcd(b,a%b):abs(a);
const unique=values=>[...new Set(values)].sort();
function trim(p){
  while(p.length>1&&!p.at(-1))p.pop();
  check(p.length<=9&&p.every(n=>abs(n)<(1n<<256n)));
  return p;
}
function mul(p,q){
  const r=Array(p.length+q.length-1).fill(0n);
  p.forEach((v,i)=>q.forEach((w,j)=>{r[i+j]+=v*w;}));
  return trim(r);
}
const add=(a,b,s=1n)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0n)+s*(b[i]||0n)));
const fraction=(a,b)=>{
  check(b);
  const d=gcd(a,b)*(b<0n?-1n:1n);
  return String(a/d)+(b===d?'':'/'+String(b/d));
};
function roots(p){
  check(p.length<=3);
  const [c,b,a]=p;
  if(!a)return b?[fraction(-c,b)]:c?[]:null;
  const d=b*b-4n*a*c;
  if(d<0n)return [];
  let l=0n,h=d+1n;
  while(h-l>1n){const m=(l+h)/2n;if(m*m<=d)l=m;else h=m;}
  if(l*l===d)return unique([fraction(-b+l,2n*a),fraction(-b-l,2n*a)]);
  // Два действительных иррациональных корня однозначно задаются
  // приведённым квадратным трёхчленом с рациональными коэффициентами.
  return ['корни (x² + ('+fraction(b,a)+')x + ('+fraction(c,a)+'))'];
}
function expression(source){
  check(typeof source==='string'&&source.length<=240&&!/\d\s+\d/.test(source));
  let s=source.replace(/[хХX]/g,'x').replace(/−/g,'-').replace(/²/g,'^2').replace(/[,]/g,'.')
    .replace(/[·×⋅]/g,'*').replace(/\\(?:cdot|times)/g,'*').replace(/\s/g,'');
  for(let i=0;i<4;i++)s=s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g,'(($1)/($2))');
  const tokens=s.match(/\d+(?:\.\d+)?|[()+*/x^-]/g)||[];
  check(tokens.join('')===s&&tokens.length>0&&tokens.length<=90&&!/\d{13}/.test(s));
  let at=0;
  const except=[];
  const take=t=>tokens[at]===t&&!!(++at);
  function factor(){
    const negative=take('-');
    if(!negative)take('+');
    let n,d;
    if(take('(')){
      [n,d]=sum();check(take(')'));
    }else if(take('x')){n=[0n,1n];d=[1n];}
    else{
      const value=tokens[at++];
      check(/^\d/.test(value));
      const [whole,part='']=value.split('.');
      n=[BigInt(whole+part)];d=[10n**BigInt(part.length)];
    }
    if(take('^')){check(take('2'));n=mul(n,n);d=mul(d,d);}
    return [negative?n.map(v=>-v):n,d];
  }
  function product(){
    let [n,d]=factor(),division=false;
    while(true){
      const divide=take('/');
      if(!divide&&!take('*')){
        if(!['x','('].includes(tokens[at]))break;
        // «1/2x» допускает две трактовки. Просим расставить скобки.
        check(!division);
      }
      const [a,b]=factor();
      if(divide){
        const forbidden=roots(a);
        check(forbidden);except.push(...forbidden);
        n=mul(n,b);d=mul(d,a);
      }else{n=mul(n,a);d=mul(d,b);}
      division=divide;
    }
    return [n,d];
  }
  function sum(){
    let [n,d]=product();
    while(['+','-'].includes(tokens[at])){
      const sign=tokens[at++]==='+'?1n:-1n;
      const [a,b]=product();
      n=add(mul(n,b),mul(d,a),sign);d=mul(d,b);
    }
    return [n,d];
  }
  const [n,d]=sum();
  check(at===tokens.length);
  return {n,d,except:unique(except)};
}
const difference=(a,b)=>add(mul(a.n,b.d),mul(a.d,b.n),-1n);
function constant(text){
  const value=expression(text);
  check(value.n.length===1&&value.d.length===1&&!value.except.length&&!/[xх]/iu.test(text));
  return [value.n[0],value.d[0]];
}
function alternatives(source){
  const pair=source.match(/^\s*[xх]\s*=\s*±\s*(.+)$/iu);
  if(pair){
    const radical=pair[1].match(/^√\s*(\d+(?:[.,]\d+)?)$/u);
    const [n,d]=constant(radical?radical[1]:pair[1]);
    if(radical)return roots([-n,0n,d]);
    return unique([fraction(n,d),fraction(-n,d)]);
  }
  const set=source.match(/^\s*[xх]\s*∈\s*\{([^{}]+)\}\s*$/iu);
  if(!set&&!/\sили\s|;/iu.test(source))return null;
  const rows=(set?set[1]:source).split(/\s+или\s+|;/iu);
  check(rows.length<=8);
  return unique(rows.map(row=>{
    const term=set?row:row.match(/^\s*[xх](?:[₁₂]|_[12])?\s*=\s*(.+)$/iu)?.[1];
    check(term);
    return fraction(...constant(term));
  }));
}
function equation(source){
  const alternativesList=alternatives(source);
  if(alternativesList)return {solutions:alternativesList,except:[],listed:true};
  const sides=source.split('=');
  check(sides.length===2);
  if(/^\s*[yу]\s*$/i.test(sides[0])){
    const fn=expression(sides[1]);
    return {fn,except:fn.except};
  }
  const [a,b]=sides.map(expression);
  const except=unique([...a.except,...b.except]);
  const all=roots(difference(a,b));
  return {except,solutions:all?.filter(x=>!except.includes(x))??null};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const show=set=>set.length?set.join(', '):'∅';
const result=r=>r.fn?'график':r.solutions===null?'все x из ОДЗ':show(r.solutions);
const domain=r=>r.except.length?'исключены '+show(r.except):'все действительные x';
export function equivalent(left,right){
  try{
    const a=expression(left),b=expression(right);
    return same(a.except,b.except)&&difference(a,b).every(n=>!n);
  }catch{return null;}
}
// Тождество доказывает разность многочленов. Конкретную точку ищем только
// для объяснения уже доказанного несовпадения, не для вывода о равенстве.
function explainGraph(a,b){
  if(!same(a.except,b.except)){
    const missing=a.except.find(x=>!b.except.includes(x))||b.except.find(x=>!a.except.includes(x));
    return 'Области определения различаются. Только у одного графика исключены '+missing+'.';
  }
  const at=(p,x)=>p.reduceRight((sum,n)=>sum*x+n,0n);
  for(let i=0;i<48;i++){
    const x=BigInt(i%2?(i+1)/2:-i/2);
    if(a.except.includes(String(x)))continue;
    const values=[a,b].map(r=>fraction(at(r.fn.n,x),at(r.fn.d,x)));
    if(values[0]!==values[1])return 'При x = '+x+' первое значение y = '+values[0]+', второе y = '+values[1]+'.';
  }
  return 'Графики различаются.';
}
export function checkSteps(text){
  if(typeof text!=='string'||text.length>3000)return null;
  const rows=text.split(/\r?\n|→|⇒|=>|⇔/).map(x=>x.trim()).filter(Boolean);
  if(rows.length<2||rows.length>30)return null;
  // Объявленная ОДЗ должна совпадать с областью исходного выражения.
  // После сокращения она сохраняется для каждого следующего перехода.
  let previous,original,declared;
  const lines=[];
  for(const [i,row] of rows.entries()){
    let current;
    try{
      const statement=row.match(/^ОДЗ\s*[:—-]?\s*(.+)$/iu);
      if(statement){
        check(original&&!declared&&i<rows.length-1);
        const limits=statement[1].split(/\s*;\s*/).map(limit=>{
          const [lhs,rhs,...rest]=limit.split(/≠|!=|\\ne(?:q)?(?![a-z])/);
          check(lhs&&rhs&&!rest.length);
          const a=expression(lhs),b=expression(rhs);
          check(!a.except.length&&!b.except.length);
          const excluded=roots(difference(a,b));check(excluded);return excluded;
        });
        declared=unique(limits.flat());
        if(!same(original,declared))return {ok:false,index:i+1,message:[...lines,
          'Ошибка в ОДЗ в строке '+(i+1)+'. В исходной записи '+domain({except:original})+'.'].join('\n')};
        lines.push('Строка '+(i+1)+' · ОДЗ подтверждена.');continue;
      }
      current=equation(row);
      original??=current.except;
      if(declared){
        current.except=unique([...declared,...current.except]);
        if(current.listed&&current.solutions.some(x=>declared.includes(x)))
          return {ok:false,index:i+1,message:[...lines,'Ошибка в строке '+(i+1)+'. В ответе есть значение вне ОДЗ.'].join('\n')};
        if(current.solutions)current.solutions=current.solutions.filter(x=>!declared.includes(x));
      }
    }catch{return {ok:null,index:i+1,message:[...lines,'Строка '+(i+1)+' требует проверки преподавателем. Уточните выражение, скобки или ОДЗ.'].join('\n')};}
    const line='Строка '+(i+1)+' · '+row+' · '+result(current)+' · ОДЗ — '+domain(current)+'.';
    if(previous){
      if(!!previous.fn!==!!current.fn)return null;
      let equal;
      try{equal=previous.fn?difference(previous.fn,current.fn).every(n=>!n)&&same(previous.except,current.except):
        same(previous.solutions,current.solutions)&&(current.solutions!==null||same(previous.except,current.except));}
      catch{return {ok:null,index:i+1,message:'Переход к строке '+(i+1)+' требует проверки преподавателем.'};}
      if(!equal)return {ok:false,index:i+1,message:['Ошибка при переходе к строке '+(i+1)+'. '+(current.fn?explainGraph(previous,current):'Уравнения имеют разные множества решений.'),...lines,line].join('\n')};
    }
    lines.push(line);previous=current;
  }
  return {ok:true,message:[previous.fn?'Графики и области определения совпадают.':'Уравнения равносильны. Множества решений совпадают.',...lines].join('\n')};
}
