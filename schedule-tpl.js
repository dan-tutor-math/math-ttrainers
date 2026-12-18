/* ==========================================================
   schedule-tpl.js — шаблоны недели, устойчивые пары и группы (задача В1б).

   Подключается к schedule.js: тот отдаёт сюда состояние (st) и общие
   приёмы (разбор строки, вопрос о незнакомом имени, окно, перерисовка)
   через Schedule.init → ScheduleTpl.attach(ctx). Данные — schedule-cloud.js
   (week_templates, template_slots, template_slot_students,
   student_groups, student_group_members).

   Три раздела внутри «Расписания» (решения Даниила, schedule-audit.md):
     «Занятия»         — основной шаблон по кнопке, список по стрелке;
     «Шаблоны недели»  — несколько шаблонов, активный один; слоты по дням
                         со временем, форматом и учениками; создать,
                         дублировать, переименовать, удалить;
     «Пары и группы»   — завести один раз, дальше подставляется в быстрый
                         ввод и в слоты; разъединить, добавить, сменить формат.

   «Вставить шаблон» создаёт настоящие занятия (from_slot), без правил
   повтора. Занятия, что уже стоят в то же время, молча не затираются:
   окно показывает, что занято, и по умолчанию их пропускает.
   Правка пары разносится по слотам шаблонов, где она стоит (format и
   состав); уже вставленные в недели занятия не трогаются — это история.
   ========================================================== */
