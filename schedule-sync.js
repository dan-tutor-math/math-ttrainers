/* ==========================================================
   schedule-sync.js — двусторонняя синхронизация кабинета со старым
   приложением расписания Даниила (задача В5, cabinet-plan.md).

   Устройство (claude-notes/schedule-audit.md, «Двусторонняя синхронизация»):
   старое приложение — Cloudflare Worker, всё состояние — один JSON, API
   /data: GET {rev, data}, PUT {base, data} → {ok, rev} или 409 со свежими
   данными. Кабинет для него — ещё одно «устройство»: читает, сводит, пишет.

   Сведение трёхстороннее, как mergeStates в старом приложении:
   база (последнее согласованное, ext_sync.base) / кабинет / старое.
   Единица сведения — «раздел»:
     d:ГГГГ-ММ-ДД — день расписания (только окно: PAST_DAYS назад и всё
                    будущее; давние дни никто не правит, а база не пухнет);
     s:<имя>      — ученик (имя и архив);
     t:<id>       — шаблон недели целиком;
     p:<id>       — устойчивая пара / группа кабинета (в старом — поле pairs,
                    старое приложение его только хранит);
     a            — активный шаблон;
     $:<id>       — оплата (В4(в)): id оплаты старого = payments.ext_id;
     x:ГГГГ-ММ-ДД — ручной итог дня (day_totals ↔ total дня старого; нет строки /
                    total: null — доход дня считается из отметок), только окно;
     r:<имя>      — ставки ученика (price + rates старого ↔ student_rates) и
                    «как платит» (students.pay_mode ↔ payMode у ученика старого).
   Менял только кабинет — берём кабинет, только старое — старое, оба — спрашиваем
   (показываем оба варианта). Удаление оплаты в одном месте — тоже вопрос:
   деньги молча не пропадают. Группы дохода (incomeGroups) не сводятся — остаются в старом как есть: PUT берёт присланное
   состояние целиком и меняет только свои разделы.

   Оплаты (claude-notes/payments-audit.md, раздел 3 «… синхронизация (В5)»):
   старое хранит абонемент с вычисляемыми полями (closed auto, closedFor,
   remind, keepOpen) — они не сводятся, обе стороны считают их сами по одним
   правилам (payments.js, шапка). Ручной конец «Абонемент истёк» (closedBy =
   manual) = end_on. Перенос перебора carry/carryTo = правка adjust: в разделе
   хранится итоговая правка j = adj − унесённое + принесённое, а при записи в
   старое adj подбирается так, чтобы с его carry вышло то же j. Разовые оплаты
   кабинета («оплатил» у занятия, деньги в счёт занятий) в старое не уходят: там
   любая оплата — абонемент, и она закрыла бы прошлый.
   Флаги преподавателя в скобках у имени («Маша (пробное)») ↔ lesson_students.flags
   по названию флага (третий элемент участника в разделе дня — только если флаги
   есть, чтобы база, сохранённая до В4(в), не поменялась). Незнакомые скобки
   («(онлайн)») — пометка старого, при записи сохраняются.

   Сравниваем не сырые строки старого, а их смысл (rowNorm): время в минутах,
   длительность, формат, имена и статусы. Поэтому цвет полупараллелки, пометки
   в скобках у имени и пустые строки-окна («развернуть все часы») не считаются
   правкой и при записи сохраняются: строка, смысл которой не менялся, уходит
   обратно как была.

   Код доступа к старому приложению хранится ТОЛЬКО в localStorage этого
   браузера и уходит только в заголовке x-code к адресу старого приложения.
   В Supabase (teacher_settings, ext_sync) его нет и быть не должно.

   Ученики (16.11, «ученики не совпадают»): источник правды — список учеников
   старого. Каждому ученику старого кабинет выдаёт постоянный id (поле id у
   ученика в старом, старое приложение его просто хранит), раздел ученика —
   s:<id старого>, а связь id старого → students.id лежит в базе сведения
   (ext_sync.base.link). По имени ученика узнаём только один раз — при первой
   привязке, и только если совпадение одно; дальше переименование, архив и
   «Вернуть» в любом месте идут по id и не плодят новых записей. Раньше раздел
   был s:<имя>: переименование в старом вместе с любой другой правкой учеников
   отправляло ученика кабинета в архив, а новое имя — в «завести ученика» (дубль).
   Ученики старого (и архивные — сразу в архив) заводятся в кабинете сами; если
   в кабинете есть похожий непривязанный ученик («Андрей» ~ «Андрей Ребенков»),
   не заводим, а показываем пару — решает преподаватель (связать / завести).
   Похожие ученики внутри кабинета — список пар, слияние только по кнопке.
   Имя в строке расписания старого → ученик старого → по связи ученик кабинета.
   Незнакомое имя только в строках — гость и предложение завести ученика.
   Переименовали ученика в кабинете — переименовываем и в старом: в строках,
   шаблонах, оплатах, как «Переименовать везде» старого приложения.
   ========================================================== */
