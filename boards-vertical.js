/* Геометрия вертикальной доски. Служебный объект сохраняется и доходит
   до ученика тем же путём, что список слайдов презентации. */
const VERTICAL_LAYOUT = 'vertical-layout';
const VERTICAL_ROW_LIMIT = 100000;
const VERTICAL_COL_LIMIT = 1000;
const verticalLayouts = new WeakMap();
let verticalGapPreview = null;

function isBoardContent(obj){
  return !!obj && obj.type !== VERTICAL_LAYOUT && obj.type !== 'deck';
}

function verticalLayout(board = B){
  const objects = board?.objects;
  if (!Array.isArray(objects)) return null;
  let cached = verticalLayouts.get(objects);
  if (!cached || cached.length !== objects.length ||
      (cached.index >= 0 && objects[cached.index]?.type !== VERTICAL_LAYOUT)){
    cached = { length: objects.length, index: objects.findIndex(o => o?.type === VERTICAL_LAYOUT) };
    verticalLayouts.set(objects, cached);
  }
  return objects[cached.index] || null;
}

function verticalNewLayout(width, cols, rows, cell = 24){
  return {
    // Старый редактор уже исключает подложки из выделения и ластика.
    // Нулевая точка не растягивает область печати вокруг метаданных.
    id: VERTICAL_LAYOUT, type: VERTICAL_LAYOUT, bgOf: VERTICAL_LAYOUT, points: [{ x: 0, y: 0 }],
    first: 0, last: width - 1, gap: 0, cols, rows, cell, order: 'v',
  };
}

function verticalPaper(layout){
  return {
    cols: clamp(Math.round(Number(layout.cols) || 76), 2, 112),
    rows: clamp(Math.round(Number(layout.rows) || 54), 2, 112),
    cell: Math.max(12, Math.min(64, Number(layout.cell) || 24)),
  };
}

function verticalAdoptPaper(){
  const layout = verticalLayout();
  if (!layout) return;
  const { cols, rows, cell } = verticalPaper(layout);
  B.sheetCols = cols; B.sheetRows = rows; B.cellSize = cell;
  B.pageOrder = layout.order === 'h' ? 'h' : 'v';
}

function boardSheetLimits(board = B){
  const layout = verticalLayout(board);
  if (!layout) return { first: 0, last: SHEET_COLS - 1, top: 0, bottom: SHEET_ROWS - 1 };
  const first = clamp(Math.trunc(Number(layout.first) || 0), -VERTICAL_COL_LIMIT, VERTICAL_COL_LIMIT);
  const last = clamp(Math.trunc(Number(layout.last) || 0), first, VERTICAL_COL_LIMIT);
  return { first, last, top: -VERTICAL_ROW_LIMIT, bottom: VERTICAL_ROW_LIMIT };
}

function verticalEdges(bounds = boardSheetLimits()){
  return { left: bounds.first * sheetWpx(), right: (bounds.last + 1) * sheetWpx() };
}

function verticalClampCamera(){
  const { left, right } = verticalEdges();
  const viewW = cssW / cam.zoom;
  cam.x = viewW >= right - left ? (left + right - viewW) / 2 : clamp(cam.x, left, right - viewW);
  const limit = VERTICAL_ROW_LIMIT * sheetHpx();
  cam.y = clamp(cam.y, -limit, limit + sheetHpx() - cssH / cam.zoom);
}

function verticalFit(all, row, col){
  if (!verticalLayout() || guidedView) return;
  const { left, right } = verticalEdges();
  const view = visibleBoardRect();
  const wholeWidth = right - left;
  const w = all ? wholeWidth : sheetWpx(), h = sheetHpx();
  const availableW = view.w * cam.zoom, availableH = view.h * cam.zoom;
  const x = all ? (left + right) / 2 : (col + 0.5) * w;
  const y = row == null ? view.y + view.h / 2 : (row + 0.5) * h;
  const zoom = Math.min(Math.max(1, availableW - 24) / w,
    all ? ZOOM_MAX : Math.max(1, availableH - 24) / h);
  const screenX = (view.x - cam.x + view.w / 2) * cam.zoom;
  const screenY = (view.y - cam.y + view.h / 2) * cam.zoom;
  setZoom(Math.max(verticalZoomMin(), zoom), x, y, screenX, screenY);
}

function verticalCanManage(){
  return !!verticalLayout() && boardActive && boardAccess === 'full' &&
    !window.__boardViewer && !boardsStorageLocked;
}

function verticalFitsBetween(left, right){
  return B.objects.every(o => {
    if (!isBoardContent(o)) return true;
    const box = objectBBoxRef(o);
    return box.minX >= left - 0.01 && box.maxX <= right + 0.01;
  });
}

