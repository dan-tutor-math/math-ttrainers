/* Сборка новых материалов из редактируемых объектов исходных досок. */
let boardConversion = null;
let conversionThumbs = null;
let conversionBoardObserver = null;
let conversionBoardResize = null;
const conversionVisibleSheets = new Map();

function conversionBoardAllowed(board){
  return board && !isTrashed(board) && (!board.cloudBoardId || board.cloudRole === 'owner');
}

function conversionEl(id){ return document.getElementById(id); }

function bindBoardConversion(){
  const el = conversionEl;
  el('vbToDeck').addEventListener('click', () => openBoardConversion([B], 'deck'));
  el('vbFromDeck').addEventListener('click', () => {
    deckMenuToggle('deckFileMenu', 'deckFileBtn', false);
    openBoardConversion([B], 'vertical');
  });
  el('blSelToDeck').addEventListener('click', () => {
    const ids = blSelectedIds('b:');
    openBoardConversion(ids.map(id => DB.boards.find(b => b.id === id)), 'deck');
  });
  el('vbConvertLayout').addEventListener('change', () => refreshConversionCandidates());
  for (const id of ['vbConvertConflict', 'vbCopyInk', 'vbCopySteps']){
    el(id).addEventListener('change', () => drawConversion());
  }
  el('vbConvertAll').addEventListener('click', () => chooseConversion(true));
  el('vbConvertNone').addEventListener('click', () => chooseConversion(false));
  el('vbConvertRange').addEventListener('click', () => {
    const state = boardConversion, total = state.candidates.length;
    const from = clamp(Math.trunc(el('vbRangeFrom').valueAsNumber) || 1, 1, total);
    const to = clamp(Math.trunc(el('vbRangeTo').valueAsNumber) || total, from, total);
    state.chosen = new Set(state.candidates.slice(from - 1, to).map(c => c.key));
    drawConversion();
  });
  el('vbBlankAdd').addEventListener('click', () => addBlankConversionSheet());
  el('vbConvertNext').addEventListener('click', () => setConversionBoardPreview(false));
  el('vbConvertBack').addEventListener('click', () => setConversionBoardPreview(true));
  for (const event of ['mathh:theme-profile', 'mathh-accent-change']){
    window.addEventListener(event, () => requestAnimationFrame(() => conversionVisibleSheets.forEach(paint => paint())));
  }
  el('vbConvertForm').addEventListener('submit', event => { event.preventDefault(); saveBoardConversion(); });
  el('vbConvertCancel').addEventListener('click', () => el('vbConvertDialog').close());
  el('vbConvertDialog').addEventListener('cancel', event => {
    if (boardConversion?.pending) event.preventDefault();
  });
  el('vbConvertDialog').addEventListener('close', () => {
    conversionThumbs?.disconnect();
    clearConversionBoard();
    boardConversion = null;
  });
}

async function openBoardConversion(sources, target){
  if (!sources.length || sources.some(b => !conversionBoardAllowed(b)) ||
      (boardActive && boardAccess !== 'full') || boardsStorageLocked || window.__boardViewer) return;
  const start = boardActive ? B : null, el = conversionEl;
  const dialog = el('vbConvertDialog');
  if (dialog.open) return;
  try {
    await ensureDeckModule();
    await Promise.all(sources.map(b => ensureBoardLoaded(b)));
  } catch (error){
    alert('Не удалось открыть выбранные материалы. Попробуйте ещё раз.');
    return;
  }
  if (dialog.open || start !== (boardActive ? B : null)) return;
  if (target === 'deck' && !sources.every(b => verticalLayout(b))){
    alert('Выберите вертикальные доски для сборки презентации.');
    return;
  }
  if (target === 'vertical' && !boardIsDeck(sources[0])) return;

  boardConversion = {
    sources, start, target, candidates: [], chosen: new Set(), blanks: [], pending: false,
    preview: true, byRow: false, previewBoxes: null,
    revisions: sources.map(b => b.rev),
  };
  el('vbConvertTitle').textContent = target === 'deck' ? 'Собрать презентацию' : 'Создать вертикальную доску';
  el('vbConvertName').value = sources.length === 1 ? sources[0].name || '' : 'Презентация';
  el('vbConvertBlank').hidden = sources.length !== 1;
  el('vbConvertLayout').value = 'tile';
  el('vbConvertConflict').value = 'check';
  el('vbCopyInk').checked = true;
  el('vbCopySteps').checked = false;
  el('vbCopyNotes').checked = false;
  el('vbCopySpace').checked = false;
  el('vbRangeFrom').value = 1;
  refreshConversionCandidates();
  document.querySelector('[aria-controls="bdSettingsPop"][aria-expanded="true"]')?.click();
  dialog.showModal();
}

