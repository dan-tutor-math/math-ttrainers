/* Адаптеры существующего кабинета работают с данными живой вкладки. */
(() => {
  'use strict';
  const demo = window.MathhDemo;
  if (!demo?.active) return;

  const state = demo.state;
  const copy = value => structuredClone(value);
  const updatedAt = () => new Date().toISOString();
  const id = () => crypto.randomUUID();
  const localUser = {
    id: 'mathh-demo-teacher',
    email: 'Пробный преподаватель',
    app_metadata: { mathh_role: 'teacher' },
    user_metadata: { has_password: true },
  };

  function find(rows, key) {
    const row = rows.find(item => item.id === key);
    if (!row) throw new Error('В демо эта запись уже удалена.');
    return row;
  }

  function remove(rows, key) {
    const index = rows.findIndex(item => item.id === key);
    if (index >= 0) rows.splice(index, 1);
  }

  function replace(row, fields) {
    Object.assign(row, copy(fields), { updated_at: updatedAt() });
    return copy(row);
  }

  async function changeSettings(_owner, change) {
    state.settings = change(copy(state.settings));
    return copy(state.settings);
  }

  if (window.CabinetCloud) Object.assign(window.CabinetCloud, {
    client: () => null,
    currentUser: async () => copy(localUser),
    signOut: async () => demo.end(),
    listStudents: async () => copy(state.students),
    getStudent: async key => copy(find(state.students, key)),
    addStudent: async fields => {
      const row = { id: id(), boards: [], created_at: updatedAt(), ...copy(fields) };
      state.students.push(row);
      return copy(row);
    },
    updateStudent: async (key, fields) => replace(find(state.students, key), fields),
    setArchived: async (key, archived) => replace(find(state.students, key), { archived_at: archived ? updatedAt() : null }),
    listBoards: async () => state.db.boards.filter(b => !b.trashedAt && b.kind !== 'deck').map(b => ({ id: b.id, title: b.name })),
    getSettings: async () => copy(state.settings),
    changeSettings,
    saveSettings: fields => changeSettings(localUser.id, settings => ({ ...settings, ...fields })),
  });

  function demoAttempt(attempt, secret) {
    const row = state.works.flatMap(work => work.work_attempts)
      .find(item => item.id === attempt && item.secret === secret);
    if (!row) throw Object.assign(new Error('Попытка уже удалена.'), { code: 'attempt_not_found' });
    return row;
  }

  if (window.WorksCloud) Object.assign(window.WorksCloud, {
    client: () => null,
    currentUser: async () => copy(localUser),
    signOut: async () => demo.end(),
    listWorks: async () => copy(state.works),
    getWork: async key => copy(find(state.works, key)),
    saveWork: async fields => {
      const row = state.works.find(work => work.id === (fields.id || fields.creationId));
      const key = row?.id || fields.creationId || id();
      const work = row || { id: key, created_at: updatedAt(), closed: false, work_attempts: [] };
      work.title = fields.title;
      work.kind = fields.kind;
      work.settings = copy(fields.settings);
      work.updated_at = updatedAt();
      work.work_variants = fields.variants.map(item => ({
        ...copy(item), id: item.id || id(), code: item.code || ('demo-' + id()).toUpperCase(),
      }));
      if (!row) state.works.push(work);
      return { id: key, variants: copy(work.work_variants) };
    },
    deleteWork: async key => remove(state.works, key),
    results: async key => copy(find(state.works, key).work_attempts),
    deleteAttempt: async key => state.works.forEach(work => remove(work.work_attempts, key)),
    setClosed: async (key, closed) => replace(find(state.works, key), { closed }),
    uploadImage: blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    }),
    linkFor: code => 'work.html?demo=1&c=' + encodeURIComponent(code),
    open: async code => {
      const work = state.works.find(row => row.work_variants.some(variant => variant.code === code));
      return work ? copy({ work, variant: work.work_variants.find(item => item.code === code), closed: work.closed }) : null;
    },
    start: async (code, name) => {
      const work = state.works.find(row => row.work_variants.some(variant => variant.code === code));
      if (!work || work.closed) throw new Error('Приём работы закрыт.');
      const secret = id();
      const entry = {
        id: id(),
        secret,
        student_name: name,
        started_at: updatedAt(),
        variant_id: work.work_variants.find(variant => variant.code === code).id,
        work_answers: [],
      };
      work.work_attempts.push(entry);
      return { attempt: entry.id, secret, name, started_at: entry.started_at };
    },
    resume: async (attempt, secret) => {
      const entry = demoAttempt(attempt, secret);
      return copy({ ...entry, name: entry.student_name, answers: entry.work_answers });
    },
    save: async (attempt, secret, answer, activeMs) => {
      const entry = demoAttempt(attempt, secret);
      if (entry.finished_at) return;
      const i = entry.work_answers.findIndex(item => item.task_id === answer.task_id);
      const data = { ...copy(answer), updated_at: updatedAt() };
      if (i < 0) entry.work_answers.push(data);
      else entry.work_answers[i] = data;
      entry.active_ms = activeMs;
      entry.last_seen_at = updatedAt();
    },
    finish: async (attempt, secret, activeMs) => replace(demoAttempt(attempt, secret), {
      finished_at: updatedAt(), active_ms: activeMs,
    }),
  });

  if (window.Payments) {
    const payments = window.Payments;
    const standardRate = payments.rateOn;
    const rates = ids => ids.map(student_id => ({
      student_id, valid_from: '2000-01-01', price: state.income.individualRate,
      group_price: state.income.groupRate, demo: true,
    }));
    const currentModes = () => state.students.map(({ id }) => ({ id, pay_mode: 'lesson' }));
    Object.assign(payments, {
      rateOn(rows, day, format) {
        return standardRate(rows, day, format === 'semi' && rows?.some(row => row.demo) ? 'single' : format);
      },
      weekInfo: async ids => ({
        modes: Object.fromEntries(ids.map(key => [key, 'lesson'])),
        rates: Object.fromEntries(rates(ids).map(row => [row.student_id, [row]])),
        linked: {},
      }),
      listRates: async key => rates([key]),
      listDayTotals: async () => [],
      loadAll: async () => ({
        rates: rates(state.students.map(item => item.id)),
        payments: [],
        people: copy(state.lessons.flatMap(item => item.people)),
        lessons: copy(state.lessons),
        modes: currentModes(),
      }),
      loadStudent: async student => ({
        student: { ...student, pay_mode: 'lesson' },
        rates: rates([student.id]),
        payments: [],
        parts: (await window.ScheduleCloud.listForStudent(student.id)).map(l => ({ p: l.my, l })),
      }),
    });
  }

  if (!window.ScheduleCloud) return;
  for (const lesson of state.lessons) {
    lesson.people.forEach(person => { person.id ||= id(); });
  }

  function personOf(personId) {
    return find(state.lessons.flatMap(lesson => lesson.people), personId);
  }

  function addPeople(lesson, people, fromPos = lesson.people.length) {
    const rows = people.map((person, index) => ({
      status: 'plan',
      ...copy(person),
      id: id(),
      lesson_id: lesson.id,
      pos: fromPos + index,
    }));
    lesson.people.push(...rows);
    return copy(rows);
  }

  async function addLesson(fields, people = []) {
    const slot = state.templates.flatMap(template => template.slots).find(item => item.id === fields.from_slot);
    const lesson = { id: id(), updated_at: updatedAt(), board_id: slot?.board_id || null, ...copy(fields), people: [] };
    addPeople(lesson, people);
    state.lessons.push(lesson);
    return copy(lesson);
  }

  Object.assign(window.ScheduleCloud, {
    listRange: async (from, to) => copy(state.lessons.filter(row => row.day >= from && row.day <= to)),
    listForStudent: async studentId => copy(state.lessons.flatMap(lesson => {
      const my = lesson.people.find(person => person.student_id === studentId);
      return my ? [{ ...lesson, people: [my], my }] : [];
    })),
    addLesson,
    addLessons: async list => Promise.all(list.map(({ f, people }) => addLesson(f, people))),
    updateLesson: async (key, fields) => replace(find(state.lessons, key), fields),
    deleteLesson: async key => remove(state.lessons, key),
    deleteLessons: async keys => keys.forEach(key => remove(state.lessons, key)),
    addPeople: async (key, people, position) => addPeople(find(state.lessons, key), people, position),
    setStatus: async (key, status) => replace(personOf(key), { status }),
    setPart: async (key, fields) => replace(personOf(key), fields),
    removePerson: async key => state.lessons.forEach(lesson => remove(lesson.people, key)),
    listGroups: async () => copy(state.groups),
    listTemplates: async () => copy(state.templates),
  });
})();