function verticalApply(patch){
  const layout = verticalLayout();
  if (!verticalCanManage() || Object.keys(patch).every(key => layout[key] === patch[key])) return false;
  pushUndo({ ids: [layout.id] });
  const i = B.objects.indexOf(layout);
  B.objects[i] = { ...layout, ...patch };
  verticalAdoptPaper();
  clampCam(); updateSettingsUI(); updateZoomLabel();
  saveDB(); scheduleRedraw(); rememberViewIfMoved();
  return true;
}

function verticalChangeWidth(side, delta){
  if (!verticalCanManage()) return;
  const { first, last } = boardSheetLimits();
  const next = { first, last };
  if (side === 'left') next.first -= delta;
  else next.last += delta;
  const { left, right } = verticalEdges(next);
  const note = document.getElementById('vbWidthNote');
  if (right <= left || Math.abs(next.first) > VERTICAL_COL_LIMIT || Math.abs(next.last) > VERTICAL_COL_LIMIT){
    note.textContent = 'Для доски нужен хотя бы один лист по ширине.';
    return;
  }
  if (delta < 0 && !verticalFitsBetween(left, right)){
    note.textContent = 'Перенесите объекты с крайнего столбца, чтобы убрать его.';
    return;
  }
  note.textContent = '';
  verticalApply(next);
}

function verticalChangePaper(patch){
  if (!verticalCanManage()) return;
  const layout = verticalLayout();
  const { cols, cell } = verticalPaper({ ...layout, ...patch });
  const { first, last } = boardSheetLimits();
  if (!verticalFitsBetween(first * cols * cell, (last + 1) * cols * cell)){
    document.getElementById('vbWidthNote').textContent = 'Сначала освободите место у бокового края.';
    return;
  }
  document.getElementById('vbWidthNote').textContent = '';
  verticalApply(patch);
}

function verticalGap(layout){
  const preview = verticalGapPreview?.board === B ? verticalGapPreview.gap : layout?.gap;
  return clamp(Number(preview) || 0, 0, 24);
}

function verticalUpdateControls(){
  const layout = verticalLayout();
  document.getElementById('vbControls').hidden = !layout;
  document.getElementById('vbOrdinaryNote').hidden = !!layout;
  if (!layout) return;
  const { first, last } = boardSheetLimits();
  document.getElementById('vbWidth').textContent = String(last - first + 1);
  document.getElementById('vbGap').value = verticalGap(layout);
  document.getElementById('vbGapValue').value = verticalGap(layout);
  const canEdit = verticalCanManage();
  document.querySelectorAll('[data-vb-edit]').forEach(el => { el.disabled = !canEdit; });
  document.getElementById('vbRemoveLeft').disabled = !canEdit || last === first;
  document.getElementById('vbRemoveRight').disabled = !canEdit || last === first;
}

function bindVerticalControls(){
  const byId = id => document.getElementById(id);
  const dialog = byId('vbCreateDialog');
  byId('blBoardType').addEventListener('click', () => dialog.showModal());
  const type = byId('vbCreateType');
  type.addEventListener('change', () => { byId('vbCreateFields').hidden = type.value !== 'vertical'; });
  byId('vbCreateForm').addEventListener('submit', event => {
    event.preventDefault();
    dialog.close();
    if (type.value === 'ordinary') createBoard();
    else {
      const portrait = byId('vbCreateOrientation').value === 'portrait';
      createBoard(verticalNewLayout(Number(byId('vbCreateWidth').value), portrait ? 54 : 76, portrait ? 76 : 54));
    }
  });
  byId('vbCreateCancel').addEventListener('click', () => dialog.close());
  for (const [id, side, delta] of [
    ['vbAddLeft', 'left', 1], ['vbAddRight', 'right', 1],
    ['vbRemoveLeft', 'left', -1], ['vbRemoveRight', 'right', -1],
  ]) byId(id).addEventListener('click', () => verticalChangeWidth(side, delta));
  byId('vbGap').addEventListener('input', event => {
    if (!verticalCanManage()) return;
    const gap = Number(event.target.value);
    verticalGapPreview = { board: B, gap };
    byId('vbGapValue').value = gap;
    scheduleRedraw();
  });
  byId('vbGap').addEventListener('change', () => {
    const preview = verticalGapPreview;
    verticalGapPreview = null;
    if (preview?.board === B) verticalApply({ gap: preview.gap });
  });
  byId('vbFit').addEventListener('click', () => verticalFit(true));
  byId('vbFitSheet').addEventListener('click', () => {
    const center = viewportCenterWorld();
    verticalGoToSheet(-Math.floor(center.y / sheetHpx()), Math.floor(center.x / sheetWpx()));
  });
  byId('vbHome').addEventListener('click', () => verticalGoToSheet(0, 0));
  byId('vbGoForm').addEventListener('submit', event => {
    event.preventDefault();
    verticalGoToSheet(Number(byId('vbSheetRow').value), Number(byId('vbSheetCol').value));
  });
}

