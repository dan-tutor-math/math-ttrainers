/* ==========================================================
   schedule.js — вкладка «Расписание» кабинета (задача В1а).

   Одни данные (lessons + lesson_students, schedule-cloud.js) — два вида:
     «Строки» — как в приложении Даниила: дни списком, строка «время +
                имена», быстрый ввод «15:00 Маша, Петя», статус у каждого
                ученика одним нажатием (○ → ✓ → ✕ → ↷);
     «Неделя» — сетка часов как в планерах: плашка высотой в длительность,
                свободные окна видны сразу; клик по пустому — новое
                занятие, перетаскивание и растягивание с шагом 15 минут.
   Решения и разбор — claude-notes/schedule-audit.md.

   Вид запоминается в localStorage этого устройства, а не в настройках
   на сервере: на телефоне удобны «Строки», на компьютере «Неделя», и
   выбор на одном не должен переключать другое.

   Незнакомое имя в быстром вводе не заводится молча (решение Даниила):
   спрашиваем «завести ученика» или «оставить гостем» (guest_name).

   Кабинет зовёт Schedule.init({...}) один раз и Schedule.show(неделя) при
   каждом заходе на #/schedule[/ГГГГ-ММ-ДД].
   ========================================================== */
(function(){
  'use strict';
  const SC = window.ScheduleCloud;
  const experimental = document.documentElement.hasAttribute('data-experimental-cabinet');
  const STEP = 15;                 // шаг сетки, минут (решение Даниила)
  const PX = 1;                    // пикселей на минуту в сетке: час = 60px
  const VIEW_KEY = 'cabinet:schedule:view';
  const DAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const DAY_LONG = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const ST_SIGN = { plan: '○', done: '✓', skip: '✕', move: '↷' };
  const ST_NAME = { plan: 'запланировано', done: 'проведено', skip: 'пропуск', move: 'перенос' };
  // порядок нажатий — решение Даниила 14.11: проведено → перенос → отменено
  const ST_NEXT = { plan: 'done', done: 'move', move: 'skip', skip: 'plan' };
  // что значит формат — в подсказке и легенде: подпись должна быть понятна
  // любому преподавателю, не только Даниилу
  const FMT_HINT = {
    single: 'один ученик',
    pair: 'двое одновременно, одно занятие на двоих',
    group: 'трое и больше вместе',
    semi: 'двое параллельно, преподаватель переходит от одного к другому',
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => (n < 10 ? '0' : '') + n;

  /* ── даты: день — строка ГГГГ-ММ-ДД по местному времени ── */
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const weekday = s => (toDate(s).getDay() + 6) % 7;          // 0 — понедельник
  const mondayOf = s => addDays(s, -weekday(s));
  const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(toDate(s));
  function rangeText(mon){
    const a = toDate(mon), b = toDate(addDays(mon, 6));
    if (a.getMonth() === b.getMonth()) return a.getDate() + ' – ' + b.getDate() + ' ' + MONTHS[b.getMonth()] + ' ' + b.getFullYear();
    return a.getDate() + ' ' + MONTHS[a.getMonth()] + ' – ' + b.getDate() + ' ' + MONTHS[b.getMonth()] + ' ' + b.getFullYear();
  }
  const dayText = s => { const d = toDate(s); return d.getDate() + ' ' + MONTHS[d.getMonth()]; };

  /* ── время: минута суток ── */
  const hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  function timeText(l){
    if (l.start_min == null) return 'без времени';
    return hm(l.start_min) + ' – ' + hm(Math.min(1440, l.start_min + l.dur_min));
  }
  function parseHM(h, m){
    const H = Number(h), M = m == null || m === '' ? 0 : Number(m);
    return H >= 0 && H <= 24 && M >= 0 && M <= 59 && H * 60 + M <= 1440 ? H * 60 + M : null;
  }
  // «15:00 Маша, Петя», «9.30-11 Маша», «15 Петя», «Маша» (без времени)
  function parseQuick(text){
    const t = String(text || '').trim();
    const m = t.match(/^(\d{1,2})(?:[:.](\d{2}))?(?:\s*[-–—]\s*(\d{1,2})(?:[:.](\d{2}))?)?(?=\s|,|$)\s*,?\s*(.*)$/);
    let start = null, end = null, rest = t;
    if (m) {
      start = parseHM(m[1], m[2]);
      if (m[3] != null) end = parseHM(m[3], m[4]);
      rest = m[5];
      if (start != null && start >= 1440) start = null;
      if (end != null && start != null && end <= start) end = null;
    }
    const seen = new Set();
    const names = rest.split(/[,;]+/).map(s => s.trim().replace(/\s+/g, ' ')).filter(s => {
      const k = norm(s);
      if (!s || seen.has(k)) return false;
      seen.add(k); return true;
    });
    return { start, end, names };
  }

  /* ── ученики: имя из ввода → ученик ── */
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  // точное полное имя; иначе «Маша» → «Маша Иванова» (по первым словам).
  // Несколько подходящих — спрашиваем, не угадываем
  function matchName(name, list){
    const n = norm(name);
    const exact = list.filter(s => norm(s.name) === n);
    if (exact.length) return exact;
    const words = n.split(' ');
    return list.filter(s => {
      const sw = norm(s.name).split(' ');
      return words.every((w, i) => sw[i] && sw[i].indexOf(w) === 0);
    });
  }

  /* ── состояние ── */
  let api = null, host = null;
  const st = { week: null, lessons: [], students: [], byId: {}, view: null, loadTok: 0, err: '', loading: false,
               mode: 'week', groups: [], tpls: [], tplId: null,    // mode: week | tpl | groups (В1б)
               // оплаты недели (В4а, payments.js): способ оплаты учеников,
               // ставки, «оплатил» по id участия; armed — «снять оплату?»
               pay: { modes: {}, rates: {}, linked: {} }, armed: null,
               // ручные итоги дней недели { день: { amount } } (В4б,
               // cabinet-stats.sql); dtOpen — у какого дня открыта правка
               totals: {}, dtOpen: null,
               // shown — неделя, чьи данные уже на экране (из локальной копии
               // или прошлой загрузки): её обновляем молча, без «Загружаем»;
               // edits — свои правки оплат и итогов дня (правки занятий
               // считает schedule-cloud.js, SC.writes)
               shown: null, edits: 0,
               // окно загруженных занятий: неделя или весь месяц (см. winOf); wopen — какие недели списка развёрнуты
               win: null, shownWin: null, wopen: {},
               // шаги загрузки для строки #scSteps: local — on (показана
               // локальная копия) | none; cloud — run | ok | err
               steps: { local: 'none', cloud: 'run', open: false } };
  let modal = null;           // открытая карточка занятия
  const undoHistory = [];
  let undoOrder = 0, undoWrites = 0, undoBusy = false;
  const sameValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

  function paintUndo(){
    const b = host && host.querySelector('#scUndo'), last = undoHistory.at(-1);
    if (!b) return;
    b.disabled = !last || undoBusy || undoWrites > 0;
    b.title = (last ? 'Отменить: ' + last.label : 'Пока нечего отменять') + ' (⌘Z / Ctrl+Z)';
  }
  function rememberUndo(label, restore, order = ++undoOrder){
    undoHistory.push({ label, restore, order });
    undoHistory.sort((a, b) => a.order - b.order);
    if (undoHistory.length > 50) undoHistory.shift();
    paintUndo();
  }
  async function undoLast(){
    const action = undoHistory.at(-1);
    if (!action || undoWrites || undoBusy) return;
    undoBusy = true;
    R.closeMenu();
    paintUndo();
    const forget = () => {
      const index = undoHistory.indexOf(action);
      if (index >= 0) undoHistory.splice(index, 1);
    };
    try {
      await action.restore();
      forget();
      api.toast('Отменено: ' + action.label);
    } catch (error) {
      if (error.code === 'undo_conflict') forget();
      api.toast('Не удалось отменить: ' + error.message);
    } finally {
      undoBusy = false;
      paintUndo();
    }
  }
  function editFields(row, patch){
    return Object.fromEntries(Object.keys(patch).map(key => [key, row[key] ?? null]));
  }
  async function recordEdit(label, apply, changes){
    const order = ++undoOrder, owner = api.userId();
    undoWrites++;
    paintUndo();
    try {
      const result = await apply();
      const edits = changes(result).flatMap(edit => {
        const fields = Object.keys(edit.after).filter(key => !sameValue(edit.before[key], edit.after[key]));
        if (!fields.length) return [];
        const patch = Object.fromEntries(fields.map(key => [key, edit.after[key]]));
        return [{ ...edit, before: editFields(edit.before, patch), after: patch }];
      });
      if (edits.length && owner === api.userId()) rememberUndo(label, async () => {
        try {
          await SC.applyEdits(edits, { reverse: true });
          if (owner === api.userId()) for (const edit of edits) {
            if (!edit.part) window.CabinetLessonTiming?.notify(edit.id, edit.before);
          }
        } finally {
          if (owner === api.userId() && st.win) { await load(); paintPayCard(); paintStudentCards(); }
        }
      }, order);
      return result;
    } finally {
      undoWrites--;
      paintUndo();
    }
  }

  function readView(){
    try { const v = localStorage.getItem(VIEW_KEY); if (v === 'list' || v === 'grid') return v; } catch (e) {}
    return window.matchMedia && window.matchMedia('(max-width: 700px)').matches ? 'list' : 'grid';
  }
  let revealView = false;
  function setView(v){
    if (v === st.view) return;
    st.view = v;
    revealView = true;
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
    if (!applyWin() || host?.querySelector('.sc-views')?.dataset.view !== v) render();
  }
  /* ── окно данных: одна неделя или весь месяц ──
     В виде «Строки» (если не выключено в «Вид → Показ») недели месяца идут
     списком, и править можно любую развёрнутую. Поэтому занятия грузим за
     весь месяц целиком (недели, которые его задевают), а st.week — «текущая»
     неделя: у неё открыты блоки и на неё смотрят сводки. Месяц недели — тот,
     на который приходится её четверг (как у итога месяца) */
  const monthKey = mon => addDays(mon, 3).slice(0, 7);
  const monthMode = () => st.view === 'list' && look.span !== 'week';
  function winOf(mon){
    if (!monthMode()) return { from: mon, to: addDays(mon, 6) };
    const ym = monthKey(mon), y = Number(ym.slice(0, 4)), m = Number(ym.slice(5));
    return { from: mondayOf(ym + '-01'), to: addDays(mondayOf(ym + '-' + pad(new Date(y, m, 0).getDate())), 6) };
  }
  const winKey = w => (w || st.win).from + '|' + (w || st.win).to;
  // ключ копии: окно в одну неделю — её понедельник (как раньше), месяц — «с|по»
  const cKey = w => { w = w || st.win; return w.to === addDays(w.from, 6) ? w.from : winKey(w); };
  const inWin = day => !!st.win && day >= st.win.from && day <= st.win.to;
  const weeksOfWin = () => { const a = []; for (let m = st.win.from; m <= st.win.to; m = addDays(m, 7)) a.push(m); return a; };
  const weekOpen = mon => (mon in st.wopen ? st.wopen[mon] : mon === st.week);
  const weekLessons = mon => st.lessons.filter(l => l.day >= mon && l.day <= addDays(mon, 6));
  // вид или «Показ» поменяли — окно данных могло стать другим (неделя ↔ месяц).
  // true — запустили перезагрузку (она сама перерисует)
  function applyWin(){
    if (!st.week) return false;
    const nw = winOf(st.week);
    if (st.win && winKey(nw) === winKey()) return false;
    const old = st.win;
    st.win = nw;
    const cached = cacheWeek(cKey());
    if (cached) { applyData(cached); st.err = ''; st.loading = false; st.shown = st.week; st.shownWin = winKey(); }
    else if (old && nw.from >= old.from && nw.to <= old.to && st.shownWin) {
      // новое окно целиком внутри загруженного — берём из него, свежее подтянет load()
      st.lessons = st.lessons.filter(l => inWin(l.day));
      Object.keys(st.totals || {}).forEach(d => { if (!inWin(d)) delete st.totals[d]; });
      st.shownWin = winKey();
    }
    load();
    return true;
  }
  const settings = () => (api.settings && api.settings()) || {};
  const fmtLabel = f => ((settings().formatLabels || {})[f]) || ({ single: 'Индивидуальное', pair: 'Пара', group: 'Группа', semi: 'Полупараллелка' })[f];
  const defaultFormat = n => (n >= 3 ? 'group' : n === 2 ? 'pair' : 'single');
  // своя длительность ученика важнее настройки; у нескольких — самая
  // длинная из своих (занятие не должно обрезать чьё-то время)
  function durFor(people){
    const own = people.map(p => p.student_id && st.byId[p.student_id] && st.byId[p.student_id].dur_min).filter(Boolean);
    if (own.length) return Math.max.apply(null, own);
    const m = Number(settings().lessonMin);
    return m >= 5 && m <= 720 ? m : 60;
  }
  function personName(p){
    if (p.student_id) { const s = st.byId[p.student_id]; return s ? s.name : 'ученик удалён'; }
    return p.guest_name || '';
  }
  const lessonsOf = day => st.lessons.filter(l => l.day === day)
    .sort((a, b) => (a.start_min == null ? -1 : a.start_min) - (b.start_min == null ? -1 : b.start_min));
  const findLesson = id => st.lessons.find(l => l.id === id);
  function plural(n, a, b, c){ const m10 = n % 10, m100 = n % 100; return n + ' ' + (m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); }

  /* ── локальная копия: неделя открывается сразу ──
     Старое приложение Даниила открывается мгновенно, потому что рисует
     расписание из своей копии, а кабинет ждал 5 запросов к Supabase подряд
     (каждый 0,5–1 с). Теперь последняя загруженная неделя лежит в
     localStorage (по аккаунту): показываем её сразу и тихо подменяем свежей.
     Хранится 8 последних недель; ученики, оплаты, пары и шаблоны — одни на
     все недели. Нет места или localStorage закрыт — просто без копии */
  const CACHE_KEY = 'cabinet:schedule:cache:';
  const CACHE_WEEKS = 8;
  const cacheKey = () => { const u = api && api.userId && api.userId(); return u ? CACHE_KEY + u : null; };
  function cacheRead(){
    const k = cacheKey();
    if (!k) return null;
    try { const c = JSON.parse(localStorage.getItem(k) || 'null'); return c && c.v === 1 && c.weeks ? c : null; } catch (e) { return null; }
  }
  function cacheWeek(mon){
    const c = cacheRead(), w = c && c.weeks[mon];  // mon — ключ окна (winKey)
    return w ? { students: c.students || [], lessons: w.lessons || [], pay: c.pay, totals: w.totals || {}, groups: c.groups || [], tpls: c.tpls || [] } : null;
  }
  let cacheT = 0;
  function cacheSave(){ clearTimeout(cacheT); cacheT = setTimeout(cacheWrite, 300); }
  function cacheWrite(){
    const k = cacheKey();
    if (!k || !st.week || st.shown !== st.week || st.shownWin !== winKey() || st.loading || st.err) return;
    const c = cacheRead() || { v: 1, weeks: {} };
    c.weeks[cKey()] = { at: Date.now(), lessons: st.lessons, totals: st.totals };
    Object.keys(c.weeks).sort((a, b) => c.weeks[b].at - c.weeks[a].at).slice(CACHE_WEEKS).forEach(w => { delete c.weeks[w]; });
    Object.assign(c, { students: st.students, pay: st.pay, groups: st.groups, tpls: st.tpls });
    try { localStorage.setItem(k, JSON.stringify(c)); }
    catch (e) {
      // переполнено — оставляем только эту неделю
      try { c.weeks = { [cKey()]: c.weeks[cKey()] }; localStorage.setItem(k, JSON.stringify(c)); } catch (e2) { try { localStorage.removeItem(k); } catch (e3) {} }
    }
  }
  function cacheClear(){
    try { Object.keys(localStorage).filter(k => k.indexOf(CACHE_KEY) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  }
  function applyData(d){
    setStudents(d.students);
    st.lessons = d.lessons;
    st.pay = d.pay || { modes: {}, rates: {}, linked: {} };
    st.totals = d.totals || {};
    st.groups = d.groups || [];
    st.tpls = d.tpls || [];
    if (!st.tpls.some(t => t.id === st.tplId)) st.tplId = (st.tpls.find(t => t.is_active) || st.tpls[0] || {}).id || null;
  }
  const writes = () => (SC.writes ? SC.writes() : 0) + st.edits;

  /* ── загрузка недели ──
     Две волны вместо пяти запросов подряд: всё, что не зависит друг от
     друга, — параллельно; оплаты берём по всем ученикам (не ждём занятий
     недели), итоги дней — сразу */
  /* ── строка шагов: локальная копия → облако → старое приложение ──
     Раньше неделя тихо подменялась свежей, и было не видно, что происходит.
     Строка живёт в #scSteps и перерисовывается сама (не всем render) */
  function stepsInner(sync){
    const sp = st.steps, fmt = at => new Date(at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const chip = (cls, mark, text) => '<span class="sc-step ' + cls + '"><i>' + mark + '</i>' + esc(text) + '</span>';
    const a = sp.local === 'on' ? chip('ok', '✓', 'Локальная копия показана') : chip('skip', '–', 'Локальной копии нет');
    const b = sp.cloud === 'run' ? chip('run', '', 'Загружаем свежее из облака…') : sp.cloud === 'err' ? chip('err', '!', 'Облако не отвечает') : chip('ok', '✓', 'Облако обновлено');
    let c = '';
    if (sync) {
      const s = sync.state;
      c = s.busy ? chip('run', '', 'Синхронизируем со старым приложением…')
        : s.status === 'ok' ? chip('ok', '✓', 'Старое приложение ' + fmt(s.at))
        : s.status === 'error' ? chip('err', '!', 'Старое приложение: ошибка')
        : chip('wait', '·', 'Старое приложение: ждёт очереди');
    }
    return a + '<span class="sc-step-arrow">›</span>' + b + (c ? '<span class="sc-step-arrow">›</span>' + c : '');
  }
  function paintSteps(){
    const el = host && host.querySelector('#scSteps');
    if (!el) return;
    const sync = window.ScheduleSync;
    const connected = !!sync?.config().url;
    const toggle = host.querySelector('#scStepsToggle');
    if (!connected) st.steps.open = false;
    toggle.hidden = !connected || st.mode !== 'week';
    el.hidden = toggle.hidden || !st.steps.open;
    toggle.setAttribute('aria-expanded', String(!el.hidden));
    toggle.title = el.hidden ? 'Показать состояние синхронизации' : 'Скрыть состояние синхронизации';
    toggle.setAttribute('aria-label', toggle.title);
    el.innerHTML = stepsInner(connected ? sync : null);
  }

  async function load(){
    const tok = ++st.loadTok;
    st.steps.cloud = 'run';
    paintSteps();
    const quiet = st.shown === st.week && st.shownWin === winKey() && !st.err;
    st.err = '';
    // эта неделя ещё не на экране — любая перерисовка (пришли настройки,
    // щелчок в соседней вкладке) показывает «Загружаем», а не пустую неделю
    // из старого st.lessons — иначе на миг «пропадали» занятия
    if (!quiet) { st.loading = true; render(true); }
    const w0 = writes();
    let fresh = null;
    try {
      const stuP = Promise.resolve(api.students());
      const [students, lessons, groups, tpls, totals, pay] = await Promise.all([stuP, SC.listRange(st.win.from, st.win.to), SC.listGroups(), SC.listTemplates(),
        dayTotals(), stuP.then(list => payInfo(list))]);
      fresh = { students, lessons, groups, tpls, totals, pay };
    } catch (e) {
      if (tok !== st.loadTok) return;
      st.loading = false;
      st.steps.cloud = 'err'; paintSteps();
      // на экране уже эта неделя — оставляем её и говорим, что не обновилась
      if (quiet) { api.toast('Не удалось обновить расписание: ' + (e.message || e)); return; }
      st.err = e.message || String(e);
      st.lessons = [];
      st.shown = null;
      st.shownWin = null;
      render();
      return;
    }
    if (tok !== st.loadTok) return;
    // пока шёл запрос, здесь что-то правили — ответ мог устареть, берём ещё раз
    if (writes() !== w0) return load();
    applyData(fresh);
    st.loading = false;
    st.shown = st.week;
    st.shownWin = winKey();
    st.steps.cloud = 'ok';
    render();
    cacheSave();
    if (INS()) INS().weekLoaded();
  }
  // Сведения об оплате не должны ломать расписание: нет payments.js, файл
  // cabinet-payments.sql не выполнен или сеть отказала — просто без них
  async function payInfo(students){
    const P = window.Payments, empty = { modes: {}, rates: {}, linked: {} };
    if (!P || (SC.hasPayCols && !SC.hasPayCols())) return empty;
    // ставки нужны и тем, кого на неделе нет: «Кто в этой неделе» берёт
    // норму «раз в неделю» из ставки, шаблон считает деньги по ставкам.
    // Берём всех учеников (и архивных — они бывают в прошлых неделях):
    // так не надо ждать занятий недели, и копия годится для любой недели
    const ids = (students || []).map(s => s.id);
    try { return await P.weekInfo(ids); } catch (e) { return empty; }
  }
  async function dayTotals(){
    const P = window.Payments, out = {};
    if (!P || !P.listDayTotals) return out;
    try { (await P.listDayTotals(st.win.from, st.win.to)).forEach(r => { out[r.day] = r; }); } catch (e) {}
    return out;
  }
  const paySet = () => (window.Payments ? window.Payments.paySettings(settings()) : { flags: [], skipRule: 'free' });
  const billOf = (p, l) => (window.Payments ? window.Payments.billOf(p, l, paySet()) : { pay: false });
  function setStudents(list){
    st.students = list || [];
    st.byId = {};
    st.students.forEach(s => { st.byId[s.id] = s; });
  }
  const activeStudents = () => st.students.filter(s => !s.archived_at);

  /* ── запись с откатом: интерфейс не ждёт сеть ── */
  async function patchLesson(l, patch, inline = false){
    if (undoBusy) {
      if (inline) throw new Error('Дождитесь окончания отмены предыдущей правки.');
      return;
    }
    const old = editFields(l, patch), owner = api.userId();
    Object.assign(l, patch);
    render();
    try {
      const fresh = await recordEdit('параметры занятия', () => SC.updateLesson(l.id, patch),
        row => [{ id: l.id, before: old, after: editFields(row, patch) }]);
      if (owner !== api.userId()) return;
      Object.assign(l, fresh);
      window.CabinetLessonTiming?.notify(l.id, editFields(fresh, patch));
      return fresh;
    } catch (e) {
      Object.assign(l, old);
      if (inline) throw e;
      if (owner === api.userId()) api.toast('Не сохранилось: ' + e.message);
    } finally {
      if (owner === api.userId()) {
        // После переноса в другой месяц окно закроется вместе с исчезнувшей плашкой.
        if (!inWin(l.day)) st.lessons = st.lessons.filter(x => x !== l);
        render();
      }
    }
  }
  function changeTiming(lesson, patch){
    return patchLesson(findLesson(lesson.id) || lesson, patch, true);
  }
  function openTiming(lesson, trigger, root){
    window.CabinetLessonTiming?.open(lesson, trigger, changeTiming, () =>
      root.querySelector('[data-lesson-timing="' + trigger.dataset.lessonTiming + '"]'));
  }
  async function changeStatus(l, p, status){
    if (undoBusy) return;
    const old = p.status;
    if (old === status) return;
    p.status = status;
    render();
    try {
      await recordEdit('статус занятия', () => SC.setStatus(p.id, status),
        () => [{ part: true, id: p.id, before: { status: old }, after: { status } }]);
    }
    catch (e) { p.status = old; api.toast('Не сохранилось: ' + e.message); render(); }
    paintPayCard();
  }
  function cycleStatus(l, p){ return changeStatus(l, p, ST_NEXT[p.status] || 'done'); }

  /* ══ оплаты на занятии (В4а) ══
     Решения Даниила 13.11 (payments-audit.md, раздел 5): пропуск по
     умолчанию не оплачивается (как перенос); причина остаётся пустой,
     пока её не укажет преподаватель. Карточка пропуска открывается по
     подписи у имени, а не сама — отметку ставят быстро и подряд. Отмена по
     вине преподавателя не считается, рядом — «назначить отработку».
     «Оплатил» — у учеников, которые платят за каждое занятие */
  async function setPart(l, p, patch){
    if (undoBusy) return;
    const old = editFields(p, patch);
    Object.assign(p, patch);
    render(); paintPayCard();
    try {
      const fresh = await recordEdit('отметка участника', () => SC.setPart(p.id, patch),
        row => [{ part: true, id: p.id, before: old, after: editFields(row, patch) }]);
      Object.assign(p, fresh);
    }
    catch (e) { Object.assign(p, old); api.toast('Не сохранилось: ' + e.message); }
    render(); paintPayCard();
  }
  const isAbsent = p => p.status === 'skip' || p.status === 'move' || !!p.by_teacher;
  function whyText(p, l){
    if (p.by_teacher) return 'по моей вине';
    return (p.reason ? p.reason + ' · ' : '') + (billOf(p, l).pay ? 'оплачивается' : 'без оплаты');
  }
  function flagsHtml(p){
    const ps = paySet();
    const names = (p.flags || []).map(id => ps.flags.find(f => f.id === id)).filter(Boolean).map(f => f.name);
    return (names.length ? '<span class="sc-flag" title="Флаги занятия">(' + esc(names.join(', ')) + ')</span>' : '') +
      (p.makeup ? '<span class="sc-mk" title="Отработка пропущенного занятия">отработка</span>' : '');
  }
  const pendingPayments = new Set();
  function paidBtn(p, l, compact = false){
    if (!p.student_id || st.pay.modes[p.student_id] !== 'lesson' || !billOf(p, l).pay) return '';
    const on = !!st.pay.linked[p.id], armed = st.armed === p.id;
    const label = armed ? 'Подтвердить снятие оплаты' : on ? 'Оплачено. Нажмите дважды, чтобы снять оплату' : 'Отметить оплату занятия';
    const text = compact ? (armed ? '×' : on ? '✓' : '₽') : '₽';
    const name = compact ? (on || armed ? label : 'Отметить оплату') + ' — ' + personName(p) : label;
    return '<button type="button" class="sc-paid' + (compact ? ' compact' : '') + (on ? ' on' : '') + (armed ? ' armed' : '') +
      '" data-paid="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="' + esc(name) + '" title="' + esc(name) + '"' +
      (pendingPayments.has(p.id) ? ' aria-disabled="true"' : '') + '>' + text + '</button>';
  }
  function renderPaid(p){
    const active = document.activeElement;
    const keepFocus = active?.matches('.sc-paid') && active.dataset.paid === p.id;
    render();
    if (keepFocus) host.querySelector('.sc-paid[data-paid="' + CSS.escape(p.id) + '"]')?.focus({ preventScroll: true });
  }
  async function togglePaid(l, p){
    const P = window.Payments, cur = st.pay.linked[p.id];
    if (!P || pendingPayments.has(p.id)) return;
    if (cur) {
      // второе нажатие — подтверждение: оплату жалко снять случайно
      if (st.armed !== p.id) {
        st.armed = p.id;
        renderPaid(p);
        api.toast('Нажмите ₽ ещё раз, чтобы снять оплату');
        return;
      }
      st.armed = null;
      pendingPayments.add(p.id);
      delete st.pay.linked[p.id];
      renderPaid(p); paintPanels();
      st.edits++;
      try { await P.deletePayment(cur.id); api.toast('Оплата снята'); }
      catch (e) { st.pay.linked[p.id] = cur; api.toast('Не сохранилось: ' + e.message); }
      st.edits++;
      pendingPayments.delete(p.id);
      renderPaid(p); paintPanels();
      return;
    }
    const price = P.rateOn(st.pay.rates[p.student_id], l.day, l.format);
    if (price == null) { api.toast('Сначала задайте ставку ученика во вкладке «Оплаты»'); return; }
    pendingPayments.add(p.id);
    st.pay.linked[p.id] = { id: null, amount: price };
    st.edits++;
    renderPaid(p); paintPanels();
    try {
      st.pay.linked[p.id] = await P.addPayment({ student_id: p.student_id, kind: 'single', paid_on: l.day, amount: price, lesson_student_id: p.id });
      api.toast('Оплачено: ' + P.money(price));
    } catch (e) { delete st.pay.linked[p.id]; api.toast('Не сохранилось: ' + e.message); }
    st.edits++;
    pendingPayments.delete(p.id);
    renderPaid(p); paintPanels();
  }

  // карточка пропуска: одна на страницу, висит до ×, Esc или щелчка мимо
  let payCard = null;     // { el, lessonId, pid, onKey, onDown, custom }
  function closePayCard(){
    if (!payCard) return;
    payCard.el.remove();
    document.removeEventListener('keydown', payCard.onKey);
    document.removeEventListener('pointerdown', payCard.onDown, true);
    payCard = null;
  }
  function openPayCard(l, p){
    closePayCard();
    const el = document.createElement('div');
    el.className = 'pay-card';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Пропуск занятия');
    document.body.appendChild(el);
    const onKey = e => { if (e.key === 'Escape') closePayCard(); };
    const onDown = e => { if (!el.contains(e.target) && !e.target.closest('.sc-why, [data-sp-why]')) closePayCard(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    payCard = { el, lessonId: l.id, pid: p.id, onKey, onDown, custom: false };
    el.addEventListener('click', onPayCardClick);
    el.addEventListener('submit', e => {
      if (e.target.id !== 'pcCustomForm') return;
      e.preventDefault();
      const c = curCard();
      const reason = e.target.elements.reason.value.trim();
      if (!c || !reason) return;
      payCard.custom = false;
      setPart(c.l, c.p, { reason, by_teacher: false });
    });
    paintPayCard();
  }
  function curCard(){
    if (!payCard) return null;
    const l = findLesson(payCard.lessonId), p = l && l.people.find(x => x.id === payCard.pid);
    return l && p ? { l, p } : null;
  }
  function paintPayCard(){
    if (!payCard) return;
    const c = curCard();
    if (!c || (!isAbsent(c.p) && c.p.status !== 'done')) { closePayCard(); return; }
    const { l, p } = c, ps = paySet(), b = billOf(p, l), P = window.Payments;
    const reasons = (P ? P.REASONS : []).slice();
    const cur = p.reason;
    if (cur && reasons.indexOf(cur) < 0) reasons.unshift(cur);
    const ruleSkip = ps.skipRule === 'charge' ? 'оплачивается' : 'не оплачивается';
    payCard.el.innerHTML =
      '<div class="sc-ed-head"><b>' + ST_SIGN[p.status] + ' ' + esc(ST_NAME[p.status]) + ' · ' + esc(personName(p)) + '</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
      '<div class="hint">' + esc(dayText(l.day) + ', ' + timeText(l)) + (p.status === 'skip' ? ' · по правилу прогул ' + ruleSkip : p.status === 'move' ? ' · перенос не оплачивается' : '') + '</div>' +
      '<div class="seg" id="pcBill"><button type="button" data-bill="free" class="' + (!b.pay ? 'on' : '') + '">Не оплачивается</button>' +
        '<button type="button" data-bill="charge" class="' + (b.pay ? 'on' : '') + '">Оплачивается</button></div>' +
      (isAbsent(p) ? '<div class="label" id="pcReasonLabel" style="margin-top:8px">Причина (необязательно)</div><div class="pc-reasons" id="pcReasons" role="group" aria-labelledby="pcReasonLabel">' +
        reasons.map(r => {
          const active = r === cur && !p.by_teacher;
          return '<button type="button" data-reason="' + esc(r) + '" class="' + (active ? 'on' : '') + '" aria-pressed="' + active + '">' + esc(r) + '</button>';
        }).join('') +
        '<button type="button" data-own="1" aria-expanded="' + payCard.custom + '">Своя причина</button>' +
        (cur ? '<button type="button" id="pcClearReason">Убрать причину</button>' : '') + '</div>' +
        (payCard.custom ? '<form class="pc-row" id="pcCustomForm"><input class="field" id="pcCustom" name="reason" maxlength="200" placeholder="Введите причину" aria-label="Своя причина" value="' + esc(cur || '') + '" required>' +
          '<button class="btn small" type="submit">Сохранить</button></form>' : '') +
        '<div class="pc-row"><button type="button" class="btn quiet small" id="pcTeacher" aria-pressed="' + (p.by_teacher ? 'true' : 'false') + '">' + (p.by_teacher ? '✓ ' : '') + 'По моей вине</button>' +
          (p.by_teacher ? '<button type="button" class="btn small" id="pcMakeup" title="Создать занятие в другой день с пометкой «отработка». В статистике ученика отработки считаются отдельно">Назначить отработку</button>' : '') +
        '</div>' + (p.by_teacher ? '<div class="hint">Отмена по вине преподавателя не считается.</div>' : '') : '');
    if (payCard.custom) { const i = payCard.el.querySelector('#pcCustom'); if (i && document.activeElement !== i) i.focus(); }
  }
  function onPayCardClick(e){
    const t = e.target.closest('button');
    const c = curCard();
    if (!t || !c) return;
    const { l, p } = c, ps = paySet();
    if (t.classList.contains('sc-x')) { closePayCard(); return; }
    if (t.dataset.bill) {
      // по правилу — без исключения (null): сменят правило — занятие пойдёт за ним
      const want = t.dataset.bill === 'charge';
      const byRule = p.status === 'done' ? true : p.status === 'skip' ? ps.skipRule === 'charge' : false;
      setPart(l, p, { bill: want === byRule ? null : t.dataset.bill, by_teacher: want ? false : p.by_teacher });
    } else if (t.dataset.reason) {
      payCard.custom = false;
      setPart(l, p, { reason: t.dataset.reason, by_teacher: false });
    } else if (t.id === 'pcClearReason') {
      payCard.custom = false;
      setPart(l, p, { reason: null });
    } else if (t.dataset.own) { payCard.custom = true; paintPayCard(); }
    else if (t.id === 'pcTeacher') setPart(l, p, { by_teacher: !p.by_teacher, bill: null });
    else if (t.id === 'pcMakeup') { closePayCard(); assignMakeup(l, p); }
  }
  // отработка — обычное занятие в другой день, помеченное «отработка» со
  // ссылкой на пропуск: так её можно посчитать в статистике ученика
  function assignMakeup(l, p){
    const day = addDays(l.day < today() ? today() : l.day, 1);
    openNew(day, null, { names: p.student_id ? personName(p) : '', makeup: { sid: p.student_id, forId: p.id } });
  }

  /* ── незнакомые имена: спросить, а не заводить молча ──
     box — куда нарисовать вопросы. Ответ — список участников или null
     (отмена). Новые ученики заводятся только после ответа на все вопросы */
  function resolveNames(names, box, opts){
    const noGuest = !!(opts && opts.noGuest);
    const list = activeStudents();
    const items = names.map(n => {
      const c = matchName(n, list);
      return { name: n, cands: c, choice: c.length === 1 ? { student_id: c[0].id } : null };
    });
    return new Promise(resolve => {
      const open = items.filter(it => !it.choice);
      if (!open.length) { box.innerHTML = ''; resolve(items.map(it => it.choice)); return; }
      const finish = async () => {
        if (items.some(it => !it.choice)) return;
        box.innerHTML = '<div class="hint">Сохраняем…</div>';
        try {
          for (const it of items) {
            if (it.choice.create) {
              const s = await api.addStudent(it.name);
              st.students.push(s); st.byId[s.id] = s;
              it.choice = { student_id: s.id };
            }
          }
          box.innerHTML = '';
          resolve(items.map(it => it.choice));
        } catch (e) { box.innerHTML = '<div class="form-msg">' + esc(e.message) + '</div>'; resolve(null); }
      };
      box.innerHTML = open.map((it, i) =>
        '<div class="sc-ask" data-i="' + items.indexOf(it) + '">' +
          '<span class="sc-ask-q">«' + esc(it.name) + '» — ' + (it.cands.length ? 'кого вы имели в виду?' : 'такого ученика нет') + '</span>' +
          '<span class="sc-ask-a">' +
            it.cands.map(s => '<button type="button" class="btn quiet small" data-pick="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('') +
            (it.cands.length ? '' : '<button type="button" class="btn quiet small" data-act="create">Завести ученика</button>') +
            (noGuest ? '' : '<button type="button" class="btn quiet small" data-act="guest">Оставить гостем</button>') +
          '</span></div>').join('') +
        '<div class="sc-ask-foot"><button type="button" class="btn quiet small" data-act="cancel">Отмена</button></div>';
      box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        if (b.dataset.act === 'cancel') { box.innerHTML = ''; resolve(null); return; }
        const row = b.closest('.sc-ask'), it = items[Number(row.dataset.i)];
        if (b.dataset.pick) it.choice = { student_id: b.dataset.pick };
        else if (b.dataset.act === 'create') it.choice = { create: true };
        else it.choice = { guest_name: it.name };
        row.classList.add('done');
        row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        finish();
      }));
    });
  }

  /* ── устойчивые пары и группы в быстром вводе (В1б) ──
     Название пары в строке («Маша + Петя») разворачивается в её учеников;
     а если ученики строки в точности совпали с составом сохранённой пары
     или группы, занятие сразу получает её формат, длительность и ссылку */
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.indexOf(x) >= 0);
  const liveGroups = () => st.groups.filter(g => !g.archived_at && g.members.length);
  const groupByName = n => liveGroups().find(g => norm(g.name) === norm(n));
  const groupOf = ids => (ids.length >= 2 ? liveGroups().find(g => sameSet(g.members, ids)) : null) || null;

  // событие в быстром вводе: «15:00 ◆ врач», «◆ вебинар», «12-13 событие: созвон»
  // (знак ◆ или «!» или слово «событие»). Событие — не урок: без учеников,
  // не доход и не часы (is_event, title)
  function parseEvent(text){
    const m = String(text || '').trim().match(/^((?:\d{1,2}(?:[:.]\d{2})?(?:\s*[-–—]\s*\d{1,2}(?:[:.]\d{2})?)?)\s*,?\s*)?(?:◆|!|событие(?=[\s:]|$)\s*:?)\s*(.*)$/i);
    if (!m) return null;
    const q = parseQuick(m[1] || '');
    return { start: q.start, end: q.end, title: m[2].trim().replace(/\s+/g, ' ').slice(0, 200) };
  }
  // текст строки → { start, dur, people, format, group_id[, is_event, title] } | { msg } | { cancelled }
  async function resolveEntry(text, box, hint){
    const ev = parseEvent(text);
    if (ev) {
      if (!ev.title) return { msg: 'Напишите, что за событие: «15:00 ◆ врач»' };
      const start = ev.start != null ? ev.start : (hint && hint.start != null ? hint.start : null);
      let dur = ev.end != null && ev.start != null ? ev.end - ev.start : (hint && hint.dur) || durFor([]);
      if (start != null) dur = Math.min(dur, 1440 - start);
      return { start, dur: Math.max(5, dur), people: [], format: 'single', group_id: null, is_event: true, title: ev.title };
    }
    const q = parseQuick(text);
    if (!q.names.length) return { msg: 'Напишите имя: «15:00 Маша, Петя»' };
    const named = [], rest = [];
    q.names.forEach(n => { const g = groupByName(n); if (g) named.push(g); else rest.push(n); });
    const found = rest.length ? await resolveNames(rest, box) : [];
    if (!found) return { cancelled: true };
    const people = [];
    const has = p => people.some(x => p.student_id ? x.student_id === p.student_id : x.guest_name === p.guest_name);
    named.forEach(g => g.members.forEach(id => { if (!has({ student_id: id })) people.push({ student_id: id }); }));
    found.forEach(p => { if (!has(p)) people.push(p); });
    const ids = people.map(p => p.student_id);
    const grp = ids.every(Boolean) ? groupOf(ids) : null;
    const start = q.start != null ? q.start : (hint && hint.start != null ? hint.start : null);
    let dur = q.end != null && q.start != null ? q.end - q.start : (hint && hint.dur) || (grp && grp.dur_min) || durFor(people);
    if (start != null) dur = Math.min(dur, 1440 - start);
    return { start, dur: Math.max(5, dur), people, format: grp ? grp.format : defaultFormat(people.length), group_id: grp ? grp.id : null };
  }
  // новое занятие из текста: день известен, время — из текста или подсказки
  async function createFromText(day, text, box, hint, makeup){
    const r = await resolveEntry(text, box, hint);
    if (!r.people) return r;
    try {
      // отработка (В4а): у её ученика сразу пометка и ссылка на пропуск
      const people = makeup ? r.people.map(p => (p.student_id && p.student_id === makeup.sid ? Object.assign({}, p, { makeup: true, makeup_for: makeup.forId }) : p)) : r.people;
      const l = await SC.addLesson({ day, start_min: r.start, dur_min: r.dur, format: r.format, group_id: r.group_id, is_event: !!r.is_event, title: r.title || '' }, people);
      if (inWin(l.day)) {
        const index = st.lessons.findIndex(row => row.id === l.id);
        if (index < 0) st.lessons.push(l); else st.lessons[index] = l;
      }
      render();
      return { lesson: l };
    } catch (e) { return { msg: e.message }; }
  }

  /* ── доход дня (В4б) ──
     Считается из отметок: сумма ставок оплачиваемых участий (проведено,
     оплачиваемый пропуск). «Запланировано» — не доход, а «ожидается»
     отдельно: в старом приложении plan шёл в доход дня, и число дня
     менялось задним числом от прогула. Ручной итог дня, если вписан, —
     вместо расчёта (решение Даниила 13.11: иногда нужен) */
  function dayMoney(day){
    const P = window.Payments;
    if (!P) return null;
    let inc = 0, exp = 0, noRate = 0, lost = 0;
    lessonsOf(day).forEach(l => {
      if (l.is_event) return;
      l.people.forEach(p => {
        if (!p.student_id) return;
        const b = billOf(p, l), pr = P.rateOn(st.pay.rates[p.student_id], day, l.format);
        if (b.pay) { if (pr == null) noRate++; else inc += pr; }
        else if (b.plan && pr != null) exp += pr;
        // «−N» за день, как в старом: неоплаченный прогул по ставке ученика
        else if (p.status === 'skip' && pr != null) lost += pr;
      });
    });
    const man = st.totals[day];
    return { inc, exp, noRate, lost, man: man ? Number(man.amount) : null, total: man ? Number(man.amount) : inc };
  }
  function dayMoneyHtml(day, has){
    const m = dayMoney(day);
    if (!m || (!has && m.man == null)) return '';
    const P = window.Payments;
    const title = m.man != null ? 'Итог дня вписан вручную; по отметкам — ' + P.money(m.inc) + '. Нажмите, чтобы изменить'
      : 'Доход дня по отметкам' + (m.exp ? '; ещё ожидается ' + P.money(m.exp) + ' по запланированным' : '') + (m.noRate ? '; без ставки: ' + m.noRate : '') + '. Нажмите, чтобы вписать свой итог';
    let h = (m.lost ? '<span class="sc-dlost" title="Не заработано из-за прогулов">−' + esc(P.money(m.lost)) + '</span>' : '') +
      '<button type="button" class="sc-dsum' + (m.man != null ? ' man' : '') + '" data-dsum="' + day + '" title="' + esc(title) + '">' +
      esc(P.money(m.total)) + (m.man != null ? ' ✎' : '') + (m.man == null && m.exp ? ' <small>+' + esc(P.money(m.exp)) + '</small>' : '') + '</button>';
    if (st.dtOpen === day) {
      h += '<form class="sc-dtf" data-dtf="' + day + '"><input class="field" type="number" min="0" step="50" name="amount" value="' + (m.man != null ? m.man : m.inc) + '" aria-label="Итог дня, ₽">' +
        '<button class="btn small" type="submit">Сохранить</button>' +
        (m.man != null ? '<button type="button" class="btn quiet small" data-dtauto>По отметкам</button>' : '') +
        '<button type="button" class="btn quiet small" data-dtcancel>Отмена</button>' +
        '<div class="hint">Свой итог дня — вместо расчёта по отметкам (' + esc(P.money(m.inc)) + ').</div></form>';
    }
    return h;
  }
  function weekSum(mon){
    let sum = 0, any = false;
    for (let i = 0; i < 7; i++) { const day = addDays(mon, i), m = dayMoney(day); if (m && (m.total || lessonsOf(day).length)) { sum += m.total; any = true; } }
    return { sum, any };
  }
  function weekMoneyHtml(){
    const P = window.Payments;
    if (!P) return '';
    const { sum, any } = weekSum(st.week);
    return any ? '<span class="sc-wsum" id="scWeekSum" title="Доход недели по отметкам и ручным итогам дней">' + esc(P.money(sum)) + ' за неделю</span>' : '';
  }
  async function saveDayTotal(day, amount){
    st.edits++;
    try {
      const r = await window.Payments.setDayTotal(day, amount);
      if (r) st.totals[day] = r; else delete st.totals[day];
      st.dtOpen = null;
    } catch (e) {
      api.toast(window.Payments.missing(e) ? 'Ручной итог дня ещё не включён: выполните файл cabinet-stats.sql в Supabase' : 'Не сохранилось: ' + e.message);
    }
    st.edits++;
    render();
  }
  function bindDayMoney(){
    host.querySelectorAll('[data-dsum]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      st.dtOpen = st.dtOpen === b.dataset.dsum ? null : b.dataset.dsum;
      render();
      const f = host.querySelector('.sc-dtf input');
      if (f) { f.focus(); f.select(); }
    }));
    host.querySelectorAll('.sc-dtf').forEach(f => {
      f.addEventListener('pointerdown', e => e.stopPropagation());
      f.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target.closest('[data-dtcancel]')) { st.dtOpen = null; render(); }
        else if (e.target.closest('[data-dtauto]')) saveDayTotal(f.dataset.dtf, null);
      });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const v = f.querySelector('[name=amount]').value;
        if (v === '' || !(Number(v) >= 0)) return;
        saveDayTotal(f.dataset.dtf, v);
      });
    });
  }

  /* ── шапка ── */
  function modesHtml(){
    return '<div class="seg sc-modes" role="group" aria-label="Раздел расписания">' +
      [['week', 'Занятия'], ['tpl', 'Шаблоны недели'], ['groups', 'Пары и группы']].map(m =>
        '<button type="button" data-mode="' + m[0] + '" class="' + (st.mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>';
  }
  function viewsHtml(){
    return '<div class="seg sc-views" id="' + (st.mode === 'tpl' ? 'tplViews' : 'scViews') +
      '" role="group" aria-label="Вид расписания" data-view="' + st.view + '">' +
      '<span class="sc-view-thumb" aria-hidden="true"></span>' +
      [['list', 'Строки'], ['grid', 'Планер']].map(([view, label]) => {
        const on = view === st.view;
        return '<button type="button" data-v="' + view + '" aria-pressed="' + on +
          '"' + (on ? ' class="on"' : '') + '>' + label + '</button>';
      }).join('') + '</div>';
  }
  function bindViews(oldViews, focusView, oldThumbTransform){
    let views = host.querySelector('.sc-views');
    if (!views) return;
    if (oldViews && oldViews.id === views.id) {
      views.replaceWith(oldViews);
      views = oldViews;
      const changed = views.dataset.view !== st.view;
      views.dataset.view = st.view;
      if (changed && oldThumbTransform && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const thumb = views.querySelector('.sc-view-thumb');
        thumb.getAnimations().forEach(animation => animation.cancel());
        thumb.animate([{ transform: oldThumbTransform }, { transform: getComputedStyle(thumb).transform }],
          { duration: 230, easing: 'cubic-bezier(.2,.8,.25,1)' });
      }
      views.querySelectorAll('button').forEach(b => {
        const on = b.dataset.v === st.view;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      if (focusView) views.querySelector('button[data-v="' + focusView + '"]').focus({ preventScroll: true });
    } else {
      views.addEventListener('click', e => {
        const b = e.target.closest('button[data-v]');
        if (!b || b.dataset.v === st.view) return;
        if (st.mode === 'tpl') TPL().cancelEdit();
        else rows.cancel();
        setView(b.dataset.v);
      });
    }
  }
  function toolAttrs(label){ return ' aria-label="' + esc(label) + '" title="' + esc(label) + '"'; }
  function iconButton(icon, label, attrs = '', classes = ''){
    return '<button type="button" class="btn quiet small sc-tool ' + classes + '"' +
      toolAttrs(label) + attrs + '>' + toolIcon(icon) + '</button>';
  }
  const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  // неделя, с которой открывается месяц: первая, у которой четверг в этом месяце
  const firstWeekOf = ym => mondayOf(addDays(ym + '-01', 3));
  const addMonth = (ym, d) => { const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5)) - 1 + d; return new Date(y, m, 1).getFullYear() + '-' + pad(new Date(y, m, 1).getMonth() + 1); };
  function headHtml(){
    if (st.mode === 'groups') return modesHtml();
    if (st.mode === 'tpl') return modesHtml() +
      '<div class="sc-head sc-head-tpl"><div class="sc-head-modes">' + viewsHtml() + '</div>' +
        ((!st.loading && !st.err) ? TPL().toolbarHtml() : '') + '</div>';
    const mm = monthMode(), ym = monthKey(st.week);
    const nav = mm
      ? '<div class="sc-nav sc-nav-m">' +
          '<a class="btn quiet small sc-arrow" id="scPrev" href="' + esc(api.weekHref(firstWeekOf(addMonth(ym, -1)))) + '" aria-label="Предыдущий месяц">‹</a>' +
          '<span class="sc-range" id="scRange">' + MONTHS_NOM[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4) + '</span>' +
          '<a class="btn quiet small sc-arrow" id="scNext" href="' + esc(api.weekHref(firstWeekOf(addMonth(ym, 1)))) + '" aria-label="Следующий месяц">›</a>' +
          '<a class="btn quiet small sc-tool" id="scToday" href="' + esc(api.weekHref(null)) + '"' + toolAttrs('Сегодня') + (mondayOf(today()) === st.week ? ' aria-current="true"' : '') + '>' + toolIcon('today') + '</a>' +
        '</div>'
      : '<div class="sc-nav">' +
          '<a class="btn quiet small sc-arrow" id="scPrev" href="' + esc(api.weekHref(addDays(st.week, -7))) + '" aria-label="Предыдущая неделя">‹</a>' +
          '<span class="sc-range" id="scRange">' + esc(rangeText(st.week)) + '</span>' +
          (st.loading || st.err ? '' : weekMoneyHtml()) +
          '<a class="btn quiet small sc-arrow" id="scNext" href="' + esc(api.weekHref(addDays(st.week, 7))) + '" aria-label="Следующая неделя">›</a>' +
          '<a class="btn quiet small sc-tool" id="scToday" href="' + esc(api.weekHref(null)) + '"' + toolAttrs('Сегодня') + (mondayOf(today()) === st.week ? ' aria-current="true"' : '') + '>' + toolIcon('today') + '</a>' +
        '</div>';
    return modesHtml() + '<div class="sc-head">' +
        '<div class="sc-head-modes">' + viewsHtml() +
          iconButton('undo', 'Отменить', ' id="scUndo" aria-keyshortcuts="Meta+Z Control+Z"') + '</div>' +
        '<div class="sc-head-main">' + nav +
          // В месяце действия принадлежат каждой неделе. В шапке они идут
          // после переключателя, чтобы двойное нажатие не открыло очистку.
          (mm ? '' : '<div class="sc-week-actions">' + TPL().weekMenuHtml() + weekActionsHtml('week:') + '</div>') +
        '</div>' +
        iconButton('look', 'Вид', ' id="scLook" aria-haspopup="menu" aria-expanded="false"', 'sc-lookbtn') +
      '</div>';
  }

  /* ── вид «Строки»: дни карточками, строки — общий компонент schedule-rows.js ──
     Действия строк — здесь: компонент про базу ничего не знает */
  const R = window.ScheduleRows;
  const DAY_TITLE = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const dm = s => { const d = toDate(s); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1); };
  const weekDays = mon => { const a = []; for (let i = 0; i < 7; i++) a.push(addDays(mon || st.week, i)); return a; };

  // статус всей строки (пара, группа) одним нажатием: всем — следующий
  // после общего; личные статусы при этом сбрасываются (как в старом)
  async function setAllStatus(l, status){
    if (undoBusy) return;
    const old = l.people.map(p => p.status);
    const edits = l.people.map((p, i) => ({ part: true, id: p.id, before: { status: old[i] }, after: { status } }));
    l.people.forEach(p => { p.status = status; });
    render();
    try {
      const changes = edits.filter(edit => edit.before.status !== status);
      await recordEdit('статус участников', () => SC.applyEdits(changes), () => changes);
    }
    catch (e) { l.people.forEach((p, i) => { p.status = old[i]; }); api.toast('Не сохранилось: ' + e.message); render(); }
    paintPayCard();
  }
  function rowStatus(l, p){
    if (p) return cycleStatus(l, p);
    if (l.people.length === 1) return cycleStatus(l, l.people[0]);
    return setAllStatus(l, R.NEXT[R.aggStatus(l.people)] || 'done');
  }
  // формат следует за числом учеников, пока его не выбрали вручную
  function fmtAfter(l, oldN){
    const n = l.people.length;
    return l.format === defaultFormat(oldN) && defaultFormat(n) !== l.format && n ? defaultFormat(n) : null;
  }
  // имена правят в строке: «Маша, Петя» → кого убрать, кого добавить
  async function saveNames(l, text, box){
    const names = parseQuick(text).names;
    const oldN = l.people.length;
    const keep = [], gone = l.people.slice();
    const fresh = [];
    names.forEach(n => {
      const i = gone.findIndex(p => norm(personName(p)) === norm(n));
      if (i >= 0) keep.push(gone.splice(i, 1)[0]);
      else {
        const g = groupByName(n);
        if (g) g.members.forEach(id => { if (!keep.some(p => p.student_id === id)) { const j = gone.findIndex(p => p.student_id === id); if (j >= 0) keep.push(gone.splice(j, 1)[0]); else fresh.push({ sid: id }); } });
        else fresh.push({ name: n });
      }
    });
    let add = fresh.filter(f => f.sid).map(f => ({ student_id: f.sid }));
    const ask = fresh.filter(f => f.name).map(f => f.name);
    if (ask.length) {
      const got = await resolveNames(ask, box);
      if (!got) return;
      add = add.concat(got);
    }
    add = add.filter((p, i) => !p.student_id || (!keep.some(x => x.student_id === p.student_id) && add.findIndex(x => x.student_id === p.student_id) === i));
    try {
      for (const p of gone) await SC.removePerson(p.id);
      l.people = keep;
      if (add.length) {
        const rows = await SC.addPeople(l.id, add, l.people.reduce((mx, p) => Math.max(mx, p.pos + 1), 0));
        l.people = l.people.concat(rows);
      }
      l.people.sort((a, b) => a.pos - b.pos);
      const f = fmtAfter(l, oldN);
      if (f) Object.assign(l, await SC.updateLesson(l.id, { format: f }));
    } catch (e) { api.toast('Не сохранилось: ' + e.message); load(); return; }
    render();
  }
  async function freeLesson(l){
    const old = l.people.slice();
    l.people = [];
    render();
    try { for (const p of old) await SC.removePerson(p.id); }
    catch (e) { api.toast('Не сохранилось: ' + e.message); load(); }
  }
  async function removeLesson(l){
    st.lessons = st.lessons.filter(x => x !== l);
    panels.get(l.id)?.dismiss();
    render();
    try { await SC.deleteLesson(l.id); api.toast('Занятие удалено'); }
    catch (e) { st.lessons.push(l); api.toast('Не сохранилось: ' + e.message); render(); }
  }
  /* перетаскивание (schedule-rows.js): на строку — ученики переезжают и
     сливаются (тот же ученик второй раз не встаёт); на свободный час или
     другой день — строка едет туда целиком, а одно имя из пары — отдельным
     занятием. Строка участия переезжает целиком (movePerson) — статус,
     оплата и флаги не теряются. Опустевшее занятие удаляем */
  async function moveDrop(d){
    const l = d.item, p = d.person, to = d.to;
    if (to.kind === 'row') {
      const t = to.item;
      const moving = p ? [p] : l.people.slice();
      if (!moving.length || t.is_event) return;
      const oldL = l.people.length, oldT = t.people.length, ops = [];
      let pos = t.people.reduce((mx, x) => Math.max(mx, x.pos + 1), 0);
      moving.forEach(x => {
        l.people = l.people.filter(y => y !== x);
        if (x.student_id && t.people.some(y => y.student_id === x.student_id)) ops.push(() => SC.removePerson(x.id));
        else { x.pos = pos++; t.people.push(x); ops.push(() => SC.movePerson(x.id, t.id, x.pos)); }
      });
      const emptied = !l.people.length && !l.is_event;
      if (emptied) st.lessons = st.lessons.filter(y => y !== l);
      const fT = fmtAfter(t, oldT), fL = emptied ? null : fmtAfter(l, oldL);
      if (fT) t.format = fT;
      if (fL) l.format = fL;
      render();
      try {
        for (const op of ops) await op();
        if (fT) await SC.updateLesson(t.id, { format: fT });
        if (fL) await SC.updateLesson(l.id, { format: fL });
        if (emptied) await SC.deleteLesson(l.id);
      } catch (e) { api.toast('Не сохранилось: ' + e.message); load(); }
      return;
    }
    const start = to.kind === 'slot' ? to.start : l.start_min;
    if (!p) {
      const patch = {};
      if (to.day !== l.day) patch.day = to.day;
      if (start !== l.start_min) { patch.start_min = start; if (start != null) patch.dur_min = Math.min(l.dur_min, 1440 - start); }
      if (Object.keys(patch).length) patchLesson(l, patch);
      return;
    }
    // одно имя из пары — своим занятием в новом месте
    const oldL = l.people.length;
    l.people = l.people.filter(y => y !== p);
    const fL = fmtAfter(l, oldL);
    if (fL) l.format = fL;
    render();
    try {
      const nl = await SC.addLesson({ day: to.day, start_min: start, dur_min: start == null ? l.dur_min : Math.min(l.dur_min, 1440 - start), format: 'single' }, []);
      const moved = await SC.movePerson(p.id, nl.id, 0);
      nl.people = [Object.assign(p, moved)];
      if (inWin(nl.day) && !st.lessons.some(row => row.id === nl.id)) st.lessons.push(nl);
      if (fL) await SC.updateLesson(l.id, { format: fL });
    } catch (e) { api.toast('Не сохранилось: ' + e.message); load(); return; }
    render();
  }
  let rowsBusy = false;
  const rows = R.create({
    statuses: true,
    itemsOf: day => lessonsOf(day),
    draftsKey: () => { const owner = api?.userId(); return owner ? 'cabinet:schedule:drafts:' + owner : null; },
    // стрелки ←/→ между днями идут по всем развёрнутым неделям списка
    days: () => (monthMode() ? weeksOfWin().filter(weekOpen).reduce((a, m) => a.concat(weekDays(m)), []) : weekDays()),
    name: personName,
    personAction: (l, p) => paidBtn(p, l),
    personExtra: (l, p) => flagsHtml(p) + (isAbsent(p) && window.Payments ? '<button type="button" class="sc-why" data-why="' + esc(p.id) + '" title="Пропуск: оплачивается ли и причина — нажмите, чтобы сменить">' + esc(whyText(p, l)) + '</button>' : ''),
    showEnd: () => look.end,
    hoursOpen: day => !!st.expand['week:' + day],
    hl: () => st.hl,
    pick: l => { st.pick = l.id; },
    picked: l => st.pick === l.id,
    busy: v => { rowsBusy = v; if (!v && pending) render(); },
    rerender: () => render(),
    toast: m => api.toast(m),
    labels: { open: 'Открыть занятие' },
    act: {
      status: (l, p) => rowStatus(l, p),
      time: (l, m) => patchLesson(l, { start_min: m, dur_min: Math.min(l.dur_min, 1440 - m) }),
      names: (l, text, box) => saveNames(l, text, box),
      create: async (day, start, text, box) => {
        const r = await createFromText(day, (start != null ? hm(start) + ' ' : '') + text, box || document.createElement('div'));
        return r.lesson ? { item: r.lesson } : r;
      },
      open: l => openPanel(l),
      person: (l, p, el) => openStudentCard(l, p, el),
      free: l => freeLesson(l),
      remove: l => removeLesson(l),
      move: d => moveDrop(d),
    },
  });
  function daysHtml(mon){
    let h = '<div class="sc-days">';
    weekDays(mon).forEach((day, i) => {
      const ls = lessonsOf(day);
      h += '<section class="sc-day' + (day === today() ? ' today' : '') + '" data-day="' + day + '" data-rw-day="' + day + '">' +
        '<header class="sc-dh"><b>' + DAY_TITLE[i] + '</b><span>' + dm(day) + (day === today() ? ' · сегодня' : '') + '</span>' + dayActions('week:' + day) + '</header>' +
        rows.listHtml(day, dayEventButton('week:' + day)) +
        '<footer class="sc-dfoot"><span>за день</span>' + (dayMoneyHtml(day, ls.length) || '<span class="sc-dzero">—</span>') + '</footer>' +
      '</section>';
    });
    return h + '</div>';
  }
  const weekTitle = mon => dm(mon) + ' – ' + dm(addDays(mon, 6));
  // «Показ: месяц» — недели месяца списком (как в старом приложении): текущая
  // развёрнута, остальные сворачиваются; у каждой недели свои сводки и кнопки
  function listHtml(){
    if (!monthMode()) return daysHtml(st.week);
    let h = '<div class="sc-weeks">';
    weeksOfWin().forEach(mon => {
      const open = weekOpen(mon), ws = weekSum(mon), cur = mon === st.week;
      h += '<section class="sc-wk' + (open ? ' open' : '') + (cur ? ' cur' : '') + '" data-wk="' + mon + '">' +
        '<div class="sc-wkh" role="button" tabindex="0" aria-expanded="' + open + '" data-wktoggle="' + mon + '">' +
          '<i class="sc-wkcar" aria-hidden="true">' + (open ? '▾' : '▸') + '</i>' +
          '<b>Неделя ' + weekTitle(mon) + '</b>' +
          (ws.any ? '<span class="sc-wsum"' + (cur ? ' id="scWeekSum"' : '') + '>' + esc(window.Payments.money(ws.sum)) + '</span>' : '<span class="sc-wsum none">—</span>') +
          '<div class="sc-week-actions">' + TPL().weekMenuHtml(mon) + weekActionsHtml('week:' + mon) + '</div>' +
        '</div>' +
        (open ? '<div class="sc-wkbody">' + daysHtml(mon) + (INS() ? INS().weekBlocksHtml(mon) : '') + '</div>' : '') +
      '</section>';
    });
    return h + '</div>';
  }
  function bindList(){
    rows.bind(host.querySelector('.sc-weeks, .sc-days'));
    bindWeekToggles();
    bindCommon();
  }
  function bindWeekToggles(){
    host.querySelectorAll('[data-wktoggle]').forEach(h => {
      const mon = h.dataset.wktoggle;
      const flip = () => { rows.cancel(); st.wopen[mon] = !weekOpen(mon); render(); };
      h.addEventListener('click', e => { if (e.target.closest('button, a, input')) return; flip(); });
      h.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === h) { e.preventDefault(); flip(); } });
    });
  }
  function bindCommon(){
    bindDayMoney();
    host.querySelectorAll('.sc-st[data-pid]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const l = findLesson(b.closest('[data-id]').dataset.id);
      const p = l && l.people.find(x => x.id === b.dataset.pid);
      if (p) cycleStatus(l, p);
    }));
    host.querySelectorAll('.sc-why[data-why], .sc-paid[data-paid]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const l = findLesson(b.closest('[data-id]').dataset.id);
      const p = l && l.people.find(x => x.id === (b.dataset.why || b.dataset.paid));
      if (!p) return;
      if (b.dataset.why) openPayCard(l, p); else togglePaid(l, p);
    }));
    host.querySelectorAll('select.sc-fmt').forEach(s => s.addEventListener('change', () => {
      const l = findLesson(s.dataset.id);
      if (l) patchLesson(l, { format: s.value });
    }));
    host.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', event => {
      const l = findLesson(b.dataset.open);
      if (l) openPanel(l, null, b, event.detail !== 0);
    }));
  }

  /* ── вид «Неделя»: сетка часов (редизайн 14.11, макеты — cabinet-redesign.md) ──
     Цвет плашки — статус занятия (как в «Учительской»), формат цветом не
     показываем: полупараллелку видно по наложению, пару и группу — по
     именам. Занятия внахлёст — стопкой одной ширины, вправо сдвинуто
     только начатое в :30. В первой строке плашки — только статус, время и
     стрелка; имена никогда не встают на строку времени. Высоту часа и
     ширину дня тянут за линию часа и край дня, как в таблицах */
  const SH = 16;                           // сдвиг получасовой плашки при наложении, px
  // Сетка одна на два хозяина: неделю занятий и шаблон недели (просьба
  // Даниила 14.11 — у шаблона тоже должен быть вид «Неделя»). Источник
  // говорит, какие дни, какие плашки и что делать с перетаскиванием;
  // остальное (наложения, высота часа, ширина дня) — общее
  function weekSrc(){
    return {
      key: 'week', statuses: true,
      days: () => weekDays().map((d, i) => ({ key: d, title: DAY_SHORT[i], sub: dm(d), today: d === today(), ref: 'week:' + d,
        money: dayMoneyHtml(d, lessonsOf(d).length) })),
      items: lessonsOf, all: () => st.lessons, find: findLesson,
      open: (l, el, motion) => openPanel(l, null, el, motion),
      person: (l, p, el, motion) => openStudentCard(l, p, el, motion), status: (l, p) => rowStatus(l, p),
      payment: (l, p) => paidBtn(p, l, true),
      create: (day, m) => openNew(day, m),
      patch: (l, patch) => patchLesson(l, patch),
      dayPatch: key => ({ day: key }),
      pick: l => { st.pick = l.id; },
      hint: 'Щёлкните по свободному месту — новое занятие. Плашку можно перетащить и растянуть за нижний или верхний край (шаг 15 минут); высоту часа и ширину дня — потянуть за линию часа и край дня.',
    };
  }
  let gs = null;                           // источник сетки, которую рисуем сейчас
  const G = () => gs || weekSrc();
  // высота часа: своя (учитель потянул линию) или подобранная так, чтобы
  // плашки внахлёст не прятали имена друг друга и в каждой было видно имя
  function autoHH(){
    let need = 72;
    G().days().forEach(dd => {
      const d = G().items(dd.key).filter(l => l.start_min != null).sort((x, y) => x.start_min - y.start_min);
      d.forEach((l, i) => {
        need = Math.max(need, 58 * 60 / Math.max(15, l.dur_min));           // шапка и строка имени
        for (let j = i + 1; j < d.length && d[j].start_min < l.start_min + l.dur_min; j++) {
          const gap = d[j].start_min - l.start_min;
          if (gap > 0) need = Math.max(need, 50 * 60 / gap);                  // верхняя плашка не закрывает имя нижней
        }
      });
    });
    return Math.min(200, Math.ceil(need / 4) * 4);
  }
  const HH = () => look.hh || autoHH();
  const widePlanner = window.matchMedia('(min-width: 768px)');
  const dayWidthKey = () => experimental && st.mode === 'week' && widePlanner.matches ? 'plannerCw' : 'cw';
  const pxm = () => HH() / 60;             // пикселей на минуту
  function hoursRange(){
    let a = 8 * 60, b = 21 * 60;
    G().all().forEach(l => {
      if (l.start_min == null) return;
      a = Math.min(a, Math.floor(l.start_min / 60) * 60);
      b = Math.max(b, Math.ceil((l.start_min + l.dur_min) / 60) * 60);
    });
    return [Math.max(0, a), Math.min(1440, b)];
  }
  const initials = n => String(n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  // «1 ч 15 мин», «45 мин»
  function durText(m){ const h = Math.floor(m / 60), r = m % 60; return h ? h + ' ч' + (r ? ' ' + r + ' мин' : '') : r + ' мин'; }
  function gTime(l){ return hm(l.start_min) + (look.end ? '–' + hm(Math.min(1440, l.start_min + l.dur_min)) : ''); }
  function nameSpan(l, p){
    const gone = G().statuses && (p.status === 'skip' || p.status === 'move');
    const hl = st.hl && String(p.student_id) === String(st.hl);
    return '<span class="sc-n' + (gone ? ' x' : '') + (hl ? ' hl' : '') + '" data-p="' + esc(l.id) + '|' + esc(p.id) + '"' + (p.student_id ? ' data-sid="' + esc(p.student_id) + '"' : '') + '>' + esc(personName(p)) + '</span>';
  }
  const ic = (s, attr) => !G().statuses ? '' : attr ? '<button type="button" class="rw-ic st-' + s + '" ' + attr + ' aria-label="Статус: ' + esc(R.ST_NAME[s]) + '">' + R.icon(s) + '</button>'
    : '<span class="rw-ic sm st-' + s + '">' + R.icon(s) + '</span>';
  const gridPaid = (l, p) => G().payment ? G().payment(l, p) : '';
  // тело плашки: у одного ученика — имя; у пары и группы — вид из меню «Вид»
  function plateBody(l, hgt, open){
    if (l.is_event) return '<div class="sc-pl1"><span class="sc-ev">' + esc(l.title || 'событие') + '</span></div>';
    const ps = l.people;
    if (!ps.length) return '<div class="sc-pl1 hint">свободно</div>';
    if (open) return '<div class="sc-plist">' + ps.map(p => '<div class="sc-prow">' + ic(p.status || 'plan', 'data-pst="' + esc(p.id) + '"') + nameSpan(l, p) + gridPaid(l, p) + '</div>').join('') + '</div>';
    if (ps.length === 1) return '<div class="sc-pl1">' + nameSpan(l, ps[0]) + '</div>';
    if (look.grp === 'ini') return '<div class="sc-pini">' + ps.map(p => '<span class="st-' + p.status + '" data-p="' + esc(l.id) + '|' + esc(p.id) + '" title="' + esc(personName(p)) + '">' + esc(initials(personName(p))) + '</span>').join('') + '</div>';
    if (look.grp === 'cnt' && G().statuses) return '<div class="sc-picons">' + ps.map(p => '<span title="' + esc(personName(p)) + '">' + ic(p.status) + '</span>').join('') + '</div>';
    if (look.grp === 'col') return ps.map(p => '<div class="sc-prow">' + ic(p.status) + nameSpan(l, p) + gridPaid(l, p) + '</div>').join('');
    const lines = Math.max(1, Math.floor((hgt - 34) / 20));
    return '<div class="sc-pwrap" style="max-height:' + lines * 20 + 'px">' + ps.map(p => '<span class="sc-pi">' + ic(p.status) + nameSpan(l, p) + gridPaid(l, p) + '</span>').join('') + '</div>';
  }
  function plateHtml(l, geo, a, H){
    const top = (l.start_min - a) * pxm() + 2;
    let hgt = Math.max(STEP, l.dur_min) * pxm() - 4;
    const multi = l.people.length > 1, open = st.openPlate === l.id && multi;
    if (!open && multi && look.grp === 'col') hgt = Math.max(hgt, 32 + l.people.length * 22);
    const agg = l.is_event || !l.people.length || !G().statuses ? 'plan' : R.aggStatus(l.people);
    const hl = st.hl && l.people.some(p => String(p.student_id) === String(st.hl));
    const picked = st.pick === l.id;
    const came = l.people.filter(p => p.status === 'done').length;
    let pos;
    if (open) {
      const need = 38 + l.people.length * 24;
      pos = (top + need > H ? 'bottom:' + Math.max(2, H - top - hgt) + 'px' : 'top:' + top + 'px') + ';min-height:' + hgt + 'px;left:4px;right:4px';
    } else pos = 'top:' + top + 'px;height:' + hgt + 'px;' + (geo.lone ? 'left:4px;right:4px' : 'left:' + (4 + (geo.half ? SH : 0)) + 'px;width:calc(100% - ' + (8 + SH) + 'px)');
    return '<div class="sc-plate st-' + agg + (open ? ' open' : '') + (l.is_event ? ' ev' : '') + (hgt < 34 ? ' short' : '') + (hl ? ' hl' : '') + (picked ? ' picked' : '') + '" data-id="' + esc(l.id) + '" style="' + pos + ';--sc-layer:' + (open ? 30 : 1 + geo.z) + '" ' +
        'role="button" tabindex="0" aria-label="' + esc(timeText(l) + ', ' + (l.is_event ? l.title : l.people.map(personName).join(', '))) + '">' +
        '<div class="sc-ph">' + (l.is_event || !l.people.length ? '' : ic(agg, 'data-rst title="' + esc(multi ? 'Статус всем' : 'Статус') + ' — нажмите, чтобы сменить"')) +
          '<span class="sc-pt">' + esc(gTime(l)) + '</span>' +
          (!multi && l.people.length && !l.is_event ? gridPaid(l, l.people[0]) : '') +
          (multi && look.grp === 'cnt' && !open ? '<span class="sc-pc">' + (G().statuses ? came + ' из ' + l.people.length : l.people.length + ' уч.') + '</span>' : '') +
          (multi ? '<button type="button" class="sc-pexp" data-exp aria-label="' + (open ? 'Свернуть' : 'Показать всех') + '" aria-expanded="' + open + '">' + (open ? '⌃' : '⌄') + '</button>' : '') +
        '</div>' + plateBody(l, hgt, open) +
        (open ? '' : '<div class="sc-rzt" title="Потяните вверх или вниз — изменится начало" aria-hidden="true"></div><div class="sc-rz" title="Потяните, чтобы изменить длительность" aria-hidden="true"></div>') +
      '</div>';
  }
  // раскладка дня: одиночное — во всю ширину; в наложении — одна ширина,
  // начатое в половину часа сдвинуто вправо; позже начатое — сверху
  function layoutDay(ls){
    const out = new Map();
    R.clusters(ls.filter(l => l.start_min != null)).forEach(cl => cl.forEach((l, i) => out.set(l, { lone: cl.length === 1, half: l.start_min % 60 !== 0, z: i })));
    return out;
  }
  const AUTO_DAY_MIN = 116, DAY_MIN = 96, DAY_MAX = 480;
  function untimedHtml(l){
    const button = '<button type="button" class="sc-ut" data-gopen="' + esc(l.id) + '">' + esc(l.people.map(personName).join(' ') || l.title || 'без времени') + '</button>';
    const payments = l.people.map(p => gridPaid(l, p)).join('');
    return payments ? '<div class="sc-ut-row" data-id="' + esc(l.id) + '">' + button + '<div class="sc-ut-pay">' + payments + '</div></div>' : button;
  }
  function gridHtml(src){
    gs = src || weekSrc();
    const [a, b] = hoursRange();
    const H = (b - a) * pxm();
    let head = '<div class="sc-gcorner"></div>', cols = '';
    gs.days().forEach((dd, i) => {
      const day = dd.key, ls = gs.items(day);
      const untimed = ls.filter(l => l.start_min == null);
      head += '<div class="sc-gday' + (dd.today ? ' today' : '') + '"><b>' + esc(dd.title) + '</b> <span>' + esc(dd.sub || '') + '</span>' +
        (dd.money != null ? '<div class="sc-gmoney">' + dd.money + '</div>' : '') +
        dayActions(dd.ref, true) +
        (untimed.length ? '<div class="sc-untimed">' + untimed.map(untimedHtml).join('') + '</div>' : '') +
        '</div>';
      const pos = layoutDay(ls);
      cols += '<div class="sc-col' + (dd.today ? ' today' : '') + '" data-day="' + esc(day) + '" data-ci="' + i + '" style="--sc-front:' + Math.max(31, ls.length + 1) + ';height:' + H + 'px">' +
        '<div class="sc-hv" aria-hidden="true"></div><div class="sc-gv" aria-hidden="true"></div>' +
        ls.filter(l => l.start_min != null).map(l => plateHtml(l, pos.get(l), a, H)).join('') + '</div>';
    });
    let hours = '';
    for (let m = a; m < b; m += 60) hours += '<div class="sc-hr" style="top:' + (m - a) * pxm() + 'px">' + hm(m) + '</div>';
    const sizing = '--day-width:' + (look.cw || AUTO_DAY_MIN) + 'px;--hour:' + HH() + 'px' +
      (look.cw ? ';--day-track:var(--day-width)' : '');
    const plannerWeek = experimental && gs.key === 'week';
    const weekClass = plannerWeek ? ' sc-week-grid' : '';
    const weekSize = plannerWeek && look.plannerCw ? ';--planner-day-width:' + Number(look.plannerCw) + 'px' : '';
    return '<div class="sc-gwrap"><div class="sc-grid' + weekClass + '" data-a="' + a + '" data-b="' + b + '" style="' + sizing + weekSize + '">' +
      '<div class="sc-ghead">' + head + '</div>' +
      '<div class="sc-gbody"><div class="sc-hours" style="height:' + H + 'px">' + hours + '</div>' + cols +
        '<div class="sc-grid-lines" aria-hidden="true"><div class="sc-gl"></div></div></div>' +
      '</div></div><div class="hint sc-ghint">' + esc(gs.hint) + '</div>';
  }
  // что под курсором в колонке: линия часа, правый край или ничего
  function edgeAt(col, e){
    if (e.target.closest('.sc-gv')) return { t: 'c', ci: Number(col.dataset.ci) };
    if (e.target.closest('.sc-rz, .sc-rzt, button, [data-p]')) return null;
    const y = e.clientY - col.getBoundingClientRect().top;
    const k = Math.round(y / HH());
    if (k >= 1 && Math.abs(y - k * HH()) <= 4) return { t: 'r', k };
    return null;
  }
  function showEdge(hit){
    const g = host.querySelector('.sc-grid');
    if (!g) return;
    const row = hit?.t === 'r', column = hit?.t === 'c';
    g.classList.toggle('rs', row);
    g.classList.toggle('cs', column);
    const line = g.querySelector('.sc-gl');
    if (row) line.style.top = hit.k * HH() + 'px';
    g.querySelectorAll('.sc-col').forEach(c => c.classList.toggle('resize-width', column && Number(c.dataset.ci) === hit.ci));
  }
  // Ширина дня, при которой вся неделя помещается между шкалой часов и краем окна.
  function fittedDayWidth(wrap, col){
    const body = col.parentElement, style = getComputedStyle(body);
    const n = body.querySelectorAll('.sc-col').length;
    const fixed = body.querySelector('.sc-hours').getBoundingClientRect().width +
      n * parseFloat(style.columnGap) + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    return (wrap.clientWidth - fixed) / n;
  }
  // тянем линию часа или край дня: на каждом шаге — перерисовка сетки
  function startEdgeDrag(e, hit, col){
    if (undoBusy) return;
    e.preventDefault();
    // как в таблицах: час над линией растёт ровно на сдвиг мыши, а его верх
    // стоит на месте (прокрутку двигаем на рост часов выше) — линия идёт за курсором
    const widthKey = dayWidthKey();
    const y0 = e.clientY, x0 = e.clientX, hh0 = HH(), cw0 = look[widthKey] || col.getBoundingClientRect().width;
    const scaleKey = hit.t === 'r' ? 'hh' : widthKey, previous = { [scaleKey]: look[scaleKey] };
    const gw0 = col.closest('.sc-gwrap'), st0 = gw0.scrollTop, sl0 = gw0.scrollLeft;
    const fit = hit.t === 'c' ? fittedDayWidth(gw0, col) : 0;
    const canSnap = fit >= (widthKey === 'plannerCw' ? 0 : AUTO_DAY_MIN) && fit <= DAY_MAX;
    let stuck = canSnap && look[widthKey] == null;
    showEdge(hit);
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      let next;
      if (hit.t === 'r') next = Math.round(Math.max(40, Math.min(240, hh0 + (ev.clientY - y0))));
      else {
        const raw = cw0 + ev.clientX - x0;
        // При отрыве нужно протянуть дальше, чем при захвате, чтобы край не дрожал у границы.
        stuck = canSnap && Math.abs(raw - fit) <= (stuck ? 26 : 12);
        next = stuck ? null : Math.round(Math.max(DAY_MIN, Math.min(DAY_MAX, raw)));
      }
      if (next === look[scaleKey]) return;
      look[scaleKey] = next;
      render();
      const gw = host.querySelector('.sc-gwrap');
      if (gw) {
        if (hit.t === 'r') gw.scrollTop = st0 + (hit.k - 1) * (look.hh - hh0);
        else gw.scrollLeft = sl0 + hit.ci * ((look[widthKey] ?? fit) - cw0);
      }
      showEdge(hit);
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      if (ev.type === 'pointercancel') {
        Object.assign(look, previous);
        render();
        const gw = host.querySelector('.sc-gwrap');
        if (gw) { gw.scrollLeft = sl0; gw.scrollTop = st0; }
        return;
      }
      rememberLook('масштаб расписания', previous, { [scaleKey]: look[scaleKey] });
      saveLook();
      showEdge(null);
    };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
  }
  function bindGrid(src){
    gs = src || weekSrc();
    const S = gs;
    const grid = host.querySelector('.sc-grid');
    if (experimental) {
      // Под прозрачной шапкой оставляем пейзаж, а прокрученные часы и занятия скрываем.
      const wrap = grid.closest('.sc-gwrap'), body = grid.querySelector('.sc-gbody');
      wrap.addEventListener('scroll', () => {
        body.style.setProperty('--sc-hidden-top', Math.max(0, wrap.scrollTop) + 'px');
      }, {passive:true});
    }
    const a = Number(grid.dataset.a), b = Number(grid.dataset.b);
    const cols = Array.from(host.querySelectorAll('.sc-col'));
    const snap = m => Math.round(m / STEP) * STEP;
    cols.forEach(col => {
      const hv = col.querySelector('.sc-hv');
      col.addEventListener('pointermove', e => {
        if (e.buttons) return;
        const hit = e.target.closest('.sc-rz, .sc-rzt, .sc-pt') ? null : edgeAt(col, e);
        showEdge(hit);
        if (hit || e.target.closest('.sc-plate')) { hv.style.display = 'none'; return; }
        // свободное место: мягко подсветить получас под курсором
        const r = col.getBoundingClientRect();
        const k = Math.floor((e.clientY - r.top) / (HH() / 2));
        const m = a + k * 30;
        if (m < a || m >= b) { hv.style.display = 'none'; return; }
        hv.style.top = (k * HH() / 2 + 2) + 'px';
        hv.style.height = (HH() / 2 - 4) + 'px';
        hv.textContent = '+ ' + hm(m);
        hv.style.display = 'flex';
      });
      col.addEventListener('pointerleave', () => { hv.style.display = 'none'; if (!document.querySelector('.sc-grid.rs:active, .sc-grid.cs:active')) showEdge(null); });
      col.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        // ручка растяжения плашки важнее линии часа: плашки чаще всего кончаются ровно на часе
        const hit = e.target.closest('.sc-rz, .sc-rzt, .sc-pt') ? null : edgeAt(col, e);
        if (hit && !e.target.closest('button, .sc-n, [data-p]')) { startEdgeDrag(e, hit, col); return; }
        const plate = e.target.closest('.sc-plate');
        const r0 = col.getBoundingClientRect();
        if (!plate) {
          // пустое место: новое занятие с начала получаса под курсором
          const y0 = e.clientY;
          const off = () => { col.removeEventListener('pointerup', up); col.removeEventListener('pointercancel', off); };
          const up = ev => {
            off();
            if (Math.abs(ev.clientY - y0) > 6) return;      // это была прокрутка
            const m = a + Math.floor((ev.clientY - r0.top) / (HH() / 2)) * 30;
            S.create(col.dataset.day, Math.max(a, Math.min(b - STEP, m)));
          };
          col.addEventListener('pointerup', up);
          col.addEventListener('pointercancel', off);
          return;
        }
        if (e.target.closest('button') || plate.classList.contains('open')) return;   // у кнопок — свои щелчки
        const l = S.find(plate.dataset.id);
        if (!l) return;
        e.preventDefault();
        const resize = e.target.closest('.sc-rz') ? 'b' : e.target.closest('.sc-rzt') ? 't' : '';
        const rects = cols.map(c => c.getBoundingClientRect());
        const ci = cols.indexOf(col);
        const x0 = e.clientX, y0 = e.clientY;
        let moved = false, dMin = 0, dCol = 0, newDur = l.dur_min, newStart = l.start_min;
        const end0 = l.start_min + l.dur_min, top0 = parseFloat(plate.style.top) || 0;
        try { plate.setPointerCapture(e.pointerId); } catch (er) {}
        const label = plate.querySelector('.sc-pt');
        const P = pxm();
        let tip = null;
        const showTip = (text, yPx, dxPx) => {
          if (!tip) { tip = document.createElement('div'); tip.className = 'sc-dtip'; col.appendChild(tip); }
          tip.textContent = text;
          tip.style.top = Math.max(0, yPx) + 'px';
          tip.style.transform = 'translateX(' + (dxPx || 0) + 'px)';
        };

        const move = ev => {
          const dy = ev.clientY - y0, dx = ev.clientX - x0;
          if (!moved && Math.abs(dy) < 4 && Math.abs(dx) < 4) return;
          moved = true;
          plate.classList.add('drag');
          if (resize === 'b') {
            newDur = Math.max(STEP, Math.min(1440 - l.start_min, l.dur_min + snap(dy / P)));
            plate.style.height = newDur * P - 4 + 'px';
            label.textContent = hm(l.start_min) + '–' + hm(l.start_min + newDur);
            showTip(durText(newDur), top0 + newDur * P - 2);
          } else if (resize === 't') {
            // верхний край: конец стоит, начало едет шагами по 15 минут
            newStart = Math.max(0, Math.min(end0 - STEP, l.start_min + snap(dy / P)));
            newDur = end0 - newStart;
            plate.style.top = top0 + (newStart - l.start_min) * P + 'px';
            plate.style.height = newDur * P - 4 + 'px';
            label.textContent = hm(newStart) + '–' + hm(end0);
            showTip(durText(newDur), top0 + (newStart - l.start_min) * P - 26);
          } else {
            dMin = Math.max(-l.start_min, Math.min(1440 - l.dur_min - l.start_min, snap(dy / P)));
            let k = rects.findIndex(r => ev.clientX >= r.left && ev.clientX < r.right);
            if (k < 0) k = ev.clientX < rects[0].left ? 0 : rects.length - 1;
            dCol = k - ci;
            plate.style.transform = 'translate(' + (rects[k].left - rects[ci].left) + 'px,' + dMin * P + 'px)';
            label.textContent = hm(l.start_min + dMin) + '–' + hm(l.start_min + dMin + l.dur_min);
            showTip(hm(l.start_min + dMin), top0 + dMin * P - 26, rects[k].left - rects[ci].left);
          }
        };
        const up = () => {
          if (tip) tip.remove();
          plate.removeEventListener('pointermove', move);
          plate.removeEventListener('pointerup', up);
          plate.removeEventListener('pointercancel', up);
          if (!moved) {
            // щелчок без сдвига: по имени — карточка ученика, иначе — панель занятия;
            // плашка заодно становится «куда вписывать» двойным кликом по ученику
            if (S.pick) { S.pick(l); host.querySelectorAll('.sc-plate.picked').forEach(x => x.classList.remove('picked')); plate.classList.add('picked'); }
            const n = e.target.closest('[data-p]'), p = n && l.people.find(x => x.id === n.dataset.p.split('|')[1]);
            if (p && S.person) S.person(l, p, n); else S.open(l, plate, true);
            return;
          }
          if (resize) {
            if (newDur === l.dur_min && newStart === l.start_min) render();
            else S.patch(l, resize === 't' ? { start_min: newStart, dur_min: newDur } : { dur_min: newDur });
            return;
          }
          const patch = {};
          if (dMin) patch.start_min = l.start_min + dMin;
          if (dCol) Object.assign(patch, S.dayPatch(cols[ci + dCol].dataset.day));
          if (Object.keys(patch).length) S.patch(l, patch); else render();
        };
        plate.addEventListener('pointermove', move);
        plate.addEventListener('pointerup', up);
        plate.addEventListener('pointercancel', up);
      });
      col.addEventListener('click', e => {
        const plate = e.target.closest('.sc-plate');
        const l = plate && S.find(plate.dataset.id);
        if (!l) return;
        const rst = e.target.closest('[data-rst]'), pst = e.target.closest('[data-pst]');
        if ((rst || pst) && S.status) { e.stopPropagation(); S.status(l, pst ? l.people.find(p => p.id === pst.dataset.pst) : null); return; }
        if (e.target.closest('[data-exp]')) { e.stopPropagation(); st.openPlate = st.openPlate === l.id ? null : l.id; render(); return; }
        // В раскрытой плашке мышь не перетаскивает занятие, поэтому время и имя обрабатываем здесь.
        if (!plate.classList.contains('open')) return;
        const n = e.target.closest('[data-p]');
        if (n) {
          e.stopPropagation();
          const p = l.people.find(x => x.id === n.dataset.p.split('|')[1]);
          if (p && S.person) S.person(l, p, n, e.detail !== 0);
          else if (p) S.open(l, plate, e.detail !== 0);
        } else if (e.target.closest('.sc-pt')) S.open(l, plate, e.detail !== 0);
      });
      col.addEventListener('keydown', e => {
        const plate = e.target.closest('.sc-plate');
        if (plate && e.target === plate && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const l = S.find(plate.dataset.id); if (l) S.open(l, plate, false); }
      });
    });
    host.querySelectorAll('[data-gopen]').forEach(b => b.addEventListener('click', e => {
      const l = S.find(b.dataset.gopen);
      if (l) S.open(l, b, e.detail !== 0);
    }));
    if (S.key === 'week') bindCommon();
  }

  // неделя открывается с самого раннего занятого часа: пустое утро не листаем
  function gridToFirst(gw){
    const [a] = hoursRange();
    const starts = G().all().filter(l => l.start_min != null).map(l => l.start_min);
    gw.scrollTop = starts.length ? Math.max(0, (Math.floor(Math.min.apply(null, starts) / 60) * 60 - a) * pxm()) : 0;
  }
  // Пара или группа занимает одну плашку. При равном числе начал предпочитаем
  // окно, в котором уроки видны полнее и расположены ближе к середине.
  function busiestStart(lessons, first, last, visible){
    const latest = Math.max(first, last - visible);
    let best = first, bestCount = -1, bestMinutes = 0, bestDistance = Infinity;
    for (let t = first; t < latest + STEP; t += STEP) {
      const top = Math.min(t, latest), bottom = top + visible;
      let count = 0, minutes = 0, moment = 0;
      for (const lesson of lessons) {
        const start = lesson.start_min, end = start + (lesson.dur_min || STEP);
        if (start >= top && start < bottom) count++;
        const lo = Math.max(start, top), hi = Math.min(end, bottom);
        if (hi <= lo) continue;
        minutes += hi - lo;
        moment += (hi - lo) * (lo + hi) / 2;
      }
      const distance = minutes ? Math.abs(moment / minutes - (top + bottom) / 2) : Infinity;
      if (count > bestCount || (count === bestCount &&
          (minutes > bestMinutes || (minutes === bestMinutes && distance < bestDistance)))) {
        best = top; bestCount = count; bestMinutes = minutes; bestDistance = distance;
      }
    }
    return best;
  }
  let cachedGridFocus = null;
  function positionPlannerWeek(gw, scroll){
    if (!gw.clientHeight) { st.gridAt = null; return; }
    const opening = !scroll || st.gridAt !== st.week;
    const fresh = cachedGridFocus?.week === st.week && st.steps.cloud === 'ok';
    const followCache = fresh && scroll && Math.abs(scroll[1] - cachedGridFocus.top) < 1;
    if (opening || followCache) {
      const grid = gw.querySelector('.sc-grid'), head = grid.querySelector('.sc-ghead');
      const lessons = weekLessons(st.week).filter(l => !l.is_event && l.start_min != null);
      const scale = pxm(), first = Number(grid.dataset.a);
      const visible = Math.max(STEP, (gw.clientHeight - head.offsetHeight - 16) / scale);
      gw.scrollTop = lessons.length ? (busiestStart(lessons, first, Number(grid.dataset.b), visible) - first) * scale : 0;
      if (!opening) gw.scrollLeft = scroll[0];
      const firstLessons = followCache && cachedGridFocus.empty && Math.abs(window.scrollY - cachedGridFocus.pageY) < 1;
      if ((opening || firstLessons) && lessons.length && gw.getBoundingClientRect().bottom > window.innerHeight)
        gw.scrollIntoView({block:'start', inline:'nearest', behavior:'instant'});
      cachedGridFocus = st.steps.cloud === 'run' ? {week:st.week, top:gw.scrollTop, pageY:window.scrollY, empty:!lessons.length} : null;
    } else {
      gw.scrollLeft = scroll[0]; gw.scrollTop = scroll[1];
      if (fresh) cachedGridFocus = null;
    }
    st.gridAt = st.week;
  }
  // «Сегодня»: день ярче на миг и сразу в поле зрения (страница листается сама)
  function goToday(){
    const flash = el => { if (!el) return; el.classList.remove('sc-flash'); void el.offsetWidth; el.classList.add('sc-flash'); };
    if (st.view === 'grid') {
      const gw = host.querySelector('.sc-gwrap'), col = host.querySelector('.sc-col.today');
      if (gw && col) {
        gw.scrollTo({ left: Math.max(0, col.offsetLeft - 70), behavior: 'smooth' });
        const ls = lessonsOf(today()).filter(l => l.start_min != null);
        if (ls.length) { const [a] = hoursRange(); gw.scrollTo({ top: Math.max(0, (Math.floor(ls[0].start_min / 60) * 60 - a) * pxm()), behavior: 'smooth' }); }
        flash(col); flash(host.querySelector('.sc-gday.today'));
      }
      const r = (gw || host).getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.5) window.scrollTo({ top: window.scrollY + r.top - 80, behavior: 'smooth' });
      return;
    }
    const card = host.querySelector('.sc-day.today');
    if (!card) return;
    const r = card.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 90), behavior: 'smooth' });
    flash(card);
  }

  /* ── карточка ученика по щелчку на имя (как в «Учительской») ──
     Коротко и рядом с именем: время и статус, тариф, оплата; подробное —
     «Открыть занятие» (боковая панель) */
  function registerAgenda(list, key, item){
    list.set(key, item);
    item.dismiss = (motion = false, restoreFocus = false) => {
      if (list.get(key) !== item) return;
      const done = () => {
        list.delete(key);
        item.off?.();
        item.el.remove();
      };
      if (!item.floating || (!motion && !restoreFocus)) {
        item.floating?.dispose();
        done();
      } else if (!item.closing) {
        item.closing = true;
        item.floating.close({ motion, restoreFocus, done });
      }
    };
    item.toggle = motion => {
      if (item.closing) { item.closing = false; item.floating.reopen(); }
      else item.dismiss(motion, true);
    };
  }
  function agendaAnchor(lid, pid, start){
    const rowSelector = '[data-id="' + CSS.escape(String(lid)) + '"]';
    return () => {
      if (start?.isConnected) return start;
      const row = host.querySelector('.sc-plate' + rowSelector + ', .rw-row' + rowSelector);
      if (!row) return host.querySelector('[data-gopen="' + CSS.escape(String(lid)) + '"]');
      if (!pid) return row;
      const person = CSS.escape(String(pid));
      return row.querySelector('[data-p$="|' + person + '"], .rw-p[data-pid="' + person + '"] .nm') || row;
    };
  }
  function cabinetHeaderBottom(){
    const header = [...document.querySelectorAll('.cab-head, .ex-head')].find(el => el.offsetHeight);
    // Верхняя грань окна остаётся ниже шапки и после возврата прокрутки к началу.
    return header ? Math.ceil(header.getBoundingClientRect().bottom + scrollY) : 0;
  }
  function floatAgenda(item, anchor, motion, title, dismiss, topInset){
    item.floating = window.CabinetFloating?.attach(item.el, {
      sourceTile:() => anchor()?.closest('.sc-plate'),
      anchor, motion, title, dismiss, topInset, scroll:true, canEscape:() => !modal && !document.querySelector('.pay-card'),
      // Для планера границы дня важнее границ одной плашки: соседние записи этого дня видны.
      avoid:() => anchor()?.closest('.sc-col, .sc-day') || anchor(),
      avoidVertically:() => anchor()?.closest('.sc-plate, .rw-row') || anchor(),
    });
  }

  const SCARD_STATUS = { plan:'План', done:'Пров.', move:'Перенос', skip:'Отмена' };
  const studentCards = new Map();
  function closeStudentCards(){
    for (const card of studentCards.values()) card.dismiss();
  }
  function openStudentCard(l, p, source, motion = true){
    const key = p.student_id || l.id + '|' + p.id;
    const existing = studentCards.get(key);
    if (existing?.lid === l.id && existing.pid === p.id) { existing.toggle(motion); return; }
    existing?.dismiss();
    if (window.CabinetFloating && !CabinetFloating.room()) {
      api.toast('Открыто пять окон. Закройте одно, чтобы открыть другое.');
      return;
    }
    const el = document.createElement('div');
    el.className = 'sc-scard';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Ученик на занятии');
    document.body.appendChild(el);
    const anchor = agendaAnchor(l.id, p.id, source);
    const card = { el, key, lid:l.id, pid:p.id };
    registerAgenda(studentCards, key, card);
    el.addEventListener('click', e => {
      const c = curSCard(card), t = e.target.closest('button, a');
      if (!c || !t) return;
      if (t.dataset.x != null) card.dismiss(e.detail !== 0, true);
      else if (t.dataset.lessonTiming) openTiming(c.l, t, card.el);
      else if (t.dataset.set) changeStatus(c.l, c.p, t.dataset.set).then(() => paintStudentCard(card));
      else if (t.dataset.paidc != null) togglePaid(c.l, c.p);
      else if (t.dataset.whyc != null) openPayCard(c.l, c.p);
      else if (t.dataset.openl != null) {
        card.dismiss();
        openPanel(c.l, c.p.student_id, anchor(), e.detail !== 0);
      }
    });
    paintStudentCard(card);
    if (studentCards.get(key) === card)
      floatAgenda(card, anchor, motion, () => personName(curSCard(card)?.p || p), card.dismiss);
  }
  function curSCard(card){
    const l = findLesson(card.lid), p = l && l.people.find(x => x.id === card.pid);
    return l && p ? { l, p } : null;
  }
  function paintStudentCards(){
    for (const card of studentCards.values()) paintStudentCard(card);
  }
  function paintStudentCard(card){
    if (studentCards.get(card.key) !== card || card.closing) return;
    const c = curSCard(card);
    if (!c) { card.dismiss(); return; }
    const { l, p } = c, P = window.Payments;
    const student = p.student_id && st.byId[p.student_id];
    const board = student?.boards?.[0];
    const gone = p.status === 'skip' || p.status === 'move';
    const price = P && p.student_id ? P.rateOn(st.pay.rates[p.student_id], l.day, l.format) : null;
    const paid = paidBtn(p, l);
    const box = card.floating?.content || card.el;
    const focus = box.contains(document.activeElement) ? document.activeElement.dataset.set : null;
    box.innerHTML =
      '<div class="sc-sc-top" data-cab-drag><div class="sc-sc-current' + (gone ? ' sc-sc-gone' : '') + '">' + ic(p.status) +
        '<strong class="sc-sc-status">' + esc(R.ST_NAME[p.status]) + '</strong>' +
        (window.CabinetLessonTiming?.buttons(l, dayText(l.day)) || '<span class="sc-sc-time">' + esc(timeText(l)) + '</span>') + '</div>' +
        '<button type="button" class="sc-sc-x" data-cab-close data-x aria-label="Закрыть">×</button></div>' +
      '<div class="sc-sc-who"><div class="sc-av">' + esc(initials(personName(p))) + '</div><div><div class="sc-sc-name">' + esc(personName(p)) + '</div>' +
        '<div class="hint">' + (p.student_id ? (price != null ? 'По тарифу: ' + esc(P.money(price)) : 'Ставка не задана') : 'Гость без карточки') + '</div></div>' +
        (p.student_id ? '<a class="btn quiet small" href="#/payments/' + esc(p.student_id) + '">К оплатам</a>' : '') + '</div>' +
      (student ? api.callButton(student) : '') +
      '<div class="seg sc-sc-st" role="group" aria-label="Статус">' + Object.entries(SCARD_STATUS).map(([value, label]) => {
        const active = p.status === value;
        return '<button type="button" data-set="' + value + '" class="' + (active ? 'on' : '') + '" aria-pressed="' + active +
          '" aria-label="' + esc(R.ST_NAME[value]) + '" title="' + esc(R.ST_NAME[value]) + '">' + esc(label) + '</button>';
      }).join('') + '</div>' +
      (paid ? '<div class="sc-sc-pay">' + paid.replace('class="sc-paid', 'data-paidc class="sc-paid') + '</div>' : '') +
      (isAbsent(p) && P ? '<button type="button" class="btn quiet small sc-sc-why" data-whyc>' + esc(whyText(p, l)) + '</button>' : '') +
      '<div class="sc-sc-foot">' +
        (board ? '<a class="btn quiet small" href="boards.html#board=' + encodeURIComponent(board) + '">Открыть доску</a>' : '') +
        '<button type="button" class="btn quiet small" data-openl>Открыть занятие</button></div>';
    if (focus) box.querySelector('[data-set="' + CSS.escape(focus) + '"]')?.focus({ preventScroll:true });
  }

  /* ── меню «Вид»: время и вид пар/групп, с живым примером плашки ── */
  const LOOK_KEY = 'cabinet:schedule:look';
  const LOOK_DEFAULTS = { end: false, grp: 'names', hh: null, cw: null, plannerCw: null, span: 'month', pal: 'contrast', overlapColor: null };
  // hh: null — высота часа подбирается сама (autoHH), число — своя, потянутая
  // учителем, и она запоминается на этом устройстве
  const look = { ...LOOK_DEFAULTS };
  try { Object.assign(look, JSON.parse(localStorage.getItem(LOOK_KEY) || '{}')); } catch (e) {}
  if (typeof look.overlapColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(look.overlapColor)) look.overlapColor = null;
  // Вид живёт на аккаунте (TeacherSettings.planner: время, пары/группы, показ в «Строках», цвета),
  // чтобы на телефоне и ноутбуке было одинаково. Масштаб (hh, cw) — по экрану, он остаётся на устройстве.
  const ACC_KEYS = ['end', 'grp', 'span', 'pal', 'overlapColor'];
  const accLook = () => { const o = {}; ACC_KEYS.forEach(k => { o[k] = look[k]; }); return o; };
  const isDefaultLook = () => ACC_KEYS.every(k => look[k] === LOOK_DEFAULTS[k]);
  function saveLook(){
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch (e) {}
    const TS = window.TeacherSettings;
    if (!TS) return;
    const cur = TS.get().planner;
    if (cur && ACC_KEYS.every(k => cur[k] === look[k])) return;
    Promise.resolve(TS.set({ planner: accLook() })).catch(() => {});   // нет сети — вид остаётся в копии устройства
  }
  function applyLook(patch){
    const span = look.span;
    Object.assign(look, patch);
    if ('pal' in patch || 'overlapColor' in patch) applyPal();
    if (span !== look.span) applyWin();
    saveLook();
    render();
  }
  function rememberLook(label, before, after){
    const keys = Object.keys(after).filter(key => !sameValue(before[key], after[key]));
    if (!keys.length) return;
    rememberUndo(label, () => {
      if (keys.some(key => !sameValue(look[key], after[key]))) {
        throw Object.assign(new Error('Настройки вида уже изменились в другой вкладке или на другом устройстве'), { code: 'undo_conflict' });
      }
      applyLook(Object.fromEntries(keys.map(key => [key, before[key]])));
    });
  }
  function changeLook(label, patch){
    if (undoBusy) return;
    rememberLook(label, editFields(look, patch), patch);
    applyLook(patch);
  }
  // вид с аккаунта пришёл (вход, загрузка, правка на другом устройстве)
  function pullLook(){
    const TS = window.TeacherSettings, p = TS && TS.get().planner;
    if (!p) { if (TS && !isDefaultLook()) saveLook(); return; }
    if (ACC_KEYS.every(k => p[k] === look[k])) return;
    const spanChanged = p.span !== look.span;
    ACC_KEYS.forEach(k => { look[k] = p[k]; });
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch (e) {}
    applyPal();
    if (!(spanChanged && applyWin())) render();
  }
  /* Цвета плашек по статусам: схема в look.pal. «contrast» — по умолчанию (значения в schedule.css),
     остальные переопределяют переменные --pl-* через <style id="scPal"> для светлой и тёмной темы. */
  const PALS = {
    contrast: { name: 'Контрастная', sw: ['#F3F6FF', '#DCF4E4', '#E8E8EC', '#DEEAFF'] },
    soft: { name: 'Мягкая', sw: ['#FFFFFF', '#DCF4E4', '#E8E8EC', '#DEEAFF'],
      l: '--pl-plan:rgba(255,255,255,.55);--pl-plan-b:rgba(255,255,255,.95);--pl-sh:0 1px 4px rgba(20,30,60,.07);' },
    vivid: { name: 'Яркая', sw: ['#D9E6FF', '#BDEBCB', '#D6D6DC', '#C9DBFF'],
      l: '--pl-plan:#D9E6FF;--pl-plan-b:rgba(40,90,200,.55);--pl-done:#BDEBCB;--pl-done-b:rgba(30,140,70,.6);--pl-skip:#D6D6DC;--pl-skip-b:rgba(0,0,0,.28);--pl-move:#E4D6FF;--pl-move-b:rgba(110,70,210,.55);',
      d: '--pl-plan:rgba(70,110,230,.5);--pl-plan-b:rgba(150,185,255,.7);--pl-done:rgba(40,160,90,.5);--pl-done-b:rgba(110,220,150,.7);--pl-skip:rgba(130,130,140,.45);--pl-skip-b:rgba(255,255,255,.3);--pl-move:rgba(130,90,230,.5);--pl-move-b:rgba(190,160,255,.7);' },
    warm: { name: 'Тёплая', sw: ['#FFF3DC', '#DDF2D2', '#ECE6DE', '#E6E4FF'],
      l: '--pl-plan:#FFF3DC;--pl-plan-b:rgba(200,130,20,.5);--pl-done:#DDF2D2;--pl-done-b:rgba(70,140,40,.4);--pl-skip:#ECE6DE;--pl-skip-b:rgba(90,70,40,.22);--pl-move:#E6E4FF;--pl-move-b:rgba(90,80,200,.4);',
      d: '--pl-plan:rgba(210,150,50,.32);--pl-plan-b:rgba(255,200,110,.5);' },
    mono: { name: 'Графит', sw: ['#FFFFFF', '#E3E3E3', '#CFCFCF', '#F1F1F1'],
      l: '--pl-plan:#FFFFFF;--pl-plan-b:rgba(0,0,0,.5);--pl-done:#E6E6E6;--pl-done-b:rgba(0,0,0,.45);--pl-skip:#D4D4D4;--pl-skip-b:rgba(0,0,0,.3);--pl-move:#F2F2F2;--pl-move-b:rgba(0,0,0,.4);',
      d: '--pl-plan:rgba(255,255,255,.14);--pl-plan-b:rgba(255,255,255,.55);--pl-done:rgba(255,255,255,.24);--pl-done-b:rgba(255,255,255,.55);--pl-skip:rgba(255,255,255,.07);--pl-skip-b:rgba(255,255,255,.25);--pl-move:rgba(255,255,255,.18);--pl-move-b:rgba(255,255,255,.4);' },
  };
  function applyPal(){
    const style = document.documentElement.style;
    if (look.overlapColor) style.setProperty('--sc-overlap-color', look.overlapColor);
    else style.removeProperty('--sc-overlap-color');
    let el = document.getElementById('scPal');
    const pal = PALS[look.pal] || PALS.contrast;
    document.documentElement.dataset.schedulePalette = pal === PALS.contrast ? 'contrast' : 'custom';
    if (!pal.l && !pal.d) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'scPal'; document.head.appendChild(el); }
    el.textContent = (pal.l ? ':root{' + pal.l + '}' : '') + (pal.d ? '[data-theme="dark"]{' + pal.d + '}' : '');
  }
  applyPal();
  if (window.TeacherSettings) window.TeacherSettings.onChange(() => { if (host && host.isConnected) pullLook(); });
  { // вид аккаунта уже в копии настроек — берём его до первой отрисовки
    const p0 = window.TeacherSettings && window.TeacherSettings.get().planner;
    if (p0) { ACC_KEYS.forEach(k => { look[k] = p0[k]; }); applyPal(); }
  }
  function lookPreview(end, grp){
    const ps = [['Маша', 'done'], ['Петя', 'done'], ['Аня', 'plan']];
    const body = grp === 'ini' ? '<div class="sc-pini">' + ps.map(p => '<span class="st-' + p[1] + '">' + p[0][0] + '</span>').join('') + '</div>'
      : grp === 'cnt' ? '<div class="sc-picons">' + ps.map(p => ic(p[1])).join('') + '</div>'
      : grp === 'col' ? ps.map(p => '<div class="sc-prow">' + ic(p[1]) + '<span class="sc-n">' + p[0] + '</span></div>').join('')
      : grp ? '<div class="sc-pwrap">' + ps.map(p => '<span class="sc-pi">' + ic(p[1]) + '<span class="sc-n">' + p[0] + '</span></span>').join('') + '</div>'
      : '<div class="sc-pl1"><span class="sc-n">Маша</span></div>';
    return '<span class="sc-lookpv"><span class="sc-plate demo st-plan"><span class="sc-ph">' + ic(grp ? 'plan' : 'done') + '<span class="sc-pt">' + (end ? '15:00–16:00' : '15:00') + '</span>' +
      (grp === 'cnt' ? '<span class="sc-pc">2 из 3</span>' : '') + '</span>' + body + '</span></span>';
  }
  function lookItems(){
    const theme = getComputedStyle(document.body);
    const themeColor = theme.getPropertyValue('--cab-subject').trim() || theme.getPropertyValue('--ink').trim();
    const it = (label, on, pv, patch) => ({ html: '<span class="gm-l">' + esc(label) + '</span>' + pv, on, keep: true,
      act: () => { changeLook('вид расписания', patch); return { items: lookItems() }; } });
    return [
      { head: 'Время занятия' },
      it('Только начало', !look.end, lookPreview(false, null), { end: false }),
      it('Начало и конец', look.end, lookPreview(true, null), { end: true }),
      { head: 'Показ в «Строках»' },
      it('Весь месяц — недели списком', look.span !== 'week', '', { span: 'month' }),
      it('Только одна неделя', look.span === 'week', '', { span: 'week' }),
      { head: 'Цвет полупараллелок' },
      it('Как в теме', !look.overlapColor, '', { overlapColor: null }),
      { label: 'Свой цвет', color: look.overlapColor || themeColor, on: !!look.overlapColor,
        pick: color => { changeLook('цвет полупараллелок', { overlapColor: color }); return { items: lookItems() }; } },
      { head: 'Пары и группы в «Планере»' },
      it('Имена', look.grp === 'names', lookPreview(false, 'names'), { grp: 'names' }),
      it('Инициалы', look.grp === 'ini', lookPreview(false, 'ini'), { grp: 'ini' }),
      it('Число', look.grp === 'cnt', lookPreview(false, 'cnt'), { grp: 'cnt' }),
      it('Столбиком', look.grp === 'col', lookPreview(false, 'col'), { grp: 'col' }),
      { head: 'Цвета плашек' },
      ...Object.keys(PALS).map(k => it(PALS[k].name, (look.pal || 'contrast') === k,
        '<span class="sc-palsw">' + PALS[k].sw.map(c => '<i style="background:' + c + '"></i>').join('') + '</span>', { pal: k })),
      { sep: true },
      { label: 'Масштаб по умолчанию', hint: 'автоматическая высота часа и ширина дня', act: () => changeLook('сброс масштаба', { hh: null, [dayWidthKey()]: null }) },
      { label: 'Сбросить вид', hint: 'время, показ, цвета и масштаб', act: () => changeLook('сброс вида', LOOK_DEFAULTS) },
    ];
  }

  /* ── карточка занятия (общая для обоих видов) ── */
  function closeModal(){
    if (!modal) return;
    modal.el.remove();
    document.removeEventListener('keydown', modal.onKey);
    modal = null;
  }
  function modalShell(title){
    closeModal();
    const el = document.createElement('div');
    el.className = 'sc-modal';
    el.innerHTML = '<div class="sc-sheet panel" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"></div>';
    el.addEventListener('pointerdown', e => { if (e.target === el) closeModal(); });
    document.body.appendChild(el);
    const onKey = e => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', onKey);
    modal = { el, sheet: el.firstChild, onKey };
    return modal;
  }
  const timeVal = m => (m == null ? '' : hm(m));
  function readTime(v){ const m = String(v || '').match(/^(\d{1,2}):(\d{2})$/); return m ? parseHM(m[1], m[2]) : null; }

  // новое занятие: день и время уже есть (клик по сетке или «+»)
  function openNew(day, start, opts){
    opts = opts || {};
    const m = modalShell(opts.makeup ? 'Отработка' : 'Новое занятие');
    const dur = durFor([]);
    m.sheet.innerHTML =
      '<div class="sc-ed-head"><b>' + (opts.makeup ? 'Отработка' : 'Новое занятие') + '</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
      (opts.makeup ? '<div class="hint">Обычное занятие с пометкой «отработка» — выберите день и время.</div>'
        : '<div class="seg sc-edkind" id="edKind" role="group" aria-label="Что добавить"><button type="button" data-k="lesson">Занятие</button><button type="button" data-k="event">◆ Событие</button></div>') +
      '<div class="sc-ed-grid">' +
        '<label><span class="label">День</span><input class="field" type="date" id="edDay" value="' + day + '"></label>' +
        '<label><span class="label">С</span><input class="field" type="time" step="900" id="edStart" value="' + timeVal(start) + '"></label>' +
        '<label><span class="label">До</span><input class="field" type="time" step="900" id="edEnd" value="' + (start == null ? '' : timeVal(Math.min(1440, start + dur))) + '"></label>' +
      '</div>' +
      '<form id="edNewForm" class="sc-addrow"><input class="field" id="edNames" maxlength="300" placeholder="Маша, Петя" aria-label="Ученики через запятую" autocomplete="off" value="' + esc(opts.names || '') + '">' +
        '<button class="btn" type="submit" id="edCreate">Создать</button></form>' +
      '<div class="hint" id="edNewHint"></div>' +
      '<div class="form-msg" id="edMsg"></div><div class="sc-resolve" id="edResolve"></div>';
    m.sheet.querySelector('.sc-x').addEventListener('click', closeModal);
    // событие (созвон, врач, вебинар) — не урок: вместо имён название
    let isEvent = !!opts.event && !opts.makeup;
    const paintKind = () => {
      m.sheet.querySelectorAll('#edKind button').forEach(b => b.classList.toggle('on', (b.dataset.k === 'event') === isEvent));
      const n = m.sheet.querySelector('#edNames');
      n.placeholder = isEvent ? 'Созвон, врач, вебинар…' : 'Маша, Петя';
      n.setAttribute('aria-label', isEvent ? 'Название события' : 'Ученики через запятую');
      m.sheet.querySelector('#edNewHint').textContent = isEvent ? 'Событие не считается занятием: не доход и не часы.'
        : 'Имена через запятую. Двое — «пара», трое и больше — «группа»; формат можно сменить потом.';
    };
    m.sheet.querySelectorAll('#edKind button').forEach(b => b.addEventListener('click', () => { isEvent = b.dataset.k === 'event'; paintKind(); m.sheet.querySelector('#edNames').focus(); }));
    paintKind();
    // длительность по умолчанию держим, пока преподаватель не тронул «До»
    let endTouched = false;
    m.sheet.querySelector('#edEnd').addEventListener('input', () => { endTouched = true; });
    m.sheet.querySelector('#edStart').addEventListener('change', e => {
      const s = readTime(e.target.value);
      if (s != null && !endTouched) m.sheet.querySelector('#edEnd').value = timeVal(Math.min(1440, s + dur));
    });
    m.sheet.querySelector('#edNewForm').addEventListener('submit', async e => {
      e.preventDefault();
      const dayV = m.sheet.querySelector('#edDay').value;
      if (!validDay(dayV)) { m.sheet.querySelector('#edMsg').textContent = 'Выберите день'; return; }
      const s = readTime(m.sheet.querySelector('#edStart').value), en = readTime(m.sheet.querySelector('#edEnd').value);
      const hint = { start: s, dur: s != null && en != null && en > s && endTouched ? en - s : null };
      const btn = m.sheet.querySelector('#edCreate');
      btn.disabled = true;
      const raw = m.sheet.querySelector('#edNames').value;
      if (isEvent && !raw.trim()) { m.sheet.querySelector('#edMsg').textContent = 'Напишите, что за событие'; btn.disabled = false; return; }
      const r = await createFromText(dayV, isEvent ? '◆ ' + raw : raw, m.sheet.querySelector('#edResolve'), hint, opts.makeup);
      if (!modal || modal !== m) return;
      btn.disabled = false;
      if (r.lesson) { closeModal(); api.toast(opts.makeup ? 'Отработка назначена' : isEvent ? 'Событие добавлено' : 'Занятие добавлено'); }
      else if (r.msg) m.sheet.querySelector('#edMsg').textContent = r.msg;
    });
    setTimeout(() => { const n = m.sheet.querySelector(opts.makeup ? '#edStart' : '#edNames'); if (n) n.focus(); }, 0);
  }

  function openEditor(l){
    const m = modalShell(l.is_event ? 'Событие' : 'Занятие');
    m.lessonId = l.id;
    m.sheet.innerHTML =
      '<div class="sc-ed-head"><b>' + (l.is_event ? '◆ Событие' : 'Занятие') + '</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
      '<div class="sc-ed-grid">' +
        '<label><span class="label">День</span><input class="field" type="date" id="edDay"></label>' +
        '<label><span class="label">С</span><input class="field" type="time" step="900" id="edStart"></label>' +
        '<label><span class="label">До</span><input class="field" type="time" step="900" id="edEnd"></label>' +
      '</div>' +
      (l.is_event
        ? '<label><span class="label">Название</span><input class="field sc-edtitle" id="edTitle" maxlength="200" placeholder="Созвон, врач, вебинар…"></label>' +
          '<div class="hint">Событие не считается занятием: не доход и не часы.</div>'
        : '<div class="label">Формат</div><div class="seg sc-edfmt" id="edFmt"></div><div class="hint" id="edFmtHint"></div>' +
          '<div class="label" style="margin-top:12px">Ученики</div><div class="sc-edpeople" id="edPeople"></div>' +
          '<form id="edAddForm" class="sc-addrow"><input class="field" id="edAdd" maxlength="300" placeholder="Добавить: Маша, Петя" aria-label="Добавить учеников" autocomplete="off">' +
            '<button class="btn quiet" type="submit">Добавить</button></form>') +
      '<div class="form-msg" id="edMsg"></div><div class="sc-resolve" id="edResolve"></div>' +
      '<div class="row-btns sc-ed-foot"><button type="button" class="btn danger" id="edDel">' + (l.is_event ? 'Удалить событие' : 'Удалить занятие') + '</button>' +
        '<button type="button" class="btn" id="edDone">Готово</button></div>';
    const q = s => m.sheet.querySelector(s);
    q('.sc-x').addEventListener('click', closeModal);
    q('#edDone').addEventListener('click', closeModal);
    q('#edDay').addEventListener('change', e => { if (validDay(e.target.value)) patchLesson(l, { day: e.target.value }); });
    q('#edStart').addEventListener('change', e => {
      const s = readTime(e.target.value);
      if (s == null) return;
      patchLesson(l, { start_min: s, dur_min: Math.min(l.dur_min, 1440 - s) });
    });
    q('#edEnd').addEventListener('change', e => {
      const en = readTime(e.target.value);
      if (en == null || l.start_min == null) return;
      if (en <= l.start_min) { q('#edMsg').textContent = 'Конец должен быть позже начала'; paintEditor(); return; }
      q('#edMsg').textContent = '';
      patchLesson(l, { dur_min: en - l.start_min });
    });
    if (l.is_event) q('#edTitle').addEventListener('change', e => {
      const v = e.target.value.trim().replace(/\s+/g, ' ');
      if (!v) { e.target.value = l.title; return; }
      if (v !== l.title) patchLesson(l, { title: v });
    });
    if (!l.is_event) q('#edAddForm').addEventListener('submit', async e => {
      e.preventDefault();
      const names = parseQuick(q('#edAdd').value).names;
      if (!names.length) return;
      const people = await resolveNames(names, q('#edResolve'));
      if (!people || modal !== m) return;
      // ученик уже на занятии — второй раз не добавляем (в базе unique)
      const fresh = people.filter(p => !p.student_id || !l.people.some(x => x.student_id === p.student_id));
      if (!fresh.length) { q('#edAdd').value = ''; return; }
      try {
        const rows = await SC.addPeople(l.id, fresh, l.people.reduce((mx, p) => Math.max(mx, p.pos + 1), 0));
        l.people = l.people.concat(rows).sort((a, b) => a.pos - b.pos);
        q('#edAdd').value = '';
        render();
      } catch (er) { q('#edMsg').textContent = er.message; }
    });
    let delArmed = false;
    q('#edDel').addEventListener('click', async () => {
      // второе нажатие — подтверждение: занятие с отметками жалко потерять
      if (!delArmed) { delArmed = true; q('#edDel').textContent = 'Точно удалить?'; return; }
      q('#edDel').disabled = true;
      try {
        await SC.deleteLesson(l.id);
        st.lessons = st.lessons.filter(x => x !== l);
        closeModal(); render(); api.toast(l.is_event ? 'Событие удалено' : 'Занятие удалено');
      } catch (er) { q('#edMsg').textContent = er.message; q('#edDel').disabled = false; }
    });
    paintEditor();
  }
  // перерисовка карточки после правки: поля, на которых стоит курсор, не трогаем
  function paintEditor(){
    if (!modal || !modal.lessonId) return;
    const l = findLesson(modal.lessonId);
    if (!l) { closeModal(); return; }
    const q = s => modal.sheet.querySelector(s);
    const setv = (sel, v) => { const el = q(sel); if (el && document.activeElement !== el) el.value = v; };
    setv('#edDay', l.day);
    setv('#edStart', timeVal(l.start_min));
    setv('#edEnd', l.start_min == null ? '' : timeVal(Math.min(1440, l.start_min + l.dur_min)));
    if (l.is_event) { setv('#edTitle', l.title || ''); return; }
    q('#edFmt').innerHTML = SC.FORMATS.map(f => '<button type="button" data-v="' + f + '" class="' + (f === l.format ? 'on' : '') + '" title="' + esc(FMT_HINT[f]) + '">' + esc(fmtLabel(f)) + '</button>').join('');
    q('#edFmtHint').textContent = fmtLabel(l.format) + ' — ' + FMT_HINT[l.format];
    q('#edFmt').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (b.dataset.v !== l.format) patchLesson(l, { format: b.dataset.v }); }));
    q('#edPeople').innerHTML = l.people.length ? l.people.map(p =>
      '<div class="sc-edp st-' + p.status + '" data-id="' + esc(l.id) + '">' +
        '<button type="button" class="sc-st rw-ic st-' + p.status + '" data-pid="' + esc(p.id) + '" title="' + esc(ST_NAME[p.status]) + ' — нажмите, чтобы сменить">' + R.icon(p.status) + '</button>' +
        '<span class="nm">' + esc(personName(p)) + (p.student_id ? '' : ' <span class="sc-guest">гость</span>') + '</span>' +
        '<span class="hint">' + esc(ST_NAME[p.status]) + '</span>' +
        '<button type="button" class="sc-rm" data-rm="' + esc(p.id) + '" aria-label="Убрать с занятия: ' + esc(personName(p)) + '" title="Убрать с занятия">×</button>' +
      '</div>').join('') : '<div class="hint">Учеников нет — добавьте ниже.</div>';
    q('#edPeople').querySelectorAll('.sc-st').forEach(b => b.addEventListener('click', () => {
      const p = l.people.find(x => x.id === b.dataset.pid);
      if (p) cycleStatus(l, p);
    }));
    q('#edPeople').querySelectorAll('.sc-rm').forEach(b => b.addEventListener('click', async () => {
      const p = l.people.find(x => x.id === b.dataset.rm);
      if (!p) return;
      l.people = l.people.filter(x => x !== p);
      render();
      try { await SC.removePerson(p.id); }
      catch (er) { l.people.push(p); l.people.sort((x, y) => x.pos - y.pos); api.toast('Не сохранилось: ' + er.message); render(); }
    }));
  }


  /* ── боковая панель занятия (В2) ──
     Щелчок по занятию открывает краткую карточку ученика и три действия:
     «Открыть карточку», «Открыть доску», «Начать сессию». Правка занятия
     (время, формат, состав) — по кнопке «Править занятие», как раньше.
     В паре и группе сверху — выбор ученика, действия относятся к нему.
     Панель не закрывает расписание (без затемнения): при разборе занятий
     удобно видеть соседние. Сессия начинается с lessonId — события журнала
     этой сессии помечаются занятием (StudentMemory.start, Б1). */
  const EXAM_SHORT = { oge: 'ОГЭ, математика', ege_prof: 'ЕГЭ, профиль', ege_base: 'ЕГЭ, база', rus_oge: 'ОГЭ, русский' };
  const panels = new Map();
  let panelNumber = 0;
  function closePanels(){
    for (const panel of panels.values()) panel.dismiss();
  }
  function openPanel(l, sid, source, motion = true){
    const existing = panels.get(l.id);
    if (existing) {
      if (!sid || sid === existing.sid) { existing.toggle(motion); return; }
      if (existing.closing) existing.toggle(motion);
      existing.sid = sid;
      existing.pick = null;
      paintPanel(existing);
      existing.floating?.raise(true);
      return;
    }
    if (window.CabinetFloating && !CabinetFloating.room()) {
      api.toast('Открыто пять окон. Закройте одно, чтобы открыть занятие.');
      return;
    }
    const el = document.createElement('aside');
    el.className = 'sc-side panel';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Занятие');
    document.body.appendChild(el);
    const anchor = agendaAnchor(l.id, null, source);
    const panel = { el, anchor, lessonId:l.id, sid:sid || l.people.find(p => p.student_id)?.student_id || null,
      idPrefix:panels.size ? 'lesson-window-' + (++panelNumber) + '-' : '' };
    registerAgenda(panels, l.id, panel);
    panel.off = window.StudentMemory?.onChange?.(() => paintPanel(panel));
    el.addEventListener('click', e => onPanelClick(panel, e));
    el.addEventListener('change', e => {
      if (e.target.id !== panel.idPrefix + 'spMakeup') return;
      const lesson = findLesson(panel.lessonId);
      const person = lesson?.people.find(p => p.student_id === panel.sid);
      if (person) setPart(lesson, person, { makeup:e.target.checked }).then(() => paintPanel(panel));
    });
    paintPanel(panel);
    if (panels.get(l.id) === panel) floatAgenda(panel, anchor, motion,
      () => st.byId[panel.sid]?.name || 'Занятие', panel.dismiss, cabinetHeaderBottom);
  }
  function onPanelClick(panel, e){
    const t = e.target.closest('button, a');
    if (!t) return;
    const l = findLesson(panel.lessonId);
    if (!l) return;
    const action = t.id.slice(panel.idPrefix.length);
    if (t.classList.contains('sc-x')) panel.dismiss(e.detail !== 0, true);
    else if (t.dataset.lessonTiming) openTiming(l, t, panel.el);
    else if (t.dataset.pick) { panel.sid = t.dataset.pick; panel.pick = null; paintPanel(panel); }
    else if (action === 'spCard' && api.toggleStudentWindow && e.button === 0 &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const id = panel.sid;
      const anchor = () => {
        const link = panel.sid === id && panel.el.querySelector('#' + panel.idPrefix + 'spCard');
        return link?.isConnected ? link : panel.anchor();
      };
      api.toggleStudentWindow(id, e.detail !== 0, { name:st.byId[id]?.name, anchor });
    } else if (action === 'spEdit') openEditor(l);
    else if (action === 'spPin') openPin(panel);
    else if (t.dataset.pinBoard) pinBoard(panel, t.dataset.pinBoard);
    else if (action === 'spPinX') { panel.pick = null; paintPanel(panel); }
    else if (action === 'spWhy' || action === 'spPaid' || t.dataset.flag) onPanelPay(panel, t, l, action);
    else if (action === 'spSession') toggleSession(panel, l);
    else if (action === 'spReport') {
      window.LessonReports.openScheduled(api.userId(), st.byId[panel.sid], l, st.lessons, t);
    }
    else if (action === 'spSessionBoard'){
      const s = st.byId[panel.sid];
      if (s) api.startOnBoard(s, lessonBoard(l, s), l.id, dayText(l.day) + ', ' + timeText(l),lessonMembers(l));
    }
  }
  /* «Закрепить доску»: вместо серой кнопки — список досок преподавателя;
     выбранная привязывается к ученику (students.boards), как в его карточке */
  function pinPickHtml(panel){
    const k = panel.pick;
    let h = '<div class="sc-sp-pick-boards"><div class="label">Какую доску закрепить за учеником</div>';
    if (k.err) h += '<div class="hint">' + esc(k.err) + '</div>';
    else if (!k.list) h += '<div class="mh-skel mh-lines mh-compact mh-slow" role="status" aria-busy="true"><span class="mh-label">Загружаем доски…</span></div>';
    else if (!k.list.length) h += '<div class="hint">Досок пока нет — создайте их на странице «Доски».</div>';
    else h += k.list.map(b => '<button type="button" class="btn quiet small" data-pin-board="' + esc(b.id) + '"' + (k.busy ? ' disabled' : '') + '>' + esc(b.title) + '</button>').join('');
    return h + '<button type="button" class="btn quiet small" id="spPinX">Отмена</button></div>';
  }
  async function openPin(panel){
    const pk = panel.pick = { list: null, err: '', busy: false };
    paintPanel(panel);
    try { pk.list = await window.CabinetCloud.listBoards(); }
    catch (e) { pk.err = 'Не удалось загрузить доски: ' + (e.message || e); }
    if (panel.pick === pk) paintPanel(panel);
  }
  async function pinBoard(panel, id){
    const s = st.byId[panel.sid], pk = panel.pick;
    if (!s || !pk || pk.busy) return;
    pk.busy = true; paintPanel(panel);
    try {
      const fresh = await window.CabinetCloud.updateStudent(s.id, { boards: (s.boards || []).filter(b => b !== id).concat(id) });
      s.boards = fresh.boards || [id];
      api.toast('Доска закреплена');
    } catch (e) { api.toast('Не сохранилось: ' + (e.message || e)); }
    if (panel.pick === pk) panel.pick = null;
    paintPanels();
  }
  function lessonBoard(l, s){ return l.board_id || (s.boards || [])[0]; }
  function lessonMembers(l){
    if (!['pair','group'].includes(l.format)) return [];
    return l.people.filter(p=>!['skip','move'].includes(p.status)).map(p=>st.byId[p.student_id]).filter(s=>s && !s.archived_at);
  }
  async function toggleSession(panel, l){
    const SM = window.StudentMemory, s = st.byId[panel.sid];
    if (!SM || !s) return;
    const cur = SM.current();
    if (cur && SM.lessonMembers().some(m=>m.id===String(s.id)) && cur.lessonId === l.id) { SM.askEnd(); return; }
    const btn = panel.el.querySelector('#' + panel.idPrefix + 'spSession');
    if (btn) btn.disabled = true;
    let ok = false;
    try { await SM.start({ id: s.id, name: s.name }, { lessonId: l.id, lessonLabel: dayText(l.day) + ', ' + timeText(l), members:lessonMembers(l) }); ok = true; }
    catch (er) { api.toast('Сессия не началась: ' + (er.message || er)); }
    paintPanel(panel);
    // настройка «переходить на главную»: сессия уже идёт, там висит «Отменить»
    if (ok && (settings().sessionGoHome || window.GroupLesson?.enabled()) && SM.goHome) SM.goHome();
  }
  function paintPanels(){
    for (const panel of panels.values()) paintPanel(panel);
  }
  function paintPanel(panel){
    if (panels.get(panel.lessonId) !== panel || panel.closing) return;
    const l = findLesson(panel.lessonId);
    if (!l) { panel.dismiss(); return; }
    const people = l.people.filter(p => p.student_id && st.byId[p.student_id]);
    const guests = l.people.filter(p => !p.student_id);
    if (!people.some(p => p.student_id === panel.sid)) panel.sid = people[0] ? people[0].student_id : null;
    const s = panel.sid ? st.byId[panel.sid] : null;
    const SM = window.StudentMemory, cur = SM && SM.current ? SM.current() : null;
    const mine = !!(s && cur && SM.lessonMembers().some(m=>m.id===String(s.id)) && cur.lessonId === l.id);
    const box = panel.floating?.content || panel.el;
    const keepScroll = box.scrollTop;
    const timing = window.CabinetLessonTiming?.buttons(l, dayText(l.day)) || '<b>' + esc(dayText(l.day)) + ', ' + esc(timeText(l)) + '</b>';
    let h = '<div class="sc-ed-head" data-cab-drag><span class="cab-timing-grip" aria-hidden="true"></span>' + timing +
      '<button type="button" class="sc-x" data-cab-close aria-label="Закрыть">×</button></div>' +
      '<div class="hint">' + esc(l.is_event ? 'событие' : fmtLabel(l.format)) + '</div>';
    if (l.is_event) h += '<div class="sc-sp-name">' + esc(l.title || 'Событие') + '</div>';
    if (people.length > 1) {
      h += '<div class="seg sc-sp-pick" role="group" aria-label="Ученик">' + people.map(p =>
        '<button type="button" data-pick="' + esc(p.student_id) + '" class="' + (p.student_id === panel.sid ? 'on' : '') + '">' + esc(personName(p)) + '</button>').join('') + '</div>';
    }
    if (s) {
      const meta = [s.grade ? s.grade + ' класс' : '', s.exam ? (EXAM_SHORT[s.exam] || s.exam) : ''].filter(Boolean).join(' · ');
      const person = people.find(p => p.student_id === s.id);
      const start = toDate(l.day).setMinutes(l.start_min ?? 0);
      const canReport = !l.is_event && window.LessonReports && !SM?.isFollower() &&
        (mine || person.status === 'done' || person.status === 'plan' && start <= Date.now());
      const board = lessonBoard(l, s);
      const boardWhere = l.board_id ? 'доска занятия' : 'доска ученика';
      h += '<div class="sc-sp-card"><div class="sc-sp-name">' + esc(s.name) + (s.archived_at ? ' <span class="badge">архив</span>' : '') + '</div>' +
        (meta ? '<div class="hint">' + esc(meta) + '</div>' : '') +
        (s.note ? '<div class="sc-sp-note">' + esc(String(s.note).slice(0, 300)) + (String(s.note).length > 300 ? '…' : '') + '</div>' : '') + '</div>' +
        '<div class="sc-sp-btns">' + api.callButton(s) +
          '<a class="btn quiet" id="spCard" href="#/students/' + esc(s.id) + '">Открыть карточку</a>' +
          (board ? '<a class="btn quiet" id="spBoard" href="boards.html#board=' + encodeURIComponent(board) + '" title="' + esc(boardWhere) + '">Открыть доску</a>'
                 : '<button type="button" class="btn quiet" id="spPin" title="К занятию и ученику доска не привязана">Закрепить доску</button>') +
          api.sessionButtons('sp', mine ? 'Закончить сессию' : 'Начать сессию', s.archived_at, board) +
          (canReport ? '<button type="button" class="btn quiet" id="spReport">Отчёт об уроке</button>' : '') +
        '</div>' +
        (panel.pick && !board ? pinPickHtml(panel) : '') +
        '<div class="hint" id="spHint">' + (mine ? SM.sessionHint() + (cur.paused ? ' (пауза)' : '') + ': задания запишутся на это занятие.'
          : cur ? 'Сейчас идёт сессия с учеником «' + esc(cur.name) + '» — она сменится.' : 'Задания сессии запишутся на это занятие.') +
          (board ? ' Доска: ' + esc(boardWhere) + '.' : '') + '</div>';
    } else if (!l.is_event) {
      h += '<div class="hint" style="margin:10px 0">Здесь нет ученика с карточкой — сессию и доску открыть не к кому.</div>';
    }
    if (guests.length) h += '<div class="hint">Гость без карточки: ' + esc(guests.map(personName).join(', ')) + '</div>';
    if (s) h += panelPayHtml(l, l.people.find(p => p.student_id === s.id), s);
    h += '<div class="sc-sp-foot"><button type="button" class="btn quiet small" id="spEdit">Править занятие</button></div>';
    box.innerHTML = h;
    if (panel.idPrefix) for (const control of box.querySelectorAll('[id]')) control.id = panel.idPrefix + control.id;
    box.scrollTop = keepScroll;
    panel.floating?.refresh();
  }

  /* ── оплата в боковой панели: отметки участия и остаток ученика ── */
  const sumCache = {};      // sid → { tok, text } — итог ученика на эту загрузку недели
  function panelPayHtml(l, p, s){
    const P = window.Payments;
    if (!P || !p || l.is_event || (SC.hasPayCols && !SC.hasPayCols())) return '';
    const ps = paySet();
    let h = '<div class="sp-pay" id="spPay"><div class="label">Оплата</div>';
    const sm = sumCache[s.id];
    if (!sm || sm.tok !== st.loadTok) {
      const entry = sumCache[s.id] = { tok: st.loadTok, text: '…' };
      const showSummary = text => {
        if (sumCache[s.id] !== entry) return;
        entry.text = text;
        // Ответ по оплате может прийти во время клика по звонку или карточке.
        for (const panel of panels.values()) {
          if (panel.sid !== s.id) continue;
          const link = panel.el.querySelector('#' + panel.idPrefix + 'spSum');
          if (link) link.textContent = text || 'Оплаты ученика';
        }
      };
      P.loadStudent(s).then(d => {
        const c = P.calc(Object.assign({}, d, { settings: settings() }));
        const k = c.current;
        showSummary((c.mode === 'pack' ? (k ? 'Абонемент: осталось ' + k.left + ' из ' + k.cap + (k.pay.burn === 'date' ? ' · до ' + P.dm(k.end) : k.until ? ' · до ' + P.dm(k.until) : '') : 'Абонемента нет') : 'Платит за занятие') +
          (c.debt > 0 ? ' · долг ' + P.money(c.debt) : ''));
      }, () => showSummary(''));
    }
    const text = sumCache[s.id].text;
    h += '<div><a href="#/payments/' + esc(s.id) + '" id="spSum">' + esc(text || 'Оплаты ученика') + '</a></div>';
    h += paidBtn(p, l).replace('class="sc-paid', 'id="spPaid" class="sc-paid');
    if (isAbsent(p)) h += '<button type="button" class="btn quiet small" id="spWhy" data-sp-why>' + esc(ST_NAME[p.status] + ': ' + whyText(p, l)) + '</button>';
    if (ps.flags.length) h += '<div class="sp-flags" role="group" aria-label="Флаги">' + ps.flags.map(f =>
      '<button type="button" data-flag="' + esc(f.id) + '" class="' + ((p.flags || []).indexOf(f.id) >= 0 ? 'on' : '') + '" title="' + (f.free ? 'делает занятие бесплатным' : 'пометка') + '">' + esc(f.name) + '</button>').join('') + '</div>';
    h += '<label class="chk" style="margin:0"><input type="checkbox" id="spMakeup"' + (p.makeup ? ' checked' : '') + '> Отработка</label>';
    return h + '</div>';
  }
  function onPanelPay(panel, t, l, action){
    const p = l.people.find(x => x.student_id === panel.sid);
    if (!p) return;
    if (action === 'spWhy') openPayCard(l, p);
    else if (action === 'spPaid') togglePaid(l, p);
    else if (t.dataset.flag) {
      const fl = (p.flags || []).slice(), i = fl.indexOf(t.dataset.flag);
      if (i >= 0) fl.splice(i, 1); else fl.push(t.dataset.flag);
      setPart(l, p, { flags: fl }).then(() => paintPanel(panel));
    }
  }

  /* ══ действия дня: ⧉ скопировать, ↓ вставить, ✕ очистить, ▤ все часы, ◆ событие ══
     Отдельными функциями, а не внутри listHtml: разметку строк дня
     переделывает редизайн (schedule-rows.js), и шапка дня берёт кнопки
     одной строкой — dayActions(ref) в html и bindDayActions(host) после
     отрисовки. ref — «week:ГГГГ-ММ-ДД» (день расписания) или «tpl:1…7»
     (день текущего шаблона); как читать и писать дни шаблона, знает
     schedule-tpl.js (ScheduleTpl.dayKind).

     Буфер дня общий для расписания и шаблона и живёт в localStorage: день
     копируют в одной вкладке, вставляют в другой (так было в старом
     приложении). Копируется состав, время, формат, событие — без статусов
     и оплат: вставленный день — новый, отметки у него свои */
  const clipKey = () => 'cabinet:schedule:clip:' + api.userId();
  const HOURS_FROM = 9, HOURS_TO = 21;          // «развернуть все часы» — как в старом
  st.expand = {};                               // ref → развёрнут (только на экране, в базу не пишется)
  let dayBusy = false;
  function clipRead(){
    try { const c = JSON.parse(localStorage.getItem(clipKey()) || 'null'); return c && Array.isArray(c.items) ? c : null; } catch (e) { return null; }
  }
  function clipWrite(c){
    try { if (c) localStorage.setItem(clipKey(), JSON.stringify(c)); else localStorage.removeItem(clipKey()); }
    catch (e) { api.toast('Не удалось сохранить буфер расписания'); }
  }
  const itemOf = x => ({ start_min: x.start_min, dur_min: x.dur_min, format: x.format, is_event: !!x.is_event, title: x.title || '', note: x.note || '',
    group_id: x.group_id || null, people: x.is_event ? [] : x.people.map(p => (p.student_id ? { student_id: p.student_id } : { guest_name: p.guest_name })) });
  const weekKind = {
    items: day => lessonsOf(day),
    label: day => DAY_SHORT[weekday(day)] + ', ' + dayText(day),
    noun: n => plural(n, 'занятие', 'занятия', 'занятий'),
    start: id => { const l = findLesson(id); return l ? l.start_min : null; },
    async remove(list){
      const ids = new Set(list.map(l => l.id));
      await SC.deleteLessons(Array.from(ids));
      st.lessons = st.lessons.filter(l => !ids.has(l.id));
    },
    async insert(day, items){
      const ls = await SC.addLessons(items.map(it => ({ f: Object.assign({ day }, it), people: it.people })));
      const ids = new Set(ls.map(row => row.id));
      st.lessons = st.lessons.filter(row => !ids.has(row.id)).concat(ls);
      return ls.length;
    },
    // новая строка с готовым началом: «10:00 » из ▤ или «◆ »
    openQuick(day, text){
      const q = String(text || '').match(/^(\d{1,2}:\d{2})\s*(.*)$/);
      rows.startNew(day, q ? R.parseTime(q[1]) : null, q ? q[2] : String(text || ''));
      return true;
    },
    newEvent(day){ openNew(day, null, { event: true }); },
  };
  const kindOf = ref => { const k = ref.slice(0, ref.indexOf(':')); return k === 'tpl' ? TPL().dayKind : weekKind; };
  const keyOf = ref => ref.slice(ref.indexOf(':') + 1);
  const marked = list => list.some(x => (x.people || []).some(p => p.status && p.status !== 'plan'));

  const dayCopyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/></svg>';
  const dayPasteIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2.5"/><rect x="8.5" y="2.5" width="7" height="5" rx="1.5"/><path d="M8 12h8m-8 4h6"/></svg>';
  const dayHoursIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>';
  const toolPaths = {
    undo: '<path d="M8 5 3 10l5 5M3 10h11a5 5 0 0 1 0 10h-2"/>',
    today: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/><circle cx="12" cy="15.5" r="1.5" fill="currentColor" stroke="none"/>',
    look: '<path d="M5 4v5m0 4v7M12 4v9m0 4v3M19 4v3m0 4v9M2.5 9h5m2 8h5m2-10h5"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9z"/>',
    clear: '<path d="m8 18-4-4a2 2 0 0 1 0-3l7-7a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-5 5H8Zm-1-9 9 9m-5 2h10"/>',
    delete: '<path d="M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6"/>',
    template: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/>'
  };
  function toolIcon(name){
    if (name === 'copy') return dayCopyIcon;
    if (name === 'paste') return dayPasteIcon;
    if (name === 'down') return dayHoursIcon;
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + toolPaths[name] + '</svg>';
  }
  function dayButton(ref, act, sign, title, disabled, expanded){
    return '<button type="button" class="sc-da" data-dact="' + act + '" data-ref="' + esc(ref) + '"' +
      (expanded == null ? '' : ' aria-expanded="' + expanded + '"') +
      (disabled || dayBusy ? ' disabled' : '') + ' title="' + esc(title) + '" aria-label="' + esc(title) + '">' + sign + '</button>';
  }
  function dayEventButton(ref){
    const diamond = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1 7 7-7 7-7-7z"/></svg>';
    return dayButton(ref, 'event', diamond, 'Добавить событие');
  }
  const hoursLabel = open => open ? 'Свернуть свободные часы' : 'Развернуть часы с ' + HOURS_FROM + ':00 до ' + HOURS_TO + ':00';
  function dayActions(ref, compact){
    const K = kindOf(ref), key = keyOf(ref), n = K.items(key).length, clip = clipRead();
    const dayClip = clip && clip.kind === 'day', open = !!st.expand[ref];
    const buttons = '<span class="sc-dacts">' +
      dayButton(ref, 'copy', dayCopyIcon, n ? 'Скопировать день (' + K.noun(n) + ')' : 'Скопировать день — в нём пусто', !n) +
      dayButton(ref, 'paste', dayPasteIcon, dayClip ? 'Вставить скопированный день: ' + clip.label : 'Вставить день — сначала скопируйте день', !dayClip) +
      (compact ? dayEventButton(ref) : dayButton(ref, 'hours', dayHoursIcon, hoursLabel(open), false, open)) +
      dayButton(ref, 'clear', '✕', n ? 'Очистить день' : 'Очистить день — в нём пусто', !n) +
      '</span>';
    if (!experimental || compact) return buttons;
    return '<details class="ex-day-actions"><summary aria-label="Действия дня, ' +
      esc(K.label(key)) + '">⋯</summary>' + buttons + '</details>';
  }
  // В месячном списке у каждой шапки свой понедельник; в шаблоне дат нет.
  function weekActionsHtml(ref){
    const all = ref === 'tpl:' ? TPL().dayKind.all() : weekLessons(keyOf(ref) || st.week);
    const tpl = ref === 'tpl:', mon = keyOf(ref) || st.week, clip = clipRead();
    const action = (act, label, enabled) => iconButton(act, label,
      ' data-week-' + act + '="' + esc(ref) + '"' +
      (enabled && !dayBusy && !st.loading && !st.err ? '' : ' disabled'));
    let buttons = tpl ? '' : action('copy', 'Скопировать неделю', all.length);
    buttons += action('paste', 'Вставить неделю', clip && clip.kind === 'week' && (tpl || clip.mon !== mon));
    return buttons + iconButton('clear', tpl ? 'Очистить шаблон' : 'Очистить неделю',
      ' data-wclear="' + esc(ref) + '"' + (all.length && !dayBusy ? '' : ' disabled'), 'sc-wclear');
  }

  // своё стеклянное окно вопроса вместо confirm(): ответ — value кнопки или null
  function askSheet(title, text, buttons){
    return new Promise(resolve => {
      const m = modalShell(title);
      let done = false;
      const fin = v => { if (done) return; done = true; if (modal === m) closeModal(); resolve(v); };
      m.sheet.innerHTML = '<div class="sc-ed-head"><b>' + esc(title) + '</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
        '<div class="sc-ask-text">' + text + '</div>' +
        '<div class="row-btns sc-ask-btns">' + buttons.map((x, i) => '<button type="button" class="btn' + (x.cls ? ' ' + x.cls : '') + '" data-i="' + i + '">' + esc(x.label) + '</button>').join('') + '</div>';
      m.sheet.querySelector('.sc-x').addEventListener('click', () => fin(null));
      m.sheet.querySelectorAll('[data-i]').forEach(x => x.addEventListener('click', () => fin(buttons[Number(x.dataset.i)].value)));
      // окно закрыли мимо кнопок (Esc, щелчок по фону) — это «нет»
      const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); fin(null); } });
      obs.observe(document.body, { childList: true });
      setTimeout(() => { const last = m.sheet.querySelector('[data-i]:last-child'); if (last) last.focus(); }, 0);
    });
  }
  const lossNote = list => (marked(list) ? '<br><span class="sc-ask-warn">У части уже есть отметки (проведено, пропуск) — они пропадут вместе с занятиями.</span>' : '');

  async function busyRun(fn){
    if (dayBusy) return;
    dayBusy = true; render();
    try { await fn(); }
    // часть могла лечь — правду знает только база, перечитываем неделю и шаблоны
    catch (e) { api.toast('Не сохранилось: ' + (e.message || e)); await load(); }
    finally { dayBusy = false; render(); }
  }

  function copyDay(ref){
    const K = kindOf(ref), key = keyOf(ref), list = K.items(key);
    if (!list.length) return;
    clipWrite({ kind: 'day', from: ref.slice(0, ref.indexOf(':')), label: K.label(key), items: list.map(itemOf), at: Date.now() });
    render();
  }
  async function pasteDay(ref){
    const clip = clipRead();
    if (!clip || clip.kind !== 'day' || !clip.items.length) return;
    const K = kindOf(ref), key = keyOf(ref), old = K.items(key);
    const owner = api.userId(), tplId = st.tplId;
    let mode = 'add';
    if (old.length) {
      mode = await askSheet('Вставить день',
        'В «' + esc(K.label(key)) + '» уже ' + esc(K.noun(old.length)) + '. Заменить ' + (old.length === 1 ? 'его' : 'их') + ' скопированным днём «' + esc(clip.label) + '» (' + esc(K.noun(clip.items.length)) + ')?' + lossNote(old),
        [{ label: 'Отмена', cls: 'quiet', value: null }, { label: 'Добавить к ним', cls: 'quiet', value: 'add' }, { label: 'Заменить ' + K.noun(old.length), cls: 'danger', value: 'replace' }]);
      if (!mode) return;
    }
    if (owner !== api.userId() || (ref.startsWith('tpl:') && tplId !== st.tplId)) return;
    await busyRun(async () => {
      // Прежние занятия с отметками можно убрать только после успешной записи копии.
      const n = await K.insert(key, clip.items);
      if (!n || owner !== api.userId()) return;
      if (mode === 'replace') await K.remove(old);
      api.toast('Вставлено: ' + K.noun(n));
    });
  }
  function copyWeek(ref){
    const mon = keyOf(ref) || st.week;
    const items = weekLessons(mon).map(l => ({ ...itemOf(l), weekday: weekday(l.day) + 1 }));
    if (!items.length) return;
    clipWrite({ kind: 'week', mon, label: rangeText(mon), items });
    render();
  }

  async function pasteWeek(ref){
    const clip = clipRead(), tpl = ref === 'tpl:', mon = keyOf(ref) || st.week;
    if (!clip || clip.kind !== 'week' || !clip.items.length || (!tpl && clip.mon === mon)) return;
    const owner = api.userId(), tplId = st.tplId;
    const where = tpl ? 'шаблон «' + TPL().dayKind.name() + '»' : 'неделю ' + rangeText(mon);
    const stillHere = () => owner === api.userId() && host?.isConnected && host.offsetParent !== null &&
      (tpl ? st.mode === 'tpl' && st.tplId === tplId : st.mode === 'week' && inWin(mon));
    async function insert(){
      if (!stillHere()) return;
      // Проверяем назначение в облаке: локальная копия пустой недели могла устареть.
      let old;
      if (tpl) {
        const target = (await SC.listTemplates()).find(t => t.id === tplId);
        if (!target) throw new Error('Шаблон уже удалён');
        old = target.slots;
      } else {
        old = await SC.listRange(mon, addDays(mon, 6));
      }
      if (!stillHere()) return;
      if (old.length) {
        const warning = tpl ? '' : ' Отметки проведения и оплаты у заменённых занятий будут потеряны.';
        const ok = await askSheet('Вставить неделю', 'Заменить строки (' + old.length + ') в ' +
          (tpl ? 'шаблоне «' + esc(TPL().dayKind.name()) + '»' : 'неделе ' + esc(rangeText(mon))) +
          ' строками недели ' + esc(clip.label) + ' (' + clip.items.length + ')?' + warning,
          [{ label: 'Отмена', cls: 'quiet', value: false }, { label: 'Заменить', cls: 'danger', value: true }]);
        if (!ok || !stillHere()) return;
      }
      const list = clip.items.map(it => ({
        f: tpl ? it : { ...it, day: addDays(mon, it.weekday - 1) }, people: it.people
      }));
      // Сначала сохраняем всю копию с участниками. Если вставка не прошла,
      // прежнее расписание со всеми отметками всё ещё на месте.
      if (tpl) await SC.addSlots(tplId, list);
      else await SC.addLessons(list);
      if (owner !== api.userId()) return;
      const ids = old.map(x => x.id);
      if (ids.length) {
        try {
          if (tpl) await SC.deleteSlots(ids);
          else await SC.deleteLessons(ids);
        } catch (e) {
          throw new Error('Копия сохранена. Проверьте, все ли прежние строки удалены: ' + e.message);
        }
      }
      await load();
      api.toast('Неделя вставлена в ' + where);
    }
    // Две вкладки могут одновременно увидеть пустую неделю и обе вставить копию.
    const lockKey = 'cabinet:paste:' + owner + ':' + (tpl ? 'tpl:' + tplId : mon);
    await busyRun(() => navigator.locks ? navigator.locks.request(lockKey, insert) : insert());
  }

  async function clearDay(ref){
    const K = kindOf(ref), key = keyOf(ref), list = K.items(key);
    if (!list.length) return;
    const ok = await askSheet('Очистить день', 'Удалить ' + esc(K.noun(list.length)) + ' — «' + esc(K.label(key)) + '»? Отменить это нельзя.' + lossNote(list),
      [{ label: 'Отмена', cls: 'quiet', value: null }, { label: 'Удалить ' + K.noun(list.length), cls: 'danger', value: true }]);
    if (!ok) return;
    await busyRun(async () => { await K.remove(list); api.toast('День очищен'); });
  }
  async function clearWeek(ref){
    const tpl = ref === 'tpl:', K = tpl ? TPL().dayKind : weekKind;
    const mon = keyOf(ref) || st.week;
    const list = tpl ? K.all() : weekLessons(mon);
    if (!list.length) return;
    const where = tpl ? 'из шаблона «' + esc(K.name()) + '»' : 'с недели ' + esc(rangeText(mon));
    const ok = await askSheet(tpl ? 'Очистить шаблон' : 'Очистить неделю', 'Удалить ' + esc(K.noun(list.length)) + ' ' + where + '? Отменить это нельзя.' + lossNote(list),
      [{ label: 'Отмена', cls: 'quiet', value: null }, { label: 'Удалить ' + K.noun(list.length), cls: 'danger', value: true }]);
    if (!ok) return;
    await busyRun(async () => { await K.remove(list); api.toast(tpl ? 'Шаблон очищен' : 'Неделя очищена'); });
  }

  function bindDayActions(root){
    root.querySelectorAll('[data-dact]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const ref = b.dataset.ref, K = kindOf(ref), key = keyOf(ref);
      const a = b.dataset.dact;
      if (a === 'copy') copyDay(ref);
      else if (a === 'paste') pasteDay(ref);
      else if (a === 'clear') clearDay(ref);
      else if (a === 'hours') {
        const open = !st.expand[ref];
        st.expand[ref] = open;
        b.setAttribute('aria-expanded', String(open));
        b.title = hoursLabel(open);
        b.setAttribute('aria-label', b.title);
        R.setHoursOpen(b.closest('.sc-day').querySelector('.rw-list'), open);
      }
      else if (a === 'event') K.newEvent(key);
    }));
    root.querySelectorAll('[data-week-copy]').forEach(b => b.addEventListener('click', () => copyWeek(b.dataset.weekCopy)));
    root.querySelectorAll('[data-week-paste]').forEach(b => b.addEventListener('click', () => pasteWeek(b.dataset.weekPaste)));
    root.querySelectorAll('[data-wclear]').forEach(b => b.addEventListener('click', () => clearWeek(b.dataset.wclear)));
  }

  // Виртуальные пустые окна рисует schedule-rows.js (cfg.hoursOpen):
  // строка на каждый свободный час 9–21, в базу ничего не пишется

  // плашка буфера: внизу экрана, вне разметки дней — переживает любой вид
  function paintClip(){
    let el = document.getElementById('scClip');
    const clip = clipRead();
    const visible = clip && host && host.isConnected && host.offsetParent !== null && (st.mode === 'week' || st.mode === 'tpl');
    if (!visible) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'scClip';
      el.className = 'sc-clip panel';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.innerHTML = '<span>' + (clip.kind === 'week' ? 'Скопирована неделя' : 'Скопирован день') + ' <b>' + esc(clip.label) + '</b> · ' +
      esc(plural(clip.items.length, 'строка', 'строки', 'строк')) + '</span>' +
      '<button type="button" class="btn quiet small" id="scClipX">Отменить</button>';
    el.querySelector('#scClipX').addEventListener('click', () => { clipWrite(null); render(); });
  }
  // день скопировали в другой вкладке — у кнопок ↓ и на плашке сразу видно
  window.addEventListener('storage', e => { if (host && st.week && e.key === clipKey()) render(); });

  /* ── отрисовка ── */
  // пока в форме быстрого ввода висит вопрос о незнакомом имени, полная
  // перерисовка снесла бы его кнопки (их ждёт промис resolveNames). Поэтому
  // в это время render() только помечает «надо», а рисует обработчик формы
  // после ответа
  let pending = false;
  function render(loading){
    loading = loading || st.loading;
    if (rowsBusy && !loading) { pending = true; return; }
    pending = false;
    if (!host || !st.week) return;
    const oldViews = host.querySelector('.sc-views');
    const oldThumbTransform = oldViews && oldViews.dataset.view !== st.view
      ? getComputedStyle(oldViews.querySelector('.sc-view-thumb')).transform : null;
    const focusView = oldViews?.contains(document.activeElement) ? document.activeElement.dataset.v : null;
    const gw = host.querySelector('.sc-gwrap');
    const scroll = gw ? [gw.scrollLeft, gw.scrollTop] : null;
    let body;
    if (loading) body = window.MathhLoading?.markup(st.view === 'list' ? 'table' : 'schedule') || '<div class="empty">Загружаем…</div>';
    else if (st.err) body = '<div class="empty">' + esc(st.err) + ' <button type="button" class="btn quiet small" id="scRetry">Повторить</button></div>';
    else if (st.mode !== 'week') body = TPL().paneHtml();
    else body = (st.view === 'grid' ? gridHtml() : listHtml()) + (INS() && !(st.view === 'list' && monthMode()) ? INS().weekBlocksHtml(st.week) : '');
    const month = st.mode === 'week' && !loading && !st.err && INS() ? INS().monthHtml() : '';
    const controls = headHtml() + '<div class="sc-summary">' + month +
      '<button type="button" class="sc-steps-toggle" id="scStepsToggle" aria-controls="scSteps" hidden>' +
        '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg></button></div>' +
      '<div class="sc-steps" id="scSteps" role="status" hidden></div>';
    let heading = controls;
    if (experimental) {
      const day = location.hash.split('/')[2];
      const agenda = '#/schedule/' + (/^\d{4}-\d{2}-\d{2}$/.test(day) ? day : today());
      heading = '<header class="ex-title ex-planner-title"><h1>Полное расписание</h1>' +
        '<a class="ex-button" href="' + agenda + '">← К расписанию</a></header>' +
        '<div class="ex-glass ex-planner-tools">' + controls + '</div>';
    }
    const appear = revealView && !loading && !st.err;
    if (appear) revealView = false;
    host.innerHTML = heading + '<div class="sc-body sc-v-' + st.view +
      (appear ? ' sc-view-appear' : '') + '" id="scBody">' + body + '</div>';
    bindViews(oldViews, focusView, oldThumbTransform);
    paintSteps();
    host.querySelector('#scStepsToggle').addEventListener('click', () => {
      st.steps.open = !st.steps.open;
      paintSteps();
    });
    const tb = host.querySelector('#scToday');
    // уже на этой неделе — адрес не меняется, перерисовываем сами (одна
    // перерисовка: вторая сняла бы вспышку дня)
    if (tb) tb.addEventListener('click', e => {
      st.goToday = true;
      st.wopen[mondayOf(today())] = true;
      if (mondayOf(today()) === st.week) { e.preventDefault(); if (location.hash !== tb.getAttribute('href')) history.replaceState(null, '', tb.getAttribute('href')); render(); }
    });
    const undoBtn = host.querySelector('#scUndo');
    if (undoBtn) { paintUndo(); undoBtn.addEventListener('click', undoLast); }
    host.querySelectorAll('.sc-modes button').forEach(b => b.addEventListener('click', () => { rows.cancel(); st.mode = b.dataset.mode; closeModal(); closePanels(); closeStudentCards(); render(); }));
    const lookBtn = host.querySelector('#scLook');
    if (lookBtn) {
      lookBtn.setAttribute('aria-expanded', String(R.menuOpenFor(lookBtn)));
      lookBtn.addEventListener('click', () => R.openMenu(lookBtn, lookItems(), {
        checks: true, cls: 'gm-look', followAnchor: () => host.querySelector('#scLook')
      }));
    }
    const retry = host.querySelector('#scRetry');
    if (retry) retry.addEventListener('click', load);
    paintClip();
    if (loading || st.err) return;
    // после любой правки копия недели — как на экране
    cacheSave();
    bindDayActions(host);
    if (st.mode !== 'week') {
      TPL().bindPane(host);
      // сетка шаблона: прокрутку держим, как у недели
      const tgw = host.querySelector('.sc-gwrap'), key = 'tpl:' + st.tplId;
      if (tgw) { if (scroll && st.gridAt === key) { tgw.scrollLeft = scroll[0]; tgw.scrollTop = scroll[1]; } else gridToFirst(tgw); st.gridAt = key; }
      else st.gridAt = null;
      return;
    }
    TPL().bindWeekMenu(host);
    if (INS()) INS().bind(host, { kind: 'week', insert: sid => addPersonTo(findLesson(st.pick), sid) });
    if (st.view === 'grid') {
      bindGrid();
      window.CabinetFloating?.syncSource();
      const ngw = host.querySelector('.sc-gwrap');
      if (experimental) positionPlannerWeek(ngw, scroll);
      else {
        if (scroll && ngw && st.gridAt === st.week) { ngw.scrollLeft = scroll[0]; ngw.scrollTop = scroll[1]; }
        else if (ngw) gridToFirst(ngw);
        st.gridAt = st.week;
      }
    } else { bindList(); st.gridAt = null; }
    if (st.goToday) { st.goToday = false; goToday(); }
    paintEditor();
    paintPanels();
    paintStudentCards();
  }

  // шаблоны, пары и группы живут в schedule-tpl.js; общие приёмы он берёт отсюда
  const TPL = () => window.ScheduleTpl;
  const INS = () => window.ScheduleInsights;
  // двойной щелчок по ученику в «Кто в этой неделе» — вписать его в
  // строку, которой касались последней (как в старом приложении)
  async function addPersonTo(l, sid){
    const s = st.byId[sid];
    if (!l || l.is_event || !s) { api.toast(l && l.is_event ? 'В событие ученика не вписать' : 'Сначала нажмите на строку в дне'); return; }
    if (l.people.some(p => String(p.student_id) === String(sid))) { api.toast(s.name + ' уже в этой строке'); return; }
    const oldN = l.people.length;
    try {
      const rows2 = await SC.addPeople(l.id, [{ student_id: sid }], l.people.reduce((mx, p) => Math.max(mx, (p.pos || 0) + 1), 0));
      l.people = l.people.concat(rows2);
      const f = fmtAfter(l, oldN);
      if (f) Object.assign(l, await SC.updateLesson(l.id, { format: f }));
    } catch (e) { api.toast('Не сохранилось: ' + e.message); load(); return; }
    render();
  }
  function clearPickOnBackground(event){
    if ((!st.pick && !st.tplPick) || !host.offsetParent) return;
    const target = event.target;
    if (!host.contains(target) && !target.matches('html,body,.wrap,.cab-head,#scrMain,#tabSchedule')) return;
    if (target.closest('.rw-row:not(.rw-vrow),.sc-plate,button,a,input,select,textarea,label,summary,[role="button"],[contenteditable="true"]')) return;
    // Полный render закрыл бы редактор или меню, хотя меняется только обводка.
    st.pick = null;
    st.tplPick = null;
    host.querySelectorAll('.rw-row.picked,.sc-plate.picked').forEach(el => el.classList.remove('picked'));
  }

  function init(opts){
    api = opts;
    const ctx = { st, SC, api: () => api, esc, pad, hm, addDays, toDate, mondayOf, DAY_SHORT, DAY_LONG, FMT_HINT, fmtLabel, plural, rangeText, dayText,
      timeText, timeVal, readTime, parseQuick, norm, resolveNames, resolveEntry, activeStudents, personName, durFor, defaultFormat, groupOf,
      modalShell, closeModal, getModal: () => modal, render, reload: () => load(), look: () => look, setBusy: v => { rowsBusy = v; if (!v && pending) render(); },
      dayActions, dayEventButton, weekActionsHtml, itemOf, iconButton, toolIcon, toolAttrs,
      // общая сетка «Неделя» (шаблону) и сводки (schedule-insights.js)
      gridHtml, bindGrid, setView, view: () => st.view, settings, lessonsOf, askSheet };
    TPL().attach(ctx);
    if (INS()) INS().attach(ctx);
    host = opts.host;
    document.addEventListener('click', clearPickOnBackground, true);
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.altKey || e.shiftKey || !(e.metaKey || e.ctrlKey) || e.code !== 'KeyZ') return;
      if (!host?.offsetParent || st.mode !== 'week' || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (!undoHistory.length || undoWrites || undoBusy) return;
      e.preventDefault();
      undoLast();
    });
    st.view = readView();
    if (window.ScheduleSync && window.ScheduleSync.onChange) window.ScheduleSync.onChange(paintSteps);
    if (api.settingsChanged) api.settingsChanged(() => { if (st.week) render(); });
  }
  function show(weekParam){
    const day = validDay(weekParam) ? weekParam : today();
    const mon = mondayOf(day);
    if (mon === st.week && st.lessons && !st.err && host.querySelector('.sc-body')) { render(); return Promise.resolve(); }
    st.week = mon;
    st.shown = null;
    st.dtOpen = null;
    st.openPlate = null;
    rows.cancel();
    closeModal();
    closePanels();
    closeStudentCards();
    const nw = winOf(mon);
    st.win = nw;
    // неделя из уже загруженного месяца — данные те же, перезагрузка не нужна
    if (st.shownWin === winKey(nw) && st.lessons && !st.err && host.querySelector('.sc-body')) {
      st.shown = mon; st.loading = false; render();
      if (INS()) INS().weekLoaded();
      return Promise.resolve();
    }
    // есть копия окна — рисуем её сразу, load() обновит молча
    const cached = cacheWeek(cKey(nw));
    st.steps.local = cached ? 'on' : 'none';
    st.steps.cloud = 'run';
    if (cached) { applyData(cached); st.err = ''; st.loading = false; st.shown = mon; st.shownWin = winKey(nw); render(); }
    return load();
  }

  function hide(){
    if (experimental) { st.gridAt = null; cachedGridFocus = null; }
    rows.parkDraft(); closePanels(); closeStudentCards(); R.closeMenu();
    if (INS()) INS().closePop();
    const clip = document.getElementById('scClip');
    if (clip) clip.remove();
  }
  window.Schedule = { init, show, changeTiming, hide, parseQuick, matchName, mondayOf, _st: st, reload: () => load(), invalidateWeek: () => { st.week = null; st.shownWin = null; }, clearCache: () => { st.steps.open = false; rows.cancel(); cacheClear(); undoHistory.length = 0; st.week = null; st.shown = null; st.shownWin = null; st.win = null; st.lessons = []; }, setMode: m => { st.mode = m; render(); } };
})();
