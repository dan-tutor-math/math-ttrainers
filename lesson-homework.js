/* Подбор для обычного редактора работ. Журнал и каталог читаем по запросу
   преподавателя. Черновик до выдачи хранится в этом браузере, как отчёт. */
(function(){
  'use strict';
  const date = ms => new Date(ms).toLocaleDateString('ru-RU', { day:'numeric', month:'long' });
  const lessonId = r => r.studentId + ':' + (r.reportId || r.startedAt);
  const norm = k => String(k || '').startsWith('fipi:') ? k.toLowerCase() : k;
  function localRows(prefix){
    return Object.keys(localStorage).filter(k => k.startsWith(prefix)).flatMap(k => {
      try { const v = JSON.parse(localStorage.getItem(k)); return v ? [v] : []; } catch { return []; }
    });
  }
  function lessons(owner){
    const p = 'lessonReports:v1:' + owner + ':';
    const rows = [...localRows(p + 'report:'), ...localRows(p + 'lesson:')];
    return [...new Map(rows.filter(r => r.owner === owner && r.endedAt).map(r => [lessonId(r), r])).values()]
      .sort((a, b) => b.startedAt - a.startedAt);
  }
  // Отчёт бывает в другом браузере. Для проведённого занятия с ID
  // открываем тот же локальный черновик по карточке и участию в расписании.
  function scheduledLesson(owner,person,slot){
    if(!slot || slot.is_event || slot.my?.student_id!==person.id || slot.my.status!=='done')return null;
    const start=new Date(slot.day+'T00:00:00'),startedAt=start.setMinutes(slot.start_min??0);
    const endedAt=slot.start_min==null?start.setHours(23,59,59,999):startedAt+slot.dur_min*60000;
    if(!(startedAt>0) || endedAt>Date.now())return null;
    return {owner,studentId:String(person.id),studentName:person.name,reportId:'schedule-'+slot.id,
      lessonId:slot.id,startedAt,endedAt,dateOnly:slot.start_min==null,status:slot.my.status};
  }

  let dbPromise;
  function db(){
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('mathh-lesson-homework', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('drafts');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbPromise = null; reject(req.error); };
    });
    return dbPromise;
  }
  async function draft(key){
    const database = await db();
    return new Promise((resolve, reject) => {
      const r = database.transaction('drafts').objectStore('drafts').get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function writeDraft(key, version, value, guard){
    const database = await db();
    guard?.();
    return new Promise((resolve, reject) => {
      const tx = database.transaction('drafts', 'readwrite'), store = tx.objectStore('drafts');
      let blocked;
      const get = store.get(key);
      get.onsuccess = () => {
        try { guard?.(); } catch (error) { blocked = error; tx.abort(); return; }
        if ((get.result?.version || 0) !== version) { tx.abort(); return; }
        store.put({ version:version + 1, ...value }, key);
      };
      tx.oncomplete = () => resolve(version + 1);
      tx.onabort = tx.onerror = () => reject(blocked || tx.error || new Error('Черновик изменён в другой вкладке. Откройте его снова.'));
    });
  }

  // Один формат блока используют штатный редактор и предварительный набор Harness.
  function cardParts(card, tid, href){
    const a = card.answer || {}, task = {};
    for (const k of ['kind','fields','n','correct']) if (a[k] !== undefined) task[k] = structuredClone(a[k]);
    const fipi = card.id.replace(/^fipi:/, '');
    let tkey = null;
    try { tkey = window.TaskKey ? TaskKey.fromTask(href || card.slug, { fipi }) : null; } catch {}
    return { type:'card', card:card.id, slug:card.slug, tid, href, task, tkey };
  }

  async function history(report){
    const m = window.StudentMemory, sid = report.studentId;
    const prefix = 'lessonTask:' + report.owner + ':' + sid + ':';
    const local = new Map(), prior = new Map(), pastSignatures = new Map(), solved = new Map();
    const issued = 'lessonIssued:' + report.owner + ':' + sid + ':';
    const remember = (sig, at) => {
      if (sig) pastSignatures.set(sig, Math.max(at || 0, pastSignatures.get(sig) || 0));
    };
    const rememberSolved = (key, at) => {
      if (key?.startsWith('fipi:') && at > (solved.get(key) || 0)) solved.set(key, at);
    };
    for (const key of Object.keys(localStorage)) if (key.startsWith(issued))
      remember(key.slice(issued.length), Number(localStorage.getItem(key)));
    const lessonPrefix = prefix + report.reportId + ':';
    let incomplete = !report.homeworkVersion, rows = [];
    for (const storageKey of Object.keys(localStorage).filter(k => k.startsWith(prefix))){
      let batch;
      try { batch = JSON.parse(localStorage.getItem(storageKey)); } catch { incomplete = true; continue; }
      if (storageKey === lessonPrefix + 'partial') { incomplete = true; continue; }
      for (const item of Object.values(batch || {})){
        const key = norm(item.key);
        if (item.solved) rememberSolved(key, item.at);
        if (!prior.has(key) || item.at > prior.get(key).at)
          prior.set(key, { at:item.at, event:item.worked ? 'ok' : 'board' });
        remember(item.sig, item.at);
        remember(item.answerSig, item.at);
        if (!storageKey.startsWith(lessonPrefix)) continue;
        const old = local.get(item.instance);
        if (old) { old.worked ||= item.worked; old.at = Math.min(old.at, item.at); }
        else local.set(item.instance, item);
      }
    }
    try { rows = await m.fetchLog(sid); await m.loadLog(sid, rows); } catch { incomplete = true; }
    const queue = m?.queue?.().filter(r => r.student_id === sid) || [];
    const legacy = new Map();
    // Старая история не различает разные числа одного генератора.
    for (const r of [...rows, ...queue]){
      const key = norm(r.task_key), t = Date.parse(r.at);
      if (r.event === 'ok') rememberSolved(key, t);
      if (!prior.has(key) || t > prior.get(key).at) prior.set(key, { at:t, event:r.event });
      // У занятия без времени в этот день могли быть и другие уроки ученика.
      if (report.dateOnly && r.lesson_id !== report.lessonId) continue;
      if (report.homeworkVersion || r.event === 'hw' || t < report.startedAt || t > report.endedAt ||
          r.lesson_id && report.lessonId && r.lesson_id !== report.lessonId) continue;
      const old = legacy.get(key);
      legacy.set(key, { key:r.task_key, page:r.source === 'trainer' ? r.src_ref : '',
        worked:!!old?.worked || r.event !== 'board', at:Math.min(old?.at || t, t) });
    }
    for (const key of m?.keys({ studentId:sid }) || []){
      const normalized = norm(key);
      if (prior.has(normalized) && (!normalized.startsWith('fipi:') || solved.has(normalized))) continue;
      const entry = m.summary(key, { studentId:sid });
      rememberSolved(normalized, entry?.ok?.last);
      const last = entry?.events?.at(-1);
      if (last && !prior.has(normalized)) prior.set(normalized, { at:last.at, event:last.event });
    }
    const items = [...(report.homeworkVersion ? local : legacy).values()].sort((a, b) => a.at - b.at);
    return { items, prior, incomplete, pastSignatures, solved, studentId:sid };
  }

  // По умолчанию сохраняем тип. Соседние типы одного номера доступны
  // только при явном выборе массовой замены.
  function groups(index){
    const bank = new Map(), generated = new Map(), byNumber = new Map();
    for (const [line, row] of Object.entries(index)){
      const [slug, number] = line.split('|'), n = number ? Number(number) : null;
      const exam = TaskKey.examOf(slug);
      const rowGroups = [];
      for (const proto of row.protos){
        const group = { slug, n, proto };
        rowGroups.push(group);
        const k = 'gen:' + slug + ':' + proto.id;
        if (!generated.has(k)) generated.set(k, []);
        generated.get(k).push(group);
        for (const id of proto.fipi || []) if (id && exam){
          const key = norm('fipi:' + exam + ':' + id);
          if (!bank.has(key)) bank.set(key, []);
          bank.get(key).push(group);
        }
      }
      byNumber.set(line, rowGroups);
    }
    function matchesFor(item, strict){
      const list = bank.get(norm(item.key)) || generated.get(item.key) ||
        generated.get('gen:' + TaskKey.canonPage(item.page) + ':' + item.proto) || [];
      const family = list.filter(g => (!item.page || TaskKey.canonPage(item.page) === g.slug) &&
        (item.n == null || g.n == null || g.n === Number(item.n)));
      return family.length || strict ? family : list;
    }
    function groupFor(item){
      const matches = matchesFor(item, false);
      return matches.find(g => g.proto.id === item.proto) || (matches.length === 1 ? matches[0] : null);
    }
    async function groupsForNumber(item){
      if (!item) return null;
      const matches = matchesFor(item, true);
      const exact = matches.filter(g => g.proto.id === item.proto);
      const source = exact.length ? exact : matches;
      const [first] = source;
      if (first && source.some(g => g.slug !== first.slug || g.n !== first.n)) return null;
      const page = item.page || item.recipe?.tid;
      const slug = first?.slug || TaskKey.canonPage(page);
      const alias = slug !== page && /^(?:ege|egeb|oge|soc|soce|eng|phys|inf|rus|ruse)(\d+)$/.exec(page);
      const n = first?.n ?? (Number(item.n ?? alias?.[1]) || null);
      // Задание могло исчезнуть из банка. Номер из истории всё ещё
      // позволяет искать замену, если каталог подтверждает эту страницу.
      let siblings = byNumber.get(slug + '|' + (n ?? '')) || byNumber.get(slug + '|');
      if (!siblings) return null;
      // Два тренажёра ОГЭ содержат несколько номеров на одной странице.
      if (slug === 'oge1_5' || slug === 'oge15_18'){
        const geometry = slug === 'oge15_18';
        if (geometry && !window.GEOM_KINDS) await import('./oge15_18-kinds.js');
        const numberOf = ({ proto:{ id } }) => {
          if (!geometry) return Number(/_t([1-5])$/.exec(id)?.[1]);
          return id === 'grid' || id.startsWith('fipi18_') ? 18 : window.GEOM_KINDS?.byId[id]?.n;
        };
        const number = first ? numberOf(first) : n;
        if (!number || source.some(g => numberOf(g) !== number)) return null;
        siblings = siblings.filter(g => numberOf(g) === number);
      }
      return { slug, source:source.length ? source : siblings.filter(g => g.proto.id === item.proto), siblings };
    }
    // В закешированных редакторах прежних выпусков встречаются оба способа
    // подключения каталога: вызов функции и распаковка её свойств.
    return Object.assign(groupFor, { groupFor, groupsForNumber });
  }

  function signature(block){
    const { exact, gen, task } = block;
    const snap = gen?.snap;
    return StudentMemory.homeworkSignature(exact?.curTask || exact?.P || exact?.task ||
      snap?.curTask || snap?.P || snap?.task || StudentMemory.lessonAnswer(task));
  }

  async function pick(item, env, blocks, previous, freshGroup){
    const { groupFor, prior, items, materialize, fromRecipe } = env;
    const group = freshGroup || groupFor(item);
    const excluded = new Set([...items, ...blocks].map(x => norm(x.key || x.tkey)));
    if (previous?.tkey) excluded.add(norm(previous.tkey));
    const signatures = new Set([...items.flatMap(x => [x.sig, x.answerSig]), ...blocks.map(b =>
      b._lessonSig || (b.task && !b.tkey?.startsWith('fipi:') ? signature(b) : '')), previous?._lessonSig].filter(Boolean));
    const options = [];
    if (group){
      const exam = TaskKey.examOf(group.slug);
      (group.proto.fipi || []).forEach((id, pos) => {
        const key = norm('fipi:' + exam + ':' + id);
        if (id && !excluded.has(key)) options.push({ key, pos, last:prior.get(key) });
      });
    }
    options.sort((a, b) => (a.last?.at || 0) - (b.last?.at || 0));
    let failure;
    for (const fresh of options.filter(c => !c.last)){
      try { return { block:await materialize(group, fresh.pos), note:'' }; }
      catch (err) {
        if (!freshGroup) throw err;
        failure = err;
      }
    }
    let generatedRepeat = null;
    if (group?.proto.hasGen || !group && item.recipe){
      for (let tryNo = 0; tryNo < 3; tryNo++){
        let block;
        try { block = group ? await materialize(group, group.proto.fipi.length + tryNo) : await fromRecipe(item.recipe); }
        catch (err) { failure = err; break; }
        if (!block || excluded.has(norm(block.tkey)) && block.tkey?.startsWith('fipi:')) continue;
        const sig = block._lessonSig;
        // У выбора ответа одинаковый номер кнопки встречается у разных условий.
        // Для таких примеров сверяем само задание по sig, включая старые записи урока.
        const answerSig = block.task?.kind === 'choice' ? '' : StudentMemory.homeworkSignature(StudentMemory.lessonAnswer(block.task));
        if (!sig || signatures.has(sig) || signatures.has(answerSig)) continue;
        const last = env.pastSignatures.get(sig);
        if (last){
          if (!generatedRepeat || last < generatedRepeat.at) generatedRepeat = { at:last, block };
          continue;
        }
        if (env.pastSignatures.has(answerSig)) continue;
        if (block.tkey?.startsWith('fipi:') && prior.has(norm(block.tkey))) continue;
        return { block, note:freshGroup ? '' : 'Другой пример того же типа · из конструктора' };
      }
    }
    if (freshGroup){
      if (failure) throw failure;
      return null;
    }
    const repeat = options[0];
    if (generatedRepeat && (!repeat || generatedRepeat.at < repeat.last.at))
      return { block:generatedRepeat.block, note:'Из конструктора · встречалось ' + date(generatedRepeat.at) };
    if (!repeat) return null;
    const where = repeat.last.event === 'hw' ? 'Было в домашней работе' : 'Встречалось';
    return { block:await materialize(group, repeat.pos), note:where + ' ' + date(repeat.last.at) };
  }

  async function pickReplacement(item, env, blocks, useSolved){
    const number = await env.groupsForNumber(item);
    if (!number) return null;
    const { slug, source, siblings } = number;
    let failure;
    if (useSolved){
      const used = new Set(blocks.map(b => norm(b.tkey)));
      const original = norm(item.key);
      const exam = TaskKey.examOf(slug);
      const options = siblings.flatMap(group => (group.proto.fipi || []).flatMap((id, pos) => {
        const key = norm('fipi:' + exam + ':' + id);
        const at = env.solved.get(key);
        return id && at && !used.has(key) ? [{ group, key, pos, at }] : [];
      }));
      // По возможности выбираем другое решённое условие. Если такого нет,
      // для повторения подходит и исходное, если ученик решил его верно.
      options.sort((a, b) => Number(a.key === original) - Number(b.key === original) || a.at - b.at);
      for (const { group, key, pos, at } of options){
        try {
          const block = await env.materialize(group, pos);
          if (norm(block.tkey) === key) return { block, group, note:'Решено ранее · ' + date(at) };
        } catch (err) { failure = err; }
      }
    } else {
      for (const group of siblings){
        if (source.includes(group)) continue;
        try {
          const hit = await pick(item, env, blocks, null, group);
          if (hit) return { ...hit, group, note:'Другой тип того же номера' };
        } catch (err) { failure = err; }
      }
    }
    if (failure) throw failure;
    return null;
  }
  window.LessonHomework = { lessonId, lessons, scheduledLesson, draft, writeDraft, history, groups, pick, pickReplacement, signature, cardParts };
})();