function conversionSourceSheets(board, byRow, blanks){
  const { cols, rows, cell } = verticalPaper(verticalLayout(board));
  const size = { w: cols * cell, h: rows * cell };
  const limits = boardSheetLimits(board);
  const out = new Map(), prefix = boardConversion.sources.length > 1 ? board.name + ' · ' : '';
  function slot(col, row){
    const key = board.id + '/' + col + '/' + row;
    if (!out.has(key)){
      const rect = {
        x: col * size.w, y: row * size.h,
        w: size.w * (byRow ? limits.last - limits.first + 1 : 1), h: size.h,
      };
      const label = byRow ? 'Ряд ' + (-row) : 'Лист ' + col + ', ' + (-row);
      out.set(key, { key, source: board, col, row, rect, label, title: prefix + label,
        previewObjects: [], groups: new Set() });
    }
    return out.get(key);
  }

  const groups = new Map();
  const usedRows = new Set();
  for (const o of board.objects){
    if (!isBoardContent(o)) continue;
    const id = o.groupId || o.id;
    if (!groups.has(id)) groups.set(id, { objects: [], owner: null, bounds: null });
    const group = groups.get(id);
    group.objects.push(o);
    const b = objectBBoxRef(o);
    const first = byRow ? limits.first : clamp(Math.floor(b.minX / size.w), limits.first, limits.last);
    const last = byRow ? first : clamp(Math.ceil(b.maxX / size.w) - 1, first, limits.last);
    const top = clamp(Math.floor(b.minY / size.h), limits.top, limits.bottom);
    const bottom = clamp(Math.ceil(b.maxY / size.h) - 1, top, limits.bottom);
    for (let row = top; row <= bottom; row++){
      usedRows.add(row);
      for (let col = first; col <= last; col++){
        const item = slot(col, row);
        item.previewObjects.push(o);
        item.groups.add(group);
      }
    }
  }
  for (const group of groups.values()){
    const b = group.bounds = objectGroupBounds(group.objects);
    const col = byRow ? limits.first : clamp(Math.floor((b.minX + b.maxX) / 2 / size.w), limits.first, limits.last);
    const row = clamp(Math.floor((b.minY + b.maxY) / 2 / size.h), limits.top, limits.bottom);
    const owner = slot(col, row);
    owner.groups.add(group);
    group.owner = owner.key;
    usedRows.add(row);
  }
  blanks.forEach(({ col, row }) => { slot(byRow ? limits.first : col, row); usedRows.add(row); });
  if (!usedRows.size) usedRows.add(0);

  const actualRows = [...usedRows].sort((a, b) => a - b);
  for (let i = 1; i < actualRows.length; i++){
    // Длинную пустую полосу показываем одним промежутком с числом рядов.
    if (actualRows[i] - actualRows[i - 1] > 4) continue;
    for (let row = actualRows[i - 1] + 1; row < actualRows[i]; row++) usedRows.add(row);
  }
  for (const row of usedRows){
    for (let col = limits.first; col <= (byRow ? limits.first : limits.last); col++) slot(col, row);
  }
  return [...out.values()].sort(board.pageOrder === 'v' && !byRow
    ? (a, b) => a.col - b.col || a.row - b.row
    : (a, b) => a.row - b.row || a.col - b.col);
}

function selectedConversionSheets(state){
  const selected = state.candidates.filter(c => state.chosen.has(c.key))
    .map(c => ({ ...c, objects: [], crosses: false }));
  const byKey = new Map(selected.map(c => [c.key, c]));
  const assigned = new Set();
  for (const item of selected){
    for (const group of item.groups){
      if (assigned.has(group)) continue;
      assigned.add(group);
      // Сначала берём лист с центром группы. Если выбран только соседний,
      // уносим туда группу целиком и предупреждаем о пересечении.
      const owner = byKey.get(group.owner) || item;
      for (const object of group.objects) owner.objects.push(object);
      owner.crosses ||= conversionOutside(group.bounds, owner.rect);
    }
  }
  const layers = new Map(state.sources.map(b => [b, new Map(b.objects.map((o, i) => [o, i]))]));
  for (const item of selected){
    const order = layers.get(item.source);
    item.objects.sort((a, b) => order.get(a) - order.get(b));
  }
  return selected;
}