function verticalGoToSheet(row, col){
  if (!verticalLayout() || !Number.isInteger(row) || !Number.isInteger(col)) return;
  const limits = boardSheetLimits();
  verticalFit(false, clamp(-row, limits.top, limits.bottom), clamp(col, limits.first, limits.last));
}

function verticalZoomMin(){
  if (!verticalLayout()) return ZOOM_MIN;
  const { left, right } = verticalEdges();
  return Math.min(ZOOM_MIN, Math.max(1, cssW - 24) / (right - left));
}

function verticalDrawingPoint(point){
  if (!verticalLayout()) return point;
  const { left, right } = verticalEdges();
  return { ...point, x: clamp(point.x, left, right) };
}

function verticalMoveObjects(objects, fit){
  if (!verticalLayout() || !objects.length) return;
  const { left, right } = verticalEdges();
  const bounds = objectGroupBounds(objects);
  const width = bounds.maxX - bounds.minX;
  if (width > right - left && fit){
    const scale = (right - left) / width;
    objects.forEach(o => scaleBoardObject(o, scale, bounds.minX, bounds.minY));
  }
  const fitted = objectGroupBounds(objects);
  const dx = fitted.minX < left ? left - fitted.minX : Math.min(0, right - fitted.maxX);
  if (dx) objects.forEach(o => moveBoardObject(o, dx, 0));
}

function objectGroupBounds(objects){
  const area = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const o of objects){
    const b = objectBBoxRef(o);
    area.minX = Math.min(area.minX, b.minX);
    area.minY = Math.min(area.minY, b.minY);
    area.maxX = Math.max(area.maxX, b.maxX);
    area.maxY = Math.max(area.maxY, b.maxY);
  }
  return area;
}

function moveBoardObject(object, dx, dy){
  const move = p => ({ ...p, x: p.x + dx, y: p.y + dy });
  object.points = (object.points || []).map(move);
  if (object.ctrl) object.ctrl = move(object.ctrl);
}

function verticalFitTaskRect(rect){
  const { left, right } = verticalEdges();
  const scale = Math.min(1, (right - left) / rect.w);
  const w = rect.w * scale, h = rect.h * scale;
  return { x: clamp(rect.x, left, right - w), y: rect.y, w, h };
}

function verticalContentSheets(boxes){
  const out = new Map(), sw = sheetWpx(), sh = sheetHpx();
  const { first, last, top, bottom } = boardSheetLimits();
  for (const b of boxes){
    const from = Math.max(first, Math.floor(b.minX / sw)), to = Math.min(last, Math.ceil(b.maxX / sw) - 1);
    const start = Math.max(top, Math.floor(b.minY / sh)), end = Math.min(bottom, Math.ceil(b.maxY / sh) - 1);
    for (let row = start; row <= end; row++){
      for (let col = from; col <= to; col++) out.set(col + '/' + row, { col, row });
    }
  }
  return [...out.values()].sort(B.pageOrder === 'v'
    ? (a, b) => a.col - b.col || a.row - b.row
    : (a, b) => a.row - b.row || a.col - b.col);
}

function verticalWideChoice(width){
  if (!verticalLayout()) return null;
  const { left, right } = verticalEdges();
  if (width <= right - left + 0.01) return null;
  const dialog = document.getElementById('vbWideDialog');
  if (dialog.open) return Promise.resolve(false);
  const target = B, limits = boardSheetLimits(), sw = sheetWpx();
  const columns = Math.ceil((width - right + left) / sw);
  document.getElementById('vbWideExtend').disabled =
    !verticalCanManage() || limits.last + columns > VERTICAL_COL_LIMIT;
  dialog.returnValue = 'cancel';
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      if (target !== B || !boardActive || !mayDraw() || boardsStorageLocked){
        resolve(false);
        return;
      }
      if (dialog.returnValue === 'widen'){
        const current = boardSheetLimits(), edge = verticalEdges(current);
        const extra = Math.max(0, Math.ceil((width - edge.right + edge.left) / sheetWpx()));
        resolve(!extra || verticalCanManage() && current.last + extra <= VERTICAL_COL_LIMIT &&
          verticalApply({ last: current.last + extra }));
      } else resolve(dialog.returnValue === 'fit');
    }, { once: true });
  });
}
