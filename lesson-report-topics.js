/* Темы для отчёта отделены от интерфейса, чтобы их можно было пополнять.
   Номера по утверждённым демоверсиям ФИПИ 2027. Темы сгруппированы
   по федеральным рабочим программам математики для 5–11 классов.
   https://fipi.ru/oge/demoversii-specifikacii-kodifikatory
   https://fipi.ru/ege/demoversii-specifikacii-kodifikatory
   https://edsoo.ru/rabochie-programmy/ */
(function(){
  'use strict';

  // Берём спецификации ФИПИ, поскольку каталог тренажёров содержит и
  // позиции августовского проекта ЕГЭ по профильной математике.
  const exams = [
    { id:'oge', name:'ОГЭ', count:25 },
    { id:'ege_base', name:'ЕГЭ · база', count:21 },
    { id:'ege_prof', name:'ЕГЭ · профиль', count:19 },
    { id:'rus_oge', name:'ОГЭ · русский язык', count:13 },
    { id:'rus_ege', name:'ЕГЭ · русский язык', count:27 },
    { id:'soc_oge', name:'ОГЭ · обществознание', count:20 },
    { id:'soc_ege', name:'ЕГЭ · обществознание', count:25 },
    { id:'eng_oge', name:'ОГЭ · английский (письм.)', count:35 },
    { id:'eng_oge_oral', name:'ОГЭ · английский (устн.)', count:3 },
    { id:'eng_ege', name:'ЕГЭ · английский (письм.)', count:38 },
    { id:'eng_ege_oral', name:'ЕГЭ · английский (устн.)', count:4 },
    { id:'phys_oge', name:'ОГЭ · физика', count:22 },
    { id:'phys_ege', name:'ЕГЭ · физика', count:26 },
    { id:'inf_oge', name:'ОГЭ · информатика', count:16 },
    { id:'inf_ege', name:'ЕГЭ · информатика', count:27 },
  ];

  const school = {
    5: [
      'Натуральные числа и числовой луч', 'Сложение и вычитание натуральных чисел',
      'Умножение и деление натуральных чисел', 'Деление с остатком', 'Порядок действий',
      'Обыкновенные дроби', 'Сложение и вычитание дробей с одинаковыми знаменателями',
      'Смешанные числа', 'Десятичные дроби', 'Округление чисел', 'Действия с десятичными дробями',
      'Текстовые задачи', 'Отрезки и углы', 'Периметр и площадь прямоугольника', 'Объём прямоугольного параллелепипеда',
    ],
    6: [
      'Делимость чисел', 'Простые и составные числа', 'НОД и НОК',
      'Основное свойство дроби и сокращение', 'Сложение и вычитание дробей с разными знаменателями',
      'Умножение и деление обыкновенных дробей', 'Отношения и пропорции', 'Проценты',
      'Масштаб', 'Положительные и отрицательные числа', 'Действия с рациональными числами',
      'Буквенные выражения и уравнения', 'Координатная плоскость', 'Окружность и круг',
      'Симметрия', 'Таблицы и диаграммы',
    ],
    7: [
      'Числовые и буквенные выражения', 'Линейные уравнения', 'Степень с натуральным показателем',
      'Одночлены и многочлены', 'Формулы сокращённого умножения', 'Разложение многочленов на множители',
      'Линейная функция и её график', 'Системы линейных уравнений', 'Признаки равенства треугольников',
      'Параллельные прямые', 'Сумма углов треугольника', 'Прямоугольные треугольники',
      'Геометрические построения', 'Описательная статистика', 'Случайные события и вероятность',
    ],
    8: [
      'Алгебраические дроби', 'Рациональные уравнения', 'Квадратные корни', 'Действительные числа',
      'Квадратные уравнения', 'Теорема Виета', 'Числовые неравенства', 'Линейные неравенства и системы',
      'Степень с целым показателем', 'Функции y = x² и y = k/x', 'Четырёхугольники',
      'Площади многоугольников', 'Теорема Пифагора', 'Подобие треугольников',
      'Вписанные и центральные углы', 'Касательная к окружности',
      'Множества', 'Вероятности случайных событий',
    ],
    9: [
      'Квадратичная функция и парабола', 'Квадратные и рациональные неравенства',
      'Уравнения и системы уравнений', 'Арифметическая прогрессия', 'Геометрическая прогрессия',
      'Векторы на плоскости', 'Метод координат', 'Теоремы синусов и косинусов',
      'Решение треугольников', 'Правильные многоугольники', 'Длина окружности и площадь круга',
      'Движения плоскости', 'Начала стереометрии', 'Комбинаторика', 'Случайные величины',
    ],
    10: [
      'Действительные числа и степени', 'Корень n-й степени', 'Иррациональные уравнения',
      'Радианная мера угла', 'Тригонометрические функции', 'Формулы тригонометрии',
      'Тригонометрические уравнения и неравенства', 'Показательная функция, уравнения и неравенства',
      'Логарифмы и логарифмическая функция', 'Логарифмические уравнения и неравенства',
      'Числовые последовательности и прогрессии', 'Сложные проценты', 'Производная и касательная',
      'Аксиомы стереометрии', 'Параллельность прямых и плоскостей',
      'Перпендикулярность прямых и плоскостей', 'Призма и пирамида', 'Сечения многогранников',
      'Комбинаторика и вероятность', 'Графы и деревья', 'Условная вероятность',
    ],
    11: [
      'Функции и их графики', 'Непрерывность и предел функции', 'Производная и касательная',
      'Исследование функций с помощью производной', 'Наибольшее и наименьшее значения функции',
      'Показательная функция, уравнения и неравенства', 'Логарифмы и логарифмическая функция',
      'Логарифмические уравнения и неравенства', 'Графики тригонометрических функций',
      'Тригонометрические неравенства', 'Иррациональные неравенства', 'Комплексные числа',
      'Первообразная и интеграл', 'Площадь криволинейной трапеции', 'Уравнения и неравенства с параметром',
      'Текстовые задачи', 'Векторы и координаты в пространстве', 'Углы и расстояния в пространстве',
      'Цилиндр, конус и сфера', 'Объёмы тел', 'Площади поверхностей',
      'Распределение случайной величины', 'Математическое ожидание и дисперсия',
    ],
  };

  function examTopics(id){
    const exam = exams.find(item => item.id === id);
    if (!exam) return [];
    return Array.from({ length:exam.count }, (_, index) => {
      const number = index + 1;
      return { id:'exam:' + id + ':' + number, exam:id, label:exam.name + ' №' + number, name:'№' + number };
    });
  }

  function schoolTopics(grade){
    return school[grade].map(name => ({ id:'math:school:' + grade + ':' + name, label:name, name }));
  }

  const catalogUrl = new URL('catalog-index.json', document.currentScript.src);
  let bankIndex;
  function bankPositions(keys){
    // На старых досках и у карточек русского языка иногда есть только ключ задания.
    if (!bankIndex) bankIndex = fetch(catalogUrl).then(async response => {
      if (!response.ok) throw Error('Не удалось загрузить каталог заданий');
      const index = new Map();
      function add(key, position){
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(position);
      }
      for (const [group, row] of Object.entries(await response.json())){
        const [page, number] = group.split('|');
        const exam = keys.examOf(page);
        for (const proto of row.protos){
          const position = { page, n:Number(number) || null, proto:proto.id };
          add('gen:' + page + ':' + proto.id, position);
          for (const id of proto.fipi || []) if (id) add(('fipi:' + exam + ':' + id).toLowerCase(), position);
        }
      }
      return index;
    }).catch(error => { bankIndex = null; throw error; });
    return bankIndex;
  }

  async function bankTopics(items, load){
    if (!items.length) return [];
    const [keys, spec] = await Promise.all([load('TaskKey', 'task-key.js'), load('ExamSpec', 'exam-spec.js')]);
    const result = new Map();
    async function positions(rawPage, rawN, mode){
      const page = keys.canonPage(rawPage);
      if (!page || !keys.examOf(page)) return [];
      const alias = /^(?:ege|egeb|oge|soc|soce|eng|phys|inf|rus|ruse)(\d+)$/.exec(rawPage);
      const n = Number(rawN || alias?.[1] || /^(\d+)\./.exec(mode)?.[1]);
      const slot = spec.find(page, n);
      if (!slot) return [];
      let exam = slot.exam, from, to;
      if (page === 'oge15_18'){
        from = n >= 15 && n <= 18 ? n : Number(/^(?:demo|random)(1[5-8])$/.exec(mode)?.[1]);
        if (mode === 'grid' || mode.startsWith('fipi18_')) from = 18;
        if (!from && mode) from = (await load('GEOM_KINDS', 'oge15_18-kinds.js')).byId[mode]?.n;
      } else if (page === 'oge1_5'){
        from = n >= 1 && n <= 5 ? n : Number(/_t([1-5])$/.exec(mode)?.[1]);
      } else {
        const label = /№(\d+)(?:[–-](\d+))?/.exec(slot.label);
        if (!label) return [];
        from = Number(label[1]); to = Number(label[2] || from);
        if (exam === 'eng_oge' && slot.part === 2) exam = 'eng_oge_oral';
      }
      if (!from) return [];
      return examTopics(exam).slice(from - 1, to || from);
    }
    for (const item of items){
      const [source, keyPage, keyMode] = item.key.split(':');
      const page = item.page || (source === 'gen' || source === 'recipe' ? keyPage : '');
      const proto = item.proto || item.recipe?.snap?.curMode || (source === 'gen' ? keyMode : '') || '';
      let topics = await positions(page, item.n, proto);
      if (!topics.length && (source === 'fipi' || source === 'gen' && keys.examOf(page))){
        const lookup = source === 'fipi' ? item.key.toLowerCase() : item.key;
        const matches = (await bankPositions(keys)).get(lookup) || [];
        const candidates = matches.filter(m => !page || keys.canonPage(page) === m.page);
        const groups = await Promise.all(candidates.map(m => positions(m.page, m.n, m.proto)));
        // Один и тот же идентификатор бывает в разных номерах. Без привязки к номеру не приписываем лишнего.
        if (groups.length && groups.every(g => g.map(t => t.id).join() === groups[0].map(t => t.id).join())) topics = groups[0];
      }
      for (const topic of topics){
        const old = result.get(topic.id);
        if (!old || item.solved) result.set(topic.id, { ...topic, solved:!!item.solved });
      }
    }
    return [...result.values()];
  }

  window.LessonReportTopics = { exams, school, examTopics, schoolTopics, bankTopics };
})();
