(function () {
  'use strict';

  const regions = [
    { id: 'moscow', label: 'Москва', base: { 2026: 826980, 2027: 874500 },
      source: 'https://www.nalog.gov.ru/rn77/taxation/taxes/patent/' },
    { id: 'moscow-region', label: 'Московская область', base: { 2026: 1482772, 2027: 1662964 },
      source: { 2026: 'https://www.nalog.gov.ru/rn50/taxation/taxes/patent/', 2027: 'https://mosreg.ru/download/document/1378113' } },
    { id: 'tula', label: 'Тульская область', base: { 2026: 230600, 2027: 305545 },
      source: { 2026: 'https://www.nalog.gov.ru/rn71/taxation/taxes/patent/16586031/', 2027: 'https://www.nalog.gov.ru/rn71/taxation/taxes/patent/16680330/' } },
    { id: 'rostov', label: 'Ростовская область · Ростов-на-Дону', base: { 2026: 1285000, 2027: 1702625 },
      source: 'https://www.nalog.gov.ru/rn61/about_fts/docs/4293425/' },
    { id: 'petersburg', label: 'Санкт-Петербург', base: { 2026: 1127700, 2027: 1364750 },
      source: { 2026: 'https://www.nalog.gov.ru/rn78/taxation/taxes/patent/', 2027: 'https://www.nalog.gov.ru/rn78/about_fts/docs/16681735/' } },
    { id: 'leningrad', label: 'Ленинградская область · Гатчина', base: { 2026: 831233, 2027: 1709250 },
      source: { 2026: 'https://www.nalog.gov.ru/rn47/about_fts/docs/4293325/', 2027: 'https://publication.pravo.gov.ru/document/4700202612010005' } },
    { id: 'kazan', label: 'Казань · Татарстан', base: { 2026: 1253000, 2027: 1325000 },
      source: 'https://www.nalog.gov.ru/rn16/taxation/taxes/patent/16594959/' },
    { id: 'chelny', label: 'Татарстан · Набережные Челны', base: { 2026: 1190350, 2027: 1258750 },
      source: 'https://www.nalog.gov.ru/rn16/taxation/taxes/patent/16594959/' },
  ];
  const years = [2027, 2026];
  const teachingWeeks = 44;
  const groupRatio = 0.65;

  function income(region, year, slots) {
    const base = region.base[year];
    const places = slots.reduce((sum, slot) => sum + slot.people.length, 0);
    const groupPlaces = slots.filter(slot => slot.format === 'pair' || slot.format === 'group')
      .reduce((sum, slot) => sum + slot.people.length, 0);
    const individualPlaces = places - groupPlaces;
    const individualRate = Math.round(base / (teachingWeeks * (individualPlaces + groupRatio * groupPlaces)));
    const groupRate = Math.round(individualRate * groupRatio);
    const weekly = individualPlaces * individualRate + groupPlaces * groupRate;
    return {
      id: region.id, year, base, places, teachingWeeks, individualRate, groupRate, weekly,
      lessons: slots.length, days: new Set(slots.map(slot => slot.weekday)).size,
      patent: Math.round(base * 6 / 100),
      monthly: Math.round(base / 12),
      source: typeof region.source === 'string' ? region.source : region.source[year],
    };
  }

  function createBoards(date) {
    const stamp = date.getTime();
    function text(id, content, x, y, fontSize) {
      return { id, type: 'text', points: [{ x, y }], content, color: '--pencil', fontSize, bold: false, italic: false, underline: false, strike: false, bg: null, locked: false };
    }
    function board(id, name, lines) {
      const x = 100 * 76 * 24 + 120;
      const y = 100 * 54 * 24 + 100;
      // В деморежиме оставляем слева место для инструментов, справа — для конца строки.
      const narrow = window.innerWidth < 660;
      const width = Math.max(360, ...lines.map((line, i) => line.length * (i ? 18 : 23)));
      const zoom = narrow ? Math.min(0.8, (window.innerWidth - 116) / width) : 0.8;
      const cx = narrow ? x + width / 2 - 30 / zoom : x + 250;
      return { id, name, folderId: null, createdAt: stamp, updatedAt: stamp, cellSize: 24, sheetCols: 76, sheetRows: 54, pageOrder: 'h', view: { x, y, cx, cy: y + 145, zoom }, objects: lines.map((line, i) => text(id + '-text-' + i, line, x, y + i * 70, i ? 30 : 38)) };
    }
    function deck(id, name, lines) {
      return { id, name, kind: 'deck', folderId: null, createdAt: stamp, updatedAt: stamp, cellSize: 24, sheetCols: 76, sheetRows: 54, pageOrder: 'h', objects: [
        { id: id + '-deck', type: 'deck', points: [{ x: -10000000, y: -10000000 }], slides: [{ id: id + '-slide-1', slot: 0, w: 40, h: 22, bg: { k: 'grid' } }] },
        ...lines.map((line, i) => {
          const object = text(id + '-text-' + i, line, 90, 90 + i * 75, i ? 30 : 38);
          // Ответ открывается следующим шагом в режиме урока.
          if (i === lines.length - 1) object.step = 1;
          return object;
        })
      ] };
    }
    return [
      board('demo-board-equations', 'Линейные уравнения', ['Решаем уравнения', '3x + 5 = 20', '3x = 15', 'x = 5']),
      board('demo-board-fractions', 'Дроби', ['Складываем десятичные дроби', '0,25 + 0,50 = 0,75', 'Попробуйте: 0,2 + 0,3']),
      board('demo-board-geometry', 'Площадь прямоугольника', ['Площадь прямоугольника', 'a = 6 см, b = 4 см', 'S = 6 · 4 = 24 см²']),
      deck('demo-deck-percent', 'Проценты', ['Проценты', 'Найдите 10% от 80.', '80 · 0,1 = 8']),
      deck('demo-deck-negative', 'Числа со знаком', ['Числа со знаком', '−3 + 7 = 4', 'Вычислите 5 − 9.', '5 − 9 = −4'])
    ];
  }

  function exampleWork(id, topic, variant, createdAt) {
    const examples = [
      ['Линейные уравнения', 'hw', 'oge9', `3x + 5 = ${20 + 3 * variant}`, 5 + variant],
      ['Дроби', 'hw', 'oge6', `0,25 + ${variant + 1},5`, variant + 1.75],
      ['Площадь прямоугольника', 'sr', 'oge6', `Найдите площадь прямоугольника со сторонами 6 см и ${4 + variant} см.`, 6 * (4 + variant)],
      ['Проценты', 'sr', 'oge6', `Найдите 10% от ${80 + 10 * variant}.`, 8 + variant],
      ['Числа со знаком', 'hw', 'oge6', `Вычислите 5 − ${9 + variant}.`, -4 - variant],
    ];
    const [title, kind, tid, prompt, answer] = examples[topic];
    return {
      id, title, kind, settings: {}, closed: false, work_attempts: [],
      created_at: createdAt, updated_at: createdAt,
      work_variants: [{ id: id + '-variant', num: 1, code: id.toUpperCase(), blocks: [
        { id: id + '-task', type: 'card', mode: 'exam', name: title, tid, generatedCard: 1,
          exact: { curTask: { prompt, correctValue: answer } },
          task: { kind: 'fields', fields: [{ value: String(answer) }] } },
      ] }],
    };
  }

  function createScenario(id, year, date) {
    const regionIndex = regions.findIndex(item => item.id === id);
    if (regionIndex < 0 || !years.includes(year)) return null;
    const region = regions[regionIndex];
    const variant = regionIndex + (year === years[0] ? 0 : regions.length);
    const prefix = 'demo-' + id + '-' + year;
    const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const todayOffset = (date.getDay() + 6) % 7;
    monday.setDate(monday.getDate() - todayOffset);
    function day(offset) {
      const d = new Date(monday);
      d.setDate(d.getDate() + offset);
      return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    }

    // Меняем рабочую нагрузку вслед за ориентиром по выручке. Ставки ниже
    // учитывают число оплачиваемых мест в индивидуальных и групповых занятиях.
    const count = Math.max(5, Math.round(region.base[year] / teachingWeeks / 2150));
    const days = count <= 6 ? [1, 3, 5] : count <= 12 ? [1, 2, 4, 5] : [1, 2, 3, 4, 5];
    const templateId = prefix + '-template';
    const createdAt = monday.toISOString();
    const names = ['Аня', 'Миша', 'Соня', 'Лев', 'Вера', 'Илья', 'Катя', 'Тимур', 'Маша', 'Денис'];
    const students = Array.from({ length: Math.min(names.length, count - 1) }, (_, index) => ({
      id: prefix + '-student-' + index, name: names[(index + variant) % names.length],
    }));
    const student = index => students[index % students.length].id;
    const groups = [
      { id: prefix + '-pair', name: 'Пара · Дроби', format: 'pair', members: [student(1), student(2)] },
      { id: prefix + '-group', name: 'Группа · Геометрия', format: 'group', members: [student(0), student(1), student(3)] },
    ].map(group => ({ ...group, dur_min: 60, note: '', created_at: createdAt }));
    const topics = [
      ['Уравнения', 'demo-board-equations'],
      ['Дроби', 'demo-board-fractions'],
      ['Площадь', 'demo-board-geometry'],
      ['Проценты', 'demo-deck-percent'],
      ['Числа со знаком', 'demo-deck-negative'],
    ];
    const slots = [];
    function addSlot(weekday, start, format, topic, members, groupId = null) {
      const id = prefix + '-slot-' + slots.length;
      const [title, boardId] = topics[topic];
      slots.push({
        id, template_id: templateId, weekday, start_min: start, dur_min: 60,
        format, title, note: '', is_event: false, group_id: groupId, board_id: boardId, pos: slots.length,
        people: members.map((studentId, pos) => ({
          id: id + '-' + pos, slot_id: id, student_id: studentId, guest_name: null, pos,
        })),
      });
    }
    const start = 15 * 60 + variant * 5;
    const lastDay = days[days.length - 1];
    addSlot(days[0], start, 'single', 0, [student(0)]);
    addSlot(days[1], start, 'pair', 1, groups[0].members, groups[0].id);
    addSlot(days[2], start + (days[2] === lastDay ? 120 : 0), 'group', 2, groups[1].members, groups[1].id);
    addSlot(lastDay, start, 'semi', 3, [student(0)]);
    addSlot(lastDay, start + 30, 'semi', 4, [student(2)]);
    if (days.length > 3) addSlot(days[3], start + (days[3] === lastDay ? 210 : 0), 'single', 3, [student(4)]);
    const shifts = days.map(weekday => Math.max(start - 90,
      ...slots.filter(slot => slot.weekday === weekday).map(slot => slot.start_min)) + 90);
    for (let index = slots.length; index < count; index++) {
      const dayIndex = (index + variant) % days.length;
      const topic = (index + variant) % topics.length;
      const group = topic === 1 ? groups[0] : topic === 2 ? groups[1] : null;
      addSlot(days[dayIndex], shifts[dayIndex], group?.format || 'single', topic,
        group?.members || [student(index)], group?.id);
      shifts[dayIndex] += 90;
    }
    slots.sort((a, b) => a.weekday - b.weekday || a.start_min - b.start_min);
    const lessons = [-1, 0, 1, 2].flatMap(week => slots.map(slot => {
      const offset = week * 7 + slot.weekday - 1;
      const id = slot.id + '-week-' + week;
      const { template_id, weekday, pos, people, ...fields } = slot;
      return {
        ...fields, id, day: day(offset), from_slot: slot.id,
        people: people.map(({ student_id, guest_name, pos }) => ({
          id: id + '-' + pos, lesson_id: id, student_id, guest_name, pos,
          status: offset < todayOffset ? 'done' : 'plan',
        })),
      };
    }));
    const templates = [{
      id: templateId, name: 'Рабочая неделя · ' + region.label + ' · ' + year,
      is_active: true, pos: 0, created_at: createdAt, slots,
    }];
    const workTopics = [0, 3, 1, 2, 4];
    const workCount = Math.min(5, Math.ceil(count / 4));
    const works = Array.from({ length: workCount }, (_, index) =>
      exampleWork(prefix + '-work-' + index, workTopics[(index + variant) % workTopics.length], variant, createdAt));
    return { students, lessons, templates, groups, works, income: income(region, year, slots) };
  }

  window.MathhDemoContent = { createBoards, createScenario, regions, years };
}());
