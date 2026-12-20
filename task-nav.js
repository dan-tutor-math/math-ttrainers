/* Экран задания в тренажёрах ОГЭ математики — как в русском и обществознании
   (задача 54 в планы.md):
   - «◀ N из M ▶»: стрелки примеров после кнопки обновления,
     кнопки типов короткие — «◀ Тип / Тип ▶»;
   - «Все типы» в левом верхнем углу под «Все задания» (как в oge1_5.html).

   Страница зовёт:
     TaskNav.mount({ page, key, next, current, modes })
       key()     — тип на экране (curMode): история у каждого типа своя;
       next()    — показать задание тем же путём, что ⟳ (обычно newTask());
       current() — задание на экране (curTask);
       modes — прототипы с демоверсиями и банками доступных заданий;
       page — имя тренажёра для фильтра заданий ученика;
     TaskNav.take()     — в newTask вместо выбора нового: задание из истории или null;
     TaskNav.seen(task) — в конце newTask: показано новое задание;
     TaskNav.sync()     — пересчитать видимость пары, если страница сама её меняет;
     TaskNav.mountCorner() — только угол, без пары (oge_part2: там своя пагинация).

   Почему история в памяти страницы, а не в localStorage: после перезагрузки
   страница и так открывает последнее задание (curProg.task), а держать между
   загрузками стопку старых заданий незачем.
   Почему задание из истории идёт через ту же newTask: у каждой страницы свой
   сброс (шаги, попытки, лист доски, снимок сессии, saveProg) — повторять его
   здесь значит разойтись со страницей при первой же её правке.
   Почему копии через JSON: задание на экране страница может менять на месте
   (грабля trainers.md «Нельзя»), а снимок сессии и так теряет undefined-поля. */
