/* Временные записи в совместной сессии. Редактор ученика живёт отдельно,
   учитель показывает остальным только принятые изображения пометок. */
(() => {
  'use strict';
  const ts = window.TrainerSession;
  if (!ts?.clientId || !window.isSecureContext || !crypto.subtle || !crypto.randomUUID) return;
  const viewer = !!window.__boardViewer;
  const root = document.documentElement;
  const saved = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const personalPaper = saved('boards:paper') || root.dataset.boardPaper;
  const personalTaskTheme = saved('boards:paper:tasks') || root.dataset.taskTheme;
  const personalAccent = window.MathhAccent?.get();
  const personalMode = saved('theme');
  let followAppearance = true, appearanceKey = '', appearance = null;
  const event = 'board_notes_v1';
  const token = () => crypto.randomUUID();
  let context = '',
    scope = '',
    lease = '',
    writer = '',
    host = '';
  let lastControl = 0,
    lastAnnouncement = 0,
    serial = 0,
    lastCode = '';
  let editor,
    template,
    lastView = '',
    sequence = 0,
    previewUntil = 0,
    nextMarkAt = 0;
  let preview,
    renderLoop = 0;
  const boardScopes = new Map(),
    models = new Map(),
    devices = new Map();
  const cacheKey = (code) => 'tsBoardNotes:v1:' + code;
  const signing = { name: 'ECDSA', hash: 'SHA-256' };
  const curve = { name: 'ECDSA', namedCurve: 'P-256' };
  let identity,
    publicKey,
    approvedKey,
    lastHello = 0;
  const incarnation = token();
  let teacherPage = '', clearedScope = '';
  let visibleRevision = 0, receivedRevision = null, announcedRevision = null, pageRequestAt = 0;
  let receivedPage = null;
  const bytes = (data) =>
    new TextEncoder().encode(JSON.stringify([data.scope, data.lease, data.kind, data.seq, data.mark]));
  const encode = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const decode = (str) => Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0));
  async function hello() {
    if (!crypto.subtle) {
      message('Для пометок откройте урок по HTTPS.');
      return;
    }
    identity ??= crypto.subtle.generateKey(curve, false, ['sign', 'verify']);
    const keys = await identity;
    publicKey ??= encode(await crypto.subtle.exportKey('raw', keys.publicKey));
    send({ kind: 'hello', key: publicKey });
  }
  async function transmit(kind, mark, seq) {
    if (!identity) return;
    const data = { kind, mark, seq, scope, lease };
    data.proof = encode(await crypto.subtle.sign(signing, (await identity).privateKey, bytes(data)));
    if (lease === data.lease && scope === data.scope && writer === ts.clientId()) send(data);
  }
  const notice = document.createElement('span');
  notice.className = 'bd-note-status';
  notice.setAttribute('role', 'status');
  notice.style.cssText =
    'position:fixed;top:8px;right:12px;z-index:10;pointer-events:none;color:var(--ink);background:var(--paper,#fff);border-radius:8px;padding:4px 10px;font:13px system-ui;';
  notice.hidden = true;
  let writing = false, writeOnOpen = true;
  const mode = document.createElement('div');
  mode.id = 'bdNoteMode';
  mode.setAttribute('role', 'group');
  mode.setAttribute('aria-label', 'Режим работы на доске');
  mode.hidden = true;
  const answersMode = modeButton('Ответы', false);
  const notesMode = modeButton('Пометки', true);
  if (viewer) document.body.append(notice, mode);
  function modeButton(label, write) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => {
      if (!editor?.ready || writer !== ts.clientId()) return;
      writeOnOpen = write;
      setWriting(write);
    };
    mode.append(button);
    return button;
  }
  function setWriting(on) {
    writing = on;
    answersMode.setAttribute('aria-pressed', String(!on));
    notesMode.setAttribute('aria-pressed', String(on));
    if (editor) {
      editor.frame.hidden = !on;
      if (on) place();
      editor.port.postMessage({ editable: on });
    }
    updateAnswerAccess();
    updateSurface();
  }
  function updateAnswerAccess() {
    const through = writing && !!editor?.answerPointer;
    root.classList.toggle('bd-note-answer-hit', through);
    window.BoardSessionAnswers?.pause(writing && !through);
  }
  if (viewer) document.addEventListener('pointerdown', (ev) => {
    if (!writing || !editor?.answerPointer || ev.button !== 0 ||
        !ev.target.closest?.('#bdTaskLayer .bd-task-in:not([readonly])')) return;
    // input остаётся целью настоящего касания, поэтому браузер может открыть клавиатуру.
    writeOnOpen = false;
    setWriting(false);
  }, true);
  function message(text) {
    if (notice.textContent !== text) notice.textContent = text;
    notice.hidden = !text;
  }
  const sheets = new Map(),
    pending = new Map(),
    versions = new Map();
  const surface = document.createElement('div');
  surface.className = 'bd-temporary-marks';
  surface.style.cssText = 'position:fixed;overflow:hidden;pointer-events:none;z-index:2';
  document.body.append(surface);
  const scene = document.createElement('div');
  scene.style.cssText = 'position:absolute;inset:0;transform-origin:0 0';
  surface.append(scene);
  const boardId = () => (boardActive && B && B.kind !== 'deck' ? B.id : '');
  const send = (data) => ts.broadcastEvent(event, data);
  const markKey = (author, id) => author + '/' + id;
  let displaySync;
  const style = document.createElement('style');
  style.textContent = `
    .bd-temporary-marks[data-writing] [data-local-mark]{visibility:hidden;}
    html.bd-note-answer-hit #bdTaskLayer{z-index:9;}
    .ts-note-theme{display:flex;align-items:center;gap:8px;min-height:36px;font-size:12px;cursor:pointer;touch-action:manipulation;}
    .ts-note-theme[hidden]{display:none;}
    .ts-note-theme input{position:absolute;opacity:0;}
    .ts-note-theme-track{width:34px;height:20px;flex:none;border-radius:20px;background:var(--ts-bd,rgba(130,140,155,.45));position:relative;}
    .ts-note-theme-track::after{content:'';position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;}
    .ts-note-theme input:checked + .ts-note-theme-track{background:var(--ink,#2f6fed);}
    .ts-note-theme input:checked + .ts-note-theme-track::after{left:16px;}
    .ts-note-theme input:focus-visible + .ts-note-theme-track{outline:2px solid currentColor;outline-offset:2px;}
  `;
  document.head.append(style);
  function updateSurface() {
    const boardVisible = !!boardId() && (!viewer || (root.classList.contains('bd-viewer-on') &&
      (displaySync === undefined || displaySync === window.bdAnswerStageContext?.()?.sync)));
    if (editor) editor.frame.hidden = !boardVisible || !writing || writer !== ts.clientId();
    mode.hidden = !boardVisible || !editor?.ready || writer !== ts.clientId();
    surface.toggleAttribute('data-writing', !!editor && !editor.frame.hidden);
    surface.hidden = !boardVisible || !scene.childElementCount;
  }

  function marks() {
    if (!sheets.has(context)) sheets.set(context, new Map());
    return sheets.get(context);
  }
  function display(mark, key, transient = false) {
    const layer = marks();
    let node = transient ? preview : layer.get(key);
    if (mark.remove) {
      node?.remove();
      layer.delete(key);
      return;
    }
    if (!node) {
      node = new Image();
      node.alt = '';
      node.dataset.phase = transient ? 'preview' : 'confirmed';
      node.style.cssText = 'position:absolute;pointer-events:none;max-width:none';
      if (transient) preview = node;
      else layer.set(key, node);
      scene.append(node);
    }
    node.style.left = mark.x + 'px';
    node.style.top = mark.y + 'px';
    node.style.width = mark.w + 'px';
    node.style.height = mark.h + 'px';
    node.style.zIndex = mark.order;
    if (node.getAttribute('src') !== mark.src) node.src = mark.src;
    if (!transient) {
      node.note = mark;
      node.toggleAttribute('data-local-mark', viewer && key === markKey(ts.clientId(), mark.id) &&
        (pending.has(mark.id) || models.get(scope)?.has(mark.id)));
    }
  }
  // Только при уходе с доски: во время письма ни диск, ни sessionStorage не используются.
  // В этот ключ не входят права писать, черновик жеста или содержимое самой доски.
  function rememberTab() {
    try {
      if (!lastCode || ts.getCode() !== lastCode || sessionStorage.getItem('tsTab:code') !== lastCode) return;
      const pages = [];
      for (const [id, layer] of sheets) {
        if (!layer.size) continue;
        pages.push([id, [...layer].map(([key, node]) => [key, node.note])]);
      }
      if (!pages.length) {
        sessionStorage.removeItem(cacheKey(lastCode));
        return;
      }
      const data = {
        viewer,
        pages,
        scopes: [...boardScopes],
        models: [...models].map(([id, m]) => [id, [...m]])
      };
      try {
        sessionStorage.setItem(cacheKey(lastCode), JSON.stringify(data));
      } catch {
        // От большой фотографии остаётся видимая отметка; старую копию после очистки не восстанавливаем.
        data.models = [];
        sessionStorage.removeItem(cacheKey(lastCode));
        sessionStorage.setItem(cacheKey(lastCode), JSON.stringify(data));
      }
    } catch {
      /* Хранилище вкладки может быть недоступно; текущий урок работает в памяти. */
    }
  }
  function restoreTab(code) {
    try {
      const raw = sessionStorage.getItem(cacheKey(code));
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.viewer !== viewer) return;
      for (const [id, scopeId] of data.scopes) boardScopes.set(id, scopeId);
      for (const [id, entries] of data.models) models.set(id, new Map(entries));
      for (const [id, entries] of data.pages) {
        context = id;
        for (const [key, mark] of entries) {
          if (validMark(mark) && !mark.remove) display(mark, viewer && key === mark.id ? markKey(ts.clientId(), key) : key);
        }
      }
      scene.replaceChildren();
      context = '';
    } catch {
      /* Повреждённая временная копия не участвует в загрузке основной доски. */
    }
  }
  window.addEventListener('pagehide', rememberTab);
  function validMark(m) {
    if (!m || typeof m.id !== 'string' || m.id.length > 100) return false;
    if (m.remove === true) return true;
    if (
      ![m.x, m.y, m.w, m.h].every(Number.isFinite) ||
      m.w <= 0 ||
      m.h <= 0 ||
      !Number.isSafeInteger(m.order) ||
      m.order < 0 ||
      typeof m.src !== 'string' ||
      m.src.length > 36000 ||
      !m.src.startsWith('data:image/png;base64,iVBORw0KGgo')
    )
      return false;
    try {
      const header = atob(m.src.slice(22, 54));
      const dim = (i) =>
        header.charCodeAt(i) * 16777216 +
        header.charCodeAt(i + 1) * 65536 +
        header.charCodeAt(i + 2) * 256 +
        header.charCodeAt(i + 3);
      return dim(16) > 0 && dim(16) <= 1024 && dim(20) > 0 && dim(20) <= 1024;
    } catch {
      return false;
    }
  }
  function validKey(key, mark) {
    return typeof key === 'string' && key.length <= 180 && key.endsWith('/' + mark.id);
  }
  const themeMode = mode => mode === 'light' || mode === 'dark';
  const themePaper = paper => typeof paper === 'string' && (themeMode(paper) || /^#[0-9a-f]{6}$/i.test(paper)) ? paper : '';
  function applyPaper(paper, taskMode) {
    if (paper) root.dataset.boardPaper = paper;
    else delete root.dataset.boardPaper;
    if (paper?.startsWith('#')) {
      root.style.setProperty('--custom-sheet', paper);
      const light = window.MathhLinkedTheme?.paperMode(root) === 'light';
      root.style.setProperty('--custom-sheet-pencil', light ? 'var(--pencil-light)' : 'var(--pencil-dark)');
    }
    if (themeMode(taskMode)) root.dataset.taskTheme = taskMode;
    else delete root.dataset.taskTheme;
  }
  function applyAppearance(source) {
    const prefs = source && themeMode(source.mode) ? { ...source, paper: themePaper(source.paper) } : {
      mode: themeMode(personalMode) ? personalMode : 'system',
      taskMode: personalTaskTheme, paper: themePaper(personalPaper), accent: personalAccent,
    };
    const key = JSON.stringify(prefs);
    if (key === appearanceKey) return;
    appearance = prefs;
    appearanceKey = key;
    window.MathhLinkedTheme?.apply(document, prefs);
    if (window.mathhLinkedAppearance) window.mathhLinkedAppearance.board = { paper: prefs.paper, taskMode: prefs.taskMode };
    applyPaper(prefs.paper, prefs.taskMode);
    window.dispatchEvent(new Event('mathh:board-session-appearance'));
    if (editor?.ready) editor.port.postMessage({ appearance: prefs });
  }
  function resetVisible() {
    receivedRevision = null;
    announcedRevision = null;
    receivedPage = null;
    pageRequestAt = 0;
  }
  function sendVisiblePage(data, to) {
    if (data.page !== incarnation || data.scope !== scope || !context || boardId() !== context ||
        !ts.studentDevices().some(device => device.uid === to) || ts.socketBacklog() > 40000) return;
    const sheet = marks();
    const start = data.rev === visibleRevision && Number.isSafeInteger(data.offset) &&
      data.offset >= 0 && data.offset < sheet.size ? data.offset : 0;
    const entries = [];
    let index = 0, size = 0;
    for (const [key, node] of sheet) {
      if (index++ < start) continue;
      const entrySize = node.note.src.length + key.length + 180;
      // Поздний вход дозапрашивает пометки небольшими порциями.
      if (size + entrySize > 44000 || entries.length >= 20) break;
      entries.push([key, node.note]);
      size += entrySize;
    }
    const end = start + entries.length;
    send({ kind: 'visible_page', to, page: incarnation, scope, rev: visibleRevision,
      offset: start, next: end < sheet.size ? end : null, entries });
  }
  function requestVisiblePage() {
    if (!scope || !teacherPage || !boardId() || announcedRevision === null || receivedRevision === announcedRevision ||
        ts.getConnState() !== 'online' || Date.now() < pageRequestAt) return;
    pageRequestAt = Date.now() + 1300;
    send({ kind: 'visible_ask', page: teacherPage, scope,
      rev: receivedPage?.rev ?? null, offset: receivedPage?.offset ?? 0 });
  }
  function receiveVisiblePage(data) {
    if (data.to !== ts.clientId() || !Number.isSafeInteger(data.rev) ||
        data.rev < announcedRevision || data.rev === receivedRevision || !Array.isArray(data.entries)) return;
    if (data.offset === 0 && receivedPage?.rev !== data.rev) {
      receivedPage = { rev: data.rev, offset: 0, marks: new Map() };
    }
    if (!receivedPage || receivedPage.rev !== data.rev || receivedPage.offset !== data.offset) return;
    for (const entry of data.entries) {
      if (!Array.isArray(entry)) continue;
      const [key, mark] = entry;
      if (validMark(mark) && !mark.remove && validKey(key, mark)) receivedPage.marks.set(key, mark);
    }
    announcedRevision = data.rev;
    if (data.next !== null) {
      receivedPage.offset = data.next;
      pageRequestAt = 0;
      return;
    }
    const incoming = receivedPage.marks;
    for (const [key, node] of marks()) {
      if (!incoming.has(key)) display({ id: node.note.id, remove: true }, key);
    }
    for (const [key, mark] of incoming) display(mark, key);
    receivedRevision = data.rev;
    receivedPage = null;
    place();
    updateSurface();
  }
  function place() {
    if ((!editor && !scene.childElementCount) || !boardId()) return;
    const rect = canvas.getBoundingClientRect();
    const view = { x: cam.x, y: cam.y, zoom: cam.zoom };
    const signature = [rect.left, rect.top, rect.width, rect.height, view.x, view.y, view.zoom].join('/');
    if (signature === lastView) return;
    lastView = signature;
    for (const elem of [surface, editor?.frame].filter(Boolean)) {
      Object.assign(elem.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px'
      });
    }
    scene.style.transform = 'scale(' + view.zoom + ') translate(' + -view.x + 'px,' + -view.y + 'px)';
    if (editor?.ready) editor.port.postMessage({ view });
  }

  async function editorPage() {
    const url = new URL('boards.html', location.href);
    const response = await fetch(url);
    if (!response.ok) throw Error('boards');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    doc.querySelectorAll('script,base,link:not([rel="stylesheet"])').forEach((n) => n.remove());
    const base = doc.createElement('base');
    base.href = url.href;
    doc.head.prepend(base);
    // Даже HTML, который обрабатывает обычный редактор текста, не должен запускать
    // обработчики в кадре. Подключаем только свои скрипты, без облака и общей сессии.
    const policy = doc.createElement('meta');
    policy.httpEquiv = 'Content-Security-Policy';
    policy.content =
      "default-src 'none'; script-src " +
      url.origin +
      "; style-src 'unsafe-inline' " +
      url.origin +
      '; img-src data: blob: ' +
      url.origin +
      '; font-src ' +
      url.origin +
      " data:; connect-src 'none'; form-action 'none'; object-src 'none'";
    doc.head.prepend(policy);
    for (const file of [
      'board-note-editor.js',
      'mathh-accent.js',
      'mathh-linked-theme.js',
      'katex-0.18.5.js',
      'subjects-catalog.js',
      'task-key.js',
      'trainer-tasks.js',
      'trainer-capture.js',
      'boards-core.js',
      'board-figures.js',
      'board-boxes.js'
    ]) {
      const script = doc.createElement('script');
      script.src = new URL(file, url).href;
      doc.body.append(script);
    }
    const style = doc.createElement('style');
    style.textContent = `
      html,body,#screenBoard,#boardCv {background:transparent!important;}
      body > :is(#screenList,.cabinet-nav,.bd-gear) {display:none!important;}
      #screenBoard {visibility:visible;}
      #screenBoard > :is(.bd-topbar,#bdTrainersStrip,#bdTopbar,#bdRail,#bdRefToggle,#bdTrainersPanel,.bd-trainers-tab,.bd-exit,.bd-workbar,.bd-gear,.bd-cabinet,#bdAccessNote) {display:none!important;}
      #bdDock.pos-bottom{bottom:50px;}
      #imgModal label:has(#imgOptLib){display:none;}
      html:not(.writing) body {visibility:hidden;}
      html:not(.writing) #screenBoard > :not(#boardCv){visibility:hidden!important;}
    `;
    doc.head.append(style);
    return '<!doctype html>' + doc.documentElement.outerHTML;
  }

  function discardEditor() {
    if (editor) {
      clearTimeout(editor.timer);
      editor.port.close();
      editor.frame.remove();
      editor = null;
      setWriting(false);
    }
    lastView = '';
    pending.clear();
  }
  async function openEditor(activeScope) {
    template ??= editorPage().catch((e) => {
      template = null;
      throw e;
    });
    const html = await template;
    if (scope !== activeScope || writer !== ts.clientId() || editor) return;
    const frame = document.createElement('iframe');
    frame.className = 'bd-notes-editor';
    frame.title = 'Временные пометки ученика';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.style.cssText = 'position:fixed;border:0;background:transparent;z-index:8';
    frame.hidden = true;
    const pipe = new MessageChannel();
    const current = (editor = { frame, port: pipe.port1, ready: false });
    current.timer = setTimeout(() => {
      if (editor !== current || current.ready) return;
      discardEditor();
      template = null;
      message('Инструменты не загрузились. Повторяем подключение…');
    }, 12000);
    current.port.onmessage = ({ data }) => {
      if (editor !== current) return;
      if (data.ready) {
        current.ready = true;
        clearTimeout(current.timer);
        message('');
        if (appearance) current.port.postMessage({ appearance });
        if (models.has(scope)) {
          const restored = [...models.get(scope).values()]
            .sort((a, b) => a.order - b.order)
            .map((m) => m.object);
          current.port.postMessage({ restore: restored });
        }
        lastView = '';
        place();
        setWriting(writer === ts.clientId() && writeOnOpen);
      } else if (typeof data.answerPointer === 'boolean') {
        current.answerPointer = data.answerPointer;
        updateAnswerAccess();
      } else if (writer === ts.clientId() && writing && data.preview && validMark(data.preview)) {
        if (ts.socketBacklog() < 32000) void transmit('preview', data.preview, ++sequence);
      } else if (writer === ts.clientId() && validMark(data.mark)) {
        const item = { mark: data.mark, object: data.object, seq: ++sequence, last: 0 };
        pending.set(item.mark.id, item);
        pump();
      }
    };
    frame.addEventListener(
      'load',
      () => {
        if (editor === current) frame.contentWindow.postMessage('mathh-note-editor', '*', [pipe.port2]);
      },
      { once: true }
    );
    frame.srcdoc = html;
    screenBoard.append(frame);
    lastView = '';
    place();
  }
  function pump() {
    if (
      !pending.size ||
      writer !== ts.clientId() ||
      ts.getConnState() !== 'online' ||
      ts.socketBacklog() > 64000
    )
      return;
    const now = performance.now();
    if (now < nextMarkAt) return;
    for (const item of pending.values()) {
      if (item.last && now - item.last < 1000) continue;
      item.last = now;
      nextMarkAt = now + 60;
      void transmit('mark', item.mark, item.seq);
      break;
    }
  }
  function selectBoard(id) {
    if (context === id) return;
    context = id;
    if (id && !boardScopes.has(id)) boardScopes.set(id, token());
    scope = boardScopes.get(id) || '';
    lease = token();
    writer = '';
    versions.clear();
    lastView = '';
    preview?.remove();
    preview = null;
    scene.replaceChildren(...(sheets.get(id)?.values() || []));
    announce();
  }
  function announce() {
    if (!ts.isLeader() || !ts.getCode()) return;
    if (!ts.hasViewers() && !lastAnnouncement && !document.querySelector('.ts-share-pop.open')) return;
    lastAnnouncement = Date.now();
    send({ kind: 'control', page: incarnation, scope, clearedScope, lease, writer, seq: ++serial,
      rev: visibleRevision, sync: window.bdAnswerStageContext?.()?.sync ?? null,
      appearance: followAppearance && boardId()
        ? { ...linkedTrainerTheme(), paper: root.dataset.boardPaper || '' } : null });
  }
  function grant(uid) {
    if (!boardId() || !ts.isLeader()) return;
    selectBoard(boardId());
    writer = writer === uid ? '' : uid;
    approvedKey = devices.get(uid)?.key;
    lease = token();
    preview?.remove();
    preview = null;
    versions.clear();
    announce();
    buttons();
  }
  function buttons() {
    const active = !!boardId() && ts.isLeader();
    for (const row of document.querySelectorAll('#tsDevList [data-device]')) {
      let button = row.querySelector('.ts-note-grant');
      if (!button && active) {
        button = document.createElement('button');
        button.className = 'ts-dev-reload ts-note-grant';
        button.type = 'button';
        button.onclick = (e) => {
          e.stopPropagation();
          grant(row.dataset.device);
        };
        row.querySelector('.ts-dev-btns').prepend(button);
      }
      if (button) {
        button.hidden = !active;
        button.disabled = !devices.get(row.dataset.device)?.key;
        button.textContent = writer === row.dataset.device ? 'Забрать инструменты' : 'Разрешить пометки';
        button.setAttribute('aria-pressed', String(writer === row.dataset.device));
      }
    }
    const list = document.querySelector('#tsDevList');
    if (!list) return;
    let theme = document.getElementById('tsNoteTheme');
    if (!theme) {
      theme = document.createElement('label');
      theme.id = 'tsNoteTheme';
      theme.className = 'ts-note-theme';
      theme.innerHTML = '<input type="checkbox" role="switch"><span class="ts-note-theme-track" aria-hidden="true"></span>Оформление учителя';
      theme.firstElementChild.onchange = (e) => {
        followAppearance = e.target.checked;
        try { sessionStorage.setItem('tsBoardNotes:appearance:' + ts.getCode(), String(followAppearance)); } catch {}
        announce();
      };
      list.after(theme);
    }
    theme.hidden = !active;
    theme.firstElementChild.checked = followAppearance;
    let clear = document.getElementById('tsNoteClear');
    if (!clear) {
      clear = document.createElement('button');
      clear.id = 'tsNoteClear';
      clear.type = 'button';
      clear.textContent = 'Очистить временные пометки';
      clear.className = 'ts-share-reset';
      clear.onclick = () => {
        if (!ts.isLeader() || !context) return;
        sheets.delete(context);
        scene.replaceChildren();
        lastView = '';
        clearedScope = scope;
        scope = token();
        boardScopes.set(context, scope);
        rememberTab();
        lease = token();
        preview?.remove();
        preview = null;
        versions.clear();
        announce();
        buttons();
      };
      list.after(clear);
    }
    clear.hidden = !active || (!writer && !scene.childElementCount);
    clear.style.display = clear.hidden ? 'none' : '';
  }

  ts.onEvent(event, async (data, from) => {
    if (!data || !from) return;
    if (!viewer && ts.isLeader()) {
      if (data.kind === 'visible_ask') {
        sendVisiblePage(data, from);
        return;
      }
      if (data.kind === 'ask') {
        announce();
        return;
      }
      if (data.kind === 'hello') {
        if (
          typeof data.key !== 'string' ||
          data.key.length !== 88 ||
          devices.get(from)?.raw === data.key ||
          !ts.studentDevices().some((d) => d.uid === from)
        )
          return;
        try {
          const key = await crypto.subtle.importKey('raw', decode(data.key), curve, false, ['verify']);
          if (from === writer) {
            writer = '';
            lease = token();
            versions.clear();
            announce();
          }
          devices.set(from, { raw: data.key, key });
        } catch {
          /* Не показываем выдачу инструментов неизвестному устройству. */
        }
        return;
      }
      if (
        !['mark', 'preview'].includes(data.kind) ||
        lastCode !== ts.getCode() ||
        !writer ||
        from !== writer ||
        !context ||
        boardId() !== context ||
        data.scope !== scope ||
        data.lease !== lease ||
        !validMark(data.mark)
      )
        return;
      if (!approvedKey || typeof data.proof !== 'string' || data.proof.length !== 88) return;
      try {
        if (!(await crypto.subtle.verify(signing, approvedKey, decode(data.proof), bytes(data)))) return;
      } catch {
        return;
      }
      // Проверка подписи асинхронна: за это время учитель мог отозвать инструменты.
      if (
        from !== writer ||
        data.lease !== lease ||
        data.scope !== scope ||
        boardId() !== context ||
        ts.getCode() !== lastCode
      )
        return;
      if (data.kind === 'preview') {
        const key = markKey(from, data.mark.id);
        if (data.mark.remove || versions.has(key)) return;
        display(data.mark, '', true);
        previewUntil = Date.now() + 1000;
        place();
        if (ts.socketBacklog() < 32000) send({ kind: 'visible_preview', page: incarnation, scope, lease, key, mark: data.mark });
        return;
      }
      if (!Number.isSafeInteger(data.seq) || data.seq <= 0) return;
      if (preview) {
        preview.remove();
        preview = null;
      }
      const key = markKey(from, data.mark.id);
      if (data.seq > (versions.get(key) || 0)) {
        versions.set(key, data.seq);
        display(data.mark, key);
        place();
        visibleRevision++;
        if (ts.socketBacklog() < 40000) {
          send({ kind: 'visible_mark', page: incarnation, scope, key, mark: data.mark, rev: visibleRevision });
        }
      }
      send({ kind: 'ack', to: from, scope, lease, id: data.mark.id, seq: data.seq });
      return;
    }
    if (!viewer) return;
    if (
      data.kind === 'ack' &&
      from === host &&
      data.to === ts.clientId() &&
      data.scope === scope &&
      data.lease === lease &&
      pending.get(data.id)?.seq === data.seq
    ) {
      const item = pending.get(data.id);
      if (!models.has(scope)) models.set(scope, new Map());
      const confirmed = models.get(scope);
      if (item.mark.remove) confirmed.delete(data.id);
      else confirmed.set(data.id, { object: item.object, order: item.mark.order });
      display(item.mark, markKey(ts.clientId(), data.id));
      pending.delete(data.id);
      return;
    }
    if (from === host && data.page === teacherPage && scope && data.scope === scope) {
      if (data.kind === 'visible_page') { receiveVisiblePage(data); return; }
      if (data.kind === 'visible_mark' && Number.isSafeInteger(data.rev) && data.rev > (receivedRevision ?? -1) &&
          data.rev >= announcedRevision && validMark(data.mark) && validKey(data.key, data.mark)) {
        announcedRevision = data.rev;
        if (receivedRevision !== null && data.rev === receivedRevision + 1) receivedRevision = data.rev;
        preview?.remove();
        preview = null;
        display(data.mark, data.key);
        place();
        updateSurface();
        return;
      }
      if (data.kind === 'visible_preview' && data.lease === lease && writer && writer !== ts.clientId() &&
          validMark(data.mark) && !data.mark.remove && validKey(data.key, data.mark) && !marks().has(data.key)) {
        display(data.mark, '', true);
        previewUntil = Date.now() + 1000;
        place();
        updateSurface();
        return;
      }
    }
    if (
      data.kind !== 'control' ||
      typeof data.scope !== 'string' ||
      typeof data.lease !== 'string' ||
      !Number.isSafeInteger(data.seq) ||
      (host && from !== host && Date.now() - lastControl < 7000)
    )
      return;
    if (typeof data.page !== 'string') return;
    if (host === from && teacherPage === data.page && data.seq <= serial) return;
    if (host === from && teacherPage !== data.page && Date.now() - lastControl < 6500) return;
    if (host !== from || teacherPage !== data.page || scope !== data.scope) resetVisible();
    teacherPage = data.page;
    lastControl = Date.now();
    host = from;
    serial = data.seq;
    if (Number.isSafeInteger(data.rev)) announcedRevision = Math.max(announcedRevision ?? 0, data.rev);
    displaySync = 'sync' in data ? data.sync : undefined;
    if ('appearance' in data) applyAppearance(data.appearance);
    if (Date.now() - lastHello > 2500) {
      lastHello = Date.now();
      hello().catch(() => message('Не удалось подготовить временные пометки.'));
    }
    if (typeof data.clearedScope === 'string' && data.clearedScope) {
      sheets.delete(data.clearedScope);
      models.delete(data.clearedScope);
    }
    if (scope !== data.scope) {
      if (scope !== data.clearedScope || writer !== data.writer) writeOnOpen = true;
      discardEditor();
      context = data.scope;
      scene.replaceChildren(...(sheets.get(context)?.values() || []));
    }
    if (lease !== data.lease) {
      pending.clear();
      preview?.remove();
      preview = null;
    }
    scope = data.scope;
    lease = data.lease;
    writer = data.writer;
    const allowed = writer === ts.clientId();
    if (editor && !allowed) {
      writeOnOpen = true;
      discardEditor();
      message('');
    }
    if (!editor && allowed && boardId()) {
      message('Открываем инструменты…');
      openEditor(scope).catch(() => message('Не удалось открыть инструменты. Повторяем подключение…'));
    }
  });
  setInterval(() => {
    const code = ts.getCode();
    if (lastCode !== code) {
      lastCode = code;
      try { followAppearance = sessionStorage.getItem('tsBoardNotes:appearance:' + code) !== 'false'; } catch {}
      if (viewer && appearance) {
        window.MathhLinkedTheme?.clear(document);
        applyPaper(themePaper(personalPaper), personalTaskTheme);
        window.dispatchEvent(new Event('mathh:board-session-appearance'));
        appearance = null;
        appearanceKey = '';
      }
      resetVisible();
      visibleRevision = 0;
      displaySync = undefined;
      writeOnOpen = true;
      writer = '';
      context = '';
      scope = '';
      lease = '';
      host = '';
      clearedScope = '';
      lastControl = lastAnnouncement = 0;
      serial = 0;
      sheets.clear();
      models.clear();
      devices.clear();
      boardScopes.clear();
      lastHello = 0;
      versions.clear();
      preview = null;
      scene.replaceChildren();
      discardEditor();
      message('');
      if (code) restoreTab(code);
    }
    if (!code) return;
    if (viewer) {
      if (lastControl && (Date.now() - lastControl > 6500 || ts.getConnState() !== 'online')) {
        if (editor) {
          writer = '';
          discardEditor();
          message('Пометки приостановлены. Ожидаем связь с учителем.');
        }
        if (scope && writer && Date.now() - lastAnnouncement > 2500) {
          lastAnnouncement = Date.now();
          send({ kind: 'ask' });
        }
      }
      requestVisiblePage();
      pump();
    } else if (ts.isLeader()) {
      selectBoard(boardId());
      if (writer && (ts.getConnState() !== 'online' || !ts.studentDevices().some((d) => d.uid === writer))) {
        writer = '';
        lease = token();
        versions.clear();
        announce();
      }
      if (
        (context || document.querySelector('.ts-share-pop.open')) &&
        Date.now() - lastAnnouncement > 1800 &&
        ts.hasViewers()
      )
        announce();
      buttons();
    }
    if (preview && Date.now() > previewUntil) {
      preview.remove();
      preview = null;
    }
    updateSurface();
    if (!renderLoop && (editor || scene.childElementCount)) renderLoop = requestAnimationFrame(paint);
    if (!viewer && !ts.isLeader()) {
      surface.hidden = true;
      return;
    }
  }, 250);
  function paint() {
    renderLoop = 0;
    if ((editor && !editor.frame.hidden) || (!surface.hidden && scene.childElementCount)) {
      place();
      renderLoop = requestAnimationFrame(paint);
    }
  }
})();
