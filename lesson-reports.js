/* Отчёты преподавателя: локальные черновики, история ученика и панель без
   модального слоя. Идентификатор сессии общий у вкладок одного урока. */
(function(){
  'use strict';
  if (window.LessonReports || (window.top !== window.self && !window.MathhDemo?.active)) return;

  const base = document.currentScript.src;
  const prefix = 'lessonReports:v1:';
  const changed = 'lessonreportschange';
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const normalize = text => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle:'medium', timeStyle:'short' });
  const dayFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle:'medium' });
  const shortDay = new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'short' });
  const reportDate = report => (report.dateOnly ? dayFormat : dateFormat).format(report.startedAt);
  const scoped = owner => prefix + owner + ':';
  const keyFor = c => scoped(c.owner) + 'report:' + c.studentId + ':' + (c.reportId || c.startedAt);
  const lessonKey = c => StudentMemory.reportLessonKey(c);
  const topicPrefix = owner => scoped(owner) + 'topic:';
  const ownKey = (owner, topic) => topicPrefix(owner) + encodeURIComponent(topic.id);

  let active = null, dock = null, panel = null, offers = null, opening = 0;
  const pending = new Map();

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('lesson-reports.css', base).href;
  document.head.appendChild(style);

  function read(key, fallback = null){
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
  }

  function scan(prefix){
    try { return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(key => read(key)).filter(Boolean); }
    catch (e) { return []; }
  }

  function write(key, value){
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) { return false; }
    window.dispatchEvent(new CustomEvent(changed, { detail:key }));
    return true;
  }

  function blank(context){
    return { ...context, topics:[], note:'', rating:null, ratingScale:5, savedAt:null };
  }

  const modules = new Map();
  function loadModule(name, file){
    if (window[name]) return Promise.resolve(window[name]);
    if (!modules.has(name)) modules.set(name, new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(file, base).href;
      script.onload = () => resolve(window[name]);
      script.onerror = () => { modules.delete(name); script.remove(); reject(new Error(file)); };
      document.head.appendChild(script);
    }));
    return modules.get(name);
  }
  const loadTopics = () => loadModule('LessonReportTopics', 'lesson-report-topics.js');
  const settingsKey = 'teacher:settings:v1';
  const includeUnsolved = () => (window.TeacherSettings?.get() || read(settingsKey, {})).reportIncludeUnsolved !== false;

  function visibleBank(report){
    const all = includeUnsolved();
    return (report.bankTopics || []).filter(t => all || t.solved);
  }
  function reportTopics(report){
    const topics = new Map((report.topics || []).map(t => [t.id, t]));
    for (const t of visibleBank(report)) if (!topics.has(t.id)) topics.set(t.id, t);
    return [...topics.values()];
  }

  function bankItems(context){
    if (!context.reportId) return [];
    return scan(StudentMemory.lessonTaskPrefix(context)).flatMap(batch => Object.values(batch))
      .filter(item => typeof item?.key === 'string').sort((a,b) => a.at - b.at);
  }

  const syncing = new Map();
  async function syncBank(context){
    if (!context.reportId || !allowed(context)) return;
    const key = keyFor(context), token = {};
    syncing.set(key, token);
    try {
      const items = bankItems(context);
      if (!items.length) return;
      const bankTopics = await (await loadTopics()).bankTopics(items, loadModule);
      if (!allowed(context) || syncing.get(key) !== token) return;
      if (!bankTopics.length) return;
      const stored = read(key);
      const report = stored ? { ...context, ...stored, boardId:context.boardId || stored.boardId } : blank(context);
      const endedAt = report.endedAt || read(lessonKey(context))?.endedAt || null;
      // Пока загружался каталог, в другой вкладке могли решить ещё один номер или дописать комментарий.
      const merged = new Map((report.bankTopics || []).map(t => [t.id, t]));
      for (const t of bankTopics) if (!merged.get(t.id)?.solved) merged.set(t.id, t);
      const savedAt = report.savedAt || (endedAt && !report.topics?.length && !report.note && !report.rating ? endedAt : null);
      const next = { ...report, endedAt, bankTopics:[...merged.values()], savedAt };
      const ok = JSON.stringify(next) === JSON.stringify(stored) || write(key, next);
      if (active?.key === key){
        active.report = next;
        active.storageError = !ok;
        if (!active.minimized) renderSelected();
      }
      if (pending.has(key)) renderOffers();
    } finally {
      if (syncing.get(key) === token) syncing.delete(key);
    }
  }

  function refreshBank(context){
    syncBank(context).catch(() => {
      if (active?.key === keyFor(context) && !active.minimized)
        panel.querySelector('.lr-status').textContent = 'Не удалось прочитать номера из банка. Откройте отчёт ещё раз.';
    });
  }

  function sessionAllowed(){
    return !window.StudentMemory?.isFollower();
  }

  function allowed(context){
    return sessionAllowed() && context.owner && context.owner === window.StudentMemory?.reportOwner?.();
  }

  function controls(){
    return '<div class="lr-controls">' +
      '<button class="lr-circle" type="button" data-lr="minimize" aria-label="Свернуть" title="Свернуть"></button>' +
      '<button class="lr-circle" type="button" data-lr="close" aria-label="Закрыть" title="Закрыть"></button></div>';
  }

  function dockNode(){
    if (!dock) {
      dock = document.createElement('div');
      dock.className = 'lr-dock';
      document.body.appendChild(dock);
    }
    return dock;
  }

  function homework(context){
    if (!allowed(context)) return;
    const id = context.studentId + ':' + (context.reportId || context.startedAt);
    window.open(new URL('works.html#/lesson/' + encodeURIComponent(id), base), '_blank', 'noopener');
  }

  function renderOffers(){
    if (!offers && !pending.size) return;
    if (!offers) {
      offers = document.createElement('div');
      offers.className = 'lr-offers';
      offers.setAttribute('aria-live', 'polite');
      dockNode().appendChild(offers);
    }
    offers.replaceChildren();
    for (const [key, context] of pending){
      if (!allowed(context)) continue;
      const row = document.createElement('div');
      row.className = 'lr-offer';
      const saved = read(key);
      row.innerHTML = '<span>' + esc(context.studentName || 'Урок') + '</span>' +
        '<button type="button" class="lr-offer-open">' +
        (saved?.savedAt ? 'Открыть отчёт' : saved ? 'Продолжить отчёт' : 'Заполнить отчёт') + '</button>' +
        '<button class="lr-circle" type="button" data-lr="close" aria-label="Закрыть предложение" title="Закрыть"></button>';
      const hw = document.createElement('button');
      hw.type = 'button'; hw.className = 'lr-offer-open'; hw.textContent = 'Составить ДЗ';
      hw.setAttribute('aria-label', 'Составить домашнее задание');
      hw.onclick = () => homework(context);
      row.querySelector('[data-lr="close"]').before(hw);
      row.querySelector('.lr-offer-open').onclick = e => open(context, e.currentTarget);
      row.querySelector('[data-lr="close"]').onclick = () => {
        pending.delete(key);
        renderOffers();
        focusReturn();
      };
      offers.appendChild(row);
    }
  }

  function offer(context){
    if (!allowed(context)) return;
    const key = keyFor(context), stored = read(key);
    // Повторное завершение по другому пути не меняет записанное время конца.
    const previous = read(lessonKey(context));
    const endedAt = previous?.endedAt || stored?.endedAt || active?.key === key && active.report.endedAt || context.endedAt;
    context = { ...context, lessonId:context.lessonId || previous?.lessonId || stored?.lessonId || null, endedAt };
    // Урок можно выбрать в «Работах», даже если преподаватель закрыл предложение отчёта.
    write(lessonKey(context), context);
    if (stored && !stored.endedAt) write(key, { ...stored, endedAt });
    refreshBank(context);
    if (active?.key === key) {
      active.report.endedAt = endedAt;
      render();
      return;
    }
    if (!pending.has(key)) pending.set(key, { ...context, endedAt });
    renderOffers();
  }

  function panelNode(){
    if (panel) return panel;
    panel = document.createElement('section');
    panel.className = 'lr-panel';
    panel.setAttribute('aria-labelledby', 'lrTitle');
    panel.addEventListener('click', handleClick);
    panel.addEventListener('submit', handleSubmit);
    panel.addEventListener('change', handleChange);
    panel.addEventListener('input', handleInput);
    // Клавиши редактирования в панели не должны запускать действия доски.
    panel.addEventListener('keydown', event => {
      if (event.target.name === 'search' && event.key === 'Enter') event.preventDefault();
      event.stopPropagation();
    });
    dockNode().prepend(panel);
    return panel;
  }

  function scheduledTimes(lesson){
    const start = new Date(lesson.day + 'T00:00:00');
    const startedAt = start.setMinutes(lesson.start_min ?? 0);
    const endedAt = lesson.start_min == null ? start.setDate(start.getDate() + 1) - 1 : startedAt + lesson.dur_min * 60000;
    return { startedAt, endedAt };
  }

  function scheduledContext(owner, student, lesson, lessons){
    if (!allowed({owner}) || !student || lesson.is_event) return;
    const studentId = String(student.id);
    const records = new Map();
    for (const type of ['lesson:', 'report:']){
      for (const row of scan(scoped(owner) + type + studentId + ':')){
        if (row.owner !== owner || row.studentId !== studentId) continue;
        const key = keyFor(row), previous = records.get(key);
        records.set(key, { ...previous, ...row, lessonId:row.lessonId || previous?.lessonId,
          endedAt:row.endedAt || previous?.endedAt });
      }
    }
    const rows = [...records.values()].sort((a,b) => Number(!!b.topics) - Number(!!a.topics) || b.startedAt - a.startedAt);
    let match = rows.find(row => row.lessonId === lesson.id);
    const current = window.StudentMemory.reportContext();
    if (current?.studentId === studentId && current.lessonId === lesson.id && !match?.endedAt){
      return { ...current, boardId:lesson.board_id || student.boards?.[0] };
    }
    if (!match && lesson.start_min != null){
      // При старте прямо с доски нет lessonId. Связываем по времени только
      // одну завершённую сессию, которая пересекается ровно с одним занятием ученика.
      const slots = lessons.filter(l => !l.is_event && l.people.some(p => String(p.student_id) === studentId))
        .map(l => ({ id:l.id, ...scheduledTimes(l) }));
      const candidates = rows.filter(row => {
        if (row.lessonId || !row.endedAt) return false;
        const overlaps = slots.filter(slot => row.startedAt < slot.endedAt && row.endedAt > slot.startedAt);
        return overlaps.length === 1 && overlaps[0].id === lesson.id;
      });
      if (candidates.length === 1) match = candidates[0];
    }
    const times = scheduledTimes(lesson);
    return { owner, studentId, studentName:match?.studentName || student.name,
      boardId:lesson.board_id || student.boards?.[0],
      grade:match?.grade ?? student.grade, exam:match?.exam ?? student.exam,
      lessonId:lesson.id, reportId:match ? match.reportId : 'schedule-' + lesson.id,
      startedAt:match?.startedAt ?? times.startedAt, endedAt:match?.endedAt || times.endedAt,
      dateOnly:match ? !!match.dateOnly : lesson.start_min == null,
      homeworkVersion:match?.homeworkVersion };
  }

  function openScheduled(owner, student, lesson, lessons, trigger){
    const context = scheduledContext(owner, student, lesson, lessons);
    if (!context) return;
    if (!context.endedAt) return open(context, trigger);
    // Эта же запись позволяет открыть «Составить домашнее задание» до первого сохранения отчёта.
    const storedLesson = read(lessonKey(context));
    if (storedLesson?.lessonId !== lesson.id || !storedLesson.endedAt) write(lessonKey(context), context);
    const stored = read(keyFor(context));
    if (stored && (!stored.endedAt || stored.lessonId !== lesson.id || context.boardId && stored.boardId !== context.boardId)){
      write(keyFor(context), { ...stored, lessonId:lesson.id, boardId:context.boardId, endedAt:context.endedAt });
    }
    return open(context, trigger);
  }

  async function open(context, trigger){
    if (!allowed(context)) return;
    const key = keyFor(context);
    if (active?.key === key) { expand(); return; }
    const token = ++opening;
    const stored = read(key);
    const first = stored?.topics?.[0]?.id || '';
    const topicExam = stored?.topics?.[0]?.exam;
    const schoolGrade = /^math:school:(\d+):/.exec(first)?.[1];
    const topicGrade = Number(schoolGrade || context.grade);
    const exam = topicExam || context.exam;
    active = {
      key, report:stored ? { ...context, ...stored, boardId:context.boardId || stored.boardId } : blank(context), trigger,
      tab:first.startsWith('own:') ? 'own' : schoolGrade ? 'school' : exam ? 'exam' : 'school',
      exam:exam || 'oge', grade:topicGrade >= 5 && topicGrade <= 11 ? topicGrade : 9, query:'', topics:null,
      customText:'', minimized:false, storageError:false, showAll:false, historyOpen:true, openComment:null,
    };
    pending.delete(key);
    renderOffers();
    render();
    refreshBank(context);
    settingsForReport(context);
    panel.querySelector('#lrTitle').focus({ preventScroll:true });
    try {
      const topics = await loadTopics();
      if (token !== opening || active?.key !== key) return;
      active.topics = topics;
      if (!topics.exams.some(exam => exam.id === active.exam)) active.exam = 'oge';
      renderFilters();
    } catch (e) {
      if (token === opening && active?.key === key && !active.minimized) {
        panel.querySelector('.lr-results').textContent = 'Каталог не загрузился. Проверьте подключение и откройте отчёт снова.';
      }
    }
  }

  function focusReturn(trigger){
    const fallback = offers?.querySelector('.lr-offer-open') ||
      document.querySelector('#smBar [data-sm="report"], #smBar [data-sm="expand"], #smBar [data-sm="pick"], #smBar [data-sm="start"]');
    (trigger?.isConnected ? trigger : fallback)?.focus({ preventScroll:true });
  }

  function close(restore = true){
    if (restore) focusReturn(active?.trigger);
    opening++;
    active = null;
    if (panel) { panel.hidden = true; panel.replaceChildren(); }
  }

  function accountChanged(owner){
    window.dispatchEvent(new Event('lessonreportownerchange'));
    let redraw = false;
    for (const [key, context] of pending){
      if (context.owner !== owner) { pending.delete(key); redraw = true; }
    }
    if (redraw) renderOffers();
    if (active && active.report.owner !== owner) close(false);
  }

  function renderMeta(){
    const meta = panel?.querySelector('.lr-meta');
    if (!meta || !active) return;
    const { studentName, grade, endedAt } = active.report;
    const gradeLabel = /^\d+$/.test(grade) ? grade + ' класс' : grade;
    const time = endedAt ? reportDate(active.report) : 'Текущий урок';
    meta.textContent = [studentName, gradeLabel, time].filter(Boolean).join(' · ');
  }

  function recentReports(current, currentKey = keyFor(current)){
    const earlier = scan(scoped(current.owner) + 'report:' + current.studentId + ':')
      .filter(row => row.owner === current.owner && row.studentId === current.studentId && row.savedAt &&
        Number.isFinite(row.startedAt) && row.startedAt < current.startedAt && keyFor(row) !== currentKey)
      .sort((a, b) => b.startedAt - a.startedAt || b.savedAt - a.savedAt);
    const seen = new Set(current.lessonId ? [current.lessonId] : []);
    const result = [];
    for (const row of earlier){
      if (row.lessonId && seen.has(row.lessonId)) continue;
      if (row.lessonId) seen.add(row.lessonId);
      result.push(row);
      if (result.length === 6) break;
    }
    return result;
  }

  function topicSummary(row){
    const parts = [], exams = new Map();
    for (const topic of reportTopics(row)){
      const label = topic.label || topic.name || '';
      const numbered = topic.exam && label.match(/^(.+?)\s*№\s*(\d+)$/);
      if (numbered){
        if (!exams.has(topic.exam)){
          const group = [numbered[1] + ' №' + numbered[2]];
          exams.set(topic.exam, group);
          parts.push(group);
        } else exams.get(topic.exam).push(numbered[2]);
      } else if (label) parts.push([label]);
    }
    return parts.map(group => group.join(', ')).join(' · ') ||
      (row.rating ? 'Оценка ' + row.rating + '/' + (row.ratingScale || 5) : 'Темы не указаны');
  }

  function renderRecent(){
    const section = panel.querySelector('.lr-recent');
    const { report, historyOpen, openComment } = active;
    const rows = recentReports(report, active.key);
    const year = new Date(report.startedAt).getFullYear();
    section.innerHTML = '<button type="button" class="lr-history-toggle" data-lr="history" aria-expanded="' + historyOpen +
      '" aria-controls="lrPast">Предыдущие занятия <span class="lr-count">' + rows.length + '</span></button>' +
      '<div id="lrPast"' + (historyOpen ? '' : ' hidden') + '>' + (rows.length
        ? '<div class="lr-past-columns" aria-hidden="true"><span>Дата</span><span>Пройденные темы</span></div>'
        : '<p class="lr-empty">Предыдущих отчётов пока нет.</p>') + rows.map((row, i) => {
        const date = new Date(row.startedAt), label = esc(reportDate(row)), summary = esc(topicSummary(row));
        const content = '<time datetime="' + date.toISOString() + '" title="' + label + '">' +
          esc((date.getFullYear() === year ? shortDay : dayFormat).format(date)) + '</time><span>' + summary + '</span>';
        const note = row.note?.trim();
        if (!note) return '<div class="lr-past-row">' + content + '</div>';
        const key = keyFor(row), expanded = key === openComment;
        return '<button type="button" class="lr-past-row" data-lr="comment" data-record="' + esc(key) +
          '" aria-label="' + label + ' · ' + summary + ' · Комментарий" aria-expanded="' + expanded +
          '" aria-controls="lrPastNote' + i + '">' + content + '<span class="lr-bubble" aria-hidden="true"></span></button>' +
          '<p class="lr-past-note" id="lrPastNote' + i + '"' + (expanded ? '' : ' hidden') + '>' + esc(note) + '</p>';
      }).join('') + '</div>';
  }

  function expand(){
    active.minimized = false;
    render();
    panel.querySelector('#lrTitle')?.focus();
  }

  function render(){
    const { report, minimized } = active;
    const box = panelNode();
    box.hidden = false;
    box.classList.toggle('lr-minimized', minimized);
    if (minimized) {
      box.innerHTML = '<button type="button" class="lr-restore" data-lr="expand" id="lrTitle">Отчёт · ' +
        esc(report.studentName || 'урок') + '</button>' +
        '<button type="button" class="lr-circle" data-lr="close" aria-label="Закрыть" title="Закрыть"></button>';
      return;
    }
    box.innerHTML = '<header class="lr-head"><div><h2 id="lrTitle" tabindex="-1">Отчёт об уроке</h2><p class="lr-meta"></p></div>' +
      controls() + '</header>' +
      '<form class="lr-form"><div class="lr-body"><section class="lr-recent" aria-label="История занятий"></section>' +
      '<h3 class="lr-current-title">Это занятие</h3><div class="lr-bank"><div class="lr-bank-numbers" aria-live="polite"></div>' +
      '<label><input type="checkbox" name="includeUnsolved"> Включать нерешённые задания в отчёты</label>' +
      (report.endedAt && report.boardId && report.lessonId ? '<button type="button" class="lr-offer-open" data-lr="recover-board">Добавить задания с доски</button>' : '') + '</div>' +
      '<div class="lr-selected"></div>' +
      '<div class="lr-tabs" role="group" aria-label="Источник тем">' +
      '<button type="button" data-lr="tab" data-tab="exam">Экзамены</button>' +
      '<button type="button" data-lr="tab" data-tab="school">По классам</button>' +
      '<button type="button" data-lr="tab" data-tab="own">Мои темы</button></div>' +
      '<div class="lr-filters"><label class="lr-select"></label>' +
      '<input class="lr-search" name="search" type="search" aria-label="Поиск по темам" placeholder="Найти тему" maxlength="140" autocomplete="off"></div>' +
      '<div><div class="lr-results" id="lrOptions" aria-label="Темы для выбора"></div>' +
      '<button type="button" class="lr-more" data-lr="more" aria-controls="lrOptions" hidden></button></div>' +
      '<div class="lr-custom"><input name="custom" aria-label="Название своей темы" placeholder="Своя тема" maxlength="140" autocomplete="off">' +
      '<button type="submit" value="custom">Добавить</button></div>' +
      '<div class="lr-rating"><label for="lrRating">Оценка</label>' +
      '<select id="lrRating" name="rating"></select>' +
      '<select name="ratingScale" aria-label="Шкала оценки"><option value="5">из 5</option><option value="10">из 10</option></select></div>' +
      '<label class="lr-note-label">Комментарий <span>необязательно</span>' +
      '<textarea name="note" maxlength="1000" rows="2" placeholder="Что важно запомнить"></textarea></label></div>' +
      (report.endedAt ? '<button type="button" class="lr-offer-open" data-lr="homework">Составить домашнее задание</button>' : '') +
      '<footer class="lr-foot"><div class="lr-status" role="status"></div><button type="submit" value="save" class="lr-save">Сохранить отчёт</button></footer></form>';
    box.querySelector('textarea').value = report.note;
    box.querySelector('[name="custom"]').value = active.customText;
    renderMeta();
    renderRecent();
    renderFilters();
    renderSelected();
  }

  function renderFilters(){
    if (active.minimized) return;
    const { topics, tab, exam, grade, query } = active;
    panel.querySelector('.lr-custom').hidden = tab !== 'own';
    panel.querySelectorAll('[data-tab]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tab === tab)));
    const select = panel.querySelector('.lr-select'), search = panel.querySelector('.lr-search');
    select.hidden = !topics || tab === 'own';
    select.parentElement.classList.toggle('lr-exam-filters', !select.hidden && tab === 'exam');
    if (!select.hidden) {
      if (tab === 'exam') {
        select.innerHTML = '<select name="exam" aria-label="Экзамен">' +
          topics.exams.map(item => '<option value="' + item.id + '">' + item.name + '</option>').join('') + '</select>';
        select.firstElementChild.value = exam;
      } else {
        select.innerHTML = '<select name="grade" aria-label="Класс">' +
          Object.keys(topics.school).map(value => '<option value="' + value + '">' + value + ' класс</option>').join('') + '</select>';
        select.firstElementChild.value = grade;
      }
    }
    search.value = query;
    search.placeholder = tab === 'exam' ? 'Номер' : 'Найти тему';
    search.setAttribute('aria-label', tab === 'exam' ? 'Поиск номера' : 'Поиск по темам');
    renderResults();
  }

  function options(){
    const { tab, topics, report, exam, grade } = active;
    if (tab === 'own') return scan(topicPrefix(report.owner)).sort((a, b) => a.label.localeCompare(b.label, 'ru'));
    if (!topics) return [];
    return tab === 'exam' ? topics.examTopics(exam) : topics.schoolTopics(grade);
  }

  function renderResults(keepPosition = false){
    const { tab, topics, report, query } = active;
    const list = panel.querySelector('.lr-results');
    const body = list.closest('.lr-body');
    const scroll = body.scrollTop;
    list.classList.toggle('lr-numbers', tab === 'exam');
    if (!topics && tab !== 'own') { list.innerHTML = '<div class="mh-skel mh-lines mh-slow mh-compact" role="status" aria-busy="true"><span class="mh-label">Загружаем темы…</span></div>'; return; }
    const saved = new Set(scan(topicPrefix(report.owner)).map(topic => topic.id));
    const selected = new Set(report.topics.map(topic => topic.id));
    const q = normalize(query).replace(/^№\s*/, '');
    const visible = options().filter(topic => normalize(topic.name).includes(q));
    const limit = tab === 'exam' ? 12 : 4;
    const more = panel.querySelector('.lr-more');
    more.hidden = visible.length <= limit;
    if (!more.hidden){
      more.setAttribute('aria-expanded', String(active.showAll));
      more.textContent = active.showAll ? 'Свернуть список' : 'Показать ещё (' + (visible.length - limit) + ')';
    }
    const shown = active.showAll ? visible : visible.slice(0, limit);
    list.innerHTML = shown.map(topic => {
      const checked = selected.has(topic.id);
      const favorite = tab === 'school' && !saved.has(topic.id)
        ? '<button type="button" class="lr-favorite" data-lr="favorite" data-topic="' + esc(topic.id) +
          '" aria-label="В мои темы: ' + esc(topic.name) + '" title="В мои темы"></button>' : '';
      return '<div class="lr-choice"><button type="button" data-lr="choose" data-topic="' + esc(topic.id) +
        '" aria-pressed="' + checked + '">' + esc(topic.name) + '</button>' + favorite + '</div>';
    }).join('');
    if (!visible.length) list.innerHTML = '<p class="lr-empty">' +
      (q ? 'Ничего не найдено' : 'Добавьте свою тему или сохраните тему из каталога.') + '</p>';
    if (keepPosition) body.scrollTop = scroll;
  }

  function renderRating(report){
    const scale = report.ratingScale === 10 ? 10 : 5;
    const rating = panel.querySelector('#lrRating');
    if (rating.options.length !== scale + 1) {
      rating.replaceChildren(new Option('—', ''));
      for (let value = 1; value <= scale; value++) rating.add(new Option(value, value));
    }
    rating.value = report.rating ?? '';
    panel.querySelector('[name="ratingScale"]').value = scale;
  }

  function renderSelected(){
    const { report, storageError } = active;
    const bank = visibleBank(report);
    panel.querySelector('[name="includeUnsolved"]').checked = includeUnsolved();
    const numbers = panel.querySelector('.lr-bank-numbers');
    numbers.hidden = !bank.length;
    const solved = bank.filter(t => t.solved);
    const unsolved = bank.filter(t => !t.solved);
    numbers.replaceChildren();
    for (const [label, topics] of [['Решены', solved], ['Без верного ответа', unsolved]]){
      if (!topics.length) continue;
      const line = document.createElement('div');
      line.textContent = label + ' · ' + topicSummary({ topics });
      numbers.append(line);
    }
    const area = panel.querySelector('.lr-selected');
    area.innerHTML = report.topics.length ? '<div class="lr-chips">' + report.topics.map(topic => {
      const label = esc(topic.label), id = esc(topic.id);
      const favorite = topic.exam && !read(ownKey(report.owner, topic))
        ? '<button type="button" class="lr-favorite lr-chip-favorite" data-lr="favorite-selected" data-topic="' + id +
          '" aria-label="В мои темы: ' + label + '" title="В мои темы"></button>' : '';
      return '<div class="lr-chip-row"><button type="button" class="lr-chip" data-lr="remove" data-topic="' + id +
        '" aria-label="Убрать тему: ' + label + '">' + label + '</button>' + favorite + '</div>';
    }).join('') + '</div>' : '';
    renderRating(report);
    const save = panel.querySelector('.lr-save');
    save.disabled = !reportTopics(report).length && !report.rating;
    const status = panel.querySelector('.lr-status');
    status.textContent = storageError ? 'Не удалось сохранить в браузере. Повторите попытку.' :
      report.savedAt ? 'Отчёт сохранён' : report.topics.length || report.note || report.rating ? 'Черновик' : '';
    status.classList.toggle('lr-error', storageError);
  }

  function updateReport(change){
    const { key, report, storageError } = active;
    // Берём свежую запись и меняем только текущее поле: соседняя вкладка
    // могла сохранить тему, пока здесь дописывали комментарий.
    const stored = storageError ? null : read(key);
    const next = change({ ...(stored || report), endedAt:stored?.endedAt || report.endedAt || null });
    active.report = next;
    active.storageError = !write(key, next);
    renderSelected();
  }

  function changeTopic(topic, add){
    updateReport(report => {
      const topics = report.topics.filter(item => item.id !== topic.id);
      if (add) topics.push(topic);
      return { ...report, topics, savedAt:null };
    });
  }

  function remember(topic){
    const ok = write(ownKey(active.report.owner, topic), topic);
    if (!ok) {
      active.storageError = true;
      renderSelected();
    } else {
      panel.querySelector('.lr-status').textContent = 'Добавлено в «Мои темы»';
    }
    return ok;
  }

  function handleClick(event){
    const button = event.target.closest('button[data-lr]');
    if (!button || !active || !allowed(active.report)) return;
    const action = button.dataset.lr;
    if (action === 'homework') { homework(active.report); return; }
    if (action === 'recover-board') {
      const { studentId, lessonId, boardId } = active.report;
      if (!studentId || !lessonId || !boardId) return;
      const url = new URL('boards.html', base);
      url.search = new URLSearchParams({ recoverLesson:lessonId, recoverStudent:studentId });
      url.hash = 'board=' + encodeURIComponent(boardId);
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (action === 'close') { close(); return; }
    if (action === 'expand') { expand(); return; }
    if (action === 'minimize') { active.minimized = true; render(); panel.querySelector('.lr-restore').focus(); return; }
    if (action === 'history'){
      active.historyOpen = !active.historyOpen;
      button.setAttribute('aria-expanded', String(active.historyOpen));
      panel.querySelector('#lrPast').hidden = !active.historyOpen;
      return;
    }
    if (action === 'comment'){
      active.openComment = active.openComment === button.dataset.record ? null : button.dataset.record;
      for (const row of panel.querySelectorAll('[data-lr="comment"]')){
        const expanded = active.openComment === row.dataset.record;
        row.setAttribute('aria-expanded', String(expanded));
        document.getElementById(row.getAttribute('aria-controls')).hidden = !expanded;
      }
      return;
    }
    if (action === 'more'){
      const previousCount = panel.querySelectorAll('[data-lr="choose"]').length;
      active.showAll = !active.showAll;
      renderResults(true);
      if (active.showAll) panel.querySelectorAll('[data-lr="choose"]')[previousCount]?.focus();
      return;
    }
    if (action === 'tab') { active.tab = button.dataset.tab; active.query = ''; active.showAll = false; renderFilters(); return; }
    const id = button.dataset.topic;
    if (action === 'favorite-selected') {
      const topic = active.report.topics.find(item => item.id === id);
      if (topic && remember({ ...topic, name:topic.label })) {
        renderSelected();
        panel.querySelector('.lr-status').textContent = 'Добавлено в «Мои темы»';
        panel.querySelector('.lr-search').focus();
      }
      return;
    }
    if (action === 'remove') {
      changeTopic({ id }, false);
      renderResults(true);
      panel.querySelector('.lr-search').focus();
      return;
    }
    const topic = options().find(item => item.id === id);
    if (!topic) return;
    if (action === 'favorite') remember(topic);
    if (action === 'choose') changeTopic(topic, button.getAttribute('aria-pressed') !== 'true');
    renderResults(true);
    Array.from(panel.querySelectorAll('[data-lr="choose"]')).find(item => item.dataset.topic === id)?.focus({ preventScroll:true });
  }

  let watchingSettings = false;
  function watchSettings(){
    if (watchingSettings || !window.TeacherSettings) return;
    watchingSettings = true;
    let previous = includeUnsolved();
    TeacherSettings.onChange(() => {
      const next = includeUnsolved();
      if (next !== previous) { previous = next; refreshSettings(); }
    });
  }
  function refreshSettings(){
    if (active && !active.minimized && allowed(active.report)) { renderSelected(); renderRecent(); }
    window.dispatchEvent(new Event('lessonreportsettingschange'));
  }
  watchSettings();

  let settingsOwner, settingsReady;
  function settingsForReport(context){
    if (settingsReady && settingsOwner === context.owner) return settingsReady;
    settingsOwner = context.owner;
    settingsReady = Promise.all([
      loadModule('TeacherSettings', 'teacher-settings.js'), loadModule('CabinetCloud', 'cabinet-cloud.js')
    ]).then(async ([settings]) => {
      if (!allowed(context)) return;
      watchSettings();
      await settings.load({ owner:context.owner, reportOnly:true });
      return settings;
    }).catch(() => { settingsReady = null; });
    return settingsReady;
  }

  async function setIncludeUnsolved(value, context){
    try {
      const settings = await settingsForReport(context);
      if (!allowed(context)) return;
      await settings.set({ reportIncludeUnsolved:value });
    } catch (e) {
      if (active?.key === keyFor(context) && !active.minimized)
        panel.querySelector('.lr-status').textContent = 'Не удалось сохранить настройку на сервере.';
    }
  }
  function handleChange(event){
    if (!active || !allowed(active.report)) return;
    if (event.target.name === 'includeUnsolved'){
      setIncludeUnsolved(event.target.checked, active.report);
      return;
    }
    if (event.target.name === 'ratingScale') {
      const ratingScale = Number(event.target.value);
      updateReport(report => {
        const rating = report.rating ?? null;
        return { ...report, ratingScale, rating:rating > ratingScale ? null : rating, savedAt:null };
      });
      return;
    }
    if (event.target.name === 'rating') {
      const rating = Number(event.target.value) || null;
      const ratingScale = Number(event.target.form.elements.ratingScale.value);
      updateReport(report => ({ ...report, rating, ratingScale, savedAt:null }));
      return;
    }
    if (event.target.name === 'grade') active.grade = Number(event.target.value);
    else if (event.target.name === 'exam') active.exam = event.target.value;
    else return;
    active.showAll = false;
    renderResults();
  }

  function handleInput(event){
    if (!active || !allowed(active.report)) return;
    if (event.target.name === 'search') { active.query = event.target.value; active.showAll = false; renderResults(); }
    if (event.target.name === 'note') updateReport(report => ({ ...report, note:event.target.value, savedAt:null }));
    if (event.target.name === 'custom') active.customText = event.target.value;
  }

  function handleSubmit(event){
    event.preventDefault();
    if (!active || !allowed(active.report)) return;
    const form = event.target;
    const field = form.elements.custom;
    const action = event.submitter?.value || (document.activeElement === field ? 'custom' : 'save');
    if (action === 'custom') {
      const name = field.value.trim();
      if (!name) { field.focus(); return; }
      const topic = { id:'own:' + normalize(name), name, label:name };
      if (remember(topic)) {
        changeTopic(topic, true);
        field.value = active.customText = '';
        renderResults(true);
      }
    } else if (reportTopics(active.report).length || active.report.rating) {
      updateReport(report => ({ ...report, note:report.note.trim(), savedAt:Date.now() }));
    }
  }

  function mountHistory(box, student, owner){
    const prefixForStudent = scoped(owner) + 'report:' + student.id + ':';
    function render(){
      if (!allowed({ owner })) { box.replaceChildren(); return; }
      const reports = scan(prefixForStudent)
        .filter(report => report.bankTopics?.length || report.topics?.length || report.note?.trim() || report.rating)
        .sort((a, b) => b.startedAt - a.startedAt);
      const selectedKey = document.activeElement?.dataset.reportKey;
      const trigger = active?.trigger;
      const triggerKey = trigger && box.contains(trigger) ? trigger.dataset.reportKey : null;
      box.innerHTML = '<section class="memory lr-history" aria-label="Отчёты об уроках"><div class="mhead"><b>Отчёты об уроках</b></div>' +
        (reports.length ? reports.map(report => {
          const summary = reportTopics(report).map(topic => topic.label);
          if (report.rating) summary.push('Оценка ' + report.rating + '/' + report.ratingScale);
          return '<div class="lr-history-row"><div><time datetime="' +
            new Date(report.startedAt).toISOString() + '">' + esc(reportDate(report)) + '</time>' +
            (report.savedAt ? '' : '<span class="lr-draft">Черновик</span>') +
            (summary.length ? '<p>' + esc(summary.join(' · ')) + '</p>' : '') + '</div>' +
            '<button type="button" class="btn quiet small" data-report-key="' + esc(keyFor(report)) + '">' +
            (report.savedAt ? 'Открыть' : 'Продолжить') + '</button></div>';
        }).join('') :
          '<p class="hint">Отчётов пока нет.</p>') + '</section>';
      for (const button of box.querySelectorAll('[data-report-key]')) {
        if (button.dataset.reportKey === selectedKey) button.focus();
        if (button.dataset.reportKey === triggerKey) active.trigger = button;
      }
    }
    function onChange(event){
      if ((event.detail || event.key || '').startsWith(prefixForStudent)) render();
    }
    function onClick(event){
      const button = event.target.closest('[data-report-key]');
      if (!button || !button.dataset.reportKey.startsWith(prefixForStudent)) return;
      const report = read(button.dataset.reportKey);
      if (report) open(report, button);
    }
    box.addEventListener('click', onClick);
    window.addEventListener(changed, onChange);
    window.addEventListener('storage', onChange);
    window.addEventListener('lessonreportownerchange', render);
    window.addEventListener('lessonreportsettingschange', render);
    const taskKeys = new Set(Object.keys(localStorage)
      .filter(k => k.startsWith('lessonTask:' + owner + ':' + student.id + ':'))
      .map(k => k.slice(0, k.lastIndexOf(':') + 1)));
    for (const row of scan(scoped(owner) + 'lesson:' + student.id + ':')){
      if (row.endedAt && taskKeys.has(StudentMemory.lessonTaskPrefix(row)) && !read(keyFor(row))?.bankTopics)
        refreshBank(row);
    }
    render();
    return () => {
      box.removeEventListener('click', onClick);
      window.removeEventListener(changed, onChange);
      window.removeEventListener('storage', onChange);
      window.removeEventListener('lessonreportownerchange', render);
      window.removeEventListener('lessonreportsettingschange', render);
    };
  }

  function tasksChanged(key){
    if (active?.report.reportId && key?.startsWith(StudentMemory.lessonTaskPrefix(active.report))) refreshBank(active.report);
  }
  window.addEventListener('lessontaskchange', event => tasksChanged(event.detail));
  window.addEventListener('storage', event => {
    if (event.key === settingsKey && !watchingSettings) refreshSettings();
    if (!active || !allowed(active.report)) return;
    tasksChanged(event.key);
    if (event.key === active.key){
      const report = read(active.key);
      if (report){
        active.report = report;
        if (!active.minimized){
          panel.querySelector('[name="note"]').value = report.note;
          renderSelected();
          renderResults(true);
          renderMeta();
        }
      }
      return;
    }
    if (active.minimized) return;
    const { owner, studentId } = active.report;
    if (event.key === null || event.key.startsWith(scoped(owner) + 'report:' + studentId + ':')) renderRecent();
  });

  // На карточке занятия нужен последний сохранённый отчёт до его начала.
  function previousScheduled(owner, studentId, lesson, includeSessions=false){
    if (!allowed({owner}) || !studentId) return null;
    const start=scheduledTimes(lesson).startedAt;
    const row=recentReports({owner,studentId,lessonId:lesson.id,startedAt:start})[0];
    const report=row ? { ...row, topics:reportTopics(row) } : null;
    if(!includeSessions) return report;
    // Урок могли закончить с доски и отложить отчёт. Отсюда можно вернуться именно к нему.
    const cutoff=Math.min(start,Date.now());
    const session=scan(scoped(owner)+'lesson:'+studentId+':')
      .filter(row=>row.owner===owner && row.studentId===studentId && row.lessonId!==lesson.id &&
        row.endedAt && row.startedAt<cutoff && row.endedAt<=Date.now())
      .sort((a,b)=>b.startedAt-a.startedAt)[0];
    return session && session.startedAt>(report?.startedAt || 0)?session:report;
  }
  // Для сетки досок читаем историю аккаунта одним проходом, даже когда у ученика несколько досок.
  function savedByStudent(owner){
    const groups = new Map();
    if (!allowed({owner})) return groups;
    const rows = scan(scoped(owner) + 'report:').filter(row =>
      row.owner === owner && row.studentId && row.savedAt && Number.isFinite(row.startedAt) && row.startedAt <= Date.now()
    ).sort((a,b) => b.startedAt - a.startedAt || b.savedAt - a.savedAt);
    const seen = new Set();
    for (const row of rows){
      const key = JSON.stringify([row.studentId, row.lessonId || keyFor(row)]);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!groups.has(row.studentId)) groups.set(row.studentId, []);
      groups.get(row.studentId).push({ ...row, topics:reportTopics(row) });
    }
    return groups;
  }
  async function topicChoices(owner){
    if (!allowed({owner})) return [];
    const catalog = await loadTopics();
    if (!allowed({owner})) return [];
    const topics = [...scan(topicPrefix(owner)), ...Object.keys(catalog.school).flatMap(catalog.schoolTopics),
      ...catalog.exams.flatMap(exam => catalog.examTopics(exam.id))];
    return [...new Set(topics.map(topic => topic.label || topic.name).filter(Boolean))];
  }
  window.LessonReports = { savedByStudent, topicChoices, open, openScheduled, scheduledContext, scheduledTimes, previousScheduled, offer, mountHistory, accountChanged };
})();
