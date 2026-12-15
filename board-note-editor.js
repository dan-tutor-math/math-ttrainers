/* Этот скрипт запускается только в изолированном iframe временных записей.
   Движок и панель те же, что на доске; его документ не имеет доступа к данным сайта. */
(() => {
  'use strict';
  window.__hasCloudGate = true;
  window.__noBoardCache = true;
  for (const name of ['localStorage', 'sessionStorage']) {
    const values = new Map();
    Object.defineProperty(window, name, {
      value: {
        getItem: (k) => values.get(k) ?? null,
        setItem: (k, v) => values.set(k, String(v)),
        removeItem: (k) => values.delete(k),
        clear: () => values.clear()
      }
    });
  }
  Object.defineProperty(window, 'BroadcastChannel', { value: undefined });
  Object.defineProperty(window, 'indexedDB', { value: undefined });
  let port,
    editable = false,
    previousRev = -1;
  const previous = new Map();
  let lastPen = '', answerPointer = false;
  function updateAnswerPointer() {
    const allowed = editable && (tool === 'hand' || tool === 'select') &&
      !document.querySelector('.s3d.open, #imgModalBackdrop.open, #pdfModalBackdrop.open');
    if (allowed === answerPointer) return;
    answerPointer = allowed;
    port.postMessage({ answerPointer });
  }
  function bitmap(obj, order) {
    if (obj.type === 'image' && !getImg(obj.src)?.naturalWidth) return null;
    const b = objectBBox(obj);
    const pad = Math.max(12, (obj.width || 1) * 2);
    const x = b.minX - pad,
      y = b.minY - pad;
    const w = Math.max(2, b.maxX - x + pad),
      h = Math.max(2, b.maxY - y + pad);
    let scale = Math.min(2, 1024 / Math.max(w, h));
    const out = document.createElement('canvas');
    const originalCam = activeCam;
    try {
      // Размер одного сообщения ограничен даже для фотографии. Векторный оригинал
      // остаётся у автора для ластика, выделения и отмены.
      for (;;) {
        out.width = Math.max(1, Math.ceil(w * scale));
        out.height = Math.max(1, Math.ceil(h * scale));
        activeCam = { x, y, zoom: scale };
        renderObject(out.getContext('2d'), obj, activeCam);
        const src = out.toDataURL('image/png');
        if (src.length <= (obj === penStroke ? 8000 : 36000)) return { id: obj.id, order, x, y, w, h, src };
        scale *= 0.65;
      }
    } finally {
      activeCam = originalCam;
    }
  }
  function changes() {
    if (!editable || !port || !B) return;
    if (penStroke?.points.length > 1) {
      const current = penStroke.id + '/' + penStroke.points.length;
      if (lastPen !== current) {
        lastPen = current;
        port.postMessage({ preview: bitmap(penStroke, B.objects.length) });
      }
    }
    if (B.rev === previousRev) return;
    previousRev = B.rev;
    const ids = new Set(B.objects.map((o) => o.id));
    for (const id of previous.keys())
      if (!ids.has(id)) {
        previous.delete(id);
        port.postMessage({ mark: { id, remove: true } });
      }
    B.objects.forEach((obj, order) => {
      const signature = JSON.stringify(obj);
      const old = previous.get(obj.id);
      if (old?.signature === signature && old.order === order) return;
      const mark = bitmap(obj, order);
      if (!mark) {
        previousRev = -1;
        return;
      }
      previous.set(obj.id, { signature, order });
      port.postMessage({ mark, object: obj });
    });
  }
  async function boot() {
    boardsStorageLocked = true;
    B = { id: 'temporary', name: 'Временные пометки', objects: [], imageLib: [], rev: 0 };
    DB.boards = [B];
    // Обычный вход регистрирует запрос открытия. До этого доска ещё скрыта.
    await openBoard(B.id);
    if (!boardActive) throw Error('Доска пометок не открылась');
    // Даже при повторном рендере фон должен оставаться прозрачным: под ним
    // настоящая доска с живым письмом учителя.
    window.render = function (c, w, h, v, screen, rd = dpr) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.restore();
      renderBase(c, w, h, v, screen, rd, { noBg: true });
      if (screen) renderOverlay(c, v, rd);
    };
    setInterval(changes, 120);
    setInterval(updateAnswerPointer, 120);
    for (const event of ['click', 'keydown']) {
      document.addEventListener(event, () => queueMicrotask(updateAnswerPointer), true);
    }
    let firstMode = true;
    function applySettings(data) {
      if (Array.isArray(data.restore)) {
        B.objects = data.restore;
        B.rev++;
        previousRev = B.rev;
        B.objects.forEach((obj, order) => previous.set(obj.id, { signature: JSON.stringify(obj), order }));
        boardCacheReset('возврат к пометкам');
        scheduleRedraw();
      }
      if (data.view) {
        const { x, y, zoom } = data.view;
        const center = visibleCenterPx();
        window.boardsSetGuidedView({ x: x + center.x / zoom, y: y + center.y / zoom, zoom });
      }
      if (data.appearance) {
        const root = document.documentElement;
        const paper = data.appearance.paper;
        if (paper) root.dataset.boardPaper = paper;
        else delete root.dataset.boardPaper;
        if (/^#[0-9a-f]{6}$/i.test(paper || '')) {
          root.style.setProperty('--custom-sheet', paper);
          const light = window.MathhLinkedTheme?.paperMode(root) === 'light';
          root.style.setProperty('--custom-sheet-pencil', light ? 'var(--pencil-light)' : 'var(--pencil-dark)');
        }
        window.MathhLinkedTheme?.apply(document, data.appearance);
      }
      if ('editable' in data) {
        // Режим можно сменить сразу после штриха, до очередного опроса холста.
        if (!data.editable) changes();
        editable = data.editable;
        if (!editable) {
          cancelDrafts();
          cancelTextEditor();
        }
        document.documentElement.classList.toggle('writing', editable);
        setBoardAccess(editable ? 'full' : 'view');
        updateAnswerPointer();
        if (firstMode) {
          firstMode = false;
          const confirm = () => port.postMessage({ initialized: true });
          // Первое подтверждение нужно после применения режима и кадра с видимой панелью.
          // В режиме ответов кадр скрыт, а готовый редактор можно открыть переключателем.
          if (editable) requestAnimationFrame(() => requestAnimationFrame(confirm));
          else confirm();
        }
      }
    }
    port.onmessage = ({ data }) => {
      try { applySettings(data); }
      catch (error) {
        if (!firstMode) throw error;
        console.warn('Не удалось настроить редактор пометок', error);
        port.postMessage({ failed: true });
      }
    };
    port.postMessage({ ready: true });
  }
  addEventListener('message', function bind(e) {
    if (e.source !== parent || e.data !== 'mathh-note-editor' || !e.ports[0]) return;
    removeEventListener('message', bind);
    port = e.ports[0];
    // Сразу запрашиваем свежие файлы, не дожидаясь тайм-аута родительской страницы.
    boot().catch(error => {
      console.warn('Не удалось открыть редактор пометок', error);
      port.postMessage({ failed: true });
    });
  });
})();