function conversionOutside(bounds, rect){
  const slack = 0.1;
  return bounds.minX < rect.x - slack || bounds.minY < rect.y - slack ||
    bounds.maxX > rect.x + rect.w + slack || bounds.maxY > rect.y + rect.h + slack;
}

function refreshConversionCandidates(){
  const state = boardConversion;
  if (!state) return;
  if (state.target === 'deck'){
    const byRow = conversionEl('vbConvertLayout').value === 'row';
    const rowKey = c => c.source.id + '/' + c.row;
    const selectedRows = new Set(state.candidates.filter(c => state.chosen.has(c.key)).map(rowKey));
    const previous = state.chosen;
    const changeLayout = state.byRow !== byRow;
    state.byRow = byRow;
    state.candidates = state.sources.flatMap(b => conversionSourceSheets(b, byRow, state.blanks));
    state.chosen = new Set(state.candidates.filter(c => changeLayout ? selectedRows.has(rowKey(c)) : previous.has(c.key))
      .map(c => c.key));
    state.previewBoxes = null;
  } else {
    state.candidates = deckSlides().map((slide, i) => {
      const title = slide.name || 'Слайд ' + (i + 1);
      const label = slide.hide ? title + ' · скрыт в показе' : title;
      return {
        key: slide.id, title, label, col: 0, row: i, rect: deckSlideRect(slide),
        objects: deckSlotObjects(slide), slide, source: state.sources[0],
      };
    });
  }
  conversionEl('vbRangeTo').value = Math.max(1, state.candidates.length);
  drawConversion();
}

function addBlankConversionSheet(){
  const state = boardConversion;
  const rowField = conversionEl('vbBlankRow'), colField = conversionEl('vbBlankCol');
  const limits = boardSheetLimits(state.sources[0]);
  const row = -rowField.valueAsNumber, col = state.byRow ? limits.first : colField.valueAsNumber;
  if (!Number.isInteger(row) || !Number.isInteger(col) ||
      row < limits.top || row > limits.bottom || col < limits.first || col > limits.last){
    conversionEl('vbConvertWarning').textContent = 'Укажите номер ряда и существующего столбца.';
    return;
  }
  state.blanks.push({ col, row });
  const candidates = conversionSourceSheets(state.sources[0], state.byRow, state.blanks);
  const byKey = new Map(candidates.map(c => [c.key, c]));
  const known = new Set(state.candidates.map(c => c.key));
  state.candidates = state.candidates.map(c => byKey.get(c.key)).filter(Boolean)
    .concat(candidates.filter(c => !known.has(c.key)));
  const next = candidates.find(c => c.row === row && c.col === col);
  state.chosen.add(next.key);
  conversionEl('vbRangeTo').value = state.candidates.length;
  state.previewBoxes = null;
  drawConversion();
}

function chooseConversion(on){
  const state = boardConversion;
  state.chosen = new Set(on ? state.candidates.map(c => c.key) : []);
  if (!state.preview) return drawConversion();
  state.previewBoxes.forEach((box, key) => { box.checked = state.chosen.has(key); });
  updateConversionStatus();
}

function setConversionBoardPreview(preview){
  const state = boardConversion;
  if (!state || state.pending) return;
  const board = conversionEl('vbBoardPreview');
  if (!preview) state.previewScroll = { top: board.scrollTop, left: board.scrollLeft };
  state.preview = preview;
  drawConversion();
  if (preview){
    if (state.previewScroll) board.scrollTo(state.previewScroll);
    requestAnimationFrame(() => conversionVisibleSheets.forEach(paint => paint()));
  }
  conversionEl(preview ? 'vbBoardPreview' : 'vbConvertName').focus({ preventScroll: true });
}

