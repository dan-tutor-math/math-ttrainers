/* Собственные задания на данные, графики, соответствия и логические условия. */
(function () {
  'use strict';
  const { register } = window.EGE_BASE_GENERATORS;
  const R = String.raw,
    M = (s) => `$${s}$`,
    L = (s) => `$$${s}$$`;
  const fmt = (n) => String(Math.round(n * 1e8) / 1e8).replace('.', ',');
  const T = (n) => fmt(n).replace(',', '{,}');
  const choose = (r, a) => a[r(0, a.length - 1)],
    sum = (a) => a.reduce((x, y) => x + y, 0);
  const range = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start);
  function shuffle(r, a) {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = r(0, i);
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  function bind(n, items) {
    for (const [id, build] of Object.entries(items)) register(n, id, build);
  }
  function task(model, values, text, answer, steps, extra = {}) {
    return {
      args: { model, values },
      text,
      answer: typeof answer === 'number' ? fmt(answer) : answer,
      steps,
      ...extra,
    };
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function table(rows) {
    return (
      '<div class="ege-tbl"><table class="ege-table">' +
      rows
        .map(
          (row, i) => '<tr>' + row.map((cell) => `<${i ? 'td' : 'th'}>${cell}</${i ? 'td' : 'th'}>`).join('') + '</tr>',
        )
        .join('') +
      '</table></div>'
    );
  }
  const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е'];
  function match(leftHeading, left, rightHeading, right) {
    return `<div class="ege-match"><div><div class="ege-match-h">${leftHeading}</div>${left.map((x, i) => `<div>${letters[i]}) ${x}</div>`).join('')}</div><div><div class="ege-match-h">${rightHeading}</div>${right.map((x, i) => `<div>${i + 1}) ${x}</div>`).join('')}</div></div>`;
  }
  const tail = 'В ответе запишите номера под буквами подряд.';
  function matching(r, model, correctPairs, title, leftHead, rightHead, extra = {}) {
    const pairs = shuffle(r, correctPairs),
      options = shuffle(
        r,
        pairs.map((_, i) => i),
      ),
      answer = pairs.map((_, i) => options.indexOf(i) + 1).join('');
    const text =
      title +
      match(
        leftHead,
        pairs.map((p) => p[0]),
        rightHead,
        options.map((i) => pairs[i][1]),
      ) +
      `<p>${tail}</p>`;
    const steps = pairs.map(
      (p, i) =>
        `${letters[i]}) ${p[2] || p[0] + ' соответствует ' + p[1]}. Значит, ${letters[i]} → ${options.indexOf(i) + 1}.`,
    );
    const data = pairs.map((p) => [
      p[0].includes('<svg') ? null : p[0],
      p[1].includes('<svg') ? null : p[1],
      p[3] || null,
    ]);
    return task(model, [data, options], text, answer, steps, { seq: true, ...extra });
  }
  const measureChoices = {
    time: [
      [
        ['время одного моргания', '0,2 с'],
        ['длительность вспышки фотоаппарата', '0,01 с'],
        ['время щелчка пальцами', '0,1 с'],
      ],
      [
        ['длительность школьной перемены', '10 мин'],
        ['средняя продолжительность песни', '4 мин'],
        ['время чистки зубов', '2 мин'],
      ],
      [
        ['время ночного сна взрослого', '8 ч'],
        ['продолжительность школьного дня', '6 ч'],
        ['средняя продолжительность кинофильма', '100 мин'],
      ],
      [
        ['продолжительность четырёх сезонов года', '365 суток'],
        ['продолжительность весны', '92 суток'],
        ['срок учёбы в начальной школе', '4 года'],
      ],
    ],
    length: [
      [
        ['толщина листа бумаги', '0,1 мм'],
        ['диаметр тонкого волоса', '0,07 мм'],
        ['толщина полиэтиленового пакета', '0,03 мм'],
      ],
      [
        ['длина письменной ручки', '14 см'],
        ['длина обычной линейки', '30 см'],
        ['длина ладони взрослого', '18 см'],
      ],
      [
        ['высота пятиэтажного дома', '15 м'],
        ['длина баскетбольной площадки', '28 м'],
        ['длина пассажирского вагона', '24 м'],
      ],
      [
        ['приближённое расстояние от Москвы до Санкт-Петербурга', '635 км'],
        ['длина реки Волги по порядку величины', '3500 км'],
        ['расстояние от Земли до Луны по порядку величины', '380 000 км'],
      ],
    ],
    mass: [
      [
        ['масса одной песчинки', '0,5 мг'],
        ['масса крупной кристаллической крупинки соли', '1 мг'],
        ['масса маленького семени мака', '0,2 мг'],
      ],
      [
        ['масса куриного яйца', '60 г'],
        ['масса одной конфеты', '15 г'],
        ['масса столовой ложки воды', '15 г'],
      ],
      [
        ['масса школьного рюкзака с книгами', '5 кг'],
        ['масса взрослой кошки', '4 кг'],
        ['масса чемодана с вещами', '18 кг'],
      ],
      [
        ['масса взрослого слона', '4 т'],
        ['масса легкового автомобиля', '1,5 т'],
        ['масса порожнего автобуса', '10 т'],
      ],
    ],
    volume: [
      [
        ['объём капли воды', '0,05 мл'],
        ['объём одной слезы', '0,03 мл'],
        ['объём маленькой капли масла', '0,02 мл'],
      ],
      [
        ['объём чашки для чая', '250 мл'],
        ['вместимость бутылки воды', '500 мл'],
        ['вместимость небольшого стакана', '200 мл'],
      ],
      [
        ['объём бытового ведра', '10 л'],
        ['объём канистры для воды', '20 л'],
        ['вместимость большой кастрюли', '8 л'],
      ],
      [
        ['объём воды в плавательном бассейне', '400 куб. м'],
        ['объём воды в пожарной цистерне', '5 куб. м'],
        ['объём воды в озере по порядку величины', '1 000 000 куб. м'],
      ],
    ],
    area: [
      [
        ['площадь сечения волоса', '0,004 кв. мм'],
        ['площадь маленькой кнопки на часах', '4 кв. мм'],
        ['площадь крошечной крупинки соли', '1 кв. мм'],
      ],
      [
        ['площадь страницы небольшого блокнота', '150 кв. см'],
        ['площадь банковской карты', '46 кв. см'],
        ['площадь почтовой открытки', '100 кв. см'],
      ],
      [
        ['площадь школьного класса', '50 кв. м'],
        ['площадь однокомнатной квартиры', '36 кв. м'],
        ['площадь обычной кухни', '10 кв. м'],
      ],
      [
        ['площадь футбольного поля', '7100 кв. м'],
        ['площадь сельского поля', '12 га'],
        ['площадь небольшого городского парка', '5 га'],
      ],
    ],
  };
  function measures(r, kind) {
    const pairs = measureChoices[kind].map((items) => choose(r, items));
    return matching(
      r,
      'measures',
      pairs,
      'Установите соответствие между величинами и их возможными значениями.',
      'Величины',
      'Значения',
    );
  }
  bind(2, {
    'measures--0a37a59eed': (r) => measures(r, 'time'),
    'measures--d28a889ae1': (r) => measures(r, 'length'),
    'measures--087535ebd7': (r) => measures(r, 'mass'),
    'measures--2448290f87': (r) => measures(r, 'volume'),
    'measures--649d86ca71': (r) => measures(r, 'area'),
    'measures--4411dd8edd': (r) =>
      matching(
        r,
        'measures',
        shuffle(r, Object.keys(measureChoices))
          .slice(0, 4)
          .map((kind) => choose(r, choose(r, measureChoices[kind]))),
        'Для каждой величины укажите возможное значение.',
        'Величины',
        'Значения',
      ),
  });

  // Координаты вычисляются из тех же данных, по которым проверяется ответ.
  // Тёмная и светлая бумага наследуются от штатного контейнера ege-fig.
  function plot(labels, values, options = {}) {
    const { xLabel = '', yLabel = '', bars = false, step = 1 } = options;
    const width = 540,
      height = 326,
      left = 67,
      right = 18,
      top = 32,
      bottom = 60;
    const min = Math.floor(Math.min(...values, bars ? 0 : Infinity) / step) * step;
    let max = Math.ceil(Math.max(...values, bars ? 0 : -Infinity) / step) * step;
    if (min === max) max += step;
    const dx = (width - left - right) / (bars ? values.length : Math.max(values.length - 1, 1));
    const x = (i) => left + dx * (i + (bars ? 0.5 : 0)),
      y = (v) => top + ((max - v) * (height - top - bottom)) / (max - min);
    const grid = [];
    const every = Math.max(1, Math.ceil((max - min) / step / 10));
    for (let i = 0, v = min; v <= max + step / 100; v = min + ++i * step) {
      grid.push(`<path d="M${left},${y(v)} H${width - right}" stroke="currentColor" opacity=".15" stroke-width="1"/>`);
      if (i % every === 0 || Math.abs(v - max) < step / 100)
        grid.push(`<text x="${left - 7}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(v))}</text>`);
    }
    labels.forEach((v, i) => {
      grid.push(`<path d="M${x(i)},${top} V${height - bottom}" stroke="currentColor" opacity=".12"/>`);
      const label = String(v).split(' ');
      grid.push(
        `<text x="${x(i)}" y="${height - bottom + 19}" text-anchor="middle">${esc(label[0])}${label.length > 1 ? `<tspan x="${x(i)}" dy="13">${esc(label.slice(1).join(' '))}</tspan>` : ''}</text>`,
      );
    });
    const marks = values
      .map((v, i) =>
        bars
          ? `<rect data-index="${i}" data-value="${v}" x="${x(i) - dx * 0.32}" y="${Math.min(y(v), y(0))}" width="${dx * 0.64}" height="${Math.abs(y(v) - y(0))}" fill="currentColor" fill-opacity=".48" stroke="currentColor"/>`
          : `<circle data-index="${i}" data-value="${v}" cx="${x(i)}" cy="${y(v)}" r="3.4" fill="currentColor"/>`,
      )
      .join('');
    const curve = bars
      ? ''
      : `<polyline points="${values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
    return `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(yLabel || 'График')}" viewBox="0 0 ${width} ${height}" data-plot="true" data-min="${min}" data-max="${max}" data-top="${top}" data-bottom="${height - bottom}"><g fill="currentColor" font-family="Arial,sans-serif" font-size="12">${grid.join('')}<path d="M${left},${top} V${height - bottom} H${width - right}" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="${left}" y="16">${esc(yLabel)}</text><text x="${width - right}" y="${height - 7}" text-anchor="end">${esc(xLabel)}</text>${curve}${marks}</g></svg></div>`;
  }
  function readPlot(r, kind, mode) {
    const params = {
      metal: [10, 15000, 12, 100, 'цена металла', 'долл. за тонну', 'день месяца'],
      currency: [10, 55, 12, 0.5, 'обменный курс', 'руб.', 'день месяца'],
      weather: [12, 10, 12, 1, 'среднесуточная температура', '°C', 'день месяца'],
      rain: [12, 0, 10, 0.5, 'суточное количество осадков', 'мм', 'день месяца'],
      visitors: [12, 20, 12, 10, 'количество посетителей сайта', 'чел.', 'час'],
      oil: [12, 40, 12, 1, 'цена барреля нефти', 'долл.', 'день месяца'],
      monthly: [12, -8, 12, 3, 'среднемесячная температура', '°C', 'номер месяца'],
    };
    const [n, base, count, step, title, unit, label] = params[kind];
    const xLabel = kind === 'visitors' && mode === 'minIndex' ? 'день месяца' : label;
    const start = kind === 'monthly' ? 1 : kind === 'visitors' && mode === 'maxIndex' ? r(0, 11) : r(2, 12);
    const labels = range(n, start);
    let values = range(n).map(() => base + r(0, count) * step);
    if (kind === 'monthly')
      values = range(n).map((i) => base + Math.round(9 * Math.sin(((i - 2) * Math.PI) / 6)) * step + r(0, 2) * step);
    if (mode === 'maxIndex' || mode === 'minIndex') {
      const at = r(0, n - 1),
        ext = mode === 'maxIndex' ? Math.max(...values) + step : Math.min(...values) - step;
      values[at] = kind === 'rain' && mode === 'minIndex' && ext < 0 ? 0 : ext;
    }
    let from = 0,
      to = n - 1,
      answer,
      ask,
      detail,
      query;
    if (mode === 'maxValue' || mode === 'minValue') {
      from = r(0, n - 4);
      to = r(from + 2, n - 1);
      const subset = values.slice(from, to + 1);
      answer = mode === 'maxValue' ? Math.max(...subset) : Math.min(...subset);
      ask = `Какое ${mode === 'maxValue' ? 'наибольшее' : 'наименьшее'} значение наблюдалось с ${labels[from]} по ${labels[to]} включительно? Ответ дайте в единицах вертикальной оси.`;
      detail = `В указанном промежутке значения равны ${subset.map(fmt).join('; ')}. ${mode === 'maxValue' ? 'Наибольшее' : 'Наименьшее'} равно ${fmt(answer)}.`;
      query = [from, to];
    } else if (mode === 'maxIndex' || mode === 'minIndex') {
      const extremum = mode === 'maxIndex' ? Math.max(...values) : Math.min(...values),
        i = values.indexOf(extremum);
      answer = labels[i];
      ask = `При каком значении горизонтальной оси наблюдалось ${mode === 'maxIndex' ? 'наибольшее' : 'наименьшее'} значение? В ответе укажите ${xLabel === 'час' ? 'час' : xLabel === 'номер месяца' ? 'номер месяца' : 'число месяца'}.`;
      detail = `${mode === 'maxIndex' ? 'Наибольшее' : 'Наименьшее'} значение равно ${fmt(extremum)}. Точка расположена над отметкой ${answer} горизонтальной оси.`;
      query = [];
    } else if (mode === 'firstValue') {
      const target = values[r(0, n - 1)];
      answer = labels[values.indexOf(target)];
      ask = `При каком значении горизонтальной оси величина впервые равнялась ${fmt(target)} ${unit}?`;
      detail = `Ищем в порядке слева направо первую точку на уровне ${fmt(target)}. Над ней отметка ${answer}.`;
      query = [target];
    } else {
      answer = values.filter((x) => x === 0).length;
      ask = 'Сколько дней осадки не выпадали?';
      detail = `Количество осадков равно нулю в дни: ${labels.filter((_, i) => values[i] === 0).join(', ') || 'таких дней нет'}. Всего ${answer}.`;
      query = [];
    }
    const bars = kind === 'visitors' || (kind === 'monthly' && mode === 'maxValue');
    const description = `На ${bars ? 'диаграмме' : 'графике'} показаны учебные данные: ${title}. По горизонтальной оси — ${xLabel}, по вертикальной — ${unit}.`;
    return task(
      'readPlot',
      [labels, values, mode, query],
      description + plot(labels, values, { xLabel, yLabel: unit, bars, step }) + `<p>${ask}</p>`,
      answer,
      [detail],
    );
  }
  function pressureHeight(r) {
    const xs = range(9),
      base = r(750, 770),
      values = xs.map((i) => Math.round((base * 0.88 ** i) / 10) * 10),
      at = r(1, 8);
    return task(
      'plotValue',
      [xs, values, at],
      `На графике показаны учебные данные о зависимости атмосферного давления от высоты над уровнем моря.` +
        plot(xs, values, { xLabel: 'высота, км', yLabel: 'давление, мм рт. ст.', step: 10 }) +
        `<p>Чему равно атмосферное давление на высоте ${at} км? Ответ в миллиметрах ртутного столба.</p>`,
      values[at],
      [
        `От отметки ${at} км на горизонтальной оси проводим вертикаль до графика. Соответствующая отметка давления — ${values[at]} мм рт. ст.`,
      ],
    );
  }
  function pressureTime(r, mode) {
    const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
      start = r(0, 4),
      base = r(735, 752),
      values = range(12).map(() => base + r(0, 12)),
      day = r(0, 2),
      hour = r(0, 3),
      labels = range(12).map((i) => `${days[start + Math.floor(i / 4)]} ${(i % 4) * 6}:00`),
      i = day * 4 + hour;
    const subset = values.slice(day * 4, day * 4 + 4),
      answer = mode === 'value' ? values[i] : mode === 'max' ? Math.max(...subset) : Math.min(...subset);
    const ask =
      mode === 'value'
        ? `Каково давление ${labels[i]}?`
        : `Какое ${mode === 'max' ? 'наибольшее' : 'наименьшее'} давление в день «${days[start + day]}»?`;
    return task(
      'pressureTime',
      [values, mode, day, hour],
      `На графике изменение атмосферного давления за три дня (условные измерения).` +
        plot(labels, values, { xLabel: 'день и час', yLabel: 'мм рт. ст.', step: 1 }) +
        `<p>${ask} Ответ дайте в мм рт. ст.</p>`,
      answer,
      [
        mode === 'value'
          ? `Находим точку над отметкой ${labels[i]}. Её значение ${answer}.`
          : `Значения в этот день: ${subset.join(', ')}. Искомое значение — ${answer}.`,
      ],
    );
  }
  function enginePlot(r, torque) {
    const xs = torque ? range(9).map((i) => i * 500) : range(9),
      at = r(3, 6),
      rise = r(2, 12) * 5,
      fall = r(1, 2) * 5,
      base = r(2, 6) * 5,
      values = torque
        ? xs.map((_, i) => (i < at ? i * rise : at * rise + (i - at) * 5))
        : xs.map((_, i) => (i <= at ? base + rise * i : base + rise * at - fall * (i - at)));
    const threshold = values[at];
    return task(
      'plotFirstThreshold',
      [xs, values, threshold],
      torque
        ? `Для двигателя автомобиля построен график зависимости крутящего момента от частоты вращения. Чтобы автомобиль начал движение, требуется крутящий момент не меньше ${threshold} Н·м.` +
            plot(xs, values, { xLabel: 'оборотов в минуту', yLabel: 'крутящий момент, Н·м', step: 5 }) +
            '<p>При каком наименьшем числе оборотов в минуту автомобиль сможет начать движение?</p>'
        : `На графике показан разогрев двигателя. В момент включения вентилятора температура начинает уменьшаться.` +
            plot(xs, values, { xLabel: 'минуты', yLabel: 'температура, °C', step: 5 }) +
            '<p>Через сколько минут после запуска двигателя включился вентилятор?</p>',
      xs[at],
      [
        `Искомая точка находится над отметкой ${xs[at]}. До неё ${torque ? 'крутящий момент был меньше требуемого' : 'температура увеличивалась'}.`,
      ],
    );
  }
  function scores(r, kind) {
    const names = ['Кварц', 'Комета', 'Лира', 'Ритм'],
      rows = names.map((name) => [name, r(15, 35), r(15, 35), r(15, 35)]);
    let totals = rows.map((row) => sum(row.slice(1)));
    while (new Set(totals).size !== names.length) {
      rows.forEach((row) => (row[3] = r(15, 35)));
      totals = rows.map((row) => sum(row.slice(1)));
    }
    const i = r(0, 3),
      answer = kind === 'sum' ? Math.max(...totals) : 1 + totals.filter((v) => v > totals[i]).length;
    return task(
      'scoreTable',
      [rows, kind, i],
      `В таблице приведены результаты команд в трёх конкурсах КВН.` +
        table([['Команда', 'Приветствие', 'Разминка', 'Музыкальный конкурс'], ...rows]) +
        `<p>Места определяются по сумме баллов. ${kind === 'sum' ? 'Сколько баллов набрала команда-победитель?' : `Какое место заняла команда «${names[i]}»?`}</p>`,
      answer,
      [
        ...rows.map((row, i) => `Команда «${row[0]}»: ${M(`${row.slice(1).join('+')}=${totals[i]}`)} баллов.`),
        `Искомый результат — ${answer}.`,
      ],
    );
  }
  function medals(r, total) {
    const countries = ['Италия', 'Япония', 'Бразилия', 'Франция', 'Канада', 'Норвегия'];
    const gold = shuffle(r, range(6, r(3, 7))),
      rows = countries.map((name, i) => [name, gold[i], r(1, 15), r(1, 15)]);
    const rank = r(2, 5),
      selected = [...rows].sort((a, b) => b[1] - a[1])[rank - 1];
    const answer = total ? sum(selected.slice(1)) : selected[2];
    return task(
      'medals',
      [rows, rank, total],
      `В таблице приведены условные результаты спортивного турнира.` +
        table([
          ['Страна', 'Золотые', 'Серебряные', 'Бронзовые', 'Всего'],
          ...rows.map((row) => [...row, sum(row.slice(1))]),
        ]) +
        `<p>Сколько ${total ? 'всего' : 'серебряных'} медалей у страны, занявшей место номер ${rank} по числу золотых медалей?</p>`,
      answer,
      [
        `Сортируем по числу золотых медалей. На ${rank}-м месте ${selected[0]}, золотых медалей ${selected[1]}.`,
        total ? `${selected.slice(1).join(' + ')} = ${answer}.` : `В столбце серебряных медалей стоит ${answer}.`,
      ],
    );
  }
  const timeStr = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  function trainSchedule(r, shortest) {
    const start = r(7, 14) * 60;
    const dep = range(6).map((i) => start + i * 25 + r(0, 10));
    const duration = shuffle(r, range(6, r(60, 85)));
    const stops = range(6).map(() => !!r(0, 1));
    stops[5] = true;
    const arrival = r(dep[1] + 1, dep[4] - 1);
    const answer = shortest
      ? duration.indexOf(Math.min(...duration)) + 1
      : dep.findIndex((t, i) => t >= arrival && stops[i]) + 1;
    return task(
      'trainSchedule',
      [dep, duration, stops, arrival, shortest],
      `Приведено учебное расписание пригородных поездов.` +
        table([
          ['Поезд', 'Станция А', 'Станция Б', 'Станция В'],
          ...dep.map((d, i) => [
            i + 1,
            timeStr(d),
            timeStr(d + Math.floor(duration[i] / 2)),
            shortest || stops[i] ? timeStr(d + duration[i]) : '—',
          ]),
        ]) +
        `<p>${shortest ? 'Какой поезд находится в пути от А до В меньше всего времени?' : `Пассажир пришёл на станцию А в ${timeStr(arrival)}. Какой ближайший поезд довезёт его до станции В без пересадки?`} Укажите номер поезда.</p>`,
      answer,
      [
        shortest
          ? `Время в пути в минутах по порядку поездов: ${duration.join(', ')}. Наименьшее — ${duration[answer - 1]} мин.`
          : `Отправление должно быть не раньше ${timeStr(arrival)}, станция В должна присутствовать в расписании. Первый подходящий поезд отправляется в ${timeStr(dep[answer - 1])}.`,
        `Номер поезда — ${answer}.`,
      ],
    );
  }
  function athlete(r, kind) {
    const names = ['Котов', 'Миронов', 'Лебедев', 'Громов'];
    if (kind === 'hammer') {
      const maxima = shuffle(r, range(4, r(45, 55))),
        rows = names.map((name, i) => {
          const a = range(6).map(() => maxima[i] - r(1, 5));
          a[r(0, 5)] = maxima[i];
          return [name, ...a];
        });
      const i = r(0, 3),
        answer = 1 + maxima.filter((x) => x > maxima[i]).length;
      return task(
        'hammer',
        [rows, i],
        `Результаты соревнования по метанию молота (метры).` +
          table([['Спортсмен', 'I', 'II', 'III', 'IV', 'V', 'VI'], ...rows]) +
          `<p>Место каждого спортсмена определяется по лучшей попытке. Какое место занял спортсмен ${names[i]}?</p>`,
        answer,
        rows
          .map((row, j) => `${row[0]} — лучший результат ${maxima[j]} м.`)
          .concat(`Лучше ${names[i]} выступили ${answer - 1} спортсменов, поэтому его место — ${answer}.`),
      );
    }
    const rows = range(3).map((i) => [i + 1, r(6, 10), ...range(7).map(() => r(50, 100) / 10)]);
    const scores = rows.map((row) => {
      const ratings = row.slice(2).sort((a, b) => a - b);
      return sum(ratings.slice(2, 5)) * row[1];
    });
    const answer = scores.indexOf(Math.min(...scores)) + 1;
    return task(
      'diving',
      [rows],
      `Результаты прыжков в воду приведены в таблице. Для вычисления результата отбрасывают две наибольшие и две наименьшие оценки судей, оставшиеся три складывают и умножают на коэффициент сложности.` +
        table([['Номер', 'Коэфф.', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], ...rows.map((row) => row.map(fmt))]) +
        '<p>Укажите номер участника с наименьшим результатом. Если таких несколько, укажите любой.</p>',
      answer,
      rows.map((row, i) => `Участник ${row[0]}: итоговый результат ${fmt(scores[i])} баллов.`),
      {
        alts: scores.flatMap((v, i) =>
          i !== answer - 1 && Math.abs(v - scores[answer - 1]) < 1e-8 ? [String(i + 1)] : [],
        ),
      },
    );
  }
  function olympiad(r) {
    const rows = range(9).map((_, i) => [i + 1, r(40, 100), r(40, 100)]),
      selected = rows.filter((row) => row[1] < 75 && (row[1] + row[2] > 140 || row[2] >= 75));
    if (!selected.length) {
      rows[0][1] = 65;
      rows[0][2] = 90;
      selected.push(rows[0]);
    }
    const answer = selected.map((row) => row[0]).join('');
    return task(
      'olympiad',
      [rows],
      `Таблица содержит баллы олимпиад по математике и обществознанию.` +
        table([['Номер', 'Математика', 'Обществознание'], ...rows]) +
        `<p>Грамоту получают участники, у которых сумма баллов больше 140 или хотя бы один балл не меньше 75. Укажите номера участников с грамотой и баллом по математике меньше 75. Запишите цифры подряд.</p>`,
      answer,
      selected.map(
        (row) =>
          `Участник ${row[0]}: математика ${row[1]}, второй предмет ${row[2]}, сумма ${row[1] + row[2]}. Условия выполнены.`,
      ),
      { seq: true, anyOrder: true },
    );
  }
  bind(3, {
    'reading--7360acd56d': (r) => scores(r, 'rank'),
    'reading--b501fcc072': (r) => scores(r, 'sum'),
    'reading--bddb31c721': (r) => readPlot(r, 'metal', 'maxValue'),
    'reading--3a797bbe23': (r) => readPlot(r, 'metal', 'minIndex'),
    'reading--19f2d70897': (r) => readPlot(r, 'metal', 'firstValue'),
    'reading--319b837a15': pressureHeight,
    'reading--f111fdf291': (r) => pressureTime(r, 'value'),
    'reading--3b5683d087': (r) => pressureTime(r, 'max'),
    'reading--08fae1ee2b': (r) => pressureTime(r, 'min'),
    'reading--a42644e1d5': (r) => enginePlot(r, false),
    'reading--bdf053c323': (r) => readPlot(r, 'weather', 'minValue'),
    'reading--b4ea541046': (r) => enginePlot(r, true),
    'reading--19d16c9dfb': (r) => readPlot(r, 'currency', 'maxValue'),
    'reading--ad2d36118c': (r) => readPlot(r, 'currency', 'minIndex'),
    'reading--da14bebf46': (r) => medals(r, false),
    'reading--ef47829de2': (r) => medals(r, true),
    'reading--461fa381d6': (r) => readPlot(r, 'rain', 'zeroCount'),
    'reading--a70252bf3e': (r) => readPlot(r, 'rain', 'maxIndex'),
    'reading--11735335df': (r) => readPlot(r, 'rain', 'firstValue'),
    'reading--c8a92fa2b8': (r) => athlete(r, 'diving'),
    'reading--2ec2b30d18': (r) => readPlot(r, 'visitors', 'maxIndex'),
    'reading--8e71953d17': (r) => readPlot(r, 'visitors', 'minIndex'),
    'reading--b386109da5': (r) => trainSchedule(r, false),
    'reading--3c865d0859': (r) => trainSchedule(r, true),
    'reading--477a493cf1': (r) => athlete(r, 'hammer'),
    'reading--b6ff7b0a57': olympiad,
    'reading--83ddcac5e6': (r) => {
      const prices = range(7).map(() => r(12000, 15000)),
        a = Math.min(...prices);
      return task(
        'minPrice',
        [prices],
        `В таблице указана стоимость одной модели смартфона в магазинах.` +
          table([['Магазин', 'Цена, руб.'], ...prices.map((x, i) => [i + 1, x])]) +
          '<p>Найдите наименьшую стоимость в рублях.</p>',
        a,
        [`В столбце цен наименьшее число — ${a} руб.`],
      );
    },
    'reading--7aa5e9be32': (r) => readPlot(r, 'monthly', 'maxValue'),
    'reading--82f7072135': (r) => readPlot(r, 'monthly', 'minIndex'),
    'reading--ab106b9e2e': (r) => readPlot(r, 'oil', 'firstValue'),
    'reading--5b5157157d': (r) => {
      const limit = choose(r, [40, 60, 80, 90, 110]),
        delta = r(21, 100),
        penalties = [500, 1000, 2000, r(4, 6) * 1000],
        i = delta <= 40 ? 0 : delta <= 60 ? 1 : delta <= 80 ? 2 : 3;
      return task(
        'fine',
        [limit, limit + delta, penalties],
        `В учебной таблице приведены размеры штрафа за превышение установленной скорости.` +
          table([
            ['Превышение, км/ч', '21–40', '41–60', '61–80', '81 и более'],
            ['Штраф, руб.', ...penalties],
          ]) +
          `<p>На участке с ограничением ${limit} км/ч зафиксирована скорость ${limit + delta} км/ч. Каков штраф по данной таблице?</p>`,
        penalties[i],
        [
          L(`${limit + delta}-${limit}=${delta}`),
          `Превышение ${delta} км/ч входит в диапазон ${['21–40', '41–60', '61–80', '81 и более'][i]}. Штраф — ${penalties[i]} руб.`,
        ],
      );
    },
  });

  function minTable(r, name) {
    const prices = range(6).map(() => r(50, 150) * 100 + r(1, 9) * 10);
    return task(
      'minPrice',
      [prices],
      `В таблице указана цена одной модели товара «${name}» в разных магазинах.` +
        table([['Номер магазина', 'Цена, руб.'], ...prices.map((x, i) => [i + 1, x])]) +
        '<p>Найдите наименьшую цену в рублях.</p>',
      Math.min(...prices),
      [`Сравниваем цены в последнем столбце: самая маленькая — ${Math.min(...prices)} руб.`],
    );
  }
  function luggage(r, hand) {
    const limits = hand ? [r(52, 58), r(37, 43), r(19, 24), r(8, 12)] : [r(150, 205), r(20, 25)];
    const rows = range(6).map(() =>
      hand ? [r(45, 65), r(30, 45), r(13, 27), r(65, 125) / 10] : [r(55, 85), r(35, 65), r(20, 45), r(14, 32)],
    );
    const valid = (row) =>
      hand ? row.every((v, i) => v <= limits[i]) : sum(row.slice(0, 3)) <= limits[0] && row[3] <= limits[1];
    if (!rows.some(valid)) rows[0] = hand ? limits.map((x) => x - 1) : [55, 35, 20, limits[1] - 1];
    if (rows.every(valid)) rows[5][3] = limits.at(-1) + 1;
    const answer = range(6)
      .filter((i) => valid(rows[i]))
      .map((i) => i + 1)
      .join('');
    const header = hand
      ? `Ручная кладь должна иметь длину не больше ${limits[0]} см, высоту не больше ${limits[1]} см, ширину не больше ${limits[2]} см и массу не больше ${limits[3]} кг.`
      : `Для багажа сумма трёх размеров не должна превышать ${limits[0]} см, масса — ${limits[1]} кг.`;
    return task(
      'luggage',
      [rows, limits, hand],
      header +
        table([
          ['Номер', 'Длина, см', 'Высота, см', 'Ширина, см', 'Масса, кг'],
          ...rows.map((row, i) => [i + 1, ...row.map(fmt)]),
        ]) +
        `<p>Укажите номера всех подходящих ${hand ? 'сумок' : 'чемоданов'} подряд.</p>`,
      answer,
      rows.map(
        (row, i) =>
          `Номер ${i + 1}: ${hand ? 'проверяем каждый размер' : `сумма размеров ${sum(row.slice(0, 3))} см`}, масса ${fmt(row[3])} кг. ${valid(row) ? 'Подходит.' : 'Есть превышение.'}`,
      ),
      { seq: true, anyOrder: true },
    );
  }
  function cover(r, kind) {
    const configs = {
      pizza: [['с грибами', 'вегетарианская', 'мясная'], 'Пицца', false, 3],
      tools: [['лопата', 'грабли', 'тяпка', 'вилы'], 'Набор инструментов', true, 0],
      park5: [['автодром', 'карусель', 'колесо обозрения', 'тир', 'комната смеха'], 'Билет', false, 0],
      park4: [['автодром', 'комната страха', 'комната смеха', 'колесо обозрения'], 'Билет', false, 0],
      languages: [['английский', 'немецкий', 'испанский', 'французский'], 'Переводчик', false, 0],
      museums: [['Эрмитаж', 'Русский музей', 'крепость', 'Кунсткамера'], 'Маршрут', true, 0],
      cities: [['Ростов', 'Суздаль', 'Владимир', 'Ярославль'], 'Маршрут', false, 0],
      excursions: [['крепость', 'музей', 'дворец', 'парк'], 'Экскурсия', false, 0],
    };
    const [names, label, minOnly, exact] = configs[kind],
      all = (1 << names.length) - 1;
    let masks =
      kind === 'pizza'
        ? [1 | 2, 1 | 4, 2, 4, 1 | 4, 1 | 2]
        : [1 | 2, 4 | 8 | (names.length === 5 ? 16 : 0), 1 | 4, 2 | 8, 1 << (names.length - 1), 2 | 4];
    masks = shuffle(r, masks);
    const costs = range(6).map(() => r(8, 24) * (kind === 'languages' ? 250 : 25)),
      options = [];
    for (let select = 1; select < 64; select++) {
      const ids = range(6).filter((i) => select & (1 << i));
      if (exact && ids.length !== exact) continue;
      if (ids.reduce((m, i) => m | masks[i], 0) !== all) continue;
      options.push({ ids: ids.map((i) => i + 1).join(''), cost: sum(ids.map((i) => costs[i])) });
    }
    options.sort((a, b) => a.cost - b.cost || a.ids.localeCompare(b.ids));
    const min = options[0].cost,
      budget = minOnly ? min : min + r(0, 3) * 25;
    const solutions = options.filter((o) => o.cost <= budget),
      answer = solutions[0].ids;
    const desc =
      kind === 'pizza'
        ? `Нужно купить ровно три разные пиццы. В наборе должна быть хотя бы одна пицца с грибами, хотя бы одна вегетарианская и хотя бы одна мясная.`
        : kind === 'languages'
          ? `Выберите переводчиков, которые вместе владеют всеми языками: ${names.join(', ')}.`
          : `Подберите предложения, которые вместе охватывают все позиции списка: ${names.join(', ')}.`;
    const ask = minOnly
      ? 'Общая стоимость выбранных предложений должна быть наименьшей.'
      : `Общая стоимость не должна превышать ${budget} руб.`;
    const text =
      desc +
      table([
        [label, 'Что входит', 'Цена, руб.'],
        ...masks.map((m, i) => [i + 1, names.filter((_, j) => m & (1 << j)).join(', '), costs[i]]),
      ]) +
      `<p>${ask} Запишите номера подходящего набора подряд (любой подходящий набор).</p>`;
    const steps = ['Перебираем наборы, которые охватывают все нужные позиции.'];
    options.slice(0, Math.min(options.length, 8)).forEach((o) =>
      steps.push(
        `Набор ${o.ids.split('').join(', ')}: ${o.ids
          .split('')
          .map((i) => costs[Number(i) - 1])
          .join(' + ')} = ${o.cost} руб.`,
      ),
    );
    steps.push(
      `Минимальная стоимость ${min} руб. ${minOnly ? 'Выбираем минимальный набор.' : `В пределах бюджета ${budget} руб. подходит набор ${answer}.`}`,
    );
    return task('cover', [masks, costs, all, exact, budget], text, answer, steps, {
      seq: true,
      anyOrder: true,
      alts: solutions.slice(1).map((o) => o.ids),
    });
  }
  function trainFilter(r) {
    const dep = range(6).map((i) => r(12, 13) * 60 + i * 20),
      time = range(6).map(() => r(100, 220)),
      cost = range(6).map(() => r(35, 85) * 10),
      chosen = r(0, 5),
      arrival = dep[chosen] + time[chosen] - r(0, 20),
      maxTime = time[chosen] + r(0, 20),
      maxCost = cost[chosen] + r(0, 5) * 10;
    const rows = dep.map((d, i) => [i + 1, d, d + time[i], cost[i]]),
      valid = (row) => row[2] >= arrival && row[2] - row[1] <= maxTime && row[3] <= maxCost,
      ids = rows.filter(valid).map((row) => String(row[0]));
    return task(
      'trainFilter',
      [rows, arrival, maxTime, maxCost],
      `Пассажиру нужно прибыть не раньше ${timeStr(arrival)}, провести в пути не более ${maxTime} минут и заплатить за билет не более ${maxCost} руб.` +
        table([
          ['Поезд', 'Отправление', 'Прибытие', 'Цена, руб.'],
          ...rows.map((row) => [row[0], timeStr(row[1]), timeStr(row[2]), row[3]]),
        ]) +
        '<p>Запишите любой номер подходящего поезда.</p>',
      ids[0],
      rows.map(
        (row) =>
          `Поезд ${row[0]}: прибытие ${timeStr(row[2])}, время ${row[2] - row[1]} мин, цена ${row[3]} руб. ${valid(row) ? 'Подходит.' : 'Не подходит.'}`,
      ),
      { alts: ids.slice(1) },
    );
  }
  function faculties(r) {
    const points = range(4).map(() => r(45, 95)),
      requirements = range(6).map(() => range(4).map(() => r(40, 85)));
    requirements[0] = points.map((v) => v - r(1, 8));
    const ids = range(6)
      .filter((i) => requirements[i].every((v, j) => v <= points[j]))
      .map((i) => i + 1);
    const subjects = ['Русский язык', 'Математика', 'Физика', 'Информатика'];
    return task(
      'faculties',
      [points, requirements],
      `Абитуриент набрал следующие баллы.` +
        table([subjects, points]) +
        `<p>В требованиях факультетов указаны минимальные баллы по каждому предмету.</p>` +
        table([['Факультет', ...subjects], ...requirements.map((row, i) => [i + 1, ...row])]) +
        '<p>Укажите номера всех факультетов, на которые абитуриент может подать документы. Запишите цифры подряд.</p>',
      ids.join(''),
      requirements.map(
        (req, i) =>
          `Факультет ${i + 1}: ${req.every((v, j) => v <= points[j]) ? 'все четыре ограничения выполнены.' : 'не по всем предметам набран минимум.'}`,
      ),
      { seq: true, anyOrder: true },
    );
  }
  function relay(r) {
    const names = ['Молния', 'Прорыв', 'Тайфун', 'Олимп'];
    const rows = names.map((name) => [name, 0, 0, 0]);
    let totals;
    do {
      for (let j = 1; j <= 3; j++) {
        const scores = shuffle(r, [1, 2, 3, 4]);
        rows.forEach((row, i) => (row[j] = scores[i]));
      }
      totals = rows.map((row) => sum(row.slice(1)));
    } while (new Set(totals).size !== 4);
    const i = r(0, 3),
      answer = 1 + totals.filter((v) => v > totals[i]).length;
    return task(
      'scoreTable',
      [rows, 'rank', i],
      `Результаты школьной эстафеты представлены в таблице.` +
        table([['Команда', 'I', 'II', 'III'], ...rows]) +
        `<p>По сумме баллов команды распределяют места от наибольшего результата к наименьшему. Какое место заняла команда «${names[i]}»?</p>`,
      answer,
      [
        ...rows.map((row, i) => `${row[0]}: ${row.slice(1).join('+')} = ${totals[i]}.`),
        `У ${answer - 1} команд больше баллов. Искомое место ${answer}.`,
      ],
    );
  }
  function tariff(r, mobile) {
    const usage = r(3, 12) * 100,
      rows = [
        [0, 0, r(4, 9) / 10],
        [r(10, 25) * 10, r(2, 5) * 100, r(1, 5) / 10],
        [r(25, 60) * 10, mobile ? Infinity : r(5, 9) * 100, mobile ? 0 : r(1, 3) / 10],
      ];
    const data = rows.map((row) => row.map((v) => (v === Infinity ? 1000000 : v)));
    const costs = rows.map(([pay, included, rate]) => pay + Math.max(0, usage - included) * rate),
      unit = mobile ? 'мин' : 'Мбайт';
    return task(
      'tariff',
      [data, usage],
      `Компания предлагает три тарифа. Плата за сверхлимитный объём взимается только за превышение включённого в пакет.` +
        table([
          ['Тариф', 'Плата, руб.', 'Включено, ' + unit, 'Сверхлимит, руб. за единицу'],
          ...rows.map((row, i) => [i + 1, fmt(row[0]), row[1] === Infinity ? 'Без ограничений' : row[1], fmt(row[2])]),
        ]) +
        `<p>За месяц клиент использует ${usage} ${unit}. Сколько рублей нужно заплатить, выбрав самый дешёвый тариф?</p>`,
      Math.min(...costs),
      costs
        .map(
          (v, i) =>
            `Тариф ${i + 1}: ${rows[i][0]} + ${Math.max(0, usage - rows[i][1])} · ${fmt(rows[i][2])} = ${fmt(v)} руб.`,
        )
        .concat(`Минимум ${fmt(Math.min(...costs))} руб.`),
    );
  }
  function rating(r, kind, minimum) {
    const auto = kind === 'auto',
      names = ['А', 'Б', 'В', 'Г'],
      rows = names.map((name) =>
        auto ? [name, ...range(5).map(() => r(1, 5))] : [name, r(15, 55) * 100, ...range(3).map(() => r(1, 5))],
      );
    const weights = auto ? [3, 2, 2, 2, 1] : [8, 8, 4],
      den = auto ? choose(r, [10, 20, 50]) : 1;
    const rates = rows.map((row) =>
      auto
        ? sum(row.slice(1).map((v, i) => v * weights[i])) / den
        : sum(row.slice(2).map((v, i) => v * weights[i])) - row[1] * 0.01,
    );
    const rule = auto ? R`R=\dfrac{3S+2C+2F+2Q+D}{${den}}` : R`R=8F+8Q+4D-0{,}01P`;
    return task(
      'rating',
      [rows, weights, den, auto, minimum],
      `Журнал сравнивает модели ${auto ? 'автомобилей' : kind === 'grinder' ? 'мясорубок' : 'микроволновых печей'}. Рейтинг вычисляют по формуле ${M(rule)}.` +
        table([auto ? ['Модель', 'S', 'C', 'F', 'Q', 'D'] : ['Модель', 'Цена P, руб.', 'F', 'Q', 'D'], ...rows]) +
        `<p>Найдите ${minimum ? 'наименьший' : 'наибольший'} рейтинг среди представленных моделей.</p>`,
      minimum ? Math.min(...rates) : Math.max(...rates),
      rates
        .map((v, i) => `${names[i]}: подставляем ${rows[i].slice(1).join(', ')} в формулу, получаем ${fmt(v)}.`)
        .concat(`Искомое значение — ${fmt(minimum ? Math.min(...rates) : Math.max(...rates))}.`),
    );
  }
  function hotel(r) {
    const rows = range(5).map(() => [r(1, 40) / 10, r(70, 98) / 10, r(20, 50) * 100]);
    const maxD = r(20, 35) / 10,
      minR = r(80, 90) / 10,
      days = r(2, 6);
    rows[0][0] = maxD;
    rows[0][1] = minR;
    const eligible = rows.filter((row) => row[0] <= maxD && row[1] >= minR),
      price = Math.min(...eligible.map((row) => row[2]));
    return task(
      'hotel',
      [rows, maxD, minR, days],
      `Туристу нужна гостиница в пределах ${fmt(maxD)} км от центра и с рейтингом не ниже ${fmt(minR)}.` +
        table([
          ['Номер', 'Расстояние, км', 'Рейтинг', 'Цена за сутки, руб.'],
          ...rows.map((row, i) => [i + 1, ...row.map(fmt)]),
        ]) +
        `<p>Сколько рублей будет стоить проживание в самой дешёвой подходящей гостинице за ${days} суток?</p>`,
      price * days,
      [
        `Условия выполняют гостиницы со стоимостью ${eligible.map((row) => row[2]).join(', ')} руб. в сутки. Минимум ${price} руб.`,
        L(R`${price}\cdot ${days}=${price * days}`),
      ],
    );
  }
  function freight(r) {
    const distance = r(2, 7) * 100,
      mass = r(8, 28),
      rows = range(3).map(() => [r(20, 85) * 100, r(3, 12)]);
    const costs = rows.map(([p, load]) => (Math.ceil(mass / load) * p * distance) / 100);
    return task(
      'freight',
      [distance, mass, rows],
      `Нужно перевезти ${mass} т груза за ${distance} км. Весь груз должен отправиться одновременно. Тарифы перевозчиков приведены в таблице.` +
        table([
          ['Фирма', 'Стоимость машины за 100 км, руб.', 'Грузоподъёмность, т'],
          ...rows.map((row, i) => [i + 1, ...row]),
        ]) +
        '<p>Сколько рублей обойдётся перевозка по самому дешёвому предложению?</p>',
      Math.min(...costs),
      rows.map(
        ([p, load], i) =>
          `Фирма ${i + 1}: потребуется ${Math.ceil(mass / load)} машин (округляем число вверх). Стоимость ${Math.ceil(mass / load)} · ${p} · ${distance / 100} = ${costs[i]} руб.`,
      ),
    );
  }
  function credit(r) {
    const rows = range(3).map(() => [r(100, 180) * 100, choose(r, [10, 15, 20, 25]), choose(r, [6, 9, 12]), 0]);
    rows.forEach((row) => (row[3] = Math.ceil((row[0] * (1 - row[1] / 100)) / row[2]) + r(5, 30) * 10));
    const costs = rows.map(([p, down, n, m]) => (p * down) / 100 + n * m);
    return task(
      'credit',
      [rows],
      `В трёх салонах смартфон можно купить в кредит. Условия приведены в таблице.` +
        table([
          ['Салон', 'Цена, руб.', 'Первый взнос, %', 'Срок, мес.', 'Платёж в месяц, руб.'],
          ...rows.map((row, i) => [i + 1, ...row]),
        ]) +
        '<p>В каком предложении общая сумма платежей с учётом первоначального взноса минимальна? В ответе укажите эту сумму в рублях.</p>',
      Math.min(...costs),
      rows.map(
        ([p, down, n, m], i) =>
          `Салон ${i + 1}: взнос ${(p * down) / 100}, платежи ${n} · ${m} = ${n * m}; всего ${costs[i]} руб.`,
      ),
    );
  }
  function vacuum(r) {
    const rows = range(6).map(() => [r(50, 90) * 100, r(2, 35) / 10]),
      maxD = r(10, 25) / 10;
    rows[0][1] = maxD;
    const costs = rows.filter((row) => row[1] <= maxD).map((row) => row[0]);
    return task(
      'vacuum',
      [rows, maxD],
      `Покупатель выбирает пылесос одной модели и готов идти до магазина не более ${fmt(maxD)} км.` +
        table([['Магазин', 'Цена, руб.', 'Расстояние, км'], ...rows.map((row, i) => [i + 1, ...row.map(fmt)])]) +
        '<p>Какова наименьшая цена пылесоса среди подходящих магазинов?</p>',
      Math.min(...costs),
      [`Подходящие цены: ${costs.join(', ')} руб. Наименьшая ${Math.min(...costs)} руб.`],
    );
  }
  function delivery(r, kind) {
    const isBook = kind === 'books',
      n = isBook ? r(12, 30) : r(15, 35) * 100,
      rows = range(3).map((_, i) => [
        isBook ? r(18, 38) * 10 : r(17, 55),
        isBook ? r(20, 45) * 10 : r(12, 75) * 100,
        0,
        0,
      ]);
    rows[1][2] = n * rows[1][0] + r(-5, 5) * (isBook ? 100 : 1000);
    rows[1][3] = 1;
    rows[2][2] = n * rows[2][0] + r(-5, 5) * (isBook ? 100 : 1000);
    rows[2][3] = 0.5;
    const pay = rows.map(([p, d, threshold, discount]) => n * p + d * (n * p > threshold ? 1 - discount : 1));
    return task(
      'delivery',
      [n, rows],
      `Покупателю нужно приобрести ${n} ${isBook ? 'путеводителей' : 'кирпичей'} с доставкой.` +
        table([
          ['Поставщик', 'Цена за единицу, руб.', 'Доставка, руб.', 'Условие'],
          ...rows.map(([p, d, t, s], i) => [
            i + 1,
            p,
            d,
            s ? `Скидка на доставку ${100 * s}%, если цена товара больше ${t} руб.` : 'Нет',
          ]),
        ]) +
        '<p>Сколько рублей стоит самый дешёвый вариант покупки с доставкой?</p>',
      Math.min(...pay),
      rows.map(
        ([p, d, t, s], i) =>
          `Поставщик ${i + 1}: товары ${n} · ${p} = ${n * p} руб., доставка ${fmt(d * (n * p > t ? 1 - s : 1))} руб.; всего ${fmt(pay[i])} руб.`,
      ),
    );
  }
  function furniture(r) {
    const rows = range(4).map(() => [r(100, 300) * 100, r(8, 25)]),
      pay = rows.map((row) => (row[0] * row[1]) / 100);
    return task(
      'furniture',
      [rows],
      `Мебельный салон получает за продажу софы процент от её цены по договору с производителем.` +
        table([['Софа', 'Стоимость, руб.', 'Доля салона, %'], ...rows.map((row, i) => [i + 1, ...row])]) +
        '<p>Найдите наибольший доход салона от продажи одной софы в рублях.</p>',
      Math.max(...pay),
      rows.map(([p, s], i) => `Софа ${i + 1}: ${p} · ${s} : 100 = ${fmt(pay[i])} руб.`),
    );
  }
  function store(r) {
    const rows = range(6).map(() => [r(100, 200) * 100, r(10, 50) * 10, r(1, 5)]),
      min = r(3, 4);
    rows[0][2] = min;
    const allowed = range(6).filter((i) => rows[i][2] >= min),
      costs = rows.map(([p, d]) => p + d),
      low = Math.min(...allowed.map((i) => costs[i])),
      ids = allowed.filter((i) => costs[i] === low).map((i) => String(i + 1));
    return task(
      'store',
      [rows, min],
      `Покупатель выбирает предложение среди магазинов с рейтингом не ниже ${min}.` +
        table([
          ['Магазин', 'Цена товара, руб.', 'Доставка, руб.', 'Рейтинг'],
          ...rows.map((row, i) => [i + 1, ...row]),
        ]) +
        '<p>Укажите номер магазина, в котором товар с доставкой стоит меньше всего.</p>',
      ids[0],
      allowed.map((i) => `Магазин ${i + 1}: ${rows[i][0]} + ${rows[i][1]} = ${costs[i]} руб.`),
      { alts: ids.slice(1) },
    );
  }
  function carRent(r) {
    const days = r(2, 7),
      distance = r(3, 12) * 100,
      rows = [
        ['Дизель', r(6, 10), r(35, 60) * 100, r(60, 75)],
        ['Бензин', r(7, 12), r(35, 60) * 100, r(55, 70)],
        ['Газ', r(9, 15), r(35, 60) * 100, r(30, 45)],
      ],
      costs = rows.map(([, rate, p, fuel]) => days * p + (distance / 100) * rate * fuel);
    return task(
      'carRent',
      [rows, days, distance],
      `Автомобиль берут напрокат на ${days} суток для поездки на ${distance} км. Кроме аренды, нужно оплатить топливо.` +
        table([['Топливо', 'Расход на 100 км, л', 'Аренда за сутки, руб.', 'Цена литра, руб.'], ...rows]) +
        '<p>Найдите наименьшую полную стоимость поездки в рублях.</p>',
      Math.min(...costs),
      rows.map(
        ([name, rate, p, fuel], i) =>
          `${name}: аренда ${days} · ${p} = ${days * p}; топливо ${distance / 100} · ${rate} · ${fuel} = ${(distance / 100) * rate * fuel}; всего ${costs[i]} руб.`,
      ),
    );
  }
  bind(6, {
    'reading--878ff7c5dd': (r) => minTable(r, 'мобильный телефон'),
    'reading--4c414bcc93': (r) => {
      const power = r(71, 250),
        rates = [0, 12, 25, 35, 45, 50, 65, 75, 150],
        maxes = [70, 100, 125, 150, 175, 200, 225, 250, 10000],
        i = maxes.findIndex((x) => power <= x);
      return task(
        'taxRate',
        [power, maxes, rates],
        `В учебной таблице показаны налоговые ставки для автомобилей.` +
          table([
            ['Мощность, л.с.', 'Ставка, руб./л.с.'],
            ...maxes.map((m, i) => [
              i === 0 ? 'до 70 включительно' : i === 8 ? 'свыше 250' : `${maxes[i - 1] + 1}–${m}`,
              rates[i],
            ]),
          ]) +
          `<p>Какова ставка для автомобиля мощностью ${power} л.с. по таблице?</p>`,
        rates[i],
        [
          `Мощность ${power} л.с. относится к строке с диапазоном ${maxes[i - 1] + 1}–${maxes[i]}. Ставка ${rates[i]} руб.`,
        ],
      );
    },
    'selection--5a17501608': (r) => luggage(r, false),
    'selection--c6a50b50ff': (r) => luggage(r, false),
    'selection--8af3de683e': (r) => luggage(r, false),
    'selection--9fcc29a149': (r) => luggage(r, false),
    'selection--242e041e28': (r) => cover(r, 'pizza'),
    'selection--3ba8e8299c': trainFilter,
    'selection--c4467d2ce9': faculties,
    'selection--286ea93290': (r) => cover(r, 'tools'),
    'selection--6162795419': (r) => cover(r, 'park5'),
    'selection--1bffb367a4': (r) => cover(r, 'park5'),
    'selection--8a1dfb841a': (r) => cover(r, 'park4'),
    'selection--e543ef4ffd': (r) => cover(r, 'languages'),
    'selection--d33518aa95': (r) => cover(r, 'museums'),
    'selection--e17ce30ab3': (r) => cover(r, 'cities'),
    'selection--8091457110': (r) => cover(r, 'excursions'),
    'selection--96a84123a8': relay,
    'selection--1c4fd80388': relay,
    'selection--d5e6f9fab8': relay,
    'selection--762d0f34c6': (r) => luggage(r, true),
    'tariff--1f7a3fbc5c': (r) => {
      const fee = r(15, 45),
        n = r(10, 30),
        cash = fee * n + r(0, fee - 1);
      return task(
        'dailyFee',
        [cash, fee],
        `Компания связи каждый вечер списывает ${fee} руб. Если после списания на счёте меньше ${fee} руб., номер блокируют на следующее утро. Сегодня утром на счёте ${cash} руб. Сколько дней, включая сегодняшний, можно пользоваться телефоном без пополнения?`,
        n,
        [
          `На ${n} полных списаний денег хватит, так как ${fee} · ${n} = ${fee * n}. Остатка ${cash - fee * n} руб. недостаточно для следующего списания.`,
        ],
      );
    },
    'tariff--44be75120d': (r) => tariff(r, false),
    'tariff--56a290af04': (r) => tariff(r, true),
    'rating--9946715b2f': (r) => rating(r, 'auto', false),
    'rating--c5e551e01e': (r) => rating(r, 'grinder', false),
    'rating--42fe73c0b4': (r) => rating(r, 'auto', false),
    'rating--eaf3a9ae86': (r) => rating(r, 'oven', true),
    'cost--b1c25fd8b7': hotel,
    'cost--3935d1b5ba': freight,
    'cost--b7ab5eeba9': credit,
    'cost--440e2167ad': vacuum,
    'cost--138122c359': (r) => {
      const mass = r(8, 25) * 50,
        p = r(5, 9) * 10,
        q = r(3, 6) * 10,
        paint = r(4, 8) * 10,
        cap = r(4, 8) * 50,
        a = (mass / 50) * p,
        b = (mass / 50) * q + Math.ceil(mass / cap) * paint;
      return task(
        'yarn',
        [mass, p, q, paint, cap],
        `Для изделия нужно ${mass} г красной пряжи. Готовая красная пряжа стоит ${p} руб. за 50 г, белая — ${q} руб. за 50 г. Пакетик краски за ${paint} руб. рассчитан на ${cap} г пряжи. Сколько рублей стоит самый дешёвый способ покупки нужной пряжи?`,
        Math.min(a, b),
        [
          `Готовая: ${mass / 50} · ${p} = ${a} руб.`,
          `Белая: ${mass / 50} · ${q} + ${Math.ceil(mass / cap)} · ${paint} = ${b} руб.`,
          `Минимальная стоимость ${Math.min(a, b)} руб.`,
        ],
      );
    },
    'cost--17fe040bd6': (r) => delivery(r, 'books'),
    'cost--abb2b8e523': furniture,
    'cost--974bba969b': store,
    'cost--0ab1b4ec34': carRent,
    'cost--47c80f08a5': (r) => {
      const p = r(20, 60) * 100,
        up = r(10, 35),
        down = r(10, 30),
        j = p * (1 + up / 100),
        v = p * (1 - down / 100);
      return task(
        'suit',
        [p, up, down],
        `Брюки стоят ${p} руб. Пиджак дороже брюк на ${up}%, а жилет дешевле брюк на ${down}%. Сколько рублей стоит костюм из этих трёх вещей?`,
        p + j + v,
        [
          L(R`${p}\cdot \dfrac{${100 + up}}{100}=${T(j)}`),
          L(R`${p}\cdot \dfrac{${100 - down}}{100}=${T(v)}`),
          L(`${p}+${T(j)}+${T(v)}=${T(p + j + v)}`),
        ],
      );
    },
    'cost--1263a008e7': (r) => delivery(r, 'bricks'),
    'cost--96a348487f': (r) => delivery(r, 'bricks'),
    'cost--2c217fec9d': (r) => {
      const rows = range(3).map(() => range(3).map(() => r(150, 260) * 100)),
        costs = rows.map(sum);
      return task(
        'appliances',
        [rows],
        `Семья покупает плиту, холодильник и стиральную машину в одном магазине.` +
          table([['Магазин', 'Плита', 'Холодильник', 'Машина'], ...rows.map((row, i) => [i + 1, ...row])]) +
          '<p>Какова наименьшая стоимость комплекта в рублях?</p>',
        Math.min(...costs),
        rows.map((row, i) => `Магазин ${i + 1}: ${row.join(' + ')} = ${costs[i]} руб.`),
      );
    },
    'cost--998538dfce': (r) => {
      const people = r(2, 4),
        ticket = r(60, 140) * 10,
        distance = r(3, 9) * 100,
        rate = r(6, 12),
        fuel = r(55, 75),
        train = people * ticket,
        car = (distance / 100) * rate * fuel;
      return task(
        'tripCost',
        [people, ticket, distance, rate, fuel],
        `${people} человека отправляются в поездку. Билет на поезд стоит ${ticket} руб. на человека. Поездка на машине составляет ${distance} км, расход топлива ${rate} л на 100 км, стоимость литра ${fuel} руб. Какова стоимость самого дешёвого варианта?`,
        Math.min(train, car),
        [`Поезд: ${people} · ${ticket} = ${train} руб.`, `Машина: ${distance}:100 · ${rate} · ${fuel} = ${car} руб.`],
      );
    },
    'cost--f3020e5fdc': (r) => {
      const small = r(8, 25) * 100,
        a = choose(r, [1.5, 2]),
        b = choose(r, [1.5, 2]),
        p = r(5, 30),
        total = small + small * a + small * a * b,
        answer = total * (1 - p / 100);
      return task(
        'threeBags',
        [small, a, b, p],
        `Маленькая сумка стоит ${small} руб., средняя в ${fmt(a)} раза дороже маленькой, большая в ${fmt(b)} раза дороже средней. При покупке всех трёх сумок предоставляют скидку ${p}% на каждую. Сколько рублей стоят три сумки со скидкой?`,
        answer,
        [
          L(R`${small}\cdot ${T(a)}=${T(small * a)}`),
          L(R`${T(small * a)}\cdot ${T(b)}=${T(small * a * b)}`),
          L(`${small}+${T(small * a)}+${T(small * a * b)}=${T(total)}`),
          L(R`${T(total)}\cdot \dfrac{${100 - p}}{100}=${T(answer)}`),
        ],
      );
    },
  });

  function xyGraph(points, options = {}) {
    const { extent = 5, scale = 20, marks = [], tangents = [], extra = '', polyline = true } = options,
      margin = 26,
      width = extent * scale * 2 + margin * 2,
      height = width;
    const x = (v) => width / 2 + scale * v,
      y = (v) => height / 2 - scale * v,
      grid = [];
    for (let i = -extent; i <= extent; i++) {
      grid.push(
        `<path d="M${x(i)},${y(-extent)} V${y(extent)} M${x(-extent)},${y(i)} H${x(extent)}" stroke="currentColor" stroke-opacity="${i === 0 ? '.85' : '.16'}"/>`,
      );
      if (i && i % 2 === 0)
        grid.push(
          `<text x="${x(i)}" y="${y(0) + 14}" text-anchor="middle">${i}</text><text x="${x(0) - 7}" y="${y(i) + 4}" text-anchor="end">${i}</text>`,
        );
    }
    const curve = polyline
      ? `<polyline data-function="true" points="${points.map(([a, b]) => `${x(a)},${y(b)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>`
      : '';
    const lines = tangents
      .map(
        ([a, b, k], i) =>
          `<path data-tangent="${i}" data-slope="${k}" d="M${x(a - 1.6)},${y(b - 1.6 * k)} L${x(a + 1.6)},${y(b + 1.6 * k)}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 3"/>`,
      )
      .join('');
    const dots = marks
      .map(
        ([a, b, label], i) =>
          `<circle data-point="${i}" cx="${x(a)}" cy="${y(b)}" r="3" fill="currentColor"/><text x="${x(a) + 7}" y="${y(b) - 7}" font-weight="bold">${label}</text>`,
      )
      .join('');
    const axes = `<text x="${x(extent) + 7}" y="${y(0) - 5}">x</text><text x="${x(0) + 7}" y="${y(extent) - 6}">y</text><text x="${x(0) - 6}" y="${y(0) + 14}" text-anchor="end">0</text>`;
    // Обрезка SVG не требует глобального id, поэтому десятки карточек
    // на одном экране не могут переиспользовать чужой clipPath.
    return `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="График функции" viewBox="0 0 ${width} ${height}" data-xyscale="${scale}"><g fill="currentColor" font-family="Arial,sans-serif" font-size="11">${grid.join('')}${axes}<svg x="${x(-extent)}" y="${y(extent)}" width="${2 * extent * scale}" height="${2 * extent * scale}" viewBox="${x(-extent)} ${y(extent)} ${2 * extent * scale} ${2 * extent * scale}" overflow="hidden">${curve}${lines}</svg>${dots}${extra}</g></svg></div>`;
  }
  function sampleFunction(f, min = -5, max = 5) {
    return range(Math.round((max - min) * 16) + 1).map((i) => {
      const x = min + i / 16;
      return [x, f(x)];
    });
  }
  const signedTerm = (n) => (n < 0 ? `-${-n}` : n > 0 ? `+${n}` : '');
  const linearTex = (k, b) => `${k === 1 ? '' : k === -1 ? '-' : T(k)}x${signedTerm(b)}`;
  const parabolaTex = (a, h, k) => `${a === 1 ? '' : a === -1 ? '-' : T(a)}(x${signedTerm(-h)})^2${signedTerm(k)}`;
  function properties(r, mode) {
    const interval = mode === 'interval' || mode === 'graphInterval' || mode === 'graphExtrema',
      graph = mode === 'graphInterval' || mode === 'graphExtrema';
    const a = r(1, 3),
      b = r(1, 4),
      h = 0,
      k = r(1, 3),
      mid = interval ? 0 : r(-2, 2);
    const specs =
      interval && mode !== 'graphExtrema'
        ? [
            [a, 0, 0, 'возрастает на отрезке'],
            [-b, 0, 0, 'убывает на отрезке'],
            [1, h, k, 'положительна на всём отрезке'],
            [-1, h, -k, 'отрицательна на всём отрезке'],
          ]
        : [
            [a, 0, r(-2, 2), 'возрастающая функция'],
            [-b, 0, r(-2, 2), 'убывающая функция'],
            [1, mid, k, 'имеет точку минимума'],
            [-1, mid, -k, 'имеет точку максимума'],
          ];
    const pairs = specs.map(([s, h, v, label], i) => {
      const formula = i < 2 ? linearTex(s, v) : parabolaTex(s, h, v),
        f = i < 2 ? (x) => s * x + v : (x) => s * (x - h) ** 2 + v;
      return [
        graph ? xyGraph(sampleFunction(f)) : M(`y=${formula}`),
        label,
        `${M(`y=${formula}`)}: ${label}`,
        { s, h, v, type: i < 2 ? 'line' : 'quad', label },
      ];
    });
    return matching(
      r,
      'functions',
      pairs,
      `Установите соответствие между ${graph ? 'графиками' : 'функциями'} и их свойствами${interval ? ' на отрезке ' + M('[-1;1]') : ''}.`,
      graph ? 'Графики' : 'Функции',
      'Свойства',
    );
  }
  function domains(r) {
    const a = r(1, 6),
      b = r(7, 12),
      c = r(2, 8),
      k = r(-4, 5);
    const pairs = [
      [
        M(R`\sqrt{x-${a}}${signedTerm(k)}`),
        M(R`[${a};+\infty)`),
        `Подкоренное выражение ${M(`x-${a}`)} неотрицательно при ${M(`x\\ge ${a}`)}`,
        { min: a },
      ],
      [
        M(R`\sqrt{${b}-x}${signedTerm(k)}`),
        M(R`(-\infty;${b}]`),
        `Под корнем ${M(`${b}-x\\ge0`)}, поэтому ${M(`x\\le${b}`)}`,
        { max: b },
      ],
      [
        M(R`\sqrt{x+${c}}${signedTerm(k)}`),
        M(R`[-${c};+\infty)`),
        `Подкоренное выражение неотрицательно при ${M(`x\\ge-${c}`)}`,
        { min: -c },
      ],
      [
        M(R`\sqrt{-x}${signedTerm(k)}`),
        M(R`(-\infty;0]`),
        `Неравенство ${M('-x\\ge0')} даёт ${M('x\\le0')}`,
        { max: 0 },
      ],
    ];
    return matching(
      r,
      'domains',
      pairs,
      'Установите соответствие между функциями и областями определения.',
      'Функции',
      'Области определения',
    );
  }
  function lineMatches(r, kind) {
    const magnitudes = shuffle(r, [0.5, 1, 1.5, 2, 2.5, 3]);
    const ks = [magnitudes[0], magnitudes[1], -magnitudes[2], -magnitudes[3]],
      bs = [r(1, 3), -r(1, 3), r(1, 3), -r(1, 3)];
    const pairs = ks.map((k, i) => {
      const b = bs[i],
        f = (x) => k * x + b,
        graph = xyGraph(sampleFunction(f)),
        right =
          kind === 'sign'
            ? M(`k${k > 0 ? '>' : '<'}0,\ b${b > 0 ? '>' : '<'}0`)
            : kind === 'derivativeGraph'
              ? xyGraph(sampleFunction(() => k))
              : fmt(k);
      return [
        graph,
        right,
        `Прямая ${k > 0 ? 'возрастает' : 'убывает'}. При изменении x на 2 значение y меняется на ${fmt(2 * k)}. Угловой коэффициент ${fmt(k)}, пересечение с осью Oy имеет ординату ${b}`,
        { k, b, kind },
      ];
    });
    return matching(
      r,
      'lineMatches',
      pairs,
      kind === 'sign'
        ? 'Установите соответствие между графиками линейных функций и знаками коэффициентов k и b.'
        : kind === 'derivativeGraph'
          ? 'Установите соответствие между графиками линейных функций и графиками их производных.'
          : 'Установите соответствие между графиками линейных функций и значениями углового коэффициента (производной).',
      'Графики',
      kind === 'derivativeGraph' ? 'Графики производных' : 'Коэффициенты',
    );
  }
  function parabolaMatches(r) {
    const configs = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    const pairs = configs.map(([a, sgn]) => {
      a *= choose(r, [0.5, 1, 1.5]);
      const b = r(-2, 2),
        c = sgn * r(1, 3),
        f = (x) => a * x * x + b * x + c;
      return [
        xyGraph(sampleFunction(f)),
        M(`a${a > 0 ? '>' : '<'}0,c${c > 0 ? '>' : '<'}0`),
        `Ветви направлены ${a > 0 ? 'вверх' : 'вниз'}, поэтому знак a ${a > 0 ? 'положительный' : 'отрицательный'}. Пересечение с осью Oy: ${c}`,
        { a, b, c },
      ];
    });
    return matching(
      r,
      'parabolaMatches',
      pairs,
      `Установите соответствие между графиками функций ${M('y=ax^2+bx+c')} и знаками коэффициентов a и c.`,
      'Графики',
      'Коэффициенты',
    );
  }
  function tangentMatches(r, single) {
    let pairs,
      graph = '';
    if (single) {
      const a = choose(r, [0.5, 1]),
        b = r(1, 3),
        d = r(-1, 1),
        f = (x) => (a * x * x * x) / 3 - b * x + d,
        xs = [-3, -1, 0, 2],
        slopes = xs.map((x) => a * x * x - b);
      graph = xyGraph(sampleFunction(f), {
        extent: 6,
        marks: xs.map((x, i) => [x, f(x), letters[i]]),
        tangents: xs.map((x, i) => [x, f(x), slopes[i]]),
      });
      pairs = xs.map((x, i) => [
        letters[i],
        fmt(slopes[i]),
        `В точке ${letters[i]} угловой коэффициент касательной равен ${fmt(slopes[i])}`,
        { a, b, d, x, slope: slopes[i] },
      ]);
    } else {
      const slopes = shuffle(r, [-3, -2, -1, -0.5, 0.5, 1, 2, 3]).slice(0, 4);
      pairs = slopes.map((k) => {
        const h = r(-2, 2),
          v = r(-2, 2),
          a = choose(r, [0.25, 0.5, -0.25, -0.5]),
          f = (x) => a * (x - h) ** 2 + k * (x - h) + v;
        return [
          xyGraph(sampleFunction(f), { marks: [[h, v, 'T']], tangents: [[h, v, k]] }),
          fmt(k),
          `Касательная проходит через T и при изменении абсциссы на 2 её ордината меняется на ${fmt(2 * k)}. Производная равна ${fmt(k)}`,
          { a, h, v, k },
        ];
      });
    }
    return matching(
      r,
      'tangentMatches',
      pairs,
      (single
        ? `График функции и касательные в отмеченных точках.` + graph
        : `Графики функций и касательные в отмеченных точках.`) + ' Установите соответствие со значениями производных.',
      single ? 'Точка' : 'Графики',
      'Производные',
    );
  }
  function periodMatches(r, kind) {
    const configs = {
      torque: ['крутящий момент двигателя', 'об/мин', 'Н·м', 100, 10, 500],
      engine: ['температура двигателя', 'мин', '°C', 60, 5, 1],
      stock: ['цена акции', 'день', 'руб.', 100, 2, 1],
      coal: ['добыча угля', 'год', 'млн т', 100, 5, 1],
      population: ['прирост населения', 'год', 'тыс. чел.', 300, 10, 1],
      pressure: ['атмосферное давление', 'день', 'мм рт. ст.', 752, 1, 1],
      sales: ['продажи холодильников', 'месяц', 'шт.', 200, 20, 1],
      water: ['потребление воды', 'час', 'куб. м/ч', 40, 4, 2],
      pulse: ['пульс гимнаста', 'мин', 'уд./мин', 110, 5, 1],
    };
    const [title, xLabel, yLabel, base, step, xStep] = configs[kind];
    const patterns = shuffle(r, [0, 1, 2, 3]),
      series = [],
      pairs = [];
    const first = r(0, 2) * xStep;
    patterns.forEach((type, i) => {
      const a = base + r(-2, 2) * step,
        d = r(1, 3) * step;
      const values =
        type === 0
          ? [a, a + d, a + 2 * d]
          : type === 1
            ? [a, a - d, a - 2 * d]
            : type === 2
              ? [a, a, a]
              : [a, a + d, a - d];
      const xs = range(3).map((j) => first + (i * 3 + j) * xStep);
      series.push(...values);
      const descriptions = [
        'величина росла на протяжении всего периода',
        'величина уменьшалась на протяжении всего периода',
        'значение не менялось',
        'сначала величина увеличилась, затем уменьшилась',
      ];
      pairs.push([
        `${xs[0]}–${xs[2]}`,
        descriptions[type],
        `${xs[0]}–${xs[2]}: значения ${values.map(fmt).join(', ')}, ${descriptions[type]}`,
        { xs, values, type },
      ]);
    });
    return matching(
      r,
      'periodMatches',
      pairs,
      `На графике показаны учебные данные о том, как менялась величина «${title}».` +
        plot(
          range(12).map((i) => first + i * xStep),
          series,
          { xLabel, yLabel, step },
        ) +
        '<p>Поставьте в соответствие каждому указанному интервалу характеристику изменения величины.</p>',
      'Интервалы',
      'Характеристики',
    );
  }
  function births(r) {
    const girls = [],
      boys = [],
      pairs = [];
    const patterns = shuffle(r, [0, 1, 2, 3]);
    patterns.forEach((type, i) => {
      const a = r(45, 65),
        diffs = type === 0 ? [2, 3, 4] : type === 1 ? [-2, -3, -4] : type === 2 ? [4, 0, 4] : [-4, 3, -2];
      const g = [a, a + r(-5, 5), a + r(-5, 5)],
        b = g.map((v, j) => v + diffs[j]);
      girls.push(...g);
      boys.push(...b);
      const descriptions = [
        'мальчиков во все три месяца было больше',
        'девочек во все три месяца было больше',
        'в одном из месяцев число мальчиков и девочек совпало',
        'в одном месяце больше мальчиков, в двух остальных — девочек',
      ];
      pairs.push([
        `Месяцы ${i * 3 + 1}–${i * 3 + 3}`,
        descriptions[type],
        `Разности (мальчики минус девочки): ${diffs.join(', ')}`,
        { g, b, type },
      ]);
    });
    // Два ряда в одной таблице и две согласованные линии на одном масштабе.
    const all = [...girls, ...boys],
      min = Math.min(...all) - 3,
      max = Math.max(...all) + 3,
      width = 540,
      height = 326,
      left = 50,
      right = 16,
      top = 28,
      bottom = 50,
      x = (i) => left + ((width - left - right) * i) / 11,
      y = (v) => top + ((max - v) * (height - top - bottom)) / (max - min);
    const grid = range(max - min + 1, min)
      .map(
        (v) =>
          `<path d="M${left},${y(v)} H${width - right}" stroke="currentColor" opacity=".14"/>${v % 2 === 0 ? `<text x="${left - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>` : ''}`,
      )
      .join('');
    const plotSeries = (vs, dashed, seriesName) =>
      `<polyline points="${vs.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" stroke="currentColor" stroke-width="2" ${dashed ? 'stroke-dasharray="5 4"' : ''} fill="none"/>` +
      vs
        .map(
          (v, i) =>
            `<${dashed ? 'rect' : 'circle'} data-series="${seriesName}" data-index="${i}" data-value="${v}" ${dashed ? `x="${x(i) - 3}" y="${y(v) - 3}" width="6" height="6"` : `cx="${x(i)}" cy="${y(v)}" r="3"`} fill="currentColor"/>`,
        )
        .join('');
    const graph = `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Число родившихся мальчиков и девочек" viewBox="0 0 ${width} ${height}" data-plot="true" data-min="${min}" data-max="${max}" data-top="${top}" data-bottom="${height - bottom}"><g fill="currentColor" font-size="12" font-family="Arial,sans-serif">${grid}${range(
      12,
    )
      .map((i) => `<text x="${x(i)}" y="${height - bottom + 18}" text-anchor="middle">${i + 1}</text>`)
      .join(
        '',
      )}<text x="${left}" y="15">Рождений</text>${plotSeries(boys, false, 'boys')}${plotSeries(girls, true, 'girls')}</g></svg><p>Сплошная линия с кругами — мальчики; штриховая с квадратами — девочки.</p></div>`;
    return matching(
      r,
      'births',
      pairs,
      'На графике представлены условные данные о числе рождений в роддоме по месяцам.' +
        graph +
        '<p>Установите соответствие между периодами и характеристиками.</p>',
      'Периоды',
      'Характеристики',
    );
  }
  function derivativeInterval(r) {
    const h = r(2, 4),
      k = r(2, 4),
      a = r(1, 2);
    const segments = [
      { xs: [-5, -4, -3], ys: [h, h + a, h] },
      { xs: [-2, -1, 0], ys: [-k, -k - a, -k] },
      { xs: [1, 2, 3], ys: [-a, 0, a] },
      { xs: [4, 5, 6], ys: [a, 0, -a] },
    ];
    const pairs = segments.map((seg, i) => [
      M(`(${seg.xs[0]};${seg.xs.at(-1)})`),
      [
        'функция положительна во всех точках интервала',
        'функция отрицательна во всех точках интервала',
        'производная положительна во всех точках интервала',
        'производная отрицательна во всех точках интервала',
      ][i],
      `На указанном участке ординаты ${seg.ys.join(', ')}`,
      { ...seg, type: i },
    ]);
    const pts = segments.flatMap((seg) => seg.xs.map((x, i) => [x, seg.ys[i]]));
    return matching(
      r,
      'derivativeInterval',
      pairs,
      `На рисунке изображён график функции. Установите соответствие между интервалами и характеристиками.` +
        xyGraph(pts, { extent: 7 }),
      'Интервалы',
      'Характеристики',
    );
  }
  function derivativePoints(r) {
    const a = r(1, 4),
      offset = r(-2, 2),
      scale = r(1, 2),
      f = (x) => a * Math.sin((Math.PI * (x - offset)) / (2 * scale));
    const xs = [-3, -2, -1, 0].map((x) => x * scale + offset),
      vals = xs.map(f),
      labels = [
        'функция положительна, производная равна нулю',
        'функция равна нулю, производная отрицательна',
        'функция отрицательна, производная равна нулю',
        'функция равна нулю, производная положительна',
      ];
    const pairs = xs.map((x, i) => [
      letters[i],
      labels[i],
      `В точке ${letters[i]} ${labels[i]}`,
      { x, a, offset, scale, type: i },
    ]);
    return matching(
      r,
      'derivativePoints',
      pairs,
      `На графике функции отмечены точки. Установите соответствие между каждой точкой и характеристикой функции и её производной.` +
        xyGraph(sampleFunction(f, -9, 9), {
          extent: 9,
          scale: 15,
          marks: xs.map((x, i) => [x, vals[i], letters[i]]),
        }),
      'Точки',
      'Характеристики',
    );
  }
  function income(r) {
    const months = ['Январь', 'Февраль', 'Март', 'Апрель'],
      base = r(90, 130),
      types = shuffle(r, [0, 1, 2, 3]);
    const rows = types.map((type, i) => {
      const d = r(5, 20);
      return type === 0
        ? [months[i], base + d, base]
        : type === 1
          ? [months[i], base, base + d]
          : type === 2
            ? [months[i], base, base]
            : [months[i], base + 2 * d, base];
    });
    const pairs = rows.map((row, i) => [
      row[0],
      types[i] === 0
        ? 'прибыль'
        : types[i] === 1
          ? 'убыток'
          : types[i] === 2
            ? 'доход равен расходу'
            : 'доход больше расхода',
      `Доход ${row[1]}, расход ${row[2]}`,
    ]);
    // Характеристики прибыли двух месяцев должны различаться однозначно.
    const first = types.indexOf(0),
      last = types.indexOf(3);
    rows[first][1] = base + r(1, 5);
    rows[last][1] = base + r(15, 30);
    pairs[first][1] = 'положительная прибыль, меньшая из двух положительных';
    pairs[last][1] = 'наибольшая прибыль';
    pairs[first][2] = `Прибыль ${rows[first][1] - base}`;
    pairs[last][2] = `Прибыль ${rows[last][1] - base}`;
    return matching(
      r,
      'income',
      pairs,
      `В таблице доходы и расходы фирмы (в тыс. руб.).` +
        table([['Месяц', 'Доход', 'Расход'], ...rows]) +
        '<p>Установите соответствие между месяцами и характеристиками.</p>',
      'Месяцы',
      'Характеристики',
      { data: rows },
    );
  }
  bind(7, {
    'properties--2969870b04': (r) => properties(r, 'global'),
    'properties--291517978f': (r) => properties(r, 'interval'),
    'domains--57084d953a': domains,
    'graphs--64490e4cd3': (r) => lineMatches(r, 'derivativeGraph'),
    'graphs--907b13d1f5': (r) => lineMatches(r, 'sign'),
    'graphs--436fe2d9d4': (r) => properties(r, 'graphInterval'),
    'graphs--172394d8d5': (r) => periodMatches(r, 'torque'),
    'graphs--d11a248dcd': (r) => periodMatches(r, 'engine'),
    'graphs--5f3e28b15d': (r) => periodMatches(r, 'stock'),
    'graphs--3f60076af0': derivativeInterval,
    'graphs--a3a23ce53d': (r) => lineMatches(r, 'slope'),
    'graphs--ca6d7351aa': births,
    'graphs--a5eb63603e': births,
    'graphs--91cfca78b5': (r) => periodMatches(r, 'coal'),
    'graphs--f172de3143': (r) => periodMatches(r, 'coal'),
    'graphs--181a8a8758': (r) => periodMatches(r, 'population'),
    'graphs--8f55e17896': (r) => periodMatches(r, 'pressure'),
    'graphs--218eeaeb95': (r) => periodMatches(r, 'pressure'),
    'graphs--270011453f': (r) => periodMatches(r, 'sales'),
    'graphs--51c4202905': (r) => periodMatches(r, 'sales'),
    'graphs--403b8651d9': (r) => periodMatches(r, 'sales'),
    'graphs--53b73d4e12': (r) => periodMatches(r, 'sales'),
    'graphs--a879aba18b': (r) => tangentMatches(r, false),
    'graphs--0ae45ff141': (r) => tangentMatches(r, true),
    'graphs--8c15c25760': parabolaMatches,
    'graphs--240dc22803': (r) => periodMatches(r, 'water'),
    'graphs--e4fbc1a30b': (r) => lineMatches(r, 'slope'),
    'graphs--54e08e8d57': (r) => periodMatches(r, 'pulse'),
    'graphs--4302d92566': derivativePoints,
    'graphs--291517978f': (r) => properties(r, 'graphExtrema'),
    'tables--99d7bbd609': income,
  });

  function statements(r, model, values, description, claims) {
    const items = shuffle(r, claims);
    const answer = items.flatMap((c, i) => (c[1] ? [i + 1] : [])).join('');
    return task(
      model,
      [values, items.map((c) => c[3])],
      description +
        '<p>Выберите все утверждения, которые верны при указанных условиях.</p><div class="ege-stmts">' +
        items.map((c, i) => `<div>${i + 1}) ${c[0]}</div>`).join('') +
        '</div><p>Запишите номера выбранных утверждений без дополнительных символов.</p>',
      answer,
      items.map((c, i) => `${i + 1}) ${c[1] ? 'Верно.' : 'Не следует из условия.'} ${c[2]}`),
      { seq: true, anyOrder: true },
    );
  }
  function temperatureLogic(r) {
    const mid = r(-10, 10),
      lower = mid - r(2, 8),
      higher = mid + r(2, 8);
    const vals = [mid, lower, higher];
    const names = ['в Москве', 'в Архангельске', 'в Махачкале'];
    const desc = `Температура в Москве ${mid} °C, в Архангельске на ${mid - lower} °C ниже, а в Махачкале на ${higher - mid} °C выше московской.`;
    function claim(i, j) {
      return [
        `Температура ${names[i]} выше, чем ${names[j]}.`,
        vals[i] > vals[j],
        `Температуры ${vals[i]} °C и ${vals[j]} °C.`,
        [i, j],
      ];
    }
    return statements(r, 'numericComparisons', vals, desc, [claim(2, 1), claim(1, 0), claim(0, 1), claim(0, 2)]);
  }
  function bounds(r, kind) {
    const configs = {
      russian: ['выпускники класса', 'баллы по русскому языку', r(25, 49), r(70, 98), true],
      social: ['выпускники класса', 'баллы по обществознанию', r(25, 49), r(70, 98), true],
      fish: ['рыбки аквариума', 'длина рыбок в сантиметрах', r(1, 4), r(6, 12), false],
      basket: ['игроки команды', 'рост в сантиметрах', r(170, 183), r(190, 205), false],
    };
    const [name, attribute, lo, hi, exact] = configs[kind];
    const num = r(15, 35),
      width = hi - lo;
    const desc = exact
      ? `В группе ${num} человек (${name}). Известно, что наименьшее значение показателя «${attribute}» равно ${lo}, а наибольшее — ${hi}.`
      : `Исследовали ${num} объектов (${name}). Для каждого значение показателя «${attribute}» строго больше ${lo} и меньше ${hi}.`;
    return statements(r, 'bounds', [lo, hi, exact], desc, [
      [
        `Разность любых двух значений не превышает ${width}.`,
        true,
        'Все значения находятся между указанными границами.',
        'spread',
      ],
      [
        `Среди полученных значений есть число ${hi + 1}.`,
        false,
        'Ни одно значение не может превышать верхнюю границу.',
        'tooHigh',
      ],
      [
        exact ? `Найдётся объект со значением ${lo}.` : `Все значения строго больше ${lo}.`,
        true,
        exact ? 'Нижняя граница достигнута по условию.' : 'Это одно из условий.',
        'lower',
      ],
      [
        `Все значения меньше ${lo + r(1, Math.max(1, width - 1))}.`,
        false,
        exact ? 'Есть объект с наибольшим значением.' : 'Условие допускает значения вплоть до верхней границы.',
        'allLow',
      ],
    ]);
  }
  function ordering(r, names, attribute, description) {
    if (attribute !== 'масса') names = shuffle(r, names);
    const edges = choose(r, [
      [
        [0, 1],
        [1, 2],
        [0, 3],
      ],
      [
        [0, 1],
        [1, 2],
        [1, 3],
      ],
      [
        [0, 1],
        [0, 2],
        [2, 3],
      ],
    ]);
    const upper = Array.from({ length: 4 }, () => Array(4).fill(false));
    edges.forEach(([a, b]) => (upper[a][b] = true));
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) upper[i][j] ||= upper[i][k] && upper[k][j];
    const pairs = range(4).flatMap((i) =>
      range(4)
        .filter((j) => i !== j)
        .map((j) => [i, j]),
    );
    const truth = shuffle(
        r,
        pairs.filter(([i, j]) => upper[i][j]),
      ),
      falsehood = shuffle(
        r,
        pairs.filter(([i, j]) => !upper[i][j]),
      );
    const trueCount = r(1, 3),
      selected = [...truth.slice(0, trueCount), ...falsehood.slice(0, 4 - trueCount)];
    const clause = (i, j) => `Показатель «${attribute}» у объекта «${names[i]}» больше, чем у объекта «${names[j]}».`;
    const claims = selected.map(([i, j]) => [
      clause(i, j),
      upper[i][j],
      upper[i][j]
        ? 'Это напрямую следует из условий или из цепочки установленных сравнений.'
        : 'Условия допускают обратный порядок или равенство этих величин.',
      [i, j],
    ]);
    return statements(
      r,
      'orderLogic',
      [edges, names],
      description + ' ' + edges.map(([i, j]) => clause(i, j)).join(' '),
      claims,
    );
  }
  function treeHeights(r) {
    const a = r(4, 8),
      b = r(1, 3),
      c = r(1, 3),
      values = [a, a + b, a - c],
      names = ['берёзы', 'клёна', 'дуба'],
      desc = `Во дворе школы растут берёза, клён и дуб. Берёза на ${b} м ниже клёна и на ${c} м выше дуба.`;
    const claims = [
      [1, 2],
      [2, 0],
      [0, 1],
      [0, 2],
    ].map(([i, j]) => [
      `Высота ${names[i]} больше высоты ${names[j]}.`,
      values[i] > values[j],
      `Следовательно, клён выше берёзы, а берёза выше дуба.`,
      [i, j],
    ]);
    return statements(r, 'numericComparisons', values, desc, claims);
  }
  function implication(r, context) {
    let [P, Q, Rp, intro] = context;
    const names = [P, Q, Rp];
    const premises = choose(r, [
      [
        [0, 1],
        [1, 2],
      ],
      [
        [0, 1],
        [0, 2],
      ],
    ]);
    const holds = (mask, [a, na, b, nb]) => !Boolean(((mask >> a) & 1) ^ na) || Boolean(((mask >> b) & 1) ^ nb);
    const models = range(8).filter((mask) => premises.every(([a, b]) => holds(mask, [a, 0, b, 0])));
    const candidates = [
      [0, 0, 2, 0],
      [2, 0, 0, 0],
      [2, 1, 0, 1],
      [1, 0, 2, 0],
      [1, 1, 0, 1],
      [0, 1, 1, 1],
      [0, 0, 1, 0],
      [1, 0, 0, 0],
      [2, 0, 1, 0],
    ];
    const isTrue = (rule) => models.every((mask) => holds(mask, rule));
    const yes = shuffle(r, candidates.filter(isTrue)),
      no = shuffle(
        r,
        candidates.filter((rule) => !isTrue(rule)),
      );
    const count = r(1, 3),
      picked = [...yes.slice(0, count), ...no.slice(0, 4 - count)];
    const phrase = (i, neg) => (neg ? `неверно, что ${names[i]}` : names[i]);
    const ruleText = ([a, na, b, nb]) => `Если ${phrase(a, na)}, то ${phrase(b, nb)}.`;
    const desc = intro + ' ' + premises.map(([a, b]) => ruleText([a, 0, b, 0])).join(' ');
    return statements(
      r,
      'implicationLogic',
      [premises],
      desc,
      picked.map((rule) => [
        ruleText(rule),
        isTrue(rule),
        isTrue(rule)
          ? 'Утверждение выполняется при любом сочетании условий, удовлетворяющем двум данным правилам.'
          : 'Есть сочетание, при котором исходные правила выполняются, а это утверждение ложно.',
        rule,
      ]),
    );
  }
  function lessonImplication(r, days) {
    const name = choose(r, ['Аня', 'Лена', 'Миша', 'Петя', 'Оля', 'Коля']);
    return implication(r, [
      `${name} идёт на урок географии`,
      `${name} берёт атлас`,
      `${name} кладёт атлас в рюкзак`,
      `Уроки географии стоят в расписании ${days}. О привычках ученика известно следующее.`,
    ]);
  }
  function setsLogic(r, context, disjoint = false, requireIntersection = false) {
    const [what, A, B] = context,
      total = r(28, 60),
      a = r(8, total - 7),
      b = r(5, disjoint ? total - a : total - 5);
    let min = disjoint ? 0 : Math.max(0, a + b - total, requireIntersection ? 1 : 0),
      max = disjoint ? 0 : Math.min(a, b);
    const desc = `Всего ${total} объектов в группе «${what}». Из них ${a} относятся к группе «${A}», а ${b} — к группе «${B}». ${disjoint ? 'Ни один объект не относится к обеим группам.' : requireIntersection ? 'Есть хотя бы один объект, относящийся к обеим группам.' : 'Обе характеристики могут встречаться у одного объекта.'}`;
    const data = range(max - min + 1, min).map((inter) => [inter, a - inter, b - inter, total - a - b + inter]);
    const at = (type, threshold, op) =>
      data.every((row) => (op === 'ge' ? row[type] >= threshold : row[type] <= threshold));
    const groupNames = [
      'объектов с обеими характеристиками',
      'объектов только первой группы',
      'объектов только второй группы',
      'объектов, не относящихся ни к одной группе',
    ];
    const candidates = [];
    for (let i = 0; i < 4; i++) {
      const vals = data.map((row) => row[i]),
        lo = Math.min(...vals),
        hi = Math.max(...vals);
      for (const [n, op] of [
        [lo, 'ge'],
        [hi, 'le'],
        [hi + 1, 'ge'],
        [lo - 1, 'le'],
      ])
        if (n >= 0) candidates.push([i, n, op]);
    }
    const yes = shuffle(
        r,
        candidates.filter((x) => at(...x)),
      ),
      no = shuffle(
        r,
        candidates.filter((x) => !at(...x)),
      ),
      count = r(1, 3),
      picked = [...yes.slice(0, count), ...no.slice(0, 4 - count)];
    const claims = picked.map(([i, n, op]) => [
      `В группе ${op === 'ge' ? 'не менее' : 'не более'} ${n} ${groupNames[i]}.`,
      at(i, n, op),
      `Число ${groupNames[i]} может быть от ${Math.min(...data.map((row) => row[i]))} до ${Math.max(...data.map((row) => row[i]))}.`,
      [i, n, op],
    ]);
    return statements(r, 'setsLogic', [total, a, b, min, max], desc, claims);
  }
  bind(8, {
    'comparison--1b3a16b2f3': temperatureLogic,
    'comparison--43c5ea21f0': (r) => bounds(r, 'russian'),
    'comparison--47074f0106': (r) => bounds(r, 'social'),
    'comparison--be5a3ba3a2': (r) =>
      ordering(
        r,
        ['Канада', 'Нидерланды', 'Бельгия', 'Швейцария'],
        'число медалей',
        'Четыре сборные участвовали в соревнованиях.',
      ),
    'comparison--bac15e3ef7': (r) =>
      ordering(
        r,
        ['Россия', 'Канада', 'Германия', 'Норвегия'],
        'число медалей',
        'Четыре сборные участвовали в соревнованиях.',
      ),
    'comparison--1b3ce00972': (r) =>
      ordering(r, ['Виктор', 'Денис', 'Егор', 'Андрей'], 'возраст', 'Сравнили возраст четырёх друзей.'),
    'comparison--83cd21f94f': (r) => bounds(r, 'fish'),
    'comparison--4b01cd30e0': (r) =>
      ordering(r, ['жираф', 'верблюд', 'тигр', 'леопард'], 'масса', 'Сравнили массы животных в зоопарке.'),
    'comparison--57b0c39d9d': (r) => bounds(r, 'basket'),
    'comparison--9038ffcc04': treeHeights,
    'comparison--ec03fd5a2b': (r) =>
      ordering(r, ['стеллаж', 'стол', 'проектор', 'ксерокс'], 'цена', 'Фирма приобрела четыре предмета.'),
    'comparison--372dd902e3': (r) =>
      ordering(r, ['стеллаж', 'стол', 'проектор', 'ксерокс'], 'цена', 'Фирма оборудовала кабинет.'),
    'comparison--5ec4e92ee6': (r) =>
      ordering(r, ['стеллаж', 'стол', 'проектор', 'ксерокс'], 'стоимость', 'Фирма приобрела четыре предмета.'),
    'comparison--7085ca4f54': (r) =>
      ordering(
        r,
        ['морс', 'мороженое', 'крабовые палочки', 'рыба'],
        'стоимость покупки',
        'Для праздника купили продукты.',
      ),
    'comparison--48a75944f2': (r) =>
      ordering(r, ['сок', 'мороженое', 'грибы', 'рыба'], 'стоимость покупки', 'Хозяйка купила продукты.'),
    'comparison--0dd4d9bea6': (r) =>
      ordering(r, ['торт', 'ананас', 'сок', 'мясная нарезка'], 'стоимость покупки', 'Хозяйка купила продукты.'),
    'comparison--2793a6733c': (r) =>
      ordering(r, ['торт', 'манго', 'лимонад', 'мясная нарезка'], 'стоимость покупки', 'Хозяйка купила продукты.'),
    'comparison--b792de9f64': (r) =>
      ordering(r, ['стол', 'доска', 'видеопроектор', 'принтер'], 'цена', 'Школа приобрела оборудование.'),
    'comparison--84bd2357da': (r) =>
      ordering(r, ['стол', 'доска', 'компьютер', 'принтер'], 'цена', 'Школа приобрела оборудование.'),
    'comparison--fa7773e99b': (r) =>
      ordering(r, ['стол', 'доска', 'магнитофон', 'принтер'], 'цена', 'Школа приобрела оборудование.'),
    'comparison--a096bf961e': (r) =>
      ordering(r, ['стол', 'доска', 'принтер', 'проектор'], 'цена', 'Школа приобрела оборудование.'),
    'comparison--286d7093f1': (r) =>
      ordering(
        r,
        ['дом №1', 'дом №2', 'дом №3', 'дом №4'],
        'число этажей',
        'В районе сравнили этажность четырёх домов.',
      ),
    'implication--a2475b8224': (r) => lessonImplication(r, 'по вторникам и четвергам'),
    'implication--d04de043f7': (r) => lessonImplication(r, 'по вторникам и пятницам'),
    'implication--de7ff7469d': (r) => lessonImplication(r, 'по понедельникам и средам'),
    'implication--a6bbbe2f27': (r) => lessonImplication(r, 'по средам и пятницам'),
    'implication--778955532b': (r) =>
      implication(r, [
        'музыкант выступает на концерте',
        'музыкант берёт гитару',
        'музыкант берёт медиатор',
        'Гитарист рассказал о своих привычках.',
      ]),
    'implication--1d3915c37e': (r) =>
      implication(r, [
        'Игорь едет на работу на велосипеде',
        'Игорь берёт шлем',
        'Игорь проверяет крепление шлема',
        'Известны привычки Игоря.',
      ]),
    'implication--c789e07699': (r) =>
      implication(r, [
        'Надя едет к бабушке в деревню',
        'Надя заплетает косы',
        'Надя берёт резинки для волос',
        'О привычках Нади известно следующее.',
      ]),
    'implication--e0dca315d7': (r) =>
      implication(r, [
        'учитель проводит урок математики',
        'учитель приносит тетради',
        'учитель берёт ручку',
        'О школьном учителе известно следующее.',
      ]),
    'implication--b61f558490': (r) =>
      implication(r, [
        'учитель проводит урок физики',
        'учитель берёт лабораторный журнал',
        'учитель приносит ручку',
        'О школьном учителе известно следующее.',
      ]),
    'implication--239038fffc': (r) =>
      implication(r, [
        'кошка сидит на заборе',
        'собака лает',
        'хозяин выходит во двор',
        'Владелец дома заметил следующие закономерности.',
      ]),
    'implication--2ca042e573': (r) =>
      implication(r, [
        'сотрудник отдыхает на курорте',
        'сотрудник берёт отпуск',
        'сотрудник уведомляет начальника',
        'В организации действуют следующие правила.',
      ]),
    'implication--2600727722': (r) =>
      implication(r, [
        'спортсмен побил мировой рекорд на Олимпиаде',
        'спортсмен побил олимпийский рекорд',
        'результат спортсмена внесён в протокол',
        'Для рассматриваемых соревнований установлены следующие правила.',
      ]),
    'implication--2b213b4034': (r) =>
      implication(r, [
        'на карте достаточно баллов',
        'покупатель получает статус участника акции',
        'покупатель получает уведомление',
        'В магазине действуют правила программы лояльности.',
      ]),
    'implication--f6adf904d7': (r) =>
      implication(r, [
        'в доме больше пяти этажей',
        'в доме оборудован лифт',
        'в доме предусмотрено техническое обслуживание лифта',
        'В рассматриваемом районе действуют правила.',
      ]),
    'sets--f68e5702cd': (r) => setsLogic(r, ['дни отпуска', 'посещение пляжа', 'посещение смотровой площадки']),
    'sets--f02fbda377': (r) => setsLogic(r, ['воздушные шарики', 'жёлтые', 'с рисунком']),
    'sets--28176af4bb': (r) => setsLogic(r, ['учащиеся', 'булочка на завтрак', 'сочень на обед'], true),
    'sets--79f8e05d31': (r) => setsLogic(r, ['дачники', 'выращивает виноград', 'выращивает груши'], false, true),
    'sets--d685a6814d': (r) => setsLogic(r, ['пользователи', 'пользуется ВКонтакте', 'пользуется Одноклассниками']),
    'sets--527dfd63a7': (r) => setsLogic(r, ['дети лагеря', 'купался на речке', 'плавал в бассейне'], true),
    'sets--6ea18a58da': (r) => setsLogic(r, ['жители дома', 'работает', 'учится'], false, true),
    'sets--57689dd9d9': (r) => setsLogic(r, ['кексы', 'с кокосовой стружкой', 'с сахарной пудрой']),
    'sets--63be31aa32': (r) => setsLogic(r, ['кружки чая', 'с сахаром', 'с лимоном']),
    'sets--4c841c63a3': (r) => setsLogic(r, ['сотрудники', 'отдыхал в Крыму', 'отдыхал в Сочи'], true),
    'sets--b524915083': (r) => setsLogic(r, ['автомобили', 'нужно заменить колодки', 'нужно заменить фильтр']),
    'sets--3a9afbfe36': (r) => setsLogic(r, ['печенья', 'с корицей', 'с сахарной пудрой']),
    'sets--12ad134429': (r) =>
      setsLogic(
        r,
        ['школьники города', 'зарегистрирован во ВКонтакте', 'зарегистрирован в Одноклассниках'],
        false,
        true,
      ),
    'sets--bacaec56ae': (r) => setsLogic(r, ['сотрудники', 'знает английский', 'знает французский']),
    'sets--fdfec10301': (r) => setsLogic(r, ['сотрудники', 'был на курсах', 'поедет на стажировку'], true),
    'sets--5b9f501295': (r) => setsLogic(r, ['студенты', 'сдал экономику', 'сдал английский']),
    'sets--e4d48fe02c': (r) =>
      setsLogic(r, ['ученики', 'посещает биологический кружок', 'посещает географический кружок']),
    'sets--8d3ab713eb': (r) =>
      setsLogic(r, ['школьники', 'посетил первый спектакль', 'посетил второй спектакль'], true),
    'sets--058d009aeb': (r) => setsLogic(r, ['школьники', 'поехал в Ярославль', 'поехал во Владимир'], true),
  });

  function axis(points) {
    const min = Math.min(-1, Math.floor(Math.min(...points.map((p) => p[0]))) - 1),
      max = Math.max(1, Math.ceil(Math.max(...points.map((p) => p[0]))) + 1),
      w = 520,
      h = 92,
      left = 28,
      right = 24,
      y = 47,
      x = (v) => left + ((v - min) * (w - left - right)) / (max - min);
    const ticks = range(max - min + 1, min)
      .map(
        (v) =>
          `<path d="M${x(v)},${y - 5} v10" stroke="currentColor"/><text x="${x(v)}" y="${y + 21}" text-anchor="middle">${v}</text>`,
      )
      .join('');
    return `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Числовая прямая" viewBox="0 0 ${w} ${h}" data-axis-min="${min}" data-axis-max="${max}" data-axis-left="${left}" data-axis-right="${w - right}"><g fill="currentColor" font-family="Arial,sans-serif" font-size="13"><path d="M${left},${y} H${w - 10} l-7,-4 v8 l7,-4" fill="none" stroke="currentColor" stroke-width="1.7"/>${ticks}${points.map(([v, label], i) => `<circle data-axis-value="${v}" data-axis-label="${label}" cx="${x(v)}" cy="${y}" r="3.4"/><text x="${x(v)}" y="${y - (i % 2 ? 25 : 10)}" text-anchor="middle" font-weight="bold">${label}</text>`).join('')}</g></svg></div>`;
  }
  const interval = (a, b, left, right) => M(`${left ? '[' : '('}${a};${b}${right ? ']' : ')'}`);
  function inequalityPairs(r, kind) {
    const roots = shuffle(r, range(9, -4))
        .slice(0, 4)
        .sort((a, b) => a - b),
      a = roots[0],
      b = roots[1],
      c = roots[2],
      d = roots[3];
    const factor = (n) => `(x${signedTerm(-n)})`,
      expanded = (a, b) =>
        `x^2${-(a + b) === 0 ? '' : -(a + b) === 1 ? '+x' : -(a + b) === -1 ? '-x' : `${signedTerm(-(a + b))}x`}${signedTerm(a * b)}`;
    const pairs = [];
    function push(text, sol, explain, data) {
      pairs.push([M(text), M(sol), explain, data]);
    }
    const left = (n) => R`(-\infty;${n}`,
      right = (n) => R`${n};+\infty)`;
    if (kind === 'linear') {
      const ks = range(4).map(() => r(2, 8));
      [a, b, c, d].forEach((root, i) => {
        const k = i % 2 ? -ks[i] : ks[i],
          greater = i < 2,
          relation = greater ? '\\gt' : '\\lt',
          positive = greater === k > 0;
        push(
          `${linearTex(k, -k * root)}${relation}0`,
          positive ? `(${right(root)}` : `${left(root)})`,
          `Переносим свободное слагаемое и делим на ${k}. ${k < 0 ? 'Знак при делении меняется.' : 'Знак сохраняется.'}`,
          { kind: 'linear', k, root, greater, positive },
        );
      });
    } else if (kind === 'exponential') {
      const base = r(2, 7);
      [a, b, c, d].forEach((root, i) => {
        const small = i % 2 === 1,
          ge = i < 2,
          B = small ? R`\left(\dfrac1{${base}}\right)` : String(base),
          positive = ge !== small,
          sign = ge ? '\\ge' : '\\le';
        push(
          `${B}^x${sign}${B}^{${root}}`,
          positive ? `[${right(root)}` : `${left(root)}]`,
          `Основание ${small ? 'меньше' : 'больше'} единицы, поэтому показательная функция ${small ? 'убывает' : 'возрастает'}. Сравниваем показатели.`,
          { kind: 'exp', base, small, root, ge, positive },
        );
      });
    } else if (kind === 'logarithm') {
      const base = r(2, 5),
        k = r(1, 2),
        threshold = base ** k;
      [a, b, c, d].forEach((root, i) => {
        const small = i % 2 === 1,
          ge = i < 2,
          B = small ? R`\frac1{${base}}` : String(base),
          exp = small ? -k : k,
          positive = ge !== small;
        push(
          R`\log_{${B}}${factor(root)} ${ge ? '\\ge' : '\\le'} ${exp}`,
          positive ? `[${right(root + threshold)}` : `(${root};${root + threshold}]`,
          `ОДЗ: x>${root}. Сравниваем аргумент с ${threshold}, ${small ? 'меняя знак неравенства' : 'сохраняя знак неравенства'}.`,
          { kind: 'log', root, threshold, small, ge, positive },
        );
      });
    } else if (kind === 'quadratic' || kind === 'factors') {
      const ab = [
        [a, b],
        [a, c],
        [b, d],
        [c, d],
      ];
      ab.forEach(([u, v], i) => {
        const inside = i % 2 === 0,
          closed = kind === 'quadratic',
          expr = kind === 'quadratic' ? expanded(u, v) : factor(u) + factor(v),
          op = inside ? (closed ? '\\le' : '\\lt') : closed ? '\\ge' : '\\gt',
          sol = inside
            ? `${closed ? '[' : '('}${u};${v}${closed ? ']' : ')'}`
            : `${left(u)}${closed ? ']' : ')'}\\cup${closed ? '[' : '('}${right(v)}`;
        push(
          `${expr}${op}0`,
          sol,
          `Нули ${u} и ${v}. Старший коэффициент положительный, поэтому выражение отрицательно между корнями и положительно вне их. ${closed ? 'Корни включаем.' : 'Корни исключаем.'}`,
          { kind: 'quadratic', u, v, inside, closed },
        );
      });
    } else {
      const configs = [
        [a, b, true],
        [a, c, false],
        [b, d, true],
        [c, d, false],
      ];
      configs.forEach(([u, v, inside]) => {
        push(
          R`\dfrac{${factor(u)}}{${factor(v)}}${inside ? '\\lt' : '\\gt'}0`,
          inside ? `(${u};${v})` : `${left(u)})\\cup(${right(v)}`,
          `Числитель обращается в ноль при x=${u}, знаменатель при x=${v} не определён. Знаки множителей различны между ними и одинаковы вне промежутка.`,
          { kind: 'rational', u, v, inside },
        );
      });
    }
    return matching(
      r,
      'inequalityMatches',
      pairs,
      'Установите соответствие между неравенствами и множествами их решений.',
      'Неравенства',
      'Решения',
    );
  }
  function numericExpressions(r, kind) {
    let m, n, text, source, exprs;
    if (kind === 'two') {
      m = r(2, 7) / 10;
      n = r(15, 28) / 10;
      text = 'На числовой прямой отмечены m и n.';
      source = [
        [m, 'm'],
        [n, 'n'],
      ];
      exprs = [
        [R`m-n`, m - n],
        [R`mn`, m * n],
        [R`m^2+n^2`, m * m + n * n],
        [R`-\dfrac1m`, -1 / m],
      ];
    } else if (kind === 'one') {
      m = r(22, 79) / 100;
      text = 'На числовой прямой отмечено число m.';
      source = [[m, 'm']];
      exprs = [
        ['m-1', m - 1],
        ['m^2', m * m],
        ['4m', 4 * m],
        [R`-\dfrac1m`, -1 / m],
      ];
    } else if (kind === 'root') {
      const k = r(21, 79) / 100;
      m = Math.sqrt(k);
      text = `Число ${M(R`m=\sqrt{${T(k)}}`)}.`;
      source = [];
      exprs = [
        ['m-1', m - 1],
        ['m^2', m * m],
        ['4m', 4 * m],
        [R`-\dfrac1m`, -1 / m],
      ];
    } else if (kind === 'log') {
      const base = r(2, 5),
        k = r(base + 1, base * base - 1);
      m = Math.log(k) / Math.log(base);
      text = `Число ${M(R`m=\log_${base}${k}`)}.`;
      source = [];
      exprs = [
        ['m-2', m - 2],
        ['m^2', m * m],
        [R`\sqrt m-1`, Math.sqrt(m) - 1],
        [R`\dfrac5m`, 5 / m],
      ];
    } else {
      const k = r(2, 7),
        a = r(12, 19),
        b = r(27, 39);
      text = 'Рассмотрите указанные числовые выражения.';
      source = [];
      exprs = [
        [R`\sqrt{0{,}${k}}`, Math.sqrt(k / 10)],
        [R`\log_2${r(5, 6)}`, 0],
        [R`\dfrac{${a}}7`, a / 7],
        [R`\sqrt{${b}}`, Math.sqrt(b)],
      ];
      const logArg = Number(exprs[1][0].slice(-1));
      exprs[1][1] = Math.log2(logArg);
      exprs[2] = [R`\dfrac{${r(22, 27)}}7`, 0];
      exprs[2][1] = Number(exprs[2][0].match(/\{(\d+)\}/)[1]) / 7;
    }
    return { m, n, text, source, exprs };
  }
  function axisMatches(r, kind, points) {
    let data;
    for (let i = 0; i < 2000; i++) {
      data = numericExpressions(r, kind);
      const vs = data.exprs.map((x) => x[1]),
        all = [...vs, ...data.source.map((p) => p[0])].sort((a, b) => a - b);
      const bins = new Set(vs.map(Math.floor));
      if (
        bins.size === 4 &&
        vs.every((v) => Math.abs(v - Math.round(v)) > 0.03) &&
        (!points || all.slice(1).every((v, k) => v - all[k] > 0.15))
      )
        break;
      data = null;
    }
    if (!data) throw Error('Не удалось построить раздельные интервалы');
    const { text, source, exprs } = data;
    const pairs = points
      ? [...exprs]
          .sort((a, b) => a[1] - b[1])
          .map(([expr, v], i) => [
            letters[i],
            M(expr),
            `${M(expr)} приблизительно равно ${fmt(Math.round(v * 100) / 100)}`,
            { expr, v },
          ])
      : exprs.map(([expr, v]) => [
          M(expr),
          interval(Math.floor(v), Math.floor(v) + 1, true, true),
          `${M(expr)} приблизительно равно ${fmt(Math.round(v * 100) / 100)}, значит принадлежит указанному отрезку`,
          { expr, v },
        ]);
    const marked = points ? [...source, ...pairs.map((p, i) => [p[3].v, letters[i]])] : source;
    const graph = marked.length ? axis(marked) : '';
    return matching(
      r,
      'axisMatches',
      pairs,
      text +
        graph +
        `<p>Установите соответствие между ${points ? 'точками на числовой прямой и их координатами' : 'числовыми выражениями и отрезками, которым они принадлежат'}.</p>`,
      points ? 'Точки' : 'Числа',
      points ? 'Числа' : 'Отрезки',
      { data: { kind, m: data.m, n: data.n, points, source, marked } },
    );
  }
  bind(18, {
    'inequalities--a77db08132': (r) => inequalityPairs(r, 'rational'),
    'inequalities--26b7daf59c': (r) => inequalityPairs(r, 'quadratic'),
    'inequalities--c62a2d9b98': (r) => inequalityPairs(r, 'linear'),
    'inequalities--9813719db5': (r) => inequalityPairs(r, 'logarithm'),
    'inequalities--833bda9d4e': (r) => inequalityPairs(r, 'factors'),
    'inequalities--9466698365': (r) => inequalityPairs(r, 'exponential'),
    'number_intervals--4107ed8b4e': (r) => axisMatches(r, 'two', false),
    'number_intervals--0fb7c11126': (r) => axisMatches(r, 'root', false),
    'number_intervals--4a48f11b2a': (r) => axisMatches(r, 'log', false),
    'number_intervals--6988135194': (r) => axisMatches(r, 'one', false),
    'number_intervals--efb27df8b6': (r) => axisMatches(r, 'numbers', false),
    'axis_points--012e67492d': (r) => axisMatches(r, 'two', true),
    'axis_points--e52b09591f': (r) => axisMatches(r, 'root', true),
    'axis_points--9bb6bfe781': (r) => axisMatches(r, 'log', true),
    'axis_points--a395f58977': (r) => axisMatches(r, 'one', true),
    'axis_points--62e8dce491': (r) => axisMatches(r, 'numbers', true),
  });
})();
