/* Источники и проверка независимы от текстового ответа модели. */
(() => {
  'use strict';
  const M=window.MAI;
  if (!M || !M.teacher()) return;
  const fail=text=>{throw Error(text);};
  const frames=new Map(), scripts=new Map();
  M.signal?.addEventListener('abort',()=>{
    for(const entry of frames.values())entry.el.remove();
    frames.clear();
  },{once:true});
  function load(src) {
    if (!scripts.has(src)) scripts.set(src,new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src=new URL(src,document.baseURI).href; s.onload=resolve; s.onerror=()=>reject(Error('Не удалось загрузить каталог')); document.head.append(s);
    }));
    return scripts.get(src);
  }
  async function frame(href) {
    if (!/^[a-z0-9_]+\.html(?:\?n=\d+)?$/.test(href)) fail('Некорректный адрес тренажёра.');
    if (frames.has(href)) return frames.get(href).ready;
    if (frames.size>=3) {
      const [old,entry]=frames.entries().next().value;
      entry.el.remove(); frames.delete(old);
    }
    const el=document.createElement('iframe');
    el.style.cssText='position:fixed;left:-6000px;top:0;width:900px;height:1300px;border:0;pointer-events:none';
    el.setAttribute('aria-hidden','true'); el.setAttribute('data-ts-nomirror',''); el.inert=true; el.tabIndex=-1;
    const ready=new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Тренажёр не загрузился. Повторите поиск.')),12000);
      el.onload=()=>{
        clearTimeout(timeout);
        // inert у iframe не блокирует отложенный focus() из самого тренажёра.
        // Когда учитель отвечает на уточнение, ввод должен остаться в чате.
        if(el.contentDocument?.documentElement)el.contentDocument.documentElement.inert=true;
        // В служебном кадре смена примера сразу меняет высоту. Анимация панели
        // в этот момент запускает повторный цикл ResizeObserver в WebKit.
        if(el.contentDocument?.head&&typeof el.contentWindow.setupAutoHeightAnimation==='function'){
          const style=el.contentDocument.createElement('style');
          style.textContent='.panel,.sheet{height:auto!important;transition:none!important}';
          el.contentDocument.head.append(style);
        }
        resolve(el.contentWindow);
      };
    });
    frames.set(href,{el,ready}); el.src=new URL(href,document.baseURI).href; document.body.append(el);
    return ready;
  }
  const int=(n,max=20)=>Number.isInteger(+n) && +n>0 && +n<=max ? +n : fail('Укажите целое число от 1 до '+max+'.');
  const shuf=list=>{
    for (let i=list.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  };
  const display=v=>String(v).replaceAll('-','−');
  async function generate(count,{smaller=false,choice=false,exclude=[]}={}) {
    count=int(count);
    const w=await frame('oge9.html'),out=[];
    const seen=new Set(exclude.map(c=>c.blocks?.find(b=>b.type==='formula')?.value));
    for(let i=0;i<2000 && out.length<count;i++) {
      // У штатного генератора один корень положительный. Замена x на −x
      // меняет знаки обоих корней и переставляет больший с меньшим.
      const native=smaller?w.gen_p12():w.gen_p13();
      const {a,b:original,c}=native.meta, b=-original;
      if(a!==1 || c<=0 || b<=0) continue;
      const eq='x^2 + '+b+'x + '+c+' = 0';
      if(seen.has(eq)) continue;
      const d=b*b-4*c, s=Math.sqrt(d), lo=(-b-s)/2, hi=(-b+s)/2;
      if(!(lo<hi && hi<0) || ![lo,hi].every(x=>Number.isInteger(x)&&x*x+b*x+c===0)
        || -native.correctValue!==(smaller?lo:hi)) fail('Проверка корней не пройдена.');
      const answer=smaller?lo:hi, which=smaller?'меньший':'больший';
      const options=choice?shuf([lo,hi,-lo,-hi]):[];
      if(choice && (new Set(options).size!==4 || options.filter(x=>x===answer).length!==1)) fail('Повтор варианта ответа.');
      const id=M.id(), topic='Квадратные уравнения';
      const solution=[
        'a = 1, b = '+b+', c = '+c,
        'D = '+b+'² − 4 · 1 · '+c+' = '+b*b+' − '+4*c+' = '+d,
        '$x_1 = \\frac{-'+b+' - '+s+'}{2} = '+lo+'$',
        '$x_2 = \\frac{-'+b+' + '+s+'}{2} = '+hi+'$',
        display(lo)+' < '+display(hi)+'. Выбираем '+which+' корень '+display(answer)+'.'
      ].join('\n');
      out.push({id,title:'ОГЭ №9 · '+which+' корень',kind:choice?'single':'number',
        blocks:[{type:'text',value:'Решите уравнение. Укажите '+which+' корень.'},{type:'formula',value:eq}],
        answer:String(choice?options.indexOf(answer)+1:answer),options:options.map(n=>({text:display(n)})),
        source:'Авторский аналог · генератор Mathh ОГЭ №9 · '+(smaller?'p13':'p12'),grade:'9',subject:'Математика',
        topic,solution,tags:[topic,'Отрицательные корни'],hints:['Найдите дискриминант и сравните корни.'],
        verification:'Оба корня проверены подстановкой',roots:[lo,hi],smaller,choice});
      seen.add(eq);
    }
    if(out.length!==count) fail('Исчерпаны уникальные примеры для этих условий.');
    return out;
  }

  // Полиномы из банка. Проверяем каждую границу и все интервалы между ними.
  function polynomial(source) {
    const factors=source.match(/\([^()]+\)/g);
    if(factors && factors.join('')===source && factors.length===2) {
      const [a,b]=factors.map(f=>polynomial(f.slice(1,-1)));
      return [a[0]*b[0],a[0]*b[1]+a[1]*b[0],a[1]*b[1]];
    }
    const terms=source.match(/[+-]?[^+-]+/g)||[], coef=[0,0,0];
    if(terms.join('')!==source) fail('Неизвестная запись многочлена');
    for(const term of terms) {
      const m=term.match(/^([+-]?)(\d+(?:\.\d+)?)?(x²|x)?$/);
      if(!m || !m[2]&&!m[3]) fail('Требуется ручная проверка неравенства.');
      coef[m[3]==='x²'?2:m[3]?1:0]+=(m[1]==='-'?-1:1)*Number(m[2]||1);
    }
    return coef;
  }
  function inequality(parts,points) {
    const raw=parts.join('').replaceAll('−','-').replaceAll(',','.').replaceAll('&lt;','<').replaceAll('&gt;','>').replace(/\s/g,'');
    const [left,op,right]=raw.split(/([<>≤≥])/);
    const other=polynomial(right),[c,b,a]=polynomial(left).map((n,i)=>n-other[i]);
    if(a) {
      const d=b*b-4*a*c;
      if(d>=0) points.push((-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a));
    } else if (b) points.push(-c/b);
    return x=>{
      const v=a*x*x+b*x+c, sign=Math.abs(v)<1e-8?0:Math.sign(v);
      return op==='<'?sign<0:op==='>'?sign>0:op==='≤'?sign<=0:sign>=0;
    };
  }
  function rangeTest(item,points) {
    const end=(v,fallback)=>{
      if(v==null) return fallback;
      const [n,d=1]=String(v).replace('−','-').replace(',','.').split('/').map(Number);
      if(!Number.isFinite(n/d)) fail('Не удалось разобрать границу.');
      points.push(n/d);return n/d;
    };
    const ranges=(item.ranges||item.line).map(([l,r,a,b])=>[end(l,-Infinity),end(r,Infinity),a,b]);
    return x=>ranges.some(([l,r,a,b])=>(x>l+1e-8 || a&&Math.abs(x-l)<1e-8)&&(x<r-1e-8||b&&Math.abs(x-r)<1e-8));
  }
  function verify(row) {
    const [lines,graph,options,correct]=row.args,points=[0];
    const eqs=lines.map(l=>inequality(l,points));
    const expected=graph?rangeTest(graph,points):x=>eqs.every(fn=>fn(x));
    const checks=options.map(o=>o.expr?inequality(o.expr,points):rangeTest(o,points));
    points.sort((a,b)=>a-b);
    const samples=[points[0]-1,...points,...points.slice(1).map((n,i)=>(n+points[i])/2),points.at(-1)+1];
    const matches=checks.map(f=>samples.every(x=>f(x)===expected(x)));
    return matches[correct] && matches.filter(Boolean).length===1;
  }
  // Никакой разметки из задания в чат не копируем. Берём TeX из штатного KaTeX.
  function plain(html) {
    const tpl=document.createElement('template'); tpl.innerHTML=html;
    const root=tpl.content;
    for(const n of root.querySelectorAll('.oge13-line')) n.replaceWith(n.getAttribute('aria-label'));
    for(const n of root.querySelectorAll('.katex')) n.replaceWith('$'+n.querySelector('annotation')?.textContent+'$');
    for(const n of root.querySelectorAll('sup')) n.replaceWith(n.textContent==='2'?'²':'^('+n.textContent+')');
    for(const n of root.querySelectorAll('sub')) n.replaceWith(n.textContent.replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]));
    for(const n of root.querySelectorAll('.frac,.vfrac')) {
      const [a,b]=n.children;
      if(a&&b) n.replaceWith('$\\frac{'+a.textContent+'}{'+b.textContent+'}$');
    }
    for(const n of root.querySelectorAll('tr')) n.after('\n');
    for(const n of root.querySelectorAll('td,th')) n.after(' · ');
    for(const n of root.querySelectorAll('div,br,p')) { if(n.classList.contains('expr-display')) n.before('\n'); n.after('\n'); }
    return root.textContent.trim().replaceAll('$$',' ');
  }
  async function fipi13(count,exclude=[],only='',type='') {
    count=int(count,130);
    const w=await frame('oge13.html'), out=[],seen=new Set();
    const rows=w.OGE13_FIPI.tasks.filter(r=>r.checked && (!only||only===r.fipi)&&(!type||type===r.type));
    for(const r of rows) {
      if([...exclude].some(v=>String(v).includes(r.fipi)) || seen.has(r.fipi)) continue;
      if(!verify(r)) fail('Ответ банка '+r.fipi+' не прошёл независимую проверку.');
      const task=w.buildBankTask(r);
      const cond=plain(task.prompt).replace(/(неравенств[а-я]*)(?=\$)/,'$1 ').replace('на рисунке.','на прямой. ');
      const opts=task.options.map(h=>({text:plain(h)}));
      if(new Set(opts.map(o=>o.text)).size!==4 || seen.has(cond)) continue;
      out.push({id:'oge13-'+r.fipi,fipi:r.fipi,source:'ФИПИ · ОГЭ №13 · '+r.fipi,kind:'single',instant:true,
        blocks:[{type:'text',value:cond}],title:'ОГЭ №13 · '+r.fipi,options:opts,answer:String(task.correctIndex+1),
        solution:plain(task.explain),subject:'Математика',grade:'9',topic:'Неравенства',tags:[r.type],
        verification:'Проверены границы и знаки на каждом промежутке'});
      seen.add(r.fipi);seen.add(cond);
      if(out.length===count) return out;
    }
    fail('Уникальных заданий меньше, чем запрошено. Доступно '+out.length+'.');
  }
  let index;
  async function catalogue() {
    if(index) return index;
    if(!window.MathhCatalog) await load('subjects-catalog.js');
    if(!window.ExamSpec) await load('exam-spec.js');
    const res=await fetch('catalog-index.json'), data=await res.json(), rows=[];
    for(const [key,record] of Object.entries(data)) {
      const [page,n]=key.split('|'), href=page+'.html'+(n?'?n='+n:'');
      const entry=Object.values(MathhCatalog.trainers).find(t=>t.href===href);
      const exam=ExamSpec.find(page,+n||null);
      const subject=entry?.subject||(/^(rus|soc|eng|phys|inf)_/.exec(page)?.[1]||'math');
      const title=entry?.name||record.title||exam?.label||page;
      for(const p of record.protos) rows.push({page,n:n||page.match(/\d+/)?.[0],href,subject,title,
        exam:exam?.exam||(page.includes('oge')?'oge':'ege'),type:p.id,name:p.title,hasGen:p.hasGen,fipi:p.fipi||[]});
    }
    for(const [id,t] of Object.entries(MathhCatalog.trainers)) if(t.href && !rows.some(r=>r.href===t.href))
      rows.push({page:t.href.split('.')[0],type:id,href:t.href,subject:t.subject||'math',title:t.name,name:t.eq||'',fipi:[]});
    return index=rows;
  }
  function parse(query) {
    const q=query.toLowerCase(), t=q.match(/(?:тип\s*|\b)([plks]\d+)\b/)?.[1];
    return {subject:/русск/.test(q)?'rus':/физик/.test(q)?'phys':/англ/.test(q)?'eng':/общество/.test(q)?'soc':/информ/.test(q)?'inf':/матем|корн/.test(q)?'math':'',
      n:q.match(/(?:№\s*|номер\s*|огэ\s*|егэ\s*)(\d+)/)?.[1],
      exam:/огэ/.test(q)?'oge':/егэ/.test(q)?'ege':'',type:t||(/меньш\S* кор/.test(q)?'p13':/больш\S* кор/.test(q)?'p12':''),
      fipi:q.match(/\b[\da-f]{6}\b/i)?.[0].toUpperCase()};
  }
  async function search(query,limit=5) {
    const raw=typeof query==='string'?query:query.query||'';
    const filter={...parse(raw),...typeof query==='object'?query:{}};
    const words=raw.toLowerCase().split(/[^а-яёa-z0-9]+/).filter(w=>w.length>=4).map(s=>s.slice(0,5));
    const hits=[];
    let rows=await catalogue();
    // В статическом индексе у геометрии были только демонстрационные прототипы.
    // Реальные группы берём через публичный API той же версии тренажёра.
    if((!filter.subject||filter.subject==='math') && (!filter.exam||filter.exam==='oge') &&
       (['23','25'].includes(String(filter.n))||filter.fipi&&!rows.some(r=>r.fipi.includes(filter.fipi))||/геомет/i.test(raw))) {
      const current=location.pathname.endsWith('/oge_part2.html')?window:await frame('oge_part2.html');
      for(const n of [23,25]) {
        if(filter.n&&Number(filter.n)!==n) continue;
        const row=rows.find(r=>r.page==='oge_part2' && +r.n===n);
        if(!row) continue;
        const units=await current.__trainerCatalog.list(n);
        if(units?.length) rows=rows.filter(r=>r.page!==row.page || r.n!==row.n)
          .concat(units.map(u=>({...row,type:u.id,name:u.title,hasGen:u.hasGen,fipi:u.fipi||[]})));
      }
    }
    for(const row of rows) {
      if(filter.n && row.n!==String(filter.n) &&
        !(row.page==='oge1_5'&&+filter.n<=5) && !(row.page==='oge15_18'&&+filter.n>=15&&+filter.n<=18)) continue;
      if(filter.exam && !row.exam?.includes(filter.exam)) continue;
      if(filter.subject && row.subject!==filter.subject || filter.type && row.type.toLowerCase()!==filter.type.toLowerCase()) continue;
      if(filter.fipi && !row.fipi.some(s=>s===filter.fipi || s?.split(/,\s*/).includes(filter.fipi))) continue;
      const s=(row.title+' '+row.name).toLowerCase(),score=words.filter(w=>s.includes(w)).length;
      if(!score && words.length && ![filter.n,filter.exam,filter.type,filter.fipi,filter.subject].some(Boolean)) continue;
      hits.push({...row,score});
    }
    return hits.sort((a,b)=>b.score-a.score).slice(0,limit);
  }
  // Эти страницы публикуют поля через общий движок экзамена. Берём их только
  // при совпадении кода на экране и в конкретном прототипе из загруженного банка.
  function bankFields(code) {
    if(!M.teacher() || !code || window.__trainerCatalog?.current?.()?.fipi!==code ||
       typeof curProto==='undefined'||curProto?.fipi!==code || !curProto.ok ||
       typeof fieldsOf!=='function')return null;
    const fields=fieldsOf(curProto);
    if(!fields?.length||fields.some(f=>!String(f.value??'').trim()||f.anyOrder))return null;
    return {fields:fields.map(({value,type,alts,label,seq})=>({value:String(value),type,alts:alts||[],label,seq})),
      solution:(curProto.steps||[]).filter(s=>typeof s==='string').map(plain).join('\n')};
  }
  // Два одновременных openAt в одном фрейме иначе перемешивают текст и код.
  let reading=Promise.resolve();
  function exact(row,code) {
    const current=reading.then(()=>readExact(row,code));
    reading=current.catch(()=>{});
    return current;
  }
  // Снимаем оригинал в той же очереди, что и подбор. Между openAt и
  // html2canvas другой запрос не должен переключить пример в рабочем кадре.
  function captureBank(card, width, widthFor) {
    const current=reading.then(async()=>{
      const code=card.fipi;
      const row=(await search({fipi:code})).find(r=>r.page+'-'+code===card.id);
      if(!row)fail('Не найден оригинал задания '+code+' в каталоге.');
      const win=await frame(row.href), el=win.frameElement, previous=el.style.width;
      try {
        el.style.width=width+'px';
        ttHookTrainerFrameDoc(win.document,{});
        // Палитра текущего листа имеет приоритет над личным оформлением
        // тренажёра, в том числе когда в другой вкладке открыта другая тема.
        applyTrainerTaskTheme(win.document);
        const nav=win.__trainerCatalog,n=+row.n||null;
        const unit=(await nav.list(n)).find(u=>u.id===row.type);
        const pos=unit?.fipi.indexOf(code)??-1;
        if(pos<0 || !(await nav.openAt(row.type,pos,n))?.ok || nav.current()?.fipi!==code)
          fail('Не удалось открыть оригинал задания '+code+'.');
        const items=[];
        const result=await ttSnapTrainerTasks(win,row.page,row.href,{widthFor,onShot:item=>items.push(item)});
        if(result.error)throw result.error;
        if(!el.isConnected || nav.current()?.fipi!==code || items.length!==1 ||
          (!items[0].task && card.kind!=='manual'))
          fail('Не удалось перенести задание '+code+' из тренажёра целиком.');
        return items[0];
      } finally {el.style.width=previous;}
    });
    reading=current.catch(()=>{});
    return current;
  }
  async function readExact(row,code) {
    if(row.page==='oge13') return (await fipi13(1,[],code,row.type))[0];
    const pos=row.fipi.findIndex(s=>s===code||s?.split(/,\s*/).includes(code));
    if(pos>=0)code=row.fipi[pos];
    if(!code || pos<0) fail('Код отсутствует в этом типе.');
    const w=await frame(row.href), nav=w.__trainerCatalog;
    if(!nav) fail('Точный просмотр недоступен для этого типа.');
    const n=+row.n||null, unit=(await nav.list(n)).find(t=>t.id===row.type);
    if(unit?.fipi?.[pos]!==code) fail('Банк обновлён. Повторите поиск по коду.');
    const result=await nav.openAt(row.type,pos,n);
    if(!result?.ok || (result.fipi||nav.current?.()?.fipi)!==code) fail('Точный вариант не подтверждён.');
    const state=w.tsGetState?.(), task=state?.curTask||state?.task;
    const russian=row.page==='rus_oge', info=w.__boardTaskInfo?.(-1);
    const question=w.document.querySelector('#taskPrompt,#egeQuestion,#question,#taskBody,.task-question,.question,#questionPanel');
    let prompt=task?.prompt?plain(task.prompt):question?w.Basket?.extractPlainTask(question):'';
    const value=task?.correctValue??(row.page==='oge10'?task?.answer:null), native=typeof value==='number';
    const answer={kind:native?'number':'manual',answer:native?String(value):''};
    if(russian) {
      prompt=[...question.querySelectorAll('.text-body,.q')].map(e=>plain(e.innerHTML)).join('\n');
      const options=[...question.querySelectorAll('.otext')].map(e=>({text:plain(e.innerHTML)}));
      if(info?.kind==='multi' && options.length===info.n) Object.assign(answer,{kind:'multi',answer:info.correct.map(i=>String(i+1)),options});
      else {
        const f=info?.fields?.[0];
        if(f && !f.anyOrder) Object.assign(answer,{kind:'text',answer:f.value,alternatives:f.alts});
        if(options.length) prompt+='\n'+options.map((o,i)=>(i+1)+') '+o.text).join('\n');
      }
    }
    const bank=w.MAI?.tasks?.bankFields(code), field=bank?.fields[0];
    if(bank?.fields.length===1 && ['plain','word','term','num'].includes(field.type)){
      Object.assign(answer,{kind:field.type==='num'?'number':'text',answer:field.value,alternatives:field.alts});
    }
    if(!prompt) prompt=w.MAI?.context().prompt;
    if(!prompt) fail('Откройте '+row.href+' для просмотра полного условия.');
    const extra=task?.numline||question?.querySelector('img,svg:not(.katex svg),audio,video,canvas')||/вы услышите|прослушайте|на рисунке/i.test(prompt);
    let verification=extra?'Текстовая часть. Рисунок или запись откройте в тренажёре. Нужна ручная проверка.':'Нужна ручная проверка';
    if(extra)Object.assign(answer,{kind:'manual',answer:''});
    let solution=task?.explain?plain(task.explain):bank?.solution||'';
    if(!extra&&/^oge(?:6|7|8|9|10|12|14|19)$/.test(row.page)) {
      const entry=w[row.page.toUpperCase()+'_FIPI']?.tasks.find(t=>t.fipi===code);
      if(!entry?.checked||task?.fipi!==code)fail('Не подтверждён код ФИПИ.');
      if(row.page==='oge7'&&Array.isArray(task.options)&&Number.isInteger(task.correctIndex)) {
        Object.assign(answer,{kind:'single',answer:String(task.correctIndex+1),
          options:task.options.map(h=>({text:plain(h)}))});
      }
      if(row.page==='oge19'&&task.statements?.length) {
        const keys=task.statements.flatMap((s,i)=>s.isTrue?[String(i+1)]:[]);
        Object.assign(answer,{kind:entry.multi?'multi':'single',answer:entry.multi?keys:keys[0],
          options:task.statements.map(s=>({text:plain(s.text)}))});
        solution=task.statements.map((s,i)=>(i+1)+'. '+plain(s.explain||'')).join('\n');
      }
      if(row.page==='oge9'&&(entry.g!=='fipi'+row.type.slice(1)||answer.kind!=='number'))
        fail('Не подтверждён тип ОГЭ №9.');
      const key=entry.ans??entry.answer;
      if(answer.kind!=='manual'&&key!=null){
        const src=String(key).replace(',','.'), actual=[].concat(answer.answer).join('');
        if(answer.kind==='number'?Math.abs(Number(src)-Number(actual))>1e-8||!Number.isFinite(Number(src)):src!==actual)
          fail('Ответ тренажёра отличается от проверенного ключа ФИПИ.');
        verification='Проверены тип, код и принятый ключ ФИПИ';
      }
    }
    return {id:row.page+'-'+code,title:row.title,source:'ФИПИ · '+code,fipi:code,subject:w.MAI?.context().subjectName||row.subject,
      ...answer,blocks:[{type:'text',value:prompt}],catalogue:{page:row.page,n:row.n,type:row.type},
      solution,verification};
  }
  function verifyNative(task,value) {
    const m=task.meta,near=(v,w)=>Number.isFinite(v)&&Number.isFinite(w)&&Math.abs(v-w)<1e-8;
    if(m?.kind==='lin') {
      const [a,b]=m.L,[c,d]=m.R;
      if(a===c || !near(a*value+b,c*value+d)) fail('Корень не прошёл подстановку.');
      return 'Линейное уравнение проверено подстановкой';
    }
    if(m?.kind==='quad') {
      const {a,b,c,which}=m, d=b*b-4*a*c;
      const roots=[(-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a)].sort((x,y)=>x-y);
      if(!['min','max'].includes(which)||!a||d<0||!roots.every(x=>near(a*x*x+b*x+c,0))||
         !near(value,roots[which==='min'?0:1]))fail('Не подтвердился выбранный корень.');
      return 'Оба корня и выбор ответа проверены подстановкой';
    }
    if(Number.isFinite(task.favorable)&&Number.isFinite(task.total)) {
      if(!(task.total>0&&task.favorable>=0&&task.favorable<=task.total&&near(task.favorable/task.total,value)))
        fail('Вероятность не прошла проверку.');
      return 'Число благоприятных исходов и вероятность сверены';
    }
    return 'Ключ тренажёра. Независимая проверка недоступна';
  }
  class IncompleteCard extends Error {}
  async function nativeSet(row,count,exclude,choice=false,original=''){
    const w=await frame(row.href),nav=w.__trainerCatalog,n=null;
    const unit=(await nav.list(n)).find(u=>u.id===row.type);
    if(!unit?.hasGen)fail('У этого типа нет штатного генератора.');
    const clean=t=>String(t||'').replace(/[\s$]+/g,'').split('Источник:')[0];
    const key=(prompt,kind,options)=>clean(prompt)+(kind==='multi'?options.map(o=>clean(o.text)).sort().join('|'):'');
    const seen=new Set([clean(original),...exclude.map(c=>key(c.blocks?.[0]?.value,c.kind,c.options))]),cards=[];
    for(let i=0;i<Math.max(20,count*6)&&cards.length<count;i++){
      const r=await nav.openAt(row.type,unit.fipi.length+i,n);
      if(!r?.ok||nav.current?.()?.fipi)break;
      const state=w.tsGetState?.(),t=state?.curTask||state?.task;
      if(!t)break;
      let prompt,answer,options=[],kind,solution='',verification='Нужна ручная проверка';
      if(row.page==='oge19'&&t.statements?.length){
        prompt='Какие из приведённых утверждений верны?';
        kind='multi';
        options=t.statements.map(s=>({text:plain(s.text)}));
        answer=t.statements.flatMap((s,i)=>s.isTrue?[String(i+1)]:[]);
        if(!answer.length)continue;
        solution=t.statements.map((s,i)=>(i+1)+'. '+plain(s.explain||'')).join('\n');
        verification='Ключ тренажёра. Проверены номера верных утверждений';
      }else{
        if(t.numline||typeof t.prompt!=='string'||!t.prompt||/<(?:svg|img|canvas|table)\b|на рисунке|по рисунку|на чертеже|на координатной прямой/i.test(t.prompt))break;
        prompt=plain(t.prompt);
        solution=plain(t.explain||'');
        const val=t.correctValue??t.answer;
        if(t.options&&Number.isInteger(t.correctIndex)){
          if(t.options.some(o=>typeof o!=='string'||/<(?:svg|img|canvas)\b/.test(o))) break;
          options=t.options.map(s=>({text:plain(s)}));
          if(choice&&options.length!==4)break;
          kind='single';answer=String(t.correctIndex+1);
          verification='Ключ тренажёра. Независимая проверка недоступна';
        }else if(Number.isFinite(val)){
          verification=verifyNative(t,val);
          kind='number';answer=String(val);
          if(choice){
            const step=Number.isInteger(val)?1:0.1;
            const pool=row.page==='oge10'?[1-val,val/2,1-val/2,0.2,0.25,0.35,0.4,0.6,0.8]:
              [val-step,val+step,val-2*step,val+2*step,-val,val*2,val+3*step];
            const alternatives=[...new Set(pool.map(x=>Number(x.toFixed(9))))].filter(x=>Math.abs(x-val)>1e-8);
            const values=shuf([val,...shuf(alternatives).slice(0,3)]);
            if(values.length!==4)continue;
            options=values.map(x=>({text:display(x).replace('.',',')}));kind='single';answer=String(values.indexOf(val)+1);
          }
        }else break;
      }
      const signature=key(prompt,kind,options);
      if(!signature||seen.has(signature)||new Set(options.map(o=>clean(o.text))).size!==options.length)continue;
      if(kind==='multi'&&choice)break;
      const c=M.cards.validate({id:M.id(),title:row.title,source:'Авторский аналог · генератор Mathh · '+row.page+' · '+row.type,
        blocks:[{type:'text',value:prompt}],kind,answer,options,solution,verification,grade:'9',subject:'Математика',
        topic:row.name,generated:{page:row.page,n:row.n,type:row.type,choice}});
      cards.push(c);seen.add(signature);
    }
    if(cards.length<count) throw new IncompleteCard('В этом типе не удалось собрать полный набор с условием и ключом. Доступно '+cards.length+'. Попробуйте банк или откройте оригинал.');
    return cards;
  }
  function generated(row,count,exclude=[],choice=false,original=''){
    const current=reading.then(()=>nativeSet(row,int(count),exclude,choice,original));
    reading=current.catch(()=>{});
    return current;
  }
  async function similar(count,screen,exclude=[]) {
    count=int(count);
    if(!screen?.page||!screen.type)fail('Откройте задание с типом или укажите условие для авторской карточки.');
    const query={type:screen.type,subject:screen.subject,exam:screen.exam,n:screen.number||screen.n};
    if(query.n&&!/^\d+$/.test(query.n)) delete query.n;
    const row=(await search(query)).find(r=>r.page===screen.page);
    if(!row)fail('Для этого типа автоматический подбор не подтверждён.');
    const keys=new Set(exclude.map(c=>c.fipi)), unique=new Set(exclude.map(c=>c.blocks?.[0]?.value));
    const taken=screen.source?.replace(/^ФИПИ /,'');
    if(taken)keys.add(taken);
    const out=[];
    const candidates=shuf([...new Set(row.fipi.filter(x=>x&&!keys.has(x)))]);
    for(const code of candidates){
      const card=await exact(row,code);
      if(unique.has(card.blocks[0].value))continue;
      unique.add(card.blocks[0].value);
      out.push(card);
      if(out.length===count)return out;
    }
    fail('Других уникальных заданий этого типа в банке · '+out.length+'. Уменьшите число или уточните тип.');
  }
  function rootsOf(screen){
    const str=String(screen.prompt||'').replace(/[−–]/g,'-').replace(/\s/g,'');
    const m=str.match(/x(?:²|\^\{?2\}?)([+-]\d*)x([+-]\d+)=0/);
    if(!m) return '';
    const b=Number(m[1].length===1?m[1]+'1':m[1]), c=Number(m[2]),d=b*b-4*c;
    if(d<0||!Number.isInteger(Math.sqrt(d)))return '';
    const x=(-b-Math.sqrt(d))/2,y=(-b+Math.sqrt(d))/2;
    if([x,y].some(n=>n*n+b*n+c!==0))return '';
    return 'Корни '+display(x)+' и '+display(y)+'. '+(screen.type==='p13'?'Меньший '+display(x):'Больший '+display(y))+'.';
  }
  // Один и тот же подбор для чата и отдельного процесса. Сам подбор ничего не записывает.
  async function pick({number,count,source='fipi',different_types=false,types=[],codes=[]},partial=null) {
    if(!M.teacher())fail('Доступно только преподавателю.');
    if(![6,7,8,9,10,12,13,14,19].includes(number)||!['fipi','generator'].includes(source))
      fail('Уточните номер ОГЭ по математике и источник заданий.');
    count=int(count);
    if(typeof different_types!=='boolean'||![types,codes].every(a=>Array.isArray(a)&&a.length<=20&&
       a.every(x=>typeof x==='string')&&new Set(a.map(x=>x.toLowerCase())).size===a.length))
      fail('Укажите списки без повторов и признак разных типов.');
    if(codes.length&&(source!=='fipi'||codes.length!==count||!codes.every(c=>/^[a-f0-9]{6}$/i.test(c))))
      fail('Число точных кодов ФИПИ должно совпадать с количеством заданий.');
    const page='oge'+number, rows=(await catalogue()).filter(r=>r.page===page);
    const group=types.length?types.map(t=>rows.find(r=>r.type.toLowerCase()===t.toLowerCase())):rows;
    if(group.some(r=>!r))fail('Такого типа у этого номера нет. Проверьте идентификаторы в каталоге.');
    const available=group.filter(r=>source==='fipi'?r.fipi.some(Boolean):r.hasGen);
    if(!available.length||types.length&&available.length!==group.length)
      fail('В выбранном источнике нет заданий для указанных типов.');
    if(different_types&&count>available.length)fail('В источнике доступно разных типов · '+available.length+'.');
    // Только внутренний читатель каталога может запросить остаток. Для обычной команды
    // прежнее требование точного количества остаётся в силе.
    const partialBank=source==='fipi' && !codes.length && Array.isArray(partial?.exclude);
    const previous=partialBank?partial.exclude:[];
    const excluded=new Set([...previous.map(card=>card.fipi),...(partialBank?partial.excludeCodes||[]:[])]);
    const signature=card=>JSON.stringify([card.blocks,number===19?card.options.map(o=>o.text).sort():null]);
    const cards=[],seen=new Set(previous.map(signature)),used=new Set();
    async function add(row,code) {
      if(!row)fail('Код отсутствует в выбранном номере или типе ФИПИ.');
      if(different_types&&used.has(row.type))fail('Среди выбранных кодов повторяется тип '+row.type+'.');
      const original=code?await exact(row,code):(await generated(row,1,cards))[0];
      const card=await M.cards.sourceCheck(original);
      if(!M.teacher())fail('Изменились права преподавателя.');
      if(card.kind==='manual')throw new IncompleteCard('Задание требует рисунка или ручной проверки. Выберите другой тип или источник.');
      const key=signature(card);
      if(seen.has(key)||cards.some(c=>c.id===card.id||code&&c.fipi===code))return false;
      seen.add(key);used.add(row.type);cards.push(card);return true;
    }
    if(codes.length) {
      for(const code of codes.map(c=>c.toUpperCase())) {
        if(!await add(available.find(r=>r.fipi.includes(code)),code)) fail('Выбранные задания совпадают.');
      }
    } else {
      // Берём по одному из каждого типа, пока не наберём нужное количество.
      const skipped=new Set(), max=source==='generator'?count:Math.max(...available.map(r=>r.fipi.length));
      for(let pos=0;pos<max&&cards.length<count;pos++) {
        for(const row of available) {
          if(skipped.has(row.type)||different_types&&used.has(row.type))continue;
          if(source==='fipi'&&(!row.fipi[pos]||excluded.has(row.fipi[pos])))continue;
          try { await add(row,source==='fipi'?row.fipi[pos]:null); }
          catch(error) {
            // Нельзя молча заменить явно выбранный тип или скрыть ошибку ключа.
            if(types.length||!(error instanceof IncompleteCard))throw error;
            skipped.add(row.type);
          }
          if(cards.length===count)break;
        }
      }
    }
    if(!partialBank && cards.length!==count)fail('Доступно уникальных заданий · '+cards.length+'. Уменьшите количество.');
    return cards;
  }
  M.tasks={pick,bankFields,rootsOf,generated,generate,fipi13,verify,search,exact,similar,frame,catalogue,captureBank};
  const reg=(name,description,keywords,params,prepare,risk='read',reversible=false)=>M.register({name,description,keywords,params,prepare,risk,reversible});
  reg('task_pick','Подобрать разные задания ОГЭ по математике из банка или генератора',/подбери|разн.*тип|тип.*разн/i,
    {number:'номер ОГЭ',count:'число от 1 до 20',source:'fipi (по умолчанию) или generator',
     different_types:'true для разных типов',types:'только эти типы из каталога',codes:'точные коды ФИПИ по порядку'},
    async args=>{
      const cards=await pick(args);
      return {cards,preview:cards.map((c,i)=>(i+1)+'. '+c.source+' · '+(c.catalogue?.type||c.generated?.type||c.tags[0])+' · '+c.verification).join('\n')};
    });
  reg('task_search','Найти типы в каталоге, включая предмет, экзамен, номер, код или тему',/найди|поиск|тип|номер|банк|фипи|огэ|егэ/i,
    {query:'запрос'},async({query},ctx)=>{
      const rows=await search(query||ctx.text);
      return {preview:rows.map(r=>[r.title,r.name,r.href,r.type,'Кодов ФИПИ '+r.fipi.filter(Boolean).length,r.hasGen?'Есть генератор':''].filter(Boolean).join(' · ')).join('\n')||'Совпадений нет.'};
    });
  reg('task_exact','Получить проверяемый вариант по коду из банка',/код|фипи|вариант/i,{fipi:'код из шести знаков'},async({fipi})=>{
    const code=String(fipi).toUpperCase();
    if(!/^[A-F0-9]{6}$/.test(code)) fail('Уточните код ФИПИ.');
    const rows=await search({fipi:code});
    if(rows.length!==1) fail('Уточните тип и код задания.');
    const card=await exact(rows[0],code);
    return {preview:card.source+' · '+card.verification,cards:[card]};
  });
  const genParams={count:'число от 1 до 20',smaller:'Явно запросить ОГЭ №9 с двумя отрицательными корнями без открытого типа. true для меньшего, false для большего',choice:'true для четырёх вариантов'};
  const options=(args,ctx)=>({smaller:ctx.external&&args.smaller!=null?args.smaller:/меньш\S* кор/i.test(ctx.text)||(!/больш\S* кор/i.test(ctx.text) && ctx.screen?.type==='p13'),
    choice:ctx.external&&args.choice!=null?args.choice:/выбор|вариант\S* ответ/i.test(ctx.text),exclude:ctx.cards});
  reg('task_generate','Подобрать задания открытого типа или составить аналоги ОГЭ №9 с двумя отрицательными корнями',/похож|аналог|корн|уравнен|задан|пример/i,genParams,
    async(a,ctx)=>{
      const negative=ctx.external&&a.smaller!=null&&!ctx.screen?.type||/отрицательн.*корн|корн.*отрицательн/i.test(ctx.text);
      if(negative)
        return {cards:await generate(a.count||5,options(a,ctx)),preview:'Авторские аналоги. Оба корня проверены подстановкой.'};
      const row=(await catalogue()).find(r=>r.page===ctx.screen?.page&&r.type===ctx.screen?.type&&r.hasGen);
      if(row&&!/фипи|банк/i.test(ctx.text)){
        try {
          const cards=await generated(row,a.count||5,ctx.cards,options(a,ctx).choice,ctx.screen.prompt);
          return {cards,preview:'Аналоги из штатного генератора. '+[...new Set(cards.map(c=>c.verification))].join(' ')};
        }catch(e){if(/новы|сгенер/i.test(ctx.text)||!row.fipi.some(Boolean))throw e;}
      }
      const cards=await similar(a.count||5,ctx.screen,ctx.cards);
      return {cards,preview:'Другие задания того же типа из банка. '+[...new Set(cards.map(c=>c.verification))].join(' ')};
    });
  async function replacePicked(index,items){
    const cards=items.slice(), i=int(index,cards.length)-1, old=cards[i];
    if(old.roots) cards[i]=(await generate(1,{...old,exclude:cards}))[0];
    else if(old.generated){
      const row=(await catalogue()).find(r=>r.page===old.generated.page&&r.type===old.generated.type);
      if(!row)fail('Не удалось восстановить тип генератора.');
      cards[i]=(await generated(row,1,cards,old.generated.choice))[0];
    }
    else if(old.catalogue) cards[i]=(await similar(1,old.catalogue,cards))[0];
    else if(old.id.startsWith('oge13-')) cards[i]=(await fipi13(1,cards.map(c=>c.fipi),'',old.tags[0]))[0];
    else fail('Для этого материала нет проверяемой автоматической замены.');
    return {preview:'Изменено только задание №'+(i+1)+'. Остальные сохранены.',cards};
  }
  M.tasks.replacePicked=replacePicked;
  reg('task_replace','Заменить только одно задание последнего комплекта',/замен|поменяй|другой/i,
    {index:'номер с 1'},({index},ctx)=>replacePicked(index,ctx.cards));
  reg('task_homework','Создать задачи с четырьмя вариантами, сохранить в коллекцию и подготовить домашнюю работу',/домаш|домашк|коллекц|дз\b/i,
    {...genParams,title:'название',collection:'название коллекции'},async(a,ctx)=>{
      const row=(await catalogue()).find(r=>r.page===ctx.screen?.page&&r.type===ctx.screen?.type&&r.hasGen);
      const useCurrent=row&&!/отрицательн.*корн|корн.*отрицательн/i.test(ctx.text);
      const title=a.title||(useCurrent?row.title:'Квадратные уравнения');
      const choice=!ctx.external||a.choice!==false;
      const cards=useCurrent?await generated(row,a.count||5,ctx.cards,choice,ctx.screen.prompt):await generate(a.count||5,{...options(a,ctx),choice});
      const library=await M.cards.propose(cards,a.collection||title);
      const work=await M.tools.get('work_create').prepare({title,kind:'hw'},{...ctx,cards});
      return {preview:library.preview+'\n'+work.preview+'\nНичего не отправляется ученикам.',cards,sensitive:true,
        version:async()=>JSON.stringify([await library.version?.(),await work.version?.()]),
        async apply(){
          const saved=await library.apply();
          try { return saved+'\n'+await work.apply(); }
          catch(e){await library.undo?.(); throw e;}
        }, async undo(){ await work.undo?.(); await library.undo?.(); return 'Работа и добавление в коллекцию отменены.'; }};
    },'sensitive',true);
  reg('basket_list','Прочитать текущую подборку Mathh',/подборк|корзин/i,{},async()=>{
    if(!window.Basket) await load('basket-core.js');
    return {preview:Basket.all().map((t,i)=>(i+1)+'. '+t.text).join('\n')||'Подборка пуста.'};
  });
  reg('basket_add','Добавить в подборку последние условия без ключей',/подборк|корзин/i,{},async(_,ctx)=>{
    if(!window.Basket) await load('basket-core.js');
    if(!ctx.cards.length) fail('Сначала подготовьте задания.');
    const items=ctx.cards.map(c=>({trainerId:'author',modeTitle:c.title,text:[...c.blocks.map(b=>b.value),...(c.options||[]).map((o,i)=>(i+1)+') '+o.text)].join('\n')}));
    const ids=[];
    return {preview:items.map(x=>x.text).join('\n\n'),version:()=>JSON.stringify(Basket.all().map(t=>t.id)),
      async apply(){ for(const t of items) ids.push(Basket.add(t).id); if(!ids.every(id=>Basket.all().some(t=>t.id===id))) fail('Проверьте подборку.'); return 'Добавлено в подборку · '+ids.length; },
      async undo(){ids.forEach(id=>Basket.remove(id));return 'Добавление отменено.';}};
  },'write',true);
  reg('reference_search','Справочные материалы из библиотеки',/теори|справоч|библиотек/i,{query:'предмет или название'},async({query})=>{
    const rows=await fetch('reference-catalog.json').then(r=>r.json());
    const all=rows.flatMap(s=>s.exams.flatMap(e=>e.materials.map(m=>[s.subject,e.exam,m.title,m.source,m.pages?.[0]?.src].join(' · '))));
    return {preview:all.filter(s=>!query||s.toLowerCase().includes(query.toLowerCase())).join('\n')||'Нет совпадений.'};
  });
  // Для методической карточки коэффициенты и знак задаются отдельно. Все три случая
  // дискриминанта следуют из квадратного трёхчлена, включая границы промежутков.
  function inequalityGuide({left=2,right=3,sign='≤',a=1}) {
    const op=({'<':'<','>':'>','<=':'≤','>=':'≥','≤':'≤','≥':'≥'})[sign];
    if(!['<','>','≤','≥'].includes(op)||![left,right,a].every(x=>Number.isInteger(x)&&Math.abs(x)<=30)||!a||left===right)
      fail('Для примера нужны два разных целых корня и ненулевой коэффициент, по модулю до 30.');
    const [l,h]=[left,right].sort((x,y)=>x-y), b=-a*(l+h), c=a*l*h, d=b*b-4*a*c;
    const eq=(a===1?'':a===-1?'-':a)+'x^2'+(b?(b>0?'+':'-')+(Math.abs(b)===1?'':Math.abs(b))+'x':'')+(c?(c>0?'+':'')+c:'');
    const inside=(a>0)===['<','≤'].includes(op), closed=['≤','≥'].includes(op);
    const lo=closed?'[':'(',hi=closed?']':')';
    const result=inside?lo+l+';'+h+hi:'(-\\infty;'+l+hi+'\\cup'+lo+h+';+\\infty)';
    for (const x of [l-1,l,(l+h)/2,h,h+1]){
      const v=a*x*x+b*x+c, expected=({'<':v<0,'>':v>0,'≤':v<=0,'≥':v>=0})[op];
      const chosen=(x===l||x===h)?closed:inside?x>l&&x<h:x<l||x>h;
      if(expected!==chosen||((x===l||x===h)&&v!==0)) fail('Проверка знаков не пройдена.');
    }
    const tex=op==='≤'?'\\le ':op==='≥'?'\\ge ':op;
    const sq=x=>x<0?'('+x+')':String(x);
    return [
      'Квадратные неравенства',
      '1. Перенесите всё влево. Справа 0.',
      '2. Найдите $D=b^2-4ac$.',
      'При $D<0$ знак всегда как у $a$.',
      'При $D=0$ в корне ноль, вне корня знак как у $a$.',
      'При $D>0$ вне корней знак как у $a$, между ними — противоположный.',
      '3. Выберите нужные промежутки. Корни включайте только при $\\le$ или $\\ge$.',
      '',
      'Пример',
      '$'+eq+tex+'0$',
      '$D='+sq(b)+'^2-4\\cdot '+sq(a)+'\\cdot '+sq(c)+'='+d+'$',
      '$x=\\frac{'+(-b)+'\\pm '+Math.sqrt(d)+'}{'+(2*a)+'}$',
      '$x_1='+l+',\\quad x_2='+h+'$',
      (a>0?'Ветви вверх. ':'Ветви вниз. ')+(inside?'Берём между корнями.':'Берём вне корней.'),
      'Ответ $x\\in '+result+'$'
    ].join('\n');
  }
  M.tasks.inequalityGuide=inequalityGuide;
  reg('board_inequality','Написать на доске правило для квадратных неравенств с проверенным примером. Можно вызвать без параметров.',
    /квадратн.*неравенств/i,{left:'первый целый корень',right:'второй целый корень',sign:'<, >, <= или >=',a:'старший коэффициент',board:'имя доски'},async(a,ctx)=>{
      const content=inequalityGuide(a);
      return M.tools.get('board_text').prepare({text:content,board:a.board,position:/справа|правее/i.test(ctx.text)?'right':'auto'},ctx);
    },'write',true);
})();