function conversionShowStage(state){
  const el = conversionEl, preview = state.preview, deck = state.target === 'deck';
  el('vbConvertDialog').classList.toggle('vb-convert-board', preview);
  el('vbConvertLayoutLabel').hidden = !preview || !deck || state.sources.every(b => {
    const limits = boardSheetLimits(b);
    return limits.first === limits.last;
  });
  el('vbConvertNameLabel').hidden = preview;
  el('vbConvertBoardOpts').hidden = preview || !deck;
  el('vbConvertDeckOpts').hidden = preview || deck;
  el('vbConvertRangeControls').hidden = preview;
  el('vbConvertList').hidden = preview;
  el('vbBoardPreview').hidden = !preview;
  el('vbBoardPreview').setAttribute('aria-label', deck ? 'Предпросмотр листов доски' : 'Предпросмотр слайдов');
  el('vbConvertBack').hidden = preview;
  el('vbConvertBack').textContent = deck ? 'К доске' : 'К слайдам';
  el('vbConvertNext').hidden = !preview;
  el('vbConvertSubmit').hidden = preview;
}

function clearConversionBoard(){
  conversionBoardObserver?.disconnect();
  conversionBoardResize?.disconnect();
  conversionVisibleSheets.clear();
  conversionEl('vbBoardPreview').replaceChildren();
}

function drawConversionBoard(state){
  const viewport = conversionEl('vbBoardPreview');
  const top = viewport.scrollTop, left = viewport.scrollLeft;
  clearConversionBoard();
  state.previewBoxes = new Map();
  const paintByNode = new Map();
  const bySource = new Map(state.sources.map(source => [source, []]));
  for (const candidate of state.candidates) bySource.get(candidate.source).push(candidate);
  for (const [source, candidates] of bySource){
    const block = document.createElement('section');
    block.className = 'vb-preview-source';
    if (state.sources.length > 1){
      const title = document.createElement('h3');
      title.textContent = source.name;
      block.append(title);
    }
    const grid = document.createElement('div');
    grid.className = 'vb-preview-sheets';
    if (state.target === 'vertical'){
      grid.classList.add('vb-preview-slides');
    } else {
      const bounds = boardSheetLimits(source);
      grid.style.setProperty('--vb-preview-columns', state.byRow ? 1 : bounds.last - bounds.first + 1);
      grid.style.setProperty('--vb-preview-gap', clamp(Number(verticalLayout(source).gap) / 2 || 0, 2, 12) + 'px');
    }
    let lastRow = null;
    candidates.sort((a, b) => a.row - b.row || a.col - b.col);
    for (const c of candidates){
      if (lastRow !== null && c.row > lastRow + 1){
        const gap = document.createElement('p'), emptyRows = c.row - lastRow - 1;
        gap.className = 'vb-preview-gap';
        gap.textContent = 'Между этими листами ' + emptyRows + ' ' + blPlural(emptyRows, 'пустой ряд', 'пустых ряда', 'пустых рядов');
        grid.append(gap);
      }
      lastRow = c.row;
      const sheet = document.createElement('label');
      sheet.className = 'vb-preview-sheet';
      sheet.style.aspectRatio = c.rect.w + ' / ' + c.rect.h;
      if (c.slide) sheet.style.setProperty('--vb-slide-ratio', c.rect.w / c.rect.h);
      sheet.dataset.row = c.row;
      sheet.dataset.col = c.col;
      const canvas = document.createElement('canvas'), mark = document.createElement('span');
      canvas.width = canvas.height = 1;
      canvas.setAttribute('aria-hidden', 'true');
      mark.className = 'vb-preview-tick';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = state.chosen.has(c.key);
      box.setAttribute('aria-label', c.slide ? c.label : c.title);
      box.addEventListener('change', () => {
        if (box.checked) state.chosen.add(c.key);
        else state.chosen.delete(c.key);
        updateConversionStatus();
      });
      state.previewBoxes.set(c.key, box);
      const label = document.createElement('span');
      label.className = 'vb-preview-caption';
      label.textContent = c.label;
      mark.append(box, label);
      sheet.append(canvas, mark);
      grid.append(sheet);
      paintByNode.set(sheet, conversionBoardPainter(canvas, c));
    }
    block.append(grid);
    viewport.append(block);
  }
  viewport.scrollTop = top;
  viewport.scrollLeft = left;
  conversionBoardObserver = new IntersectionObserver(entries => {
    for (const entry of entries){
      const sheet = entry.target;
      if (!sheet.isConnected) continue;
      const paint = paintByNode.get(sheet);
      if (entry.isIntersecting){
        conversionVisibleSheets.set(sheet, paint);
        paint();
      } else {
        conversionVisibleSheets.delete(sheet);
        const canvas = sheet.firstElementChild;
        canvas.width = canvas.height = 1;
      }
    }
  }, { root: viewport, rootMargin: '120px' });
  paintByNode.forEach((_, sheet) => conversionBoardObserver.observe(sheet));
  conversionBoardResize = new ResizeObserver(() => conversionVisibleSheets.forEach(paint => paint()));
  conversionBoardResize.observe(viewport);
}

