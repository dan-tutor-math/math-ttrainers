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

  async function taskPictures(blocks, status) {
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
        let picture;
        if (src && task && b.hot && hotIsUsable(task, {...b.hot,fields:b.hot.fields || [],opts:b.hot.opts || []}) && (task.kind === 'choice' || b.hot.check)) {
          const im = await loadImage(src);
          picture = {img: png(im), css: b.css || {w:b.hot.w,h:b.hot.h}, task:{...task,hot:b.hot}};
        } else {
          const el = document.createElement('div');
          el.style.cssText = 'box-sizing:border-box;width:440px;padding:16px 18px;background:#fff;color:#17253a;border:1px solid #d3dceb;border-radius:12px;font:17px/1.4 Onest,system-ui;--card-ink:#17253a;--card-size:17px;';
          if (card) {
            el.append(CardRender.render(card, {base:'cards/',print:true,num:i+1}));
          } else if (src) {
            const im = await loadImage(src);
            im.style.cssText = 'display:block;max-width:100%;height:auto';
            el.append(document.createTextNode('Задание ' + (i+1)), im);
          } else throw Error('Нет условия задания ' + (i+1) + '. Откройте его в редакторе.');
          stage.replaceChildren(el);
          await Promise.all(Array.from(el.querySelectorAll('img'), img => img.decode()));
          if (document.fonts) await document.fonts.ready;
          const shot = await captureTrainerNode(el, task, {width:440,scale:2});
          if (task && !shot.hot) throw Error('Не удалось подготовить ввод ответа в задании ' + (i+1) + '.');
          picture = {img:shot.dataUrl,css:shot.css,card:shot.card,task:task ? {...task,hot:shot.hot} : null};
        }
        if (picture.task) delete picture.task.st;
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
    const client = BoardLink.createClient({boardId, onChange: refresh});
    const button = byId('wkBoardActions');
    button.hidden = false;
    let dialog = null;
    function destination(s) { return s.boardName ? 'Доска «' + s.boardName + '»' : 'Исходная доска'; }
    function refresh(s) {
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
      const box = document.createElement('dialog');
      dialog = box;
      box.className = 'wb-dialog';
      box.setAttribute('aria-labelledby','wbTitle');
      box.innerHTML = '<header><div><small id="wbDestination"></small><h2 id="wbTitle"></h2><div id="wbCount"></div></div><button class="btn quiet small" id="wbClose" aria-label="Закрыть">✕</button></header>'
        + '<div id="wbMain"><div class="wb-groups"></div><div class="wb-actions"><button class="btn" id="wbCards">Отдельными заданиями</button><button class="btn quiet" id="wbPaper">Печатными листами…</button><button class="btn quiet" id="wbSave">Сохранить как работу</button><button class="btn quiet" id="wbPrint">Печать / PDF</button></div></div>'
        + '<section id="wbPreview" hidden><div class="wb-options"><label>А4 <select id="wbOrient"><option value="portrait">Книжная</option><option value="landscape">Альбомная</option></select></label><label><input type="checkbox" id="wbBlank"> Бланк ответов</label></div><div class="wb-pages"></div><div class="wb-foot"><button class="btn quiet" id="wbBack">Назад</button><button class="btn quiet" id="wbPdf">Скачать PDF</button><button class="btn" id="wbSend">Добавить листы на доску</button></div></section><p id="wbStatus" role="status"></p>';
      document.body.append(box);
      const q = id => box.querySelector('#' + id);
      const status = text => { q('wbStatus').textContent = text; };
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
      let busy = false, file = null, pages = null;
      const batches = new Map(), delivered = new Set();
      const selection = mode => mode === 'cards' ? mode : mode + ':' + q('wbOrient').value + ':' + q('wbBlank').checked;
      function lock(on) {
        busy = on;
        box.querySelectorAll('button,select,input').forEach(b => { b.disabled = on; });
        q('wbClose').disabled = false;
        q('wbPdf').disabled = on || !pages;
        q('wbSend').disabled = on || !pages || delivered.has(selection('pages'));
        q('wbCards').disabled = on || delivered.has('cards');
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
      async function send(mode,items) {
        checkBoard();
        status('Ожидаем подтверждения доски. Если на доске открыто окно, закройте его.');
        if (!box.open) return;
        const key = selection(mode);
        if (!batches.has(key)) batches.set(key,crypto.randomUUID());
        const result = await client.send('add-task',{variant:mode,boardId,batch:batches.get(key),items});
        if (result !== 'ok') throw Error('Доска не приняла вариант. Проверьте свободные листы и подключение.');
        delivered.add(key);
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
      q('wbCards').onclick = () => run(async () => { checkBoard(); await send('cards',await taskPictures(variant.blocks,status)); });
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
  window.WorkBoardVariant = {connect};
})();
