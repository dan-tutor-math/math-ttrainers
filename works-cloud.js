/* ==========================================================
   works-cloud.js — работы по ссылке и база Supabase (промпт №15 «работы»).

   Один модуль на обе страницы: конструктор учителя (works.html) и
   страницу ученика (work.html). Что лежит в базе и почему ученик ходит
   только через функции — works-schema.sql и раздел 7а HANDOFF.

   Ученик: open(code) → start(code, name) → save(...) → finish(...),
   продолжение на том же устройстве — resume(attempt, secret) по секрету из
   localStorage (remember/recall). Учитель: вход, свои работы (обычные
   запросы под RLS), картинки заданий в хранилище work-images.

   Ошибки базы приходят коротким кодом в тексте (work_not_found, …) —
   errorText переводит их в фразу для человека. Сеть пропала — код
   'network', страница ученика тогда копит ответы и досылает позже.
   ========================================================== */
(function(){
  const cfg = window.SUPABASE_CONFIG || {};
  const BUCKET = 'work-images';
  let sb = null;
  function client(){
    if (sb) return sb;
    if (window.__mathhSb) return (sb = window.__mathhSb);
    if (!cfg.url || !cfg.anonKey || !window.supabase) return null;
    // тот же ключ хранения сессии, что у досок (supabase-js сам берёт его из
    // адреса проекта): учитель, вошедший на «Досках», здесь уже вошёл
    sb = (window.rtGuard || (c => c))(window.supabase.createClient(cfg.url, cfg.anonKey));
    window.__mathhSb = sb;
    return sb;
  }

  const ERRORS = {
    work_not_found: 'Работа не найдена — проверьте ссылку',
    work_closed: 'Учитель закрыл приём этой работы',
    assignment_access: 'Назначать домашнюю может преподаватель',
    assignment_due: 'Срок сдачи прошёл. Укажи будущий срок или напиши учителю',
    assignment_student_changed: 'Карточка ученика изменилась. Проверьте получателя заново',
    assignment_no_account: 'Ученик должен войти в Mathh хотя бы один раз под привязанной почтой',
    assignment_work_changed: 'Работа или вариант изменились. Подготовьте новый предпросмотр',
    assignment_exists: 'По этому материалу уже есть назначение. Проверьте список работ',
    assignment_invalid: 'Укажите ученика, будущий срок и вариант с заданиями',
    bad_name: 'Напиши имя — от 1 до 60 букв',
    attempt_not_found: 'Не нашли эту попытку — начни работу заново',
    attempt_finished: 'Работа уже завершена — ответы больше не меняются',
    task_not_found: 'Этого задания больше нет в работе',
    bad_answer: 'Не получилось сохранить ответ',
    answer_too_big: 'Ответ слишком длинный',
    too_many_attempts: 'По этой ссылке уже слишком много попыток — напиши учителю',
    network: 'Нет связи с сервером',
    no_config: 'Нет настроек подключения к серверу (supabase-config.js)',
  };
  function codeOf(err){
    if (!err) return null;
    const msg = String(err.message || err.error_description || err || '');
    for (const k of Object.keys(ERRORS)) if (msg.indexOf(k) >= 0) return k;
    // fetch упал (нет сети, сервер недоступен) — у supabase-js это TypeError
    // или сообщение «Failed to fetch» / «NetworkError»
    if (/fetch|network|load failed|timeout/i.test(msg) || err.name === 'TypeError') return 'network';
    return 'other';
  }
  function errorText(err){
    const c = codeOf(err);
    if (c && c !== 'other') return ERRORS[c];
    return 'Ошибка сервера: ' + String((err && err.message) || err || 'неизвестно');
  }
  class WorkError extends Error {
    constructor(err){ super(errorText(err)); this.code = codeOf(err); this.raw = err; }
  }
  async function rpc(name, args){
    const c = client();
    if (!c) throw new WorkError({ message: 'no_config' });
    let res;
    try { res = await c.rpc(name, args); }
    catch (e) { throw new WorkError(e); }
    if (res.error) throw new WorkError(res.error);
    return res.data;
  }

  /* ── ученик ── */
  const open   = code => rpc('work_open', { p_code: code });
  const start  = (code, name) => rpc('work_start', { p_code: code, p_name: name });
  const resume = (attempt, secret) => rpc('work_resume', { p_attempt: attempt, p_secret: secret });
  const save   = (attempt, secret, answer, activeMs) =>
    rpc('work_save_answer', { p_attempt: attempt, p_secret: secret, p_answer: answer, p_active_ms: Math.round(activeMs || 0) });
  const finish = (attempt, secret, activeMs) =>
    rpc('work_finish', { p_attempt: attempt, p_secret: secret, p_active_ms: Math.round(activeMs || 0) });
  const myAssignments = () => rpc('work_my_assignments', {});
  const assignmentReceipt = (student, type, id) => rpc('work_assignment_receipt', {
    p_student:student, p_source_type:type, p_source_id:id
  });
  const assignHomework = ({id,student,version,due,source}) => rpc('work_assign_homework', {
    p_id:id, p_student:student, p_student_version:version, p_due:due, p_source:source
  });

  // заход ученика на этом устройстве: по коду ссылки — номер захода и секрет.
  // localStorage может быть недоступен (приватный режим) — тогда просто не
  // продолжить после перезагрузки, работа всё равно решается
  const memKey = code => 'work:att:' + String(code || '').toUpperCase();
  function remember(code, rec){ try { localStorage.setItem(memKey(code), JSON.stringify(rec)); } catch (e) {} }
  function recall(code){ try { const r = JSON.parse(localStorage.getItem(memKey(code)) || 'null'); return r && r.attempt && r.secret ? r : null; } catch (e) { return null; } }
  function forget(code){ try { localStorage.removeItem(memKey(code)); } catch (e) {} }

  /* ── учитель ── */
  async function currentUser(){
    const c = client();
    if (!c) return null;
    try {
      const { data } = await c.auth.getSession();
      return data && data.session ? data.session.user : null;
    } catch (e) { return null; }
  }
  async function signIn(email, password){
    const c = client();
    if (!c) throw new WorkError({ message: 'no_config' });
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error) throw new WorkError(error);
    return data.user;
  }
  async function signOut(){ const c = client(); if (c) await c.auth.signOut(); }

  function check(res){
    if (res.error) throw new WorkError(res.error);
    return res.data;
  }
  async function listWorks(){
    return check(await client().from('works')
      .select('id, title, kind, settings, closed, created_at, updated_at, work_variants(id, num, code, blocks), work_attempts(id, finished_at)')
      .order('created_at', { ascending: false }));
  }
  async function getWork(id){
    return check(await client().from('works')
      .select('id, title, kind, settings, closed, created_at, updated_at, work_variants(id, num, code, blocks, updated_at)')
      .eq('id', id).single());
  }
  // w: { id?, title, kind, settings, variants: [{ id?, num, blocks }], deleted: [id варианта] }
  //   → { id, variants: [{ id, num, code }] } в том же порядке, что w.variants
  async function saveWork(w){
    const c = client();
    const head = { title: w.title || '', kind: w.kind || 'hw', settings: w.settings || {} };
    let id = w.id;
    // Черновик урока заранее знает свой id. Если ответ сервера потерялся,
    // повторная выдача сохраняет ту же работу и те же коды ссылок.
    if (!id && w.creationId){
      id = w.creationId;
      check(await c.from('works').upsert({ ...head, id }, { onConflict:'id' }).select('id').single());
      const rows = w.variants.map(v => ({ work_id:id, num:v.num, blocks:v.blocks }));
      const saved = check(await c.from('work_variants').upsert(rows, { onConflict:'work_id,num' }).select('id, num, code'));
      return { id, variants:w.variants.map(v => saved.find(row => row.num === v.num)) };
    }
    if (!id){
      id = check(await c.from('works').insert(head).select('id').single()).id;
    } else {
      check(await c.from('works').update(head).eq('id', id).select('id'));
    }
    // удалённые варианты — ДО записи новых: номер удалённого может достаться
    // новому, а (work_id, num) в базе уникальны
    for (const vid of (w.deleted || [])) check(await c.from('work_variants').delete().eq('id', vid));
    const out = [];
    for (const v of (w.variants || [])){
      if (!v.id){
        out.push(check(await c.from('work_variants').insert({ work_id: id, num: v.num, blocks: v.blocks || [] }).select('id, num, code').single()));
      } else {
        const row = await updateVariant(v.id,v.blocks || []);
        out.push(row || { id: v.id, num: v.num, code: v.code });
      }
    }
    return { id, variants: out };
  }
  async function updateVariant(id, blocks, version){
    let update=client().from('work_variants').update({blocks}).eq('id',id);
    if(version!=null)update=update.eq('updated_at',version);
    const [row]=check(await update.select('id, num, code'))||[];
    return row||null;
  }
  async function setClosed(id, closed){ check(await client().from('works').update({ closed: !!closed }).eq('id', id).select('id')); }
  async function deleteWork(id){ check(await client().from('works').delete().eq('id', id)); }
  async function results(workId){
    return check(await client().from('work_attempts')
      .select('id, student_name, started_at, finished_at, last_seen_at, active_ms, variant_id, work_answers(task_id, status, value, tries, hint_used, solution_shown, time_ms, updated_at)')
      .eq('work_id', workId).order('started_at', { ascending: true }));
  }
  async function deleteAttempt(id){ check(await client().from('work_attempts').delete().eq('id', id)); }

  // картинка задания → хранилище; имя — хэш содержимого: одинаковая картинка
  // (то же задание во втором варианте, повторное сохранение) не грузится и
  // не хранится дважды. Возвращает публичную ссылку
  async function uploadImage(blob){
    const c = client();
    const user = await currentUser();
    if (!c || !user) throw new WorkError({ message: 'Нужно войти' });
    const buf = await blob.arrayBuffer();
    const dig = await crypto.subtle.digest('SHA-256', buf);
    const hash = Array.from(new Uint8Array(dig)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png';
    const path = user.id + '/' + hash + '.' + ext;
    const { error } = await c.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/png', cacheControl: '31536000', upsert: false });
    // «уже есть» — не ошибка: то же содержимое уже лежит под этим именем
    if (error && !/exist|duplicate|409/i.test(String(error.message || '') + ' ' + String(error.statusCode || '') + ' ' + String(error.error || ''))) {
      throw new WorkError(error);
    }
    return c.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  /* ── шаблоны работ (этап 8 конструктора вариантов, work-templates-schema.sql) ──
     Шаблон — строки Набора и общие настройки экрана «Собрать вариант»; в список
     работ не попадает. Таблицы work_templates может ещё не быть (SQL запускает
     Даниил) — тогда шаблоны живут в localStorage этого браузера с пометкой
     local, а когда таблица появится, list() сам перенесёт их в облако (как у
     deck_templates). Без входа — тоже локально. Сеть пропала при облачной
     таблице — ошибка, а не тихая запись в браузер: иначе при переносе копия
     из браузера разошлась бы с облачной. */
  const TPL_TABLE = 'work_templates', TPL_LOCAL = 'workTemplates:v1', TPL_COLS = 'id, title, items, settings, created_at, updated_at';
  const TPL_MAX = 100, TPL_ROWS = 30;
  let tplCloudOff = false;
  // нет таблицы: Postgres 42P01 «relation … does not exist», PostgREST PGRST205 «… schema cache», 404
  const tplMissing = e => /42P01|PGRST20[45]|does not exist|schema cache|\b404\b/i.test(String((e && e.message) || '') + ' ' + String((e && (e.code || e.status)) || ''));
  function tplLocalAll(){ try { const a = JSON.parse(localStorage.getItem(TPL_LOCAL) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function tplLocalPut(a){ try { localStorage.setItem(TPL_LOCAL, JSON.stringify(a)); } catch (e) {} }
  const asLocal = t => Object.assign({}, t, { local: true });
  const tplUid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  async function tplCloud(){
    if (tplCloudOff) return null;
    const c = client();
    if (!c || !(await currentUser())) return null;
    return c;
  }
  async function listTemplates(){
    const local = tplLocalAll();
    const c = await tplCloud();
    if (!c) return local.map(asLocal);
    let res;
    try { res = await c.from(TPL_TABLE).select(TPL_COLS).order('created_at', { ascending: true }); }
    catch (e) { return local.map(asLocal); }   // нет сети — показываем хотя бы то, что в браузере
    if (res.error){
      if (tplMissing(res.error)) tplCloudOff = true;
      return local.map(asLocal);
    }
    const rows = res.data || [];
    if (!local.length) return rows;
    // таблица появилась — шаблоны из браузера уезжают в облако под тем же id
    const left = [];
    for (const t of local){
      if (rows.some(r => r.id === t.id)) continue;
      if (rows.length >= TPL_MAX){ left.push(t); continue; }
      try {
        const r = await c.from(TPL_TABLE).insert({ id: t.id, title: t.title, items: t.items || [], settings: t.settings || {} }).select(TPL_COLS).single();
        if (r.error) left.push(t); else rows.push(r.data);
      } catch (e) { left.push(t); }
    }
    tplLocalPut(left);
    return rows.concat(left.map(asLocal));
  }
  // t: { id?, local?, title, items, settings } → сохранённый шаблон (local: true — только в этом браузере)
  async function saveTemplate(t){
    const title = String(t.title || '').trim().slice(0, 80);
    if (!title) throw new WorkError({ message: 'У шаблона нет названия' });
    const items = (t.items || []).slice();
    if (!items.length) throw new WorkError({ message: 'В шаблоне нет строк' });
    if (items.length > TPL_ROWS) throw new WorkError({ message: 'В шаблоне больше ' + TPL_ROWS + ' строк — столько не помещается в Набор' });
    const settings = t.settings || {};
    const c = t.local && t.id ? null : await tplCloud();
    if (c){
      let res;
      try {
        if (t.id) res = await c.from(TPL_TABLE).update({ title, items, settings }).eq('id', t.id).select(TPL_COLS);
        else {
          const have = await c.from(TPL_TABLE).select('id');
          if (!have.error && (have.data || []).length >= TPL_MAX) throw new WorkError({ message: 'Шаблонов уже ' + TPL_MAX + ' — удалите ненужные' });
          res = have.error ? have : await c.from(TPL_TABLE).insert({ id: tplUid(), title, items, settings }).select(TPL_COLS);
        }
      } catch (e) { throw e instanceof WorkError ? e : new WorkError(e); }
      if (!res.error){
        const row = Array.isArray(res.data) ? res.data[0] : res.data;
        if (row) return row;
        throw new WorkError({ message: 'Шаблон не найден — обновите страницу' });
      }
      if (!tplMissing(res.error)) throw new WorkError(res.error);
      tplCloudOff = true;   // таблицы нет — дальше как без неё
    }
    const all = tplLocalAll();
    const now = new Date().toISOString();
    const i = t.id ? all.findIndex(x => x.id === t.id) : -1;
    if (i < 0 && all.length >= TPL_MAX) throw new WorkError({ message: 'Шаблонов уже ' + TPL_MAX + ' — удалите ненужные' });
    const rec = i >= 0 ? Object.assign({}, all[i], { title, items, settings, updated_at: now })
      : { id: t.id || tplUid(), title, items, settings, created_at: now, updated_at: now };
    if (i >= 0) all[i] = rec; else all.push(rec);
    tplLocalPut(all);
    return asLocal(rec);
  }
  async function deleteTemplate(t){
    if (t.local){ tplLocalPut(tplLocalAll().filter(x => x.id !== t.id)); return; }
    const c = await tplCloud();
    if (!c) throw new WorkError({ message: 'Нужно войти' });
    check(await c.from(TPL_TABLE).delete().eq('id', t.id));
  }
  const templates = { list: listTemplates, save: saveTemplate, remove: deleteTemplate, MAX: TPL_MAX, ROWS: TPL_ROWS, cloudOff: () => tplCloudOff };

  // ссылка для ученика — рядом с текущей страницей, на том же сайте
  function linkFor(code){
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    return base + 'work.html?c=' + encodeURIComponent(code);
  }

  const KINDS = { hw: 'Домашняя работа', sr: 'Самостоятельная работа', kr: 'Контрольная работа', custom: 'Работа' };
  function kindLabel(kind, settings){
    if (kind === 'custom') return (settings && String(settings.kindName || '').trim()) || KINDS.custom;
    return KINDS[kind] || KINDS.hw;
  }

  window.WorksCloud = {
    client, errorText, codeOf, WorkError,
    open, start, resume, save, finish, myAssignments, assignmentReceipt, assignHomework, remember, recall, forget,
    currentUser, signIn, signOut, listWorks, getWork, saveWork, updateVariant, setClosed, deleteWork, results, deleteAttempt,
    uploadImage, linkFor, kindLabel, KINDS, templates,
  };
})();
