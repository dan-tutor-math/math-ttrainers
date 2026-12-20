// Список принадлежит тренажёру. Панель доски подключает только действия переноса.
(function(){
  'use strict';
  const copy = x => JSON.parse(JSON.stringify(x));
  const guard = (action, fn) => window.TrainerSession?.guardStudentAction?.(action, fn) || fn;
  const by = id => document.getElementById(id);
  const ownId = () => 'g-' + crypto.randomUUID();
  const taskId = t => t.fipi || t.listId;
  const button = (text, fn, cls='', label='') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tl-btn ' + cls; b.textContent = text; b.onclick = fn;
    if (label) { b.title = label; b.setAttribute('aria-label',label); }
    return b;
  };
  // Остальные тренажёры используют живые штатные кнопки, переставленные в общую шапку.
  function prepareLayout(){
    if(by('tlList')) return null; // у №10 уже есть штатная разметка списка
    const area=by('taskArea'), head=area.querySelector('.task-head');
    const nav=head.querySelector('.type-nav'), corner=head.querySelector('.corner');
    const tabs=area.querySelector('.submode-tabs'), anchor=by('submodeRow') || tabs?.closest('.submode-row') || tabs || head;
    const controls=document.createElement('div');controls.className='tl-controls';
    // В ЕГЭ профиль вторая часть пока сохраняет старую шапку. Возвращаем
    // те же узлы на исходные места, сохраняя их обработчики и текущие подписи.
    const moved=[nav,by('backBtn'),by('taskTitle'),by('medalBadgeRow'),by('videoTypeBtn')].filter(Boolean).map(node=>{
      const marker=document.createComment('trainer-list-position');node.before(marker);return {node,marker};
    });
    for(const id of ['prevTypeBtn','nextTypeBtn']) by(id).setAttribute('aria-label',by(id).title);
    const view=document.createElement('div');
    view.id='tlView';view.className='tl-line';view.setAttribute('role','group');view.setAttribute('aria-label','Вид заданий');
    const bar=document.createElement('div');bar.id='tlBar';bar.className='tl-line tl-bar';bar.hidden=true;
    const back=button('← Вернуться к списку',()=>{},'back-btn','Вернуться к списку');back.id='tlReturn';back.innerHTML='← <span>Вернуться к списку</span>';back.hidden=true;
    const host=document.createElement('div');host.id='tlList';host.hidden=true;
    function attach(){
      corner.prepend(by('backBtn'));
      nav.insertBefore(by('taskTitle'),by('nextTypeBtn'));
      if(by('medalBadgeRow')) nav.append(by('medalBadgeRow'));
      if(by('videoTypeBtn')) corner.append(by('videoTypeBtn'));
      controls.append(nav,view);head.prepend(controls,bar,back);anchor.after(host);
      area.classList.add('tl-native');
    }
    function detach(){
      for(const {node,marker} of moved)marker.after(node);
      controls.remove();bar.remove();back.remove();host.remove();area.classList.remove('tl-native');
    }
    attach();
    return {attach,detach};
  }
  function optionsHTML(task){
    return task.options.map((opt,i)=>`<button type="button" class="mcq-btn" data-i="${i}"><span class="mlabel">${i+1})</span><span>${opt}</span></button>`).join('');
  }
  function statementsHTML(task, interactive=false){
    const tag=interactive?'button':'div';
    const attrs=interactive?' type="button" aria-pressed="false"':'';
    return task.statements.map((st,i)=>`<${tag}${attrs} class="stmt" data-i="${i}"><span class="slabel">${i+1})</span><span class="stext">${st.text}</span></${tag}>`).join('');
  }
  function promptHTML(task){return task.prompt+(task.numline||'');}
  function mount(adapter){
    const layout=prepareLayout();
    const area = by('taskArea'), host = by('tlList'), view = by('tlView');
    const pages = new Map();
    let size = 10, page = 0, active = false, enabled = true, bank = [], generated = [];
    let selected = '', ctx = '', board = null, busy = false, canGenerate = false;
    const back=by('tlReturn'), bar=by('tlBar');
    let origin=null;
    const rows = () => bank.concat(generated);
    const visible = () => rows().slice(page*size,(page+1)*size);
    const total = () => Math.ceil(rows().length / size);
    const changed = () => adapter.changed?.();
    const go = fn => guard('switchTask', () => { if (!busy){fn();changed();} });
    function record(task, state={}){
      const id = taskId(task) || ownId();
      const data = copy(task);
      if (!data.fipi) data.listId = id;
      if(!adapter.keepSteps) delete data.steps;
      else if(data.steps) data.steps=data.steps.filter(st=>!st.fromChoice);
      return {id, task:data, value:'', errors:0, done:false, ok:false, solution:false, choiceLocked:false, ...state};
    }
    function stateOf(r){
      return {value:r.value,errors:r.errors,done:r.done,ok:r.ok,solution:r.solution,choiceLocked:!!r.choiceLocked,...(Array.isArray(r.picked)?{picked:[...r.picked]}:{})};
    }
    function remember(){
      if (ctx) pages.set(ctx,{bank,generated});
    }
    function appendGenerated(count){
      for(let i=0;i<count && canGenerate;i++){
        const task=adapter.generate(generated.map(r=>r.task));
        if(!task) break;
        generated.push(record(task));
      }
    }
    function setup(){
      const singlePractice = adapter.context().sub==='practice';
      const single=adapter.readSingle();
      adapter.enterPractice();
      if(!singlePractice){
        single.solution=false;
        if(!single.done) single.errors=Math.min(single.errors,adapter.attempts()-1);
      }
      const spec = adapter.spec();
      const sameType = ctx===spec.key;
      remember();
      ctx = spec.key;
      const saved = pages.get(ctx);
      const old = new Map(saved?.bank.map(r=>[r.id,r]) || []);
      bank = spec.bank.map(t=>old.get(t.fipi) || record(t));
      generated = saved?.generated || [];
      canGenerate = spec.own;
      if (!bank.length && !canGenerate){
        const fixed=old.get(taskId(spec.current)) || record(spec.current);
        fixed.fixed=true; bank=[fixed]; if(!spec.current.fipi) adapter.identify(fixed.id);
      }
      let current = bank.concat(generated).find(r=>r?.id===taskId(spec.current));
      let fromCurrent=!!current;
      if (!current && !spec.current.fipi && canGenerate){
        current = record(spec.current);
        fromCurrent=true;
        generated.push(current);
        adapter.identify(current.id);
      }
      if (!current){current=bank[0];fromCurrent=!!current && !canGenerate && !spec.current.fipi;}
      if (single && current && fromCurrent){
        if(single.done || (!current.done && !current.value && !current.errors && !current.picked?.length)) Object.assign(current,single);
      }
      if(!bank.length && canGenerate && !saved?.generated.length) appendGenerated(Math.max(0,size-generated.length));
      current ||= rows()[0];
      selected = current?.id;
      page = Math.max(0,Math.floor(rows().indexOf(current)/size));
      if(!sameType) board?.reset();
    }
    function updateView(){
      area.classList.toggle('tl-active',active);
      host.hidden = bar.hidden = !active;
      back.hidden = active || !origin?.returnButton;
      view.querySelectorAll('button').forEach((b,i)=>{
        const on = active === Boolean(i);
        b.setAttribute('aria-pressed',String(on));
        b.classList.toggle('is-on',on);
      });
      if (!active){ host.replaceChildren(); bar.replaceChildren(); }
      board?.sync();
    }
    function sameSingle(){
      if(!origin) return false;
      const {mode,sub,id}=adapter.context();
      return mode===origin.mode && sub===origin.sub && id===origin.id;
    }
    function saveSingle(){
      if(sameSingle()) Object.assign(origin.row,adapter.readSingle());
    }
    function returnToList(){
      if(!origin || active) return;
      saveSingle();
      const saved=origin;
      origin=null;
      // Строки остаются в памяти, поэтому возврат не пересобирает банк
      // после отметки «решено» и не создаёт заново примеры генератора.
      adapter.restoreContext(saved,copy(saved.row.task),stateOf(saved.row));
      active=true;
      selected=saved.row.id;
      render(!saved.returnButton);
      const card=host.querySelectorAll('.tl-card')[saved.index];
      if(card && saved.returnButton){
        card.querySelector('.tl-open').focus({preventScroll:true});
        window.scrollBy({top:card.getBoundingClientRect().top-saved.top,behavior:'instant'});
      }
    }
    back.onclick=go(returnToList);
    function openList(){
      if(!enabled || active) return;
      if(sameSingle()) return returnToList();
      origin=null;
      setup();
      active=true;
      render(true);
    }
    function openSingle(r,card){
      if(!active || !r) return;
      selected=r.id;
      remember();
      origin={row:r,index:visible().indexOf(r),returnButton:!!card,top:card?.getBoundingClientRect().top};
      active=false;
      updateView();
      adapter.open(copy(r.task),stateOf(r));
      if(origin) Object.assign(origin,adapter.context());
    }
    function browse(n){
      page = Math.min(Math.max(0,n),Math.max(0,total()-1));
      if (!visible().some(r=>r.id===selected)) selected = visible()[0]?.id;
      render(true);
    }
    function changeSize(n){
      const i = rows().findIndex(r=>r?.id===selected);
      size=n;
      page=Math.floor(Math.max(i,0)/n);
      browse(page);
    }
    function pager(){
      const p = document.createElement('nav');
      p.className='tl-line tl-pager';
      p.setAttribute('aria-label','Страницы заданий');
      const prev = button('‹',go(()=>browse(page-1)),'tl-arrow','Предыдущая страница');
      const next = button('›',go(()=>browse(page+1)),'tl-arrow','Следующая страница');
      prev.disabled = page===0;
      next.disabled = page+1>=total();
      p.append(prev);
      const last=total()-1;
      const start=Math.max(1,Math.min(page-1,last-3));
      for(let i=0;i<=last;i++){
        if (last>6 && i!==0 && i!==last && (i<start || i>=start+3)){
          if(i===1 || i===last-1) p.append('…');
          continue;
        }
        const b=button(i+1,go(()=>browse(i)),i===page?'is-on':'','Страница '+(i+1));
        if(i===page) b.setAttribute('aria-current','page');
        p.append(b);
      }
      p.append(next);
      return p;
    }
    function drawResult(el,r){
      const checked=r.value===''?null:Number(r.value);
      const inp=el.querySelector('input.tl-input'), check=el.querySelector('.tl-check');
      const msg=el.querySelector('.tl-msg'), solution=el.querySelector('.tl-sol');
      const exhausted = r.errors>=adapter.attempts();
      if(inp) inp.disabled=check.disabled=r.done || exhausted;
      else if(Array.isArray(r.task.statements)){
        el.querySelectorAll('.tl-statements .stmt').forEach((b,i)=>{
          const picked=(r.picked||[]).includes(i), truth=r.task.statements[i].isTrue;
          b.disabled=r.done || r.choiceLocked;
          b.setAttribute('aria-pressed',String(picked));
          b.classList.toggle('picked',picked);
          b.classList.toggle('correct',r.done && truth);
          b.classList.toggle('wrong',picked && !truth && (r.choiceLocked || r.done));
          b.classList.toggle('disabled',b.disabled);
        });
        check.disabled=r.choiceLocked || r.done;
        check.hidden=r.done;
        el.querySelector('.tl-choice-change').hidden=!r.choiceLocked || r.done;
      } else {
        el.querySelectorAll('.tl-options .mcq-btn').forEach((b,i)=>{
          b.disabled=r.done || r.choiceLocked;
          b.classList.toggle('correct',r.done && i===r.task.correctIndex);
          b.classList.toggle('wrong',!r.ok && checked===i && (r.choiceLocked || r.done));
          b.classList.toggle('disabled',b.disabled);
        });
        el.querySelector('.tl-choice-change').hidden=!r.choiceLocked || r.done;
      }
      msg.classList.toggle('good',r.ok);
      msg.textContent = r.done ? (r.ok?'Верно!':'Ответ показан') :
        exhausted?'Попытки закончились.':r.errors ? 'Неверно. Осталось попыток — '+(adapter.attempts()-r.errors):'';
      const detail=el.querySelector('.tl-detail');
      const show = r.done || (adapter.practice() && r.solution);
      detail.hidden=!show;
      if(show) detail.innerHTML=adapter.solution(r.task);
      else detail.replaceChildren();
      solution.hidden=r.done || (!adapter.practice() && !exhausted);
      solution.textContent=show?'Скрыть решение':'Показать решение и ответ';
    }
    function drawRow(r,i){
      const el=document.createElement('article');
      const num=i+1;
      el.className='panel tl-card'; el.dataset.key=r.id;
      const choice=Array.isArray(r.task.options), multi=Array.isArray(r.task.statements);
      if(multi && !Array.isArray(r.picked)) r.picked=[];
      const format=typeof adapter.answerFormat==='function'?adapter.answerFormat(r.task):adapter.answerFormat;
      const answer=multi?`<div class="stmt-list tl-statements">${statementsHTML(r.task,true)}</div>
        <button type="button" class="check-btn tl-check">Проверить ответ</button>
        <button type="button" class="tl-btn tl-link tl-choice-change" hidden>Изменить ответ</button>`:choice?`<div class="mcq-title">Варианты ответа:</div><div class="mcq-options tl-options">${optionsHTML(r.task)}</div>
        <button type="button" class="tl-btn tl-link tl-choice-change" hidden>Изменить ответ</button>`:
        `<div class="tl-line tl-answer"><input class="tl-input" data-answer-format="${format||'unsigned'}" aria-label="Ответ на задание ${num}" type="text" inputmode="${format==='digits'?'numeric':'decimal'}" autocomplete="off" placeholder="Ответ">
          <button type="button" class="go check-btn tl-check">Проверить</button></div>`;
      el.innerHTML=`<header class="tl-line"><strong>№ ${num}</strong><span class="tl-source"></span></header>
        <div class="prompt"></div>${answer}<div class="tl-msg" role="status"></div>
        <div class="tl-line tl-links"></div><div class="explain tl-detail" hidden></div>`;
      const head=el.querySelector('header'), links=el.querySelector('.tl-links');
      head.querySelector('.tl-source').textContent=r.task.fipi?'ФИПИ · '+r.task.fipi:r.task.basedOnFipi?'На основе ФИПИ':'';
      if(adapter.label?.(r.task)) head.querySelector('.tl-source').textContent=[adapter.label(r.task),head.querySelector('.tl-source').textContent].filter(Boolean).join(' · ');
      if(r.task.unchecked) head.querySelector('.tl-source').textContent+=' · Ответ ещё не сверён';
      el.querySelector('.prompt').innerHTML=adapter.prompt?adapter.prompt(r.task):promptHTML(r.task);
      const inp=el.querySelector('.tl-input');
      if(inp){
        inp.id='tl-answer-'+r.id; inp.value=r.value; inp.oninput=()=>{r.value=inp.value;};
      }
      const activate=()=>{
        selected=r.id;
        host.querySelector('.tl-current')?.classList.remove('tl-current');
        el.classList.add('tl-current');
      };
      if(selected===r.id) el.classList.add('tl-current');
      el.addEventListener('focusin',activate);
      el.addEventListener('pointerdown',activate);
      function submit(value){
        if(r.done || r.choiceLocked || (!multi && !String(value).trim())) return;
        if(multi) r.picked=[...value].sort((a,b)=>a-b);
        else r.value=String(value);
        const result=adapter.check(r.task,multi?r.picked:r.value);
        if(result===null){
          const msg=el.querySelector('.tl-msg');msg.classList.remove('good');msg.textContent=adapter.formatHint?.(r.task)||'Проверьте запись ответа';return;
        }
        r.ok=result;
        if(choice || multi) r.choiceLocked=true;
        if (!r.ok) {
          r.errors++;
          if(inp){
            if(!adapter.keepWrongValue) r.value=inp.value='';
            if(r.errors<adapter.attempts()) inp.focus({preventScroll:true});
          }
        }
        r.done=r.ok || (adapter.practice() && r.errors>=adapter.attempts());
        if(inp && r.done && !r.ok && adapter.finalValue) r.value=inp.value=adapter.finalValue(r.task);
        adapter.attempt(r.task,r.ok,r.done,r.errors,multi?r.picked:r.value);
        drawResult(el,r); changed();
      }
      if(inp){
        inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault(); submit(inp.value);}};
        el.querySelector('.tl-check').onclick=()=>submit(inp.value);
      } else if(multi){
        el.querySelectorAll('.tl-statements .stmt').forEach(b=>b.onclick=()=>{
          if(r.done || r.choiceLocked) return;
          const i=Number(b.dataset.i);
          r.picked=r.picked.includes(i)?r.picked.filter(x=>x!==i):[...r.picked,i].sort((a,b)=>a-b);
          drawResult(el,r);changed();
        });
        el.querySelector('.tl-check').onclick=()=>submit(r.picked);
        el.querySelector('.tl-choice-change').onclick=()=>{
          r.choiceLocked=false;r.picked=[];drawResult(el,r);changed();
        };
      } else {
        el.querySelectorAll('.tl-options .mcq-btn').forEach(b=>b.onclick=()=>submit(b.dataset.i));
        el.querySelector('.tl-choice-change').onclick=()=>{
          r.choiceLocked=false; r.value=''; drawResult(el,r); changed();
        };
      }
      const sol=button('',guard('showSolution',()=>{
        if(!adapter.practice()){
          if(r.done || r.errors<adapter.attempts()) return;
          r.done=true; adapter.finish(r.task,r.errors);
        } else {
          r.solution=!r.solution;
          if(r.solution)adapter.onReveal?.(r.task);
        }
        drawResult(el,r); changed();
      }),'tl-link tl-sol');
      links.append(sol,button('Открыть отдельно',go(()=>openSingle(r,el)),'tl-link tl-open'));
      const basket=button('В подборку',async()=>{
        basket.disabled=true;
        try{basket.textContent=await adapter.basket(el.querySelector('.prompt'),r.task)?'Добавлено ✓':'Не удалось добавить';}
        catch(e){basket.textContent='Не удалось добавить';console.warn('[trainer list basket]',e);}
        finally{basket.disabled=false;}
      },'tl-link');
      links.append(basket);
      if(generated.includes(r)) links.append(button('Заменить',guard('refreshOne',()=>{
        if (busy) return;
        const t=adapter.generate(generated.map(x=>x.task));
        const index=generated.indexOf(r);
        if(t){ generated[index]=record(t); board?.drop(r.id); selected=generated[index].id; render(); changed(); }
      }),'tl-link'));
      board?.decorate(el,r,num);
      drawResult(el,r);
      return el;
    }
    function render(scroll=false){
      updateView();
      if (!active) return;
      if(adapter.title) by('taskTitle').textContent=adapter.title();
      const label=document.createElement('strong');
      label.textContent=`${page*size+1}–${page*size+visible().length} из ${rows().length}`;
      bar.replaceChildren(label,pager());
      const sizes=document.createElement('span');
      sizes.className='tl-line tl-sizes';
      sizes.append('По ');
      for(const n of [10,15]){
        const b=button(n,go(()=>changeSize(n)),size===n?'is-on':'','По '+n+' заданий');
        b.setAttribute('aria-pressed',String(size===n));
        sizes.append(b);
      }
      bar.append(sizes);
      host.replaceChildren();
      board?.toolbar(host);
      visible().forEach((r,i)=>host.append(drawRow(r,page*size+i)));
      if(canGenerate && page+1===total()){
        const more=button('+ 10 заданий',guard('refreshAll',()=>{
          if(busy) return;
          const firstIndex=rows().length;
          appendGenerated(10);
          const first=rows()[firstIndex];
          if(!first) return;
          page=Math.floor(firstIndex/size);
          selected=first.id;
          render();
          host.querySelector('.tl-current')?.scrollIntoView({block:'start',behavior:'instant'}); changed();
        }),'tl-more','Добавить 10 заданий');
        host.append(more);
      }
      host.append(pager());
      if(visible().length && visible().every(r=>generated.includes(r))){
        host.append(button('Обновить страницу',guard('refreshAll',()=>{
          if(busy || (visible().some(r=>r.value || r.errors || r.picked?.length) && !confirm('Заменить задания и ответы на этой странице?'))) return;
          visible().forEach(r=>{
            const t=adapter.generate(generated.map(x=>x.task));
            if(t){generated[generated.indexOf(r)]=record(t); board?.drop(r.id);}
          });
          selected=visible()[0]?.id;
          render(); changed();
        }),'tl-refresh'));
      }
      board?.sync();
      if(scroll) window.scrollTo(0,0);
    }
    view.append(button('По одному',go(()=>openSingle(visible().find(r=>r.id===selected) || visible()[0]))),
      button('Списком',go(openList)));
    updateView();
    function leave(){
      origin=null; remember(); active=false; board?.reset(); updateView();
    }
    // Для банка достаточно кодов. Созданные экземпляры передаём целиком,
    // чтобы на любой странице преподаватель и ученик видели одни задания.
    // Состояния ответов текущей страницы передаются отдельно от условий.
    function snapshot(){
      if(!active) return null;
      return {page,size,bank:bank.map(r=>r.id),own:canGenerate,
        generated:generated.map(r=>copy(r.task)),
        fixed:bank.filter(r=>r.fixed).map(r=>copy(r.task)),
        items:visible().map(r=>({id:r.id,...stateOf(r)}))};
    }
    function apply(s){
      if(!enabled)return;
      if(!s){if(active) leave();return;}
      if(!Array.isArray(s.bank) || !Array.isArray(s.items) || !Array.isArray(s.generated)
          || ![10,15].includes(s.size) || s.items.length>s.size
          || !Number.isSafeInteger(s.page) || s.page<0 || s.page>10000) return;
      if(JSON.stringify(snapshot())===JSON.stringify(s)) return;
      adapter.enterPractice();
      const spec=adapter.spec();
      if(ctx!==spec.key){ remember(); generated=[]; bank=[]; ctx=spec.key; }
      const old=new Map(rows().map(r=>[r.id,r]));
      const allowed=new Map(spec.all.map(t=>[t.fipi,t]));
      const fixed=new Map((s.fixed||[]).filter(t=>taskId(t)).map(t=>[taskId(t),t]));
      for(const [id,task] of fixed) allowed.set(id,task);
      bank=s.bank.filter(id=>allowed.has(id)).map(id=>{const row=old.get(id)||record(allowed.get(id));if(fixed.has(id))row.fixed=true;return row;});
      generated=s.generated.filter(t=>t.listId && !t.fipi && !t.unchecked)
        .map(t=>old.get(t.listId)||record(t));
      size=s.size===15?15:10; canGenerate=s.own;
      page=Math.min(s.page,Math.max(0,total()-1));
      s.items.forEach((v,i)=>{
        const row=rows()[page*size+i];
        if(row?.id===v.id) Object.assign(row,stateOf(v));
      });
      origin=null; active=true; selected=visible()[0]?.id;
      render();
    }
    window.__trainerList={
      get active(){return active;}, get busy(){return busy;}, get enabled(){return enabled;},
      setEnabled(on){
        if(enabled===on || !layout)return;
        if(!on){saveSingle();leave();layout.detach();}
        else layout.attach();
        enabled=on;updateView();
      },
      setBusy(v){busy=v; area.inert=v;},
      rows,visible,leave,open:openList,snapshot,apply,saveSingle,
      current:()=>active ? visible().find(r=>r.id===selected)?.task : null,
      bind(panel){board=panel;if(active) render();else board.sync();},
      capture(r){return adapter.capture(copy(r.task));}
    };
  }
  function watch(snapshot){
    if(!snapshot) return snapshot;
    return {...snapshot,items:snapshot.items.map(({value,...item})=>item.choiceLocked?{...item,value}:item)};
  }
  // Банки и генераторы ОГЭ используют один протокол списка; сам движок передаёт
  // только выбор типа, проверку ответа и восстановление одиночной карточки.
  function mountOge(config){
    const {page,context,current,pool,format,check,generate,readSingle,open,enterPractice,restoreContext,identify,attempt,changed,keepSteps}=config;
    const canGenerate=m=>!m.demo && !m.fipiOnly && typeof (m.fipiList?m.ownGen:m.gen)==='function';
    const source=config.source|| (t=>window.FipiMix?.sourceText(t)||'');
    const normalize=config.normalizeTask|| (t=>t);
    function capture(task){
      const el=document.createElement('div'); el.className='panel';
      el.innerHTML='<div class="prompt">'+promptHTML(task)+'</div>';
      if(Array.isArray(task.options)){
        const opts=document.createElement('div');opts.className='mcq-options';opts.innerHTML=optionsHTML(task);el.append(opts);
      }
      if(Array.isArray(task.statements)){
        const opts=document.createElement('div');opts.className='stmt-list';opts.innerHTML=statementsHTML(task);el.append(opts);
        const check=document.createElement('button');check.className='check-btn';check.textContent='Проверить ответ';el.append(check);
      }
      const note=source(task);
      if(note){const label=document.createElement('div');label.className='source-note';label.textContent=note;el.append(label);}
      return {el,solution:config.solution?{cls:'explain',html:solution(task)}:null,snap:{picker:false,curMode:config.captureMode?.(task)||context().mode,curSubMode:'practice',curTask:task,taskAnswered:false,hadWrongPick:false,...config.captureState?.()}};
    }
    function solution(task){
      if(config.solution) return config.solution(task);
      const explain=task.explain||'';
      const answer=Array.isArray(task.options)?`${task.correctIndex+1}) ${task.options[task.correctIndex]}`:format(task.correctValue);
      return task.unchecked?'Задание ожидает проверки.':'<b>Решение:</b> '+explain+(!/Ответ/.test(explain)?'<br><b>Ответ:</b> '+answer:'');
    }
    mount({context,readSingle,open,enterPractice,restoreContext,identify,attempt,changed,keepSteps,
      answerFormat:config.answerFormat||'plain',onReveal:config.onReveal,attempts:()=>2,practice:()=>true,solution,capture,
      title:config.title,label:config.label,
      check:(task,value)=>Array.isArray(task.options)?Number(value)===task.correctIndex:check(task,value),
      spec(){
        const filter=config.filter?.()||window.FipiMix?.filter()||{fipi:false,own:true}, modes=pool(), selected=normalize(current());
        const all=modes.flatMap(m=>(m.fipiList||[]).map(t=>normalize({...t.make(),fipi:t.fipi,genKind:m.id})));
        const bankOnly=new Set(config.keepBankOnly?modes.filter(m=>m.fipiList&&!canGenerate(m)).map(m=>m.id):[]);
        const bank=all.filter(t=>(filter.fipi || bankOnly.has(t.genKind))
          && (t.fipi===selected.fipi || !window.TaskCaptions?.skipFipi(page,t.fipi)));
        return {key:[context().mode,filter.fipi,filter.own,config.extraKey?.()].join('/'),all,bank,current:selected,own:filter.own&&modes.some(canGenerate)};
      },
      generate(avoid){
        const modes=pool().filter(canGenerate);
        if(!modes.length)return null;
        const m=modes[Math.floor(Math.random()*modes.length)];
        const gen=generate(m);
        const task=NoRepeat.pick(page+':list:'+context().mode,gen,{avoid,keys:config.keys});
        return normalize({...task,genKind:m.id,basedOnFipi:!!m.fipiList});
      },
      async basket(node,task){
        const title=config.basketTitle?.(task)||by('taskTitle').textContent;
        const rich=await extractBasket(capture(task).el,config.prepareBasket);
        if(rich?.text) return Basket.add({trainerId:page,modeTitle:title,text:rich.text,html:rich.html});
        return null;
      }
    });
  }
  // Подборка читает только живые видимые узлы, поэтому условие на время
  // подключаем к DOM за пределами экрана. Ученик не видит второй карточки.
  async function extractBasket(el,prepare){
    const stage=document.createElement('div');
    stage.style.cssText='position:fixed;left:-20000px;top:0;width:600px;pointer-events:none';
    stage.setAttribute('aria-hidden','true');stage.append(el);document.body.append(stage);
    try{
      if(prepare) await prepare(el);
      return window.Basket?.extractRichTask(el);
    }finally{stage.remove();}
  }
  window.TrainerList={mount,mountOge,watch,extractBasket};

})();
