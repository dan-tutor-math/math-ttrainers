/* ==========================================================
   board-memory.js — память заданий ученика на доске (задача Б3 плана
   кабинета, claude-notes/cabinet-plan.md).

   Что делает:
   - событие board, когда задание легло на доску — любым путём: панель на
     доске, телефон-панель (boards-panel.html), «ещё такое же», ручное
     размещение. Все они сходятся в insertTaskImage (boards-core.js),
     оттуда и зовётся taskAdded;
   - ok / bad, когда ответ в поле задания проверили — у себя (commitTaskState)
     или собеседник на общей доске (boardsApplyTaskLive): ученик решает со
     своего устройства, а сессия идёт в браузере преподавателя;
   - подпись у текущего задания в панели тренажёров: было ли оно у ученика;
   - метка над каждым заданием на доске: было ли оно у ученика, с «✕» —
     забыть это задание у ученика (17.11, просьба Даниила);
   - кнопка «Начать сессию» на открытой своей доске: если доска привязана к
     ученику (students.boards в кабинете) — сразу с ним.

   Почему так:
   - Пишется ученику ТЕКУЩЕЙ сессии, а не владельцу доски: во время урока
     открывают и чужие доски, а открытие доски сессию не переключает
     (решено в плане). Группа на одной доске — в первой версии один ученик
   - Ключ — поле tkey объекта (А1), а если его нет (старая телефон-панель,
     «ещё такое же») — из рецепта gen. Ничего нового в объект доски не
     пишется: память живёт в student-memory.js, доска и совместная сессия о
     ней не знают
   - Кто ученик, пауза, follower, частота — решает StudentMemory.record, поэтому
     вызовы отсюда безопасны всегда, в том числе у ученика (там просто null)
   ========================================================== */
