/* Личная библиотека остаётся на Mac. В коллекциях хранятся ссылки, а на урок
   передаётся независимый экземпляр. Одинаковая проверка для ручного ввода и ИИ. */
(() => {
  'use strict';
  const M = window.MAI;
  if (!M || M.cards) return;
  const kinds = { number:'Число', text:'Текст', single:'Один вариант', multi:'Несколько вариантов',
    fields:'Несколько полей', match:'Соответствие', order:'Последовательность', manual:'Развёрнутый ответ' };
  const blockNames = {text:'Текст',formula:'Формула',table:'Таблица',graph:'График',image:'Изображение'};
  const choices = k => ['single','multi','order','match'].includes(k);
  const str = v => String(v ?? '').trim();
  const norm = v => str(v).toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/−/g,'-').replace(/\s+/g,' ');
  const array = v => Array.isArray(v) ? v : [v];
  const split = v => Array.isArray(v) ? v.map(str) : str(v).split(/[,;]+/).map(str).filter(Boolean);
  const unique = a => [...new Set(a)];
  const fail = s => { throw Error(s); };
  const teacher = () => { if (!M.teacher()) fail('Откройте преподавательское окно.'); return M.account(); };
  const checkOwner = owner => { if (teacher()!==owner) fail('Изменился аккаунт. Откройте библиотеку заново.'); };
  const num = v => {
    const t = str(v).replace(/−/g,'-').replace(/,/g,'.');
    const re = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
    const a=t.split('/').map(str);
    if (a.length > 2 || !a.every(x=>re.test(x))) return NaN;
    const n=Number(a[0])/Number(a[1]??1);
    return Number.isFinite(n) ? n : NaN;
  };
  function image(v) {
    if (typeof v!=='string' || v.length>5600000 || !/^data:image\/(?:jpeg|png|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(v))
      fail('Выберите PNG, JPEG или WebP до 4 МБ.');
    return v;
  }
  function graphData(v) {
    const src = typeof v === 'string' ? v.split(/[;\s]+/) : v;
    const a=['a','b','c'].map((k,i)=> num(Array.isArray(src)?src[i]:src?.[k]));
    if (a.some(n=>!Number.isFinite(n)||Math.abs(n)>10000)) fail('Проверьте три коэффициента графика.');
    return a;
  }
  function tableData(v) {
    return (Array.isArray(v) ? v : str(v).split('\n')).map(r=>Array.isArray(r)? r.map(str):str(r).split(/\||\t/).map(str));
  }
  function normalize(src={}) {
    const obj = structuredClone(src);
    const kind = obj.kind || 'number';
    const blocks = Array.isArray(obj.blocks) ? obj.blocks : [{type:'text',value:str(obj.text)}];
    const options = (obj.options||[]).map(v=>typeof v==='string'? {text:v}: {text:str(v.text), image:v.image||''});
    const answer = ['multi','order','match'].includes(kind)?split(obj.answer) :
      kind==='fields' ? array(obj.answer).map(str) : str(obj.answer);
    return {...obj,id:str(obj.id)||M.id(),title:str(obj.title),blocks,kind,options,answer,
      solution:str(obj.solution),hints:array(obj.hints).map(str).filter(Boolean),source:str(obj.source)||'Авторское задание',
      subject:str(obj.subject),grade:str(obj.grade),topic:str(obj.topic),difficulty:str(obj.difficulty),
      tags:unique(split(obj.tags).filter(Boolean)), attempts:Number(obj.attempts||0), tolerance:num(obj.tolerance||0),
      alternatives:array(obj.alternatives??obj.alts).map(str).filter(Boolean), instant:obj.instant??(kind==='single'),
      labels:array(obj.labels).map(str), shuffle:!!obj.shuffle };
  }
  function validate(src) {
    const c=normalize(src), {blocks,kind,options,answer}=c;
    if (!Object.hasOwn(kinds,kind)) fail('Неизвестный формат ответа.');
    if (!blocks.length || blocks.length>50) fail('Добавьте от 1 до 50 блоков.');
    for (const b of blocks) {
      if (!Object.hasOwn(blockNames,b.type)) fail('Неизвестный блок.');
      if (!str(b.value)) fail('Заполните блок «'+blockNames[b.type]+'».');
      if (b.type==='image') image(b.value);
      else if (b.type==='graph') graphData(b.value);
      else if (b.type==='table') {
        const rows=tableData(b.value);
        if (!rows.length || rows.length>50 || rows[0].length>20 || rows.some(r=>r.length!==rows[0].length))
          fail('Проверьте число ячеек в строках таблицы. Допустимо до 50 строк и 20 столбцов.');
      } else if (typeof b.value!=='string'||b.value.length>12000) fail('Блок текста слишком длинный.');
      else if (b.type==='formula' && window.katex) {
        try { katex.renderToString(b.value,{...mathOpts,throwOnError:true}); }
        catch { fail('Проверьте формулу LaTeX.'); }
      }
    }
    if (kind!=='manual' && (!array(answer).length || array(answer).some(x=>!str(x)))) fail('Заполните правильный ответ.');
    if (choices(kind)) {
      if (options.length<2 || options.length>50) fail('Нужно от двух до пятидесяти вариантов.');
      const keys = options.map(o=>{
        if (!o.text && !o.image) fail('Заполните каждый вариант.');
        if (o.image) image(o.image);
        return (Number.isFinite(num(o.text))?String(num(o.text)):str(o.text).replace(/\s+/g,' '))+'|'+(o.image||'');
      });
      if (unique(keys).length!==options.length) fail('Варианты ответа не должны повторяться.');
      if (array(answer).some(x=>!(/^[1-9]\d*$/.test(x)) || +x>options.length)) fail('Выберите правильные номера вариантов.');
      if (kind==='match' && (!c.labels.length || c.labels.some(x=>!x) || answer.length!==c.labels.length))
        fail('Каждому элементу слева требуется пара.');
      if (kind==='order' && answer.length!==options.length) fail('Укажите порядок всех вариантов.');
      if (kind!=='match' && unique(array(answer)).length!==array(answer).length) fail('Номер варианта повторяется.');
    }
    if (kind==='number' && [answer,...c.alternatives].some(a=>!Number.isFinite(num(a)))) fail('Ответ должен быть числом или дробью.');
    if (!Number.isFinite(c.tolerance)||c.tolerance<0) fail('Погрешность должна быть неотрицательной.');
    if (!Number.isInteger(c.attempts)||c.attempts<0||c.attempts>100) fail('Число попыток — целое от 0 до 100.');
    if (!c.title) c.title = str(blocks.find(b=>b.type==='text')?.value).slice(0,70) || c.topic || kinds[kind];
    return c;
  }
  function same(x,y,tol=0) {
    const n=num(x), m=num(y);
    return Number.isFinite(n) && Number.isFinite(m)
      ? Math.abs(n-m)<=tol+Number.EPSILON*Math.max(1,Math.abs(n),Math.abs(m))*4 : norm(x)===norm(y);
  }
  function check(src,value) {
    const c=normalize(src);
    if (c.kind==='manual') return null;
    if (c.kind==='number') return Number.isFinite(num(value)) && [c.answer,...c.alternatives].some(x=>same(x,value,c.tolerance));
    if (c.kind==='text') return [c.answer,...c.alternatives].some(x=>norm(x)===norm(value));
    if (c.kind==='fields') return array(value).length===c.answer.length && c.answer.every((x,i)=>same(x,array(value)[i],c.tolerance));
    const a=array(c.answer).map(str), b=split(value);
    if (c.kind==='multi') { a.sort(); b.sort(); }
    return a.length===b.length && a.every((x,i)=>x===b[i]);
  }
  // Сопоставляем условие, код, реальный вариант и его ключ. Перестановка
  // допустима только с сохранением того же правильного варианта ответа.
  const lines=new Map(), pending=new Map();
  async function sourceCheck(src,options){
    const c=validate(src);
    const claims=/фипи|fipi/i.test(c.source);
    if(!c.fipi) {
      if(claims && !/^(?:Копия|Авторская правка|Авторское задание)/i.test(c.source))
        c.source='Авторское задание · по материалу '+c.source;
      return c;
    }
    const code=String(c.fipi).toUpperCase();
    if(!/^[A-F0-9]{6}(?:, [A-F0-9]{6}){0,14}$/.test(code))fail('Проверьте код ФИПИ.');
    let p=pending.get(code);
    if (!p) {
      p=(async()=>{
        if(c.id.startsWith('oge13-')){
          const [original]=await M.tasks.fipi13(1,[],code);
          const win=await M.tasks.frame('oge13.html');
          const row=win.OGE13_FIPI.tasks.find(r=>r.fipi===code);
          const built=win.buildBankTask(row);
          const tpl=document.createElement('template');
          for(const html of [built.prompt,...built.options]){
            tpl.innerHTML=html;
            for(const line of tpl.content.querySelectorAll('.oge13-line')){
              // Только разметка встроенного рендера Mathh. Ввод пользователя, файл и
              // результат модели здесь не становятся HTML ни при каких обстоятельствах.
              const label=line.getAttribute('aria-label');
              line.querySelectorAll('.katex-mathml').forEach(n=>n.remove());
              lines.set(label,line.cloneNode(true));
            }
          }
          return normalize(original);
        }
        const rows=await M.tasks.search({fipi:code});
        if(rows.length!==1) fail('Не удалось однозначно сверить вариант ФИПИ.');
        return normalize(await M.tasks.exact(rows[0],code));
      })();pending.set(code,p);p.catch(()=>pending.delete(code));
    }
    const original=await p;
    const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    const vals=o=>o.options.map(v=>JSON.stringify([v.text,v.image||'']));
    const keys=o=>[].concat(o.answer).map(v=>vals(o)[+v-1]).sort();
    if (original.id!==c.id || original.source!==c.source || original.kind!==c.kind ||
        !same(original.blocks,c.blocks)|| !same(vals(original).sort(),vals(c).sort())||
        (!choices(c.kind)?!same(original.answer,c.answer):!same(keys(original),keys(c)))||
        original.solution!==c.solution || !same(original.alternatives,c.alternatives) || c.tolerance || c.hints.length)
      fail('Условие, варианты или ключ изменены. Сохраните авторскую копию без кода ФИПИ.');
    // В коллекции варианты можно переставить. На доске тренажёр показывает
    // исходный порядок, поэтому и ключ для чтения ИИ должен быть исходным.
    if(options?.bankOrder)return structuredClone(original);
    return c;
  }
  function richLines(value) {
    if(!value.includes('На числовой прямой отмечено:'))return null;
    const pair=[...lines].find(([label])=>value.endsWith(label));
    if(!pair)return null;
    const box=el('span','mc-rich');
    const before=value.slice(0,-pair[0].length).trim();
    if(before)box.append(document.createTextNode(before+' '));
    box.append(pair[1].cloneNode(true));return box;
  }
  function instance(src) {
    const c=normalize(src);
    if (c.shuffle && choices(c.kind)) {
      const pairs=c.options.map((o,i)=>[o,String(i+1)]);
      for (let i=pairs.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1)); [pairs[i],pairs[j]]=[pairs[j],pairs[i]];
      }
      const remap=v=>String(pairs.findIndex(p=>p[1]===v)+1);
      c.options=pairs.map(p=>p[0]);
      c.answer=c.kind==='single' ? remap(c.answer) : c.answer.map(remap);
      c.shuffle=false;
    }
    return c;
  }

  /* Сравнение версий и запись в одной транзакции защищают параллельные вкладки. */
  let dbPromise;
  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve,reject)=>{
      const req=indexedDB.open('mathh-local-cards',1);
      req.onupgradeneeded=()=>{ for(const k of ['library','instances']) req.result.createObjectStore(k); };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    return dbPromise;
  }
  function blank() { return {rev:0,cards:[],collections:[],stars:[],recent:[]}; }
  async function library(edit,owner=teacher()) {
    const db=await database(); checkOwner(owner);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('library',edit?'readwrite':'readonly'), store=tx.objectStore('library'), get=store.get(owner);
      let value;
      get.onsuccess=()=>{
        try {
          checkOwner(owner); value=get.result||blank();
          if (edit) { edit(value); value.rev++; store.put(value,owner); }
        } catch(e) { tx.abort(); reject(e); }
      };
      tx.oncomplete=()=>resolve(value);
      tx.onabort=()=>reject(tx.error||Error('Не удалось сохранить библиотеку. Проверьте место на диске.'));
    });
  }
  async function snapshot(id,card) {
    const owner=teacher(), db=await database(); checkOwner(owner);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('instances',card?'readwrite':'readonly'), store=tx.objectStore('instances');
      const req=card?store.put(card,[owner,id]):store.get([owner,id]);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error||Error('Ошибка записи экземпляра задания.'));
    });
  }
  function group(lib,name,create=false) {
    const title=str(name); if (!title) return null;
    if (title.length>100) fail('Введите название коллекции до 100 символов.');
    let g=lib.collections.find(g=>norm(g.title)===norm(title));
    if (!g && create) { g={title,ids:[]}; lib.collections.push(g); }
    return g;
  }
  function recent(lib,id) { lib.recent=[id,...lib.recent.filter(x=>x!==id)].slice(0,30); }
  function merge(lib,cards,name) {
    const g=group(lib,name,true);
    for(const c of cards) {
      const i=lib.cards.findIndex(x=>x.id===c.id);
      if (i>=0 && c.rev!==lib.cards[i].rev) fail('Карточка уже изменена. Откройте свежий вариант.');
      c.rev=(i<0?0:lib.cards[i].rev)+1;
      if (i<0) lib.cards.push(c); else lib.cards[i]=c;
      if (g && !g.ids.includes(c.id)) g.ids.push(c.id);
      recent(lib,c.id);
    }
  }
  function validated(cards) {
    if (!Array.isArray(cards)||!cards.length||cards.length>100) fail('Выберите от 1 до 100 заданий.');
    const result=cards.map(validate);
    if (unique(result.map(x=>x.id)).length!==result.length) fail('Повтор задания в наборе.');
    return result;
  }
  async function save(cards,name) {
    const copies=await Promise.all(validated(cards).map(sourceCheck));
    await library(lib=>merge(lib,copies,name));
    return copies;
  }
  async function propose(cards,title) {
    const owner=teacher(), originals=await library(), copies=await Promise.all(validated(cards).map(sourceCheck)), name=str(title);
    let revision=null;
    for (const c of copies) {
      const old=originals.cards.find(x=>x.id===c.id);
      if (old) {
        const sameContent=['title','blocks','options','answer','kind','solution','source']
          .every(k=>JSON.stringify(old[k])===JSON.stringify(c[k]));
        if (sameContent) c.rev=old.rev;
        else { c.id=M.id(); delete c.rev; }
      }
    }
    return {preview:(name?'Добавить в коллекцию «'+name+'»':'Сохранить в «Мои задания»')+' — '+copies.map(c=>c.title).join(', ')+'.',
      cards:structuredClone(copies),sensitive:copies.length>1,version:()=>owner+':'+originals.rev,
      async apply(){
        checkOwner(owner);
        const result=await library(lib=>{
          if (lib.rev!==originals.rev || revision!=null) fail('Библиотека изменилась. Повторите предпросмотр.');
          merge(lib,copies,name);
        },owner);
        revision=result.rev;
        return 'Сохранено заданий — '+copies.length+'.';
      },
      async undo(){
        checkOwner(owner);
        await library(lib=>{
          if (revision==null||lib.rev!==revision) fail('После записи библиотека изменилась. Отмена заблокирована.');
          const rev=lib.rev; Object.assign(lib,originals,{rev});
        },owner);
        revision=null; return 'Изменения в библиотеке отменены.';
      }};
  }

  const el=(tag,cls='',text)=>{
    const node=document.createElement(tag); if (cls) node.className=cls; if (text!=null) node.textContent=text; return node;
  };
  const div=(cls,...children)=>{const d=el('div',cls); d.append(...children);return d;};
  const mathOpts={output:'html',strict:'ignore',throwOnError:false,trust:false,maxExpand:350,maxSize:20};
  function formula(v){
    const s=el('span','mc-math');
    if (window.katex) {
      try { window.katex.render(str(v),s,mathOpts); } catch { s.textContent=str(v); }
    } else s.textContent=str(v);
    return s;
  }
  function rich(v){
    const line=richLines(str(v));if(line)return line;
    const s=el('span','mc-rich');
    str(v).split(/(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/).forEach((part,i)=>{
      if (!part) return;
      const n=part.startsWith('$')&&!part.startsWith('$$')?1:2;
      s.append(i%2?formula(part.slice(n,-n)):document.createTextNode(part));
    });
    return s;
  }
  function graphic(value){
    const [a,b,c]=graphData(value), svg=elSvg('svg',{viewBox:'0 0 360 232',role:'img','aria-label':'y = '+a+'x² + '+b+'x + '+c});
    function elSvg(tag,attrs){
      const o=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs)) o.setAttribute(k,String(v)); return o;
    }
    function path(d,stroke,width,opacity=1){
      svg.append(elSvg('path',{d,stroke,'stroke-width':width,opacity,fill:'none'}));
    }
    const scale=Math.max(1,Math.ceil(Math.abs(c)/4)), step=20/scale;
    let grid='', line='';
    for(let i=20;i<360;i+=20)grid+='M'+i+' 6v220';
    for(let i=16;i<232;i+=20)grid+='M6 '+i+'h348';
    path(grid,'currentColor',.8,.14);
    path('M6 116H354l-6 -3m6 3l-6 3M180 226V6l-3 6m3 -6l3 6','currentColor',1.25);
    for(let i=6;i<=354;i++) {
      const x=(i-180)/20, y=116-step*(a*x*x+b*x+c);
      line+=(i===6?'M':'L')+i+' '+Math.round(y*100)/100;
    }
    path(line,'var(--mathh-accent-text, currentColor)',2.3);
    [[343,132,'x'],[168,12,'y'],[167,131,'0'],[197,131,'1'],[185,95,scale]].forEach(([x,y,t])=>{
      const text=elSvg('text',{x,y,'font-size':12,fill:'currentColor'});text.textContent=t;svg.append(text);
    });
    return svg;
  }
  function picture(url){
    const i=el('img','mc-pic'); i.alt='Рисунок к заданию';i.src=image(url); i.draggable=false;return i;
  }
  function renderBlocks(blocks,host){
    for(const b of blocks){
      const box=div('mc-block mc-'+b.type);
      if (b.type==='formula') box.append(formula(b.value));
      else if (b.type==='table') {
        const table=el('table');
        for (const row of tableData(b.value)) {
          const tr=table.insertRow(); for(const v of row)tr.insertCell().append(rich(v));
        }
        box.append(table);
      } else if (b.type==='image') { if (b.value) box.append(picture(b.value)); }
      else if (b.type==='graph') box.append(graphic(b.value));
      else box.append(rich(b.value));
      host.append(box);
    }
  }
  function field(type,name,value,change) {
    const node=el(type==='textarea'?'textarea':'input');
    if (type!=='textarea') node.type=type;
    node.setAttribute('aria-label',name);
    if(type==='checkbox'||type==='radio') node.checked=!!value;
    else if (value!=null) node.value=String(value);
    if (change) node.addEventListener('input',()=>change(type==='checkbox'||type==='radio'?node.checked:node.value));
    return node;
  }
  function label(name,child){const l=el('label','mc-field'); l.append(el('span','',name),child);return l;}
  function pick(name,values,value,change) {
    const s=el('select');s.setAttribute('aria-label',name);
    for(const [k,v] of Object.entries(values)) s.add(new Option(v,k));
    s.value=value;s.onchange=()=>change?.(s.value);return s;
  }
  function button(text,action,cls='',desc=''){
    const b=el('button',cls,text);b.type='button';
    if (desc) { b.title=desc;b.setAttribute('aria-label',desc); }
    b.onclick=async(e)=>{try {await action(e);} catch(err){ notify(err.message,true); }};
    return b;
  }
  function optionNode(o,i){
    const box=div('mc-option',el('span','mc-index',String(i+1)));
    if (o.text) box.append(rich(o.text));
    if (o.image) box.append(picture(o.image));
    return box;
  }
  /* Не показываем решение, подсказку и ответ в ученической разметке по умолчанию. */
  function render(src,host,{key=false,interactive=false,onAnswer,showCheck=true}={}) {
    const c=normalize(src), root=div('mc-face'), controls=[], choicesList=[], result=el('span','mc-result');
    const groupId='card-'+M.id(), values=['',...c.options.map((_,i)=>String(i+1))];
    renderBlocks(c.blocks,root);
    let tries=0,done=false;
    const commit=button('Проверить',()=>submit(),'mc-primary');
    const controlsBox=div('mc-answer');
    function appendControl(v,name){
      controls.push(v);controlsBox.append(name?label(name,v):v);
    }
    function read(){
      if (c.kind==='single'||c.kind==='multi') {
        const chosen=choicesList.flatMap((f,i)=>f.checked?[String(i+1)]:[]);
        return c.kind==='single' ? chosen[0]||'' : chosen;
      }
      const entered=controls.map(f=>str(f.value));
      return ['match','order','fields'].includes(c.kind)?entered:entered[0]||'';
    }
    function submit(){
      if (done) return;
      const val=read();
      if (!array(val).length || array(val).some(x=>!str(x))) { result.textContent='Заполните ответ.'; return; }
      const ok=check(c,val);
      tries++;
      const exhausted=c.attempts && tries>=c.attempts;
      done=ok===true || exhausted || ok===null;
      result.dataset.ok=String(ok);
      result.textContent=ok===null?'Нужна проверка преподавателя.':ok?'Верно!':exhausted?'Попытки закончились.':'Попробуйте ещё раз.';
      result.textContent+='  '+tries+(c.attempts?' из '+c.attempts:'');
      if (done) for(const node of [...controls,...choicesList,commit]) node.disabled=true;
      onAnswer?.(val,ok,tries);
      return ok;
    }
    if (choices(c.kind)) {
      c.options.forEach((v,i)=>{
        const opt=optionNode(v,i);
        if (interactive && ['single','multi'].includes(c.kind)) {
          const f=field(c.kind==='single'?'radio':'checkbox','Вариант '+(i+1),false);
          f.name=groupId; choicesList.push(f);
          const l=el('label','mc-choice'); l.append(f,opt); root.append(l);
          if(c.instant && showCheck) f.onchange=()=>{ if (c.kind==='single' || choicesList.filter(x=>x.checked).length===c.answer.length) submit(); };
        } else root.append(opt);
      });
    }
    if (interactive || c.kind==='match' || c.kind==='fields' || c.kind==='order') {
      if (c.kind==='manual') appendControl(field('textarea','Развёрнутый ответ',''));
      else if (c.kind==='number'||c.kind==='text') appendControl(field('text','Ответ',''),'Ответ');
      else if (c.kind==='fields') c.answer.forEach((_,i)=>{
        const name=c.labels[i]||'Поле '+(i+1);
        appendControl(field('text',name,''),name);
      });
      else if (c.kind==='match'||c.kind==='order') {
        const names=c.kind==='match'?c.labels:c.options.map((_,i)=>'Место '+(i+1));
        names.forEach((name,i)=>{
          const s=pick('Номер варианта '+(i+1),Object.fromEntries(values.map(v=>[v,v||'—'])),'');
          controls.push(s);controlsBox.append(div('mc-pair',rich(name),s));
        });
      }
      if (!interactive) for(const input of controls)input.disabled=true;
      if (controlsBox.childElementCount)root.append(controlsBox);
      if (interactive && showCheck) {
        const row=div('mc-row');
        if (!(c.instant && ['single','multi'].includes(c.kind))) row.append(commit);
        if (c.kind==='manual') commit.textContent='На проверку';
        result.setAttribute('role','status');row.append(result);root.append(row);
        root.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){e.preventDefault();submit();}};
      }
    }
    if (interactive) c.hints.forEach((v,i)=>{
      const d=el('details');d.append(el('summary','','Подсказка '+(i+1)),rich(v));root.append(d);
    });
    if (key) {
      const k=div('mc-key',el('strong','','Ключ преподавателя'));
      k.append(rich(c.kind==='manual'?'Развёрнутый ответ проверяет преподаватель.':array(c.answer).join('; ')));
      if (c.alternatives.length)k.append(rich('Также подходит '+c.alternatives.join('; ')));
      if (c.solution)k.append(rich(c.solution));
      k.append(el('small','',c.source));
      if(c.verification)k.append(el('small','',c.verification));
      if (!c.verified && !c.verification && c.kind!=='manual') k.append(el('small','','Независимая проверка условия и ключа не выполнена.'));
      root.append(k);
    }
    host.append(root);
    if (c.fipi && c.id.startsWith('oge13-') && !root.querySelector('.oge13-line') && root.textContent.includes('На числовой прямой отмечено:')){
      sourceCheck(c).then(()=>{
        for(const target of root.querySelectorAll('.mc-rich')){
          const line=richLines(target.textContent);
          if(line)target.replaceWith(line);
        }
      }).catch(()=>{});
    }
    return {read,check:submit,node:root};
  }

  M.cards={open:(...args)=>openLibrary(...args), save, list:async()=> (await library()).cards, render, check, propose, instance,
    validate, sourceCheck, normalize, snapshot, renderBlocks, optionNode, rich, image, kinds, tableData, graphData, num, formula};

  let dialog, owner, body, title, status, data, screen, draft, collection, tab='', search='', editing=false;
  const filters={subject:'',grade:'',topic:'',difficulty:'',tag:''};
  function notify(s,error=false){
    if (!status?.isConnected) throw Error(s);
    status.dataset.error=String(error);status.textContent=s;
  }
  async function refresh(){data=await library(null,owner);checkOwner(owner);}
  function dismiss(){
    if (editing && !confirm('Закрыть без сохранения изменений карточки?'))return;
    dialog.close();
  }
  function reset(){
    if(editing && !confirm('Выйти из редактора без сохранения?'))return;
    editing=false;showLibrary();
  }
  function glass(){
    const prefs={glass:'tone',tint:10,clear:35,frost:19,...M.get('cardsView',{})};
    const pop=div('mc-glass');
    function sync(){
      const clear=prefs.glass==='clear';
      dialog.dataset.glass=prefs.glass;
      dialog.style.setProperty('--mc-opacity',(100-(clear?prefs.clear:prefs.tint))+'%');
      dialog.style.setProperty('--mc-blur',(clear?prefs.frost:22)+'px');
      M.set('cardsView',prefs);
    }
    function range(key,name,max,unit){
      const f=field('range',name,null,v=>{prefs[key]=+v;txt.textContent=v+unit;sync();});
      f.min=0;f.max=max;f.value=prefs[key];const txt=el('span','',prefs[key]+unit);
      return label(name,div('mc-row',f,txt));
    }
    function build(){
      const clear=prefs.glass==='clear';
      pop.replaceChildren(label('Стекло',pick('Стекло заданий',{tone:'Тонированное',clear:'Прозрачное'},prefs.glass,v=>{
        prefs.glass=v;sync();build();
      })),range(clear?'clear':'tint','Прозрачность',88,'%'));
      if(clear)pop.append(range('frost','Матовость',46,' px'));
    }
    build();sync();pop.hidden=true;return pop;
  }
  async function openLibrary(card) {
    owner=teacher();
    // В сообщении может остаться экземпляр до сохранения, без номера версии.
    const openCard=()=>edit(data.cards.find(c=>c.id===card.id) || normalize(card));
    if(dialog?.open){ if(card && !editing)openCard();return; }
    screen=M.context(); await refresh();
    dialog=el('dialog');dialog.id='mai-cards';dialog.setAttribute('data-ts-nomirror','');
    dialog.setAttribute('aria-labelledby','mc-title'); title=el('h2','mc-heading','Мои задания');title.id='mc-title';
    body=div('mc-body');status=el('div','mc-status');status.setAttribute('role','status');
    const style=glass(), toggle=button('Оформление',()=>{style.hidden=!style.hidden;});
    const close=button('×',dismiss,'mc-close','Закрыть мои задания');
    const chat=button('ИИ',()=>M.chat.open(),'mc-chat','Открыть ИИ');
    chat.id='mc-open-ai';
    const shell=div('mc-shell',div('mc-top',title,chat,toggle,close),style,body,status);
    dialog.append(shell);
    dialog.addEventListener('keydown',e=>{
      if(e.key==='Escape' && !style.hidden && !dialog.querySelector('[data-mathh-open]')){style.hidden=true;e.preventDefault();}
      if(!e.target.closest('#mai-chat'))e.stopPropagation();
    });
    dialog.addEventListener('keyup',e=>{if(!e.target.closest('#mai-chat'))e.stopPropagation();});
    dialog.oncancel=e=>{e.preventDefault();dismiss();};
    const opened=dialog;
    dialog.onclose=()=>{if(dialog===opened)editing=false;opened.remove();};
    (document.fullscreenElement||document.body).append(dialog);
    dialog.showModal();
    if(card)openCard();else showLibrary();
  }
  async function fileURL(f) {
    if (!f || !/^image\/(?:png|jpeg|webp)$/.test(f.type) || f.size>4*1024*1024) fail('Выберите PNG, JPEG или WebP до 4 МБ.');
    return new Promise((resolve,reject)=>{
      const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Не удалось прочитать изображение.'));r.readAsDataURL(f);
    });
  }
  function upload(name,cb) {
    const f=field('file',name);f.accept='image/png,image/webp,image/jpeg';
    f.onchange=async()=>{if(!f.files.length)return;try{ await cb(await fileURL(f.files[0]),f.files[0]); }catch(e){notify(e.message,true);} };
    return f;
  }
  function toChat(message){
    editing=false; dialog.close();M.ask(message);
  }
  function showLibrary(){
    checkOwner(owner);
    editing=false; title.textContent='Мои задания';notify('');
    const list=div('mc-list'), filterBar=div('mc-filters'), groups=div('mc-groups');
    const query=field('search','Поиск заданий',search,v=>{search=v;redraw();});query.placeholder='Условие, тема, тег или источник';
    const newGroup=field('text','Название коллекции','');newGroup.placeholder='Новая коллекция';newGroup.maxLength=100;
    const addGroup=button('＋',async()=>{
      if (!str(newGroup.value))fail('Введите название коллекции.');
      data=await library(lib=>{tab='g:'+group(lib,newGroup.value,true).title;},owner);
      showLibrary();
    },'','Создать коллекцию');
    newGroup.onkeydown=e=>{if(e.key==='Enter')addGroup.click();};
    const create=button('Создать',()=>edit(normalize()),'mc-primary');
    const fromExisting=button('Из текущего задания',async()=>{
      // На доске исходный вариант важнее текста выделения.
      const current=M.board?.selection?.();
      if(current?.objects?.length===1) {
        const o=window.getCurrentBoard?.()?.objects?.find(x=>x.id===current.objects[0].id);
        if(o?.variantBlock?.startsWith('mc-')){
          const saved=await snapshot(o.variantBlock);
          if(saved && saved.kind!=='note') { edit(copy(saved));return; }
        }
      }
      if(screen?.page==='oge13' && screen.source){
        const code=screen.source.match(/\b[A-F0-9]{6}\b/i)?.[0];
        if(code){
          const [original]=await M.tasks.fipi13(1,[],code.toUpperCase());
          edit(copy(original));return;
        }
      }
      const input=str(screen?.prompt||screen?.selection);
      if(!input)fail('Откройте условие задания или выделите текст перед входом в библиотеку.');
      edit(normalize({title:screen.topic||screen.section||'',text:input,subject:screen.subjectName||screen.subject||'',source:'По материалу Mathh · '+screen.title}));
    });
    const album=button('Из фото',()=>{
      capture.hidden=!capture.hidden;
      if(!capture.hidden)capture.querySelector('input')?.focus();
    });
    const capture=div('mc-capture',el('small','','Добавьте изображение в карточку или передайте его в чат для распознавания.'),
      upload('Выбрать фото задания',async(url,file)=>{
        const loaded=picture(url);loaded.alt=file.name;
        const toImage=button('Оставить как рисунок',()=>edit(normalize({blocks:[{type:'image',value:url}],kind:'manual'})));
        const ask=button('Распознать через ИИ',()=>{
          toChat('Распознай задание на изображении и создай карточку с ответом. Проверь распознавание всех чисел.');
          dispatchEvent(new CustomEvent('mai-card-image',{detail:{name:file.name,type:file.type,data:url}}));
        });
        ask.disabled=true;capture.replaceChildren(loaded,div('mc-row',toImage,ask));
        const result=await M.api('profiles').catch(()=>null);
        const profile=result?.profiles?.find(p=>p.id===result.active);
        if(profile?.enabled && profile?.capabilities?.images) ask.disabled=false;
        else {
          ask.disabled=true;capture.append(el('small','','Выбранная модель не подтверждает распознавание изображений. Измените подключение в чате.'));
        }
      }));capture.hidden=true;
    const actions=div('mc-row',create,fromExisting,button('По запросу',()=>toChat('Создай авторское задание и сохрани в коллекцию. Тема — ')),album);
    const filterValues={subject:'Предмет',grade:'Класс',topic:'Тема',difficulty:'Сложность',tag:'Тег'};
    Object.keys(filters).forEach(k=>{
      const all=unique(data.cards.flatMap(c=>k==='tag'?c.tags:[c[k]]).filter(Boolean));
      if(!all.includes(filters[k]))filters[k]='';
      const options=Object.fromEntries([['',filterValues[k]],...all.map(v=>[v,v])]);
      filterBar.append(pick('Фильтр · '+filterValues[k],options,filters[k],v=>{filters[k]=v;redraw();}));
    });
    function groupButton(value,label,count){
      const b=button(label,()=>{tab=value;redraw();}); b.append(el('span','mc-count',count)); b.setAttribute('aria-pressed',String(tab===value));return b;
    }
    function redraw(){
      checkOwner(owner);
      groups.replaceChildren(groupButton('','Все задания',data.cards.length),groupButton('stars','Избранное',data.stars.length),
        groupButton('recent','Недавние',data.recent.length),el('h3','','Коллекции'));
      for(const g of data.collections)groups.append(groupButton('g:'+g.title,g.title,g.ids.length));
      const ids=tab==='stars'?data.stars:tab==='recent'?data.recent:tab.startsWith('g:')?group(data,tab.slice(2))?.ids:null;
      const rows=(ids?ids.map(id=>data.cards.find(c=>c.id===id)).filter(Boolean):data.cards.slice().reverse())
        .filter(c=>matches(c,search) && Object.keys(filters).every(k=>!filters[k]||(k==='tag'?c.tags.includes(filters[k]):c[k]===filters[k])));
      list.replaceChildren();
      if(!rows.length)list.append(div('mc-empty',el('h3','',data.cards.length?'Заданий не найдено':'Создайте первое задание'),
        el('span','',data.cards.length?'Проверьте коллекцию и фильтры.':'Конструктор работает без подключения к модели.'),
        button(data.cards.length?'Сбросить фильтры':'Открыть конструктор',()=>{
          if(data.cards.length){search='';tab='';Object.keys(filters).forEach(k=>filters[k]='');showLibrary();}else edit(normalize());
        })));
      for(const c of rows){
        const fav=data.stars.includes(c.id);
        const star=button(fav?'★':'☆',async()=>{
          data=await library(lib=>{lib.stars=lib.stars.includes(c.id)?lib.stars.filter(x=>x!==c.id):[c.id,...lib.stars];},owner); redraw();
        },'mc-star',fav?'Убрать из избранного':'В избранное');
        star.setAttribute('aria-pressed',String(fav));
        const info=button(c.title,async()=>{data=await library(lib=>recent(lib,c.id),owner);edit(c);},'mc-name');
        const meta=[c.subject,c.grade?c.grade+' класс':'',c.topic,kinds[c.kind],...c.tags].filter(Boolean).join(' · ');
        const content=div('mc-info',info,el('small','',meta),el('small','',c.source));
        const buttons=div('mc-row',button('Копия',()=>edit(copy(c))),button('На доску',()=>insert(c)));
        const item=div('mc-item',star,content,buttons);item.dataset.id=c.id;list.append(item);
      }
    }
    const nav=div('mc-nav',groups,div('mc-row',newGroup,addGroup));
    const result=div('mc-results',query,filterBar,list);
    body.replaceChildren(actions,capture,div('mc-library',nav,result));
    redraw();
  }
  function matches(c,query){
    const words=norm(query).split(' ').filter(Boolean);
    const hay=norm([c.title,c.subject,c.grade,c.topic,c.source,...c.tags,...c.blocks.filter(b=>b.type!=='image').map(b=>b.value),...c.options.map(o=>o.text)].join(' '));
    return words.every(w=>hay.includes(w));
  }
  function copy(c) {
    const cloned=normalize(c);
    cloned.id=M.id();cloned.title=c.title+' · копия';cloned.source='Копия · '+c.source;
    delete cloned.rev; delete cloned.fipi;return cloned;
  }
  async function insert(c){
    checkOwner(owner);
    const win=await M.board.frame(), active=win.MAI.board.active();
    const message=active?'Добавить экземпляр задания на доску «'+active.name+'»?':'Создать доску «Мои задания» и поместить туда экземпляр задания?';
    if (!confirm(message))return;
    await win.MAI.board.add([validate(c)]);
    const board=win.MAI.board.active();
    if(data.cards.some(x=>x.id===c.id))data=await library(lib=>recent(lib,c.id),owner);
    if(win===window && !editing)dialog.close();
    else {
      notify('На доске «'+board.name+'» сохранён отдельный экземпляр.');
      if(win!==window){
        const a=el('a','','Открыть доску');a.href='/boards.html#board='+encodeURIComponent(board.id);status.append(' ',a);
      }
    }
  }

  function edit(src){
    checkOwner(owner);
    draft=structuredClone(src); editing=false; collection=tab.startsWith('g:')?tab.slice(2):'';
    const c=draft, saved=!!c.rev;
    const selected=new Set(data.collections.filter(g=>g.ids.includes(c.id)).map(g=>g.title));
    if(!saved && collection)selected.add(collection);
    notify('');title.textContent=saved?'Редактор задания':'Новое задание';
    const editBox=div('mc-editor'),preview=div('mc-preview'),content=div('mc-parts'),answer=div('mc-parts');
    const collectionField=field('text','В новую коллекцию','',v=>{collection=v;editing=true;});
    collection='';collectionField.placeholder='Название новой коллекции';
    const update=()=>{
      editing=true;
      if (c.fipi || c.verification || c.verified) {
        delete c.fipi;delete c.verification;delete c.verified;
        if(!c.source.startsWith('Авторская правка'))c.source='Авторская правка · '+c.source;
        if (source)source.value=c.source;
      }
      refreshPreview();
    };
    const editField=(labelText,key,type='text')=>label(labelText,field(type,labelText,c[key],v=>{c[key]=v;update();}));
    const source=field('text','Источник',c.source,v=>{c.source=v;update();});
    const titleField=editField('Название','title');
    const resetPreview=button('Заново',()=>refreshPreview());
    const keyToggle=field('checkbox','Ключ преподавателя',false,v=>{refreshPreview();});
    const keyLabel=el('label','mc-inline'); keyLabel.append(keyToggle,'Ключ преподавателя');
    const live=div('mc-sample');
    preview.append(div('mc-row',el('h3','','Предпросмотр'),resetPreview),live,keyLabel);
    function refreshPreview(){
      live.replaceChildren();
      try{
        const sample=instance(c);
        render(sample,live,{key:keyToggle.checked,interactive:true});
        if(!sample.verification && !sample.verified && sample.kind!=='manual')
          live.append(el('small','mc-note','Условие и ключ требуют независимой проверки.'));
      }catch(e){live.append(el('small','',e.message));}
    }
    function orderButtons(items,i,redraw,what){
      const change=offset=>{
        const removed=items.splice(i,1)[0];if(offset!==null)items.splice(i+offset,0,removed);
        redraw();update();
      };
      const up=button('↑',()=>change(-1),'mc-mini','Выше · '+what);
      const down=button('↓',()=>change(1),'mc-mini','Ниже · '+what);
      const remove=button('×',()=>change(null),'mc-mini','Убрать · '+what);
      up.disabled=i===0;down.disabled=i===items.length-1;remove.disabled=items.length===1;
      return div('mc-row',up,down,remove);
    }
    function mathBar(area,inline=false){
      const buttons=div('mc-row');
      const fraction=div('mc-fraction');
      const numerator=field('text','Числитель',''), denominator=field('text','Знаменатель','');
      numerator.placeholder='Числитель';denominator.placeholder='Знаменатель';fraction.hidden=true;
      const addFrac=button('Вставить',()=>{
        if(!str(numerator.value)||!str(denominator.value))fail('Укажите числитель и знаменатель.');
        const value='\\frac{'+numerator.value+'}{'+denominator.value+'}';
        area.setRangeText(inline?'$'+value+'$':value,area.selectionStart,area.selectionEnd,'end');
        area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();fraction.hidden=true;
      });
      fraction.append(div('mc-stack',numerator,denominator),addFrac);
      for(const [name,tex] of [['Дробь','\\frac{a}{b}'],['Квадрат','x^2'],['Степень','x^{n}'],['Корень','\\sqrt{x}'],['Неравенство','x \\le y'],['Индекс','x_{1}'],['Система','\\begin{cases}a=x\\\\b=y\\end{cases}']]){
        const b=button('',()=>{
          if(name==='Дробь'){fraction.hidden=!fraction.hidden;if(!fraction.hidden)numerator.focus();return;}
          const start=area.selectionStart, source=inline?'$'+tex+'$':tex;
          area.setRangeText(source,start,area.selectionEnd,'end'); area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();
          const placeholder=source.match(/\{([a-z])\}/);if(placeholder)area.setSelectionRange(start+placeholder.index+1,start+placeholder.index+2);
        },'mc-tex',name);b.append(formula(tex));buttons.append(b);
      }
      buttons.append(fraction);return buttons;
    }
    function redrawParts(){
      content.replaceChildren();
      c.blocks.forEach((b,i)=>{
        const name=blockNames[b.type]+' '+(i+1);
        const row=div('mc-part',div('mc-row',el('strong','',name),orderButtons(c.blocks,i,redrawParts,name)));
        if (b.type==='image') {
          if (b.value)row.append(picture(b.value));
          row.append(upload(name,v=>{b.value=v;redrawParts();update();}));
        } else if (b.type==='graph') {
          const values=graphData(b.value);
          row.append(formula('y=ax^2+bx+c'),div('mc-coeff',...['a','b','c'].map((k,j)=>
            label(k,field('text',name+' · '+k,values[j],v=>{values[j]=v;b.value=values;update();})))));
        } else {
          const v=b.type==='table'?tableData(b.value).map(r=>r.join(' | ')).join('\n'):b.value;
          const area=field('textarea',name,v,t=>{b.value=t;update();});area.rows=b.type==='text'?3:2;
          row.append(area);
          if (b.type==='table')row.append(el('small','','Строки отделяйте переносом, ячейки — знаком |.'));
          else if(b.type==='formula')row.append(mathBar(area));
          else area.placeholder='Условие. Формулы можно вводить в $…$';
        }
        content.append(row);
      });
    }
    const add=div('mc-row');
    for (const [k,v] of Object.entries(blockNames)) add.append(button('+ '+v,()=>{
      c.blocks.push({type:k,value:k==='table'?'x | 1 | 2\ny | 3 | 4':k==='graph'?[1,0,0]:''});
      redrawParts();update();content.lastChild.querySelector('input,textarea')?.focus();
    }));
    function toggle(name,key) {
      const row=el('label','mc-inline');row.append(field('checkbox',name,c[key],v=>{c[key]=v;update();}),name);return row;
    }
    function setKind(k){
      c.kind=k;c.instant=k==='single';c.shuffle=k==='order';c.alternatives=[];c.tolerance=0;c.labels=[];
      c.options=choices(k)?[{text:''},{text:''}]:[];
      c.answer=k==='order'||k==='match'?['1','2']:k==='multi'?['1']:k==='single'?'1':k==='fields'?['','']:'';
      if(k==='match')c.labels=['',''];
      redrawAnswer();update();
    }
    function redrawAnswer(){
      const k=c.kind;
      answer.replaceChildren(label('Формат ответа',pick('Формат ответа',kinds,k,setKind)));
      const optionNames=()=>Object.fromEntries(c.options.map((o,i)=>[String(i+1),String(i+1)]));
      if (choices(k)) {
        const choose=k==='single'||k==='multi';
        if(choose)answer.append(el('small','','Отметьте верные варианты. Формулы вводите в $…$.'));
        c.options.forEach((o,i)=>{
          const n=String(i+1);
          const input=field('text','Вариант '+n,o.text,v=>{o.text=v;update();});
          const row=div('mc-row');
          if (choose){
            const correct=field(k==='multi'?'checkbox':'radio','Правильный вариант '+n,[].concat(c.answer).includes(n),v=>{
              if(k==='single'){if(v)c.answer=n;}
              else c.answer=v?unique([...c.answer,n]):c.answer.filter(x=>x!==n);
              update();
            });
            correct.name='mc-correct';row.append(correct);
          }
          row.append(el('span','mc-index',n),input);
          const pic=upload('Изображение варианта '+n,url=>{o.image=url;redrawAnswer();update();});
          pic.hidden=true;
          row.append(pic,button(o.image?'Снять фото':'Фото',()=>{if(o.image){o.image='';redrawAnswer();update();}else pic.click();}));
          const remove=button('×',()=>{
            c.options.splice(i,1);
            const remap=x=>Number(x)>i+1?String(+x-1):x===n?'':x;
            c.answer=k==='single'?(remap(c.answer)||'1'):c.answer.map(remap);
            if(k!=='match')c.answer=c.answer.filter(Boolean);
            redrawAnswer();update();
          },'mc-mini','Убрать вариант '+n);
          remove.disabled=c.options.length<=2;row.append(remove);answer.append(row);
        });
        answer.append(button('+ Вариант',()=>{
          c.options.push({text:''});if(k==='order')c.answer.push(String(c.options.length));redrawAnswer();update();
        }));
        if (k==='match'||k==='order') {
          answer.append(el('small','',k==='match'?'Для каждой строки задайте номер подходящего варианта.':'Для каждого места выберите номер варианта.'));
          c.answer.forEach((v,i)=>{
            const row=div('mc-row');
            if (k==='match')row.append(field('text','Элемент '+(i+1),c.labels[i],t=>{c.labels[i]=t;update();}));
            else row.append(el('span','','Место '+(i+1)));
            row.append(pick('Пара '+(i+1),optionNames(),v,t=>{c.answer[i]=t;update();}));
            if(k==='match'&&c.answer.length>1)row.append(button('×',()=>{c.labels.splice(i,1);c.answer.splice(i,1);redrawAnswer();update();},'mc-mini','Убрать пару '+(i+1)));
            answer.append(row);
          });
          if(k==='match')answer.append(button('+ Пара',()=>{c.labels.push('');c.answer.push('1');redrawAnswer();update();}));
        }
        answer.append(toggle('Перемешивать варианты','shuffle'));
        if (choose)answer.append(toggle('Проверять при выборе','instant'));
      } else if(k==='fields') {
        c.answer.forEach((v,i)=>{
          const row=div('mc-row',field('text','Подпись поля '+(i+1),c.labels[i],t=>{c.labels[i]=t;update();}),
            field('text','Значение поля '+(i+1),v,t=>{c.answer[i]=t;update();}));
          row.firstChild.placeholder='Подпись';row.lastChild.placeholder='Ответ';
          if(c.answer.length>2)row.append(button('×',()=>{c.answer.splice(i,1);c.labels.splice(i,1);redrawAnswer();update();},'mc-mini','Убрать поле '+(i+1)));
          answer.append(row);
        });
        answer.append(button('+ Поле',()=>{c.answer.push('');redrawAnswer();update();}));
      } else if(k==='manual')answer.append(el('small','','Преподаватель оценивает ответ самостоятельно.'));
      else answer.append(editField('Правильный ответ','answer'),label('Равнозначные ответы через ;',field('text','Равнозначные ответы',c.alternatives.join('; '),v=>{
        c.alternatives=v.split(';').map(str).filter(Boolean);update();
      })));
      if(k==='number'||k==='fields')answer.append(editField('Допустимая погрешность','tolerance'));
      if(k!=='manual')answer.append(editField('Попыток · 0 без ограничения','attempts','number'));
    }

    const meta=div('mc-grid',editField('Предмет','subject'),editField('Класс','grade'),editField('Тема','topic'),
      editField('Сложность','difficulty'),label('Источник',source),
      label('Теги через запятую',field('text','Теги',c.tags.join(', '),v=>{c.tags=split(v);editing=true;})));
    const sets=div('mc-row');
    for(const g of data.collections) {
      const row=el('label','mc-inline');
      row.append(field('checkbox',g.title,selected.has(g.title),v=>{if(v) selected.add(g.title);else selected.delete(g.title);editing=true;}),g.title);
      sets.append(row);
    }
    const hints=label('Подсказки · по одной на строку',field('textarea','Подсказки',c.hints.join('\n'),v=>{c.hints=v.split('\n');update();}));
    editBox.append(titleField,el('h3','','Условие'),content,add,el('h3','','Ответ'),answer,editField('Решение','solution','textarea'),
      hints,el('h3','','Сведения о задании'),meta,el('h3','','Коллекции'),sets,collectionField);
    const commit=button('Сохранить',async()=>{
      checkOwner(owner);

      const verified=await sourceCheck(c);
      commit.disabled=true;
      try{
        data=await library(lib=>{
          merge(lib,[verified],null);
          if(str(collection))selected.add(group(lib,collection,true).title);
          for(const g of lib.collections) {
            g.ids=g.ids.filter(id=>id!==verified.id);
            if(selected.has(g.title))g.ids.push(verified.id);
          }
        },owner);
        tab='';search='';Object.keys(filters).forEach(k=>filters[k]='');showLibrary();notify('Сохранено · '+verified.title);
      }finally{commit.disabled=false;}
    },'mc-primary');
    const jump=button('Предпросмотр',()=>{
      const visible=preview.classList.toggle('mc-expanded');editBox.classList.toggle('mc-collapsed',visible);
      jump.textContent=visible?'Редактор':'Предпросмотр';body.scrollTop=0;
    },'mc-jump');
    const actions=div('mc-row mc-controls',button('‹ Все задания',reset),button('На доску',()=>insert(c)),commit,jump);
    redrawParts(); redrawAnswer();refreshPreview();
    body.replaceChildren(actions,div('mc-columns',editBox,preview));
    if(!saved)titleField.querySelector('input').focus();body.scrollTop=0;
  }
  if(M.teacher()){
    M.register({name:'card_create',description:'Создать авторское задание в личной библиотеке',keywords:/созда|карточ|задани|изображ|фото/i,
      params:{card:'структура Card, необязательно',title:'название',text:'условие',answer:'ответ, выбор с 1',kind:'number, text, single, multi, manual',options:'массив строк',solution:'решение',collection:'название коллекции'},
      risk:'write',reversible:true,async prepare(args){
        const src=args.card||args;
        const c=normalize({title:src.title,blocks:src.blocks||[{type:'text',value:src.text}],kind:src.kind||'number',
          options:src.options,answer:src.answer,solution:src.solution,hints:src.hints,subject:src.subject,grade:src.grade,
          topic:src.topic,tags:src.tags,difficulty:src.difficulty,labels:src.labels,tolerance:src.tolerance,alternatives:src.alternatives,
          shuffle:src.shuffle,attempts:src.attempts,instant:src.instant,source:'Авторское задание · ИИ'});
        return propose([c],args.collection);
      }});
    M.register({name:'card_collect',description:'Поместить последний набор заданий в личную коллекцию',keywords:/коллекц|задани|библиотек/i,
      params:{collection:'название коллекции'},risk:'write',reversible:true,async prepare(args,ctx){
        if(!str(args.collection))fail('Назовите коллекцию.');return propose(ctx.cards,args.collection);
      }});
    M.register({name:'card_find',description:'Найти свои задания в библиотеке',keywords:/коллекц|мои задания|библиотек/i,
      params:{query:'запрос',collection:'название коллекции'},risk:'read',reversible:false,async prepare(args){
        const lib=await library(), g=group(lib,args.collection);
        const cards=lib.cards.filter(c=>(!args.collection||g?.ids.includes(c.id)) && matches(c,args.query)).slice(0,20);
        return {preview:cards.map(c=>c.title+' · '+c.source).join('\n')||'Подходящих заданий не найдено.',cards};
      }});
  }
})();
