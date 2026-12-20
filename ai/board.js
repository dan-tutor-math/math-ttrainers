/* Локальный адаптер штатной доски. Данные не переносятся в общую сессию.
   Снимки для увеличения и ручной проверки отделены от библиотеки оригиналов. */
(() => {
  'use strict';
  const M=window.MAI, C=M?.cards;
  if (!C || M.board || !M.teacher()) return;
  const local=/\/boards\.html$/.test(location.pathname);
  const fail=text=>{ throw Error(text); };
  const tidy=x=>String(x??'').trim();
  const text=(x,label='текст',max=5000)=>{
    if (typeof x!=='string' || !x.trim() || x.length>max) fail('Проверьте '+label+' (до '+max+' символов).');
    return tidy(x);
  };
  const numeric=(n,min,max)=>{
    if (n==null || n==='' || !Number.isFinite(+n)||+n<min||+n>max) fail('Число должно быть от '+min+' до '+max+'.');
    return +n;
  };
  const sleep=t=>new Promise(r=>setTimeout(r,t));
  async function waitFor(fn){
    const until=Date.now()+15000;
    while(!fn()){ if (Date.now()>until) fail('Доска не загрузилась. Откройте её вручную.'); await sleep(40); }
  }
  function access(write=false){
    if (!M.teacher()||window.__boardViewer||document.documentElement.matches('.bd-viewer,.ts-follower')) fail('Доступно преподавателю.');
    if (write && (window.boardsStorageLocked?.() || !mayDraw() || guestBoardSession || B?.cloudBoardId))
      fail('Запись разрешена только на доступной локальной доске без облака.');
    if (write && saveFailedWarned) fail('Доска не сохранена. Проверьте предупреждение редактора.');
    if (write && (penStroke || dragMode || textEditSession)) fail('Закончите текущее действие на доске.');
  }
  let loading,helper;
  async function frame(){
    access();
    if (local) {await window.boardsBootReady;return window;}
    const focus=window.MathhAIContext?.frame?.();
    if (focus && focus!==window && focus.MAI?.board && /\/boards\.html$/.test(focus.location.pathname)){
      await focus.boardsBootReady; return focus;
    }
    if (!loading || !helper?.isConnected) {
      helper=document.createElement('iframe');
      helper.src='/boards.html?mai_embedded=1';helper.title='Подготовка доски';helper.inert=true;
      helper.setAttribute('aria-hidden','true'); helper.setAttribute('data-ts-nomirror','');
      helper.style.cssText='position:fixed;inset:auto auto 0 -5000px;width:1340px;height:860px;visibility:hidden;pointer-events:none;border:0';
      document.body.append(helper);
      loading=waitFor(()=>helper.contentWindow?.MAI?.board && helper.contentWindow?.boardsBootReady)
        .then(async()=>{ const win=helper.contentWindow;await win.boardsBootReady;return win; })
        .catch(e=>{helper.remove();loading=null;throw e;});
    }
    return loading;
  }
  const faceCache=new Map(), drawing=new WeakMap();
  const native=o=>o.variantBlock?.startsWith('mc-bank-');
  function remember(id,card) {
    faceCache.set(id,card);
    if(faceCache.size>100) faceCache.delete(faceCache.keys().next().value);
  }
  async function fetchCard(id) {
    if (!id?.startsWith('mc-')) return;
    if (faceCache.has(id))return faceCache.get(id);
    const c=await C.snapshot(id); if (c)remember(id,c); return c;
  }
  function elem(cls,text=''){
    const n=document.createElement('div');n.className='mc-'+cls;n.textContent=text;return n;
  }
  function build(c) {
    const root=elem('print'), fields=[],opts=[];
    C.renderBlocks(c.blocks,root);
    const choice=['single','multi'].includes(c.kind);
    const immediate=c.kind==='single'&&c.instant;
    const task=choice ? {kind:immediate?'choice':'multi',n:c.options.length,
      correct:immediate?Number(c.answer)-1:[].concat(c.answer).map(x=>Number(x)-1)} : {kind:'fields',fields:[]};
    if (c.kind!=='note') {
      c.options.forEach((v,i)=>{
        const option=C.optionNode(v,i);
        if(c.kind==='multi')option.querySelector('.mc-index').textContent='□ '+(i+1);
        root.append(option); if(choice)opts.push(option);
      });
      if (!choice) {
        const a=[].concat(c.answer);
        if (c.kind==='order') root.append(elem('annotation','Запишите номера вариантов в нужном порядке.'));
        if (c.kind==='match') root.append(elem('annotation','Впишите номера подходящих вариантов.'));
        a.forEach((x,i)=>{
          const name=c.kind==='order'?'Место '+(i+1):c.labels[i]|| (a.length===1?'':'Поле '+(i+1));
          const row=elem('input'), slot=elem('slot');
          slot.classList.add('answer-input');
          if(c.kind==='manual'){row.style.display='block';slot.style.cssText='width:100%;height:100px';}
          if(name && !(a.length===1 && /^ответ\s*:?$/i.test(name))) row.append(C.rich(name));
          row.append(slot);root.append(row);fields.push(slot);
          const type=c.kind==='text'||c.kind==='manual'||(c.kind==='fields'&&!Number.isFinite(C.num(x)))?'term':'num';
          const prompt=c.kind==='text' && c.blocks.length===1 && c.blocks[0].type==='text'
            ? c.blocks[0].value.replace(/^Задание \d+\.\s*/,'').replace(/=\s*$/,'') : '';
          const product=/[a-z]/i.test(prompt) && /[·⋅×*]/.test(prompt) && window.MathhMonomial?.check(prompt,String(x));
          task.fields.push(product ? {id:'f'+i,type:'monomial',value:prompt}
            : {id:'f'+i,type,value:String(x),alts:c.alternatives});
        });
      }
    }
    let submit;
    if(!immediate && c.kind!=='note') {
      submit=elem('submit',c.kind==='manual'?'На проверку':'Проверить');
      submit.classList.add('check-btn');
      if(c.kind!=='manual')submit.classList.add('mc-submit-with-confirm');
      const last=fields.at(-1)?.parentElement;
      if(last && last.children.length===1 && c.kind!=='manual'){
        last.classList.add('mc-inline-check');last.append(submit);
      } else root.append(submit);
    }
    if (c.attempts) root.append(elem('annotation','Попыток — '+c.attempts));
    if (c.kind!=='note'){
      const caption = elem('annotation','Источник: авторское задание Mathh');
      caption.classList.add('source-note');
      root.append(caption);
    }
    return {root,task,fields,opts,submit};
  }

  /* У SVG нет внешних зависимостей. Разметку создаём из проверенных блоков,
     не помещаем в SVG текст от модели как HTML. Для файлов и печати остаётся PNG. */
  let styleCache;
  function styleText(){
    if (styleCache) return styleCache;
    const sheet=Array.from(document.styleSheets).find(s=>s.href?.endsWith('/ai/cards.css'));
    if (!sheet) fail('Не загрузились стили карточек.');
    const css=Array.from(sheet.cssRules).filter(r=>r.selectorText?.startsWith('.mc-')).map(r=>r.cssText).join('\n');
    return styleCache=css;
  }
  async function draw(c,theme=false,width) {
    if(c.fipi)await C.sourceCheck(c);
    const {root,task,fields,opts,submit}=build(c);
    const template = c.kind !== 'note';
    const templateCss = template ? await BoardVariantCard.loadBoardCardStyle() : null;
    if (template) root.classList.add('panel');
    const print=document.createElement('div');
    if (template) print.classList.add('oge-card-layout');
    print.setAttribute('data-ts-nomirror','');
    print.style.cssText='position:absolute;left:-6000px;top:0;pointer-events:none;visibility:hidden';
    print.setAttribute('aria-hidden','true');
    const ink=theme?taskVar('--mathh-accent-text')||taskVar('--ink'):'#004c99';
    root.style.setProperty('--ink',ink);root.style.setProperty('--mathh-accent-text',ink);
    root.style.setProperty('--pencil',theme?taskVar('--pencil'):'#1d1d1f');
    const bg=theme?trainerTaskColors().paper:template?'rgb(255,255,255)':'rgb(247,249,251)';
    root.style.setProperty('--bg',bg);
    if (template){
      root.style.setProperty('--glass',bg);
      root.style.setProperty('--card',theme?trainerTaskColors().input:'#fff');
      root.style.setProperty('--glass-border',theme?taskVar('--glass-border'):'rgba(255,255,255,.85)');
      root.style.setProperty('--muted-3',theme?taskVar('--muted-3'):'#48484a');
      root.style.setProperty('--font-ui','Onest, system-ui, sans-serif');
      root.style.setProperty('--font-mono','ui-monospace, monospace');
    }
    if(width)root.style.width=width+'px';
    root.style.setProperty('--muted-2',theme?taskVar('--muted-2'):'#bdc6cf');
    print.append(root);document.body.append(print);
    try {
      await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));
      await document.fonts.ready;
      const w=width||Math.min(1050,Math.max(395,root.scrollWidth));
      root.style.width=w+'px';
      const box=root.getBoundingClientRect(), h=Math.ceil(box.height);
      if (h>3400 || root.scrollWidth>w+2) fail('Разделите большую карточку на несколько заданий.');
      const rect=el=>{
        const r=el.getBoundingClientRect();return {x:(r.left-box.left)/w,y:(r.top-box.top)/h,w:r.width/w,h:r.height/h};
      };
      task.hot={w,h,fields:fields.map(rect),opts:opts.map(rect),check:submit?rect(submit):null,
        style:{inRadius:14,btnRadius:14,font:getComputedStyle(root).fontFamily,
          ...(template ? {trainerFace:boardTemplateFace(fields[0],submit)} : {})},
        checkText:c.kind==='manual'?'На проверку':'Проверить'};
      const paperRects=Array.from(root.querySelectorAll('img')).filter(img=>!img.src.startsWith('data:image/svg')).map(img=>{
        const r=rect(img);return [r.x*w,r.y*h,(r.x+r.w)*w,(r.y+r.h)*h];
      });
      // На доске кнопку рисует общий слой. Под ним не должна просвечивать
      // короткая кнопка из автономного снимка.
      if(theme && submit)submit.style.visibility='hidden';
      // Правила KaTeX включают локальные шрифты. Только для карточек с формулами.
      const style=document.createElement('style');
      const common = templateCss ? Array.from(templateCss.cssRules).map(rule => rule.cssText).join('\n') : '';
      style.textContent=(root.querySelector('.katex')?katexCssText():'')+'\n'+styleText()+'\n'+common;
      root.prepend(style);
      const html=new XMLSerializer().serializeToString(root);
      // В SVG передаём только содержимое карточки, без скрывающего её измерительного слоя.
      const markup=template ? '<div xmlns="http://www.w3.org/1999/xhtml" class="oge-card-layout">'+html+'</div>' : html;
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><foreignObject width="100%" height="100%">'+markup+'</foreignObject></svg>';
      const im=new Image(); im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      await im.decode();
      return {im,w,h,task,paperRects,bg};
    } finally {print.remove();}
  }
  function palette(){ return [boardTaskMode(),taskVar('--pencil'),taskVar('--bg'),taskVar('--glass'),taskVar('--ink'),taskVar('--mathh-accent-text')].join('|'); }
  function paint(ctx,o,x,y,w,h){
    const id=o.variantBlock;
    if(!id?.startsWith('mc-') || native(o) || o.css?.quarterTurns || o.rot) return false;
    // У старого PNG были другие координаты полей. Его перестраиваем
    // только вместе с полями, при изменении ширины.
    if(o.task && !o.css?.boardTemplate)return false;
    const theme=palette()+'|'+o.css.w, rec=drawing.get(o);
    if (rec?.theme===theme) {
      if (!rec.im) return false;
      ctx.drawImage(rec.im,x,y,w,h);
      return true;
    }
    const next={theme}; drawing.set(o,next);
    fetchCard(id).then(c=>c?draw(c,true,o.css.w):null).then(out=>{
      if(!out || drawing.get(o)!==next)return; next.im=out.im; window.boardsRedraw();
    }).catch(()=>{ /* Сохранённый снимок остаётся доступен и без локальной библиотеки. */ });
    return false;
  }
  // В памяти вкладки остаются только чистые снимки. У каждого экземпляра
  // свои поля, отметки, разбор и рецепт. Цветами управляет сама доска.
  const shots=new Map();
  async function bankObject(c,guard){
    const panel=getComputedStyle(trainersPanelEl);
    const width=trainersIframe.clientWidth || Math.round(parseFloat(panel.width)-parseFloat(panel.borderRightWidth)) || 419;
    const ref=active() && currentTaskStack()?.last;
    const refWidth=ref?.gen?.tid && c.id.startsWith(ref.gen.tid+'-')?ref.css?.w:null;
    const key=JSON.stringify([M.account(),c.id,width,refWidth,ttCaptureScale()]);
    let original=shots.get(key);
    if(!original){
      original=await M.tasks.captureBank(c,width,()=>refWidth);
      if(original.task && original.gen?.kind==='state' && !original.sol && !original.source){
        if(shots.size>=24)shots.delete(shots.keys().next().value);
        shots.set(key,original);
      }
    }
    const item=structuredClone(original);
    guard();
    const size=await taskImageSize(item.dataUrl);
    const o=taskImageFromShot(item,size);
    if(item.source)o.variantSource=item.source;
    o.w=o.css.w;o.h=o.css.h;
    // Закрепление задаёт place при добавлении. Замена уже откреплённой карточки
    // сохраняет её состояние, чтобы преподаватель мог отменить замену.
    delete o.locked;
    o.variantBlock='mc-bank-'+M.id();o.addedAt=Date.now();
    return o;
  }
  function one(c,guard) {
    return renderCard(c,()=>{guard?.();access(true);});
  }
  // Рисование общее, право размещения проверяет команда, открывшая черновик.
  async function renderCard(c,guard,deferSnapshot) {
    guard();
    if(c.fipi){
      c=await C.sourceCheck(c,{bankOrder:true});
      const o=await bankObject(c,guard);
      guard();
      if(deferSnapshot)deferSnapshot(o.variantBlock,c);
      else await C.snapshot(o.variantBlock,c);
      remember(o.variantBlock,c);
      return o;
    }
    const shot=await authorShot(c);
    const id='mc-'+M.id();
    const o={id:uid(),type:'image',src:shot.dataUrl,w:shot.css.w,h:shot.css.h,natW:shot.natW,natH:shot.natH,
      card:shot.card,css:shot.css,variantBlock:id,addedAt:Date.now()};
    if(c.kind==='note'&&c.blocks.length===1&&['formula','graph'].includes(c.blocks[0].type)){
      const {type,value}=c.blocks[0];
      o.mathhSource={type,value:type==='graph'?C.graphData(value):value};
    }
    if(c.kind!=='note'){
      o.task=shot.task;
      // Ключ относится к исходной карточке личной библиотеки. У двух копий
      // на доске разные variantBlock, по ним уже решённый пример не узнать.
      if(Number.isInteger(c.rev)&&c.rev>0&&/^[a-zA-Z0-9_-]{1,120}$/.test(c.id))
        o.tkey='card:'+c.id;
    }
    guard();
    if(deferSnapshot)deferSnapshot(id,c);
    else await C.snapshot(id,c);
    remember(id,c);
    return o;
  }
  async function renderStaticCard(card,guard,deferSnapshot){
    // Проверяем оригинал до снятия интерактивного режима. В снимке остаются
    // условия и варианты ответа, в том числе изображения вариантов.
    const source=card.fipi?await C.sourceCheck(card,{bankOrder:true}):C.validate(card);
    guard();
    const blocks=structuredClone(source.blocks);
    for(const [index,option] of source.options.entries()){
      blocks.push({type:'text',value:(index+1)+'. '+(option.text||'')});
      if(option.image)blocks.push({type:'image',value:option.image});
    }
    if(source.kind==='match' && source.labels?.length)blocks.push({type:'text',value:source.labels.join('\n')});
    const note={...source,kind:'note',fipi:undefined,blocks,options:[]};
    return renderCard(note,guard,deferSnapshot);
  }
  async function authorShot(c,width) {
    const {im,w,h,task,paperRects,bg}=await draw(c,false,width);
    const canvas=document.createElement('canvas'), k=Math.min(2.5,4096/h);
    canvas.width=Math.ceil(w*k);canvas.height=Math.ceil(h*k);
    canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
    return {dataUrl:canvas.toDataURL('image/png'),natW:canvas.width,natH:canvas.height,task,hot:task.hot,
      card:{r:22/w},css:{w,h,bg,paperRects,paperVersion:2,...(c.kind!=='note' ? {boardTemplate:true} : {})}};
  }
  function canReflow(o){
    return !!(o.task && o.variantBlock?.startsWith('mc-') && !native(o) && M.teacher());
  }
  async function reflow(o,width){
    const c=await fetchCard(o.variantBlock);
    if(!c || !canReflow(o))fail('Не найден исходный текст карточки.');
    const shot=await authorShot(c,width);
    access(true);
    return shot;
  }
  async function prepare(cards,guard) {
    if(!local)return (await frame()).MAI.board.prepare(cards,guard);
    await window.boardsBootReady;
    access(true);
    if (!Array.isArray(cards)||!cards.length||cards.length>50) fail('Выберите от одного до пятидесяти заданий.');
    const objects=[];
    for(const src of cards){
      guard?.();
      const card=src.fipi?src:C.instance(await C.sourceCheck(src));
      objects.push(await one(card,guard));
    }
    return objects;
  }
  function selectedText(o,c){
    if (o.type==='text')return o.content;
    const runs=t=>t?.paras?.map(p=>p.runs?.map(r=>r.t).join('')).join('\n')||'';
    if (o.type==='box')return runs(o.text);
    if (o.type==='table')return o.cells?.map(row=>row.map(cell=>runs(cell?.text)).join(' | ')).join('\n');
    if(c) {
      const blocks=c.blocks.map(b=>b.type==='table'?C.tableData(b.value).map(r=>r.join(' | ')).join('\n'):
        b.type==='image'?'[рисунок]':b.type==='graph'?'График y = ax² + bx + c, a, b, c = '+C.graphData(b.value).join(', '):b.value);
      return blocks.concat(c.options.map((v,i)=>(i+1)+') '+(v.text||'[рисунок]'))).join('\n');
    }
    const html=o.gen?.snap?.curTask?.prompt || o.gen?.html;
    if (typeof html!=='string') return o.tkey||o.variantSource?.slug||'';
    // Сам снимок содержит и черновые ответы. Для обсуждения берём только условие.
    const template=document.createElement('template');template.innerHTML=html;
    const root=template.content;
    root.querySelectorAll('script,style,input,select,textarea,button:not(.mcq-btn),[hidden],[data-private],[contenteditable],.answer-box,#answerBox,.answer-key,.input-answer-row,.solution,.explain,.hint,.feedback,.correct-answer,#sampleArea,#critArea').forEach(n=>n.remove());
    root.querySelectorAll('.oge13-line').forEach(n=>n.replaceWith(n.getAttribute('aria-label')||'[числовая прямая]'));
    root.querySelectorAll('.katex').forEach(n=>n.replaceWith(n.querySelector('annotation')?.textContent||n.querySelector('.katex-html')?.textContent||''));
    root.querySelectorAll('br,div,p,td,button').forEach(n=>n.after(' '));
    return root.textContent.replace(/\s+/g,' ').trim();
  }
  function selection(){
    if(!local || !window.getCurrentBoard?.() || !boardActive || !M.teacher())return null;
    const b=getCurrentBoard();
    return {id:b.id,name:b.name,objects:getSelectedObjects().map(o=>{
      const bb=objectBBox(o), c=faceCache.get(o.variantBlock);
      return {id:o.id,type:o.type,text:tidy(selectedText(o,c)).slice(0,2000),
        x:bb.minX,y:bb.minY,w:bb.maxX-bb.minX,h:bb.maxY-bb.minY};
    })};
  }
  function active(){
    const b=window.getCurrentBoard?.(); return b && boardActive && !boardIsDeck(b) && !b.trashedAt ? b:null;
  }
  function list() {
    access();
    return liveBoards().filter(b=> !boardIsDeck(b) && !b.cloudBoardId)
      .map(b=>({id:b.id,name:b.name,rev:b.rev||0,updatedAt:b.updatedAt}));
  }
  function version() {
    const b=window.getCurrentBoard?.();
    return JSON.stringify([M.account(),M.lesson(),!!active(),b?.id,b?.rev,b?.updatedAt,b?.objects?.length,currentSelectionIds()]);
  }
  async function open(id) {
    if (!local)return (await frame()).MAI.board.open(id);
    await window.boardsBootReady;
    access();
    if(!list().some(b=>b.id===id))fail('Не найдена личная доска.');
    if(active()?.id!==id) await openBoard(id);
    await waitFor(()=>active()?.id===id && viewReady);
    return {id,name:active().name};
  }
  async function make(name,guard) {
    access(true);
    const before=list().map(b=>b.id);
    guard?.();document.getElementById('blCreateBoard').click();
    await waitFor(()=>active() && !before.includes(active().id) && viewReady);
    access(true);
    const field=document.getElementById('bdName');field.value=name;field.dispatchEvent(new Event('input',{bubbles:true}));
    if (active().name!==name) fail('Доска создана. Проверьте название вручную.');
    flushPendingSave();return {id:active().id,name};
  }
  function openView(){
    const v=visibleBoardRect(), edge=document.querySelector('#mai-chat #mai-panel')?.getBoundingClientRect();
    const left=canvas.getBoundingClientRect().left;
    if (edge?.width && edge.height && edge.left>left+150) {
      // Правый край видимой части не должен оказаться под личным чатом.
      const limit=screenToWorld(edge.left-left-16,0).x;
      v.w=Math.min(v.w,Math.max(100/cam.zoom,limit-v.x));
    }
    return v;
  }
  function anchor(right,width) {
    const v=openView(), base=right?getSelectedObjects():[];
    const bb=(base.length?base:B.objects).map(objectBBox);
    const x=right?bb.reduce((x,b)=>Math.max(x,b.maxX+26),Math.max(v.x,v.x+v.w-width)):v.x+24;
    const y=right&&bb.length?bb.reduce((y,b)=>Math.min(y,b.minY),Infinity):v.y+24;
    return {x:Math.max(24,x),y:Math.max(24,y)};
  }
  function reveal(first,right){
    const v=openView(),pt=first.points[0];
    const scale=Math.min(1,v.w/first.w,(v.h-10/cam.zoom)/first.h);
    if(right && scale<1) {
      cancelTaskFollow();
      const sx=(v.x+v.w-cam.x)*cam.zoom, sy=(v.y-cam.y)*cam.zoom+5;
      setZoom(cam.zoom*scale,pt.x+first.w,pt.y,sx,sy);
      return;
    }
    const pad=Math.max(0,visibleBoardRect().w-v.w);
    revealWorldRect({...pt,w:first.w+pad,h:first.h},true);
  }
  function locate(objects,right=false,sheet){
    const boxes=B.objects.map(objectBBox);
    const sw=sheetWpx(),sh=sheetHpx(),g=Math.min(24,sw/12,sh/12);
    // В одиночной вставке сохраняем масштаб панели. Для подборки на листе
    // оставляем общую сетку, чтобы высокие задания не сжимали соседние.
    const stack=currentTaskStack();
    const scale=stack?stackTaskScale(stack):rememberedTaskScale();
    for(const o of objects) {
      if(o.type==='image'){
        const preferred=native(o)?scale||(objects.length===1?scaleForNewStack(o.css):1):1;
        const s=Math.min(preferred,(sw-2*g)/o.w,(sh-2*g)/o.h);
        o.w*=s; o.h*=s;
        if(native(o))o.gap=taskGapFor(o.h);
      }
    }
    if(sheet!=null || (right && getSelectedObjects().length)) return M.board.pageLayout(objects,boxes,sheet,right);
    const origin=anchor(right,objects[0].w);
    if (right) return layoutVariantCards(objects,'right',boxes,origin);
    return layoutCompactVariant(objects,boxes,origin);
  }
  function place(objects,opts={}) {
    access(true);if(!active())fail('Откройте доску.');
    if(M.background && opts.sheet==null && opts.position!=='right')opts.sheet=M.board.freeSheet();
    const positions=locate(objects,opts.position==='right',opts.sheet);
    objects.forEach((o,i)=>{
      o.points=[positions[i]];
      if(o.task || o.tkey || o.gen)o.locked=true;
    });
    commitObjects(objects);
    flushPendingSave();undoCloseOpen();boardsRedraw();
    if (!objects.every(o=>active().objects.includes(o))) fail('Проверьте объекты на доске. Повторять запись небезопасно.');
    if(M.background)return objects.map(o=>o.id);
    if(opts.sheet!=null || (opts.position==='right' && getSelectedObjects().length)) M.board.focus(objects[0],opts.position==='right');
    else reveal(objects[0],opts.position==='right');
    return objects.map(o=>o.id);
  }
  async function add(cards,opts={}) {
    if(!local)return (await frame()).MAI.board.add(cards,opts);
    await window.boardsBootReady;
    const before=version(), objects=await prepare(cards);
    if (version()!==before) fail('Доска изменилась во время подготовки карточек.');
    if(!active()) await make('Мои задания');
    return place(objects,opts);
  }
  async function create(name,cards=[]) {
    if (!local) return (await frame()).MAI.board.create(name,cards);
    await window.boardsBootReady;
    name=text(name,'название',120); const before=version(), objects=cards.length?await prepare(cards):[];
    if (before!==version())fail('Доска изменилась. Откройте предпросмотр заново.');
    const board=await make(name);
    return {...board,ids:objects.length?place(objects):[]};
  }
  M.board=window.MathhAIBoard={frame,prepare,selection,create,open,add,paint,list,version,active};

  function canConfirm(o){
    return !!(o?.task && M.teacher() && !window.__boardViewer && boardAccess==='full' &&
      !guestBoardSession && !B?.cloudBoardId && !window.boardsStorageLocked?.() && taskMayAnswer());
  }
  function mount(rec,obj) {
    if(native(obj))return;
    // Клавиатуру и вид групп оставляем штатными. Добираем режимы, которых нет
    // в банках — допуск, ограничение попыток, отложенная и ручная проверка.
    const id=obj.id;
    let c=faceCache.get(obj.variantBlock);
    function init(value){
      if (!value)return;
      c=value;
      rec.opts.forEach((b,i)=>{
        b.setAttribute('aria-label','Вариант '+(i+1)+' '+(c.options[i]?.text||''));
        b.setAttribute('role',c.kind==='multi'?'checkbox':'radio');
      });
      if(c.hints.length){
        const hint=document.createElement('button');
        hint.type='button'; hint.className='mc-help'; hint.textContent='?';
        hint.setAttribute('aria-label','Показать подсказку');hint.setAttribute('data-ts-nomirror','');
        const panel=document.createElement('div');panel.className='mc-hint';panel.hidden=true;
        panel.setAttribute('data-ts-nomirror','');
        panel.append(...c.hints.map(s=>C.rich(s)));
        hint.onclick=()=>{panel.hidden=!panel.hidden;hint.setAttribute('aria-expanded',String(!panel.hidden));};
        rec.root.append(hint,panel);
      }
      if(c.kind==='manual'){
        const original=rec.inputs[0], area=document.createElement('textarea');
        area.setAttribute('aria-label','Развёрнутый ответ'); area.className='bd-task-in';
        area.dataset.fid=original.dataset.fid;area.style.cssText=original.style.cssText+';resize:none;font-size:.38em;line-height:1.35;padding:.32em .6em;text-align:left;';
        area.value=original.value;
        area.addEventListener('input',()=>{taskDraft(id).vals[area.dataset.fid]=area.value;});
        original.replaceWith(area); rec.inputs[0]=area;
        const grade=document.createElement('div'); grade.className='mc-grade'; grade.setAttribute('data-ts-nomirror','');
        for(const [ok,title] of [[true,'Зачесть'],[false,'На доработку']]){
          const b=document.createElement('button');b.type='button'; b.textContent=title;
          b.onclick=()=>{const o=taskObjById(id);if (!o?.task?.st || o.task.st.res!=='pending')return;
            access(true);commitTaskState(o,{...o.task.st,res:ok?'ok':'bad',marks:{f0:ok}});};
          grade.append(b);
        }
        rec.root.append(grade);
      }
      if(!c.fipi && c.kind!=='manual')mountAuthorCheck(rec,obj,canConfirm,()=>access(true),c.answer);
      rec.root.dataset.maiKind=c.kind; refresh(rec,obj);
    }
    function refresh(record,o){
      if (!c||!o?.task)return;
      const st=o.task.st;
      if(record.confirm)record.confirm.disabled=!canConfirm(o)||st?.res==='ok';
      record.root.querySelector('.mc-grade')?.toggleAttribute('hidden',st?.res!=='pending');
      record.opts.forEach((b,i)=>b.setAttribute('aria-checked',String(o.task.kind==='choice'?st?.pick===i:b.classList.contains('picked'))));
    }
    rec.localRefresh=refresh;
    if(c)init(c);else fetchCard(obj.variantBlock).then(init).catch(()=>{});
    function intercept(e) {
      const o=taskObjById(id);
      if (!o?.task || e.target.closest('.bd-task-reset'))return;
      const prevent=()=>{e.stopImmediatePropagation();e.preventDefault();};
      if (!c || !taskMayAnswer() || !M.teacher() || window.boardsStorageLocked?.())return prevent();
      const prev=o.task.st, tries=prev?.tries||0;
      if (prev?.res==='ok'||prev?.res==='pending')return prevent();
      if(c.attempts && tries>=c.attempts){prevent();taskFlash(id,'Попытки закончились.');return;}
      const option=e.target.closest('.bd-task-opt');
      if (option) {
        if(c.kind==='single' && !c.instant) taskDraft(id).picks=[];
        if(c.kind==='multi' && c.instant) queueMicrotask(()=>{if(taskDraft(id).picks?.length===c.answer.length) taskCheck(id);});
        return;
      }
      if(o.task.kind!=='fields')return;
      const vals=taskAnswerValues(o), values=Object.values(vals);
      prevent();
      if(values.some(v=>!v))return taskFlash(id,'Заполните все поля.');
      const marks={};
      const value=['fields','order','match'].includes(c.kind)?values:values[0];
      const field=o.task.fields[0];
      const ok=field?.type==='monomial' ? window.MathhMonomial.check(field.value,values[0])===true : C.check(c,value);
      if (ok!==null) Object.keys(vals).forEach((fid,i)=>{
        marks[fid]=Array.isArray(c.answer) ? C.check({...c,kind:'fields',answer:[c.answer[i]]},[vals[fid]]) : ok;
      });
      commitTaskState(o,{res:ok===null?'pending':ok?'ok':'bad',vals,marks,tries:tries+1});
      taskDrafts.delete(id);
      taskLiveOut(id,true);
      if(ok===null)taskFlash(id,'У преподавателя на проверке');
    }
    rec.root.addEventListener('click',e=>{if(e.target.closest('.bd-task-btn,.bd-task-opt'))intercept(e);},true);
    rec.root.addEventListener('keydown',e=>{if(e.key==='Enter'&& e.target.matches('input.bd-task-in')&&!e.isComposing)intercept(e);},true);
  }
  function finish() {saveDB();flushPendingSave();undoCloseOpen();boardsRedraw();}
  function removeBatch(boardId,ids,signature) {
    access(true);
    if(active()?.id!==boardId) fail('Исходная доска закрыта.');
    const stored=ids.map(id=>B.objects.find(o=>o.id===id));
    if(stored.some(o=>!o||!mayTouch(o))||fingerprint(stored)!==signature)
      fail('Добавленные объекты уже изменены. Проверьте доску.');
    pushUndo({ids});
    for(let i=B.objects.length-1;i>=0;i--) if(ids.includes(B.objects[i].id)) B.objects.splice(i,1);
    setSelectionIds(currentSelectionIds().filter(id=>!ids.includes(id)));
    ids.forEach(id=>taskDrafts.delete(id));finish();
    return 'Добавление на доску отменено. Убрано объектов — '+ids.length+'.';
  }
  const fingerprint=items=>JSON.stringify(items.map(o=>[o.id,o.type,o.variantBlock,o.content,o.points,o.w,o.h,o.rot,o.groupId,o.locked,o.color,o.fontSize,o.boxW,o.opacity,o.css?.quarterTurns,o.cols,o.rows,o.cells]));
  function choose(name) {
    const matches=list().filter(b=>b.id===name || b.name.toLowerCase()===name.toLowerCase());
    if(matches.length!==1)fail(matches.length?'Есть несколько досок с таким названием. Укажите идентификатор.':'Доска не найдена.');
    return matches[0];
  }
  function textObject(content,right) {
    const o={id:uid(),type:'text',fontSize:21,boxW:right?360:480,content,color:'--pencil'};
    measureTextObj(o); return o;
  }
  function tableObject(matrix){
    const columns=Math.max(...matrix.map(row=>row.length));
    const width=Math.min(220,Math.floor((sheetWpx()-48)/columns));
    if(width<48)fail('Таблица не помещается на листе. Разбейте её на части.');
    const table=bxNewTable(Array(columns).fill(width),Array(matrix.length).fill(44),'header');
    table.cells.forEach((row,r)=>row.forEach((cell,c)=>{
      cell.text.paras=bxTextOf(matrix[r][c]??'',cell.text.def).paras;
    }));
    table.h=bxTableLayout(table).size.h;
    if(table.h>sheetHpx()-48)fail('Таблица не помещается на листе. Разбейте её на части.');
    return table;
  }
  async function proposal(type,args,ctx={}) {
    access();
    if(ctx.external && (!local || window!==window.top)) fail('Привяжите вкладку доски преподавателя.');
    const extra=['board_state','board_select','board_figure','board_relocate','board_replace','board_examples','board_fill_answers','board_check_answers'].includes(type);
    const plan=extra ? await M.board.extra(type,args,ctx) : await standard(type,args,ctx);
    return M.board.checked(plan,type,ctx);
  }
  async function standard(type,args,ctx) {
    access();
    const boardName=tidy(args.board);
    // Внешний клиент с доступом к одной доске не должен отличать имя
    // другой доски от отсутствующего имени по сообщению об ошибке.
    if(ctx.external && boardName && boardName!==active()?.id &&
       boardName.toLowerCase()!==active()?.name.toLowerCase()) fail('Сначала привяжите нужную доску.');
    const existing=boardName&&!ctx.external?choose(boardName):active();
    if(args.sheet!=null && active()) M.board.sheetBounds(args.sheet);
    if(type==='board_place' && !existing) fail('Откройте доску для черновика.');
    if(ctx.external && !existing && !['board_find','board_create','board_open'].includes(type)) fail('Сначала откройте нужную доску.');
    const target=existing?.name||'Материалы урока';
    const targetId=existing?.id, current=()=>version()+'#'+JSON.stringify(list());
    const before=current();
    if(type==='board_find'){
      const query=tidy(args.query).toLowerCase(), matches=list().filter(b=>b.name.toLowerCase().includes(query));
      return {preview:matches.map(b=>b.name+' · '+b.id).join('\n')||'Подходящих досок нет.'};
    }
    if(type==='board_open'){
      const found=choose(text(args.name,'название доски',120));
      return {preview:'Открыть доску «'+found.name+'».',version:current,async apply(){
        if (before!==current())fail('Список досок изменился.');
        if (window===window.top)await open(found.id);
        else window.top.location.assign('/boards.html#board='+encodeURIComponent(found.id));
        return 'Открываем доску «'+found.name+'».';
      }};
    }
    if(type==='board_create'){
      const name=text(args.name,'название доски',120);
      return {preview:'Создать личную доску «'+name+'».',version:current,async apply(){
        if(before!==current())fail('Список досок изменился.');
        const result=await make(name,ctx.guardWrite);return 'Создана доска «'+result.name+'» · '+result.id+'.';
      }};
    }
    if(type==='board_selection'){
      if(active()) await Promise.all(getSelectedObjects().map(o=>fetchCard(o.variantBlock)));
      if(before!==current())fail('Выделение изменилось. Повторите чтение.');
      const items=selection()?.objects||[];
      return {preview:items.map(x=>x.type+' · '+(x.text||x.id)+' ('+Math.round(x.x)+', '+Math.round(x.y)+')').join('\n')||'На доске ничего не выделено.'};
    }
    if(type==='board_space'){
      if(!active())fail('Откройте доску.');
      const w=numeric(args.width??420,1,1000), h=numeric(args.height??240,1,1000);
      if(w>sheetWpx()-48||h>sheetHpx()-48)fail('Объект больше листа.');
      const [spot]=locate([{w,h}],false,args.sheet);
      return {data:{...spot,w,h,sheet:M.board.sheetAt(spot.x,spot.y)},preview:'Свободное место на доске «'+B.name+'» под '+w+' × '+h+' — x = '+Math.round(spot.x)+', y = '+Math.round(spot.y)+'.'};
    }
    access(true);
    if (/^board_(edit|move|align|group|ungroup|resize)$/.test(type))return editProposal(type,args);
    const right=args.position==='right'||(args.position==null&&/справа|правее/i.test(ctx.text||''));
    const cards=[];
    let note=null,content=null,matrix=null;
    if(type==='board_add'||type==='board_place') {
      if(!Array.isArray(ctx.cards)||!ctx.cards.length)fail('Сначала подготовьте задания.');
      cards.push(...ctx.cards.map(C.validate));
    } else if(type==='board_fipi13') {
      const count=numeric(args.count??12,1,20);if(!Number.isInteger(count))fail('Укажите целое число заданий.');
      const used=(targetId===active()?.id?active()?.objects||[]:[]).filter(o=>o.tkey?.startsWith('fipi:oge:')).map(o=>o.tkey.split(':').pop());
      cards.push(...(await M.tasks.fipi13(count,used)).map(C.validate));
      if(cards.length!==count||new Set(cards.map(c=>c.fipi)).size!==count||cards.some(c=>!c.fipi||used.includes(c.fipi)))fail('Не хватает уникальных заданий ФИПИ.');
    } else if(type==='board_text') {
      content=text(args.text);
      if (/\$[^$]+\$|\\\(.+?\\\)|\\\[.+?\\\]/s.test(content)) {
        note={type:'text',value:content}; content=null;
      }
    }
    else if(type==='board_formula')note={type:'formula',value:text(args.formula,'формулу',1000)};
    else if(type==='board_table'){
      matrix=C.tableData(args.matrix);
      if(!matrix.length || matrix.length>50 || matrix.some(row=>!row.length || row.length>20 || row.some(cell=>cell.length>500)))
        fail('Укажите таблицу до 50 строк, 20 столбцов и 500 символов в ячейке.');
    }
    else if(type==='board_graph')note={type:'graph',value:['a','b','c'].map(k=>numeric(args[k],-10000,10000))};
    else if(type==='board_image'){
      const src=ctx.attachments?.find(f=>/^image\/(?:png|jpeg|webp)$/.test(f.type));
      if(!src)fail('Прикрепите изображение к сообщению.');
      note={type:'image',value:C.image(src.data),name:src.name};
    } else fail('Действие недоступно.');
    if (args.position && !['right','auto'].includes(args.position))fail('Выберите место на доске.');
    if (current()!==before)fail('Доска изменилась во время подбора. Обновите предпросмотр.');
    if(args.id!=null&&['board_formula','board_graph'].includes(type)){
      if(ctx.external||!active()||active().id!==targetId)fail('Откройте личную доску.');
      const old=B.objects.find(o=>o.id===args.id);
      if(!old||old.type!=='image'||old.task||old.tkey||old.locked||old.rot||old.css?.quarterTurns||
        old.groupId||old.bgOf||!mayTouch(old))fail('Выберите отдельную доступную формулу или график.');
      const source=old.mathhSource?{kind:'note',blocks:[old.mathhSource]}:await fetchCard(old.variantBlock);
      if(source?.kind!=='note'||source.blocks.length!==1||source.blocks[0].type!==note.type)
        fail('Нет исходных данных того же типа. Выберите формулу или график, созданные агентом.');
      const previous=source.blocks[0].value;
      if(JSON.stringify(previous)===JSON.stringify(note.value))fail('Параметры не изменились.');
      const card=C.validate({kind:'manual',blocks:[note],answer:''});
      const value={...card,kind:'note'};
      const next=await renderCard(value,()=>{access(true);ctx.guardWrite?.();},()=>{});
      const scale=Math.min(1,old.w/next.w,old.h/next.h);
      if(!Number.isFinite(scale)||scale<.6)fail('Мало места. Увеличьте объект и повторите.');
      if(current()!==before)fail('Доска изменилась. Обновите предпросмотр.');
      next.w*=scale;next.h*=scale;
      // Ссылка учителя на объект остаётся прежней. Исходная отрисовка
      // хранится отдельно, чтобы отмена не зависела от доступности модели.
      const fields=['src','natW','natH','w','h','variantBlock','css','card','mathhSource'];
      const original=structuredClone(old);
      const update=data=>{
        access(true);ctx.guardWrite?.();
        if(!active()||active().id!==targetId||!B.objects.includes(old)||!mayTouch(old)||old.locked)
          fail('Объект изменился. Откройте его заново.');
        pushUndo({ids:[old.id]});
        for(const key of fields)old[key]=structuredClone(data[key]);
        finish();
      };
      return {preview:'Доска «'+target+'». Изменить '+old.id+' · '+(note.type==='graph'?'коэффициенты a, b, c':'формула')+
        '\nБыло · '+previous+'\nБудет · '+note.value,sensitive:true,version:current,affected:()=>[old.id],
        async apply(){
          if(current()!==before)fail('Доска изменилась. Обновите предпросмотр.');
          await C.snapshot(next.variantBlock,value);
          if(current()!==before)fail('Доска изменилась. Обновите предпросмотр.');
          update(next);return 'Обновлён объект '+old.id+'.';
        },undo(){
          if(old.variantBlock!==next.variantBlock)fail('После операции были изменения.');
          update(original);return 'Восстановлен объект '+old.id+'.';
        }};
    }
    const sheet=args.sheet??(type==='board_place'?1:undefined);
    const detail=content||(matrix?matrix.map(row=>row.join(' | ')).join('\n'):note?(note.name||note.value.toString()):cards.map((c,i)=>(i+1)+'. '+(c.fipi?c.source:c.title+' · '+c.source)+' · '+c.blocks.filter(b=>b.type==='text').map(b=>b.value).join(' ').slice(0,320)).join('\n'));
    const payload=structuredClone(cards);
    let batch=null;
    return {affected:()=>batch?.ids,preview:(existing?'Доска «':'Создать доску «')+target+'». Добавить '+(right?'справа':sheet?'с листа №'+sheet+' по свободным местам':'на свободное место')+' —\n'+detail,
      cards:cards.length?cards:undefined,
      // Ввод ответа меняет ревизию доски, но не расположение и состав добавленной группы.
      version:()=>batch ? JSON.stringify([M.account(),M.lesson(),active()?.id,
        fingerprint(batch.ids.map(id=>active()?.objects.find(o=>o.id===id)).filter(Boolean))]) : current(),
      sensitive:cards.length>1,async apply(){
        access(true);
        if(batch || before!==current())fail('Доска уже изменилась. Обновите предпросмотр.');
        let objects;
        if(content)objects=[textObject(content,right)];
        else if(note) {
          const c=C.validate({kind:'manual',blocks:[note],answer:''});
          objects=[await one({...c,kind:'note'},ctx.guardWrite)];
        } else if(!matrix)objects=await prepare(payload,ctx.guardWrite);
        if(current()!==before)fail('Доска изменилась во время подготовки карточек.');
        if(!targetId)await make(target,ctx.guardWrite);
        else if(targetId!==active()?.id) await open(targetId);
        if(type==='board_fipi13'&&payload.some(c=>B.objects.some(o=>o.tkey==='fipi:oge:'+c.fipi)))fail('Часть выбранных заданий уже есть на этой доске. Повторите подбор.');
        ctx.guardWrite?.();
        if(matrix)objects=[tableObject(matrix)];
        const ids=place(objects,{position:right?'right':'auto',sheet});
        batch={id:B.id,ids,signature:fingerprint(objects)};
        return 'Доска «'+B.name+'» · '+B.id+'. Добавлено объектов — '+ids.length+'.';
      },async undo(){
        if(!batch)fail('Нет добавленных объектов.');
        const result=removeBatch(batch.id,batch.ids,batch.signature);batch=null;
        return result + (!existing?' Созданная доска сохранена.':'');
      }};
  }
  function editProposal(type,args){
    if (!active())fail('Откройте доску и выделите объекты.');
    const objects=getSelectedObjects();
    if(!objects.length||objects.some(o=>!mayTouch(o)||o.bgOf||!o.points?.length))fail('Выделите доступные для правки объекты.');
    if(objects.some(o=>o.locked))fail('Сначала открепите закреплённые объекты.');
    const before=version(), ids=objects.map(o=>o.id);
    let desc,change;
    if(type==='board_edit'){
      const val=text(args.text);
      if(objects.length!==1 || objects[0].type!=='text')fail('Выберите одну текстовую запись.');
      desc='Заменить текст «'+objects[0].content+'» на «'+val+'»';
      change=o=>{o.content=val;measureTextObj(o);};
    } else if (type==='board_group'||type==='board_ungroup'){
      if (type==='board_group' && objects.length<2)fail('Выделите хотя бы два объекта.');
      const group=type==='board_group'?uid():null;desc=group?'Объединить в группу':'Разгруппировать';
      change=o=>{if(group)o.groupId=group;else delete o.groupId;};
    } else if(type==='board_resize'){
      const factor=numeric(args.scale,.25,4);
      if(factor===1)fail('Укажите коэффициент, отличный от 1.');
      const boxes=objects.map(objectBBox);
      const x=Math.min(...boxes.map(box=>box.minX)),y=Math.min(...boxes.map(box=>box.minY));
      desc='Изменить размер выделения · коэффициент '+factor;
      change=o=>scaleBoardObject(o,factor,x,y);
    } else {
      const moves=objects.map(()=>({dx:0,dy:0}));
      if(type==='board_move') {
        const dx=numeric(args.dx??0,-5000,5000),dy=numeric(args.dy??0,-5000,5000);
        if(!dx&&!dy)fail('Задайте ненулевой сдвиг.');
        desc='Передвинуть на Δx = '+dx+', Δy = '+dy; moves.forEach(v=>Object.assign(v,{dx,dy}));
      } else {
        const edge=args.edge, labels={left:'слева',right:'справа',top:'сверху',bottom:'снизу',center:'по центру'};
        if(!Object.hasOwn(labels,edge)||objects.length<2)fail('Выберите край и как минимум два объекта.');
        desc='Выровнять '+labels[edge];
        const bounds=objects.map(objectBBox), first=bounds[0];
        bounds.forEach((bb,i)=>{
          if(edge==='center') moves[i].dx=(first.minX+first.maxX-bb.minX-bb.maxX)/2;
          else {const k={left:'minX',right:'maxX',top:'minY',bottom:'maxY'}[edge];moves[i][k.endsWith('X')?'dx':'dy']=first[k]-bb[k];}
        });
      }
      change=(o,i)=>{
        const shift=p=>({...p,x:p.x+moves[i].dx,y:p.y+moves[i].dy});o.points=o.points.map(shift);if(o.ctrl)o.ctrl=shift(o.ctrl);
      };
    }
    let entry;
    return {affected:()=>ids,preview:'Доска «'+B.name+'». '+desc+'.\n'+objects.map(o=>o.type+' · '+o.id).join('\n'),sensitive:ids.length>1,
      version,async apply(){
        access(true);
        if(version()!==before||entry||objects.some(o=>!mayTouch(o)||!B.objects.includes(o)))fail('Выделение изменилось.');
        pushUndo({ids}); objects.forEach(change);finish();entry=undoStack.at(-1);
        return 'Изменено объектов — '+objects.length+'.';
      },async undo(){
        access(true);if(!entry||undoStack.at(-1)!==entry)fail('После операции были другие изменения. Проверьте доску.');
        doUndo();flushPendingSave();entry=null;return 'Изменения отменены.';
      }};
  }
  const tools=[
    ['find','Найти личные доски',{query:'часть названия'},'read'],
    ['create','Создать личную доску',{name:'название'}],
    ['open','Открыть существующую доску',{name:'название или id'}],
    ['selection','Прочитать выделение на доске',{},'read'],
    ['space','Найти свободное место',{width:'ширина',height:'высота',sheet:'с какого листа, 1–100'},'read'],
    ['add','Разместить на доске задания последнего набора',{board:'название, необязательно',position:'right или auto'}],
    ['place','Разместить точные карточки из выбранного черновика на открытой доске',{sheet:'с какого листа, 1–100, по умолчанию 1'}],
    ['fipi13','Добавить уникальные задания ОГЭ №13 из банка ФИПИ на доску',{count:'целое 1–20',sheet:'с какого листа, 1–100',board:'название, необязательно'}],
    ['text','Написать на доске алгоритм, пример, определение или решение',{text:'полный текст с примером',position:'right или auto',board:'название, необязательно'}],
    ['formula','Разместить формулу на доске',{formula:'LaTeX',board:'название, необязательно'}],
    ['table','Добавить таблицу на доску',{matrix:'строки, каждая — массив ячеек'}],
    ['graph','Построить на доске график y=ax²+bx+c',{a:'число',b:'число',c:'число',board:'название, необязательно'}],
    ['image','Разместить приложенное изображение на доске',{board:'название, необязательно'}],
    ['edit','Изменить выделенную текстовую запись',{text:'новый текст'}],
    ['move','Переместить выделение на доске',{dx:'число',dy:'число'}],
    ['resize','Изменить размер выделения',{scale:'от 0,25 до 4'}],
    ['align','Выровнять выделенные объекты',{edge:'left, right, top, bottom или center'}],
    ['group','Сгруппировать выделенные объекты',{}],['ungroup','Разгруппировать выделение',{}]
  ];
  for(const [key,description,params,risk='write'] of tools) {
    const name='board_'+key;
    M.register({name,description,params,risk,reversible:risk==='write'&&!['open','create'].includes(key),
      keywords:/доск|холст|выдел|выровн|группир|напиши справа|график/i,
      async prepare(args,ctx){
        if(ctx?.external && !local)fail('Привяжите вкладку доски преподавателя.');
        const win=await frame(); if(win.MAI.account()!==M.account())fail('Изменился преподаватель.');
        return win.MAI.board.proposal(name,args,ctx);
      }});
  }
  Object.assign(M.board,{mount,proposal,access,one,renderCard,renderStaticCard,place,finish,removeBatch,fingerprint,fetchCard,selectedText,openView,canReflow,reflow});

})();
