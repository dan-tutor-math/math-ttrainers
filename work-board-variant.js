/* Один выбранный вариант редактора → подключённая доска. Снимки и PDF
   строятся из готовых блоков, поэтому случайные задания сохраняют числа. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const controls = task => task && ['fields', 'choice', 'multi'].includes(task.kind);

  async function loadImage(src) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    await img.decode();
    return img;
  }
  function png(img) {
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    cv.getContext('2d').drawImage(img, 0, 0);
    return cv.toDataURL('image/png');
  }

  async function addSavedSolution(picture, stage, block, answerText){
    const img = await loadImage(picture.img);
    const {w,h} = picture.css, scale = img.naturalWidth / w;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixel = ctx.getImageData(Math.round(canvas.width * .1), canvas.height - 2, 1, 1).data;
    const bg = pixel[3] < 128 ? '#f2f6fa' : 'rgb(' + [...pixel.slice(0,3)].join(',') + ')';
    const row = bakeSolutionRow(canvas,w,h,bg,scale,{l:14,b:8});
    const rowCtx = row.canvas.getContext('2d');
    rowCtx.globalCompositeOperation = 'destination-over';
    rowCtx.fillStyle = bg;
    rowCtx.fillRect(0,canvas.height,row.canvas.width,row.canvas.height-canvas.height);
    const heightScale = h / row.h;
    const fix = r => r && {...r,y:r.y * heightScale,h:r.h * heightScale};
    const hot = picture.task.hot;
    picture.task.hot = {...hot,h:row.h,fields:hot.fields.map(fix),opts:hot.opts.map(fix),check:fix(hot.check)};
    picture.css = {...picture.css,h:row.h};
    picture.img = row.canvas.toDataURL('image/png');
    const explanation = block.exact?.curTask?.explain;
    const html = typeof explanation === 'string' && explanation
      ? BoardVariantCard.answerMarkup(answerText,explanation) : '';
    const image = await BoardVariantCard.solutionImage(stage,w,answerText,html);
    const btn = row.btn;
    picture.sol = {...image,v:1,open:false,hot:{x:btn.x/w,y:btn.y/row.h,w:btn.w/w,h:btn.h/row.h}};
  }

  async function taskPictures(blocks, status, numbers, story, answerFor) {
    const cards = await WorkPrint.cardsOf(blocks);
    const stage = document.createElement('div');
    stage.style.cssText = 'position:absolute;left:-10000px;top:0;width:440px;pointer-events:none';
    document.body.append(stage);
    const items = [];
    try {
      for (const [i, b] of blocks.entries()) {
        status('Подготовка задания ' + (i + 1) + ' из ' + blocks.length + '…');
        const src = b.img?.light?.url || b.img?.dark?.url;
        const card = cards.get(b);
        const task = controls(b.task) ? b.task : (controls(card?.answer) ? card.answer : null);
        const answerText = answerFor && task ? answerFor(task) : undefined;
        const number = numbers[i];
        let source = BoardVariantCard.recipe(b);
        if (source && story?.blocks.has(b.id) && card?.slug === 'oge1_5'){
          source.story = story.source;
        }
        if (!source && b.tkey) source=await BoardVariantCard.findOld(b.tkey).catch(()=>null);
        const oldHot = b.hot && { ...b.hot, fields:b.hot.fields || [], opts:b.hot.opts || [] };
        const savedPicture = src && (!task || (oldHot && hotIsUsable(task,oldHot)));
        let picture;
        if ((card || source) && !(answerText != null && savedPicture && !card && !source?.slug)){
          const wide = card?.table?.length > 0;
          const shot = await BoardVariantCard.shot(source,task,number,wide ? 640 : 440,0,card,answerText);
          picture = {img:shot.dataUrl,css:shot.css,card:shot.card,task:task ? {...task,hot:shot.hot} : null};
          if (shot.sol) picture.sol = shot.sol;
        } else if (savedPicture){
          const im = await loadImage(src);
          picture = {img:png(im),css:b.css || {w:b.hot?.w || im.width,h:b.hot?.h || im.height},task:task ? {...task,hot:oldHot} : null};
        } else {
          if (!src) throw Error('Нет условия задания ' + number);
          const im=await loadImage(src);
          im.style.cssText='display:block;max-width:100%;height:auto';
          const el=document.createElement('div'); el.style.width='440px'; el.append(im); stage.replaceChildren(el);
          const shot=await captureTrainerNode(el,task,{width:440,scale:2});
          if (task && !shot.hot) throw Error('Не удалось подготовить ввод ответа в задании '+number);
          picture={img:shot.dataUrl,css:shot.css,task:task ? {...task,hot:shot.hot} : null};
        }
        picture.number = number;
        picture.blockId = b.id;
        if (source) picture.source = source;
        if (picture.task) {
          delete picture.task.st;
          picture.task.hot = { ...picture.task.hot, fields: picture.task.hot.fields || [],
            opts: picture.task.hot.opts || [] };
        }
        if (answerText != null && picture.task && !picture.sol) await addSavedSolution(picture,stage,b,answerText);
        picture.tkey = b.tkey;
        items.push(picture);
      }
      return items;
    } finally { stage.remove(); }
  }

  async function pagePictures(file, status) {
    const lib = await MathhLibs.load('pdfjs');
    lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
    // PDF.js отдаёт буфер рабочему потоку. Исходный нужен кнопке «Скачать PDF».
    const doc = await lib.getDocument({data:new Uint8Array(file.bytes).slice(),isEvalSupported:false}).promise;
    const pages = [];
    try {
      for (let i = 1; i <= doc.numPages; i++) {
        status('Подготовка страницы ' + i + ' из ' + doc.numPages + '…');
        const page = await doc.getPage(i);
        const viewport = page.getViewport({scale:2.35});
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        pages.push({img:canvas.toDataURL('image/png'),css:{w:canvas.width,h:canvas.height}});
        canvas.width = canvas.height = 0;
        page.cleanup();
      }
      return pages;
    } finally { await doc.destroy(); }
  }

  function connect(editor) {
    const boardId = new URLSearchParams(location.search).get('board');
    if (!boardId) return null;
    const updateTheme = BoardLink.bindPanelTheme(byId('trFrame'), document.title);
    const client = BoardLink.createClient({boardId, onChange: refresh});
    const button = byId('wkBoardActions');
    button.hidden = false;
    let dialog = null;
    const sessions = new WeakMap();
    function destination(s) { return s.boardName ? 'Доска «' + s.boardName + '»' : 'Исходная доска'; }
    function refresh(s) {
      updateTheme(s);
      const label = destination(s) + (s.online ? '' : ' · нет связи');
      byId('wkBoardName').textContent = label;
      const target = byId('wbDestination');
      if (target) target.textContent = label;
    }
    function open() {
      if (dialog?.isConnected){ if (!dialog.open) dialog.showModal(); return; }
      let work;
      try { work = editor.current(); } catch (e) { editor.notice(e.message); return; }
      const variant = work.variants[0];
      const five = variant.blocks.slice(0,5);
      const firstBlock = five[0], instance = firstBlock?.series?.link?.instance;
      const linkedFive = five.length === 5 && !!instance && five.every((b,i) =>
        b.series?.link?.instance === instance && b.series.link.part === i+1);
      const bankFive = window.OgeStories?.forTask(firstBlock?.card?.replace(/^fipi:/,''));
      const exactFive = bankFive?.complete && five.length === 5 && five.every((b,i) =>
        b.card === 'fipi:'+bankFive.ids[i]);
      const storySource = (linkedFive || exactFive) && BoardVariantCard.recipe(firstBlock);
      const story = storySource && {blocks:new Set(five.map(b=>b.id)), source:storySource};
      const compact = variant.blocks.length === 25 &&
        five.every(b=>b.tid==='oge1_5' || b.slug==='oge1_5');
      const box = document.createElement('dialog');
      dialog = box;
      box.className = 'wb-dialog';
      box.setAttribute('aria-labelledby','wbTitle');
      box.innerHTML = '<header><div><small id="wbDestination"></small><h2 id="wbTitle"></h2><div id="wbCount"></div></div><button class="btn quiet small" id="wbClose" aria-label="Закрыть">✕</button></header>'
        + '<div id="wbMain"><div class="wb-groups"></div><div class="wb-actions"><div class="wb-pick"><label>Раскладка <select id="wbLayout"><option value="down">↓ Вниз</option><option value="right">→ Вправо</option></select></label><label>Задания <select id="wbChoose"><option value="all">Все задания</option></select></label></div><button class="btn" id="wbCards">Отдельными заданиями</button><button class="btn quiet" id="wbPaper">Печатными листами…</button><button class="btn quiet" id="wbSave">Сохранить как работу</button><button class="btn quiet" id="wbPrint">Печать / PDF</button></div></div>'
        + '<section id="wbPreview" hidden><div class="wb-options"><label>А4 <select id="wbOrient"><option value="portrait">Книжная</option><option value="landscape">Альбомная</option></select></label><label><input type="checkbox" id="wbBlank"> Бланк ответов</label></div><div class="wb-pages"></div><div class="wb-foot"><button class="btn quiet" id="wbBack">Назад</button><button class="btn quiet" id="wbPdf">Скачать PDF</button><button class="btn" id="wbSend">Добавить листы на доску</button></div></section><p id="wbStatus" role="status"></p>';
      document.body.append(box);
      const q = id => box.querySelector('#' + id);
      const status = text => { q('wbStatus').textContent = text; };
      if (compact) q('wbLayout').add(new Option('По формату листа', 'compact', true, true), 0);
      q('wbTitle').textContent = work.title;
      q('wbCount').textContent = 'Вариант ' + variant.num + ' · заданий: ' + variant.blocks.length;
      const groups = box.querySelector('.wb-groups');
      variant.blocks.forEach((b,i) => {
        if (i && b.series?.key && b.series.key === variant.blocks[i-1].series?.key) return;
        const row = document.createElement('div');
        let end = i + 1;
        while (b.series?.key && variant.blocks[end]?.series?.key === b.series.key) end++;
        row.textContent = (end === i+1 ? String(end) : (i+1) + '–' + end) + '. ' + (b.series?.title || b.name || 'Задание');
        groups.append(row);
      });
      const first = variant.blocks[0];
      let session = sessions.get(first);
      if (!session){ session={id:crypto.randomUUID(),sent:new Set(),batches:new Map()}; sessions.set(first,session); }
      const choose=q('wbChoose');
      variant.blocks.forEach((b,i)=>{
        const name=b.series?.title || b.name || 'Задание';
        const option=new Option('№'+(i+1)+' из '+variant.blocks.length,String(i));
        option.title=name;
        choose.add(option);
      });
      function selected(){
        return variant.blocks.map((b,i)=>({b,i})).filter(({b,i})=>
          !session.sent.has(b.id) && (choose.value==='all' || String(i)===choose.value));
      }
      function refreshPick(){
        const count=selected().length;
        choose.options[0].textContent = session.sent.size ? 'Все оставшиеся' : 'Все задания';
        for (let i=0;i<variant.blocks.length;i++) choose.options[i+1].disabled=session.sent.has(variant.blocks[i].id);
        q('wbCards').textContent = choose.value==='all' ? (count ? 'Добавить отдельными заданиями · '+count : 'Все задания добавлены') : 'Добавить задание №'+(Number(choose.value)+1);
        q('wbCards').disabled=busy || !count;
      }
      let busy = false, file = null, pages = null;
      const delivered = new Set(), pageBatches = new Map();
      const selection = mode => mode === 'cards' ? mode : mode + ':' + q('wbOrient').value + ':' + q('wbBlank').checked;
      function lock(on) {
        busy = on;
        box.querySelectorAll('button,select,input').forEach(b => { b.disabled = on; });
        q('wbClose').disabled = false;
        q('wbPdf').disabled = on || !pages;
        q('wbSend').disabled = on || !pages || delivered.has(selection('pages'));
        refreshPick();
      }
      async function run(action) {
        if (busy) return;
        lock(true);
        try { await action(); } catch(e) { status(e.message || 'Не удалось подготовить вариант.'); }
        finally {
          lock(false);
          if (!box.open && box.isConnected){
            if (q('wbStatus').textContent) editor.notice(q('wbStatus').textContent);
            box.remove(); dialog = null;
          }
        }
      }
      function checkBoard() {
        const s = client.state();
        if (!s.paired || s.boardId !== boardId || !s.online) throw Error('Откройте исходную доску и дождитесь подключения.');
        if (!s.board.variants) throw Error('Обновите вкладку исходной доски. Варианты добавляются на обычную доску.');
      }
      async function send(mode,items,indices) {
        checkBoard();
        status('Ожидаем подтверждения доски. Если на доске открыто окно, закройте его.');
        if (!box.open) return;
        const key = indices ? 'cards:'+indices.join(',') : selection(mode);
        const batches=indices ? session.batches : pageBatches;
        if (!batches.has(key)) batches.set(key,crypto.randomUUID());
        const result = await client.send('add-task',{variant:mode,boardId,batch:batches.get(key),items,group:session.id,layout:mode === 'pages' && q('wbLayout').value === 'compact' ? null : q('wbLayout').value});
        if (result !== 'ok') throw Error('Доска не приняла вариант. Проверьте свободные листы и подключение.');
        delivered.add(key);
        if (indices){
          indices.forEach(i=>session.sent.add(variant.blocks[i].id));
          if (choose.value!=='all'){
            const next=variant.blocks.findIndex((b,i)=>i>indices[0] && !session.sent.has(b.id));
            const remaining=next<0 ? variant.blocks.findIndex(b=>!session.sent.has(b.id)) : next;
            choose.value=remaining<0?'all':String(remaining);
          }
        }
        status('Добавлено на доску «' + client.state().boardName + '». ' + (mode === 'pages' ? 'Листов: ' : 'Заданий: ') + items.length);
      }
      async function preview() {
        pages = file = null;
        q('wbMain').hidden = true; q('wbPreview').hidden = false;
        const area = box.querySelector('.wb-pages'); area.replaceChildren();
        status('Готовим PDF…');
        file = await WorkPrint.pdfFile(work, {tasks:true,blank:q('wbBlank').checked,key:false},q('wbOrient').value,true);
        pages = await pagePictures(file,status);
        for (const [i,page] of pages.entries()) {
          const fig = document.createElement('figure'), img = document.createElement('img'), cap = document.createElement('figcaption');
          img.src = page.img; img.alt = 'Страница ' + (i+1); cap.textContent = img.alt;
          fig.append(img,cap); area.append(fig);
        }
        status('');
      }
      q('wbClose').onclick = () => box.close();
      box.addEventListener('close',() => {
        if (!busy){ box.remove(); dialog = null; }
        button.focus();
      });
      choose.onchange=refreshPick;
      refreshPick();
      q('wbCards').onclick = () => run(async () => {
        checkBoard();
        const rows=selected(), indices=rows.map(row=>row.i);
        if (rows.length) await send('cards',await taskPictures(rows.map(row=>row.b),status,indices.map(i=>i+1),story),indices);
      });
      q('wbPaper').onclick = q('wbOrient').onchange = q('wbBlank').onchange = () => run(preview);
      q('wbSend').onclick = () => run(() => send('pages',pages));
      q('wbPdf').onclick = () => WorkPrint.saveBytes(file.bytes,file.name);
      q('wbBack').onclick = () => { q('wbMain').hidden = false; q('wbPreview').hidden = true; status(''); };
      q('wbSave').onclick = () => { box.close(); editor.save(); };
      q('wbPrint').onclick = () => { box.close(); WorkPrint.ask(() => work); };
      refresh(client.state()); box.showModal();
    }
    button.onclick = open;
    refresh(client.state());
    return {open};
  }
  async function singleTask(block, number, status, recipe, answerFor) {
    const [{img, css, card, task, sol, tkey, source}] = await taskPictures([block], status, [number], null, answerFor);
    if (!task) throw Error('Для этого задания нет данных для проверки ответа.');
    const gen = await recipe(block, source);
    return {img, css, card, task, sol, tkey, gen, source};
  }

  window.WorkBoardVariant = {connect, singleTask};
})();
