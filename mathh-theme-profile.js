/* Личная тема преподавателя и исключения для ученика и доски. Данные урока
   здесь не меняются: все вкладки читают настройки своего аккаунта. */
(function () {
  'use strict';
  if (window.MathhThemeProfile || window.__boardViewer) return;
  const prefix = 'mathh:theme-profile:v1:';
  const fallback = {mode:'system', accent:null};
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const own = (obj, key) => Object.hasOwn(obj || {}, key);
  const scopeMap = {board:'boards', student:'students'};

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function save(key, value) {
    try {
      const encoded = JSON.stringify(value);
      if (localStorage.getItem(key) !== encoded) localStorage.setItem(key, encoded);
    } catch { /* Приватное окно сохраняет выбор в памяти до закрытия страницы. */ }
  }
  function legacyHome() {
    let mode;
    try { mode = localStorage.getItem('theme'); } catch {}
    return {...fallback, ...fields({mode, accent:read('mathh:accent:v1')})};
  }
  function fields(value) {
    const result = {};
    if (['light','dark','system'].includes(value?.mode)) result.mode = value.mode;
    if (value?.accent === null) result.accent = null;
    const accent = value?.accent;
    if (accent && own(window.MathhAccent?.colors, accent.id)) {
      result.accent = {id:accent.id, color:window.MathhAccent.colors[accent.id]};
    } else if (accent?.id === 'custom' && /^#[0-9a-f]{6}$/i.test(accent.color)) {
      result.accent = {id:'custom', color:accent.color.toLowerCase()};
    }
    return result;
  }

  const accountKey = id => prefix + 'data:' + (id || 'guest');
  const linksKey = id => prefix + 'links:' + id;
  const guest = read(accountKey(null)) || {home:read(prefix + 'legacyOwner') ? fallback : legacyHome()};
  save(accountKey(null), guest);
  let owner = null, teacher = false, client = null, authPending = true;
  let profile = guest, pending = [], writes = Promise.resolve();
  let board = null, boardId = null, student = null;
  let seed = fallback, readVersion = 0, linkVersion = 0, lastEvent = '', lastMirror = '';

  // При первой загрузке старого аккаунта переносим прежний выбор. Вход
  // под другой почтой на этом устройстве начинает с её собственных настроек.
  function initialHome(id) {
    const previous = read(prefix + 'legacyOwner');
    if (previous && previous !== id) return fallback;
    if (!previous) {
      save(prefix + 'legacyHome', fields((read(accountKey(null)) || guest).home));
      save(prefix + 'legacyOwner', id);
    }
    return {...fallback, ...fields(read(prefix + 'legacyHome'))};
  }
  function applyEdit(base, edit) {
    const result = {...base};
    if (edit.scope === 'home') {
      result.home = edit.patch ? {...fields(base.home), ...edit.patch} : {...fallback};
    } else {
      const mapName = scopeMap[edit.scope];
      const map = {...base[mapName]};
      const previous = map[edit.id] || (edit.alias && map[edit.alias]);
      if (edit.alias && edit.alias !== edit.id) delete map[edit.alias];
      if (edit.patch) map[edit.id] = {...fields(previous), ...edit.patch};
      else delete map[edit.id];
      result[mapName] = map;
    }
    return result;
  }
  function current() {
    return pending.reduce(applyEdit, profile);
  }
  function boardFields(data) {
    return data.boards?.[boardId] || data.boards?.[board?.id];
  }
  function get(scope = board ? 'board' : 'home') {
    const data = current();
    const home = {...fallback, ...fields(data.home)};
    if (scope === 'home') return home;
    const forStudent = {...home, ...fields(student && data.students?.[student.id])};
    return scope === 'student' ? forStudent : {...forStudent, ...fields(boardFields(data))};
  }
  function restricted() {
    return !!window.__boardViewer || document.documentElement.classList.contains('ts-follower');
  }
  function info() {
    const data = current();
    const hasBoard = !!board && !!boardFields(data);
    const hasStudent = !!student && !!data.students?.[student.id];
    return {board:!!board, boardId, ownerId:owner, studentId:student?.id || null, studentName:student?.name || '',
      scope:hasBoard ? 'board' : hasStudent ? 'student' : 'home', hasBoard, hasStudent, canWrite:!authPending && !restricted()};
  }

  function mirrorHome(home) {
    const mirror = {owner, home};
    const signature = JSON.stringify(mirror);
    if (signature === lastMirror) return;
    lastMirror = signature;
    // Другие страницы сайта ещё читают и пишут эти два ключа. Метка позволяет
    // отличить выбор в самостоятельном тренажёре от нашей копии темы аккаунта.
    save(prefix + 'mirror', mirror);
    const mode = home.mode === 'system' ? null : home.mode;
    try {
      if (localStorage.getItem('theme') !== mode) {
        if (mode === null) localStorage.removeItem('theme');
        else localStorage.setItem('theme', mode);
      }
    } catch {}
    if (JSON.stringify(read('mathh:accent:v1')) !== JSON.stringify(home.accent)) {
      window.MathhAccent?.set(home.accent?.id || null, home.accent?.color);
    }
  }
  function importLegacyHome() {
    if (authPending || restricted()) return;
    const mirror = read(prefix + 'mirror');
    if (!mirror || mirror.owner !== owner) return;
    const before = mirror.home, after = legacyHome(), patch = {};
    if (before.mode !== after.mode) patch.mode = after.mode;
    if (before.accent?.id !== after.accent?.id || before.accent?.color !== after.accent?.color)
      patch.accent = after.accent;
    if (!Object.keys(patch).length) return;
    // Первой вкладке достаточно доставить эту правку для всех. Подмена акцента
    // при открытии доски не изменяет старые ключи и сюда не попадает.
    save(prefix + 'mirror', {owner, home:after});
    update('home', patch).catch(() => {});
  }
  function render() {
    if (restricted()) return;
    const home = get('home'), effective = get();
    if (!authPending) mirrorHome(home);
    const data = current();
    const localAccent = own(boardFields(data), 'accent') || own(student && data.students?.[student.id], 'accent');
    // Без исключения оставляем обычную реакцию MathhAccent на системный цвет
    // сайта. Подмена никогда не пишет личный цвет доски в общее хранилище.
    window.MathhAccent?.preview(localAccent || authPending ? effective.accent : undefined);
    const root = document.documentElement;
    const theme = effective.mode === 'system' ? (media.matches ? 'dark' : 'light') : effective.mode;
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
    const detail = {...info(), ...effective};
    const signature = JSON.stringify([detail, home, get('student'), theme]);
    if (signature !== lastEvent) {
      lastEvent = signature;
      window.dispatchEvent(new CustomEvent('mathh:theme-profile', {detail}));
    }
  }

  async function readStudent(id, ids) {
    const {data, error} = await client.from('students').select('id,name').eq('owner', id)
      .is('archived_at', null).overlaps('boards', ids).limit(2);
    if (error) throw error;
    return data?.length === 1 ? {id:data[0].id, name:data[0].name} : null;
  }
  function boardIds() {
    return Array.from(new Set([boardId, board?.id].filter(Boolean)));
  }
  async function refreshLink() {
    const ticket = ++linkVersion;
    if (!teacher || !client || !boardId) return;
    try {
      const link = await readStudent(owner, boardIds());
      if (ticket !== linkVersion) return;
      student = link;
      const links = read(linksKey(owner)) || {};
      if (link) links[boardId] = link;
      else delete links[boardId];
      save(linksKey(owner), links);
      render();
    } catch { /* При потере связи доступна последняя подтверждённая привязка. */ }
  }
  function setBoard(next) {
    const id = next?.cloudBoardId || next?.id || null;
    if (id === boardId && next?.id === board?.id) return Promise.resolve();
    board = id ? next : null;
    boardId = id;
    ++linkVersion;
    student = teacher && id ? read(linksKey(owner))?.[id] || null : null;
    render();
    return Promise.all([refreshLink(), refreshProfile()]);
  }

  async function refreshProfile() {
    if (!teacher || !client) return;
    const active = owner;
    const ticket = ++readVersion;
    try {
      let settings = await window.CabinetCloud.getSettings(active);
      if (ticket !== readVersion || active !== owner) return;
      if (!settings?.themeProfile?.home && (seed.accent || seed.mode !== 'system')) {
        const firstHome = seed;
        settings = await window.CabinetCloud.changeSettings(active, latest => ({
          ...latest, themeProfile:{home:firstHome, ...latest.themeProfile}
        }));
      }
      if (ticket !== readVersion || active !== owner) return;
      profile = {home:seed, ...settings?.themeProfile};
      save(accountKey(active), profile);
      render();
    } catch { /* Настройки из кэша работают без сети. Сохранение выводит свою ошибку. */ }
  }
  function refresh() {
    connect();
    importLegacyHome();
    // Локальная доска может получить облачный id уже после открытия.
    if (board && boardId !== (board.cloudBoardId || board.id)) return setBoard(board);
    return Promise.all([refreshLink(), refreshProfile()]);
  }
  function account(user) {
    const id = user?.id || null;
    const am = user?.app_metadata || {};
    const allowed = !!id && (!!am.is_owner || am.mathh_role === 'teacher');
    if (!authPending && owner === id && teacher === allowed) return;
    authPending = false;
    ++readVersion;
    ++linkVersion;
    owner = id;
    teacher = allowed;
    seed = id ? initialHome(id) : fallback;
    profile = read(accountKey(id)) || (id ? {home:seed} : guest);
    pending = [];
    student = teacher && boardId ? read(linksKey(id))?.[boardId] || null : null;
    importLegacyHome();
    render();
    // Supabase ещё держит блокировку сессии, пока выполняется auth callback.
    if (teacher) setTimeout(refresh, 0);
  }
  function connect() {
    if (client) return;
    const boards = !!window.__hasCloudGate;
    client = boards ? window.SB : window.CabinetCloud?.client();
    if (!client?.auth || !window.CabinetCloud) {
      client = null;
      if (document.readyState !== 'loading') account(null);
      return;
    }
    let notified = false;
    if (typeof client.auth.onAuthStateChange === 'function') {
      client.auth.onAuthStateChange((_event, session) => {
        notified = true;
        account(session?.user);
      });
    }
    if (typeof client.auth.getSession !== 'function') {
      if (!notified) account(boards ? window.CURRENT_USER : null);
      return;
    }
    Promise.resolve().then(() => client.auth.getSession()).then(result => {
      if (!notified) account(result?.data?.session?.user);
    }).catch(() => { if (!notified) account(null); });
  }

  async function update(scope, patch) {
    if (!info().canWrite) throw new Error('Дождитесь открытия настроек аккаунта.');
    if (scope !== 'home' && (!board || !own(scopeMap, scope))) throw new Error('Откройте доску.');
    if (scope === 'student' && !student) throw new Error('У доски нет однозначной привязки к ученику.');
    const active = owner, cloud = teacher, initial = seed;
    const edit = {scope, id:scope === 'student' ? student?.id : boardId,
      alias:scope === 'board' ? board?.id : null, patch};
    const ids = boardIds();
    const queue = pending;
    queue.push(edit);
    render();
    const work = async () => {
      if (active !== owner || pending !== queue) throw new Error('Аккаунт изменился. Откройте настройки заново.');
      if (cloud) {
        if (scope === 'student' && (await readStudent(active, ids))?.id !== edit.id)
          throw new Error('Привязка доски к ученику изменилась. Откройте настройки заново.');
        const settings = await window.CabinetCloud.changeSettings(active, latest => {
          if (owner !== active || pending !== queue) throw new Error('Аккаунт изменился.');
          return {...latest, themeProfile:applyEdit({home:initial, ...latest.themeProfile}, edit)};
        });
        if (owner === active && pending === queue) {
          profile = settings.themeProfile;
          ++readVersion;
          save(accountKey(active), profile);
        }
      } else {
        const writeLocal = () => {
          if (owner !== active || pending !== queue) throw new Error('Аккаунт изменился.');
          profile = applyEdit(read(accountKey(active)) || profile, edit);
          save(accountKey(active), profile);
        };
        if (navigator.locks) await navigator.locks.request(accountKey(active), writeLocal);
        else writeLocal();
      }
    };
    const done = writes.then(work);
    writes = done.catch(() => {});
    try { await done; }
    finally {
      queue.splice(queue.indexOf(edit), 1);
      if (pending === queue) render();
    }
  }

  window.MathhThemeProfile = {
    get, info, setBoard,
    async write(scope, patch) {
      const next = fields(patch);
      if (!Object.keys(next).length) throw new Error('Не удалось распознать оформление.');
      await update(scope, next);
    },
    reset:scope => update(scope, null)
  };
  window.addEventListener('storage', event => {
    if (event.key === accountKey(owner)) {
      profile = read(accountKey(owner)) || {home:seed};
      ++readVersion;
      render();
    } else if (event.key === 'mathh:student-board-change') refreshLink();
    else if (event.key === 'theme' || event.key === 'mathh:accent:v1') setTimeout(importLegacyHome, 0);
  });
  window.addEventListener('mathh:student-board-change', refreshLink);
  window.addEventListener('mathh-accent-change', () => setTimeout(importLegacyHome, 0));
  window.addEventListener('mathh:home-account', event => account(event.detail));
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  media.addEventListener('change', render);
  document.addEventListener('DOMContentLoaded', connect, {once:true});
  // Открытые одновременно телефон и компьютер не получают события storage друг друга.
  setInterval(() => { if (!document.hidden && !restricted()) refresh(); }, 30000);
  render();
  if (document.readyState !== 'loading') connect();
})();