function conversionBoardPainter(canvas, candidate){
  const images = new Set();
  const rect = candidate.rect;
  function paint(){
    if (!canvas.isConnected || !canvas.clientWidth) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * density));
    const height = Math.max(1, Math.round(canvas.clientHeight * density));
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    const view = { x: rect.x, y: rect.y, zoom: Math.min(width / rect.w, height / rect.h), minLine: 1 };
    const slide = candidate.slide;
    const keep = activeCam, dark = slide && deckInkOnDark;
    activeCam = view;
    c.fillStyle = slide ? deckPaperColor(slide) : boardPaperColor();
    c.fillRect(0, 0, width, height);
    try {
      if (slide){
        deckInkOnDark = deckIsDarkBg(slide);
        deckDrawPaper(c, slide, view);
      } else drawConversionGrid(c, view, width, height, candidate.source, density);
      for (const object of conversionObjects(candidate)){
        if (object.type === 'image' && object.src){
          const image = getImg(object.src);
          if (!image.complete && !images.has(image)){
            images.add(image);
            image.decode().then(() => {
              if (conversionVisibleSheets.has(canvas.parentElement)) paint();
            }, () => {});
          }
          renderObject(c, { ...object }, view);
        } else renderObject(c, object, view);
      }
    } finally {
      activeCam = keep;
      if (slide) deckInkOnDark = dark;
    }
  }
  return paint;
}

function drawConversionGrid(c, view, width, height, source, density){
  const pattern = boardGridPattern(source);
  const { cell } = verticalPaper(verticalLayout(source));
  const step = cell * view.zoom * (pattern === 'big' ? 2 : 1);
  if (pattern === 'none' || step <= 4 * density) return;
  const color = source.gridColor ? resolveColor(source.gridColor) : themeVar('--board-grid') || themeVar('--grid');
  const origin = worldToScreen({ x: 0, y: 0 });
  c.save();
  c.globalAlpha = .55;
  if (pattern === 'dots') drawBoardDots(c, color, step, origin, width, height);
  else {
    c.strokeStyle = color;
    c.lineWidth = density;
    c.beginPath();
    if (pattern !== 'lines'){
      for (let x = (origin.x % step + step) % step; x <= width; x += step){
        c.moveTo(x, 0); c.lineTo(x, height);
      }
    }
    for (let y = (origin.y % step + step) % step; y <= height; y += step){
      c.moveTo(0, y); c.lineTo(width, y);
    }
    c.stroke();
  }
  c.restore();
}

function conversionObjects(candidate){
  if (!candidate.slide) return candidate.objects || candidate.previewObjects;
  const withInk = conversionEl('vbCopyInk').checked;
  const step = conversionEl('vbCopySteps').checked ? Infinity : deckAnimCur(candidate.slide);
  return candidate.objects.filter(o => (o.bgOf || withInk || o.lay === 'base' || o.lay == null) && !(o.step > step));
}

function conversionThumbnail(el, candidate){
  const fit = candidate.crosses && conversionEl('vbConvertConflict').value !== 'check';
  const paper = fit ? conversionRect(candidate) : candidate.rect;
  const ctx = el.getContext('2d');
  const k = Math.min(el.width / paper.w, el.height / paper.h);
  const view = { x: paper.x - (el.width / k - paper.w) / 2, y: paper.y - (el.height / k - paper.h) / 2, zoom: k };
  const keep = activeCam;
  activeCam = view;
  ctx.clearRect(0, 0, el.width, el.height);
  ctx.fillStyle = candidate.slide?.bg?.f || boardPaperColor();
  ctx.fillRect(0, 0, el.width, el.height);
  try { conversionObjects(candidate).forEach(o => renderObject(ctx, o, view)); }
  finally { activeCam = keep; }
}

