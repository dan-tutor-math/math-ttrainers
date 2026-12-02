/* Личная тема преподавателя и исключения для ученика и доски. Данные урока
   здесь не меняются: все вкладки читают настройки своего аккаунта. */
(function () {
  'use strict';
  if (window.MathhThemeProfile || window.__boardViewer) return;
  const prefix = 'mathh:theme-profile:v1:';
  const fallback = {mode:'system', accent:null, background:'auto'};
  const backgrounds = ['auto', 'none', 'grid', 'big', 'dots', 'lines'];
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const own = (obj, key) => Object.hasOwn(obj || {}, key);
  const scopeMap = {board:'boards', student:'students', section:'sections'};
  const page = location.pathname.split('/').pop().replace(/\.html$/, '');
  const sections = {index:'home', '':'home', cabinet:'cabinet',
    works:'works', work:'works', 'deck-guide':'decks'};

  function sectionId() {
    if (page !== 'boards') return sections[page] || 'trainers';
    if (!board) return 'boardList';
    return board.kind === 'deck' ? 'decks' : 'boards';
  }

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
    let mode, background;
    try {
      mode = localStorage.getItem('theme');
      background = localStorage.getItem('bgPreset');
    } catch {}
    return {...fallback, ...fields({mode, background, accent:read('mathh:accent:v1')})};
  }
  function fields(value) {
    const result = {};
    if (['light','dark','system'].includes(value?.mode)) result.mode = value.mode;
    if (backgrounds.includes(value?.background)) result.background = value.background;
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
  // Раньше узор хранился одним ключом. Переносим его только тому, кому
  // принадлежало оформление в этом браузере до появления фона в профиле.
  const legacyOwner = read(prefix + 'legacyOwner');
  const mirrorOwner = read(prefix + 'mirror')?.owner;
  const guest = read(accountKey(null)) || {home:legacyOwner ? fallback : legacyHome()};
  if (!own(guest.home, 'background') && (!legacyOwner || mirrorOwner === null))
    guest.home = {...guest.home, background:legacyHome().background};
  save(accountKey(null), guest);
  let owner = null, teacher = false, client = null, authPending = true;
  let profile = guest, pending = [], writes = Promise.resolve();
  let navigating = false;
  function leavingPage() { navigating = true; }
  window.addEventListener('pageshow', () => { navigating = false; });
  const previews = new Map();
  let channel;
  try { channel = new BroadcastChannel(prefix + 'preview'); } catch { /* Сохранённые изменения приходят через storage. */ }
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
    const original = fields(read(prefix + 'legacyHome'));
    if (!own(original, 'background')) {
      original.background = mirrorOwner === id ? legacyHome().background : fallback.background;
      save(prefix + 'legacyHome', original);
    }
    return {...fallback, ...original};
  }
  function withInitialHome(data, initial) {
    const home = data?.home ? {background:initial.background, ...data.home} : initial;
    const result = {...data, home};
    // Уже отделённый раздел сохраняет фон, с которым встретил обновление.
    for (const [id, section] of Object.entries(data?.sections || {})) {
      if (own(section, 'background')) continue;
      if (result.sections === data.sections) result.sections = {...data.sections};
      result.sections[id] = {...section, background:home.background};
    }
    return result;
  }
  // При переходе между тренажёрами вкладка может закрыть запрос до ответа.
  // Продолжаем его на следующей странице только после определения аккаунта.
  const outboxKey = id => prefix + 'pending:' + (id || 'guest');
  function rememberPending(id, queue) {
    try {
      const edits = queue.filter(edit => edit.operationId);
      if (edits.length) sessionStorage.setItem(outboxKey(id), JSON.stringify(edits));
      else sessionStorage.removeItem(outboxKey(id));
    } catch {}
  }
  function resumePending(id) {
    let edits;
    try { edits = JSON.parse(sessionStorage.getItem(outboxKey(id))); } catch {}
    if (!Array.isArray(edits)) return;
    for (const edit of edits) {
      if (edit?.operationId && ['home','section','undo'].includes(edit.scope))
        update(edit.scope, edit.patch, edit).catch(error => {
          window.dispatchEvent(new CustomEvent('mathh:theme-save-error', {detail:{owner:id, message:error.message}}));
        });
    }
  }

  function applyEdit(base, edit) {
    if (edit.operationId && base.recentOperations?.includes(edit.operationId)) return base;
    const result = {...base};
    // Отмена и отделение раздела выполняются в одной записи. Чужой более
    // свежий выбор не откатываем даже при повторной попытке после конфликта.
    if (edit.undoId && base.homeChange?.id === edit.undoId) {
      result.home = {...base.home, ...base.homeChange.before};
      delete result.homeChange;
    }
    if (edit.scope === 'undo') return result;
    if (edit.scope === 'home') {
      delete result.homeChange;
      if (edit.changeId) {
        const previous = {...fallback, ...fields(base.home)};
        const before = {};
        for (const key of Object.keys(edit.patch)) {
          before[key] = edit.changeId === base.homeChange?.id && own(base.homeChange.before, key)
            ? base.homeChange.before[key] : previous[key];
        }
        result.homeChange = {id:edit.changeId, before};
      }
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
  function commitEdit(base, edit) {
    const result = applyEdit(base, edit);
    if (result !== base && edit.operationId)
      result.recentOperations = [...(base.recentOperations || []).slice(-31), edit.operationId];
    return result;
  }
  function current() {
    let value = profile;
    for (const preview of previews.values()) value = applyEdit(value, preview.edit);
    return pending.reduce(applyEdit, value);
  }
  function boardFields(data) {
    return data.boards?.[boardId] || data.boards?.[board?.id];
  }
  function get(scope = board ? 'board' : 'section') {
    const data = current();
    const home = {...fallback, ...fields(data.home)};
    if (scope === 'home') return home;
    const section = {...home, ...fields(data.sections?.[sectionId()])};
    if (scope === 'section') return section;
    const forStudent = {...section, ...fields(student && data.students?.[student.id])};
    return scope === 'student' ? forStudent : {...forStudent, ...fields(boardFields(data))};
  }
  function restricted() {
    return !!window.__boardViewer || document.documentElement.classList.contains('ts-follower');
  }
  function info() {
    const data = current();
    const hasBoard = !!board && !!boardFields(data);
    const hasStudent = !!student && !!data.students?.[student.id];
    const section = sectionId();
    return {section, shared:!own(data.sections, section), homeChangeId:data.homeChange?.id,
      board:!!board, boardId, ownerId:owner, studentId:student?.id || null, studentName:student?.name || '',
      scope:hasBoard ? 'board' : hasStudent ? 'student' : own(data.sections, section) ? 'section' : 'home', hasBoard, hasStudent, canWrite:!authPending && !restricted()};
  }

  function mirrorHome(home) {
    const mirror = {owner, home};
    const signature = JSON.stringify(mirror);
    if (signature === lastMirror) return;
    lastMirror = signature;
    // Другие страницы сайта ещё читают и пишут прежние ключи. Метка позволяет
    // отличить выбор в самостоятельном тренажёре от нашей копии темы аккаунта.
    save(prefix + 'mirror', mirror);
    const mode = home.mode === 'system' ? null : home.mode;
    try {
      if (localStorage.getItem('theme') !== mode) {
        if (mode === null) localStorage.removeItem('theme');
        else localStorage.setItem('theme', mode);
      }
    } catch {}
    try {
      if (home.background === 'auto') localStorage.removeItem('bgPreset');
      else if (localStorage.getItem('bgPreset') !== home.background) localStorage.setItem('bgPreset', home.background);
    } catch {}
    if (JSON.stringify(read('mathh:accent:v1')) !== JSON.stringify(home.accent)) {
      window.MathhAccent?.set(home.accent?.id || null, home.accent?.color);
    }
  }
  function importLegacyHome() {
    if (authPending || restricted() || pending.length || previews.size) return;
    const mirror = read(prefix + 'mirror');
    if (!mirror || mirror.owner !== owner) return;
    const before = mirror.home, after = legacyHome(), patch = {};
    if (own(before, 'background') && before.background !== after.background) patch.background = after.background;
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
    if (restricted() || window.mathhLinkedAppearance) return;
    const home = get('home'), effective = get();
    if (!authPending && !previews.size && !pending.length) mirrorHome(home);
    const data = current();
    const localAccent = own(data.sections?.[sectionId()], 'accent') || own(boardFields(data), 'accent') || own(student && data.students?.[student.id], 'accent');
    // Без исключения оставляем обычную реакцию MathhAccent на системный цвет
    // сайта. Подмена никогда не пишет личный цвет доски в общее хранилище.
    window.MathhAccent?.preview(localAccent || authPending || previews.size || pending.length ? effective.accent : undefined);
    const root = document.documentElement;
    const theme = effective.mode === 'system' ? (media.matches ? 'dark' : 'light') : effective.mode;
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
    const detail = {...info(), ...effective};
    const signature = JSON.stringify([detail, home, get('section'), get('student'), theme]);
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
      const savedHome = settings?.themeProfile?.home;
      if ((!savedHome && (seed.accent || seed.mode !== 'system')) ||
          (!own(savedHome, 'background') && seed.background !== 'auto')) {
        const firstHome = seed;
        settings = await window.CabinetCloud.changeSettings(active, latest => ({
          ...latest, themeProfile:withInitialHome(latest.themeProfile, firstHome)
        }));
      }
      if (ticket !== readVersion || active !== owner) return;
      profile = withInitialHome(settings?.themeProfile, seed);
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
    profile = withInitialHome(read(accountKey(id)) || (id ? null : guest), seed);
    pending = [];
    for (const preview of previews.values()) clearTimeout(preview.timer);
    previews.clear();
    student = teacher && boardId ? read(linksKey(id))?.[boardId] || null : null;
    resumePending(id);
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

  // Другие окна видят выбор до ответа сервера. Незавершённая правка живёт
  // только в памяти: при отказе или закрытии окна остаётся подтверждённая тема.
  if (channel) channel.onmessage = ({data}) => {
    if (authPending || data?.owner !== owner || !data.id) return;
    if (data.edit) {
      clearTimeout(previews.get(data.id)?.timer);
      const timer = setTimeout(() => { previews.delete(data.id); render(); }, 30000);
      previews.set(data.id, {edit:data.edit, timer});
    } else {
      clearTimeout(previews.get(data.id)?.timer);
      previews.delete(data.id);
      profile = withInitialHome(read(accountKey(owner)) || profile, seed);
      ++readVersion;
    }
    render();
  };

  async function update(scope, patch, options = {}) {
    if (!info().canWrite) throw new Error('Дождитесь открытия настроек аккаунта.');
    if (!['home','section','undo'].includes(scope) && (!board || !own(scopeMap, scope))) throw new Error('Откройте доску.');
    if (scope === 'student' && !student) throw new Error('У доски нет однозначной привязки к ученику.');
    const active = owner, cloud = teacher, initial = seed;
    const previewId = options.operationId || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    const edit = {scope, id:scope === 'section' ? sectionId() : scope === 'student' ? student?.id : boardId,
      alias:scope === 'board' ? board?.id : null, patch, ...options};
    if (['home','section','undo'].includes(scope)) edit.operationId = previewId;
    const ids = boardIds();
    const queue = pending;
    if (!queue.length) {
      navigating = false;
      window.addEventListener('beforeunload', leavingPage);
    }
    queue.push(edit);
    rememberPending(active, queue);
    channel?.postMessage({owner:active, id:previewId, edit});
    render();
    const work = async () => {
      if (active !== owner || pending !== queue) throw new Error('Аккаунт изменился. Откройте настройки заново.');
      if (cloud) {
        if (scope === 'student' && (await readStudent(active, ids))?.id !== edit.id)
          throw new Error('Привязка доски к ученику изменилась. Откройте настройки заново.');
        const settings = await window.CabinetCloud.changeSettings(active, latest => {
          if (owner !== active || pending !== queue) throw new Error('Аккаунт изменился.');
          return {...latest, themeProfile:commitEdit(withInitialHome(latest.themeProfile, initial), edit)};
        });
        if (owner === active && pending === queue) {
          profile = settings.themeProfile;
          ++readVersion;
          save(accountKey(active), profile);
        }
      } else {
        const writeLocal = () => {
          if (owner !== active || pending !== queue) throw new Error('Аккаунт изменился.');
          profile = commitEdit(withInitialHome(read(accountKey(active)) || profile, initial), edit);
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
      channel?.postMessage({owner:active, id:previewId});
      queue.splice(queue.indexOf(edit), 1);
      if (pending === queue) {
        // Во время навигации браузер может отклонить fetch до уничтожения
        // страницы. Запись об этой операции должен снять уже новый документ.
        if (!queue.length) window.removeEventListener('beforeunload', leavingPage);
        if (!navigating) rememberPending(active, queue);
        render();
      }
    }
  }

  window.MathhThemeProfile = {
    get, info, setBoard,
    async write(scope, patch, changeId) {
      const next = fields(patch);
      if (!Object.keys(next).length) throw new Error('Не удалось распознать оформление.');
      await update(scope, next, {changeId});
    },
    setShared(enabled, undoId) {
      return update('section', enabled ? null : get('section'), {undoId:enabled ? null : undoId});
    },
    undo:undoId => update('undo', null, {undoId}),
    reset:scope => update(scope, null)
  };
  window.addEventListener('storage', event => {
    if (event.key === accountKey(owner)) {
      profile = withInitialHome(read(accountKey(owner)), seed);
      ++readVersion;
      render();
    } else if (event.key === 'mathh:student-board-change') refreshLink();
    else if (event.key === 'theme' || event.key === 'mathh:accent:v1' || event.key === 'bgPreset') setTimeout(importLegacyHome, 0);
  });
  window.addEventListener('mathh:student-board-change', refreshLink);
  window.addEventListener('mathh-accent-change', () => setTimeout(importLegacyHome, 0));
  window.addEventListener('mathh:home-account', event => account(event.detail));
  window.addEventListener('mathh:linked-theme', render);
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  let following = restricted();
  new MutationObserver(() => {
    const next = restricted();
    if (following && !next) render();
    following = next;
  }).observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  media.addEventListener('change', render);
  document.addEventListener('DOMContentLoaded', connect, {once:true});
  // Открытые одновременно телефон и компьютер не получают события storage друг друга.
  setInterval(() => { if (!document.hidden && !restricted()) refresh(); }, 30000);
  render();
  if (document.readyState !== 'loading') connect();
})();
