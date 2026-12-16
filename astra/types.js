/* На листе остаются обычные карточки тренажёров. Разметка и проверка ответа
   принадлежат странице задания, модель выбирает только номера. */
(() => {
  'use strict';
  const ZOOM = 2, TOP = 52, MARGIN = 20, GAP = 14;
  const WIDTHS = [392, 448, 516, 584, 648, 720];
  const require = (ok, message) => { if (!ok) throw Error(message); };
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);

  // Пример на экране при 200% занимает вдвое больше пикселей, чем единиц
  // доски. Плотность исходного PNG и devicePixelRatio в это отношение не входят.
  async function reference(el, info) {
    require(cam.zoom === ZOOM, 'Для измерения задания установите масштаб доски 200%.');
    const shot = await captureTrainerNode(el, info, { width: el.offsetWidth, scale: 2 });
    const {w, h} = shot.css;
    const scale = rememberedTaskScale() || scaleForNewStack(shot.css);
    return {zoom: ZOOM, css: {w,h}, scale, screenWidth:w*scale*ZOOM, screenHeight:h*scale*ZOOM,
      pixelRatio:devicePixelRatio, rasterScale:2, viewport:{width:cssW, height:cssH}};
  }

  // Поля ответа и фигуры измеряются после загрузки шрифтов и изображений.
  async function settled(el) {
    const images = [...el.querySelectorAll('img')].filter(e => e.getClientRects().length);
    el.getBoundingClientRect();
    await Promise.all([el.ownerDocument.fonts.ready, ...images.map(img => img.decode())]);
    require(images.every(img => img.naturalWidth), 'Не загрузился рисунок задания.');
  }

  function readable(root) {
    const box = root.getBoundingClientRect();
    if (root.scrollWidth > root.clientWidth + 1) return false;
    for (const e of root.querySelectorAll('.prompt,.mcq-btn,.expr-display,.katex-html,.numline-wrap,svg,img,input,.check-btn')) {
      // KaTeX намеренно обрезает большой SVG корня своим внутренним окном.
      if (e.matches('svg') && e.closest('.katex')) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.left < box.left-1 || r.right > box.right+1 || r.top < box.top-1 || r.bottom > box.bottom+1) return false;
      if (e.scrollWidth > e.clientWidth+1 && e.clientWidth && !e.closest('.katex')) return false;
    }
    return true;
  }

  function checkedHot(info, hot) {
    if (!hot) return false;
    const fields = info.kind === 'choice' ? hot.opts : [...hot.fields,hot.check];
    return fields.length === (info.kind === 'choice' ? info.n : info.fields.length+1) &&
      fields.every((f,i) => f && f.x >= 0 && f.y >= 0 && f.w>0 && f.h*hot.h>=28 &&
        f.x+f.w<=1.001 && f.y+f.h<=1.001 && fields.slice(0,i).every(g =>
          f.x+f.w<=g.x+.001 || g.x+g.w<=f.x+.001 || f.y+f.h<=g.y+.001 || g.y+g.h<=f.y+.001));
  }

  // Штатные ширина и высота узла на экране тренажёра меняются с анимацией.
  // Соседняя копия сохраняет те же стили без задержки и не меняет сам тренажёр.
  function copyPanel(el, label, source) {
    const panel = el.cloneNode(true);
    panel.style.cssText = 'display:block!important;position:absolute;left:0;top:0;transition:none!important;animation:none!important;max-width:none!important;min-width:0!important;height:auto!important;max-height:none!important;min-height:0!important;flex:none!important';
    panel.querySelectorAll('.tc-cur,.source-note,.fipi-source,.explain,#mainPanel,.card-btn-row,.answer-msg').forEach(e => e.remove());
    const caption = el.ownerDocument.createElement('div');
    caption.style.cssText = 'font:650 15px/1.35 var(--font-ui);margin:0 40px 10px 0;color:var(--mathh-accent-text,var(--ink))';
    caption.textContent = label;
    const note = el.ownerDocument.createElement('span');
    note.style.cssText = 'font-weight:500;font-size:14px;color:var(--muted-3)';
    note.textContent = '   ·   ' + source;
    caption.append(note);
    panel.prepend(caption);
    el.after(panel);
    // Вне документа у SVG нет переменных темы. Без готовых цветов при
    // переносе на доску от графика или диаграммы остаются только буквы.
    for (const e of panel.querySelectorAll('svg [stroke],svg [fill],svg text')) {
      if (e.closest('.katex')) continue;
      const style = el.ownerDocument.defaultView.getComputedStyle(e);
      for (const key of ['stroke','fill','font-family']) {
        const value = e.getAttribute(key);
        if (!value?.includes('var(')) continue;
        // Тонкая сетка на графике задаёт сами оси координат.
        const normalized = value==='var(--grid)' ? 'rgb(135,135,135)' : style.getPropertyValue(key);
        e.setAttribute(key,normalized);
      }
    }
    return panel;
  }

  function explanation(html) {
    // В KaTeX рядом с видимой записью находятся ещё два представления
    // формулы. В ключе оставляем только исходный TeX.
    const element = document.createElement('template');
    element.innerHTML = html || '';
    const root = element.content;
    for (const e of root.querySelectorAll('.katex')) {
      const tex = e.querySelector('annotation')?.textContent;
      if (tex) e.replaceWith('$'+tex+'$');
    }
    for (const e of [...root.querySelectorAll('.frac,.vf')].reverse()) {
      const [a,b] = e.children;
      if (a && b) e.replaceWith('$\\frac{'+a.textContent+'}{'+b.textContent+'}$');
    }
    for (const e of root.querySelectorAll('div,br,p')) e.after('\n');
    return root.textContent.replace(/\n+/g,'\n').trim();
  }

  async function sample(win, tid, unit, index, measurements) {
    const nav = win.__trainerCatalog;
    const pos = Math.floor(Math.random() * unit.fipi.length);
    const opened = await nav.openAt(unit.id, pos);
    const current = nav.current(), task = win.tsGetState().curTask;
    const code = unit.fipi[pos] || null;
    require(opened?.ok && current?.proto === unit.id && current.fipi === code && task?.prompt &&
      (task.fipi || null) === code, 'Каталог и открытое задание различаются. Тип ' + unit.id);
    const nodes = collectTrainerCaptureNodes(win.document,tid);
    let panel;
    try {
      const el = nodes[0]?.el;
      const info = trainerTaskInfo(win,tid,el);
      require(info && (info.kind === 'fields' || info.kind === 'choice'), 'Нет поля или вариантов для ' + unit.id);
      if (!measurements.reference) {
        await settled(el);
        measurements.reference = await reference(el,info);
      }
      const label = 'Тип ' + (/^[A-Z]\d+$/.test(unit.id) ? unit.id : index+1);
      const source = code ? 'ФИПИ ' + code + (task.unchecked ? ' · ответ не сверен' : '') : 'Генератор Mathh';
      panel = copyPanel(el,label,source);
      await settled(panel);
      const gen = trainerGenInfo(win,tid,tid+'.html',panel);
      require(gen?.snap && current.proto===nav.current()?.proto, 'Не удалось сохранить экземпляр ' + unit.id);
      const heights = {};
      for (const width of WIDTHS) {
        panel.style.setProperty('width',width+'px','important');
        const hot = prepareTaskClone(panel,info);
        if (!readable(panel)) continue;
        // На некоторых страницах поле вне условия. Снимок штатно достраивает
        // строку ответа и кнопку под условием. Проверим размеры ещё раз по PNG.
        heights[width] = Math.ceil(hot.h) + (info.kind==='fields' && !hot.fields.length ? 74 : 0);
      }
      require(Object.keys(heights).length, 'Не удаётся разместить условие без обрезки. Тип ' + unit.id);
      const answer = info.kind === 'choice' ? String(info.correct+1) : info.fields.map(f=>f.value).join('; ');
      const html = panel.innerHTML;
      if (gen.html) gen.html = html;
      return {type:unit.id, title:unit.title, label, source, answer, solution:explanation(task.explain),
        heights, html, info, gen, tkey:trainerTaskKey(win,tid,gen)};
    } finally {
      panel?.remove();
      nodes.forEach(o => o.restore?.());
    }
  }

  // Для заданной ширины и масштаба заполняем столбцы по порядку каталога.
  // Затем уменьшаем высоту самого длинного столбца без изменения порядка.
  function columns(items, count, limit, gap) {
    const groups = [[]];
    let h = 0;
    for (const item of items) {
      if (h+item.h > limit) {
        if (groups.length>=count || item.h>limit) return null;
        groups.push([]); h=0;
      }
      groups.at(-1).push(item);
      h += item.h+gap;
    }
    return groups;
  }

  function layout(records, sheet, width, count, target) {
    const roomW = sheet.width-2*MARGIN, roomH = sheet.height-TOP-MARGIN;
    const maxScale = Math.min((roomW-(count-1)*GAP)/count/width, target);
    const minScale = .48;
    if (maxScale < minScale) return null;
    const all = records.map((r,i) => ({i,h:r.heights[width]})).filter(r=>!!r.h);
    const fit = (items,scale,limit=roomH) => columns(items,count,limit/scale,GAP/scale);
    // Даже при нехватке места на нестандартном листе сравниваем все ширины
    // и число столбцов, а не теряем хвост списка при первом переносе.
    const kept = all.slice();
    while (kept.length && !fit(kept,minScale)) {
      const largest = kept.reduce((a,b) => a.h>b.h ? a:b);
      kept.splice(kept.indexOf(largest),1);
    }
    if (!kept.length) return null;
    let lo = minScale, hi = maxScale;
    for (let i=0;i<14;i++) {
      const mid = (lo+hi)/2;
      if (fit(kept,mid)) lo=mid; else hi=mid;
    }
    const scale = Math.floor(lo*1000)/1000;
    lo = 0; hi = roomH;
    for (let i=0;i<14;i++) {
      const mid = (lo+hi)/2;
      if (fit(kept,scale,mid)) hi=mid; else lo=mid;
    }
    const groups = fit(kept,scale,hi);
    const used = groups.length;
    const area = sum(kept.map(x=>x.h * width * scale * scale)) / (roomW*roomH);
    const ratio = used*width*scale/roomW;
    // Ограничиваем кегль. На листах с малым числом типов оставляем место
    // для решения, не растягиваем график или условие на всю страницу.
    const score = kept.length*1000 + scale*100 + Math.min(area,.72)*20 +
      Math.min(ratio,.95)*5 - Math.abs(width-552)/100 - (width*scale*ZOOM>850 ? 3 : 0);
    return {width, count:used, placed:kept.length, scale, area, score, groups};
  }

  function best(records, sheet, target, widths, log) {
    let pick;
    for (const width of widths) {
      let top;
      for(let n=1; n<=Math.min(records.length, Math.floor(sheet.width/(width*.48))); n++) {
        const plan = layout(records,sheet,width,n,target);
        if (plan && (!top || top.score < plan.score)) top=plan;
      }
      if (!top) continue;
      const {groups,score,...stats} = top;
      log.push(stats);
      if (!pick || pick.score<score) pick=top;
    }
    require(pick,'На листе недостаточно места для читаемого задания.');
    return pick;
  }

  async function render(win, entry, width) {
    const el = win.document.getElementById('questionPanel');
    const shot = await captureTrainerNode(el,entry.info,{html:entry.html,width,scale:2});
    const {css,card,hot,dataUrl:src} = shot;
    require(checkedHot(entry.info,hot) && css.w===width,'Проверьте поля и варианты ответа. Тип ' + entry.type);
    const img = new Image();
    img.src = src;
    await img.decode();
    require(img.naturalWidth===css.w*2 && img.naturalHeight===css.h*2,'Неверный размер снимка.');
    entry.heights[width] = css.h;
    entry.object = {id:uid(), type:'image', src, natW:img.naturalWidth, natH:img.naturalHeight,
      locked:true, css:{...css,cw:width}, card, task:{v:1,...entry.info,hot}, gen:entry.gen,
      tkey:entry.tkey, addedAt:Date.now()};
  }

  async function section(number, sheet, progress) {
    const tid = 'oge'+number;
    progress('ОГЭ №'+number+' · проверяю типы и измеряю карточки');
    const frame = await genFrameFor(tid+'.html',820,'astra-types');
    frame.inert = true;
    frame.setAttribute('data-html2canvas-ignore','true');
    frame.setAttribute('data-ts-nomirror','');
    const win = frame.contentWindow;
    // В своём невидимом кадре измеряем естественную высоту. Анимация
    // между двумя заданиями не должна попадать в эталонный снимок.
    if (!win.document.getElementById('astraNaturalSize')) {
      const css = win.document.createElement('style');
      css.id = 'astraNaturalSize';
      css.textContent = '.panel,.sheet{height:auto!important;transition:none!important}';
      win.document.head.append(css);
    }
    applyTrainerTaskTheme(win.document);
    const units = await win.__trainerCatalog.list();
    const available = units.map(u=>u.id);
    require(units.length && new Set(available).size===units.length,'Не удалось получить разные типы №'+number);
    const records = [], measurements = {sheet:{...sheet},gap:GAP,layouts:[],snapshots:[]};
    for (const [i,unit] of units.entries()) {
      records.push(await sample(win,tid,unit,i,measurements));
    }
    const target = Math.min(.65, Math.max(units.length<=14 ? .64 : .58, measurements.reference.scale));
    let plan = best(records,sheet,target,WIDTHS,measurements.layouts);
    progress('ОГЭ №'+number+' · готовлю '+plan.placed+' из '+units.length+' типов');
    for (const entry of records) {
      if (entry.heights[plan.width]) await render(win,entry,plan.width);
    }
    plan = best(records,sheet,target,[plan.width],measurements.snapshots);
    const items = [];
    // На свободном листе равномерно распределяем воздух между строками,
    // сохраняя место для рукописного решения под каждой короткой задачей.
    const rows = Math.max(...plan.groups.map(group=>group.length));
    const maxHeight = Math.max(...plan.groups.map(group=>sum(group.map(r=>r.h*plan.scale))));
    const rowGap = rows>1 ? Math.min(42, (sheet.height-TOP-MARGIN-maxHeight)/(rows-1)) : GAP;
    measurements.rowGap = rowGap;
    let x = MARGIN;
    for (const group of plan.groups) {
      let y = TOP;
      for (const {i} of group) {
        const {object,label,source,answer,solution,type,title} = records[i];
        object.w = object.css.w * plan.scale;
        object.h = object.css.h * plan.scale;
        object.gap = GAP;
        items.push({object,label,source,answer,solution,number,type,title,x,y});
        y += object.h + Math.max(GAP,rowGap);
      }
      x += plan.width*plan.scale + GAP;
    }
    const omitted = available.filter(type=>!items.some(item=>item.type===type)).map(type=>({
      type,reason:'Сравнены ширины и столбцы. Дополнительная карточка требует уменьшить текст или обрезать условие.'
    }));
    return {number,title:'ОГЭ №'+number+' · Типы заданий',items,available,omitted,measurements};
  }

  async function build(numbers, sheet, progress=()=>{}) {
    require(Array.isArray(numbers) && numbers.length && numbers.every(n=>Number.isInteger(n) && n>=6 && n<=14)
      && new Set(numbers).size===numbers.length,'Укажите разные номера ОГЭ с 6 по 14.');
    require(sheet?.width===sheetWpx() && sheet.height===sheetHpx(),'Размеры листа изменились.');
    const result=[];
    for (const n of numbers) result.push(await section(n,sheet,progress));
    return result;
  }

  window.AstraTypes = {build};
})();