(function () {
  const LIMIT = 30;                       // глубина истории одного типа
  const IS_CARD = new URLSearchParams(location.search).get('card') === '1';
  const histories = new Map();
  const cardHistories = new WeakMap();
  let opts, mainPager, pending;
  const copy = task => JSON.parse(JSON.stringify(task));

  function history() {
    return { list: [], pos: -1, bank: new Map(), current: null };
  }
  function mainHistory() {
    const key = opts.key();
    if (!histories.has(key)) histories.set(key, history());
    return histories.get(key);
  }
  function remember(h, task) {
    if (!task || h.current === task) return;
    h.current = task;
    if (task.fipi) h.bank.set(task.fipi, copy(task));
    const signature = JSON.stringify(task);
    const found = h.list.findIndex(entry => entry.signature === signature);
    if (found >= 0) { h.pos = found; return; }
    h.list.splice(h.pos + 1);
    h.list.push({ signature, task: copy(task) });
    if (h.list.length > LIMIT) h.list.shift();
    h.pos = h.list.length - 1;
  }
  function position(task, h) {
    remember(h, task);
    const modes = opts.modes || [];
    const mode = modes.find(m => m.id === opts.key()) || modes.find(m => m.id === task?.genKind)
      || (task?.fipi && modes.find(m => m.fipiList?.some(row => row.fipi === task.fipi)));
    if (mode?.demo) return { index: 0, total: 1 };
    if (task?.fipi && mode?.fipiList) {
      const choices = window.TaskCaptions?.mode() === 'hide_solved'
        ? mode.fipiList.filter(row => row.fipi === task.fipi || !TaskCaptions.skipFipi(opts.page, row.fipi))
        : mode.fipiList;
      const index = choices.findIndex(row => row.fipi === task.fipi);
      if (index >= 0) return { index, total: choices.length, choices, mode };
    }
    return { index: Math.max(0, h.pos), total: null };
  }
  function neighbour(task, h, delta) {
    const { choices, index, total, mode } = position(task, h);
    if (choices) {
      const row = choices[(index + delta + total) % total];
      const saved = h.bank.get(row.fipi);
      return saved ? copy(saved) : { ...row.make(), fipi: row.fipi, genKind: mode.id };
    }
    const entry = h.list[index + delta];
    return entry ? copy(entry.task) : null;
  }
  function guard(fn) {
    return window.TrainerSession?.guardStudentAction?.('switchTask', fn) || fn;
  }
  function take() { const task = pending; pending = null; return task; }
  function seen(task) { if (opts && task) remember(mainHistory(), task); }
  function sync() {
    if (!mainPager) return;
    const task = opts.current();
    const refresh = document.getElementById('refreshBtn');
    mainPager.element.hidden = !task || (!IS_CARD && refresh.style.display === 'none');
    if (task) mainPager.update(position(task, mainHistory()));
  }

  // Один и тот же компактный переключатель для банков, генераторов и карточек.
  // Заголовок остаётся отдельным узлом: он может содержать формулы и номер темы.
  function makePager(after, step, buttons) {
    injectCss();
    const element = document.createElement('div');
    element.className = 'tn-pager';
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', 'Примеры этого типа');
    const count = document.createElement('span');
    count.className = 'tn-count';
    count.setAttribute('aria-live', 'polite');
    const [prev, next] = buttons || [document.createElement('button'), document.createElement('button')];
    for (const [btn, delta, label] of [[prev, -1, 'Предыдущий пример'], [next, 1, 'Следующий пример']]) {
      btn.type = 'button';
      btn.className = 'type-nav-btn tn-arrow';
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.textContent = delta < 0 ? '◀' : '▶';
      btn.onclick = () => step(delta);
    }
    element.append(prev, count, next);
    after.after(element);
    if (after.id === 'refreshBtn') {
      // На телефоне обновление и обе стрелки переходят на следующую строку вместе.
      const actions = document.createElement('div');
      actions.className = 'tn-actions';
      after.before(actions);
      actions.append(after, element);
    }
    return { element, prev, next, count, update({ index, total }) {
      prev.disabled = total === 1 || (total == null && index <= 0);
      next.disabled = total === 1;
      const number = index + 1;
      count.textContent = total == null ? 'Пример ' + number
        : (opts?.finiteLabel ? 'Пример ' : '') + number + ' из ' + total;
    } };
  }
  function mountCard(after, task, change) {
    const h = cardHistories.get(task) || history();
    cardHistories.set(task, h);
    const pager = makePager(after, delta => change(neighbour(task, h, delta)));
    pager.update(position(task, h));
  }
  function replaceCard(oldTask, newTask) {
    const h = cardHistories.get(oldTask);
    if (h) cardHistories.set(newTask, h);
  }

  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>';
  // те же правила, что у угла в oge1_5.html; position:relative вместо static
  // на узком экране — чтобы холст доски (z-index:2) не накрывал кнопки
  const CSS = `
.corner-nav{position:fixed;top:16px;left:16px;z-index:200;display:grid;gap:8px;}
.corner-nav .home-btn{position:static;width:auto;}
.corner-nav .home-btn,.corner-nav .back-btn{height:40px;box-sizing:border-box;border-radius:14px;padding:0 14px;gap:8px;display:flex;align-items:center;justify-content:flex-start;font-family:var(--font-ui);font-weight:600;font-size:14px;line-height:1;color:var(--ink);background:var(--glass-strong);border:1px solid var(--glass-border);box-shadow:inset 0 1px 0 var(--glass-inset), var(--shadow);white-space:nowrap;cursor:pointer;text-decoration:none;}
.corner-nav .back-btn[hidden]{display:none}
.corner-nav svg{width:18px;height:18px;flex:0 0 auto}
@media(max-width:1239px){
  .corner-nav{position:relative;top:0;left:0;z-index:3;width:max-content;max-width:100%;grid-auto-flow:column;grid-auto-columns:1fr;justify-content:start;margin:0 0 12px;}
}
@media(max-width:599px){.corner-nav{grid-auto-flow:row;grid-auto-columns:auto}}
#taskArea .task-head:has(.tn-pager){flex-wrap:wrap;justify-content:flex-start;padding-right:0;}
#taskArea .task-head:has(.tn-pager) .corner{flex:1 1 100%;min-width:0;max-width:100%;flex-wrap:wrap;justify-content:flex-start;gap:8px;margin-left:0;}
#taskArea .task-head:has(.tn-pager) .task-title{min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere;}
.tn-actions,.tn-pager{display:inline-flex;align-items:center;gap:6px;flex:none;}
.tn-pager[hidden]{display:none}
.tn-pager .tn-arrow{width:32px;height:28px;padding:0;flex:none;position:relative;z-index:3}
.tn-count{font:600 13px var(--font-ui,inherit);color:var(--muted-2);white-space:nowrap}
.type-nav-btn:disabled{opacity:.45;cursor:default;transform:none}
.type-nav-btn:disabled:hover{border-color:var(--glass-border)}
`;
  function injectCss() {
    if (document.getElementById('taskNavCss')) return;
    const st = document.createElement('style');
    st.id = 'taskNavCss';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // «Все задания» + «Все типы» столбиком в левом верхнем углу. «Все типы» —
  // тот же путь, что «← все типы» в шапке задания (её обработчик и её запрет
  // в сессии), поэтому просто нажимаем её
  let cornerRestore=null;
  function mountCorner() {
    if (IS_CARD) return;   // в кадре карточки угла нет (там и «←» прячет trainer-multi.js)
    const home = document.getElementById('homeBtn');
    const back = document.getElementById('backBtn');
    const area = document.getElementById('taskArea');
    if (!home || !back || !area || document.getElementById('cornerNav')) return;
    injectCss();
    const nav = document.createElement('nav');
    nav.className = 'corner-nav';
    nav.id = 'cornerNav';
    const oldHome=home.innerHTML;
    const existingCabinet=home.nextElementSibling?.classList.contains('cabinet-link--corner')?home.nextElementSibling:null;
    home.before(nav);
    if(existingCabinet){
      const row=document.createElement('div');row.className='workspace-links';nav.append(row);
      existingCabinet.classList.remove('cabinet-link--corner');row.append(home,existingCabinet);
    }else nav.appendChild(home);
    if (!home.classList.contains('workspace-home')) home.textContent = 'Все задания';
    const types = document.createElement('button');
    types.type = 'button';
    types.className = 'back-btn';
    types.id = 'cornerTypesBtn';
    types.innerHTML = ICON_BACK + 'Все типы';
    types.addEventListener('click', () => back.click());
    nav.appendChild(types);
    // экран задания страницы включают по-разному (и снимок сессии тоже) —
    // проще следить за style #taskArea, как syncBackBtn в oge1_5.html
    const syncTypes = () => { types.hidden = area.style.display === 'none'; };
    const observer=new MutationObserver(syncTypes);
    observer.observe(area, { attributes: true, attributeFilter: ['style'] });
    syncTypes();
    cornerRestore=()=>{
      observer.disconnect();const cabinet=nav.querySelector('.cabinet-link');
      nav.before(home);
      if(cabinet){cabinet.classList.add('cabinet-link--corner');home.after(cabinet);}
      if(!home.classList.contains('workspace-home'))home.innerHTML=oldHome;
      nav.remove();cornerRestore=null;
    };
  }

  function mount(o) {
    opts = o;
    mountCorner();
    if (IS_CARD) return;
    const refresh = document.getElementById('refreshBtn');
    const pt = document.getElementById('prevTypeBtn'), nt = document.getElementById('nextTypeBtn');
    if (pt) pt.textContent = '◀ Тип';
    if (nt) nt.textContent = 'Тип ▶';
    mountMain(refresh, guard);
    new MutationObserver(sync).observe(refresh, { attributes: true, attributeFilter: ['style'] });
  }
  function mountMain(after, permission, changed) {
    mainPager = makePager(after, delta => permission(() => {
      pending = neighbour(opts.current(), mainHistory(), delta);
      try { opts.next(); } finally { pending = null; }
      sync();
      if (changed) changed();
    })());
    mainPager.element.id = 'tnPager';
    mainPager.prev.id = 'tnPrevTask';
    mainPager.next.id = 'tnNextTask';
    mainPager.count.id = 'tnCount';
    sync();
  }
  function mountExamplePager(permission, changed) {
    const panel = document.getElementById('questionPanel');
    if (!opts || !panel) return;
    mountMain(panel, permission, changed);
    panel.before(mainPager.element);
  }
  window.TaskNav = { mount, mountCorner, unmountCorner:()=>cornerRestore?.(), take, seen, sync, makePager, mountCard, replaceCard, mountExamplePager };
})();