function updateConversionStatus(){
  const state = boardConversion, el = conversionEl;
  const count = state.chosen.size, total = state.candidates.length;
  const selected = state.target === 'deck' && !state.preview ? selectedConversionSheets(state) : [];
  const conflict = selected.some(c => c.crosses);
  const check = conflict && el('vbConvertConflict').value === 'check';
  const preconditions = state.revisions.every((rev, i) => state.sources[i].rev === rev);
  const joined = conflict && el('vbConvertConflict').value === 'join'
    ? joinConversionCandidates(selected).length : count;
  el('vbConvertCount').value = 'Выбрано ' + count + ' из ' + total + (count === joined ? '' : ' · слайдов ' + joined);
  el('vbConvertWarning').textContent = !preconditions ? 'Исходный материал изменился. Откройте предпросмотр заново.'
    : check ? 'Есть объекты на стыках. Выберите способ их размещения.'
    : !total ? 'Добавьте лист для будущего слайда.' : '';
  el('vbConvertNext').disabled = !count || !preconditions || state.pending;
  el('vbConvertSubmit').disabled = state.preview || !count || check || state.pending || !preconditions;
  el('vbConvertBack').disabled = state.pending || !!state.result;
  el('vbConvertCancel').disabled = state.pending;
  el('vbConvertAll').disabled = !total || state.pending;
  el('vbConvertNone').disabled = !count || state.pending;
  el('vbConvertRange').disabled = !total || state.pending;
}

function drawConversion(){
  const state = boardConversion;
  if (!state) return;
  conversionShowStage(state);
  conversionThumbs?.disconnect();
  if (state.preview){
    if (!state.previewBoxes) drawConversionBoard(state);
    else state.previewBoxes.forEach((box, key) => { box.checked = state.chosen.has(key); });
    updateConversionStatus();
    return;
  }
  const list = conversionEl('vbConvertList');
  list.replaceChildren();
  const selected = state.target === 'deck' ? new Map(selectedConversionSheets(state).map(c => [c.key, c])) : new Map();
  const items = state.candidates.map((source, index) => {
    const candidate = selected.get(source.key) || source;
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = document.createElement('input');
    const title = document.createElement('span');
    const thumb = document.createElement('canvas');
    thumb.width = 120; thumb.height = 78; thumb.setAttribute('aria-hidden', 'true');
    title.className = 'vb-candidate-text';
    title.textContent = candidate.title + (candidate.crosses ? ' · объект на стыке' :
      candidate.slide?.hide ? ' · скрыт в показе' : !(candidate.objects || candidate.previewObjects).length ? ' · пустой' : '');
    box.type = 'checkbox';
    box.checked = state.chosen.has(candidate.key);
    box.addEventListener('change', () => {
      if (box.checked) state.chosen.add(candidate.key);
      else state.chosen.delete(candidate.key);
      if (state.target === 'deck'){
        drawConversion();
        conversionEl('vbConvertList').children[index]?.querySelector('input')?.focus();
      } else updateConversionStatus();
    });
    label.append(box, thumb, title);
    li.append(label);
    for (const delta of [-1, 1]){
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'bl-btn';
      button.textContent = delta < 0 ? '↑' : '↓';
      button.setAttribute('aria-label', (delta < 0 ? 'Выше — ' : 'Ниже — ') + candidate.title);
      button.disabled = index + delta < 0 || index + delta >= state.candidates.length;
      button.addEventListener('click', () => {
        const neighbor = state.candidates[index + delta];
        state.candidates[index + delta] = candidate;
        state.candidates[index] = neighbor;
        drawConversion();
        conversionEl('vbConvertList').children[index + delta]?.querySelector('input')?.focus();
      });
      li.append(button);
    }
    list.append(li);
    return { thumb, candidate };
  });
  if (typeof IntersectionObserver === 'function'){
    const byThumb = new Map(items.map(item => [item.thumb, item.candidate]));
    conversionThumbs = new IntersectionObserver(entries => {
      for (const entry of entries){
        if (!entry.isIntersecting) continue;
        conversionThumbnail(entry.target, byThumb.get(entry.target));
        conversionThumbs?.unobserve(entry.target);
      }
    }, { root: list });
    items.forEach(item => conversionThumbs.observe(item.thumb));
  } else items.forEach(item => conversionThumbnail(item.thumb, item.candidate));
  updateConversionStatus();
}