(function(){
  'use strict';
  let X = null;
  const attach = ctx => { X = ctx; };
  const esc = s => X.esc(s);
  const toast = m => X.api().toast(m);
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.indexOf(x) >= 0);
  const byTime = (a, b) => (a.start_min == null ? -1 : a.start_min) - (b.start_min == null ? -1 : b.start_min);
  const tplCur = () => X.st.tpls.find(t => t.id === X.st.tplId) || null;
  const tplName = t => t.name || 'Без названия';
  /* ── вставка основного шаблона и выбор другого в шапке недели ── */
  let insertPanel = null;
  function weekMenuHtml(mon){
    const active = X.st.tpls.find(t => t.is_active);
    const label = active ? 'Вставить основной шаблон «' + tplName(active) + '»' : 'Выбрать шаблон для вставки';
    return '<div class="sc-tpl-split" data-tpl-week="' + esc(mon || X.st.week) + '" role="group" aria-label="Вставить шаблон">' +
      X.iconButton('template', label, active ? ' aria-haspopup="dialog"' : ' aria-haspopup="menu" aria-expanded="false"', 'sc-tpl-main') +
      X.iconButton('down', 'Выбрать шаблон недели', (mon ? '' : ' id="scTplMenu"') +
        ' aria-haspopup="menu" aria-expanded="false"', 'sc-tplbtn') +
      '</div>';
  }
  function bindWeekMenu(host){
    host.querySelectorAll('.sc-tpl-split').forEach(group => {
      const mon = group.dataset.tplWeek;
      const menu = anchor => {
        const ts = X.st.tpls;
        const items = ts.length ? [{ head: 'Вставить в эту неделю' }].concat(ts.map(t => ({
          label: (t.is_active ? '★ ' : '') + tplName(t), act: () => openInsert(t, mon, anchor)
        })), [{ sep: true }]) : [];
        items.push({ label: 'Управлять шаблонами…', act: () => { X.st.mode = 'tpl'; X.render(); } });
        R().openMenu(anchor, items, { followAnchor: () => anchor.isConnected ? anchor : null });
      };
      group.querySelector('.sc-tplbtn').addEventListener('click', e => menu(e.currentTarget));
      group.querySelector('.sc-tpl-main').addEventListener('click', e => {
        const active = X.st.tpls.find(t => t.is_active);
        if (active) {
          R().closeMenu();
          openInsert(active, mon, e.currentTarget);
        } else menu(e.currentTarget);
      });
    });
  }

  function positionInsertPanel(sheet, anchor){
    const r = anchor.getBoundingClientRect();
    const margin = 8, gap = 7;
    const below = innerHeight - r.bottom - gap - margin;
    const above = r.top - gap - margin;
    const height = sheet.scrollHeight + sheet.offsetHeight - sheet.clientHeight;
    // Учитываем высоту списка сразу, чтобы кнопка раскрытия не прыгала на другую сторону.
    const expectedHeight = sheet.querySelector('.sc-insert-conflicts') ? Math.max(height, 430) : height;
    const up = expectedHeight > below && above > below;
    sheet.style.maxHeight = Math.max(0, up ? above : below) + 'px';
    sheet.style.left = Math.max(margin, Math.min(r.right - sheet.offsetWidth, innerWidth - sheet.offsetWidth - margin)) + 'px';
    sheet.style.top = (up ? r.top - gap - sheet.offsetHeight : r.bottom + gap) + 'px';
  }
  function showInsertPanel(sheet, mon, anchor){
    insertPanel?.hidePopover();
    X.closeModal();
    const host = anchor.closest('#scHost');
    const trigger = anchor.classList.contains('sc-tplbtn') ? '.sc-tplbtn' : '.sc-tpl-main';
    const getAnchor = () => host?.querySelector('[data-tpl-week="' + mon + '"] ' + trigger);
    const refresh = () => {
      if (!sheet.matches(':popover-open')) return;
      const button = getAnchor();
      const bounds = button?.getBoundingClientRect();
      if (!bounds || !bounds.height || bounds.bottom < 0 || bounds.top > innerHeight) sheet.hidePopover();
      else positionInsertPanel(sheet, button);
    };
    const observer = new ResizeObserver(refresh);
    const stop = new AbortController();
    sheet.addEventListener('toggle', e => {
      if (e.newState !== 'closed') return;
      stop.abort();
      observer.disconnect();
      sheet.remove();
      if (insertPanel === sheet) insertPanel = null;
    });
    insertPanel = sheet;
    document.body.appendChild(sheet);
    sheet.showPopover({ source: anchor });
    refresh();
    observer.observe(sheet);
    window.addEventListener('resize', refresh, { signal: stop.signal });
    window.addEventListener('scroll', refresh, { capture: true, signal: stop.signal });
    sheet.addEventListener('toggle', refresh, { capture: true, signal: stop.signal });
    return refresh;
  }

  /* ── вставка шаблона в неделю ── */
  // занятие недели пересекается со слотом по времени (или уже пришло из этого слота)
  function clashesOf(s, day){
    return X.st.lessons.filter(l => l.day === day && (l.from_slot === s.id ||
      (s.start_min != null && l.start_min != null && l.start_min < s.start_min + s.dur_min && s.start_min < l.start_min + l.dur_min)));
  }
  function insertPeople(item){
    return esc(item.is_event ? item.title || 'Событие' :
      item.people.map(p => X.personName(p)).join(', ') || 'Нет учеников');
  }
  function openInsert(t, wkMon, anchor){
    const st = X.st, mon = wkMon || st.week;
    const items = t.slots.slice().sort((a, b) => a.weekday - b.weekday || byTime(a, b))
      .map(s => { const day = X.addDays(mon, s.weekday - 1); return { s, day, clashes: clashesOf(s, day) }; });
    const title = 'Вставить «' + tplName(t) + '»?';
    const sheet = document.createElement('section');
    sheet.className = 'sc-insert-confirm panel';
    sheet.popover = 'auto';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-labelledby', 'scInsertTitle');
    const free = items.filter(i => !i.clashes.length);
    const busy = items.filter(i => i.clashes.length);
    const conflict = busy.length === items.length
      ? 'Все слоты шаблона (' + busy.length + ') пересекаются с расписанием.'
      : 'Пересечения с расписанием: ' + X.plural(busy.length, 'слот', 'слота', 'слотов') + '.';
    sheet.innerHTML =
      '<div class="sc-ed-head"><b id="scInsertTitle">' + esc(title) + '</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
      '<div>Неделя ' + esc(X.rangeText(mon)) + '.</div>' +
      (busy.length ? '<div class="sc-insert-conflict sc-ask-warn" id="insConflict">' + conflict + '</div>' +
        '<details class="sc-insert-conflicts"><summary class="btn quiet small">' +
          '<span>Показать пересечения</span><span>Скрыть пересечения</span>' + X.toolIcon('down') + '</summary>' +
          '<ul aria-label="Пересекающиеся слоты">' + busy.map(({ s, clashes }) =>
            '<li><b>' + X.DAY_SHORT[s.weekday - 1] + ' · ' + esc(X.timeText(s)) + '</b> ' + insertPeople(s) +
              '<span class="hint">В расписании: ' + clashes.map(l => esc(X.timeText(l)) + ' ' + insertPeople(l)).join('; ') + '</span></li>'
          ).join('') + '</ul></details>' : '') +
      (!items.length ? '<div class="hint">В шаблоне пока нет слотов.</div>' : '') +
      '<button type="button" class="btn quiet small" id="insOpenTpl">Перейти к шаблону</button>' +
      '<div class="form-msg" id="insMsg" role="status"></div>' +
      '<div class="row-btns sc-ed-foot">' +
        '<button type="button" class="btn quiet" id="insCancel">Отмена</button>' +
        (busy.length && free.length ? '<button type="button" class="btn quiet" id="insAll">Вставить все (' + items.length + ')</button>' : '') +
        (busy.length && !free.length ? '<button type="button" class="btn quiet" id="insAll">Всё равно вставить (' + items.length + ')</button>' : '') +
        (free.length ? '<button type="button" class="btn" id="insFree">' + (busy.length ? 'Только свободные (' + free.length + ')' : 'Вставить (' + free.length + ')') + '</button>' : '') +
      '</div>';
    const q = s => sheet.querySelector(s);
    const close = () => { if (sheet.matches(':popover-open')) sheet.hidePopover(); };
    q('.sc-x').addEventListener('click', close);
    q('#insCancel').addEventListener('click', close);
    q('#insOpenTpl').addEventListener('click', () => {
      close();
      st.tplId = t.id;
      st.mode = 'tpl';
      X.render();
      document.getElementById('tplSel')?.focus();
    });
    const reposition = showInsertPanel(sheet, mon, anchor);
    q('#insCancel').focus({ preventScroll: true });
    const inserted = new Set();
    const run = async list => {
      sheet.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        for (const i of list) {
          if (inserted.has(i)) continue;
          const s = i.s;
          const l = await X.SC.addLesson({ day: i.day, start_min: s.start_min, dur_min: s.dur_min, format: s.format, is_event: s.is_event,
            title: s.title, note: s.note, group_id: s.group_id, from_slot: s.id }, s.people.map(p => p.student_id ? { student_id: p.student_id } : { guest_name: p.guest_name }));
          const index = st.lessons.findIndex(row => row.id === l.id);
          if (index < 0) st.lessons.push(l); else st.lessons[index] = l;
          inserted.add(i);
        }
      } catch (e) {
        X.render();
        if (sheet.matches(':popover-open')) {
          const completed = list.filter(i => inserted.has(i)).length;
          q('#insMsg').textContent = 'Вставлено ' + completed + ' из ' + list.length + ': ' + e.message;
          sheet.querySelectorAll('button').forEach(b => { b.disabled = false; });
          reposition();
        }
        return;
      }
      close();
      X.render();
      toast('Вставлено занятий: ' + inserted.size);
    };
    if (q('#insFree')) q('#insFree').addEventListener('click', () => run(free));
    if (q('#insAll')) q('#insAll').addEventListener('click', () => run(items));
  }

  /* ── раздел «Шаблоны недели» ── */
  function whoHtml(t){
    const cnt = new Map(), guests = new Map();
    t.slots.forEach(s => { if (!s.is_event) s.people.forEach(p => {
      if (p.student_id) cnt.set(p.student_id, (cnt.get(p.student_id) || 0) + 1);
      else guests.set(p.guest_name, (guests.get(p.guest_name) || 0) + 1);
    }); });
    const rows = [];
    X.activeStudents().forEach(s => { if (cnt.has(s.id)) rows.push([s.name, cnt.get(s.id), false]); });
    Array.from(guests).forEach(g => rows.push([g[0], g[1], true]));
    rows.sort((a, b) => a[0].localeCompare(b[0], 'ru'));
    const none = X.activeStudents().filter(s => !cnt.has(s.id)).map(s => s.name);
    return '<details class="sc-who" id="tplWho"><summary>Кто уже в шаблоне — сколько раз в неделю</summary>' +
      (rows.length ? '<div class="sc-who-list">' + rows.map(r => '<span class="sc-chip' + (r[2] ? ' guest' : '') + '">' + esc(r[0]) + ' <b>×' + r[1] + '</b></span>').join('') + '</div>' : '<div class="hint">Пока никого.</div>') +
      (none.length ? '<div class="hint">Не поставлены: ' + none.map(esc).join(', ') + '</div>' : '') + '</details>';
  }
  const R = () => window.ScheduleRows;
  const WD = ['1', '2', '3', '4', '5', '6', '7'];
  const slotsOf = wd => { const t = tplCur(); return t ? t.slots.filter(s => s.weekday === Number(wd)).sort(byTime) : []; };
  let rowsT = null;
  // строки шаблона — тот же компонент, что в расписании (правка на месте,
  // перетаскивание), только без статусов
  function tplRows(){
    if (rowsT) return rowsT;
    rowsT = R().create({
      statuses: false,
      itemsOf: slotsOf,
      days: () => WD,
      name: p => X.personName(p),
      showEnd: () => X.look().end,
      hoursOpen: wd => !!X.st.expand['tpl:' + wd],
      hl: () => X.st.hl,
      pick: s => { X.st.tplPick = s.id; },
      picked: s => X.st.tplPick === s.id,
      busy: v => X.setBusy(v),
      rerender: () => X.render(),
      toast,
      labels: { open: 'Открыть слот' },
      act: {
        status(){},
        time: (s, m) => patchSlot(s, { start_min: m, dur_min: Math.min(s.dur_min, 1440 - m) }),
        names: (s, text, box) => saveSlotNames(s, text, box),
        create: (wd, start, text, box) => createSlot(Number(wd), start, text, box),
        open: s => openSlot(s),
        free: s => freeSlot(s),
        remove: s => removeSlot(s),
        move: d => moveSlotDrop(d),
      },
    });
    return rowsT;
  }
  function toolbarHtml(){
    const t = tplCur();
    const add = X.iconButton('add', 'Создать шаблон', ' id="tplNew"');
    if (!t) return '<div class="sc-tplbar">' + add + '</div>';
    return '<div class="sc-tplbar">' +
      '<button type="button" class="btn quiet sc-tplpick" id="tplSel" aria-haspopup="menu"' +
        X.toolAttrs('Шаблон: ' + tplName(t)) + '><span>' + (t.is_active ? '★ ' : '') +
        esc(tplName(t)) + '</span>' + X.toolIcon('down') + '</button>' +
      '<input class="field" id="tplName" maxlength="80" value="' + esc(t.name) +
        '" aria-label="Название шаблона" placeholder="Название">' +
      '<div class="sc-tpl-tools">' + add +
        X.iconButton('copy', 'Дублировать шаблон', ' id="tplDup"') +
        (t.is_active ? '<span class="sc-tool sc-act" role="img"' + X.toolAttrs('Основной шаблон') +
          '>' + X.toolIcon('star') + '</span>' : X.iconButton('star', 'Сделать основным', ' id="tplAct"')) +
        X.weekActionsHtml('tpl:') +
        X.iconButton('delete', 'Удалить шаблон', ' id="tplDel"', 'danger sc-delete') +
      '</div></div>';
  }
  function tplHtml(){
    const t = tplCur();
    if (!t) return '<div class="empty">Шаблонов пока нет. Нажмите «Создать шаблон», чтобы собрать расписание недели.</div>';
    let h = '<div class="form-msg" id="tplMsg"></div>';
    if (X.view() === 'grid') h += '<div class="sc-v-grid sc-tplgrid">' + X.gridHtml(gridSrc()) + '</div>';
    else {
      h += '<div class="sc-days sc-tpldays">';
      const rows = tplRows();
      for (let i = 1; i <= 7; i++) {
        const n = slotsOf(String(i)).length;
        h += '<section class="sc-day" data-wd="' + i + '" data-rw-day="' + i + '"><header class="sc-dh"><b>' + X.DAY_LONG[i - 1].replace(/^./, c => c.toUpperCase()) + '</b>' +
          '<span>' + (n ? X.plural(n, 'слот', 'слота', 'слотов') : '') + '</span>' + X.dayActions('tpl:' + i) + '</header>' + rows.listHtml(String(i), X.dayEventButton('tpl:' + i)) + '</section>';
      }
      h += '</div>';
    }
    return h + (window.ScheduleInsights ? window.ScheduleInsights.tplBlocksHtml(t.slots) : whoHtml(t));
  }
  // сетка «Неделя» для шаблона — общий код schedule.js (gridHtml/bindGrid),
  // дни без дат, без статусов; щелчок по пустому — новый пустой слот
  // («свободное окно», как пустая строка шаблона в старом) и его карточка
  function gridSrc(){
    return {
      key: 'tpl', statuses: false,
      days: () => WD.map(wd => ({ key: wd, title: X.DAY_SHORT[Number(wd) - 1], sub: '', ref: 'tpl:' + wd, today: false, money: null })),
      items: wd => slotsOf(wd), all: () => (tplCur() || { slots: [] }).slots,
      find: id => (tplCur() || { slots: [] }).slots.find(s => s.id === id),
      open: s => openSlot(s), person: null, status: null,
      create: async (wd, m) => {
        const t = tplCur();
        if (!t) return;
        try {
          const s = await X.SC.addSlot(t.id, { weekday: Number(wd), start_min: m, dur_min: Math.min(X.durFor([]), 1440 - m), format: 'single' }, []);
          t.slots.push(s); X.render(); openSlot(s);
        } catch (e) { toast('Не сохранилось: ' + e.message); }
      },
      patch: (s, patch) => patchSlot(s, patch),
      dayPatch: wd => ({ weekday: Number(wd) }),
      pick: s => { X.st.tplPick = s.id; },
      hint: 'Щёлкните по свободному месту — новый слот. Плашку можно перетащить на другой час и день и растянуть за нижний или верхний край (шаг 15 минут).',
    };
  }
  // двойной щелчок по ученику в «Кто уже в шаблоне» — вписать в слот,
  // которого касались последним
  async function addToSlot(sid){
    const t = tplCur(), s = t && t.slots.find(x => x.id === X.st.tplPick);
    const stu = X.st.students.find(x => String(x.id) === String(sid));
    if (!s || s.is_event || !stu) { toast(s && s.is_event ? 'В событие ученика не вписать' : 'Сначала нажмите на строку в дне'); return; }
    if (s.people.some(p => String(p.student_id) === String(sid))) { toast(stu.name + ' уже в этой строке'); return; }
    const oldN = s.people.length;
    try {
      const rows = await X.SC.addSlotPeople(s.id, [{ student_id: sid }], s.people.reduce((mx, p) => Math.max(mx, p.pos + 1), 0));
      s.people = s.people.concat(rows).sort((a, b) => a.pos - b.pos);
      const f = fmtAfter(s, oldN);
      if (f) Object.assign(s, await X.SC.updateSlot(s.id, { format: f }));
    } catch (e) { toast('Не сохранилось: ' + e.message); X.reload(); return; }
    X.render();
  }

  /* ── действия строк шаблона ── */
  const fmtAfter = (s, oldN) => { const n = s.people.length; return s.format === X.defaultFormat(oldN) && X.defaultFormat(n) !== s.format && n ? X.defaultFormat(n) : null; };
  async function saveSlotNames(s, text, box){
    const names = X.parseQuick(text).names, oldN = s.people.length;
    const keep = [], gone = s.people.slice(), ask = [];
    names.forEach(n => { const i = gone.findIndex(p => X.norm(X.personName(p)) === X.norm(n)); if (i >= 0) keep.push(gone.splice(i, 1)[0]); else ask.push(n); });
    let add = [];
    if (ask.length) { const got = await X.resolveNames(ask, box); if (!got) return; add = got; }
    add = add.filter((p, i) => p.student_id ? !keep.some(x => x.student_id === p.student_id) && add.findIndex(x => x.student_id === p.student_id) === i : !keep.some(x => x.guest_name === p.guest_name));
    try {
      for (const p of gone) await X.SC.removeSlotPerson(p.id);
      s.people = keep;
      if (add.length) s.people = s.people.concat(await X.SC.addSlotPeople(s.id, add, s.people.reduce((mx, p) => Math.max(mx, p.pos + 1), 0)));
      s.people.sort((a, b) => a.pos - b.pos);
      const f = fmtAfter(s, oldN);
      if (f) Object.assign(s, await X.SC.updateSlot(s.id, { format: f }));
    } catch (e) { toast('Не сохранилось: ' + e.message); X.reload(); return; }
    X.render();
  }
  async function createSlot(wd, start, text, box){
    const t = tplCur();
    if (!t) return { msg: 'Нет шаблона' };
    const r = await X.resolveEntry((start != null ? X.hm(start) + ' ' : '') + text, box || document.createElement('div'), null);
    if (!r.people) return r;
    try {
      const s = await X.SC.addSlot(t.id, { weekday: wd, start_min: r.start, dur_min: r.dur, format: r.format, group_id: r.group_id, is_event: !!r.is_event, title: r.title || '' }, r.people);
      t.slots.push(s);
      return { item: s };
    } catch (e) { return { msg: e.message }; }
  }
  async function freeSlot(s){
    const old = s.people.slice();
    s.people = [];
    X.render();
    try { for (const p of old) await X.SC.removeSlotPerson(p.id); } catch (e) { toast('Не сохранилось: ' + e.message); X.reload(); }
  }
  async function removeSlot(s){
    const t = tplCur();
    t.slots = t.slots.filter(x => x !== s);
    X.render();
    try { await X.SC.deleteSlot(s.id); } catch (e) { t.slots.push(s); toast('Не сохранилось: ' + e.message); X.render(); }
  }
  // перетаскивание, как в расписании: на слот — слить, на час/день — переехать
  async function moveSlotDrop(d){
    const t = tplCur(), s = d.item, p = d.person, to = d.to;
    if (to.kind === 'row') {
      const tg = to.item;
      const moving = p ? [p] : s.people.slice();
      if (!moving.length || tg.is_event) return;
      const oldS = s.people.length, oldT = tg.people.length, ops = [];
      let pos = tg.people.reduce((mx, x) => Math.max(mx, x.pos + 1), 0);
      moving.forEach(x => {
        s.people = s.people.filter(y => y !== x);
        const dup = x.student_id ? tg.people.some(y => y.student_id === x.student_id) : tg.people.some(y => y.guest_name === x.guest_name);
        if (dup) ops.push(() => X.SC.removeSlotPerson(x.id));
        else { x.pos = pos++; tg.people.push(x); ops.push(() => X.SC.moveSlotPerson(x.id, tg.id, x.pos)); }
      });
      const emptied = !s.people.length && !s.is_event;
      if (emptied) t.slots = t.slots.filter(y => y !== s);
      const fT = fmtAfter(tg, oldT), fS = emptied ? null : fmtAfter(s, oldS);
      if (fT) tg.format = fT;
      if (fS) s.format = fS;
      X.render();
      try {
        for (const op of ops) await op();
        if (fT) await X.SC.updateSlot(tg.id, { format: fT });
        if (fS) await X.SC.updateSlot(s.id, { format: fS });
        if (emptied) await X.SC.deleteSlot(s.id);
      } catch (e) { toast('Не сохранилось: ' + e.message); X.reload(); }
      return;
    }
    const wd = Number(to.day), start = to.kind === 'slot' ? to.start : s.start_min;
    if (!p) {
      const patch = {};
      if (wd !== s.weekday) patch.weekday = wd;
      if (start !== s.start_min) { patch.start_min = start; if (start != null) patch.dur_min = Math.min(s.dur_min, 1440 - start); }
      if (Object.keys(patch).length) patchSlot(s, patch);
      return;
    }
    const oldS = s.people.length;
    s.people = s.people.filter(y => y !== p);
    const fS = fmtAfter(s, oldS);
    if (fS) s.format = fS;
    X.render();
    try {
      const ns = await X.SC.addSlot(t.id, { weekday: wd, start_min: start, dur_min: start == null ? s.dur_min : Math.min(s.dur_min, 1440 - start), format: 'single' }, []);
      const moved = await X.SC.moveSlotPerson(p.id, ns.id, 0);
      ns.people = [Object.assign(p, moved)];
      t.slots.push(ns);
      if (fS) await X.SC.updateSlot(s.id, { format: fS });
    } catch (e) { toast('Не сохранилось: ' + e.message); X.reload(); return; }
    X.render();
  }

  async function patchSlot(s, patch){
    const old = {};
    Object.keys(patch).forEach(k => { old[k] = s[k]; });
    Object.assign(s, patch);
    X.render();
    try { const fresh = await X.SC.updateSlot(s.id, patch); Object.assign(s, fresh); }
    catch (e) { Object.assign(s, old); toast('Не сохранилось: ' + e.message); }
    X.render();
  }
  function nextName(){
    let n = X.st.tpls.length + 1;
    while (X.st.tpls.some(t => t.name === 'Шаблон ' + n)) n++;
    return 'Шаблон ' + n;
  }
  function bindTpl(host){
    const st = X.st, t = tplCur();
    const msg = host.querySelector('#tplMsg');
    const fail = e => { if (msg) msg.textContent = e.message || String(e); else toast(e.message || String(e)); };
    host.querySelector('#tplNew').addEventListener('click', async () => {
      try {
        const nt = await X.SC.addTemplate(nextName(), !st.tpls.length, st.tpls.length);
        st.tpls.push(nt); st.tplId = nt.id; X.render();
      } catch (e) { fail(e); }
    });
    if (!t) return;
    const pick = host.querySelector('#tplSel');
    pick.addEventListener('click', () => R().openMenu(pick, st.tpls.map(x => ({ label: (x.is_active ? '★ ' : '') + tplName(x), on: x.id === t.id,
      act: () => { tplRows().cancel(); st.tplId = x.id; X.render(); } })), { checks: true, alignLeft: true }));
    host.querySelector('#tplName').addEventListener('change', async e => {
      const v = e.target.value.trim();
      if (!v) { e.target.value = t.name; return; }
      const old = t.name; t.name = v;
      try { await X.SC.renameTemplate(t.id, v); } catch (er) { t.name = old; fail(er); }
      X.render();
    });
    host.querySelector('#tplDup').addEventListener('click', async e => {
      const b = e.currentTarget;
      b.disabled = true;
      try {
        const nt = await X.SC.duplicateTemplate(t, (t.name || 'Шаблон') + ' (копия)', st.tpls.length);
        st.tpls.push(nt); st.tplId = nt.id; X.render();
        toast('Шаблон скопирован');
      } catch (er) { b.disabled = false; fail(er); X.reload(); }
    });
    const act = host.querySelector('#tplAct');
    if (act) act.addEventListener('click', async () => {
      try { await X.SC.setActiveTemplate(t.id); st.tpls.forEach(x => { x.is_active = x === t; }); X.render(); } catch (e) { fail(e); }
    });
    const del = host.querySelector('#tplDel');
    del.addEventListener('click', async () => {
      const ok = await X.askSheet('Удалить шаблон', 'Удалить шаблон «' + esc(tplName(t)) + '» со всеми его слотами?',
        [{ value: '', label: 'Отмена', cls: 'quiet' }, { value: 'go', label: 'Удалить', cls: 'danger' }]);
      if (ok !== 'go') return;
      del.disabled = true;
      try {
        await X.SC.deleteTemplate(t.id);
        st.tpls = st.tpls.filter(x => x !== t);
        st.tplId = (st.tpls.find(x => x.is_active) || st.tpls[0] || {}).id || null;
        X.render(); toast('Шаблон удалён');
      } catch (e) { del.disabled = false; fail(e); }
    });
    if (X.view() === 'grid') X.bindGrid(gridSrc());
    else tplRows().bind(host.querySelector('.sc-tpldays'));
    if (window.ScheduleInsights) window.ScheduleInsights.bind(host, { kind: 'tpl', insert: addToSlot });
  }

  /* ── карточка слота ── */
  function openSlot(s){
    const t = tplCur();
    const m = X.modalShell('Слот шаблона');
    m.slotId = s.id;
    m.sheet.innerHTML =
      '<div class="sc-ed-head"><b>Слот шаблона</b><button type="button" class="sc-x" aria-label="Закрыть">×</button></div>' +
      '<div class="sc-ed-grid">' +
        '<label><span class="label">День</span><select class="field" id="slDay">' + X.DAY_LONG.map((d, i) => '<option value="' + (i + 1) + '">' + d + '</option>').join('') + '</select></label>' +
        '<label><span class="label">С</span><input class="field" type="time" step="900" id="slStart"></label>' +
        '<label><span class="label">До</span><input class="field" type="time" step="900" id="slEnd"></label>' +
      '</div>' +
      (s.is_event
        ? '<label><span class="label">Название</span><input class="field sc-edtitle" id="slTitle" maxlength="200" placeholder="Созвон, врач, вебинар…"></label>' +
          '<div class="hint">Событие не считается занятием: не доход и не часы.</div>'
        : '<div class="label">Формат</div><div class="seg sc-edfmt" id="slFmt"></div><div class="hint" id="slHint"></div>' +
          '<div class="label" style="margin-top:12px">Ученики</div><div class="sc-edpeople" id="slPeople"></div>' +
          '<form id="slAddForm" class="sc-addrow"><input class="field" id="slAdd" maxlength="300" placeholder="Добавить: Маша, Петя" aria-label="Добавить учеников" autocomplete="off">' +
            '<button class="btn quiet" type="submit">Добавить</button></form>') +
      '<div class="form-msg" id="slMsg"></div><div class="sc-resolve" id="slResolve"></div>' +
      '<div class="row-btns sc-ed-foot"><button type="button" class="btn danger" id="slDel">Удалить слот</button><button type="button" class="btn" id="slDone">Готово</button></div>';
    const q = sel => m.sheet.querySelector(sel);
    q('.sc-x').addEventListener('click', X.closeModal);
    q('#slDone').addEventListener('click', X.closeModal);
    q('#slDay').addEventListener('change', e => patchSlot(s, { weekday: Number(e.target.value) }).then(paint));
    q('#slStart').addEventListener('change', e => {
      const v = X.readTime(e.target.value);
      if (v != null) patchSlot(s, { start_min: v, dur_min: Math.min(s.dur_min, 1440 - v) }).then(paint);
    });
    q('#slEnd').addEventListener('change', e => {
      const v = X.readTime(e.target.value);
      if (v == null || s.start_min == null) return;
      if (v <= s.start_min) { q('#slMsg').textContent = 'Конец должен быть позже начала'; paint(); return; }
      q('#slMsg').textContent = '';
      patchSlot(s, { dur_min: v - s.start_min }).then(paint);
    });
    if (s.is_event) q('#slTitle').addEventListener('change', e => {
      const v = e.target.value.trim().replace(/\s+/g, ' ');
      if (!v) { e.target.value = s.title; return; }
      if (v !== s.title) patchSlot(s, { title: v }).then(paint);
    });
    if (!s.is_event) q('#slAddForm').addEventListener('submit', async e => {
      e.preventDefault();
      const names = X.parseQuick(q('#slAdd').value).names;
      if (!names.length) return;
      const people = await X.resolveNames(names, q('#slResolve'));
      if (!people || X.getModal() !== m) return;
      const fresh = people.filter(p => p.student_id ? !s.people.some(x => x.student_id === p.student_id) : !s.people.some(x => x.guest_name === p.guest_name));
      if (!fresh.length) { q('#slAdd').value = ''; return; }
      try {
        const rows = await X.SC.addSlotPeople(s.id, fresh, s.people.reduce((mx, p) => Math.max(mx, p.pos + 1), 0));
        s.people = s.people.concat(rows).sort((a, b) => a.pos - b.pos);
        q('#slAdd').value = '';
        X.render(); paint();
      } catch (er) { q('#slMsg').textContent = er.message; }
    });
    let armed = false;
    q('#slDel').addEventListener('click', async () => {
      if (!armed) { armed = true; q('#slDel').textContent = 'Точно удалить?'; return; }
      q('#slDel').disabled = true;
      try { await X.SC.deleteSlot(s.id); t.slots = t.slots.filter(x => x !== s); X.closeModal(); X.render(); }
      catch (er) { q('#slMsg').textContent = er.message; q('#slDel').disabled = false; }
    });
    function paint(){
      if (X.getModal() !== m) return;
      const setv = (sel, v) => { const el = q(sel); if (el && document.activeElement !== el) el.value = v; };
      setv('#slDay', String(s.weekday));
      setv('#slStart', X.timeVal(s.start_min));
      setv('#slEnd', s.start_min == null ? '' : X.timeVal(Math.min(1440, s.start_min + s.dur_min)));
      if (s.is_event) { setv('#slTitle', s.title || ''); return; }
      q('#slFmt').innerHTML = X.SC.FORMATS.map(f => '<button type="button" data-v="' + f + '" class="' + (f === s.format ? 'on' : '') + '" title="' + esc(X.FMT_HINT[f]) + '">' + esc(X.fmtLabel(f)) + '</button>').join('');
      const g = s.group_id && X.st.groups.find(x => x.id === s.group_id);
      q('#slHint').innerHTML = esc(X.fmtLabel(s.format) + ' — ' + X.FMT_HINT[s.format]) +
        (g ? ' · из «' + esc(g.name) + '» <button type="button" class="btn quiet small" id="slUnlink" title="Слот перестанет следовать за этой парой">Отвязать от пары</button>' : '');
      q('#slFmt').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (b.dataset.v !== s.format) patchSlot(s, { format: b.dataset.v }).then(paint); }));
      const un = q('#slUnlink');
      if (un) un.addEventListener('click', () => patchSlot(s, { group_id: null }).then(paint));
      q('#slPeople').innerHTML = s.people.length ? s.people.map(p =>
        '<div class="sc-edp"><span class="nm">' + esc(X.personName(p)) + (p.student_id ? '' : ' <span class="sc-guest">гость</span>') + '</span>' +
        '<button type="button" class="sc-rm" data-rm="' + esc(p.id) + '" aria-label="Убрать из слота: ' + esc(X.personName(p)) + '" title="Убрать из слота">×</button></div>').join('') : '<div class="hint">Учеников нет — добавьте ниже.</div>';
      q('#slPeople').querySelectorAll('.sc-rm').forEach(b => b.addEventListener('click', async () => {
        const p = s.people.find(x => x.id === b.dataset.rm);
        if (!p) return;
        s.people = s.people.filter(x => x !== p);
        X.render(); paint();
        try { await X.SC.removeSlotPerson(p.id); }
        catch (er) { s.people.push(p); s.people.sort((a, b2) => a.pos - b2.pos); toast('Не сохранилось: ' + er.message); X.render(); paint(); }
      }));
    }
    paint();
  }

  /* ── раздел «Пары и группы» ── */
  const autoName = ids => ids.map(id => (X.st.byId[id] || { name: '?' }).name).join(' + ');
  const cntSlots = g => X.st.tpls.reduce((n, t) => n + t.slots.filter(s => s.group_id === g.id).length, 0);
  function groupsHtml(){
    const gs = X.st.groups.filter(g => !g.archived_at);
    return '<div class="hint">Пару или группу заводят один раз: «Маша, Петя» → пара. Дальше её название («Маша + Петя») или просто те же имена в быстром вводе и в слотах шаблона сразу ставят формат и состав. Правка здесь доходит до слотов шаблонов.</div>' +
      '<form id="grpNew" class="sc-addrow"><input class="field" id="grpNames" maxlength="300" placeholder="Маша, Петя" aria-label="Ученики новой пары или группы через запятую" autocomplete="off">' +
        '<button class="btn" type="submit">Создать</button></form>' +
      '<div class="form-msg" id="grpMsg"></div><div class="sc-resolve" id="grpResolve"></div>' +
      '<div class="sc-groups">' + (gs.length ? gs.map(g =>
        '<div class="sc-grp fmt-' + g.format + '" data-g="' + esc(g.id) + '">' +
          '<div class="sc-grp-top">' +
            '<input class="field grp-name" maxlength="80" value="' + esc(g.name) + '" aria-label="Название">' +
            '<select class="field grp-fmt" aria-label="Формат">' + X.SC.GROUP_FORMATS.map(f => '<option value="' + f + '"' + (f === g.format ? ' selected' : '') + '>' + esc(X.fmtLabel(f)) + '</option>').join('') + '</select>' +
            '<label class="sc-dur"><input class="field grp-dur" type="number" min="5" max="720" step="5" value="' + (g.dur_min || '') + '" placeholder="мин" aria-label="Длительность, минут"></label>' +
          '</div>' +
          '<div class="sc-grp-mem">' + g.members.map(id => '<span class="sc-chip">' + esc((X.st.byId[id] || { name: 'ученик удалён' }).name) +
            ' <button type="button" class="sc-rm" data-rm="' + esc(id) + '" aria-label="Убрать из «' + esc(g.name) + '»: ' + esc((X.st.byId[id] || { name: '' }).name) + '" title="Убрать из состава">×</button></span>').join('') + '</div>' +
          '<form class="sc-addrow grp-add"><input class="field" maxlength="300" placeholder="Добавить: Вася" aria-label="Добавить в состав" autocomplete="off"><button class="btn quiet small" type="submit">Добавить</button></form>' +
          '<div class="sc-grp-foot"><span class="hint">' + (cntSlots(g) ? 'В слотах шаблонов: ' + cntSlots(g) : 'В шаблонах пока не стоит') + '</span>' +
            '<button type="button" class="btn danger small grp-del" title="Пара перестанет существовать; ученики, слоты и занятия остаются">Разъединить</button></div>' +
          '<div class="form-msg grp-msg"></div><div class="sc-resolve"></div>' +
        '</div>').join('') : '<div class="empty">Пар и групп пока нет.</div>') + '</div>';
  }
  // правка пары доходит до слотов, где она стоит: формат и состав
  async function propagate(g){
    let n = 0;
    const want = g.members.map(id => ({ student_id: id }));
    for (const t of X.st.tpls) for (const s of t.slots) {
      if (s.group_id !== g.id) continue;
      const have = s.people.map(p => p.student_id);
      if (s.format !== g.format) { const f = await X.SC.updateSlot(s.id, { format: g.format }); Object.assign(s, f); }
      if (!have.every(Boolean) || !sameSet(have, g.members)) { s.people = await X.SC.setSlotPeople(s.id, want); }
      n++;
    }
    return n;
  }
  function bindGroups(host){
    const st = X.st;
    host.querySelector('#grpNew').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = host.querySelector('#grpMsg'), inp = host.querySelector('#grpNames');
      msg.textContent = '';
      const names = X.parseQuick(inp.value).names;
      if (!names.length) { msg.textContent = 'Напишите имена: «Маша, Петя»'; return; }
      const res = await X.resolveNames(names, host.querySelector('#grpResolve'), { noGuest: true });
      if (!res) return;
      const ids = [];
      res.forEach(p => { if (p.student_id && ids.indexOf(p.student_id) < 0) ids.push(p.student_id); });
      if (ids.length < 2) { msg.textContent = 'В паре или группе нужно хотя бы двое'; return; }
      const dup = st.groups.find(g => !g.archived_at && sameSet(g.members, ids));
      if (dup) { msg.textContent = 'Такая пара уже есть: «' + dup.name + '»'; return; }
      try {
        const g = await X.SC.addGroup({ name: autoName(ids), format: ids.length >= 3 ? 'group' : 'pair' }, ids);
        st.groups.push(g); X.render();
        toast('Создано: ' + X.fmtLabel(g.format).toLowerCase() + ' «' + g.name + '»');
      } catch (er) { msg.textContent = er.message; }
    });
    host.querySelectorAll('.sc-grp').forEach(card => {
      const g = st.groups.find(x => x.id === card.dataset.g);
      if (!g) return;
      const msg = card.querySelector('.grp-msg');
      const fail = er => { msg.textContent = er.message || String(er); };
      // сохранить поля пары и разнести по слотам; при ошибке вернуть как было
      const save = async (patch, members) => {
        const old = { name: g.name, format: g.format, dur_min: g.dur_min, members: g.members.slice() };
        try {
          if (members) {
            await X.SC.setGroupMembers(g.id, g.members, members);
            const prevAuto = autoName(g.members);
            g.members = members;
            // подпись «пара» ↔ «группа» следует за числом учеников, пока формат не выбран иначе
            if (g.format === 'pair' && members.length >= 3) patch = Object.assign({ format: 'group' }, patch);
            else if (g.format === 'group' && members.length === 2) patch = Object.assign({ format: 'pair' }, patch);
            if (g.name === prevAuto) patch = Object.assign({ name: autoName(members) }, patch);
          }
          if (patch && Object.keys(patch).length) Object.assign(g, await X.SC.updateGroup(g.id, patch));
          const n = await propagate(g);
          X.render();
          if (n) toast('Обновлено слотов в шаблонах: ' + n);
        } catch (er) { Object.assign(g, old); fail(er); X.reload(); }
      };
      card.querySelector('.grp-name').addEventListener('change', e => { const v = e.target.value.trim(); if (!v) { e.target.value = g.name; return; } save({ name: v }); });
      card.querySelector('.grp-fmt').addEventListener('change', e => save({ format: e.target.value }));
      card.querySelector('.grp-dur').addEventListener('change', e => save({ dur_min: e.target.value }));
      card.querySelectorAll('.sc-rm').forEach(b => b.addEventListener('click', () => save({}, g.members.filter(id => id !== b.dataset.rm))));
      card.querySelector('.grp-add').addEventListener('submit', async e => {
        e.preventDefault();
        const names = X.parseQuick(card.querySelector('.grp-add input').value).names;
        if (!names.length) return;
        const res = await X.resolveNames(names, card.querySelector('.sc-resolve'), { noGuest: true });
        if (!res) return;
        const add = res.map(p => p.student_id).filter((id, i, a) => id && g.members.indexOf(id) < 0 && a.indexOf(id) === i);
        if (!add.length) { msg.textContent = 'Эти ученики уже в составе'; return; }
        save({}, g.members.concat(add));
      });
      let armed = false;
      const del = card.querySelector('.grp-del');
      del.addEventListener('click', async () => {
        if (!armed) { armed = true; del.textContent = 'Точно разъединить?'; return; }
        del.disabled = true;
        try {
          await X.SC.deleteGroup(g.id);
          st.groups = st.groups.filter(x => x !== g);
          st.tpls.forEach(t => t.slots.forEach(s => { if (s.group_id === g.id) s.group_id = null; }));
          st.lessons.forEach(l => { if (l.group_id === g.id) l.group_id = null; });
          X.render(); toast('Разъединено: «' + g.name + '»');
        } catch (er) { del.disabled = false; fail(er); }
      });
    });
  }

  /* ── дни шаблона для действий дня (буфер, очистить, все часы, событие) ──
     Сами кнопки и вопросы — в schedule.js (dayActions): они общие с днями
     расписания, отсюда только чтение и запись слотов текущего шаблона */
  const dayKind = {
    items: wd => { const t = tplCur(); return t ? t.slots.filter(s => s.weekday === Number(wd)).sort(byTime) : []; },
    all: () => { const t = tplCur(); return t ? t.slots.slice() : []; },
    name: () => { const t = tplCur(); return t ? tplName(t) : ''; },
    label: wd => X.DAY_LONG[Number(wd) - 1] + ' шаблона «' + (tplCur() ? tplName(tplCur()) : '') + '»',
    noun: n => X.plural(n, 'слот', 'слота', 'слотов'),
    start: id => { const t = tplCur(), s = t && t.slots.find(x => x.id === id); return s ? s.start_min : null; },
    async remove(list){
      const t = tplCur(), ids = new Set(list.map(s => s.id));
      await X.SC.deleteSlots(Array.from(ids));
      if (t) t.slots = t.slots.filter(s => !ids.has(s.id));
    },
    async insert(wd, items){
      const t = tplCur();
      if (!t) return 0;
      const ss = await X.SC.addSlots(t.id, items.map(it => ({ f: Object.assign({}, it, { weekday: Number(wd) }), people: it.people })));
      t.slots = t.slots.concat(ss);
      return ss.length;
    },
    // быстрый ввод слота с готовым началом строки: «10:00 », «◆ »
    openQuick(wd, text){
      const q = String(text || '').match(/^(\d{1,2}:\d{2})\s*(.*)$/);
      tplRows().startNew(String(Number(wd)), q ? R().parseTime(q[1]) : null, q ? q[2] : String(text || ''));
      return true;
    },
    newEvent(wd){ dayKind.openQuick(wd, '◆ '); },
  };

  function paneHtml(){ return X.st.mode === 'groups' ? groupsHtml() : tplHtml(); }
  function bindPane(host){ if (X.st.mode === 'groups') bindGroups(host); else bindTpl(host); }

  window.ScheduleTpl = { attach, weekMenuHtml, bindWeekMenu, toolbarHtml, paneHtml, bindPane, dayKind,
    cancelEdit: () => rowsT?.cancel() };
})();
