// Камера привязана к открытой доске и конкретному ученику. Контент и курсоры
// продолжают идти своим каналом. Этот канал принимает команды только владельца.
(() => {
  const sb = window.SB;
  const peers = document.getElementById('bdPeers');
  if (!sb || !peers || window.__boardViewer) return;

  const status = document.createElement('div');
  status.id = 'bdFollowStatus';
  status.setAttribute('role', 'status');
  status.hidden = true;
  document.getElementById('screenBoard').append(status);

  const rooms = new Map();
  const closing = new Map();
  let board = null;
  let teacher = false;
  let account = '';
  const heartbeat = 1800;
  const timeout = 7500;

  function paintButton(room){
    const peer = room.peer;
    if (!peer) return;
    if (!room.joined || !room.students.length){
      room.button?.remove();
      return;
    }
    if (!room.button){
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bd-follow-button';
      button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8m-4-3v3m-3-10 3-3 3 3m-3-3v6"/></svg><span></span>';
      button.onclick = () => toggle(room);
      room.button = button;
    }
    const button = room.button;
    if (peer.nextElementSibling !== button) peer.after(button);
    const busy = room.students.every(s => s.driver && s.driver !== room.id);
    const action = room.running ? 'Отпустить ученика' : busy ? 'Камера занята в другом окне' : 'Вести ученика за собой';
    button.disabled = !room.running && busy;
    button.title = action + ' — ' + peer.querySelector('.bd-peer-name').textContent;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(room.running));
    button.lastElementChild.textContent = room.running ? (room.confirmed ? 'Отпустить' : 'Подключаем…') : 'Вести';
  }

  function sendView(room, view){
    if (!room.joined) return;
    room.channel.send({ type: 'broadcast', event: 'camera',
      payload: { driver: room.id, seq: ++room.seq, tabs: room.tabs, view }
    }).catch(() => {}); // привязка освобождается и при потере последней команды
  }

  function stopTeacher(room){
    if (room.running) sendView(room, null);
    clearInterval(room.timer);
    room.running = room.confirmed = false;
    room.tabs = [];
    paintButton(room);
  }

  function toggle(room){
    if (room.running){ stopTeacher(room); return; }
    room.tabs = room.students.filter(s => !s.driver || s.driver === room.id).map(s => s.tab);
    if (!room.tabs.length) return;
    room.running = true;
    room.confirmed = false;
    const start = performance.now();
    let sentAt = 0, previous = null;
    function tick(){
      const now = performance.now();
      if (!room.confirmed && now - start > timeout){ stopTeacher(room); return; }
      const v = window.boardsViewCenter();
      if (!v || (previous && previous.x === v.x && previous.y === v.y &&
          previous.zoom === v.zoom && now - sentAt < heartbeat)) return;
      sendView(room, v);
      previous = v;
      sentAt = now;
    }
    tick();
    room.timer = setInterval(tick, 100);
    paintButton(room);
  }

  function presence(room){
    if (!teacher || !room.channel) return;
    room.students = (room.channel.presenceState()[room.uid] || []).filter(s => typeof s.tab === 'string');
    if (room.running){
      const present = room.students.filter(s => room.tabs.includes(s.tab) && (!s.driver || s.driver === room.id));
      if (!present.length){ stopTeacher(room); return; }
      room.confirmed = present.some(s => s.driver === room.id);
    }
    paintButton(room);
  }

  function announce(room){
    if (room.joined) room.channel.track({ tab: room.tab, driver: room.driver }).catch(() => {});
  }

  function releaseStudent(room){
    clearTimeout(room.timer);
    room.driver = '';
    window.boardsSetGuidedView(null);
    status.hidden = true;
  }

  function receive(room, p){
    if (!room.joined || !p || !Array.isArray(p.tabs) || !p.tabs.includes(room.tab) ||
        typeof p.driver !== 'string' || !Number.isSafeInteger(p.seq) ||
        p.seq <= (room.seen.get(p.driver) || 0) || (room.driver && room.driver !== p.driver)) return;
    const v = p.view;
    if (v !== null && (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y) ||
        !Number.isFinite(v.zoom) || v.zoom < ZOOM_MIN || v.zoom > ZOOM_MAX)) return;
    room.seen.set(p.driver, p.seq);
    if (!v){
      if (room.driver){ releaseStudent(room); announce(room); }
      return;
    }
    if (!room.driver){
      room.driver = p.driver;
      status.textContent = 'Следуешь за учителем';
      status.hidden = false;
      announce(room);
    }
    window.boardsSetGuidedView(v);
    clearTimeout(room.timer);
    room.timer = setTimeout(() => {
      releaseStudent(room);
      // Запоздалые кадры оборванного показа не должны снова забрать камеру.
      room.tab = crypto.randomUUID();
      announce(room);
    }, timeout);
  }

  async function connect(room){
    // Клиент Supabase переиспользует канал с тем же именем до конца unsubscribe.
    if (closing.has(room.topic)) await closing.get(room.topic);
    if (rooms.get(room.uid) !== room) return;
    const ch = sb.channel(room.topic, { config: { private: true,
      presence: { key: room.uid, enabled: true }, broadcast: { self: false } } });
    room.channel = ch;
    const current = () => rooms.get(room.uid) === room;
    ch.on('presence', { event: 'sync' }, () => { if (current()) presence(room); });
    if (!teacher) ch.on('broadcast', { event: 'camera' }, ({ payload }) => {
      if (current()) receive(room, payload);
    });
    ch.subscribe(state => {
      if (!current()) return;
      room.joined = state === 'SUBSCRIBED';
      if (room.joined){
        if (teacher) presence(room);
        else { room.tab = crypto.randomUUID(); announce(room); }
      } else if (teacher){
        room.students = [];
        stopTeacher(room);
      } else releaseStudent(room);
    });
  }

  function addRoom(uid, peer){
    const room = { uid, peer, topic: 'board-camera:' + board.cloudBoardId + ':' + uid,
      id: crypto.randomUUID(), seq: 0, driver: '', seen: new Map(), students: [], tabs: [], running: false };
    rooms.set(uid, room);
    connect(room);
    return room;
  }

  function dropRoom(room){
    if (teacher) stopTeacher(room);
    else releaseStudent(room);
    rooms.delete(room.uid);
    room.button?.remove();
    if (!room.channel) return;
    const done = Promise.resolve(sb.removeChannel(room.channel)).catch(() => {});
    closing.set(room.topic, done);
    done.then(() => { if (closing.get(room.topic) === done) closing.delete(room.topic); });
  }

  function syncPeers(){
    if (!teacher || !board) return;
    const online = new Set();
    for (const peer of peers.querySelectorAll('.bd-peer:not(.is-stale)')){
      const uid = peer.dataset.uid;
      online.add(uid);
      const room = rooms.get(uid) || addRoom(uid, peer);
      room.peer = peer;
      paintButton(room);
    }
    for (const room of rooms.values()) if (!online.has(room.uid)) dropRoom(room);
  }

  function close(){
    for (const room of rooms.values()) dropRoom(room);
    board = null;
    account = '';
    teacher = false;
  }

  function open(b){
    close();
    const uid = window.CURRENT_USER?.id, role = window.mathhRole?.();
    if (!uid || !b?.cloudBoardId || b.kind === 'deck') return;
    teacher = b.cloudRole === 'owner' && (role === 'teacher' || role === 'owner');
    if (!teacher && role !== 'student') return;
    board = b;
    account = uid;
    if (teacher) syncPeers();
    else addRoom(uid, null);
  }

  // Строка участников пересоздаётся при входе, выходе и смене имени.
  new MutationObserver(syncPeers).observe(peers, { childList: true });
  const opened = window.onBoardOpened, closed = window.onBoardClosed;
  window.onBoardOpened = function(b){ opened?.(b); open(b); };
  window.onBoardClosed = function(){ close(); closed?.(); };
  sb.auth.onAuthStateChange((event, session) => {
    // Авторизация может завершиться уже после восстановления вкладки с доской.
    const uid = session?.user?.id;
    if (!uid || (account && uid !== account)) close();
    if (uid && !board) setTimeout(() => {
      if (!board && uid === window.CURRENT_USER?.id && document.documentElement.classList.contains('bd-workspace'))
        open(window.getCurrentBoard());
    }, 0);
  });
  window.addEventListener('pagehide', close);
  window.addEventListener('pageshow', e => {
    if (e.persisted && document.documentElement.classList.contains('bd-workspace')) open(window.getCurrentBoard());
  });
})();