function conversionRect(candidate){
  const b = candidate.objects.length ? objectGroupBounds(candidate.objects) : null;
  if (!b) return candidate.rect;
  const { x, y, w, h } = candidate.rect;
  const left = Math.min(x, b.minX), top = Math.min(y, b.minY);
  return { x: left, y: top, w: Math.max(x + w, b.maxX) - left, h: Math.max(y + h, b.maxY) - top };
}

function joinConversionCandidates(candidates){
  const list = candidates.map(c => ({ ...c, objects: c.objects.slice() }));
  for (let i = 0; i < list.length; i++){
    const a = list[i];
    for (let j = i + 1; j < list.length; ){
      const b = list[j];
      if (a.source === b.source && (a.crosses || b.crosses) &&
          (rectsOverlap(conversionRect(a), b.rect) || rectsOverlap(a.rect, conversionRect(b)))){
        const rect = rectUnion(a.rect, b.rect);
        a.rect = rect; a.crosses = true;
        a.objects.push(...b.objects);
        list.splice(j, 1);
        j = i + 1;
      } else j++;
    }
    const layers = new Map(a.source.objects.map((o, j) => [o, j]));
    a.objects.sort((x, y) => layers.get(x) - layers.get(y));
  }
  return list;
}

function rectsOverlap(a, b){
  return a.x < b.x + b.w - 0.1 && b.x < a.x + a.w - 0.1 &&
    a.y < b.y + b.h - 0.1 && b.y < a.y + a.h - 0.1;
}
function rectUnion(a, b){
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

function copyConversionObjects(objects, source, destination, idOf, toDeck){
  const scale = Math.min(destination.w / source.w, destination.h / source.h);
  const dx = destination.x + (destination.w - source.w * scale) / 2 - source.x;
  const dy = destination.y + (destination.h - source.h * scale) / 2 - source.y;
  return objects.map(o => {
    const copy = JSON.parse(JSON.stringify(o));
    copy.id = uid();
    delete copy.by;
    delete copy.stack;
    delete copy.bgOf;
    delete copy.lay;
    delete copy.step;
    if (toDeck) copy.lay = 'base';
    if (copy.groupId) copy.groupId = idOf(copy.groupId);
    if (copy.variantBatch) copy.variantBatch = idOf(copy.variantBatch);
    if (copy.variantGroup) copy.variantGroup = idOf(copy.variantGroup);
    if (copy.task) delete copy.task.st;
    if (copy.sol) copy.sol.open = false;
    scaleBoardObject(copy, scale, source.x, source.y);
    moveBoardObject(copy, dx, dy);
    return copy;
  });
}

function buildConvertedBoard(state, name){
  let candidates = state.target === 'deck' ? selectedConversionSheets(state)
    : state.candidates.filter(c => state.chosen.has(c.key));
  if (state.target === 'deck' && conversionEl('vbConvertConflict').value === 'join'){
    candidates = joinConversionCandidates(candidates);
  }
  const source = candidates[0].source, now = nowTs();
  const board = {
    id: uid(), name, folderId: source.folderId || null, createdAt: now, updatedAt: now,
    lastOpenedAt: null, cellSize: source.cellSize || 24, sheetCols: 76, sheetRows: 54,
    pageOrder: 'v', objects: [], recentColors: PALETTE.map(p => p.tok), colorUsage: {},
  };
  const ids = new Map();
  const idOf = id => {
    if (!ids.has(id)) ids.set(id, uid());
    return ids.get(id);
  };
  if (state.target === 'deck'){
    board.kind = 'deck';
    board.cellSize = verticalPaper(verticalLayout(source)).cell;
    const deck = deckNewObj(), step = DECK_SLOT_PITCH * board.cellSize;
    deck.slides = [];
    board.objects.push(deck);
    candidates.forEach((candidate, slot) => {
      const area = conversionRect(candidate);
      const slide = deckNewSlide(slot);
      const k = Math.min(1, DECK_MAX_CELLS * board.cellSize / Math.max(area.w, area.h));
      slide.w = Math.min(DECK_MAX_CELLS, Math.max(2, Math.ceil(area.w * k / board.cellSize)));
      slide.h = Math.min(DECK_MAX_CELLS, Math.max(2, Math.ceil(area.h * k / board.cellSize)));
      slide.name = candidate.title;
      slide.bg = conversionSlideBackground(candidate.source);
      deck.slides.push(slide);
      const target = { x: 0, y: slot * step, w: slide.w * board.cellSize, h: slide.h * board.cellSize };
      board.objects.push(...copyConversionObjects(candidate.objects, area, target, id => idOf(candidate.source.id + '/' + id), true));
    });
    board.view = { x: 0, y: 0, cx: deck.slides[0].w * board.cellSize / 2,
      cy: deck.slides[0].h * board.cellSize / 2, zoom: 1, at: Date.now() };
    return board;
  }
  const commonFormat = candidates.every(c => c.slide.w === candidates[0].slide.w && c.slide.h === candidates[0].slide.h);
  board.sheetCols = commonFormat ? candidates[0].slide.w : Math.max(...candidates.map(c => c.slide.w));
  board.sheetRows = commonFormat ? candidates[0].slide.h : Math.max(...candidates.map(c => c.slide.h));
  board.objects.push(verticalNewLayout(1, board.sheetCols, board.sheetRows, board.cellSize));
  const patternFor = slide => ({ grid: 'grid', dots: 'dots', thin: 'lines' })[slide.bg?.k] || 'none';
  const pattern = patternFor(candidates[0].slide);
  board.gridPattern = candidates.every(c => patternFor(c.slide) === pattern) ? pattern : 'none';
  const notes = [];
  const w = board.sheetCols * board.cellSize, h = board.sheetRows * board.cellSize;
  candidates.forEach((candidate, i) => {
    const y = i * h * (conversionEl('vbCopySpace').checked ? 2 : 1);
    const { rect, slide } = candidate;
    const target = { x: 0, y, w, h };
    const objects = conversionObjects(candidate);
    const frame = conversionFittedRect(rect, target);
    if (slide.bg?.k === 'fill' && slide.bg.f){
      board.objects.push({ id: uid(), type: 'box', geom: 'rect', w: frame.w, h: frame.h,
        points: [{ x: frame.x, y: frame.y }], fill: { c: slide.bg.f }, locked: true });
    }
    const copies = copyConversionObjects(objects, rect, target, idOf, false);
    board.objects.push(...copies);
    if (conversionEl('vbCopyNotes').checked && slide.notes) notes.push(candidate.title + '\n' + slide.notes);
  });
  if (notes.length) board.refPanel = Object.assign(defaultRefPanel(), { text: notes.join('\n\n'), mode: 'text' });
  return board;
}

function conversionFittedRect(source, target){
  const scale = Math.min(target.w / source.w, target.h / source.h);
  const w = source.w * scale, h = source.h * scale;
  return { x: target.x + (target.w - w) / 2, y: target.y + (target.h - h) / 2, w, h };
}

function conversionSlideBackground(source){
  switch (boardGridPattern(source)){
    case 'none': return { k: 'plain' };
    case 'lines': return { k: 'thin' };
    case 'dots': return { k: 'dots' };
    case 'big': return { k: 'grid', s: 2 };
    default: return { k: 'grid' };
  }
}

async function saveBoardConversion(){
  const state = boardConversion, el = conversionEl;
  if (!state || state.preview || state.pending || boardsStorageLocked || state.start !== (boardActive ? B : null)) return;
  updateConversionStatus();
  const name = el('vbConvertName').value.trim();
  if (el('vbConvertSubmit').disabled || !name) return;
  state.pending = true;
  updateConversionStatus();
  try {
    // При повторной попытке дописываем ту же копию по уже выделенному ID.
    if (!state.result){
      state.result = buildConvertedBoard(state, name);
      DB.boards.push(state.result);
      touchBoard(state.result);
    }
    cancelPendingSave();
    const saved = await idbSaveDB();
    if (!saved) throw Error('Запись новой доски не подтверждена.');
    el('vbConvertDialog').close();
    openBoard(state.result.id);
  } catch (error){
    state.pending = false;
    updateConversionStatus();
    el('vbConvertWarning').textContent = error.message || 'Не удалось сохранить. Повторите попытку.';
  }
}