(function(){
  if (window.BoardMemory) return;
  const SM = () => window.StudentMemory || null;

  function keyOf(obj){
    if (!obj) return null;
    if (typeof obj.tkey === 'string' && obj.tkey) return obj.tkey;
    try { return window.TaskKey && obj.gen ? window.TaskKey.fromRecipe(obj.gen) : null; } catch (e) { return null; }
  }
  // B — текущая доска из boards-core.js (общая глобальная область скриптов)
  function curBoard(){ try { return typeof B !== 'undefined' ? B : null; } catch (e) { return null; } }
  function boardRef(){
    const b = curBoard();
    return b ? String(b.cloudBoardId || b.id || '') : '';
  }
  function recoveryKey(obj){
    return keyOf(obj) || (obj.id && (obj.gen || obj.task)
      ? 'board:' + encodeURIComponent(boardRef()) + '/' + encodeURIComponent(obj.id) : null);
  }
  // У ФИПИ номер определяет условие, у генератора ключ определяет только тип.
  // Ссылка на карточку различает примеры, в том числе в двух копиях одной доски.
  function cardRef(key, obj){
    if (!key?.startsWith('gen:') || !obj.id) return null;
    const ref = 'card:' + encodeURIComponent(boardRef()) + '/' + encodeURIComponent(obj.id);
    // В журнал помещается 300 символов. Усечённая ссылка могла бы совпасть у двух карточек.
    return ref.length <= 300 ? ref : null;
  }
  function rec(obj, event, member){
    const key = keyOf(obj);
    const m = SM();
    if (!m || !obj) return null;
    // Некоторые школьные генераторы имеют рецепт, но не имеют ключа экзамена.
    if (!key && (obj.gen || obj.task) && (member || m.lessonMembers?.().length>1)){
      return m.record(recoveryKey(obj),event,{source:'board',member,objectId:obj.id,recipe:obj.gen,answer:m.lessonAnswer?.(obj.task)});
    }
    if (!key && (obj.gen || obj.task) && m.rememberBoardRecipe) return m.rememberBoardRecipe(obj, event);
    if (!key) return null;
    try { return m.record(key, event, { source: 'board', member, srcRef: cardRef(key, obj) || boardRef(), recipe:obj.gen, objectId:obj.id, answer:m.lessonAnswer?.(obj.task) }); } catch (e) { return null; }
  }

  function taskAdded(obj){
    // теория и картинки без ключа — не задание
    const r = rec(obj, 'board');
    renderLabel();
    return r;
  }

  // prev — итог до проверки. Задача 56 (17.11): неверно — bad, верно — ok
  // всегда, даже после ошибок, — в истории остаются и ошибка, и итог
  // («неверно → верно»). Раньше верное после ошибки писалось как bad, и что
  // задачу в конце решили, не было видно. Повтор в 10 минут отсекает StudentMemory
  function taskChecked(obj, prev){
    const st = obj && obj.task && obj.task.st;
    if (!st || (st.res !== 'ok' && st.res !== 'bad')) return null;
    const tries = Number(st.tries) || 1;
    // присланное собеседником состояние без новой попытки (повтор, ↺) — не проверка
    if (prev && (Number(prev.tries) || 0) >= tries && prev.res === st.res) return null;
    return rec(obj, st.res === 'ok' ? 'ok' : 'bad');
  }

  /* ── кнопка «Начать сессию» на доске ──
     Только у открытой доски с полным доступом: на чужой доске ученика с
     правами «своё» / «просмотр» и на списке досок выбирать некого */
  function pickerContext(){
    try {
      const b = curBoard();
      if (!b || typeof boardActive === 'undefined' || !boardActive) return null;
      if (typeof boardAccess !== 'undefined' && boardAccess !== 'full') return null;
      return { boards: [b.cloudBoardId, b.id].filter(Boolean).map(String) };
    } catch (e) { return null; }
  }

  /* ── подпись у текущего задания в панели тренажёров ──
     Только преподавателю: есть сессия, не follower, подписи не выключены.
     Элемент живёт в разметке страницы (не в доске) и в сессию не уходит */
  function labelsMode(){
    try { if (window.TeacherSettings) return window.TeacherSettings.get(); } catch (e) {}
    // teacher-settings.js на доске не подключён — читаем его копию в
    // localStorage (тот же ключ), значения по умолчанию те же
    const d = { labels: 'show', labelDates: true, labelCount: true };
    try {
      const s = JSON.parse(localStorage.getItem('teacher:settings:v1') || 'null') || {};
      if (['show', 'off', 'hide_solved'].indexOf(s.labels) >= 0) d.labels = s.labels;
      if (typeof s.labelDates === 'boolean') d.labelDates = s.labelDates;
      if (typeof s.labelCount === 'boolean') d.labelCount = s.labelCount;
    } catch (e) {}
    return d;
  }
  // ключ задания, открытого сейчас в кадре панели (то, что «Добавить» положит)
  // tid и win можно передать снаружи: панель-устройство (boards-panel.html)
  // держит тренажёр в своём кадре и знает свой id сама; на доске — как раньше
  function frameContext(tid, win){
    if (!tid && !win){
      try { tid = typeof trainersOpenId !== 'undefined' ? trainersOpenId : null; } catch (e) {}
      const fr = document.getElementById('bdTrainersIframe');
      try { win = fr && fr.contentWindow; void win.document; } catch (e) { win = null; }
    }
    return { tid, win };
  }
  function frameTaskKey(tidArg, winArg){
    if (!window.TaskKey) return null;
    const { tid, win } = frameContext(tidArg, winArg);
    if (!tid || !win) return null;
    try {
      const page = window.TaskKey.canonPage(tid);
      if (typeof isEgeLikeTrainer === 'function' && isEgeLikeTrainer(tid)){
        const pid = trainerEval(win, 'S.pid');
        return pid != null ? window.TaskKey.fromTask(page, { id: String(pid) }) : null;
      }
      const api = win.__trainerState;
      const st = api && api.get ? api.get(-1) : (typeof win.tsGetState === 'function' ? win.tsGetState() : null);
      const k = st ? window.TaskKey.fromState(page, st) : null;
      if (k) return k;
      const nav = win.__examNav;
      const pid = nav && typeof nav.pid === 'function' ? nav.pid() : null;
      return pid ? window.TaskKey.fromTask(page, { id: pid }) : null;
    } catch (e) { return null; }
  }
  function fmtDate(t){
    const d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0');
  }
  const attemptWords = new Intl.PluralRules('ru');
  function resultText(event, tries){
    if (event === 'ok') return tries ? 'верно с ' + tries + '-й попытки' : 'верно';
    if (!tries) return 'неверно';
    const word = { one:'попытка', few:'попытки', many:'попыток' }[attemptWords.select(tries)];
    return 'неверно (' + tries + ' ' + word + ')';
  }
  // решения — цепочкой по времени («неверно 17.11 → верно 17.11», задача 56):
  // подряд одинаковые склеиваются (×N), видны последние три звена
  function solveChain(events, opt){
    const runs = [];
    (events || []).forEach(x => {
      if (x.event !== 'ok' && x.event !== 'bad') return;
      const r = runs[runs.length - 1];
      if (r && r.e === x.event && !r.recovered && !x.recovered) { r.n++; r.last = x.at; }
      else runs.push({ e:x.event, n:1, last:x.at, recovered:x.recovered });
    });
    const shown = runs.slice(-3);
    const txt = shown.map(r => r.recovered ? resultText(r.e, r.recovered.tries) :
      resultText(r.e) + (opt.labelDates ? ' ' + fmtDate(r.last) : '') + (opt.labelCount && r.n > 1 ? ' ×' + r.n : ''));
    return txt.length ? (runs.length > shown.length ? '… → ' : '') + txt.join(' → ') : '';
  }
  function labelText(s, name, opt){
    if (!s || !s.total) return 'Новое для ' + name;
    const part = (e, word) => {
      const b = s[e];
      if (!b) return '';
      return word + (opt.labelDates ? ' ' + fmtDate(b.last) : '') + (opt.labelCount && b.n > 1 ? ' ×' + b.n : '');
    };
    return [part('hw', 'в ДЗ'), part('board', 'на доске'), solveChain(s.events, opt)].filter(Boolean).join(' · ');
  }
  function panelText(m, key, name, opt){
    if (key.startsWith('gen:oge12:')) return '';
    const summary = m.summary(key);
    const text = labelText(summary, name, opt);
    return key.startsWith('gen:') && summary?.total ? 'По этому типу: ' + text : text;
  }
  let labelEl = null, labelSig = '';
  function renderLabel(){
    const row = document.getElementById('bdTrainersActions');
    if (!row) return;
    const m = SM();
    let text = '', key = null;
    const cur = m && !m.isFollower() ? m.current() : null;
    if (cur && labelsMode().labels !== 'off'){
      const { tid, win } = frameContext();
      key = frameTaskKey(tid, win);
      if (key) text = panelText(m, key, cur.name || 'ученика', labelsMode());
    }
    const sig = key + '|' + text;
    if (sig === labelSig) return;
    labelSig = sig;
    if (!text){ if (labelEl) { labelEl.remove(); labelEl = null; } return; }
    if (!labelEl){
      // отдельная плашка над рядом кнопок, а не в нём: ряд — однострочный
      // flex по центру, лишний элемент сдвинул бы кнопки
      labelEl = document.createElement('div');
      labelEl.id = 'bdTrainersMem';
      labelEl.className = 'bd-trainers-mem';
      labelEl.style.cssText = 'position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:3;max-width:calc(100% - 24px);' +
        'font:600 12px/1.3 var(--font-ui,system-ui);color:var(--mathh-accent-text,var(--pencil,#222));background:var(--cab-window,var(--card,#fff));border-radius:999px;padding:4px 10px;' +
        'box-shadow:0 2px 10px rgba(0,0,0,.18);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none';
      row.parentNode.insertBefore(labelEl, row);
    }
    labelEl.textContent = text;
    labelEl.title = text;
  }

  /* ── подпись в панели-устройстве (boards-panel.html) ──
     Там тренажёр открыт в кадре, и точку страницы в кадре не рисуем (она нужна
     только на самой странице). Поэтому та же подпись, что у панели на доске
     («Имя: верно 17.11», «на доске», «Новое для Имени»), стоит над кнопками
     «Добавить». Читает копию журнала из localStorage, как и доска, так что
     после «Добавить» (событие пишет доска) и после решения подпись обновляется
     сама. o: { el — узел подписи, tid() — id тренажёра, win() — окно кадра } */
  function mountPanelLabel(o){
    let sig = null;
    function upd(){
      let text = '', key = null;
      try {
        const m = o.memory?.() || SM();
        const cur = m && !m.isFollower() ? m.current() : null;
        if (cur && labelsMode().labels !== 'off'){
          const tid = o.tid(), win = o.win();
          key = frameTaskKey(tid, win);
          if (key) text = panelText(m, key, cur.name || 'ученика', labelsMode());
        }
      } catch (e) {}
      const s2 = key + '|' + text;
      if (s2 === sig) return;
      sig = s2;
      o.el.textContent = text;
      o.el.title = text;
      o.el.style.display = text ? '' : 'none';
    }
    const m0 = SM();
    if (m0 && m0.onChange) m0.onChange(upd);
    // задание в кадре меняется без событий (⟳, стрелки, список) — сверяемся раз в секунду
    setInterval(upd, 1000);
    upd();
    return upd;
  }

  /* ── метка «уже было у ученика» у заданий на самой доске ──
     Зовётся из syncTaskOverlays (boards-core.js) на каждый кадр для задания в
     кадре; узел живёт в живом слое задания (.bd-task), поэтому едет и
     масштабируется вместе с ним, режется верхними карточками и уходит, когда
     задание вышло из кадра. В данные доски и в совместную сессию ничего не
     пишется — только DOM у преподавателя.
     Почему кеш по memVer: сводка читает копию журнала из localStorage, а кадров
     в секунду десятки — пересчитываем, только когда журнал, ученик или
     настройка подписей поменялись */
  let memVer = 1;
  // зовётся на каждый кадр для каждого задания — ответ держим до смены memVer
  // и не дольше секунды (настройку могли поменять в этой же вкладке)
  let onCache = null;
  function marksOn(){
    const now = Date.now();
    if (onCache && onCache.v === memVer && now - onCache.t < 1000) return onCache.on;
    const m = SM();
    let on = false;
    try { on = !!(m && !m.isFollower() && m.current() && labelsMode().labels !== 'off'); } catch (e) {}
    onCache = { v: memVer, t: now, on };
    return on;
  }
  const MARK_CSS = `
/* Плашка относится к интерфейсу сессии, хотя её место задаёт карточка на холсте. */
:root{--bd-mem-panel:var(--cab-window,var(--card,#fff));--bd-mem-text:var(--pencil,#222);
  --bd-mem-accent:var(--mathh-accent-text,var(--pencil,#222));--bd-mem-action:var(--lesson-action-bg,#14549a);
  --bd-mem-ok:var(--ok,#2e9e5b);--bd-mem-bad:var(--gold-accent,#d9822b);--bd-mem-neutral:var(--muted-2,#8a8a8a);}
.bd-mem{position:absolute;left:0;bottom:100%;margin-bottom:5px;pointer-events:auto;display:flex;align-items:center;gap:6px;
  max-width:max(100%,220px);box-sizing:border-box;padding:3px 4px 3px 9px;border-radius:999px;background:var(--bd-mem-panel);
  color:var(--bd-mem-text);box-shadow:0 1px 6px rgba(0,0,0,.22);font:600 12px/1.25 var(--font-ui,system-ui);white-space:nowrap;}
.bd-mem::before{content:'';flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--bd-mem-neutral);}
.bd-mem[data-last="ok"]::before{background:var(--bd-mem-ok);}
.bd-mem[data-last="bad"]::before{background:var(--bd-mem-bad);}
.bd-mem-t{overflow:hidden;min-width:0;white-space:normal;overflow-wrap:anywhere;
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;}
.bd-mem button{flex:0 0 auto;border:none;background:none;color:inherit;font:inherit;cursor:pointer;border-radius:999px;padding:1px 7px;opacity:.7;}
.bd-mem button:hover{opacity:1;background:color-mix(in srgb,var(--bd-mem-accent) 10%,transparent);}
.bd-mem button:focus-visible{outline:2px solid var(--bd-mem-accent);outline-offset:1px;}
.bd-mem button.yes{opacity:1;background:var(--bd-mem-action);color:#fff;}`;
  function markCss(){
    if (document.getElementById('bdMemCss')) return;
    const st = document.createElement('style');
    st.id = 'bdMemCss';
    st.textContent = MARK_CSS;
    document.head.appendChild(st);
  }
  function markTask(root, obj){
    if (!root) return;
    let el = root.querySelector(':scope > .bd-mem');
    const key = marksOn() ? recoveryKey(obj) : null;
    const m = SM();
    const cur = key && m ? m.current() : null;
    const ref = key && cardRef(key, obj);
    const s = cur && (!key.startsWith('gen:') || ref) ? m.summary(key, { cardRef:ref }) : null;
    if (!s || !s.total){ if (el) el.remove(); return; }
    // пока открыт вопрос «забыть?», не перерисовываем
    if (el?.dataset.ask && el.dataset.studentId === cur.id && el.dataset.key === key && el.dataset.cardRef === (ref || '')) return;
    const sig = memVer + '|' + key + '|' + cur.id + '|' + (ref || '');
    if (el && el.dataset.sig === sig) return;
    markCss();
    if (!el){
      el = document.createElement('div');
      el.className = 'bd-mem';
      el.setAttribute('data-bd-mem', '1');
      // клик по метке — не жест доски и не подъём карточки
      el.addEventListener('pointerdown', e => e.stopPropagation());
      root.appendChild(el);
    }
    el.dataset.sig = sig;
    delete el.dataset.ask;
    el.dataset.key = key;
    el.dataset.studentId = cur.id;
    el.dataset.cardRef = ref || '';
    const last = s.events.length ? s.events[s.events.length - 1].event : '';
    el.dataset.last = last;
    const name = cur.name || 'ученика';
    el.title = 'Было у ' + name + ' (' + key + ')';
    el.innerHTML = '<span class="bd-mem-t"></span><button type="button" data-mem-x="1" title="Убрать из памяти ученика">✕</button>';
    el.firstChild.textContent = name + ': ' + labelText(s, name, labelsMode());
    el.lastChild.onclick = e => { e.stopPropagation(); askForget(el, name); };
  }
  // «✕» — переспросить: удаление строк журнала с сервера не отменить
  function askForget(el, name){
    el.dataset.ask = '1';
    el.innerHTML = '<span class="bd-mem-t"></span><button type="button" class="yes" data-mem-yes="1">Забыть</button><button type="button" data-mem-no="1">Нет</button>';
    el.firstChild.textContent = 'Забыть это задание у ' + name + '?';
    const done = () => { delete el.dataset.ask; el.dataset.sig = ''; redraw(); };
    el.querySelector('[data-mem-no]').onclick = e => { e.stopPropagation(); done(); };
    const yes = el.querySelector('[data-mem-yes]');
    yes.onclick = async e => {
      e.stopPropagation();
      yes.disabled = true;
      try { await SM().forget([el.dataset.key], { studentId:el.dataset.studentId, cardRef:el.dataset.cardRef }); done(); }
      catch (err) { yes.disabled = false; yes.textContent = 'Не вышло — ещё раз'; }
    };
  }
  function redraw(){ try { if (typeof scheduleRedraw === 'function') scheduleRedraw(); } catch (e) {} }

  const recoveryStyles = document.currentScript.src;
  const recoveryDate = new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long' });
  const recoveryTime = new Intl.DateTimeFormat('ru-RU', { hour:'2-digit', minute:'2-digit' });
  const recoveryFullDate = new Intl.DateTimeFormat('ru-RU', { day:'2-digit', month:'2-digit', year:'numeric' });
  const recoveryCardDate = new Intl.DateTimeFormat('ru-RU', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });
  const minute = 60000;
  let boardPicker = null;

  function isRecoveryCard(o){
    return !!(o.id && (o.task || o.gen || keyOf(o)) && !o.linkedTheory);
  }

  function recoveryDateTime(at){
    const d = new Date(at);
    return new Date(at - d.getTimezoneOffset() * minute).toISOString().slice(0, 16);
  }

  function recoveryTitle(obj){
    const [, page, problem] = (keyOf(obj) || '').split(':');
    const id = obj.gen?.tid || page;
    const name = window.MathhCatalog?.trainers?.[id]?.name;
    if (/^oge\d+$/.test(id)) {
      const topic = name?.replace(/^№\s*\d+(?:[–-]\d+)?[.\s]+/, '');
      return 'ОГЭ №' + id.slice(3) + (topic ? ' · ' + topic : '');
    }
    const n = obj.gen?.n ?? obj.gen?.at?.n;
    if (n) return (name || 'Задание') + ' №' + n;
    return name || (problem && /^fipi:/.test(keyOf(obj)) ? 'Задание ФИПИ ' + problem : 'Задание с доски');
  }

  function recoveryNotice(text){
    const notice = document.createElement('div');
    notice.className = 'sm-rec-toast';
    notice.setAttribute('role', 'status');
    document.body.append(notice);
    notice.textContent = text;
    setTimeout(() => notice.remove(), 4800);
  }

  function canPickTask(obj){
    return !!boardPicker && boardPicker.ref === boardRef() && isRecoveryCard(obj);
  }

  function markRecoveryPick(root, obj, height){
    const picker = boardPicker;
    let button = root.querySelector('.sm-rec-pick-card');
    if (!button){
      button = document.createElement('button');
      button.className = 'sm-rec-pick-card';
      button.type = 'button';
      button.setAttribute('aria-label', 'Выбрать · ' + recoveryTitle(obj));
      button.addEventListener('click', () => {
        if (picker !== boardPicker || !picker.valid()) return;
        if (picker.ids.has(obj.id)) picker.ids.delete(obj.id);
        else picker.ids.add(obj.id);
        button.setAttribute('aria-pressed', String(picker.ids.has(obj.id)));
        picker.update();
      });
      root.querySelector('.bd-task-face').inert = true;
      root.append(button);
    }
    button.style.height = height + 'px';
    button.setAttribute('aria-pressed', String(picker.ids.has(obj.id)));
  }

  function openSessionTasks(trigger){
    const board = curBoard();
    const active = SM()?.reportContext();
    if (!pickerContext() || !active?.reportId) return;
    openRecovery(board, { id:active.studentId, name:active.studentName }, { active, trigger });
  }

  function openRecovery(board, student, options){
    const m = SM(), owner = m?.reportOwner(), targetId = options.lessonId, active = options.active;
    if (!owner || !pickerContext() || m.isFollower() || document.getElementById('smRecovery')) return;
    if (!document.getElementById('smEndCss')){
      const link = document.createElement('link');
      link.id = 'smEndCss'; link.rel = 'stylesheet';
      link.href = new URL('student-session-dialog.css', recoveryStyles).href;
      document.head.append(link);
    }
    const dialog = document.createElement('dialog');
    dialog.id = 'smRecovery';
    dialog.setAttribute('aria-labelledby', 'smRecoveryTitle');
    dialog.innerHTML = `<form>
      <header class="sm-rec-head">
        <div><h2 id="smRecoveryTitle" tabindex="-1" autofocus>Добавить задания с доски</h2><p></p></div>
        <button type="button" class="sm-rec-close" aria-label="Закрыть"></button>
      </header>
      <div class="sm-rec-body">
        <label class="sm-rec-field" hidden>Занятие<select name="lesson" disabled><option>Загружаем расписание…</option></select></label>
        <fieldset class="sm-rec-period"><legend>Даты добавления заданий</legend>
          <label class="sm-rec-date"><span class="sm-rec-date-prefix" aria-hidden="true">С</span><input type="date" name="from" aria-label="Дата начала" required><span class="sm-rec-date-value" aria-hidden="true"></span></label>
          <label class="sm-rec-date"><span class="sm-rec-date-prefix" aria-hidden="true">По</span><input type="date" name="to" aria-label="Дата окончания" required><span class="sm-rec-date-value" aria-hidden="true"></span></label>
        </fieldset>
        <details class="sm-rec-time">
          <summary><span>По времени</span><span class="sm-rec-time-value"></span></summary>
          <div class="sm-rec-time-fields">
            <label class="sm-rec-date"><span class="sm-rec-date-prefix" aria-hidden="true">С</span><input type="time" name="timeFrom" aria-label="Время начала"><span class="sm-rec-date-value" aria-hidden="true"></span></label>
            <label class="sm-rec-date"><span class="sm-rec-date-prefix" aria-hidden="true">До</span><input type="time" name="timeTo" aria-label="Время окончания"><span class="sm-rec-date-value" aria-hidden="true"></span></label>
            <button type="button" class="sm-rec-time-clear">Сбросить время</button>
          </div>
        </details>
        <p class="sm-rec-range-error" role="status" hidden>Конец периода должен быть позже начала.</p>
        <div class="sm-rec-list-head"><h3>Задания</h3><span></span>
          <button type="button" class="sm-rec-on-board">Выбрать на доске</button>
        </div>
        <ul class="sm-rec-list" aria-label="Задания на доске"></ul>
        <p class="sm-rec-empty" hidden></p>
        <button type="button" class="sm-rec-other" aria-expanded="false"></button>
        <p class="sm-rec-message" role="status" hidden></p>
      </div>
      <footer class="sm-rec-footer">
        <button type="button" class="sm-rec-plain">Отмена</button>
        <button type="submit" class="sm-rec-action" disabled>Добавить</button>
      </footer>
    </form>`;
    dialog.querySelector('header p').textContent = [student.name, board.name].filter(Boolean).join(' · ');
    const form = dialog.querySelector('form');
    const { lesson, from, to, timeFrom, timeTo } = form.elements;
    const timeLabel = form.querySelector('.sm-rec-time-value');
    const clearTime = form.querySelector('.sm-rec-time-clear');
    const rangeError = form.querySelector('.sm-rec-range-error');
    const action = form.querySelector('.sm-rec-action'), plain = form.querySelector('.sm-rec-plain');
    const list = form.querySelector('ul'), empty = form.querySelector('.sm-rec-empty');
    const other = form.querySelector('.sm-rec-other'), message = form.querySelector('.sm-rec-message');
    const pickOnBoard = form.querySelector('.sm-rec-on-board');
    const now = Date.now();
    const ref = boardRef();
    const boardIds = pickerContext().boards;
    const readCards = current => current.objects.filter(isRecoveryCard).sort((a,b) => (a.addedAt || 0) - (b.addedAt || 0));
    let cards = readCards(board);
    let schedules = [], reports, ready = !targetId, busy = false, showOther = false, periodEdited = false, manualOnly = false;
    const selected = new Map(), choices = new Map(), overrides = new Map();
    const slot = () => schedules.find(row => String(row.id) === lesson.value);
    function interval(){
      const start = Date.parse(from.value + 'T' + (timeFrom.value || '00:00'));
      const end = new Date(to.value + 'T' + (timeTo.value || '00:00'));
      // Без часов захватываем всю последнюю дату, включая день перевода часов.
      if (!timeTo.value) end.setDate(end.getDate() + 1);
      return [start, +end];
    }
    const sameContext = () => m.reportOwner() === owner && pickerContext()?.boards.includes(ref) &&
      !m.isFollower() && (!active || m.reportContext()?.reportId === active.reportId);
    const valid = () => dialog.open && sameContext();
    const inRange = (obj, start, end) => obj.addedAt >= start && obj.addedAt < end;
    const say = text => { message.textContent = text; message.hidden = !text; };
    const word = new Intl.PluralRules('ru');
    const taskCount = n => n + ' ' + ({ one:'задание', few:'задания', many:'заданий' }[word.select(n)] || 'задания');
    const resultFor = obj => overrides.get(obj.id) ?? (['ok','bad'].includes(obj.task?.st?.res) ? obj.task.st.res : '');
    function triesFor(obj, status){
      const tries = obj.task?.st?.tries;
      return status && status === obj.task?.st?.res && Number.isSafeInteger(tries) && tries > 0 ? tries : null;
    }

    function updateSummary(){
      const [start, end] = interval();
      const count = [...selected.values()].filter(Boolean).length;
      rangeError.hidden = manualOnly || !Number.isFinite(start) || !Number.isFinite(end) || end > start;
      form.querySelector('.sm-rec-list-head span').textContent = count ? taskCount(count) + ' выбрано' : 'Выберите задания';
      action.textContent = 'Добавить' + (count ? ' ' + taskCount(count) : '');
      action.disabled = !ready || busy || !count || (!manualOnly && (!(end > start) || start >= now)) || (!!targetId && !slot());
      plain.disabled = busy;
      pickOnBoard.hidden = !cards.length;
      pickOnBoard.disabled = !ready || busy;
    }

    function render(){
      const [start, end] = interval();
      for (const field of [from, to]) {
        const date = Date.parse(field.value + 'T00:00');
        field.nextElementSibling.textContent = Number.isFinite(date) ? recoveryFullDate.format(date) : '';
      }
      for (const field of [timeFrom, timeTo]) field.nextElementSibling.textContent = field.value;
      const since = timeFrom.value, until = timeTo.value;
      timeLabel.textContent = since && until ? since + '–' + until : since ? 'с ' + since : until ? 'до ' + until : 'Без ограничения';
      clearTime.hidden = !since && !until;
      const nearby = [], outside = [];
      selected.clear();
      for (const obj of cards){
        const near = inRange(obj, start, end);
        selected.set(obj.id, choices.get(obj.id) ?? (near && !manualOnly));
        (near ? nearby : outside).push(obj);
      }
      const shown = [...nearby, ...outside.filter(obj => showOther || selected.get(obj.id))];
      list.replaceChildren();
      for (const [index, obj] of shown.entries()){
        const near = inRange(obj, start, end), row = document.createElement('li');
        row.className = 'sm-rec-row';
        row.innerHTML = '<input type="checkbox"><button type="button" class="sm-rec-preview" aria-expanded="false" hidden><img alt="" loading="lazy"></button>' +
          '<label class="sm-rec-card"><strong></strong><small></small></label>' +
          '<select aria-label="Результат"><option value="">На доске</option><option value="ok">Решено</option><option value="bad">Есть попытка</option></select>' +
          '<div class="sm-rec-full" hidden><img loading="lazy"></div>';
        const title = recoveryTitle(obj), check = row.querySelector('input'), status = row.querySelector('select');
        const label = row.querySelector('label');
        check.id = 'smRecCard' + index;
        label.htmlFor = check.id;
        row.querySelector('strong').textContent = title;
        const meta = Number.isFinite(obj.addedAt) && obj.addedAt > 0 ? recoveryCardDate.format(obj.addedAt) : 'Без времени добавления';
        const detail = row.querySelector('small');
        function showResult(){
          const result = status.value;
          detail.textContent = [meta, !near && obj.addedAt ? 'вне периода' : '', result ? resultText(result, triesFor(obj, result)) : '']
            .filter(Boolean).join(' · ');
        }
        const preview = row.querySelector('.sm-rec-preview'), thumbnail = preview.querySelector('img');
        const expanded = row.querySelector('.sm-rec-full'), fullImage = expanded.querySelector('img');
        expanded.id = 'smRecPreview' + index;
        fullImage.alt = title;
        preview.setAttribute('aria-controls', expanded.id);
        preview.setAttribute('aria-label', 'Посмотреть условие · ' + title + ' · ' + meta);
        if (obj.src){
          preview.hidden = false;
          thumbnail.addEventListener('error', () => { preview.hidden = true; }, { once:true });
          setImgSrc(thumbnail, obj.src);
          preview.addEventListener('click', () => {
            expanded.hidden = !expanded.hidden;
            preview.setAttribute('aria-expanded', String(!expanded.hidden));
            if (!expanded.hidden && !fullImage.hasAttribute('src')) setImgSrc(fullImage, obj.src);
          });
        }
        check.checked = !!selected.get(obj.id);
        status.setAttribute('aria-label', 'Результат · ' + title + ' · ' + meta);
        status.value = resultFor(obj);
        status.dataset.result = status.value;
        showResult();
        status.disabled = !check.checked;
        check.addEventListener('change', () => {
          choices.set(obj.id, check.checked);
          selected.set(obj.id, check.checked);
          status.disabled = !check.checked;
          updateSummary();
        });
        status.addEventListener('change', () => { overrides.set(obj.id, status.value); status.dataset.result = status.value; showResult(); });
        list.append(row);
      }
      empty.hidden = !!shown.length;
      empty.textContent = cards.length ? 'За этот период карточек нет. Измените время или выберите другие задания.' : 'На этой доске нет карточек заданий.';
      other.hidden = !outside.length;
      other.setAttribute('aria-expanded', String(showOther));
      other.textContent = showOther ? 'Свернуть задания вне периода' : 'Показать задания вне периода (' + outside.length + ')';
      updateSummary();
    }

    function useSlot(){
      const chosen = slot();
      const times = chosen ? reports.scheduledTimes(chosen) : { startedAt:active?.startedAt || now, endedAt:now };
      const [startDate, startTime] = recoveryDateTime(times.startedAt).split('T');
      const [endDate, endTime] = recoveryDateTime(times.endedAt).split('T');
      from.value = startDate;
      to.value = endDate;
      timeFrom.value = chosen?.start_min == null ? '' : startTime;
      timeTo.value = chosen?.start_min == null ? '' : endTime;
      showOther = false;
      render();
    }

    function labelFor(row){
      const { startedAt, endedAt } = reports.scheduledTimes(row);
      return recoveryDate.format(startedAt) + (row.start_min == null ? '' : ' · ' + recoveryTime.format(startedAt) + '–' + recoveryTime.format(endedAt));
    }

    async function prepare(){
      const lessonId = targetId || active?.lessonId;
      if (!lessonId) return;
      const [module, slots] = await Promise.all([m.loadReports(), m.recoveryLessons(student, lessonId)]);
      if (!valid()) return;
      reports = module;
      schedules = slots.filter(row => boardIds.includes(String(row.board_id)) || !row.board_id).sort((a,b) =>
        reports.scheduledTimes(a).startedAt - reports.scheduledTimes(b).startedAt);
      lesson.closest('label').hidden = !targetId && !schedules.length;
      lesson.replaceChildren();
      schedules.forEach(row => lesson.add(new Option(labelFor(row), row.id)));
      if (targetId && !schedules.length){
        lesson.add(new Option('Занятие недоступно', ''));
        say('Занятие не найдено для этого ученика и доски.');
      }
      if (schedules.length) lesson.value = lessonId;
      ready = true;
      if (periodEdited || manualOnly) render(); else useSlot();
    }

    async function commit(){
      if (!valid() || busy) { say('Откройте окно заново после смены доски или сессии.'); return; }
      busy = true;
      updateSummary();
      say('');
      try {
        const chosen = slot(), [start, end] = interval();
        const context = active || reports.scheduledContext(owner, student, chosen, schedules);
        const selectedCards = curBoard().objects.filter(obj => selected.get(obj.id) && isRecoveryCard(obj));
        if (!selectedCards.length) throw new Error('Выберите задания, которые ещё есть на доске.');
        const batch = selectedCards.map(obj => {
          const key = recoveryKey(obj), status = resultFor(obj);
          const at = Number.isFinite(obj.addedAt) && obj.addedAt > 0 ? obj.addedAt : Number.isFinite(start) ? start : context.startedAt;
          return { id:obj.id, key, ref:cardRef(key, obj) || ref, at,
            answer:m.lessonAnswer(obj.task), recipe:obj.gen, status, tries:triesFor(obj, status) };
        });
        await m.restoreBoardTasks(context, batch, active || !Number.isFinite(end) ? Date.now() : Math.min(end, Date.now()), valid);
        dialog.close();
        if (targetId){
          await reports.openScheduled(owner, student, chosen, schedules);
        } else recoveryNotice('Добавили ' + taskCount(selectedCards.length) + ' в урок');
      } catch (error) { say(error.message || 'Не удалось сохранить урок. Попробуйте ещё раз.'); }
      finally { busy = false; updateSummary(); }
    }

    pickOnBoard.addEventListener('click', () => {
      if (!valid() || busy) return;
      const ids = new Set(cards.filter(obj => choices.get(obj.id)).map(obj => obj.id));
      const toolbar = document.createElement('section');
      toolbar.className = 'sm-rec-picker';
      toolbar.setAttribute('aria-label', 'Выбор заданий на доске');
      toolbar.innerHTML = '<span role="status"></span><button type="button">Отмена</button><button type="button">Применить выбор</button>';
      const [cancel, apply] = toolbar.querySelectorAll('button');
      const previousTool = document.querySelector('.bd-tool[data-tool].active');
      function update(){
        toolbar.firstElementChild.textContent = ids.size ? taskCount(ids.size) + ' выбрано' : 'Нажмите на нужные задания';
      }
      function finish(applySelection){
        const stillHere = sameContext();
        boardPicker = null;
        toolbar.remove();
        window.removeEventListener('keydown', onKey, true);
        document.querySelectorAll('.sm-rec-pick-card').forEach(button => {
          button.parentElement.querySelector('.bd-task-face').inert = false;
          button.remove();
        });
        if (curBoard() === board && document.querySelector('.bd-tool[data-tool="hand"].active') && previousTool?.dataset.tool !== 'hand') previousTool?.click();
        redraw();
        if (!stillHere){ removeDialog(); return; }
        cards = readCards(curBoard());
        if (applySelection){
          manualOnly = true;
          for (const obj of cards) choices.set(obj.id, ids.has(obj.id));
        }
        render();
        dialog.showModal();
        pickOnBoard.focus();
      }
      function onKey(event){
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        finish(false);
      }
      boardPicker = { ref, dialog, ids, update, valid:sameContext, cancel:() => finish(false) };
      cancel.addEventListener('click', () => finish(false));
      apply.addEventListener('click', () => finish(true));
      window.addEventListener('keydown', onKey, true);
      dialog.close();
      if (previousTool?.dataset.tool !== 'hand') switchToHandTool();
      document.body.append(toolbar);
      update();
      cancel.focus();
      redraw();
    });

    function removeDialog(){
      dialog.remove();
      if (options.trigger?.isConnected) options.trigger.focus();
    }
    dialog.querySelector('.sm-rec-close').addEventListener('click', () => { if (!busy) dialog.close(); });
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    dialog.addEventListener('close', () => { if (!dialog.open && boardPicker?.dialog !== dialog) removeDialog(); });
    const changePeriod = () => { periodEdited = true; manualOnly = false; say(''); render(); };
    for (const input of [from, to, timeFrom, timeTo]) input.addEventListener('change', changePeriod);
    clearTime.addEventListener('click', () => {
      timeFrom.value = timeTo.value = '';
      timeFrom.focus();
      changePeriod();
    });
    other.addEventListener('click', () => { showOther = !showOther; render(); });
    plain.addEventListener('click', () => dialog.close());
    form.addEventListener('submit', event => { event.preventDefault(); if (!action.disabled) commit(); });
    document.body.append(dialog);
    dialog.showModal();
    useSlot();
    prepare().catch(error => { if (dialog.open) { say(error.message); plain.disabled = false; } });
  }

  function recoverFromReport(){
    const url = new URL(location.href), studentId = url.searchParams.get('recoverStudent'), lessonId = url.searchParams.get('recoverLesson');
    if (!studentId || !lessonId) return;
    const boardId = new URLSearchParams(url.hash.slice(1)).get('board');
    const deadline = Date.now() + 15000;
    const timer = setInterval(async () => {
      if (Date.now() >= deadline) { clearInterval(timer); return; }
      if (!SM()?.reportOwner() || !pickerContext()?.boards.includes(boardId)) return;
      clearInterval(timer);
      try {
        const students = await SM().listStudents();
        const student = students.find(item => item.id === studentId);
        if (!student || !pickerContext()?.boards.includes(boardId)) return;
        openRecovery(curBoard(), student, { lessonId });
        url.searchParams.delete('recoverStudent'); url.searchParams.delete('recoverLesson');
        history.replaceState(history.state, '', url);
      } catch (e) { recoveryNotice('Не удалось открыть задания урока'); }
    }, 100);
  }

  function boot(){
    recoverFromReport();
    const m = SM();
    if (m && m.setPickerContext) m.setPickerContext(pickerContext);
    if (m && m.onChange) m.onChange(() => { labelSig = ''; renderLabel(); memVer++; redraw(); });
    // настройку подписей меняют в кабинете (другая вкладка) — перерисовать метки
    window.addEventListener('storage', e => { if (e.key === 'teacher:settings:v1') { memVer++; redraw(); } });
    // задание в кадре меняется без событий (⟳, стрелки, список ФИПИ) —
    // сверяемся раз в секунду, и только пока панель с тренажёром открыта
    setInterval(() => {
      if (boardPicker && !boardPicker.valid()) boardPicker.cancel();
      const p = document.getElementById('bdTrainersPanel');
      if (p && p.classList.contains('bd-trainers-in-frame')) renderLabel();
      else if (labelEl) { labelEl.remove(); labelEl = null; labelSig = ''; }
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.BoardMemory = { personalAttempt:rec, keyOf, taskAdded, taskChecked, pickerContext, frameTaskKey, renderLabel, marksOn, markTask, mountPanelLabel,
    openSessionTasks, canPickTask, markRecoveryPick };
})();