(function(){
  'use strict';
  const C = window.CabinetCloud, SC = window.ScheduleCloud;
  const SOURCE = 'old_app';
  const LS_URL = 'cabinet:sync:url', LS_CODE = 'cabinet:sync:code', LS_SKIP = 'cabinet:sync:guests';
  const PAST_DAYS = 62;
  const EVERY_MS = 3 * 60 * 1000;
  const FORMATS = ['single', 'pair', 'group', 'semi'];
  const GROUP_FORMATS = ['pair', 'group', 'semi'];
  const ST = ['plan', 'done', 'skip', 'move'];
  const DEF_DUR = 60;                   // в старом строка без dur — час
  const LCOLS = 'id, day, start_min, dur_min, format, is_event, title, group_id, ext_id';
  const PCOLS = 'id, lesson_id, student_id, guest_name, status, pos';
  const SCOLS = 'id, name, ext_name, archived_at';
  const PAYCOLS = 'id, student_id, guest_name, kind, paid_on, amount, lessons, burn, start_on, end_on, adjust, lesson_student_id, payer, archived_at, ext_id';
  const RATECOLS = 'id, student_id, valid_from, price, per_week, monthly';
  const FIRST_RATE = '2000-01-01';      // «с самого начала»: у первой ставки старого нет даты
  const CLOSE_KEYS = ['closed', 'closedBy', 'closedFor', 'carry', 'carryTo', 'overOk'];   // как в старом
  // денежные разделы: импортируются вместе, с предпросмотром оплат
  const PAYK = k => k.startsWith('$:') || k.startsWith('r:') || k.startsWith('x:');
  // флаги преподавателя текущего прохода: id ↔ название (teacher_settings.pay.flags)
  let FL = { byId: {}, byName: {}, list: [] };

  /* ── мелочи ── */
  const pad = n => (n < 10 ? '0' : '') + n;
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
  const today = () => ymd(new Date());
  const copy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  // сравнение по смыслу, без порядка ключей: база сведения лежит в jsonb, а
  // Postgres переставляет ключи объектов — иначе после чтения базы любой
  // день казался «изменённым в кабинете» и правка в старом давала ложный конфликт
  const stable = x => (Array.isArray(x) ? x.map(stable)
    : x && typeof x === 'object' ? Object.keys(x).sort().reduce((o, k) => { o[k] = stable(x[k]); return o; }, {}) : x);
  const eq = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const rid = p => (p || 'r') + Math.random().toString(36).slice(2, 10);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const sortN = list => list.sort(byId);
  const keysOf = (...objs) => Array.from(new Set([].concat(...objs.map(o => Object.keys(o || {})))));

  /* ══ строки старого приложения (те же правила, что в index.ts) ══ */
  const splitNames = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
  const stName = x => String(x || '').replace(/\([^)]*\)/g, '').trim();
  const nkey = x => stName(x).toLowerCase();
  function timeMin(t){
    const m = /^(\d{1,2}):?(\d{2})?/.exec(String(t || '').trim());
    if (!m) return null;
    const v = Number(m[1]) * 60 + Number(m[2] || 0);
    return v <= 1439 ? v : null;
  }
  const stOf = r => (ST.indexOf(r && r.st) >= 0 ? r.st : 'plan');
  function stOfName(r, x){ const m = r && r.sts, v = m && m[nkey(x)]; return ST.indexOf(v) >= 0 ? v : stOf(r); }
  const defFmt = n => (n >= 3 ? 'group' : n === 2 ? 'pair' : 'single');
  const durOf = v => { const n = Math.round(Number(v)); return n >= 5 && n <= 720 ? n : DEF_DUR; };
  // строка с занятием или событием; пустая строка — окно «развернуть все часы»
  const isLessonRow = r => !!r && (!!r.ev || splitNames(r.names).some(x => stName(x)));

  // скобки у имени: известные флаги преподавателя и прочие пометки старого
  const parens = raw => (String(raw || '').match(/\([^)]*\)/g) || []).map(x => x.slice(1, -1).trim());
  const flagNames = names => Array.from(new Set(names.filter(Boolean))).sort();
  const flagsOfRaw = raw => flagNames(parens(raw).map(t => FL.byId[FL.byName[norm(t)]]));
  function withFlags(raw, n, fl){
    const keep = parens(raw).filter(t => !FL.byName[norm(t)]);
    return [n].concat(keep.map(t => '(' + t + ')'), fl.map(f => '(' + f + ')')).join(' ');
  }
  // участник раздела дня: [имя, статус] или [имя, статус, [флаги]]
  function part(n, st, fl){ const e = [n, st]; if (fl && fl.length) e.push(fl); return e; }

  // смысл строки: из него и в него переводится занятие кабинета
  function rowNorm(r, withSt){
    const ev = !!r.ev, seen = {}, names = [];
    if (!ev) splitNames(r.names).forEach(x => { const n = stName(x); if (n && !seen[norm(n)]) { seen[norm(n)] = 1; names.push([n, x]); } });
    const f = ev ? 'single' : r.stg ? 'semi' : FORMATS.indexOf(r.fmt) >= 0 ? r.fmt : defFmt(names.length);
    return { id: r.id || null, t: timeMin(r.time), d: durOf(r.dur), f, ev, ti: ev ? String(r.names || '').trim() : '',
      p: names.map(([n, x]) => (withSt ? part(n, stOfName(r, n), flagsOfRaw(x)) : [n, 'plan'])), g: r.grp || null };
  }
  const sameLesson = (b, n) => b.t === n.t && !!b.ev === !!n.ev && eq(b.p.map(x => norm(x[0])), n.p.map(x => norm(x[0])));

  // строки → занятия. Строке без id (заведена до новой версии Worker) даём id:
  // то же время и имена, что у занятия базы, — его id, иначе новый. Повтор id
  // (строку скопировали старым способом) — тоже новый. Сырые строки при этом
  // меняются — тогда их нужно записать обратно (mark)
  function rowsToN(rows, withSt, baseList, mark){
    const used = {}, out = [];
    (rows || []).forEach(r => { if (isLessonRow(r) && r.id) used[r.id] = (used[r.id] || 0) + 1; });
    const pool = (baseList || []).filter(b => !used[b.id]);
    const seen = {};
    (rows || []).forEach(r => {
      if (!isLessonRow(r)) return;
      if (!r.id || seen[r.id]) {
        const n0 = rowNorm(r, withSt);
        const i = pool.findIndex(b => sameLesson(b, n0));
        r.id = i >= 0 ? pool.splice(i, 1)[0].id : rid();
        mark();
      }
      seen[r.id] = 1;
      out.push(rowNorm(r, withSt));
    });
    return sortN(out);
  }

  // занятие → строка. Смысл не изменился — строка уходит как была; иначе
  // правим только изменившееся, остальное (цвет, скобки у имён) не трогаем
  function rowFrom(l, prev, withSt){
    if (prev && eq(rowNorm(prev, withSt), l)) return prev;
    const o = prev ? copy(prev) : { time: '', names: '' };
    o.id = l.id;
    if (!(prev && timeMin(prev.time) === l.t)) o.time = l.t == null ? '' : hm(l.t);
    if ((o.dur ? durOf(o.dur) : DEF_DUR) !== l.d) { if (l.d === DEF_DUR) delete o.dur; else o.dur = l.d; }
    if (l.g) o.grp = l.g; else delete o.grp;
    if (l.ev) {
      o.ev = true;
      o.names = l.ti;
      delete o.sts; delete o.fmt;
      return o;
    }
    delete o.ev;
    const prevRaw = prev && !prev.ev ? splitNames(prev.names).filter(x => stName(x)) : [];
    const want = l.p.map(x => x[0]);
    // имя уходит как было, пока его флаги не менялись; иначе — имя, чужие
    // пометки в скобках и флаги из кабинета
    const wantRaw = l.p.map(x => {
      const raw = prevRaw.find(r0 => stName(r0) === x[0]);
      if (!withSt) return raw || x[0];
      const fl = x[2] || [];
      return raw && eq(flagsOfRaw(raw), fl) ? raw : withFlags(raw || x[0], x[0], fl);
    });
    if (!eq(prevRaw, wantRaw)) o.names = wantRaw.join(', ');
    if (withSt) {
      const sts = l.p.map(x => x[1]);
      if (!eq(want.map(n => stOfName(o, n)), sts)) {
        const cnt = {};
        sts.forEach(s => { cnt[s] = (cnt[s] || 0) + 1; });
        const main = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 'plan';
        if (main === 'plan') delete o.st; else o.st = main;
        delete o.sts;
        want.forEach((n, i) => { if (sts[i] !== main) { o.sts = o.sts || {}; o.sts[nkey(n)] = sts[i]; } });
      }
    }
    if (l.f === 'semi') { o.stg = true; delete o.fmt; }
    else {
      if (o.stg) { delete o.stg; delete o.stgB; delete o.stgC; }
      if (l.f === defFmt(want.length)) delete o.fmt; else o.fmt = l.f;
    }
    return o;
  }

  // день (или день шаблона) целиком: порядок строк старого сохраняем — на нём
  // держатся полупараллелки; новые встают по времени, на место пустого окна
  function buildRows(lessons, prevRows, withSt){
    const want = {};
    lessons.forEach(l => { want[l.id] = l; });
    const used = {}, out = [];
    (prevRows || []).forEach(r => {
      if (!isLessonRow(r)) { out.push(r); return; }
      const l = r.id && want[r.id];
      if (!l || used[l.id]) return;
      used[l.id] = 1;
      out.push(rowFrom(l, r, withSt));
    });
    const tOf = r => { const t = timeMin(r.time); return t == null ? 1e9 : t; };
    lessons.filter(l => !used[l.id]).sort((a, b) => (a.t == null ? 1e9 : a.t) - (b.t == null ? 1e9 : b.t)).forEach(l => {
      const row = rowFrom(l, null, withSt), t = l.t == null ? 1e9 : l.t;
      const hole = out.findIndex(r => !isLessonRow(r) && !r.ev && l.t != null && timeMin(r.time) === l.t);
      if (hole >= 0) { out[hole] = row; return; }
      const at = out.findIndex(r => tOf(r) > t);
      if (at < 0) out.push(row); else out.splice(at, 0, row);
    });
    return out;
  }

  // «Переименовать везде» старого приложения: строки, шаблоны, оплаты, группы дохода
  function renameRaw(raw, from, to){
    const f = norm(from);
    const fixRow = r => {
      if (!r || r.ev) return;
      let hit = false;
      r.names = String(r.names || '').split(',').map(part => {
        if (norm(stName(part)) !== f) return part.trim();
        hit = true;
        const paren = part.match(/\([^)]*\)/);
        return to + (paren ? ' ' + paren[0] : '');
      }).filter(x => x !== '').join(', ');
      // личный статус в параллели хранится по имени — переносим
      if (hit && r.sts) Object.keys(r.sts).forEach(k => { if (norm(k) === f) { r.sts[to.toLowerCase()] = r.sts[k]; delete r.sts[k]; } });
    };
    Object.values(raw.schedule || {}).forEach(d => (d && d.rows || []).forEach(fixRow));
    (raw.templates || []).forEach(t => (t.days || []).forEach(rows => (rows || []).forEach(fixRow)));
    (raw.students || []).forEach(s => { if (norm(s.name) === f) s.name = to; });
    (raw.payments || []).forEach(p => { if (norm(p.student) === f) p.student = to; });
    (raw.incomeGroups || []).forEach(g => { g.members = (g.members || []).map(m => (norm(m) === f ? to : m)); });
    (raw.pairs || []).forEach(g => { g.members = (g.members || []).map(m => (norm(m) === f ? to : m)); });
  }
  function renameUnits(U, from, to){
    const f = norm(from);
    const fixP = p => p.forEach(x => { if (norm(x[0]) === f) x[0] = to; });
    Object.keys(U).forEach(k => {
      const v = U[k];
      if (k.startsWith('d:')) v.forEach(l => fixP(l.p));
      else if (k.startsWith('t:')) v.days.forEach(ls => ls.forEach(l => fixP(l.p)));
      else if (k.startsWith('p:')) v.m = v.m.map(m => (norm(m) === f ? to : m));
      else if (k.startsWith('$:') && v && norm(v.s) === f) v.s = to;
    });
    if (U['s:' + f]) { const v = U['s:' + f]; delete U['s:' + f]; v.n = to; U['s:' + norm(to)] = v; }
    if (U['r:' + f]) { U['r:' + norm(to)] = U['r:' + f]; delete U['r:' + f]; }
  }

  /* ══ деньги: оплаты и ставки в смысле раздела ══ */
  // число из поля старого: там строки («1500», «1 500», «»); пусто — null
  function num(v){
    if (v == null) return null;
    const s = String(v).replace(/[\s ]/g, '').replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    return isFinite(n) ? n : null;
  }
  const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  // оплата: l = null — разовая (деньги), иначе абонемент на l занятий
  function payUnit(o){
    const l = num(o.l) >= 1 ? clamp(Math.round(num(o.l)), 1, 500) : null;
    const e = l && isDay(o.e) ? o.e : null;
    return { s: String(o.s || '').trim(), pa: String(o.pa || '').trim(), d: o.d, a: Math.max(0, Math.round((num(o.a) || 0) * 100) / 100), l,
      st: l && isDay(o.st) ? o.st : null, e, b: e && o.b === 'date' ? 'date' : null,
      j: l ? clamp(Math.round(num(o.j) || 0), -500, 500) : 0, ar: o.ar ? (isDay(o.ar) ? o.ar : FIRST_RATE) : null };
  }
  // перенос перебора старого (carry/carryTo) — как carryOut/carryIn в index.ts,
  // только без «не больше перебора»: перебор считается по расписанию, а
  // переносят его ровно таким, каким он был в момент переноса
  function carryOutS(p, list){
    if (!p.closed || !p.carryTo) return 0;
    const t = list.find(x => x && x.id === p.carryTo);
    if (!t || norm(t.student) !== norm(p.student) || !t.date || t.date <= p.date) return 0;
    return Math.max(0, num(p.carry) || 0);
  }
  const carryInS = (p, list) => list.reduce((n, q) => n + (q && q !== p && p.id && q.carryTo === p.id && norm(q.student) === norm(p.student) ? carryOutS(q, list) : 0), 0);
  function oldPayUnit(p, list){
    return payUnit({ s: p.student, pa: p.parent, d: p.date, a: p.amount, l: p.lessons, st: p.start,
      e: p.closed && p.closedBy === 'manual' ? p.closed : null, b: p.burn,
      j: (num(p.adj) || 0) - carryOutS(p, list) + carryInS(p, list), ar: p.arch });
  }
  // ставки: v = [[с какого дня | null — «с самого начала», цена], …] по возрастанию;
  // соседние одинаковые цены склеены, как tidyRates в старом
  function tidyV(v){
    const out = [];
    v.forEach(x => { const last = out[out.length - 1]; if (last && (last[1] === x[1] || last[0] === x[0])) { if (last[0] === x[0]) last[1] = x[1]; return; } out.push([x[0], x[1]]); });
    return out;
  }
  function rateUnit(v, w, m, pm){
    v = tidyV(v);
    if (!v.length && !pm) return undefined;
    return { v, w: v.length && w > 0 ? w : null, m: v.length && m > 0 ? m : null, pm: pm || null };
  }
  const modeOk = x => (x === 'pack' || x === 'lesson' ? x : null);
  function oldRateUnit(s){
    const hist = (s.rates || []).filter(r => r && isDay(r.until)).sort((a, b) => (a.until < b.until ? -1 : 1));
    const cur = num(s.price);
    const v = [];
    if (hist.length || cur != null) {
      let from = null;
      hist.forEach(r => { v.push([from, num(r.price) || 0]); from = r.until; });
      v.push([from, cur || 0]);
    }
    return rateUnit(v, num(s.per), num(s.monthly), modeOk(s.payMode));
  }

  /* ══ состояние старого приложения → разделы ══ */
  function remoteUnits(data, from, base, mark, pay){
    const U = {};
    if (pay) {
      ((data && data.students) || []).forEach(s => {
        const n = String((s && s.name) || '').trim();
        const u = n && oldRateUnit(s);
        if (u) U['r:' + norm(n)] = u;
      });
      Object.keys((data && data.schedule) || {}).forEach(d => {
        const t = data.schedule[d] && data.schedule[d].total;
        if (d >= from && isDay(d) && t != null && t !== '' && num(t) != null) U['x:' + d] = Math.max(0, Math.round(num(t) * 100) / 100);
      });
      // оплата без ученика или даты — недописанная строка таблицы старого, её не сводим
      const list = (data && data.payments) || [], seen = {};
      list.forEach(p => {
        if (!p || !String(p.student || '').trim() || !isDay(p.date)) return;
        if (!p.id || seen[p.id]) { p.id = rid('p'); mark(); }
        seen[p.id] = 1;
        U['$:' + p.id] = oldPayUnit(p, list);
      });
    }
    const sch = (data && data.schedule) || {};
    Object.keys(sch).forEach(day => {
      if (day < from || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      const ls = rowsToN(sch[day] && sch[day].rows, true, base['d:' + day], mark);
      if (ls.length) U['d:' + day] = ls;
    });
    ((data && data.students) || []).forEach(s => {
      // id ученикам старого выдаёт bindStudents до этого места
      const n = String((s && s.name) || '').trim();
      if (n && s.id) U['s:' + s.id] = { n, a: !!s.arch };
    });
    ((data && data.templates) || []).forEach(t => {
      if (!t || !t.id) return;
      const bt = base['t:' + t.id];
      U['t:' + t.id] = { n: String(t.name || ''), days: [0, 1, 2, 3, 4, 5, 6].map(i => rowsToN((t.days || [])[i], false, bt && bt.days[i], mark)) };
    });
    ((data && data.pairs) || []).forEach(p => {
      if (p && p.id) U['p:' + p.id] = { n: String(p.name || ''), f: GROUP_FORMATS.indexOf(p.fmt) >= 0 ? p.fmt : 'pair', d: p.dur || null, m: (p.members || []).slice() };
    });
    if (data && data.activeTpl) U.a = data.activeTpl;
    return U;
  }

  /* ══ кабинет: загрузка и разделы ══ */
  function need(){ const c = C && C.client(); if (!c) throw new C.CabinetError({ message: 'no_config' }); return c; }
  async function run(p){
    let res;
    try { res = await p; } catch (e) { throw new C.CabinetError(e); }
    if (res.error) throw new C.CabinetError(res.error);
    return res.data;
  }
  async function peopleOf(table, key, ids, cols){
    let out = [];
    for (let i = 0; i < ids.length; i += 100) out = out.concat(await run(need().from(table).select(cols).in(key, ids.slice(i, i + 100))) || []);
    return out;
  }
  async function pageAll(make){
    let out = [];
    for (let a = 0; ; a += 1000) {
      const part = await run(make().range(a, a + 999)) || [];
      out = out.concat(part);
      if (part.length < 1000) return out;
    }
  }
  const missing = e => !!(window.Payments && window.Payments.missing(e));
  // оплаты, ставки, способ оплаты и флаги. Файл cabinet-payments.sql не
  // выполнен — таблиц нет: тогда денежные разделы не сводятся вовсе (payOn)
  async function loadPay(c){
    try {
      const pays = await pageAll(() => c.from('payments').select(PAYCOLS).order('paid_on', { ascending: true }));
      const rates = await pageAll(() => c.from('student_rates').select(RATECOLS).order('valid_from', { ascending: true }));
      const modes = await pageAll(() => c.from('students').select('id, pay_mode').order('id', { ascending: true }));
      const ratesBy = {}, modeBy = {};
      rates.forEach(r => { (ratesBy[r.student_id] = ratesBy[r.student_id] || []).push(r); });
      modes.forEach(m => { modeBy[m.id] = modeOk(m.pay_mode); });
      let settings = null;
      try { settings = await C.getSettings(); } catch (e) { settings = null; }
      // ручной итог дня — таблица В4(б) (cabinet-stats.sql); нет таблицы — не сводим
      let totals = null;
      try { totals = await pageAll(() => c.from('day_totals').select('id, day, amount').order('day', { ascending: true })); }
      catch (e) { if (!missing(e)) throw e; }
      return { pays, ratesBy, modeBy, settings: settings || {}, totals };
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
  }
  function setFlags(settings){
    FL = { byId: {}, byName: {}, list: [] };
    const fl = (settings && settings.pay && Array.isArray(settings.pay.flags)) ? settings.pay.flags : [];
    fl.forEach(f => {
      const n = String((f && f.name) || '').trim();
      if (!f || !f.id || !n || FL.byName[norm(n)]) return;
      FL.byId[f.id] = n; FL.byName[norm(n)] = f.id; FL.list.push({ name: n, free: !!f.free });
    });
  }
  async function loadCab(from){
    const c = need();
    const students = await run(c.from('students').select(SCOLS)) || [];
    students.forEach(s => { s._orig = { name: s.name, ext_name: s.ext_name || null, archived_at: s.archived_at || null }; });
    const pay = await loadPay(c);
    setFlags(pay && pay.settings);
    // PostgREST отдаёт не больше 1000 строк за раз — листаем
    let lessons = [];
    for (let a = 0; ; a += 1000) {
      const part = await run(c.from('lessons').select(LCOLS).gte('day', from).order('day', { ascending: true }).range(a, a + 999)) || [];
      lessons = lessons.concat(part);
      if (part.length < 1000) break;
    }
    const ppl = await peopleOf('lesson_students', 'lesson_id', lessons.map(l => l.id), PCOLS + (pay ? ', flags' : ''));
    const pBy = {};
    ppl.forEach(p => { (pBy[p.lesson_id] = pBy[p.lesson_id] || []).push(p); });
    lessons.forEach(l => { l.people = (pBy[l.id] || []).sort((a, b) => a.pos - b.pos); });
    const groups = await run(c.from('student_groups').select('id, name, format, dur_min, archived_at, ext_id')) || [];
    const mem = await peopleOf('student_group_members', 'group_id', groups.map(g => g.id), 'group_id, student_id, pos');
    groups.forEach(g => { g.members = mem.filter(m => m.group_id === g.id).sort((a, b) => a.pos - b.pos).map(m => m.student_id); });
    const tpls = await run(c.from('week_templates').select('id, name, is_active, pos, ext_id')) || [];
    const slots = await peopleOf('template_slots', 'template_id', tpls.map(t => t.id), 'id, template_id, weekday, start_min, dur_min, format, is_event, title, group_id, pos, ext_id');
    const sp = await peopleOf('template_slot_students', 'slot_id', slots.map(s => s.id), 'id, slot_id, student_id, guest_name, pos');
    slots.forEach(s => { s.people = sp.filter(p => p.slot_id === s.id).sort((a, b) => a.pos - b.pos); });
    tpls.forEach(t => { t.slots = slots.filter(s => s.template_id === t.id); });
    const sync = await run(c.from('ext_sync').select('rev, base, synced_at').eq('source', SOURCE).maybeSingle());
    const bb = (sync && sync.base) || {};
    const cab = { students, lessons, groups, tpls, sync, newExt: [], pay, payOn: !!pay,
      link: Object.assign({}, bb.link || {}), sep: Object.assign({}, bb.sep || {}), hold: {}, create: [], pend: [] };
    reindex(cab);
    return cab;
  }
  function reindex(cab){
    cab.byId = {};
    cab.students.forEach(s => { cab.byId[s.id] = s; });
  }
  // имя из строки старого → ученик кабинета: сперва ученик старого с этим
  // именем и его связь по id (U — разделы, где есть s:<id>), потом ext_name,
  // потом имя. При одинаковых именах берём того, кто не в архиве: в строки
  // расписания пишут действующих учеников
  function resolver(cab, U){
    const byOld = {}, ext = {}, nm = {};
    const put = (o, k, s) => { if (!o[k] || (o[k].archived_at && !s.archived_at)) o[k] = s; };
    if (U && cab.link) Object.keys(U).forEach(k => {
      if (!k.startsWith('s:') || !U[k]) return;
      const s = cab.byId[cab.link[k.slice(2)]];
      if (s) put(byOld, norm(U[k].n), s);
    });
    cab.students.forEach(s => { if (s.ext_name) put(ext, norm(s.ext_name), s); });
    cab.students.forEach(s => put(nm, norm(s.name), s));
    return name => byOld[norm(name)] || ext[norm(name)] || nm[norm(name)] || null;
  }

  /* ══ ученики: постоянный id старого ↔ ученик кабинета ══ */
  const SID = () => rid('u');
  const sameN = (a, b) => !!norm(a) && norm(a) === norm(b);
  // «похожие» имена: первое слово то же, остальные слова одного — начала слов
  // другого («Андрей» ~ «Андрей Ребенков», «Илья Гр» ~ «Илья Грачков»).
  // Цифры в конце не в счёт: «Даша2» ~ «Даша» — тоже повод спросить
  function similar(a, b){
    const w = s => norm(s).replace(/[^a-zа-я0-9 ]/g, ' ').replace(/\d+$/, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const x = w(a), y = w(b);
    if (!x.length || !y.length || x[0] !== y[0]) return false;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    return s.every((v, i) => l[i].startsWith(v));
  }
  // решения преподавателя из окна «похожие ученики» — до следующей удачной синхронизации
  const decide = { link: {}, sep: {} };

  // До сведения: id каждому ученику старого, перевод базы на s:<id>, привязка
  // новых учеников старого к кабинету и переименования по связи.
  // Возвращает { create: [id старого], pend: [{id, n, a, cands}], renamed }.
  function bindStudents(cab, raw, B, mark, legacy){
    const list = raw.students = Array.isArray(raw.students) ? raw.students : [];
    const seen = {};
    list.forEach(s => {
      if (!s || typeof s !== 'object') return;
      if (!s.id || typeof s.id !== 'string' || seen[s.id]) { s.id = SID(); mark(); }
      seen[s.id] = 1;
      // раньше кабинет писал arch: true, а старое ждёт дату («в архиве с …»
      // падало на true.split) — чиним
      if (s.arch === true) { s.arch = today(); mark(); }
    });
    // база до 16.11: разделы учеников по имени — переводим на id
    if (legacy) Object.keys(B).forEach(k => {
      if (!k.startsWith('s:')) return;
      const v = B[k]; delete B[k];
      const o = v && list.find(s => s && s.id && sameN(s.name, v.n));
      if (o && !B['s:' + o.id]) B['s:' + o.id] = v;
    });
    const L = cab.link;
    Object.keys(L).forEach(id => { if (!cab.byId[L[id]]) delete L[id]; });   // ученика кабинета удалили
    Object.keys(decide.link).forEach(id => {
      const to = decide.link[id];
      if (!cab.byId[to]) return;
      Object.keys(L).forEach(x => { if (L[x] === to) delete L[x]; });
      L[id] = to;
    });
    Object.keys(decide.sep).forEach(id => { cab.sep[id] = 1; });
    const linked = () => { const m = {}; Object.keys(L).forEach(id => { m[L[id]] = id; }); return m; };
    let of = linked();
    const create = [], pend = [];
    // «потерянные» ученики кабинета: были привязаны по имени (ext_name), а в
    // старом такого имени больше нет — скорее всего, переименован до перехода
    // на id. Кандидат для ученика старого, если тот стоит в тех же строках
    // расписания (занятие кабинета с тем же ext_id)
    const oldNames = {};
    list.forEach(o => { if (o && o.name) oldNames[norm(o.name)] = 1; });
    const rowNames = {}, hits = {};
    Object.values(raw.schedule || {}).forEach(d => (d && d.rows || []).forEach(r => { if (r && r.id && !r.ev) rowNames[r.id] = splitNames(r.names).map(x => norm(stName(x))); }));
    cab.lessons.forEach(l => {
      const ns = l.ext_id && rowNames[l.ext_id];
      if (ns) (l.people || []).forEach(p => {
        const s = p.student_id && cab.byId[p.student_id];
        if (s && s.ext_name && !oldNames[norm(s.ext_name)]) ns.forEach(n => { (hits[s.id] = hits[s.id] || {})[n] = 1; });
      });
    });
    // сперва действующие: одноимённый архивный не должен забрать связь
    const order = list.filter(s => s && s.id && String(s.name || '').trim()).sort((a, b) => (!!a.arch) - (!!b.arch));
    order.forEach(o => {
      if (L[o.id]) return;
      const n = String(o.name).trim();
      const free = cab.students.filter(s => !of[s.id]);
      let c = free.filter(s => s.ext_name && sameN(s.ext_name, n));
      if (!c.length) c = free.filter(s => sameN(s.name, n));
      if (c.length > 1) { const act = c.filter(s => !s.archived_at); if (act.length === 1) c = act; }
      if (c.length === 1) { L[o.id] = c[0].id; of = linked(); return; }
      if (!c.length && !cab.sep[o.id]) c = free.filter(s => similar(s.name, n) || (s.ext_name && similar(s.ext_name, n)) || (hits[s.id] && hits[s.id][norm(n)]));
      if (c.length) { pend.push({ id: o.id, n, a: !!o.arch, cands: c.map(s => ({ id: s.id, n: s.name, a: !!s.archived_at })) }); return; }
      create.push(o.id);
    });
    // имена связанных: правил один — берём его, оба или непонятно кто — старое
    let renamed = false;
    list.forEach(o => {
      const s = o && cab.byId[L[o.id]], on = o && String(o.name || '').trim();
      if (!s || !on || s.name === on) return;
      // связали руками («это один ученик») — имя из старого, без вопросов
      const anchor = decide.link[o.id] ? null : (B['s:' + o.id] && B['s:' + o.id].n) || s.ext_name || null;
      if (anchor && sameN(on, anchor) && !sameN(s.name, anchor) && !list.some(x => x !== o && x && sameN(x.name, s.name))) {
        renameRaw(raw, on, s.name); renameUnits(B, on, s.name);
        if (B['s:' + o.id]) B['s:' + o.id].n = s.name;
        renamed = true;
      } else {
        renameUnits(B, s.name, on);
        s.name = on;
      }
    });
    return { create, pend, renamed };
  }
  const represented = l => !!l.is_event || (l.people || []).length > 0;
  function ensureExt(cab, obj, table, prefix){
    if (!obj.ext_id) { obj.ext_id = rid(prefix); cab.newExt.push({ table, id: obj.id, ext_id: obj.ext_id }); }
    return obj.ext_id;
  }
  function cabUnits(cab, from, base, pay){
    const U = {};
    const gExt = {};
    cab.groups.forEach(g => { if (!g.archived_at) gExt[g.id] = ensureExt(cab, g, 'student_groups', 'g'); });
    const pName = p => (p.student_id ? (cab.byId[p.student_id] || {}).name : p.guest_name) || '';
    const toN = (l, withSt) => ({
      id: l.ext_id, t: l.start_min == null ? null : l.start_min, d: durOf(l.dur_min), f: l.is_event ? 'single' : (FORMATS.indexOf(l.format) >= 0 ? l.format : 'single'),
      ev: !!l.is_event, ti: l.is_event ? String(l.title || '').trim() : '',
      p: l.is_event ? [] : (l.people || []).map(p => (withSt ? part(pName(p), ST.indexOf(p.status) >= 0 ? p.status : 'plan', flagNames((p.flags || []).map(id => FL.byId[id])))
        : [pName(p), 'plan'])).filter(x => x[0]),
      g: (l.group_id && gExt[l.group_id]) || null,
    });
    cab.lessons.forEach(l => {
      if (l.day < from || !represented(l)) return;
      ensureExt(cab, l, 'lessons', 'r');
      (U['d:' + l.day] = U['d:' + l.day] || []).push(toN(l, true));
    });
    Object.keys(U).forEach(k => sortN(U[k]));
    const of = {};
    Object.keys(cab.link).forEach(id => { of[cab.link[id]] = id; });
    cab.students.forEach(s => {
      let id = of[s.id];
      if (!id) {
        // не привязан: архивный в старое не уходит, а «похожий» ждёт решения
        // преподавателя — иначе в старом появится второй такой же ученик
        if (s.archived_at || cab.hold[s.id]) return;
        id = SID(); cab.link[id] = s.id; of[s.id] = id;     // ученик, заведённый в кабинете, — в старое
      }
      // привязанный ученик в архиве, которого нет в базе (его удалили в старом), — не возвращаем туда
      if (s.archived_at && !base['s:' + id]) return;
      U['s:' + id] = { n: s.name, a: !!s.archived_at };
    });
    // кабинет учеников не удаляет: имена базы, которых он не знает, — как в базе
    Object.keys(base).forEach(k => { if (k.startsWith('s:') && !(k in U)) U[k] = copy(base[k]); });
    cab.tpls.forEach(t => {
      const ext = ensureExt(cab, t, 'week_templates', 't');
      const days = [[], [], [], [], [], [], []];
      t.slots.forEach(s => {
        if (!represented(s) || !(s.weekday >= 1 && s.weekday <= 7)) return;
        ensureExt(cab, s, 'template_slots', 'r');
        days[s.weekday - 1].push(toN(s, false));
      });
      U['t:' + ext] = { n: String(t.name || ''), days: days.map(sortN) };
      if (t.is_active) U.a = ext;
    });
    cab.groups.forEach(g => {
      if (g.archived_at) return;
      U['p:' + g.ext_id] = { n: String(g.name || ''), f: g.format, d: g.dur_min || null, m: g.members.map(id => (cab.byId[id] || {}).name).filter(Boolean) };
    });
    if (pay) payUnits(cab, U, base, from);
    return U;
  }
  const localDay = ts => ymd(new Date(ts));
  function cabRateUnit(cab, s, b){
    const rows = (cab.pay.ratesBy[s.id] || []).slice().sort((x, y) => (x.valid_from < y.valid_from ? -1 : 1));
    const pm = cab.pay.modeBy[s.id] || null;
    // ставок в кабинете нет — старое не стираем: ученика могли только что
    // завести, а «удалить все ставки» — не способ сказать «цены нет»
    if (!rows.length) return b ? rateUnit(b.v, b.w, b.m, pm) : rateUnit([], null, null, pm);
    // «раз в неделю» и ручное «в месяц» — у последней ставки (как в В4(б))
    const lr = rows[rows.length - 1], n = v => (v == null ? null : Number(v));
    return rateUnit(rows.map((r, i) => [i ? r.valid_from : null, Number(r.price)]), n(lr.per_week), n(lr.monthly), pm);
  }
  function payUnits(cab, U, base, from){
    if (cab.pay.totals) cab.pay.totals.forEach(t => { if (t.day >= from) U['x:' + t.day] = Number(t.amount); });
    else Object.keys(base).forEach(k => { if (k.startsWith('x:')) U[k] = base[k]; });
    cab.students.forEach(s => {
      const k = 'r:' + norm(s.name), id = Object.keys(cab.link).find(x => cab.link[x] === s.id);
      if (!id || !U['s:' + id]) return;
      const u = cabRateUnit(cab, s, base[k]);
      if (u) U[k] = u;
    });
    // ученики старого, которых нет в кабинете, — их ставки как в базе
    Object.keys(base).forEach(k => { if (k.startsWith('r:') && !(k in U) && !cab.students.some(s => norm(s.name) === k.slice(2))) U[k] = copy(base[k]); });
    cab.pay.pays.forEach(x => {
      // разовые кабинета в старое не уходят (шапка файла); из старого — только с ext_id
      if (x.kind === 'single' && (!x.ext_id || x.lesson_student_id)) return;
      const name = x.student_id ? (cab.byId[x.student_id] || {}).name : x.guest_name;
      if (!name || !isDay(x.paid_on)) return;
      const ext = ensureExt(cab, x, 'payments', 'p');
      U['$:' + ext] = payUnit({ s: name, pa: x.payer, d: x.paid_on, a: x.amount, l: x.kind === 'pack' ? x.lessons : null, st: x.start_on, e: x.end_on,
        b: x.burn, j: x.adjust, ar: x.archived_at ? localDay(x.archived_at) : null });
    });
  }

  /* ══ сведение ══ */
  function merge(B, K, R){
    const M = {}, conflicts = [];
    let mine = 0, theirs = 0;
    keysOf(B, K, R).forEach(k => {
      const b = B[k], kk = K[k], r = R[k];
      if (eq(kk, r)) { if (kk !== undefined) M[k] = copy(kk); return; }
      const lch = !eq(kk, b), rch = !eq(r, b);
      if (lch && !rch) { if (kk !== undefined) M[k] = copy(kk); mine++; }
      else if (!lch && rch) { if (r !== undefined) M[k] = copy(r); theirs++; }
      else conflicts.push({ k, mine: kk, theirs: r });
    });
    return { M, conflicts, mine, theirs };
  }

  /* ══ запись в старое ══ */
  function applyToRaw(raw, M, RN){
    raw.schedule = raw.schedule || {};
    // ученики раньше ставок и оплат: новому ученику ставку некуда записать
    const ORD = k => (k.startsWith('s:') ? 0 : k.startsWith('r:') ? 1 : k.startsWith('$:') ? 2 : k.startsWith('x:') ? 4 : 3);
    const changed = keysOf(M, RN).filter(k => !eq(M[k], RN[k])).sort((a, b) => ORD(a) - ORD(b));
    const touched = {};
    changed.forEach(k => {
      const m = M[k];
      if (k.startsWith('r:')) rateToRaw(raw, k.slice(2), m);
      else if (k.startsWith('$:')) payToRaw(raw, k.slice(2), m, touched);
      else if (k.startsWith('x:')) {
        // после дней: день без занятий и без итога старое не хранит
        const day = k.slice(2), rec = raw.schedule[day];
        if (m == null) { if (rec) { rec.total = null; if (!(rec.rows || []).length) delete raw.schedule[day]; } }
        else if (!rec) raw.schedule[day] = { rows: [], total: m };
        else if (num(rec.total) !== m || rec.total === '') rec.total = m;
      }
      else if (k.startsWith('d:')) {
        const day = k.slice(2), rec = raw.schedule[day];
        const rows = buildRows(m || [], rec && rec.rows, true);
        if (!rows.length && !(rec && rec.total != null)) delete raw.schedule[day];
        else raw.schedule[day] = Object.assign({ total: null }, rec || {}, { rows });
      } else if (k.startsWith('s:')) {
        // ученик старого — по id, не по имени: «Вернуть» и переименование
        // меняют ту же запись, новую не заводят
        const list = raw.students = raw.students || [];
        const id = k.slice(2), i = list.findIndex(s => s && s.id === id);
        if (!m) { if (i >= 0) list.splice(i, 1); return; }
        // новый ученик — как «+ ученик» старого приложения
        const s = i >= 0 ? list[i] : (list.push({ id, name: m.n, tag: 'уч. год', price: '', per: '2', monthly: null }), list[list.length - 1]);
        s.name = m.n;
        // архив в старом — дата («в архиве с …»), «Вернуть» там ставит null
        if (m.a) { if (!s.arch || s.arch === true) s.arch = today(); } else if (s.arch) s.arch = null;
      } else if (k.startsWith('t:')) {
        const list = raw.templates = raw.templates || [];
        const id = k.slice(2), i = list.findIndex(t => t && t.id === id);
        if (!m) { if (i >= 0) list.splice(i, 1); return; }
        const prev = i >= 0 ? list[i] : null;
        const days = [0, 1, 2, 3, 4, 5, 6].map(d => buildRows(m.days[d], prev && prev.days && prev.days[d], false));
        const t = Object.assign({}, prev || {}, { id, name: m.n, days });
        if (i >= 0) list[i] = t; else list.push(t);
      } else if (k === 'a') {
        if (m) raw.activeTpl = m;
      }
    });
    if (changed.some(k => k.startsWith('p:'))) {
      const order = (raw.pairs || []).map(p => p.id);
      raw.pairs = Object.keys(M).filter(k => k.startsWith('p:')).map(k => ({ id: k.slice(2), name: M[k].n, fmt: M[k].f, dur: M[k].d, members: M[k].m.slice() }))
        .sort((a, b) => (order.indexOf(a.id) + 1 || 1e9) - (order.indexOf(b.id) + 1 || 1e9));
    }
    if (Object.keys(touched).length) tidyPays(raw.payments, touched);
    // правка adj — последней: она зависит от переносов, которые tidyPays мог снять
    const list = raw.payments || [];
    Object.keys(M).filter(k => k.startsWith('$:')).forEach(k => {
      const p = list.find(x => x && x.id === k.slice(2));
      if (!p) return;
      const want = M[k].j + carryOutS(p, list) - carryInS(p, list);
      if ((num(p.adj) || 0) !== want) { if (want) p.adj = want; else delete p.adj; }
    });
    return raw;
  }
  function rateToRaw(raw, key, m){
    const s = (raw.students || []).find(x => x && norm(x.name) === key);
    if (!s) return;
    if (!m || !m.v.length) { s.price = ''; delete s.rates; }
    else {
      const last = m.v[m.v.length - 1];
      if (num(s.price) !== last[1]) s.price = String(last[1]);
      const hist = m.v.slice(0, -1).map((x, i) => ({ until: m.v[i + 1][0], price: String(x[1]) }));
      if (hist.length) s.rates = hist; else delete s.rates;
      // «раз в неделю» старому нужен всегда — пустое из кабинета его не стирает;
      // «в месяц» пустое = считать само (null), как в старом
      if (m.w != null && num(s.per) !== m.w) s.per = String(m.w);
      if (num(s.monthly) !== m.m) s.monthly = m.m;
    }
    // «как платит»: старое поле только хранит
    if (m && m.pm) s.payMode = m.pm; else delete s.payMode;
  }
  function payToRaw(raw, id, m, touched){
    const list = raw.payments = raw.payments || [];
    const i = list.findIndex(p => p && p.id === id);
    if (i >= 0) touched[norm(list[i].student)] = 1;
    if (!m) { if (i >= 0) list.splice(i, 1); return; }
    let p = i >= 0 ? list[i] : null;
    // новая — как «+ оплата» старого: в начало таблицы
    if (!p) { p = { id, student: m.s, parent: '', date: m.d, amount: '', lessons: '', remind: '', done: false }; list.unshift(p); }
    p.student = m.s; p.parent = m.pa; p.date = m.d;
    if (num(p.amount) !== m.a) p.amount = String(m.a);
    const l = num(p.lessons) >= 1 ? Math.round(num(p.lessons)) : null;
    if (l !== m.l) p.lessons = m.l ? String(m.l) : '';
    if (m.st) p.start = m.st; else delete p.start;
    const manual = !!(p.closed && p.closedBy === 'manual');
    if (m.e) {
      if (!(manual && p.closed === m.e)) { CLOSE_KEYS.forEach(f => delete p[f]); delete p.keepOpen; p.closed = m.e; p.closedBy = 'manual'; }
    } else if (manual) CLOSE_KEYS.forEach(f => delete p[f]);
    if (m.b) p.burn = m.b; else delete p.burn;
    if (m.ar) p.arch = m.ar; else delete p.arch;
    touched[norm(m.s)] = 1;
  }
  // как syncPays старого: у ученика действует один абонемент — все, кроме
  // самого нового, закрыты «автоматически». Точный день закрытия старое
  // поправит само (redatePays при открытии оплат); здесь — накануне начала
  // следующей. Без этого прошлый абонемент считал бы и занятия нового
  function tidyPays(list, names){
    Object.keys(names).forEach(nk => {
      const ps = list.filter(q => q && isDay(q.date) && norm(q.student) === nk).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      ps.forEach(q => {
        const n = ps.find(x => x.date > q.date) || null;
        if (q.closed && q.closedBy === 'auto') {
          if (!n) CLOSE_KEYS.forEach(f => delete q[f]);
          else if (q.closedFor !== n.id) { q.closedFor = n.id; q.closed = addDays(n.start || n.date, -1); }
        } else if (!q.closed && n && q.keepOpen !== n.id) {
          q.closed = addDays(n.start || n.date, -1); q.closedBy = 'auto'; q.closedFor = n.id;
        }
      });
    });
    // перенос «в никуда» старое превращает обратно в долг; итог правки
    // сохранит проход по adj в applyToRaw
    list.forEach(q => {
      if (!q || !q.carryTo) return;
      const t = list.find(x => x && x.id === q.carryTo);
      if (!q.closed || !t || norm(t.student) !== norm(q.student) || !t.date || t.date <= q.date) { delete q.carry; delete q.carryTo; }
    });
  }

  /* ══ запись в кабинет ══ */
  async function applyToCab(cab, M, K, extra){
    const c = need();
    // ext_id, выданные кабинетом своим занятиям, слотам, шаблонам, парам
    for (const x of cab.newExt) await run(c.from(x.table).update({ ext_id: x.ext_id }).eq('id', x.id));
    cab.newExt = [];
    // ученики старого без пары в кабинете — заводим (при импорте — только
    // отмеченные в предпросмотре); архивные — сразу в архив. ext_name ставит
    // commitStudents: уникальный индекс, а старый дубль мог его держать
    const fresh = [];
    const want0 = extra && extra.create ? extra.create : cab.create;
    for (const id of want0) {
      const m = M['s:' + id];
      if (!m || cab.link[id]) continue;
      const s = await run(c.from('students').insert({ name: m.n.slice(0, 80), archived_at: m.a ? new Date().toISOString() : null }).select(SCOLS).single());
      s._orig = { name: s.name, ext_name: null, archived_at: s.archived_at || null };
      cab.students.push(s);
      cab.link[id] = s.id;
      fresh.push(s);
    }
    cab.fresh = fresh;
    reindex(cab);
    let changed = fresh.length > 0;
    const res = () => resolver(cab, M);
    let find = res();
    // ученики: переименование, архив и «Вернуть» из старого — по связи id
    keysOf(M, K).filter(k => k.startsWith('s:') && !eq(M[k], K[k])).forEach(k => {
      const m = M[k], s = cab.byId[cab.link[k.slice(2)]];
      if (m && s) {
        if (s.name !== m.n) s.name = m.n;
        if (!!s.archived_at !== m.a) s.archived_at = m.a ? new Date().toISOString() : null;
      } else if (!m && s && !s.archived_at) s.archived_at = new Date().toISOString();   // удалили в старом — в архив, не удаляем
    });
    find = res();
    const person = (name, status, pos, fl) => {
      const s = find(name);
      const o = s ? { student_id: s.id, guest_name: null, status, pos } : { student_id: null, guest_name: name.slice(0, 80), status, pos };
      if (cab.payOn) o.flags = (fl || []).map(n => FL.byName[norm(n)]).filter(Boolean);
      return o;
    };
    const want = list => {
      const seen = {}, out = [];
      list.forEach((x, i) => { const p = person(x[0], x[1], i, x[2]); const key = p.student_id ? 's' + p.student_id : 'g' + norm(p.guest_name); if (!seen[key]) { seen[key] = 1; out.push(p); } });
      return out;
    };
    // флаги участника: известные — как в разделе, неизвестные id (флаг удалён
    // из настроек) не трогаем
    const flagsFor = (have, wantIds) => (have || []).filter(id => !FL.byId[id]).concat(wantIds);
    const pkey = p => (p.student_id ? 's' + p.student_id : 'g' + norm(p.guest_name));

    // пары и группы — до дней: занятие ссылается на пару
    const gByExt = {};
    cab.groups.forEach(g => { if (g.ext_id) gByExt[g.ext_id] = g; });
    for (const k of keysOf(M, K).filter(k => k.startsWith('p:') && !eq(M[k], K[k]))) {
      const m = M[k], ext = k.slice(2), g = gByExt[ext];
      changed = true;
      if (!m) { if (g) await run(c.from('student_groups').delete().eq('id', g.id)); delete gByExt[ext]; continue; }
      const ids = Array.from(new Set(m.m.map(n => find(n)).filter(Boolean).map(s => s.id)));
      const f = { name: m.n.slice(0, 80), format: GROUP_FORMATS.indexOf(m.f) >= 0 ? m.f : 'pair', dur_min: m.d || null };
      let gid;
      if (!g) {
        const ng = await run(c.from('student_groups').insert(Object.assign(f, { ext_id: ext })).select('id').single());
        gid = ng.id; gByExt[ext] = { id: gid, members: [] };
      } else {
        gid = g.id;
        if (g.name !== f.name || g.format !== f.format || (g.dur_min || null) !== f.dur_min) await run(c.from('student_groups').update(f).eq('id', gid));
      }
      if (!eq((gByExt[ext].members || []), ids)) {
        await run(c.from('student_group_members').delete().eq('group_id', gid));
        if (ids.length) await run(c.from('student_group_members').insert(ids.map((sid, i) => ({ group_id: gid, student_id: sid, pos: i }))));
      }
    }
    const gid = ext => (ext && gByExt[ext] ? gByExt[ext].id : null);
    const fieldsOf = (T, extraF) => Object.assign({
      start_min: T.t, dur_min: T.d, format: FORMATS.indexOf(T.f) >= 0 ? T.f : 'single', is_event: !!T.ev, group_id: gid(T.g), ext_id: T.id,
    }, T.ev ? { title: T.ti.slice(0, 200) } : {}, extraF);
    const diff = (row, f) => { const o = {}; Object.keys(f).forEach(x => { if ((row[x] == null ? null : row[x]) !== (f[x] == null ? null : f[x])) o[x] = f[x]; }); return Object.keys(o).length ? o : null; };

    // шаблоны недели
    const tByExt = {};
    cab.tpls.forEach(t => { if (t.ext_id) tByExt[t.ext_id] = t; });
    for (const k of keysOf(M, K).filter(k => k.startsWith('t:') && !eq(M[k], K[k]))) {
      const m = M[k], ext = k.slice(2);
      let t = tByExt[ext];
      changed = true;
      if (!m) { if (t) await run(c.from('week_templates').delete().eq('id', t.id)); continue; }
      if (!t) {
        t = await run(c.from('week_templates').insert({ name: m.n.slice(0, 80), is_active: false, pos: cab.tpls.length, ext_id: ext }).select('id, name, is_active, pos, ext_id').single());
        t.slots = []; cab.tpls.push(t); tByExt[ext] = t;
      } else if (t.name !== m.n) await run(c.from('week_templates').update({ name: m.n.slice(0, 80) }).eq('id', t.id));
      const sByExt = {};
      t.slots.forEach(s => { if (s.ext_id) sByExt[s.ext_id] = s; });
      const keep = {};
      for (let d = 0; d < 7; d++) {
        for (const T of m.days[d]) {
          keep[T.id] = 1;
          const f = fieldsOf(T, { weekday: d + 1 });
          const people = want(T.p).map(p => ({ student_id: p.student_id, guest_name: p.guest_name, pos: p.pos }));
          let s = sByExt[T.id];
          if (!s) {
            s = await run(c.from('template_slots').insert(Object.assign({ template_id: t.id, title: '', note: '' }, f)).select('id').single());
            if (people.length) await run(c.from('template_slot_students').insert(people.map(p => Object.assign({ slot_id: s.id }, p))));
            continue;
          }
          const dd = diff(s, f);
          if (dd) await run(c.from('template_slots').update(dd).eq('id', s.id));
          if (!eq(s.people.map(pkey), people.map(pkey))) {
            await run(c.from('template_slot_students').delete().eq('slot_id', s.id));
            if (people.length) await run(c.from('template_slot_students').insert(people.map(p => Object.assign({ slot_id: s.id }, p))));
          }
        }
      }
      for (const s of t.slots) if (represented(s) && s.ext_id && !keep[s.ext_id]) await run(c.from('template_slots').delete().eq('id', s.id));
    }
    if (M.a !== K.a && M.a && tByExt[M.a]) {
      changed = true;
      await run(c.from('week_templates').update({ is_active: false }).eq('is_active', true));
      await run(c.from('week_templates').update({ is_active: true }).eq('id', tByExt[M.a].id));
    }

    // дни: занятие узнаём по ext_id; перенос на другой день — тот же ext_id
    const days = keysOf(M, K).filter(k => k.startsWith('d:') && !eq(M[k], K[k])).map(k => k.slice(2));
    const hist = (extra && extra.history) || {};
    const lByExt = {};
    cab.lessons.forEach(l => { if (l.ext_id) lByExt[l.ext_id] = l; });
    const keep = {}, inserts = [];
    const plan = days.map(d => [d, M['d:' + d] || []]).concat(Object.keys(hist).map(d => [d, hist[d]]));
    for (const [day, list] of plan) {
      for (const T of list) {
        keep[T.id] = 1;
        const f = fieldsOf(T, { day });
        const L = lByExt[T.id];
        if (!L) { inserts.push({ f, people: want(T.p) }); continue; }
        changed = true;
        const dd = diff(L, f);
        if (dd) await run(c.from('lessons').update(dd).eq('id', L.id));
        const ppl = want(T.p), have = {};
        L.people.forEach(p => { have[pkey(p)] = p; });
        const wk = {};
        ppl.forEach(p => { wk[pkey(p)] = 1; });
        for (const p of L.people) if (!wk[pkey(p)]) await run(c.from('lesson_students').delete().eq('id', p.id));
        for (const p of ppl) {
          const e = have[pkey(p)];
          if (!e) { await run(c.from('lesson_students').insert(Object.assign({ lesson_id: L.id }, p))); continue; }
          const up = {};
          if (e.status !== p.status) up.status = p.status;
          if (e.pos !== p.pos) up.pos = p.pos;
          if (cab.payOn) { const nf = flagsFor(e.flags, p.flags); if (!eq(nf.slice().sort(), (e.flags || []).slice().sort())) up.flags = nf; }
          if (Object.keys(up).length) await run(c.from('lesson_students').update(up).eq('id', e.id));
        }
      }
    }
    const dayset = {};
    days.forEach(d => { dayset[d] = 1; });
    for (const l of cab.lessons) {
      if (dayset[l.day] && represented(l) && !keep[l.ext_id]) { changed = true; await run(c.from('lessons').delete().eq('id', l.id)); }
    }
    for (let i = 0; i < inserts.length; i += 200) {
      changed = true;
      const part = inserts.slice(i, i + 200);
      const rows = await run(c.from('lessons').insert(part.map(x => Object.assign({ title: '', note: '' }, x.f))).select('id, ext_id')) || [];
      const idBy = {};
      rows.forEach(r => { idBy[r.ext_id] = r.id; });
      const ppl = [];
      part.forEach(x => { const lid = idBy[x.f.ext_id]; if (lid) x.people.forEach(p => ppl.push(Object.assign({ lesson_id: lid }, p))); });
      for (let j = 0; j < ppl.length; j += 500) await run(c.from('lesson_students').insert(ppl.slice(j, j + 500)));
    }
    if (cab.payOn && await payToCab(cab, M, K, find, diff)) { changed = true; cab.payChanged = true; }
    // гости с именем только что заведённого ученика — в ученика (как «Завести
    // ученика»): занятия, слоты шаблонов, оплаты. После дней — их правки выше
    // уже ставят ученика, здесь остаются дни, которые не менялись
    // то же для новой связи (привязали по имени или «это один ученик»): гость с
    // именем ученика в строках, которые не менялись, так гостем бы и остался
    const was = (cab.sync && cab.sync.base && cab.sync.base.link) || {};
    for (const id of Object.keys(cab.link)) {
      const s = cab.byId[cab.link[id]], m = M['s:' + id];
      if (s && m && was[id] !== s.id) await guestsTo(s, m.n);
    }
    return changed;
  }

  // ставки, «как платит» и оплаты — после учеников (новых заводим выше)
  async function payToCab(cab, M, K, find, diff){
    const c = need();
    let changed = false;
    // у нового ученика ставка из старого могла совпасть с базой — всё равно пишем
    const fresh = {};
    (cab.fresh || []).forEach(s => { fresh['r:' + norm(s.name)] = 1; });
    for (const k of keysOf(M, K).filter(k => k.startsWith('r:') && (!eq(M[k], K[k]) || fresh[k]))) {
      const m = M[k], s = find(k.slice(2));
      if (!s || !m) continue;              // ученика нет в кабинете — ставку негде хранить
      changed = true;
      if ((cab.pay.modeBy[s.id] || null) !== m.pm) { await run(c.from('students').update({ pay_mode: m.pm }).eq('id', s.id)); cab.pay.modeBy[s.id] = m.pm; }
      await ratesToCab(cab, s, m);
    }
    if (cab.pay.totals) {
      for (const k of keysOf(M, K).filter(k => k.startsWith('x:') && !eq(M[k], K[k]))) {
        const day = k.slice(2), has = cab.pay.totals.find(t => t.day === day);
        changed = true;
        if (M[k] == null) { if (has) await run(c.from('day_totals').delete().eq('id', has.id)); }
        else if (has) await run(c.from('day_totals').update({ amount: M[k] }).eq('id', has.id));
        else await run(c.from('day_totals').insert({ day, amount: M[k] }));
      }
    }
    const byExt = {};
    cab.pay.pays.forEach(x => { if (x.ext_id) byExt[x.ext_id] = x; });
    for (const k of keysOf(M, K).filter(k => k.startsWith('$:') && !eq(M[k], K[k]))) {
      const m = M[k], ext = k.slice(2), x = byExt[ext];
      changed = true;
      if (!m) { if (x) await run(c.from('payments').delete().eq('id', x.id)); continue; }
      const f = payFields(m, x, find);
      if (!x) await run(c.from('payments').insert(Object.assign(f, { ext_id: ext })));
      else { const dd = diff(x, f); if (dd) await run(c.from('payments').update(dd).eq('id', x.id)); }
    }
    return changed;
  }
  function payFields(m, x, find){
    const s = find(m.s), pack = m.l != null;
    const start = pack ? m.st : null;
    let end = pack ? m.e : null;
    if (start && end && end < start) end = start;        // в базе check (end_on >= start_on)
    const keepTs = x && x.archived_at && localDay(x.archived_at) === m.ar;
    return {
      student_id: s ? s.id : null, guest_name: s ? null : m.s.slice(0, 80), kind: pack ? 'pack' : 'single',
      paid_on: m.d, amount: m.a, lessons: pack ? m.l : null, burn: pack ? (m.b === 'date' && end ? 'date' : 'count') : null,
      start_on: start, end_on: end, adjust: pack ? m.j : 0, payer: m.pa ? m.pa.slice(0, 80) : null,
      archived_at: m.ar ? (keepTs ? x.archived_at : new Date(m.ar + 'T12:00:00').toISOString()) : null,
    };
  }
  // ставки кабинета по разделу: строку узнаём по дате начала; у первой
  // («с самого начала») оставляем дату кабинета, если она раньше второй
  async function ratesToCab(cab, s, m){
    const c = need();
    const rows = (cab.pay.ratesBy[s.id] || []).slice().sort((x, y) => (x.valid_from < y.valid_from ? -1 : 1));
    if (!m.v.length) { for (const r of rows) await run(c.from('student_rates').delete().eq('id', r.id)); return; }
    const want = m.v.map((x, i) => ({ from: x[0], price: x[1] }));
    want[0].from = rows[0] && (!want[1] || rows[0].valid_from < want[1].from) ? rows[0].valid_from : FIRST_RATE;
    const keep = {}, ups = [], ins = [];
    want.forEach((w, i) => {
      const last = i === want.length - 1;
      const extra = last ? Object.assign({ monthly: m.m }, m.w != null ? { per_week: m.w } : {}) : {};
      const r = rows.find(x => x.valid_from === w.from && !keep[x.id]);
      if (!r) { ins.push(Object.assign({ student_id: s.id, valid_from: w.from, price: w.price }, extra)); return; }
      keep[r.id] = 1;
      const up = {};
      if (Number(r.price) !== w.price) up.price = w.price;
      Object.keys(extra).forEach(f => { if ((r[f] == null ? null : Number(r[f])) !== extra[f]) up[f] = extra[f]; });
      if (Object.keys(up).length) ups.push([r.id, up]);
    });
    // сначала лишние (unique student_id + valid_from), потом правки и новые
    for (const r of rows) if (!keep[r.id]) await run(c.from('student_rates').delete().eq('id', r.id));
    for (const [id, up] of ups) await run(c.from('student_rates').update(up).eq('id', id));
    if (ins.length) await run(c.from('student_rates').insert(ins));
  }

  // имена, привязки и архив учеников — одной записью на ученика в конце:
  // ext_name ставим только когда имя уже есть в старом (после удачного PUT)
  async function commitStudents(cab, M){
    const c = need();
    const taken = {};
    cab.students.forEach(s => { if (s.ext_name) taken[norm(s.ext_name)] = (taken[norm(s.ext_name)] || 0) + 1; });
    let changed = false;
    const of = {};
    Object.keys(cab.link).forEach(id => { if (M['s:' + id]) of[cab.link[id]] = id; });
    for (const s of cab.students) {
      if (of[s.id] && s.ext_name !== s.name) {
        const was = s.ext_name ? norm(s.ext_name) : null;
        if (was !== norm(s.name) && taken[norm(s.name)]) continue;      // имя уже привязано к другому
        if (was) taken[was]--;
        taken[norm(s.name)] = (taken[norm(s.name)] || 0) + 1;
        s.ext_name = s.name;
      }
      const o = s._orig || {}, patch = {};
      ['name', 'ext_name', 'archived_at'].forEach(f => { if ((s[f] || null) !== (o[f] || null)) patch[f] = s[f] || null; });
      if (Object.keys(patch).length) {
        await run(c.from('students').update(patch).eq('id', s.id));
        s._orig = { name: s.name, ext_name: s.ext_name || null, archived_at: s.archived_at || null };
        changed = true;
      }
    }
    return changed;
  }

  /* ══ старое приложение: сеть ══ */
  function readCfg(){
    try {
      const url = (localStorage.getItem(LS_URL) || '').trim(), code = localStorage.getItem(LS_CODE) || '';
      return url && code ? { url: url.replace(/\/+$/, '').replace(/\/data$/, ''), code } : null;
    } catch (e) { return null; }
  }
  class SyncError extends Error { constructor(msg, code){ super(msg); this.code = code; } }
  async function remote(cfg, method, body){
    let r;
    try {
      r = await fetch(cfg.url + '/data', {
        method, cache: 'no-store',
        headers: Object.assign({ 'x-code': encodeURIComponent(cfg.code) }, body ? { 'content-type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) { throw new SyncError('Старое приложение не отвечает (адрес или CORS в Worker)', 'network'); }
    if (r.status === 401) throw new SyncError('Код старого приложения не подходит', 'code');
    if (r.status === 409) { const j = await r.json(); return { conflict: true, rev: j.rev, data: j.data }; }
    if (r.status === 403) throw new SyncError('Это гостевой код — нужен код владельца', 'guest');
    if (!r.ok) throw new SyncError('Старое приложение ответило ошибкой ' + r.status, 'http');
    const j = await r.json();
    if (j && j.guest) throw new SyncError('Это гостевой код — нужен код владельца', 'guest');
    return j;
  }

  /* ══ один проход ══ */
  const S = { status: 'off', at: null, error: '', unknown: [], pairs: [], dups: [], oldDups: [], orphans: [], busy: false, lastMine: 0, lastTheirs: 0 };
  const listeners = [];
  const emit = () => listeners.slice().forEach(f => { try { f(S); } catch (e) {} });
  function setS(patch){ Object.assign(S, patch); emit(); }
  let opts = {};
  let running = null, again = 0;     // 0 — не нужно, 1 — авто, 2 — по кнопке
  const answers = {};          // ответы на конфликты: повтор после 409 не спрашивает заново
  let payDeclined = false;     // импорт оплат отложен («Позже») — до перезагрузки страницы сами не спрашиваем

  async function cycle(manual){
    const cfg = readCfg();
    if (!cfg) { setS({ status: 'off', error: '' }); return; }
    if (!(await C.currentUser())) return;
    setS({ busy: true, error: '' });
    const from = addDays(today(), -PAST_DAYS);
    const cab = await loadCab(from);
    const first = !cab.sync;
    if (first && !manual) { setS({ status: 'wait_import' }); return; }
    const saved = first ? {} : ((cab.sync.base && cab.sync.base.u) || {});
    // база до 16.11 (v 1): разделы учеников по имени — переведём на id
    const legacy = !first && !((cab.sync.base && cab.sync.base.v) >= 2);
    Object.keys(saved).forEach(k => { if (k.startsWith('d:') && k.slice(2) < from) delete saved[k]; });
    // оплаты сводятся с В4(в): у базы, сохранённой раньше, их разделов нет —
    // первый раз оплаты импортируем с предпросмотром, как расписание
    const savedPay = !first && !!(cab.sync.base && cab.sync.base.pay);
    let payOn = cab.payOn && (first || savedPay || manual || !payDeclined);
    // таблиц оплат нет — их разделы базы не трогаем и сохраняем как были
    const keepPay = {};
    if (!cab.payOn) Object.keys(saved).forEach(k => { if (PAYK(k)) { keepPay[k] = saved[k]; delete saved[k]; } });
    let extra = null, payAsked = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      const rem = await remote(cfg, 'GET');
      // KV старого приложения отдаёт кэш до 30 с — старее нашей записи не берём
      if (!first && cab.sync.rev && (rem.rev || 0) < cab.sync.rev) { setS({ status: 'stale' }); return; }
      const raw = copy(rem.data) || {};
      const B = copy(saved);
      let rawDirty = false;
      const mark = () => { rawDirty = true; };
      let RN;
      // ученики: id старого, привязка, переименования — по id (bindStudents)
      cab.link = Object.assign({}, (cab.sync && cab.sync.base && cab.sync.base.link) || {});
      cab.students.forEach(s => { if (s._orig) s.name = s._orig.name; });
      const legacyNames = {};
      if (legacy) Object.keys(B).forEach(k => { if (k.startsWith('s:')) legacyNames[k.slice(2)] = 1; });
      const bs = bindStudents(cab, raw, B, mark, legacy);
      cab.create = bs.create; cab.pend = bs.pend; cab.hold = {};
      bs.pend.forEach(x => x.cands.forEach(c => { cab.hold[c.id] = 1; }));
      // непривязанный ученик кабинета с именем, как у ученика старого, — это
      // дубль, а не новый ученик: в старое его не отправляем (покажем в «похожих»)
      { const of = {}; Object.keys(cab.link).forEach(id => { of[cab.link[id]] = 1; });
        const names = raw.students.filter(o => o && o.id).map(o => o.name);
        cab.students.forEach(s => { if (!of[s.id] && names.some(n => sameN(n, s.name) || similar(n, s.name))) cab.hold[s.id] = 1; });
        // был в списке старого (раздел базы до перехода на id), а теперь там его
        // нет и связь не нашлась — не заводим там заново, держим до решения
        // (base.hold). Ученик из гостя («Завести ученика») сюда не попадает:
        // его, как и раньше, отправляем в список старого
        cab.orphanIds = {};
        cab.students.forEach(s => {
          if (of[s.id]) return;
          const was = (legacy && s.ext_name && legacyNames[norm(s.ext_name)]) || (cab.sync && cab.sync.base && (cab.sync.base.hold || []).indexOf(s.id) >= 0);
          if (was) { cab.orphanIds[s.id] = 1; cab.hold[s.id] = 1; }
        });
        const inPairs = {};
        bs.pend.forEach(x => x.cands.forEach(c => { inPairs[c.id] = 1; }));
        cab.orphans = cab.students.filter(s => cab.orphanIds[s.id] && !s.archived_at && !inPairs[s.id]).map(s => s.name); }
      if (bs.renamed) rawDirty = true;
      RN = remoteUnits(raw, from, B, mark, payOn);
      const K = cabUnits(cab, from, B, payOn);
      const mg = merge(B, K, RN);
      const M = mg.M;
      // оплату удалили в одном месте — спрашиваем, а не удаляем молча
      Object.keys(B).forEach(k => {
        if (k.startsWith('$:') && M[k] === undefined && (K[k] !== undefined || RN[k] !== undefined) && !mg.conflicts.some(x => x.k === k)) mg.conflicts.push({ k, mine: K[k], theirs: RN[k], del: true });
      });
      if (first && !extra) {
        extra = await preview(cab, raw, RN, K, mg, from, payOn);
        if (!extra) { setS({ status: 'wait_import', busy: false }); return; }
      }
      if (payOn && !first && !savedPay && !payAsked) {
        payAsked = true;
        if (!(await payPreview(cab, RN, K, mg))) {
          // «Позже»: расписание сводим как раньше, оплаты — нет
          payDeclined = true; payOn = false;
          [M, K, RN].forEach(U => Object.keys(U).forEach(k => { if (PAYK(k)) delete U[k]; }));
          mg.conflicts = mg.conflicts.filter(x => !PAYK(x.k));
        }
      }
      for (const cf of mg.conflicts) {
        // ученика (имя, архив) правили и тут и там — источник правды старое, не спрашиваем
        if (cf.k.startsWith('s:')) { if (cf.theirs === undefined) delete M[cf.k]; else M[cf.k] = copy(cf.theirs); continue; }
        const key = cf.k + '|' + JSON.stringify(cf.mine) + '|' + JSON.stringify(cf.theirs);
        if (!answers[key]) answers[key] = await askConflict(cf, cab);
        const v = answers[key] === 'mine' ? cf.mine : cf.theirs;
        if (v === undefined) delete M[cf.k]; else M[cf.k] = copy(v);
      }
      // прошлые занятия при импорте (до окна) — один раз, по выбору в предпросмотре
      let hist = {};
      if (extra && extra.history) {
        const known = await pastExt(from);
        Object.keys(raw.schedule || {}).forEach(day => {
          if (day >= from || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
          const ls = rowsToN(raw.schedule[day].rows, true, null, mark).filter(l => !known[l.id]);
          if (ls.length) hist[day] = ls;
        });
      }
      // флаги преподавателя — старому, чтобы «(пробное)» считал так же (README Worker)
      if (payOn && (FL.list.length || raw.payFlags) && !eq(raw.payFlags || [], FL.list)) { raw.payFlags = copy(FL.list); rawDirty = true; }
      let rev = rem.rev || 0;
      const toRemote = keysOf(M, RN).filter(k => !eq(M[k], RN[k]));
      if (toRemote.length || rawDirty) {
        const out = applyToRaw(raw, M, RN);
        const put = await remote(cfg, 'PUT', { base: rem.rev || 0, data: out });
        if (put.conflict) continue;                 // кто-то записал раньше — сводим заново
        rev = put.rev;
      }
      const a = await applyToCab(cab, M, K, Object.assign({}, extra || {}, { history: hist }));
      const b = await commitStudents(cab, M);
      const base = {};
      Object.keys(M).forEach(k => { if (!k.startsWith('d:') || k.slice(2) >= from) base[k] = M[k]; });
      Object.assign(base, keepPay);
      await saveBase(rev, base, payOn || savedPay, cab);
      Object.keys(decide.link).forEach(k => delete decide.link[k]);
      Object.keys(decide.sep).forEach(k => delete decide.sep[k]);
      const unknown = unknownNames(cab, M);
      S.pairs = cab.pend.map(x => Object.assign({}, x));
      S.dups = findDups(cab, M);
      S.oldDups = oldDupNames(M);
      S.orphans = cab.orphans || [];
      setS({ status: payOn || !cab.payOn || savedPay ? 'ok' : 'wait_pay', at: new Date().toISOString(), unknown, busy: false, lastMine: toRemote.length, lastTheirs: keysOf(M, K).filter(k => !eq(M[k], K[k])).length });
      if ((a || b) && opts.onChanged) opts.onChanged();
      // открыта вкладка «Оплаты» — перечитать (пришли оплаты или ставки из старого)
      const ph = document.getElementById('payHost');
      if (cab.payChanged && window.CabinetPayments && ph && ph.offsetParent) window.CabinetPayments.reload();
      return;
    }
    throw new SyncError('Старое приложение всё время меняется — попробуем позже', 'busy');
  }
  async function pastExt(from){
    const out = {};
    for (let a = 0; ; a += 1000) {
      const part = await run(need().from('lessons').select('id, ext_id, day').lt('day', from).range(a, a + 999)) || [];
      part.forEach(l => { if (l.ext_id) out[l.ext_id] = 1; });
      if (part.length < 1000) break;
    }
    return out;
  }
  async function saveBase(rev, units, pay, cab){
    const u = await C.currentUser();
    // v 2: разделы учеников по id старого; link — id старого → students.id,
    // sep — «это разные ученики, заводить отдельно» (решение из списка похожих)
    const link = {};
    Object.keys(cab.link).forEach(id => { if (units['s:' + id] && cab.byId[cab.link[id]]) link[id] = cab.link[id]; });
    const hold = Object.keys(cab.orphanIds || {}).filter(id => cab.byId[id] && !Object.values(link).includes(id));
    const base = Object.assign({ v: 2, u: units, link, sep: cab.sep, hold }, pay ? { pay: 1 } : {});
    await run(need().from('ext_sync').upsert({ owner: u && u.id, source: SOURCE, rev, base, synced_at: new Date().toISOString() }, { onConflict: 'owner,source' }));
  }
  function skipped(){ try { return JSON.parse(localStorage.getItem(LS_SKIP) || '[]'); } catch (e) { return []; } }
  // имена из старого без ученика в кабинете: ученики списка старого и гости в строках
  function unknownNames(cab, M){
    const find = resolver(cab, M), out = {}, skip = skipped().map(norm);
    // ученики списка старого заводятся сами или ждут решения в «похожих» — здесь только гости строк и оплат
    const pend = {};
    (cab.pend || []).forEach(x => { pend[norm(x.n)] = 1; });
    const add = n => { const k = norm(n); if (n && !find(n) && !pend[k] && skip.indexOf(k) < 0 && !out[k]) out[k] = n; };
    Object.keys(M).forEach(k => {
      if (k.startsWith('d:')) M[k].forEach(l => l.p.forEach(x => add(x[0])));
      else if (k.startsWith('$:')) add(M[k].s);
    });
    return Object.values(out).sort((a, b) => a.localeCompare(b, 'ru'));
  }

  async function sync(manual){
    if (running) { again = Math.max(again, manual ? 2 : 1); return running; }
    running = (async () => {
      try { await cycle(!!manual); }
      catch (e) { setS({ status: 'error', error: e.message || String(e) }); }
      finally {
        S.busy = false; running = null; emit();
        if (again) { const m = again === 2; again = 0; setTimeout(() => sync(m), 0); }
      }
    })();
    return running;
  }

  /* ══ окна: предпросмотр импорта и конфликт ══ */
  function modal(html){
    const o = document.createElement('div');
    o.className = 'sy-modal';
    o.innerHTML = '<div class="sy-box" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(o);
    return o;
  }
  const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const dayTitle = s => { const [y, m, d] = s.split('-').map(Number); const dt = new Date(y, m - 1, d); return DAYS[dt.getDay()] + ', ' + d + ' ' + MON[m - 1]; };
  const ST_SIGN = { plan: '', done: ' ✓', skip: ' ✕', move: ' ↷' };
  const lessonLine = l => (l.t == null ? '—' : hm(l.t)) + ' ' + (l.ev ? '«' + l.ti + '»' : l.p.map(x => x[0] + ST_SIGN[x[1]]).join(', ')) + (l.d !== DEF_DUR ? ' · ' + l.d + ' мин' : '');
  function describe(k, v){
    if (v === undefined) return '<i>нет</i>';
    const lines = list => (list.length ? list.slice().sort((a, b) => (a.t == null ? -1 : a.t) - (b.t == null ? -1 : b.t)).map(l => '<div>' + esc(lessonLine(l)) + '</div>').join('') : '<i>пусто</i>');
    if (k.startsWith('d:')) return lines(v);
    if (k.startsWith('t:')) return '<b>' + esc(v.n) + '</b>' + v.days.map((ls, i) => (ls.length ? '<div class="sy-dim">' + ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i] + '</div>' + lines(ls) : '')).join('');
    if (k.startsWith('s:')) return esc(v.n) + (v.a ? ' (в архиве)' : '');
    if (k.startsWith('p:')) return esc(v.n || 'без названия') + ': ' + esc(v.m.join(', '));
    if (k.startsWith('$:')) return '<div>' + esc(payLine(v)) + '</div>';
    if (k.startsWith('x:')) return esc(rub(v));
    if (k.startsWith('r:')) return (v.v.length ? v.v.map((x, i) => '<div>' + (i ? 'с ' + esc(dmy(x[0])) : 'сначала') + ': ' + esc(rub(x[1])) + '</div>').join('') : '<i>ставки нет</i>') +
      (v.pm ? '<div class="sy-dim">' + (v.pm === 'pack' ? 'платит абонементом' : 'платит за каждое занятие') + '</div>' : '');
    return esc(String(v));
  }
  const dmy = s => { const [y, m, d] = String(s).split('-'); return d + '.' + m + '.' + y; };
  const rub = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
  const payLine = v => dmy(v.d) + ' · ' + v.s + ' · ' + rub(v.a) + ' · ' + (v.l ? 'абонемент на ' + v.l + ' зан.' : 'разовая') +
    (v.st ? ' · с ' + dmy(v.st) : '') + (v.e ? ' · по ' + dmy(v.e) + (v.b ? ' (срок)' : '') : '') + (v.j ? ' · правка ' + (v.j > 0 ? '+' : '') + v.j : '') +
    (v.pa ? ' · платил: ' + v.pa : '') + (v.ar ? ' · в архиве' : '');
  function unitTitle(k, cf){
    if (k.startsWith('d:')) return 'День ' + dayTitle(k.slice(2));
    if (k.startsWith('t:')) return 'Шаблон недели «' + ((cf.mine || cf.theirs || {}).n || '') + '»';
    if (k.startsWith('s:')) return 'Ученик ' + ((cf.mine || cf.theirs || {}).n || '');
    if (k.startsWith('p:')) return 'Пара или группа';
    if (k.startsWith('$:')) return 'Оплату (' + ((cf.mine || cf.theirs || {}).s || '') + ')';
    if (k.startsWith('r:')) return 'Ставку ученика';
    if (k.startsWith('x:')) return 'Ручной итог дня ' + dayTitle(k.slice(2));
    return 'Активный шаблон';
  }
  function askConflict(cf){
    if (cf.del) return askDelete(cf);
    return new Promise(resolve => {
      const o = modal('<h3>Правили в обоих местах</h3>' +
        '<p class="sy-dim">' + esc(unitTitle(cf.k, cf)) + ' изменили и в кабинете, и в старом приложении. Какой вариант оставить? Второй пропадёт в обоих местах.</p>' +
        '<div class="sy-two"><div class="sy-var"><div class="sy-h">В кабинете</div>' + describe(cf.k, cf.mine) + '</div>' +
        '<div class="sy-var"><div class="sy-h">В старом приложении</div>' + describe(cf.k, cf.theirs) + '</div></div>' +
        '<div class="sy-btns"><button class="btn" data-pick="mine">Оставить как в кабинете</button><button class="btn" data-pick="theirs">Взять из старого приложения</button></div>');
      o.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { o.remove(); resolve(b.dataset.pick); }));
    });
  }
  // оплату удалили в одном месте: удалить и во втором или вернуть
  function askDelete(cf){
    const inCab = cf.mine === undefined, v = cf.mine || cf.theirs;
    return new Promise(resolve => {
      const o = modal('<h3>Оплату удалили ' + (inCab ? 'в кабинете' : 'в старом приложении') + '</h3>' +
        '<div class="sy-var">' + esc(payLine(v)) + '</div>' +
        '<p class="sy-dim">Удалить её и ' + (inCab ? 'в старом приложении' : 'в кабинете') + '?</p>' +
        '<div class="sy-btns"><button class="btn" data-pick="del">Удалить и там</button><button class="btn quiet" data-pick="keep">Вернуть оплату</button></div>');
      o.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
        o.remove();
        // del — сторона, где удалили; keep — сторона, где оплата осталась
        resolve(b.dataset.pick === 'del' ? (inCab ? 'mine' : 'theirs') : (inCab ? 'theirs' : 'mine'));
      }));
    });
  }
  function payCounts(cab, RN, K, mg){
    const find = resolver(cab, RN);
    const pays = Object.keys(RN).filter(k => k.startsWith('$:') && !eq(RN[k], K[k]) && K[k] === undefined).map(k => RN[k]);
    const sum = pays.reduce((n, p) => n + p.a, 0);
    const rates = Object.keys(RN).filter(k => k.startsWith('r:') && K[k] === undefined).length;
    const totals = Object.keys(RN).filter(k => k.startsWith('x:') && K[k] === undefined).length;
    const guests = {};
    pays.forEach(p => { if (!find(p.s)) guests[norm(p.s)] = p.s; });
    const toOld = Object.keys(K).filter(k => PAYK(k) && !eq(K[k], RN[k]) && !mg.conflicts.some(x => x.k === k)).length;
    const both = mg.conflicts.filter(x => PAYK(x.k)).length;
    return { n: pays.length, sum, rates, totals, guests: Object.values(guests), toOld, both };
  }
  function payText(pc){
    return '<p>Оплаты из старого приложения: <b>' + pc.n + '</b>' + (pc.n ? ' на ' + esc(rub(pc.sum)) : '') + '. Ставки учеников: <b>' + pc.rates + '</b>.' +
      (pc.totals ? ' Ручных итогов дня: <b>' + pc.totals + '</b>.' : '') + '</p>' +
      (pc.guests.length ? '<p>Оплаты учеников, которых нет в кабинете, придут на имя (как гости): ' + pc.guests.map(esc).join(', ') + '.</p>' : '') +
      (pc.toOld ? '<p>Из кабинета уйдёт в старое приложение: ' + pc.toOld + ' (оплаты, ставки).</p>' : '') +
      (pc.both ? '<p>Есть и тут и там, по-разному: ' + pc.both + ' — спросим по каждому.</p>' : '') +
      '<p class="sy-dim">Остаток и долг кабинет считает по тем же правилам, что старое приложение (Настройки → Оплаты). Разовые оплаты кабинета в старое не уходят.</p>';
  }
  function payPreview(cab, RN, K, mg){
    const pc = payCounts(cab, RN, K, mg);
    return new Promise(resolve => {
      const o = modal('<h3>Оплаты: первая синхронизация со старым приложением</h3>' + payText(pc) +
        '<p class="sy-dim">Перед импортом сохраните копию в старом приложении («Сохранить файл»).</p>' +
        '<div class="sy-btns"><button class="btn" id="syPayGo">Импортировать оплаты</button><button class="btn quiet" id="syPayNo">Позже</button></div>');
      o.querySelector('#syPayGo').addEventListener('click', () => { o.remove(); resolve(true); });
      o.querySelector('#syPayNo').addEventListener('click', () => { o.remove(); resolve(false); });
    });
  }
  function preview(cab, raw, RN, K, mg, from, payOn){
    const find = resolver(cab, RN);
    const dayKeys = Object.keys(RN).filter(k => k.startsWith('d:'));
    const nLessons = dayKeys.reduce((n, k) => n + RN[k].length, 0);
    const past = Object.keys(raw.schedule || {}).filter(d => d < from && (raw.schedule[d].rows || []).some(isLessonRow));
    const nPast = past.reduce((n, d) => n + raw.schedule[d].rows.filter(isLessonRow).length, 0);
    const studs = Object.keys(RN).filter(k => k.startsWith('s:')).map(k => RN[k]);
    // старое — источник правды: заводим всех его учеников (архивных — в архив);
    // «похожих» не заводим, пока преподаватель не решит (список в настройках)
    const matched = Object.keys(RN).filter(k => k.startsWith('s:') && cab.link[k.slice(2)]).map(k => RN[k]);
    const fresh = cab.create.map(id => RN['s:' + id]).filter(Boolean);
    const pend = cab.pend || [];
    const inList = {};
    studs.forEach(s => { inList[norm(s.n)] = 1; });
    const guests = {};
    dayKeys.forEach(k => RN[k].forEach(l => l.p.forEach(x => { if (!inList[norm(x[0])] && !find(x[0])) guests[norm(x[0])] = x[0]; })));
    const tpls = Object.keys(RN).filter(k => k.startsWith('t:')).length;
    const toOld = keysOf(K).filter(k => !eq(K[k], RN[k]) && !mg.conflicts.some(c => c.k === k));
    return new Promise(resolve => {
      const o = modal('<h3>Первая синхронизация: импорт из старого приложения</h3>' +
        '<p>Занятия: <b>' + nLessons + '</b> в ' + dayKeys.length + ' днях, с ' + esc(dayTitle(from)) + ' и дальше. Шаблонов недели: <b>' + tpls + '</b>.</p>' +
        (nPast ? '<label class="sy-chk"><input type="checkbox" id="syHist" checked> Перенести и прошлые занятия: ' + nPast + ' (до ' + esc(dayTitle(from)) + '). Их дальше не сводим.</label>' : '') +
        (matched.length ? '<p>Уже есть в кабинете — свяжем по имени: ' + matched.map(s => '<b>' + esc(s.n) + '</b>').join(', ') + '.</p>' : '') +
        (fresh.length ? '<p>Ученики старого приложения, которых нет в кабинете, — заведём (архивных сразу в архив):</p><div class="sy-list">' +
          fresh.map(s => '<div class="sy-chk" data-new="' + esc(s.n) + '">' + esc(s.n) + (s.a ? ' <span class="sy-dim">(в архиве)</span>' : '') + '</div>').join('') + '</div>' : '') +
        (pend.length ? '<p>Похожи на учеников кабинета — не заводим, решите в настройках («Похожие ученики»): ' + pend.map(x => '<b>' + esc(x.n) + '</b> ~ ' + x.cands.map(c => esc(c.n)).join(' / ')).join('; ') + '.</p>' : '') +
        (Object.keys(guests).length ? '<p>Только в строках расписания, останутся гостями (завести можно потом): ' + Object.values(guests).map(esc).join(', ') + '.</p>' : '') +
        (toOld.length ? '<p>Из кабинета уйдёт в старое приложение: ' + toOld.length + ' ' + 'разделов (дни, ученики, шаблоны).</p>' : '') +
        (mg.conflicts.length ? '<p>Есть и тут и там, по-разному: ' + mg.conflicts.length + ' — спросим по каждому.</p>' : '') +
        (payOn ? payText(payCounts(cab, RN, K, mg)) : '') +
        '<p class="sy-dim">Перед импортом сохраните копию в старом приложении («Сохранить файл»).</p>' +
        '<div class="sy-btns"><button class="btn" id="syGo">Импортировать</button><button class="btn quiet" id="syNo">Отмена</button></div>');
      o.querySelector('#syGo').addEventListener('click', () => {
        const h = o.querySelector('#syHist');
        o.remove();
        resolve({ history: !!(h && h.checked) });
      });
      o.querySelector('#syNo').addEventListener('click', () => { o.remove(); resolve(null); });
    });
  }

  // гостей с этим именем — в ученика: занятия, слоты шаблонов, оплаты.
  // Гость, который уже стоит в том же занятии рядом с учеником, остаётся гостем
  // (unique lesson_id + student_id) — его покажет список похожих
  async function guestsTo(s, name){
    const c = need();
    for (const t of ['lesson_students', 'template_slot_students', 'payments']) {
      let rows;
      const own = t === 'lesson_students' ? 'lesson_id' : t === 'template_slot_students' ? 'slot_id' : null;
      try { rows = await run(c.from(t).select('id' + (own ? ', ' + own : '')).eq('guest_name', name)) || []; }
      catch (e) { if (t === 'payments' && missing(e)) continue; throw e; }
      if (!rows.length) continue;
      let busy = {};
      if (own) (await run(c.from(t).select(own).eq('student_id', s.id)) || []).forEach(r => { busy[r[own]] = 1; });
      for (const r of rows) if (!own || !busy[r[own]]) await run(c.from(t).update({ student_id: s.id, guest_name: null }).eq('id', r.id));
    }
  }

  /* ══ похожие ученики: только список и действия по кнопке ══ */
  const LS_NOTDUP = 'cabinet:sync:notdup';
  const notDup = () => { try { return JSON.parse(localStorage.getItem(LS_NOTDUP) || '[]'); } catch (e) { return []; } };
  const pairKey = (a, b) => [a, b].sort().join('|');
  // пары учеников кабинета с одинаковыми или похожими именами. Пара, где оба
  // привязаны к разным живым ученикам старого, — не дубль: в источнике правды
  // это два человека («Даша» и «Даша2»)
  function findDups(cab, M){
    const of = {}, out = [], skip = notDup();
    Object.keys(cab.link).forEach(id => { if (M['s:' + id]) of[cab.link[id]] = id; });
    const st = cab.students.slice().sort((a, b) => (!!a.archived_at) - (!!b.archived_at) || String(a.name).localeCompare(String(b.name), 'ru'));
    for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
      const a = st[i], b = st[j];
      if (!(sameN(a.name, b.name) || similar(a.name, b.name))) continue;
      if (of[a.id] && of[b.id]) continue;
      if (skip.indexOf(pairKey(a.id, b.id)) >= 0) continue;
      // оставить: привязанного к старому, потом действующего (st уже так отсортирован)
      const [keep, drop] = !of[a.id] && of[b.id] ? [b, a] : [a, b];
      out.push({ keep: { id: keep.id, n: keep.name, a: !!keep.archived_at, old: !!of[keep.id] }, drop: { id: drop.id, n: drop.name, a: !!drop.archived_at, old: !!of[drop.id] } });
    }
    return out;
  }
  // одинаковые имена в самом старом: строки расписания там связаны с учеником
  // только по имени — поправить можно только там
  function oldDupNames(M){
    const cnt = {}, name = {};
    Object.keys(M).forEach(k => { if (k.startsWith('s:') && M[k]) { const n = norm(M[k].n); cnt[n] = (cnt[n] || 0) + 1; name[n] = M[k].n; } });
    return Object.keys(cnt).filter(n => cnt[n] > 1).map(n => name[n]);
  }
  // «это один ученик»: ученик старого id ↔ ученик кабинета; имя возьмём из старого
  function linkPair(oldId, cabId){ decide.link[oldId] = cabId; S.pairs = (S.pairs || []).filter(x => x.id !== oldId); emit(); return sync(true); }
  // «разные»: ученика старого заводим отдельно
  function separate(oldId){ decide.sep[oldId] = 1; S.pairs = (S.pairs || []).filter(x => x.id !== oldId); emit(); return sync(true); }
  function notDuplicate(a, b){
    const list = notDup(), k = pairKey(a, b);
    if (list.indexOf(k) < 0) list.push(k);
    try { localStorage.setItem(LS_NOTDUP, JSON.stringify(list)); } catch (e) {}
    S.dups = (S.dups || []).filter(x => pairKey(x.keep.id, x.drop.id) !== k);
    emit();
  }
  // слить drop в keep — только по подтверждению преподавателя. Ничего не
  // удаляем: занятия, слоты, оплаты, ставки, группы и журнал переносим, а drop
  // уходит в архив без привязки. Строку, которая у keep уже есть (то же
  // занятие, та же дата ставки), оставляем у drop — и сообщаем, сколько таких
  async function mergeStudents(keepId, dropId){
    const c = need();
    const rows = await run(c.from('students').select('*').in('id', [keepId, dropId])) || [];
    const keep = rows.find(x => x.id === keepId), drop = rows.find(x => x.id === dropId);
    if (!keep || !drop) throw new Error('Ученик не найден');
    const sy = await run(c.from('ext_sync').select('base').eq('source', SOURCE).maybeSingle());
    const link = (sy && sy.base && sy.base.link) || {}, u = (sy && sy.base && sy.base.u) || {};
    const kOld = Object.keys(link).find(id => link[id] === keepId && u['s:' + id]);
    const dOld = Object.keys(link).find(id => link[id] === dropId && u['s:' + id]);
    if (kOld && dOld) throw new Error('Оба ученика есть в старом приложении — сначала уберите лишнего там');
    let left = 0;
    const move = async (table, own) => {
      let list;
      try { list = await run(c.from(table).select('id' + (own ? ', ' + own : '')).eq('student_id', dropId)) || []; }
      catch (e) { if (missing(e)) return; throw e; }
      let busy = {};
      if (own) (await run(c.from(table).select(own).eq('student_id', keepId)) || []).forEach(r => { busy[r[own]] = 1; });
      for (const r of list) {
        if (own && busy[r[own]]) { left++; continue; }
        await run(c.from(table).update({ student_id: keepId }).eq('id', r.id));
      }
    };
    await move('lesson_students', 'lesson_id');
    await move('template_slot_students', 'slot_id');
    await move('payments', null);
    await move('student_rates', 'valid_from');
    await move('student_task_log', null);
    // группы: первичный ключ (group_id, student_id), id у строки нет
    const gm = await run(c.from('student_group_members').select('group_id').eq('student_id', dropId)) || [];
    const gk = {};
    (await run(c.from('student_group_members').select('group_id').eq('student_id', keepId)) || []).forEach(r => { gk[r.group_id] = 1; });
    for (const r of gm) {
      if (gk[r.group_id]) { left++; continue; }
      await run(c.from('student_group_members').update({ student_id: keepId }).eq('group_id', r.group_id).eq('student_id', dropId));
    }
    // пустые поля карточки — из второго, заполненные не трогаем
    const fill = {};
    ['grade', 'exam', 'note', 'account_email', 'dur_min', 'pay_mode'].forEach(f => {
      if ((keep[f] == null || keep[f] === '') && drop[f] != null && drop[f] !== '') fill[f] = drop[f];
    });
    const kb = Array.isArray(keep.boards) ? keep.boards : [], db = Array.isArray(drop.boards) ? drop.boards : [];
    if (db.some(b => kb.indexOf(b) < 0)) fill.boards = kb.concat(db.filter(b => kb.indexOf(b) < 0));
    if (Object.keys(fill).length) await run(c.from('students').update(fill).eq('id', keepId));
    await run(c.from('students').update({ ext_name: null, archived_at: drop.archived_at || new Date().toISOString() }).eq('id', dropId));
    // связь со старым переходит к оставшемуся
    if (dOld) decide.link[dOld] = keepId;
    notDuplicate(keepId, dropId);          // слитая пара в списке похожих больше не нужна
    if (opts.onChanged) opts.onChanged();
    if (readCfg()) await sync(true);
    return { left };
  }

  /* ══ «завести ученика» из незнакомого имени ══ */
  async function adopt(name){
    const c = need();
    // ученик с таким именем уже есть — второго не заводим, только переводим гостей
    const have = await run(c.from('students').select(SCOLS)) || [];
    const same = have.filter(x => sameN(x.name, name) || sameN(x.ext_name, name));
    if (same.length) {
      const s0 = same.find(x => !x.archived_at) || same[0];
      await guestsTo(s0, name);
      S.unknown = S.unknown.filter(n => norm(n) !== norm(name));
      emit();
      if (opts.onChanged) opts.onChanged();
      return s0;
    }
    const s = await run(c.from('students').insert({ name: name.slice(0, 80), ext_name: name.slice(0, 80) }).select(SCOLS).single());
    await guestsTo(s, name);
    S.unknown = S.unknown.filter(n => norm(n) !== norm(name));
    emit();
    if (opts.onChanged) opts.onChanged();
    return s;
  }
  function skipName(name){
    const list = skipped();
    if (list.map(norm).indexOf(norm(name)) < 0) list.push(name);
    try { localStorage.setItem(LS_SKIP, JSON.stringify(list)); } catch (e) {}
    S.unknown = S.unknown.filter(n => norm(n) !== norm(name));
    emit();
  }

  /* ══ когда синхронизировать ══ */
  let kickT = 0, timer = 0;
  const delay = () => (window.SCHEDULE_SYNC_DELAY != null ? window.SCHEDULE_SYNC_DELAY : 4000);
  function kick(){
    if (!readCfg()) return;
    clearTimeout(kickT);
    kickT = setTimeout(() => sync(false), delay());
  }
  // правки кабинета идут через ScheduleCloud / CabinetCloud — после каждой
  // удачной записи синхронизируем (с задержкой: правки идут пачками)
  function wrap(obj, names){
    names.forEach(n => {
      const f = obj && obj[n];
      if (typeof f !== 'function' || f.__sync) return;
      const w = function(){ const p = f.apply(this, arguments); Promise.resolve(p).then(kick, () => {}); return p; };
      w.__sync = true;
      obj[n] = w;
    });
  }
  function init(o){
    opts = o || {};
    wrap(SC, ['addLesson', 'updateLesson', 'applyEdits', 'deleteLesson', 'addPeople', 'setStatus', 'removePerson', 'addGroup', 'updateGroup', 'setGroupMembers', 'deleteGroup',
      'addTemplate', 'renameTemplate', 'deleteTemplate', 'setActiveTemplate', 'addSlot', 'updateSlot', 'deleteSlot', 'addSlotPeople', 'removeSlotPerson', 'setSlotPeople', 'duplicateTemplate']);
    wrap(C, ['addStudent', 'updateStudent', 'setArchived', 'saveSettings']);
    // оплаты, ставки, способ оплаты, флаги участника (В4(в))
    wrap(window.Payments, ['addPayment', 'updatePayment', 'deletePayment', 'setRate', 'deleteRate', 'setMode', 'setRateExtra', 'setDayTotal']);
    wrap(SC, ['setPart', 'applyEdits']);
    clearInterval(timer);
    timer = setInterval(() => { if (document.visibilityState === 'visible' && readCfg()) sync(false); }, EVERY_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && readCfg() && (!S.at || Date.now() - new Date(S.at).getTime() > 60000)) sync(false);
    });
    S.status = readCfg() ? 'idle' : 'off';
  }
  function configure(url, code){
    try {
      // код пустой, но уже сохранён — меняем только адрес
      if (url && (code || localStorage.getItem(LS_CODE))) { localStorage.setItem(LS_URL, String(url).trim()); if (code) localStorage.setItem(LS_CODE, String(code)); }
      else { localStorage.removeItem(LS_URL); localStorage.removeItem(LS_CODE); }
    } catch (e) {}
    setS({ status: readCfg() ? 'idle' : 'off', error: '' });
  }
  function config(){ const c = readCfg(); return c ? { url: c.url, hasCode: true } : { url: '', hasCode: false }; }

  // вёрстка окон — здесь же, чтобы модуль был самодостаточным
  const css = document.createElement('style');
  css.textContent = '.sy-modal{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.sy-box{background:var(--panel,#fff);color:var(--ink,#222);border-radius:14px;max-width:640px;width:100%;max-height:90vh;overflow:auto;padding:18px 20px;box-shadow:0 10px 40px rgba(0,0,0,.3)}' +
    '.sy-box h3{margin:0 0 10px}.sy-dim{opacity:.7;font-size:13px}.sy-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}' +
    '.sy-var{border:1px solid var(--line,#ddd);border-radius:10px;padding:10px;font-size:14px}.sy-h{font-weight:600;margin-bottom:6px}' +
    '.sy-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.sy-chk{display:block;margin:4px 0}.sy-list{max-height:200px;overflow:auto}' +
    '@media (max-width:520px){.sy-two{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  window.ScheduleSync = { init, sync: () => sync(true), syncAuto: () => sync(false), configure, config, state: S, onChange: f => { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; },
    adopt, skipName, linkPair, separate, notDuplicate, mergeStudents,
    // для тестов: чистые функции сведения
    _t: { similar, rowNorm, rowFrom, buildRows, rowsToN, merge, remoteUnits, renameRaw, oldPayUnit, oldRateUnit, payToRaw, tidyPays, applyToRaw } };
})();
