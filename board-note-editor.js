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
  let lastPen = '';
  function followTeacher() {
    let view, contact, finished;
    const clampNormally = window.clampCam;
    window.clampCam = () => {
      if (view) Object.assign(cam, view);
      else clampNormally();
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.isPrimary) { contact = e; finished = null; }
    }, true);
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === finished) e.stopImmediatePropagation();
      else if (contact?.pointerId === e.pointerId) contact = e;
    }, true);
    function release(e) {
      if (contact?.pointerId === e.pointerId) contact = null;
      if (finished === e.pointerId) { finished = null; e.stopImmediatePropagation(); }
    }
    canvas.addEventListener('pointerup', release, true);
    canvas.addEventListener('pointercancel', release, true);
    return (next) => {
      if (contact && view && (view.x !== next.x || view.y !== next.y || view.zoom !== next.zoom)) {
        // Заканчиваем жест в прежних координатах, пока обе доски ещё совпадают.
        const last = contact;
        canvas.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true, pointerId: last.pointerId, pointerType: last.pointerType,
          isPrimary: true, button: 0, buttons: 0, clientX: last.clientX, clientY: last.clientY
        }));
        finished = last.pointerId;
      }
      view = next;
      window.clampCam();
      updateZoomLabel();
      requestFrame();
    };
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
  function boot() {
    boardsStorageLocked = true;
    B = { id: 'temporary', name: 'Временные пометки', objects: [], imageLib: [], rev: 0 };
    DB.boards = [B];
    openBoardReady(B, B.id);
    const applyView = followTeacher();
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
    port.onmessage = ({ data }) => {
      if (Array.isArray(data.restore)) {
        B.objects = data.restore;
        B.rev++;
        previousRev = B.rev;
        B.objects.forEach((obj, order) => previous.set(obj.id, { signature: JSON.stringify(obj), order }));
        boardCacheReset('возврат к пометкам');
        scheduleRedraw();
      }
      if (data.view) applyView(data.view);
      if ('editable' in data) {
        editable = data.editable;
        if (!editable) {
          cancelDrafts();
          cancelTextEditor();
        }
        document.documentElement.classList.toggle('writing', editable);
        setBoardAccess(editable ? 'full' : 'view');
      }
    };
    port.postMessage({ ready: true });
  }
  addEventListener('message', function bind(e) {
    if (e.source !== parent || e.data !== 'mathh-note-editor' || !e.ports[0]) return;
    removeEventListener('message', bind);
    port = e.ports[0];
    boot();
  });
})();
