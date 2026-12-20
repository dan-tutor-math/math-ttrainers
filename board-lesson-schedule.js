/* Расписание для карточек досок. Используем тот же вход, что у самих досок. */
(() => {
  const minute = 60000;
  const list = document.getElementById('screenList');
  let owner = null, day = '', request = 0, refreshAt = 0, timer;
  let lessons = [], marks = new Map(), signature = '[]';

  function teacherId() {
    const role = window.mathhRole?.();
    return role === 'teacher' || role === 'owner' ? window.CURRENT_USER?.id : null;
  }

  // Дату и время кабинет показывает по местным часам преподавателя.
  function dayKey(date, offset = 0) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }

  async function load(id, now, client = window.SB) {
    const result = [];
    // Соседние даты нужны для подсветки через полночь. Берём лишь время и привязки.
    for (let from = 0; ; from += 250) {
      const { data, error } = await client.from('lesson_students')
        .select('id,lessons!inner(day,start_min,dur_min,board_id),students(boards)')
        .eq('owner', id).in('status', ['plan', 'done']).eq('lessons.is_event', false)
        .gte('lessons.day', dayKey(now, -1)).lte('lessons.day', dayKey(now, 1))
        .order('id').range(from, from + 249);
      if (error) throw error;
      for (const row of data) {
        const lesson = row.lessons;
        const board = lesson.board_id || row.students?.boards?.[0];
        if (!board || lesson.start_min == null) continue;
        const [year, month, date] = lesson.day.split('-').map(Number);
        const start = new Date(year, month - 1, date, 0, lesson.start_min).getTime();
        result.push({ board, start, end: start + lesson.dur_min * minute, day: lesson.day });
      }
      if (data.length < 250) return result;
    }
  }

  function earlierLesson(a, b) {
    if (!a || !b) return a || b;
    if (a.rank !== b.rank) return a.rank < b.rank ? a : b;
    return a.start <= b.start ? a : b;
  }

  function marksFor(lessons, now) {
    const next = new Map();
    const today = dayKey(new Date(now));
    for (const lesson of lessons) {
      const current = lesson.start <= now && now < lesson.end;
      const soon = now < lesson.start && now >= lesson.start - 60 * minute;
      if (lesson.day !== today && !current && !soon) continue;
      const rank = current ? 0 : now < lesson.start ? 1 : 2;
      const highlight = current ? 'now' : soon ? 'soon' : '';
      // Одна доска может быть нужна дважды за день. Текущий урок важнее следующего.
      next.set(lesson.board, earlierLesson(next.get(lesson.board), { start: lesson.start, rank, highlight }));
    }
    return next;
  }

  function markBoard(board, map) {
    return earlierLesson(map.get(board.cloudBoardId), map.get(board.id));
  }

  function compare(a, b, mark) {
    const x = mark(a), y = mark(b);
    if (x && y) return x.rank - y.rank || x.start - y.start;
    if (x || y) return x ? -1 : 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  }

  function updateMarks(now) {
    const next = marksFor(lessons, now);
    const key = JSON.stringify([...next]);
    if (key === signature) return;
    signature = key;
    marks = next;
    // При выходе очищаем и скрытый список: следующий вход может открыть тот же DOM.
    if (window.__boardsBooted && (!lessons.length || list.style.display !== 'none')) renderList();
  }

  async function tick(force = false, picker = false) {
    clearTimeout(timer);
    const id = teacherId();
    const now = new Date(), today = dayKey(now);
    if (id !== owner) {
      owner = id;
      ++request;
      lessons = [];
      refreshAt = 0;
      updateMarks(+now);
    }
    if (!owner || document.hidden || !picker && list.style.display === 'none') return;
    updateMarks(+now);
    timer = setTimeout(tick, minute - (+now % minute));
    if (!force && day === today && +now < refreshAt) return;
    const seq = ++request;
    day = today;
    refreshAt = +now + 5 * minute;
    try {
      const rows = await load(id, now);
      if (seq !== request || id !== teacherId()) return;
      lessons = rows;
      updateMarks(Date.now());
    } catch (e) {
      // При временном сбое оставляем последнее расписание этого преподавателя.
      if (seq === request) refreshAt = 0;
    }
  }

  window.BoardLessonSchedule = {
    // В чате список открывается и поверх уже выбранной доски редактора.
    refreshForPicker() { return tick(true, true); },
    mark(board) { return markBoard(board, marks); },
    compare,
    // В «Работах» читаем те же привязки через сессию этой страницы.
    async pickerBoards(boards, id, client) {
      const now = new Date();
      const rows = await load(id, now, client).catch(() => []);
      const map = marksFor(rows, Date.now());
      const marked = boards.map(board => ({ ...board, lesson: markBoard(board, map) }));
      return marked.sort((a, b) => compare(a, b, board => board.lesson));
    }
  };
  if (!list) return;
  // Запрос к базе запускается после завершения обработчика входа Supabase.
  window.SB?.auth?.onAuthStateChange(() => { setTimeout(tick, 0); });
  function studentBoardChanged(){
    if (!teacherId()) return;
    // Плашка сессии предлагает ученика из своего списка при открытии этой же доски.
    window.StudentMemory?.listStudents().catch(() => {});
    tick(true);
  }
  window.addEventListener('mathh:student-board-change', studentBoardChanged);
  window.addEventListener('storage', e => {
    if (e.key === 'mathh:student-board-change') studentBoardChanged();
    else if (owner && e.key === 'cabinet:schedule:cache:' + owner) tick(true);
  });
  document.addEventListener('visibilitychange', () => tick(!document.hidden));
  window.addEventListener('pageshow', () => tick());
  window.addEventListener('focus', () => tick());
  window.addEventListener('online', () => tick(true));
  new MutationObserver(() => tick()).observe(list, { attributes: true, attributeFilter: ['style'] });
  tick();
})();
