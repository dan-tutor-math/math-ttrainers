/* ==========================================================
   cabinet-cloud.js — кабинет преподавателя и база Supabase (задача А4).

   Читает и пишет students и teacher_settings (cabinet-schema.sql); поля
   берём оттуда, чужих не выдумываем. Права — RLS «вижу только свои
   строки», поэтому в запросах нет фильтра по owner: owner база подставляет
   сама (default auth.uid()). Вход — тот же ключ сессии, что у досок и
   «Работ»: вошёл там — здесь уже вошёл.

   Образец — works-cloud.js. Сеть пропала — ошибка с code 'network'.
   ========================================================== */
(function(){
  const cfg = window.SUPABASE_CONFIG || {};
  let sb = null;
  function client(){
    if (window.SB) return window.SB;
    if (sb) return sb;
    if (window.__mathhSb) return (sb = window.__mathhSb);
    if (!cfg.url || !cfg.anonKey || !window.supabase) return null;
    sb = (window.rtGuard || (c => c))(window.supabase.createClient(cfg.url, cfg.anonKey));
    window.__mathhSb = sb;
    return sb;
  }

  function codeOf(err){
    const msg = String((err && (err.message || err.error_description)) || err || '');
    if (err?.status === 429) return 'too_many';
    if (/no_config/.test(msg)) return 'no_config';
    if (/fetch|network|load failed|timeout/i.test(msg) || (err && err.name === 'TypeError')) return 'network';
    if (/invalid login|credentials/i.test(msg)) return 'bad_login';
    return 'other';
  }
  function errorText(err){
    const c = codeOf(err);
    if (c === 'too_many') return 'Слишком много попыток. Попробуйте позже.';
    if (c === 'no_config') return 'Нет настроек подключения к серверу (supabase-config.js)';
    if (c === 'network') return 'Нет связи с сервером';
    if (c === 'bad_login') return 'Не подошли почта или пароль';
    return 'Ошибка сервера: ' + String((err && err.message) || err || 'неизвестно');
  }
  class CabinetError extends Error {
    constructor(err){ super(errorText(err)); this.code = codeOf(err); this.raw = err; }
  }
  // запрос supabase-js возвращает {data, error}; сетевой сбой — исключение
  async function run(p){
    let res;
    try { res = await p; } catch (e) { throw new CabinetError(e); }
    if (res.error) throw new CabinetError(res.error);
    return res.data;
  }
  function need(){
    const c = client();
    if (!c) throw new CabinetError({ message: 'no_config' });
    return c;
  }

  /* ── вход ── */
  async function currentUser(){
    const c = client();
    if (!c) return null;
    try { const { data } = await c.auth.getSession(); return data && data.session ? data.session.user : null; }
    catch (e) { return null; }
  }
  async function signIn(email, password){
    const c = need();
    if (!password) return signInByEmail(c, email);
    const data = await run(c.auth.signInWithPassword({ email, password }));
    return data.user;
  }
  async function signInByEmail(c, email){
    const network = 'Не получилось связаться с сервером входа. Попробуйте ещё раз.';
    let access;
    try {
      access = await run(c.functions.invoke('email-login', { body: { action: 'login', email } }));
    } catch (e) { throw new Error(network); }
    // Та же проверка списка доступа и тот же одноразовый токен, что на досках.
    if (!access?.ok || !access.token_hash){
      const messages = {
        password_required: 'Для этой почты нужен пароль. Если у вас его нет, попросите ссылку-приглашение у того, кто добавил вас на платформу.',
        not_allowed: 'Эта почта не добавлена на платформу. Попросите преподавателя добавить её.',
        too_many: 'Слишком много попыток входа. Подождите 10 минут и попробуйте снова.',
        bad_email: 'Похоже, в почте опечатка. Проверьте адрес.',
      };
      throw Object.assign(new Error(messages[access?.error] || network), { code: access?.error });
    }
    const token_hash = access.token_hash;
    let result;
    try {
      result = await c.auth.verifyOtp({ token_hash, type: 'email' });
      if (result.error) result = await c.auth.verifyOtp({ token_hash, type: 'magiclink' });
    } catch (e) { throw new CabinetError(e); }
    if (result.error) throw new CabinetError(result.error);
    return result.data.user;
  }
  async function setPassword(password){
    const data = await run(need().auth.updateUser({ password, data: { has_password: true } }));
    return data.user;
  }
  async function signOut(){ const c = client(); if (c) await c.auth.signOut(); }

  /* ── ученики ── */
  const STUDENT_COLS = 'id, name, grade, exam, note, boards, account_email, dur_min, archived_at, created_at, updated_at';
  // все ученики, включая архивных: архив прячет страница, а не запрос —
  // так «показать архив» не ходит в сеть второй раз
  async function listStudents(){
    return run(need().from('students').select(STUDENT_COLS).order('name', { ascending: true }));
  }
  async function getStudent(id){
    return run(need().from('students').select(STUDENT_COLS).eq('id', id).single());
  }
  // f: { name, grade?, exam?, note?, boards?, dur_min?, account_email? }
  async function addStudent(f){
    return run(need().from('students').insert(clean(f)).select(STUDENT_COLS).single());
  }
  async function updateStudent(id, patch, expectedVersion){
    let query = need().from('students').update(clean(patch)).eq('id', id);
    if (expectedVersion) query = query.eq('updated_at', expectedVersion);
    const fresh = await run(query.select(STUDENT_COLS).single());
    if ('boards' in patch) {
      import('./board-student-link.js').then(m => m.notifyStudentBoard(id)).catch(() => {});
    }
    return fresh;
  }
  async function setArchived(id, archived){
    return updateStudent(id, { archived_at: archived ? new Date().toISOString() : null });
  }
  // пустые строки — это «не задано» (null), а не пустое значение: база для
  // класса и экзамена проверяет длину, а длительность — числом
  function clean(f){
    const o = {};
    if ('name' in f) o.name = String(f.name || '').trim().replace(/\s+/g, ' ');
    if ('grade' in f) o.grade = String(f.grade || '').trim() || null;
    if ('exam' in f) o.exam = String(f.exam || '').trim() || null;
    if ('note' in f) o.note = String(f.note || '');
    if ('account_email' in f) o.account_email = String(f.account_email || '').trim().toLowerCase() || null;
    // Панель расписания добавляет новый выбор в конец списка. У ученика теперь одна доска.
    if ('boards' in f) o.boards = Array.isArray(f.boards) ? f.boards.slice(-1).map(String) : [];
    if ('dur_min' in f) { const n = Math.round(Number(f.dur_min)); o.dur_min = n >= 5 && n <= 720 ? n : null; }
    if ('archived_at' in f) o.archived_at = f.archived_at;
    return o;
  }

  /* ── доски преподавателя: для привязки к ученику ── */
  // id и название; удалённые в корзину не предлагаем. Колонки trashed_at в
  // старой базе могло не быть — тогда второй запрос без неё (как в boards-cloud.js)
  async function listBoards(){
    const c = need();
    let r;
    try { r = await c.from('boards').select('id, title, trashed_at'); } catch (e) { throw new CabinetError(e); }
    if (r.error) {
      try { r = await c.from('boards').select('id, title'); } catch (e) { throw new CabinetError(e); }
      if (r.error) throw new CabinetError(r.error);
    }
    return (r.data || []).filter(b => !b.trashed_at).map(b => ({ id: String(b.id), title: b.title || 'Без названия' }));
  }

  /* ── настройки: одна строка на преподавателя ── */
  async function getSettings(owner){
    let query = need().from('teacher_settings').select('settings');
    if (owner) query = query.eq('owner', owner);
    const row = await run(query.maybeSingle());
    return row ? row.settings : null;
  }
  // Окна расписания и настройки пишут в одну строку. Если другая вкладка
  // успела записать изменения, перечитываем строку и повторяем только свою правку.
  async function changeSettings(owner, change){
    const table = () => need().from('teacher_settings');
    for (let attempt = 0; attempt < 4; attempt++){
      const row = await run(table().select('settings,updated_at').eq('owner', owner).maybeSingle());
      const settings = change(row?.settings || {});
      if (row){
        const saved = await run(table().update({ settings }).eq('owner', owner)
          .eq('updated_at', row.updated_at).select('owner').maybeSingle());
        if (saved) return settings;
      } else {
        try {
          await run(table().insert({ owner, settings }));
          return settings;
        } catch (e) {
          if (e.raw?.code !== '23505') throw e;
        }
      }
    }
    throw new Error('Настройки изменились в другом окне. Попробуйте сохранить ещё раз.');
  }
  async function saveSettings(settings){
    const user = await currentUser();
    if (!user) throw new CabinetError({ message: 'not signed in' });
    return changeSettings(user.id, current => ({ ...current, ...settings }));
  }
  async function saveStudentCall(owner, id, url, previous){
    return changeSettings(owner, current => {
      const calls = { ...current.studentCallLinks };
      if ((calls[id] || '') !== previous && (calls[id] || '') !== url)
        throw new Error('Ссылка изменилась в другом окне. Закройте редактор и откройте снова.');
      if (url) calls[id] = url;
      else delete calls[id];
      return { ...current, studentCallLinks:calls };
    });
  }

  window.CabinetCloud = {
    client, errorText, codeOf, CabinetError,
    currentUser, signIn, signOut, setPassword,
    listStudents, getStudent, addStudent, updateStudent, setArchived, listBoards,
    getSettings, changeSettings, saveSettings, saveStudentCall,
  };
})();
