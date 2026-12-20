/* Собственные задачи на клетчатую бумагу и геометрию. Чертежи строятся
   из координат и размеров той же фигуры, которая участвует в расчёте. */
(function () {
  'use strict';
  const { register, coordinate } = window.EGE_BASE_GENERATORS;
  const R = String.raw,
    M = (s) => `$${s}$`,
    L = (s) => `$$${s}$$`;
  const fmt = (n) => String(Math.round(n * 1e8) / 1e8).replace('.', ',');
  const T = (n) => fmt(n).replace(',', '{,}');
  const choose = (r, a) => a[r(0, a.length - 1)],
    range = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start),
    sum = (a) => a.reduce((x, y) => x + y, 0);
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
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const area = (pts) =>
    Math.abs(sum(pts.map((p, i) => p[0] * pts[(i + 1) % pts.length][1] - p[1] * pts[(i + 1) % pts.length][0]))) / 2;
  const triple = (r) => {
    const [a, b, c] = choose(r, [
        [3, 4, 5],
        [5, 12, 13],
        [7, 24, 25],
        [8, 15, 17],
        [9, 40, 41],
        [12, 35, 37],
        [20, 21, 29],
      ]),
      k = r(1, 10);
    return [a * k, b * k, c * k];
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]],
    sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul = (a, k) => [a[0] * k, a[1] * k];
  const unit = (a) => mul(a, 1 / Math.hypot(...a));
  function geom(points, config = {}) {
    const {
      paths = [],
      circles = [],
      labels = [],
      grid = false,
      shade = [],
      dashed = [],
      angles = [],
      heightRatio = 0.76,
      width = 420,
      original = null,
    } = config;
    const extraPts = [];
    circles.forEach((c) =>
      extraPts.push([c.center[0] - c.radius, c.center[1] - c.radius], [c.center[0] + c.radius, c.center[1] + c.radius]),
    );
    const all = [...Object.values(points), ...extraPts];
    let minX = Math.min(...all.map((p) => p[0])),
      maxX = Math.max(...all.map((p) => p[0])),
      minY = Math.min(...all.map((p) => p[1])),
      maxY = Math.max(...all.map((p) => p[1]));
    if (grid) {
      minX = Math.floor(minX) - 1;
      maxX = Math.ceil(maxX) + 1;
      minY = Math.floor(minY) - 1;
      maxY = Math.ceil(maxY) + 1;
    }
    const h = Math.round(width * heightRatio),
      pad = 36,
      scale = Math.min((width - 2 * pad) / Math.max(maxX - minX, 1), (h - 2 * pad) / Math.max(maxY - minY, 1)),
      cx = (minX + maxX) / 2,
      cy = (minY + maxY) / 2;
    const screen = (p) => [width / 2 + (p[0] - cx) * scale, h / 2 - (p[1] - cy) * scale],
      pt = (name) => (typeof name === 'string' ? points[name] : name),
      poly = (list) => list.map((name) => screen(pt(name)).join(',')).join(' ');
    const gridLines = [];
    if (grid) {
      for (let x = minX; x <= maxX; x++) {
        const [sx, sy] = screen([x, minY]),
          [ex, ey] = screen([x, maxY]);
        gridLines.push(`<path d="M${sx},${sy} L${ex},${ey}" stroke="currentColor" stroke-opacity=".19"/>`);
      }
      for (let y = minY; y <= maxY; y++) {
        const [sx, sy] = screen([minX, y]),
          [ex, ey] = screen([maxX, y]);
        gridLines.push(`<path d="M${sx},${sy} L${ex},${ey}" stroke="currentColor" stroke-opacity=".19"/>`);
      }
    }
    const fills = shade
      .map(
        (item, i) =>
          `<polygon data-shape="${i}" data-vertices="${item.map((name) => pt(name).join(',')).join(' ')}" points="${poly(item)}" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2"/>`,
      )
      .join('');
    const ring = circles
      .map((c, i) => {
        const [x, y] = screen(c.center);
        return `<circle data-circle="${i}" data-radius="${c.radius}" data-center="${c.center.join(',')}" cx="${x}" cy="${y}" r="${c.radius * scale}" fill="${c.fill === 'paper' ? 'var(--fig-bg)' : c.fill ? 'currentColor' : 'none'}" ${c.fill && c.fill !== 'paper' ? 'fill-opacity=".22"' : ''} stroke="currentColor" stroke-width="2"/>`;
      })
      .join('');
    const outlines = paths
      .map(
        (list) =>
          `<polyline points="${poly(list)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
      )
      .join('');
    const hidden = dashed
      .map(
        (list) =>
          `<polyline points="${poly(list)}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4"/>`,
      )
      .join('');
    const marks = angles
      .map(([u, v, w]) => {
        const a = pt(u),
          b = pt(v),
          c = pt(w),
          p = unit(sub(a, b)),
          q = unit(sub(c, b)),
          size = 9 / scale;
        const pts = [add(b, mul(p, size)), add(add(b, mul(p, size)), mul(q, size)), add(b, mul(q, size))];
        return `<polyline points="${poly(pts)}" fill="none" stroke="currentColor" stroke-width="1.4"/>`;
      })
      .join('');
    const center = [cx, cy];
    const tags = Object.entries(points)
      .map(([name, p]) => {
        const [x, y] = screen(p);
        // Точка на оси рисунка должна получить одну позицию подписи во всех браузерах.
        const left = coordinate(p[0]) < coordinate(center[0]);
        const below = coordinate(p[1]) < coordinate(center[1]);
        return (
          `<circle data-gpoint="${esc(name)}" data-xy="${p.join(',')}" ${original ? `data-xyz="${original[name].join(',')}"` : ''} cx="${x}" cy="${y}" r="${name.startsWith('_') ? 0 : 2}" fill="currentColor"/>` +
          (name.startsWith('_')
            ? ''
            : `<text x="${x + (left ? -8 : 8)}" y="${y + (below ? 15 : -7)}" text-anchor="${left ? 'end' : 'start'}">${esc(name)}</text>`)
        );
      })
      .join('');
    const annotations = labels
      .map(([p, text, dx = 0, dy = 0]) => {
        const [x, y] = screen(pt(p));
        return `<text x="${x + dx}" y="${y + dy}" text-anchor="middle">${esc(text)}</text>`;
      })
      .join('');
    return `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Геометрический чертёж" viewBox="0 0 ${width} ${h}" data-geo-scale="${scale}" data-geo-center="${cx},${cy}"><g fill="currentColor" font-family="Arial,sans-serif" font-size="14">${fills}${ring}${gridLines.join('')}${hidden}${outlines}${marks}${tags}${annotations}</g></svg></div>`;
  }
  const polygonPoints = (pts) => Object.fromEntries(pts.map((p, i) => ['_' + i, p]));
  const polygonPath = (pts) => range(pts.length).map((i) => '_' + i);
  function gridPolygon(pts) {
    const names = polygonPath(pts);
    return geom(polygonPoints(pts), { grid: true, shade: [names] });
  }
  function rectangle(w, h) {
    return [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
  }
  function gridArea(r, parts) {
    let pts,
      explain = [];
    const a = r(3, 9),
      b = r(3, 8),
      c = r(2, 5);
    if (parts === 1) {
      const kind = r(0, 2);
      if (kind === 0) {
        pts = rectangle(a, b);
        explain = [`На рисунке прямоугольник со сторонами ${a} и ${b} клеток.`, L(R`${a}\cdot ${b}=${a * b}`)];
      } else if (kind === 1) {
        pts = [
          [0, 0],
          [a, 0],
          [0, b],
        ];
        explain = [`У треугольника основание ${a} и высота ${b}.`, L(R`S=\dfrac{${a}\cdot ${b}}2=${T((a * b) / 2)}`)];
      } else {
        pts = [
          [0, 0],
          [a, 0],
          [a + c, b],
          [c, b],
        ];
        explain = [`У параллелограмма основание ${a}, высота ${b}.`, L(R`S=${a}\cdot ${b}=${a * b}`)];
      }
    } else if (parts === 2) {
      pts = [
        [0, 0],
        [a, 0],
        [a, b],
        [a + c, b],
        [a + c, b + c],
        [0, b + c],
      ];
      explain = [
        `Разобьём фигуру на прямоугольник ${a} на ${b + c} клеток и прямоугольник ${c} на ${c} клеток.`,
        L(R`${a}\cdot ${b + c}+${c}\cdot ${c}=${a * (b + c) + c * c}`),
      ];
    } else {
      pts = [
        [0, 0],
        [a + c, 0],
        [a + c, b],
        [a + 2 * c, b],
        [a + 2 * c, b + c],
        [a, b + c],
        [a, b + 2 * c],
        [0, b + 2 * c],
      ];
      explain = [
        `Разобьём фигуру на три прямоугольника. Нижний имеет размеры ${a + c} на ${b}, средний ${a + 2 * c} на ${c}, верхний ${a} на ${c}.`,
        L(R`${a + c}\cdot ${b}+${a + 2 * c}\cdot ${c}+${a}\cdot ${c}=${area(pts)}`),
      ];
    }
    return task(
      'gridArea',
      [pts],
      `На плане каждая клетка соответствует квадрату со стороной 1 м. Найдите площадь заштрихованного участка в квадратных метрах.` +
        gridPolygon(pts),
      area(pts),
      explain,
    );
  }
  bind(9, {
    'grid--f3bbd9dd48': (r) => {
      const scale = choose(r, [0.5, 1.5, 2, 2.5, 3]),
        d = r(4, 17),
        vertical = r(1, 6),
        diagram = geom(
          { А: [0, 0], Б: [d, 0], _c: [d / 2, vertical] },
          { paths: [['А', 'Б']], dashed: [['А', '_c', 'Б']], labels: [[[d / 2, 0], `${d} см`, 0, 18]] },
        );
      return task(
        'scaleDistance',
        [scale, d],
        `Масштаб карты — в 1 см ${fmt(scale)} км. Расстояние между двумя городами на карте равно ${d} см. Чему равно расстояние между их центрами на местности в километрах?` +
          diagram,
        d * scale,
        [`Каждый сантиметр карты соответствует ${fmt(scale)} км.`, L(R`${d}\cdot ${T(scale)}=${T(d * scale)}`)],
      );
    },
    'grid--de88579946': (r) => {
      const inner = r(1, 3),
        outer = inner * r(2, 4),
        S = r(3, 25) * inner * inner,
        answer = S * ((outer * outer) / (inner * inner) - 1);
      return task(
        'ringArea',
        [inner, outer, S],
        `На клетчатой бумаге изображены два круга с общим центром. Площадь меньшего круга равна ${S}. Найдите площадь кольца.` +
          geom(
            { _o: [0, 0] },
            {
              grid: true,
              circles: [
                { center: [0, 0], radius: outer, fill: true },
                { center: [0, 0], radius: inner, fill: 'paper' },
              ],
            },
          ),
        answer,
        [
          `Радиусы относятся как ${outer}:${inner}. Площади кругов относятся как квадраты радиусов.`,
          L(R`\left(\dfrac{${outer}}{${inner}}\right)^2=${(outer / inner) ** 2}`),
          L(R`${S}\cdot ${(outer / inner) ** 2}-${S}=${answer}`),
        ],
      );
    },
    'grid--ca9c60a5f9': (r) => gridArea(r, 1),
    'grid--de286dc388': (r) => gridArea(r, 2),
    'grid--0e057010f0': (r) => gridArea(r, 3),
    'grid--5311c2fc7d': (r) => {
      const a = r(3, 7),
        b = r(3, 6),
        c = r(1, 3),
        pts = [
          [0, 1],
          [1, 0],
          [a, 0],
          [a + c, 1],
          [a + c, b],
          [a, b + c],
          [2, b + c],
          [0, b],
        ];
      const S = area(pts),
        answer = Math.round(S);
      return task(
        'lakeArea',
        [pts],
        `На схематической карте выделено озеро. Сторона клетки равна 1 км. Оцените его площадь в квадратных километрах с округлением до целого числа.` +
          gridPolygon(pts),
        answer,
        [
          `Площадь охватывающего прямоугольника ${M(`${a + c}\\cdot ${b + c}=${(a + c) * (b + c)}`)} кв. км. Вычтем площади четырёх угловых прямоугольных треугольников.`,
          L(R`S=${(a + c) * (b + c)}-\dfrac{1\cdot1+${c}\cdot1+${c}\cdot${c}+2\cdot${c}}2=${T(S)}`),
          L(`${T(S)}\\approx ${answer}`),
        ],
      );
    },
  });

  function project(p) {
    return [p[0] + 0.55 * p[1], p[2] + 0.32 * p[1]];
  }
  function solidGeom(points, config) {
    const projected = Object.fromEntries(Object.entries(points).map(([k, p]) => [k, project(p)]));
    return geom(projected, { ...config, original: points });
  }
  function rectDiagram(a, b, internal = null) {
    const points = { _a: [0, 0], _b: [a, 0], _c: [a, b], _d: [0, b] },
      paths = [['_a', '_b', '_c', '_d', '_a']],
      labels = [
        [[a / 2, 0], `${fmt(a)}`, 0, 20],
        [[0, b / 2], `${fmt(b)}`, -15, 0],
      ],
      shade = [];
    if (internal) {
      const [w, h] = internal;
      points._e = [(a - w) / 2, (b - h) / 2];
      points._f = add(points._e, [w, 0]);
      points._g = add(points._e, [w, h]);
      points._h = add(points._e, [0, h]);
      shade.push(['_e', '_f', '_g', '_h']);
      labels.push([mid(points._e, points._f), fmt(w), 0, 16], [mid(points._e, points._h), fmt(h), -12, 0]);
    }
    return geom(points, { paths, labels, shade });
  }
  function pylons(r, kind) {
    const [dx, dy, length] = triple(r),
      low = r(2, 7),
      high = low + dy,
      points = { _ground0: [0, 0], _ground1: [dx, 0], _left: [0, high], _right: [dx, low], _foot: [0, low] },
      diagram = geom(points, {
        paths: [['_ground0', '_left', '_right', '_ground1', '_ground0']],
        dashed: [['_foot', '_right']],
        labels: [
          [[dx / 2, 0], `${dx} м`, 0, 18],
          [mid(points._ground1, points._right), `${low} м`, 17, 0],
        ],
        angles: [['_left', '_foot', '_right']],
      });
    if (kind === 'height')
      return task(
        'pylonHeight',
        [dx, length, low],
        `От столба к дому натянут провод длиной ${length} м, закреплённый на стене на высоте ${low} м. Расстояние между домом и столбом ${dx} м. Найдите высоту столба в метрах.` +
          diagram,
        high,
        [
          `Разность высот — катет прямоугольного треугольника, горизонтальный катет ${dx}, гипотенуза ${length}.`,
          L(R`\sqrt{${length}^2-${dx}^2}=\sqrt{${dy * dy}}=${dy}`),
          L(`${low}+${dy}=${high}`),
        ],
      );
    return task(
      'pylonLength',
      [dx, high, low],
      kind === 'conveyor'
        ? `Между двумя зданиями, расстояние между которыми ${dx} м, проложили транспортёр. Его концы закреплены на высотах ${high} и ${low} м. Найдите длину транспортёра в метрах.` +
            diagram
        : `Провод идёт от столба высотой ${high} м до стены, на которой он закреплён на высоте ${low} м. Расстояние по горизонтали ${dx} м. Найдите длину провода в метрах.` +
            diagram,
      length,
      [
        `Разность высот ${M(`${high}-${low}=${dy}`)} м.`,
        L(R`\sqrt{${dx}^2+${dy}^2}=\sqrt{${length * length}}=${length}`),
      ],
    );
  }
  function tiling(r, tile) {
    const w = 2 * r(2, 5),
      h = 2 * r(2, 5),
      u = tile ? choose(r, [10, 20, 25, 50]) : choose(r, [5, 10, 20, 25]),
      v = tile ? u : choose(r, [20, 25, 40, 50]),
      W = w * 100,
      H = h * 100;
    return task(
      'tiling',
      [W, H, u, v],
      tile
        ? `Стену размерами ${w} м на ${h} м облицовывают квадратными плитками со стороной ${u} см. Сколько таких плиток понадобится?` +
            rectDiagram(w, h)
        : `Пол комнаты размерами ${w} м на ${h} м покрывают прямоугольными паркетными дощечками размером ${u} на ${v} см. Сколько дощечек потребуется?` +
            rectDiagram(w, h),
      (W * H) / (u * v),
      [
        `Переведём размеры поверхности в сантиметры: ${W} и ${H}.`,
        L(R`${W}\cdot ${H}=${W * H}`),
        L(R`${u}\cdot ${v}=${u * v}`),
        L(R`${W * H}:${u * v}=${(W * H) / (u * v)}`),
      ],
    );
  }
  function apartment(r, target) {
    const depth = r(3, 5),
      bath = r(3, 5) / 2,
      kitchen = r(3, 5),
      first = r(4, 6),
      second = r(3, 6),
      two = target === 'second',
      length = bath + kitchen + first + (two ? second : 0),
      widths = two ? [bath, kitchen, first, second] : [bath, kitchen, first],
      names = two ? ['Санузел', 'Кухня', 'Комната 1', 'Комната 2'] : ['Санузел', 'Кухня', 'Комната'],
      index = target === 'kitchen' ? 1 : two ? 3 : 2;
    const P = {
        _a: [0, 0],
        _b: [length, 0],
        _c: [length, depth + 1],
        _d: [0, depth + 1],
        _e: [0, 1],
        _f: [length, 1],
      },
      paths = [
        ['_a', '_b', '_c', '_d', '_a'],
        ['_e', '_f'],
      ],
      labels = [
        [[length / 2, 0.5], 'Коридор'],
        [[length / 2, 0], `${fmt(length)} м`, 0, 19],
      ];
    let x = 0;
    widths.forEach((v, i) => {
      labels.push([[x + v / 2, 1 + depth / 2], names[i]]);
      if (i !== index) labels.push([[x + v / 2, 1 + depth], `${fmt(v)} м`, 0, -8]);
      if (i + 1 < widths.length) {
        P[`_part${i}a`] = [x + v, 1];
        P[`_part${i}b`] = [x + v, 1 + depth];
        paths.push([`_part${i}a`, `_part${i}b`]);
      }
      x += v;
    });
    labels.push([[length, 1 + depth / 2], `${depth} м`, 20, 0]);
    const known = widths.filter((_, i) => i !== index),
      answer = widths[index] * depth;
    return task(
      'apartment',
      [widths, depth, index, length],
      `На плане квартиры помещения расположены в один ряд вдоль прямого коридора. Общая длина коридора ${fmt(length)} м. ${widths
        .map((v, i) => (i === index ? '' : `${names[i]} имеет размеры ${fmt(v)} м на ${depth} м.`))
        .filter(Boolean)
        .join(' ')} Найдите площадь помещения «${names[index]}» в квадратных метрах.` +
        geom(P, { paths, labels, width: 520, heightRatio: 0.58 }),
      answer,
      [
        `Все помещения имеют общую глубину ${depth} м. Найдём ширину искомого помещения по длине коридора.`,
        L(`${T(length)}-${known.map(T).join('-')}=${T(widths[index])}`),
        L(R`${T(widths[index])}\cdot ${depth}=${T(answer)}`),
      ],
    );
  }
  function roof(r) {
    const [a, h, s] = triple(r),
      len = r(6, 15),
      w = 2 * a,
      points = {
        А: [0, 0, 0],
        Б: [w, 0, 0],
        В: [w, len, 0],
        Г: [0, len, 0],
        К: [a, 0, h],
        М: [a, len, h],
        _O: [a, 0, 0],
      };
    return task(
      'roof',
      [w, h, len],
      `У дома прямоугольное основание ${w} м на ${len} м. Высота двускатной крыши ${h} м, скаты равны, конёк проходит вдоль стены длиной ${len} м. Найдите площадь двух скатов в квадратных метрах.` +
        solidGeom(points, {
          paths: [
            ['А', 'Б', 'В', 'М', 'К', 'А'],
            ['Б', 'К'],
            ['А', 'Г', 'М'],
          ],
          dashed: [
            ['Г', 'В'],
            ['_O', 'К'],
          ],
          labels: [[project([w / 2, 0, 0]), `${w} м`, 0, 18]],
        }),
      2 * s * len,
      [L(`${w}:2=${a}`), L(R`\sqrt{${a}^2+${h}^2}=${s}`), L(R`2\cdot ${s}\cdot ${len}=${2 * s * len}`)],
    );
  }
  function stairs(r) {
    const n = r(3, 7),
      depth = r(25, 40),
      rise = r(12, 21),
      width = r(75, 110),
      points = {},
      faces = [],
      paths = [];
    for (let i = 0; i < n; i++) {
      const j = i + 1,
        x = i * depth,
        z = i * rise;
      points[`_b${i}`] = [x, 0, z];
      points[`_c${i}`] = [x, 0, z + rise];
      points[`_d${i}`] = [x + depth, 0, z + rise];
      points[`_B${i}`] = [x, width, z];
      points[`_C${i}`] = [x, width, z + rise];
      points[`_D${i}`] = [x + depth, width, z + rise];
      faces.push([`_b${i}`, `_B${i}`, `_C${i}`, `_c${i}`], [`_c${i}`, `_C${i}`, `_D${i}`, `_d${i}`]);
      paths.push([`_b${i}`, `_c${i}`, `_d${i}`]);
    }
    const answer = n * (depth + rise) * width;
    return task(
      'stairs',
      [n, depth, rise, width],
      `На рисунке показаны ${n} ступеней лестницы. Покрасили видимые горизонтальные и вертикальные поверхности каждой ступени. Глубина ступени ${depth} см, высота ${rise} см, ширина лестницы ${width} см. Найдите площадь окрашенной поверхности в квадратных сантиметрах.` +
        solidGeom(points, { shade: faces, paths }),
      answer,
      [
        L(R`${depth}\cdot ${width}=${depth * width}`),
        L(R`${rise}\cdot ${width}=${rise * width}`),
        L(R`(${depth * width}+${rise * width})\cdot ${n}=${answer}`),
      ],
    );
  }
  function fence(r, kind) {
    const a = r(15, 35),
      b = a + r(5, 25),
      P = { _a: [0, 0], _b: [b, 0], _c: [b, a], _d: [0, a] },
      paths = [['_a', '_b', '_c', '_d', '_a']],
      labels = [
        [[b / 2, 0], `${b} м`, 0, 18],
        [[0, a / 2], `${a} м`, -16, 0],
      ];
    let answer,
      desc,
      steps,
      gate = 0;
    if (kind === 'square') {
      P._e = [a, 0];
      P._f = [a, a];
      paths.push(['_e', '_f']);
      answer = 2 * (a + b) + a;
      desc = `Участок имеет форму прямоугольника со сторонами ${a} м и ${b} м. Нужно огородить весь участок и разделить его забором так, чтобы одна часть была квадратом. Найдите суммарную длину забора в метрах.`;
      steps = [
        L(R`2(${a}+${b})=${2 * (a + b)}`),
        `Внутренний забор равен стороне квадрата, то есть ${a} м.`,
        L(`${2 * (a + b)}+${a}=${answer}`),
      ];
    } else if (kind === 'gate') {
      gate = r(2, 5);
      P._f = [Math.floor(b / 2), 0];
      P._g = [Math.floor(b / 2) + gate, 0];
      paths[0] = ['_f', '_a', '_d', '_c', '_b', '_g'];
      answer = 2 * (a + b) - gate;
      desc = `Прямоугольный участок со сторонами ${a} м и ${b} м огораживают забором, оставляя въезд шириной ${gate} м. Какова длина забора в метрах?`;
      steps = [L(R`2(${a}+${b})=${2 * (a + b)}`), L(`${2 * (a + b)}-${gate}=${answer}`)];
    } else {
      paths[0] = ['_a', '_d', '_c', '_b'];
      answer = 2 * a + b;
      desc = `Земельный участок имеет форму прямоугольника со сторонами ${a} м и ${b} м. Одна из длинных сторон проходит вдоль берега, остальные три стороны ограждают. Найдите длину ограды в метрах.`;
      steps = [L(`${a}+${b}+${a}=${answer}`)];
    }
    return task('fence', [a, b, kind, gate], desc + geom(P, { paths, labels }), answer, steps);
  }
  function screen(r, height) {
    const [a, b, c] = triple(r),
      known = height ? a : b,
      result = height ? b : a,
      pts = { _a: [0, 0], _b: [a, 0], _c: [a, b], _d: [0, b] };
    return task(
      'screen',
      [c, known],
      `Диагональ прямоугольного экрана равна ${c} см, ${height ? 'ширина' : 'высота'} — ${known} см. Найдите ${height ? 'высоту' : 'ширину'} экрана в сантиметрах.` +
        geom(pts, {
          paths: [
            ['_a', '_b', '_c', '_d', '_a'],
            ['_a', '_c'],
          ],
          angles: [['_a', '_b', '_c']],
          labels: [[mid(pts._a, pts._c), `${c} см`, 0, -10]],
        }),
      result,
      [
        `Диагональ и стороны экрана образуют прямоугольный треугольник.`,
        L(R`\sqrt{${c}^2-${known}^2}=\sqrt{${result * result}}=${result}`),
      ],
    );
  }
  function wheel(r, unknown) {
    const n = choose(
        r,
        [
          3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 32, 36, 40, 45, 48, 50, 60, 64, 72, 75, 80, 90, 96, 100,
          120,
        ],
      ),
      angle = 360 / n,
      diagramN = unknown ? choose(r, [5, 6, 7, 8, 9, 10]) : n,
      pts = { _o: [0, 0] },
      paths = [];
    for (let i = 0; i < diagramN; i++) {
      pts['_' + i] = [3 * Math.cos((2 * Math.PI * i) / diagramN), 3 * Math.sin((2 * Math.PI * i) / diagramN)];
      paths.push(['_o', '_' + i]);
    }
    return task(
      'wheel',
      [n, unknown],
      unknown
        ? `На рисунке показано колесо с ${diagramN} спицами. Сколько спиц в другом колесе, если углы между соседними спицами равны ${angle}°?` +
            geom(pts, { paths, circles: [{ center: [0, 0], radius: 3 }] })
        : `Колесо имеет ${n} спиц, расположенных равномерно. Найдите угол между соседними спицами в градусах.` +
            geom(pts, { paths, circles: [{ center: [0, 0], radius: 3 }] }),
      unknown ? n : angle,
      [`Полный угол равен 360°.`, unknown ? L(`360:${angle}=${n}`) : L(`360:${n}=${angle}`)],
    );
  }
  function shadow(r, kind) {
    const k = r(2, 6),
      h = r(15, 20) / 10,
      shadow = r(2, 7),
      distance = (k - 1) * shadow,
      H = k * h,
      pts = { _A: [0, 0], _B: [0, H], _C: [distance, 0], _D: [distance, h], _E: [distance + shadow, 0] },
      diagram = geom(pts, {
        paths: [
          ['_A', '_B', '_E', '_A'],
          ['_C', '_D'],
        ],
        angles: [
          ['_B', '_A', '_E'],
          ['_D', '_C', '_E'],
        ],
      });
    return kind === 'distance'
      ? task(
          'shadowDistance',
          [H, h, shadow],
          `Фонарь имеет высоту ${fmt(H)} м. Рост человека ${fmt(h)} м, длина его тени ${shadow} м. Найдите расстояние от человека до основания фонаря в метрах.` +
            diagram,
          distance,
          [
            `Прямоугольные треугольники подобны.`,
            L(R`\dfrac{${T(H)}}{${T(h)}}=\dfrac{x+${shadow}}{${shadow}}`),
            L(`x+${shadow}=${k * shadow}`),
            L(`x=${distance}`),
          ],
        )
      : task(
          'shadowHeight',
          [distance, h, shadow],
          `Человек ростом ${fmt(h)} м стоит в ${distance} м от фонаря. Длина его тени ${shadow} м. Найдите высоту фонаря в метрах.` +
            diagram,
          H,
          [
            L(`${distance}+${shadow}=${distance + shadow}`),
            `Прямоугольные треугольники подобны.`,
            L(R`\dfrac{H}{${T(h)}}=\dfrac{${distance + shadow}}{${shadow}}`),
            L(R`H=${T(h)}\cdot ${k}=${T(H)}`),
          ],
        );
  }
  bind(10, {
    'plane--353ca22c1b': (r) => pylons(r, 'conveyor'),
    'plane--0b93c0f6d5': (r) => tiling(r, false),
    'plane--7d1923da0a': (r) => fence(r, 'square'),
    'plane--e88a793b5a': (r) => tiling(r, true),
    'plane--1e1d123bea': (r) => {
      const len = r(3, 12),
        circum = r(18, 65),
        radius = circum / (2 * Math.PI),
        points = { _a: [-radius, 0], _b: [radius, 0], _c: [-radius, len * 10], _d: [radius, len * 10] };
      return task(
        'pipeArea',
        [len, circum],
        `Труба длиной ${len} м имеет круговое сечение. Внешний обхват трубы ${circum} см. Найдите площадь наружной боковой поверхности (торцы красить не нужно) в квадратных сантиметрах.` +
          geom(points, {
            paths: [
              ['_a', '_c'],
              ['_b', '_d'],
            ],
            circles: [
              { center: [0, 0], radius },
              { center: [0, len * 10], radius },
            ],
          }),
        len * 100 * circum,
        [
          `Развёртка боковой поверхности — прямоугольник, его стороны ${len * 100} см и ${circum} см.`,
          L(R`${len * 100}\cdot ${circum}=${len * 100 * circum}`),
        ],
      );
    },
    'plane--f68af502f8': (r) => apartment(r, 'room'),
    'plane--35e19cd514': (r) => apartment(r, 'second'),
    'plane--753040eb3e': (r) => apartment(r, 'kitchen'),
    'plane--4fda8a6775': roof,
    'plane--89205d9a7f': (r) => {
      const a = r(25, 55) / 10,
        b = r(35, 65) / 10,
        actual = a * b,
        error = r(1, 8) / 10,
        stated = actual + choose(r, [-1, 1]) * error;
      return task(
        'roomDifference',
        [a, b, stated],
        `На плане комнаты указана площадь ${fmt(stated)} кв. м. При измерении получили ширину ${fmt(a)} м и длину ${fmt(b)} м. На сколько квадратных метров фактическая площадь отличается от указанной?` +
          rectDiagram(a, b),
        error,
        [L(R`${T(a)}\cdot ${T(b)}=${T(actual)}`), L(`|${T(actual)}-${T(stated)}|=${T(error)}`)],
      );
    },
    'plane--97f998dabe': stairs,
    'plane--6ca32320cf': (r) => {
      const t = r(5, 12),
        more = r(2, 5),
        delta = more * r(1, 3),
        norm = ((t + more) * delta) / more,
        actual = norm - delta,
        S = t * norm;
      return task(
        'paving',
        [t, t + more, delta],
        `Рабочему поручили за ${t} дней вымостить площадку. Он закончил за ${t + more} дней, поскольку каждый день укладывал на ${delta} кв. м меньше нормы. Найдите площадь площадки в квадратных метрах.`,
        S,
        [
          `Пусть ежедневная норма x кв. м.`,
          L(`${t}x=${t + more}(x-${delta})`),
          L(`${more}x=${(t + more) * delta}`),
          L(`x=${norm}`),
          L(R`${t}\cdot ${norm}=${S}`),
        ],
      );
    },
    'plane--ab7d8a8191': (r) => {
      const [a, b, c] = triple(r);
      return task(
        'screen',
        [c, a],
        `Пожарная лестница длиной ${c} м приставлена к стене. Нижний конец отстоит от стены на ${a} м. На какой высоте находится верхний конец? Ответ в метрах.` +
          geom(
            { _a: [0, 0], _b: [a, 0], _c: [0, b] },
            { paths: [['_a', '_b', '_c', '_a']], angles: [['_b', '_a', '_c']] },
          ),
        b,
        [L(R`\sqrt{${c}^2-${a}^2}=\sqrt{${b * b}}=${b}`)],
      );
    },
    'plane--a08ac5684e': (r) => tiling(r, false),
    'plane--4f500bddbf': (r) => pylons(r, 'height'),
    'plane--5d90d211cb': (r) => pylons(r, 'length'),
    'plane--6f5ea3e968': (r) => fence(r, 'gate'),
    'plane--a683e044dd': (r) => fence(r, 'sea'),
    'plane--77d9ae26de': (r) => {
      const a = r(20, 40),
        b = r(20, 45),
        c = r(7, 15);
      return task(
        'areaDifference',
        [a, b, c, c],
        `Прямоугольный участок имеет размеры ${a} м на ${b} м. Внутри выделили квадратный вольер со стороной ${c} м. Найдите площадь остального участка в квадратных метрах.` +
          rectDiagram(a, b, [c, c]),
        a * b - c * c,
        [L(R`${a}\cdot ${b}=${a * b}`), L(R`${c}^2=${c * c}`), L(`${a * b}-${c * c}=${a * b - c * c}`)],
      );
    },
    'plane--bf65ab81c1': (r) => {
      const a = r(25, 50),
        b = r(25, 50),
        w = r(6, 13),
        h = r(5, 12);
      return task(
        'areaDifference',
        [a, b, w, h],
        `Участок имеет форму прямоугольника ${a} м на ${b} м. Дом на плане — прямоугольник ${w} м на ${h} м. Найдите площадь части участка, не занятой домом (кв. м).` +
          rectDiagram(a, b, [w, h]),
        a * b - w * h,
        [L(R`${a}\cdot ${b}=${a * b}`), L(R`${w}\cdot ${h}=${w * h}`), L(`${a * b}-${w * h}=${a * b - w * h}`)],
      );
    },
    'plane--4d7965e14a': (r) => screen(r, true),
    'plane--27c390b7bc': (r) => screen(r, false),
    'plane--f92a7853b3': (r) => wheel(r, false),
    'plane--07c08fd7c4': (r) => wheel(r, true),
    'plane--b6520f8357': (r) => {
      const a = r(25, 40),
        b = r(25, 40),
        pond = r(8, 25) * 10,
        radius = Math.sqrt(pond / Math.PI);
      return task(
        'pond',
        [a, b, pond],
        `Два соседних прямоугольных участка имеют одинаковые размеры ${a} м на ${b} м. Садоводы сделали круглый пруд площадью ${pond} кв. м, причём общая граница проходит через его центр. Какова оставшаяся площадь каждого участка в квадратных метрах?` +
          geom(
            { _a: [-a, 0], _b: [a, 0], _c: [a, b], _d: [-a, b], _e: [0, 0], _f: [0, b] },
            {
              paths: [
                ['_a', '_b', '_c', '_d', '_a'],
                ['_e', '_f'],
              ],
              circles: [{ center: [0, b / 2], radius, fill: true }],
            },
          ),
        a * b - pond / 2,
        [
          L(R`${a}\cdot ${b}=${a * b}`),
          `Граница делит круг пополам.`,
          L(`${pond}:2=${pond / 2}`),
          L(`${a * b}-${pond / 2}=${a * b - pond / 2}`),
        ],
      );
    },
    'similarity--1492da55e2': (r) => {
      const a = r(2, 4),
        b = a * r(2, 4),
        d = choose(r, [0.5, 1, 1.5]),
        drop = (b * d) / a,
        angle = Math.asin(d / a),
        P = {
          _O: [0, 2],
          _A: [-a, 2],
          _B: [b, 2],
          _C: [-a * Math.cos(angle), 2 + d],
          _D: [b * Math.cos(angle), 2 - drop],
          _N: [0, -4],
        };
      return task(
        'lever',
        [a, b, d],
        `У колодца-журавля длина короткого плеча ${a} м, длинного — ${b} м. На сколько метров опустится конец длинного плеча, если конец короткого поднимется на ${fmt(d)} м?` +
          geom(P, {
            paths: [
              ['_N', '_O'],
              ['_C', '_O', '_D'],
            ],
            dashed: [['_A', '_O', '_B']],
          }),
        drop,
        [
          `При повороте рычага вертикальные перемещения его концов относятся как длины плеч.`,
          L(R`\dfrac{x}{${T(d)}}=\dfrac{${b}}{${a}}`),
          L(`x=${T(drop)}`),
        ],
      );
    },
    'similarity--e54e713ab1': (r) => {
      const h = r(21, 46) / 10,
        w = r(4, 7);
      return task(
        'halfHeight',
        [h],
        `Вертикальная опора подпирает наклонную прямую горку ровно посередине. Высота горки ${fmt(h)} м. Найдите высоту опоры в метрах.` +
          geom(
            { _a: [0, 0], _b: [w, 0], _c: [0, h], _d: [w / 2, 0], _e: [w / 2, h / 2] },
            {
              paths: [
                ['_a', '_b', '_c', '_a'],
                ['_d', '_e'],
              ],
            },
          ),
        h / 2,
        [
          `Опора соединяет середины двух сторон прямоугольного треугольника. Её высота равна половине полной высоты.`,
          L(`${T(h)}:2=${T(h / 2)}`),
        ],
      );
    },
    'similarity--a540dcc48e': (r) => {
      const low = r(10, 20) / 10,
        high = low + r(5, 15) / 10,
        w = r(4, 8);
      return task(
        'averageHeight',
        [low, high],
        `Прямолинейные перила укреплены вертикальной стойкой посередине. Высоты концов перил над одной горизонтальной линией равны ${fmt(low)} м и ${fmt(high)} м. Найдите высоту средней стойки в метрах.` +
          geom(
            {
              _a: [0, 0],
              _b: [w, 0],
              _c: [w, high],
              _d: [0, low],
              _e: [w / 2, 0],
              _f: [w / 2, (low + high) / 2],
            },
            {
              paths: [
                ['_a', '_b', '_c', '_d', '_a'],
                ['_e', '_f'],
              ],
            },
          ),
        (low + high) / 2,
        [
          `Средняя стойка соответствует средней линии трапеции.`,
          L(R`\dfrac{${T(low)}+${T(high)}}2=${T((low + high) / 2)}`),
        ],
      );
    },
    'similarity--d026d8e283': (r) => shadow(r, 'height'),
    'similarity--17066070b9': (r) => shadow(r, 'distance'),
  });

  // Имена с индексами хранятся строками, чтобы их можно было рисовать в SVG.
  function box(a, b, c, water = null) {
    const P = {
      A: [0, 0, 0],
      B: [a, 0, 0],
      C: [a, b, 0],
      D: [0, b, 0],
      'A₁': [0, 0, c],
      'B₁': [a, 0, c],
      'C₁': [a, b, c],
      'D₁': [0, b, c],
    };
    const paths = [
        ['A', 'B', 'C', 'C₁', 'B₁', 'A₁', 'A'],
        ['A₁', 'D₁', 'C₁'],
        ['B', 'B₁'],
      ],
      dashed = [
        ['A', 'D', 'C'],
        ['D', 'D₁'],
      ],
      shade = [];
    if (water !== null) {
      P._wa = [0, 0, water];
      P._wb = [a, 0, water];
      P._wc = [a, b, water];
      P._wd = [0, b, water];
      shade.push(['_wa', '_wb', '_wc', '_wd']);
    }
    return solidGeom(P, { paths, dashed, shade });
  }
  function cylinder(radius, h, level = null) {
    const points = {},
      paths = [],
      shade = [];
    for (let i = 0; i < 48; i++) {
      const a = (i * 2 * Math.PI) / 48;
      points['_b' + i] = [radius * Math.cos(a), radius * Math.sin(a), 0];
      points['_t' + i] = [radius * Math.cos(a), radius * Math.sin(a), h];
      if (level !== null) points['_w' + i] = [radius * Math.cos(a), radius * Math.sin(a), level];
    }
    paths.push(
      [...range(48).map((i) => '_b' + i), '_b0'],
      [...range(48).map((i) => '_t' + i), '_t0'],
      ['_b0', '_t0'],
      ['_b24', '_t24'],
    );
    if (level !== null) shade.push(range(48).map((i) => '_w' + i));
    return solidGeom(points, { paths, shade });
  }
  function coneSection(radius, h, level = null, tipDown = false) {
    const P = tipDown
      ? { _V: [0, 0], _A: [-radius, h], _B: [radius, h], _O: [0, h] }
      : { _V: [0, h], _A: [-radius, 0], _B: [radius, 0], _O: [0, 0] };
    const paths = [['_A', '_V', '_B', '_A']],
      dashed = [['_V', '_O']],
      shade = [];
    if (level !== null) {
      const y = tipDown ? level : h - level,
        rr = (radius * level) / h;
      P._l = [-rr, y];
      P._r = [rr, y];
      shade.push(['_V', '_l', '_r']);
      paths.push(['_l', '_r']);
    }
    return geom(P, {
      paths,
      dashed,
      shade,
      angles: [['_V', '_O', '_B']],
      labels: [[tipDown ? '_V' : '_O', 'Осевое сечение конуса', 0, 27]],
    });
  }
  function composed(r, surface) {
    const a = r(3, 8),
      b = r(3, 8),
      h = r(3, 7),
      k = h + r(2, 5),
      d = r(2, 6),
      poly = [
        [0, 0],
        [a + b, 0],
        [a + b, h],
        [a, h],
        [a, k],
        [0, k],
      ],
      P = {},
      paths = [],
      labels = [];
    poly.forEach(([x, z], i) => {
      P['_f' + i] = [x, 0, z];
      P['_r' + i] = [x, d, z];
    });
    paths.push([...range(6).map((i) => '_f' + i), '_f0'], [...range(6).map((i) => '_r' + i), '_r0']);
    range(6).forEach((i) => paths.push(['_f' + i, '_r' + i]));
    const volume = a * d * k + b * d * h,
      answer = surface ? 2 * (a * d + a * k + d * k) + 2 * (b * d + b * h + d * h) - 2 * d * h : volume;
    return task(
      'composed',
      [a, b, d, h, k, surface],
      `Деталь имеет форму двух соединённых прямоугольных параллелепипедов. Общая глубина ${d} см. Ширина высокой части ${a} см, высота ${k} см; ширина низкой части ${b} см, высота ${h} см. Найдите ${surface ? 'площадь поверхности в квадратных сантиметрах' : 'объём в кубических сантиметрах'}.` +
        solidGeom(P, { paths }),
      answer,
      surface
        ? [
            `Площадь поверхностей двух параллелепипедов по отдельности.`,
            L(R`2(${a}\cdot ${d}+${a}\cdot ${k}+${d}\cdot ${k})=${2 * (a * d + a * k + d * k)}`),
            L(R`2(${b}\cdot ${d}+${b}\cdot ${h}+${d}\cdot ${h})=${2 * (b * d + b * h + d * h)}`),
            `Общая грань площадью ${d * h} посчитана дважды, но находится внутри детали.`,
            L(`${2 * (a * d + a * k + d * k)}+${2 * (b * d + b * h + d * h)}-${2 * d * h}=${answer}`),
          ]
        : [
            L(R`${a}\cdot ${d}\cdot ${k}=${a * d * k}`),
            L(R`${b}\cdot ${d}\cdot ${h}=${b * d * h}`),
            L(`${a * d * k}+${b * d * h}=${answer}`),
          ],
    );
  }
  function displaced(r, round) {
    const a = r(15, 35),
      A = round ? r(6, 25) * 10 : a * a,
      h = r(3, 17),
      graphic = round ? cylinder(Math.sqrt(A / Math.PI), h * 2.7, h * 1.7) : box(a, a, h * 2.7, h * 1.7);
    return task(
      'displacement',
      [A, h],
      `В бак ${round ? 'цилиндрической формы с площадью основания ' + A + ' кв. см' : 'в форме правильной четырёхугольной призмы со стороной основания ' + a + ' см'} полностью погрузили деталь. Уровень воды поднялся на ${h} см. Найдите объём детали в кубических сантиметрах.` +
        graphic,
      A * h,
      [
        round ? `Площадь основания дана: ${A} кв. см.` : M(`${a}^2=${A}`),
        `Объём детали равен объёму вытесненной жидкости.`,
        L(R`${A}\cdot ${h}=${A * h}`),
      ],
    );
  }
  function liquidCone(r, kind) {
    const q = choose(r, [2, 3, 4, 5]),
      p = r(1, q - 1),
      k = r(2, 12),
      full = q ** 3 * k,
      portion = p ** 3 * k;
    const answer = kind === 'whole' ? full : kind === 'add' ? full - portion : portion;
    return task(
      'liquidCone',
      [p, q, kind === 'liquid' ? full : portion, kind],
      `В сосуде в форме перевёрнутого конуса уровень жидкости составляет ${M(R`\dfrac{${p}}{${q}}`)} высоты. ${kind === 'liquid' ? `Объём полного сосуда ${full} мл.` : `Объём налитой жидкости ${portion} мл.`} ${kind === 'whole' ? 'Найдите объём сосуда.' : kind === 'add' ? 'Сколько миллилитров нужно долить до полного сосуда?' : 'Найдите объём налитой жидкости.'}` +
        coneSection(q * 0.7, q, p, true),
      answer,
      [
        `Малый конус подобен полному. Отношение объёмов равно кубу отношения высот.`,
        L(R`\dfrac{V_{\text{ж}}}{V}=\left(\dfrac{${p}}{${q}}\right)^3=\dfrac{${p ** 3}}{${q ** 3}}`),
        kind === 'liquid'
          ? L(R`${full}\cdot \dfrac{${p ** 3}}{${q ** 3}}=${portion}`)
          : L(R`${portion}\cdot \dfrac{${q ** 3}}{${p ** 3}}=${full}`),
        ...(kind === 'add' ? [L(`${full}-${portion}=${answer}`)] : []),
      ],
    );
  }
  function volumeRatio(r, round) {
    const widthRatio = choose(r, [1.5, 2, 2.5, 3, 4, 5]),
      heightRatio = round ? widthRatio : widthRatio * widthRatio * r(2, 4),
      ratio = round ? widthRatio : heightRatio / (widthRatio * widthRatio);
    const w = r(2, 6),
      h = r(2, 5),
      firstH = h * heightRatio;
    const diagram = twoAxial(round ? w : w / 2, firstH, round ? w * widthRatio : (w * widthRatio) / 2, h, 'cylinder');
    return task(
      'volumeRatio',
      [widthRatio, heightRatio, round],
      `Даны две ${round ? 'кружки цилиндрической формы' : 'коробки в форме правильных четырёхугольных призм'}. Первая в ${fmt(heightRatio)} раза выше второй, а ширина второй в ${fmt(widthRatio)} раза больше, чем ширина первой. Во сколько раз ${round ? 'объём второй кружки больше объёма первой' : 'объём первой коробки больше объёма второй'}?` +
        diagram,
      ratio,
      [
        `Площадь основания второй фигуры в ${fmt(widthRatio ** 2)} раза больше. Высота первой в ${fmt(heightRatio)} раза больше.`,
        round
          ? L(R`\dfrac{V_2}{V_1}=\dfrac{${T(widthRatio ** 2)}}{${T(heightRatio)}}=${T(ratio)}`)
          : L(R`\dfrac{V_1}{V_2}=\dfrac{${T(heightRatio)}}{${T(widthRatio ** 2)}}=${T(ratio)}`),
      ],
    );
  }
  function aquarium(r, cube) {
    const a = r(4, 40) * 5,
      b = cube ? a : r(2, 6) * 10,
      c = cube ? a : r(3, 8) * 10,
      V = a * b * c;
    return task(
      'aquarium',
      [a, b, c],
      `Аквариум имеет форму ${cube ? `куба с ребром ${a} см` : `прямоугольного параллелепипеда размерами ${a} см, ${b} см и ${c} см`}. Сколько литров составляет его объём? В одном литре 1000 куб. см.` +
        box(a, b, c),
      V / 1000,
      [L(R`${a}\cdot ${b}\cdot ${c}=${V}`), L(`${V}:1000=${T(V / 1000)}`)],
    );
  }
  function pyramidCopy(r) {
    const side = r(8, 20) * 10,
      h = r(6, 17) * 10,
      scale = r(2, 9),
      copy = (side * scale) / 10;
    return task(
      'pyramidCopy',
      [side, h, copy],
      `Правильная четырёхугольная пирамида имеет сторону основания ${side} м и высоту ${h} м. У точной музейной копии сторона основания ${fmt(copy)} см. Найдите высоту копии в сантиметрах.` +
        solidGeom(
          {
            _a: [0, 0, 0],
            _b: [side, 0, 0],
            _c: [side, side, 0],
            _d: [0, side, 0],
            S: [side / 2, side / 2, h],
            _o: [side / 2, side / 2, 0],
          },
          {
            paths: [
              ['_a', '_b', '_c', 'S', '_a'],
              ['_b', 'S'],
              ['_d', 'S'],
            ],
            dashed: [
              ['_a', '_d', '_c'],
              ['S', '_o'],
            ],
          },
        ),
      (h * copy) / side,
      [
        `Отношение высоты к стороне основания у подобных пирамид одинаково, независимо от единицы измерения.`,
        L(R`\dfrac{x}{${T(copy)}}=\dfrac{${h}}{${side}}`),
        L(`x=${T((h * copy) / side)}`),
      ],
    );
  }
  function prismSolid(n, side, h) {
    const radius = side / (2 * Math.sin(Math.PI / n)),
      vertices = [];
    for (let z of [0, h])
      for (let i = 0; i < n; i++)
        vertices.push([
          coordinate(radius * Math.cos((2 * Math.PI * i) / n)),
          coordinate(radius * Math.sin((2 * Math.PI * i) / n)),
          z,
        ]);
    const faces = [range(n).reverse(), range(n, n)];
    for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, ((i + 1) % n) + n, i + n]);
    return { vertices, faces };
  }
  function tetraSolid(side) {
    return {
      vertices: [
        [0, 0, 0],
        [side, 0, 0],
        [side / 2, (side * Math.sqrt(3)) / 2, 0],
        [side / 2, (side * Math.sqrt(3)) / 6, side * Math.sqrt(2 / 3)],
      ],
      faces: [
        [0, 2, 1],
        [0, 1, 3],
        [1, 2, 3],
        [2, 0, 3],
      ],
    };
  }
  function edgesOf(faces) {
    const edges = new Map();
    for (const f of faces)
      for (let i = 0; i < f.length; i++) {
        const edge = [f[i], f[(i + 1) % f.length]].sort((a, b) => a - b);
        edges.set(edge.join(','), edge);
      }
    return [...edges.values()];
  }
  function solidCounts(solid) {
    return [solid.vertices.length, edgesOf(solid.faces).length, solid.faces.length];
  }
  function polyhedronDiagram(solid, section = null) {
    const P = Object.fromEntries(solid.vertices.map((p, i) => ['_v' + i, p])),
      paths = edgesOf(solid.faces).map(([a, b]) => ['_v' + a, '_v' + b]),
      shade = [];
    if (section) {
      section.forEach((v, i) => (P[['A', 'B', 'C'][i]] = v));
      shade.push(['A', 'B', 'C']);
    }
    return solidGeom(P, { paths, shade });
  }
  function truncate(solid, selected, fraction) {
    const chosen = new Set(selected),
      nextVertices = [],
      keep = new Map(),
      cuts = new Map(),
      faces = [];
    const vertex = (u, v) => {
      const key = u + '-' + v;
      if (!cuts.has(key)) {
        const a = solid.vertices[u],
          b = solid.vertices[v];
        cuts.set(key, nextVertices.length);
        nextVertices.push(a.map((x, i) => x + (b[i] - x) * fraction));
      }
      return cuts.get(key);
    };
    solid.vertices.forEach((p, i) => {
      if (!chosen.has(i)) {
        keep.set(i, nextVertices.length);
        nextVertices.push(p);
      }
    });
    solid.faces.forEach((face) => {
      const out = [];
      face.forEach((u, i) => {
        if (!chosen.has(u)) out.push(keep.get(u));
        else out.push(vertex(u, face[(i + face.length - 1) % face.length]), vertex(u, face[(i + 1) % face.length]));
      });
      faces.push(out);
    });
    for (const u of selected) {
      const ids = [];
      for (const [a, b] of edgesOf(solid.faces)) {
        if (a === u) ids.push(vertex(u, b));
        else if (b === u) ids.push(vertex(u, a));
      }
      faces.push(ids);
    }
    return { vertices: nextVertices, faces };
  }
  const shapeName = (n) =>
    n === 0
      ? 'тетраэдр'
      : n === 4
        ? 'куб'
        : n === 3
          ? 'правильная треугольная призма'
          : n === 5
            ? 'правильная пятиугольная призма'
            : 'правильная шестиугольная призма';
  function polyCut(r, n, ask, sideOfCut = 'large') {
    const a = r(2, 6),
      h = n === 4 ? a : r(3, 8),
      solid = n === 0 ? tetraSolid(a) : prismSolid(n, a, h),
      idx = r(0, solid.vertices.length - 1),
      t = r(2, 4) / 10,
      neighbors = edgesOf(solid.faces).flatMap(([u, v]) => (u === idx ? [v] : v === idx ? [u] : [])),
      section = neighbors.map((v) => solid.vertices[idx].map((x, i) => x + (solid.vertices[v][i] - x) * t)),
      truncated = truncate(solid, [idx], t),
      counts = solidCounts(truncated),
      small = [4, 6, 4],
      desired = sideOfCut === 'large' ? counts : small,
      index = { vertices: 0, edges: 1, faces: 2 }[ask];
    return task(
      'polyCut',
      [solid, idx, t, ask, sideOfCut],
      `Плоскость через точки A, B и C отсекает одну вершину фигуры «${shapeName(n)}», как показано на чертеже. Сколько ${['вершин', 'рёбер', 'граней'][index]} у многогранника с ${sideOfCut === 'large' ? 'большим' : 'меньшим'} числом рёбер?` +
        polyhedronDiagram(solid, section),
      desired[index],
      [
        `Малый отсечённый многогранник — тетраэдр, у него 4 вершины, 6 рёбер, 4 грани.`,
        `У оставшейся части число вершин ${counts[0]}, рёбер ${counts[1]}, граней ${counts[2]}.`,
        `Выбираем ${sideOfCut === 'large' ? 'оставшуюся часть' : 'отсечённый тетраэдр'}.`,
      ],
    );
  }
  function glued(r, n, ask) {
    const side = r(2, 7),
      h = n === 4 ? side : r(3, 8),
      solid = prismSolid(n, side, h),
      apex = [0, 0, h + r(2, 7)],
      vertices = [...solid.vertices, apex],
      faces = solid.faces.filter((_, i) => i !== 1);
    for (let i = 0; i < n; i++) faces.push([i + n, ((i + 1) % n) + n, vertices.length - 1]);
    const joined = { vertices, faces },
      counts = solidCounts(joined),
      j = ask === 'faces' ? 2 : 1,
      desc = ask === 'faces' ? 'граней' : 'рёбер';
    return task(
      'glued',
      [n, ask],
      `К фигуре «${shapeName(n)}» приклеили правильную пирамиду, основание которой совпадает с верхней гранью исходной фигуры. Сторона основания ${side} см, высота исходной фигуры ${h} см. Сколько ${desc} у получившегося многогранника?` +
        polyhedronDiagram(joined),
      counts[j],
      [
        ask === 'faces'
          ? `У призмы ${n + 2} граней, у пирамиды ${n + 1}. Две совпавшие грани стали внутренними.`
          : `У призмы ${3 * n} рёбер, у пирамиды ${2 * n}. ${n} совпавших рёбер учитываем один раз.`,
        ask === 'faces' ? L(`${n + 2}+${n + 1}-2=${counts[j]}`) : L(`${3 * n}+${2 * n}-${n}=${counts[j]}`),
      ],
    );
  }
  function allCuts(r, n, ask) {
    const a = r(2, 7),
      solid = prismSolid(n, a, n === 4 ? a : r(3, 8)),
      selected = shuffle(r, range(2 * n)).slice(0, r(1, 2 * n)),
      truncated = truncate(solid, selected, r(2, 4) / 10),
      counts = solidCounts(truncated),
      base = solidCounts(solid),
      count = selected.length,
      j = { vertices: 0, edges: 1, faces: 2 }[ask],
      text = ['вершин', 'рёбер', 'граней'][j];
    return task(
      'truncated',
      [solid, selected, ask],
      `У многогранника «${shapeName(n)}» срезали ${count === 2 * n ? 'все' : count} вершины так, что отдельные срезы не пересекаются. Сколько ${text} у получившегося многогранника?` +
        polyhedronDiagram(truncated),
      counts[j],
      [
        `При отсечении каждой вершины исчезает одна и появляются три новые вершины, прибавляются три ребра и одна грань.`,
        ask === 'vertices'
          ? L(`${base[0]}+2\\cdot ${count}=${counts[0]}`)
          : ask === 'edges'
            ? L(`${base[1]}+3\\cdot ${count}=${counts[1]}`)
            : L(`${base[2]}+${count}=${counts[2]}`),
      ],
    );
  }
  bind(11, {
    'solids--34e9103d65': (r) => composed(r, false),
    'solids--12cbb301d4': (r) => {
      const a = r(12, 40);
      return task(
        'openCube',
        [a],
        `Кубический ящик с ребром ${a} см не имеет крышки. Его нужно покрасить снаружи. Найдите площадь окрашенной поверхности в квадратных сантиметрах.` +
          box(a, a, a),
        5 * a * a,
        [`Окрашиваются пять квадратных граней.`, L(R`5\cdot ${a}^2=${5 * a * a}`)],
      );
    },
    'solids--72962fa3ab': (r) => displaced(r, false),
    'solids--a894a2b7c2': (r) => aquarium(r, true),
    'solids--4cede4b2aa': (r) => displaced(r, true),
    'volume--d797a37cc5': (r) => liquidCone(r, 'add'),
    'volume--52776d579c': (r) => liquidCone(r, 'liquid'),
    'volume--3eebba2ca7': (r) => liquidCone(r, 'whole'),
    'volume--ce4c7d6957': (r) => volumeRatio(r, false),
    'volume--e48d48f005': (r) => volumeRatio(r, true),
    'volume--9da10004d5': (r) => {
      const k = r(2, 5),
        h = k * k * r(2, 8),
        radius = r(2, 5);
      return task(
        'waterLevel',
        [h, k],
        `В цилиндрическом сосуде уровень воды ${h} см. Воду перелили в другой цилиндрический сосуд с радиусом основания в ${k} раз больше. Найдите новый уровень воды в сантиметрах.` +
          cylinder(radius, h, h) +
          cylinder(radius * k, h, h / (k * k)),
        h / (k * k),
        [`Площадь основания увеличилась в ${k * k} раз, объём воды не изменился.`, L(`${h}:${k * k}=${h / (k * k)}`)],
      );
    },
    'volume--a894a2b7c2': (r) => aquarium(r, false),
    'volume--bd5627de20': (r) => {
      const A = r(8, 22) * 10,
        h = r(3, 8) * 10;
      return task(
        'cylinderLitres',
        [A, h],
        `Площадь основания цилиндрического бака ${A} кв. см, высота ${h} см. Чему равен его объём в литрах? Один литр равен 1000 куб. см.` +
          cylinder(Math.sqrt(A / Math.PI), h),
        (A * h) / 1000,
        [L(R`${A}\cdot ${h}=${A * h}`), L(`${A * h}:1000=${T((A * h) / 1000)}`)],
      );
    },
    'similarity--83df69ca88': pyramidCopy,
    'similarity--3ecb372ec8': (r) => {
      const radius = r(2, 42),
        l = 2 * radius,
        h = radius * Math.sqrt(3);
      return task(
        'coneColor',
        [radius],
        `Двухцветный конус печатают на 3D-принтере. Радиус основания ${radius} см, угол между образующей и плоскостью основания 60°. Цвет меняется на середине образующей. На каком расстоянии от вершины вдоль образующей находится граница цветов? Ответ в сантиметрах.` +
          coneSection(radius, h, h / 2),
        radius,
        [L(R`\cos60^\circ=\dfrac{${radius}}{l}=\dfrac12`), L(`l=${2 * radius}`), L(`${2 * radius}:2=${radius}`)],
      );
    },
    'surface--bf85d646a1': roof,
    'surface--34e9103d65': (r) => composed(r, true),
    'surface--defc5d9318': (r) => {
      const h = r(2, 10),
        circ = r(15, 60);
      return task(
        'pipeArea',
        [h, circ],
        `Открытую с торцов трубу длиной ${h} м и внешним обхватом ${circ} см нужно покрасить снаружи. Найдите площадь окрашенной боковой поверхности в квадратных сантиметрах.` +
          cylinder(circ / (2 * Math.PI), h * 100),
        h * 100 * circ,
        [
          `Боковая поверхность разворачивается в прямоугольник. Его стороны ${h * 100} и ${circ} см.`,
          L(R`${h * 100}\cdot ${circ}=${h * 100 * circ}`),
        ],
      );
    },
    'elements--384980569e': (r) => polyCut(r, 4, 'vertices'),
    'elements--14cf8cf8e3': (r) => polyCut(r, 0, 'vertices'),
    'elements--69a37d6ce7': (r) => polyCut(r, 3, 'edges'),
    'elements--9e6cfd5f0e': (r) => polyCut(r, 4, 'faces'),
    'elements--879920fa81': (r) => polyCut(r, 0, 'faces'),
    'elements--2ccdf3a076': (r) => polyCut(r, 3, 'faces', 'small'),
    'elements--897b129635': (r) => glued(r, 4, 'faces'),
    'elements--c237b13074': (r) => glued(r, 3, 'faces'),
    'elements--225cd84b2b': (r) => glued(r, 6, 'faces'),
    'elements--9013facd2f': (r) => glued(r, 4, 'edges'),
    'elements--d4174609ae': (r) => glued(r, 3, 'edges'),
    'elements--d4288723ff': (r) => glued(r, 6, 'edges'),
    'elements--8aa7b6df21': (r) => allCuts(r, 4, 'vertices'),
    'elements--907db87524': (r) => allCuts(r, 5, 'vertices'),
    'elements--20d1bd1c38': (r) => allCuts(r, 3, 'vertices'),
    'elements--12bceefc11': (r) => allCuts(r, 4, 'faces'),
    'elements--c51af093c1': (r) => allCuts(r, 5, 'faces'),
    'elements--466a1b7c38': (r) => allCuts(r, 3, 'faces'),
    'elements--18d5bc2b35': (r) => allCuts(r, 4, 'edges'),
    'elements--374374cca4': (r) => allCuts(r, 5, 'edges'),
    'elements--c4029fb827': (r) => allCuts(r, 3, 'edges'),
  });

  const rad = (d) => (d * Math.PI) / 180,
    polar = (r, d) => [r * Math.cos(rad(d)), r * Math.sin(rad(d))];
  const decimalTriple = (r) => {
    const [a, b, c] = choose(r, [
        [3, 4, 5],
        [4, 3, 5],
        [7, 24, 25],
        [24, 7, 25],
        [44, 117, 125],
        [117, 44, 125],
      ]),
      k = r(1, 10);
    return [a * k, b * k, c * k];
  };
  function rootTex(n) {
    const k = Math.round(Math.sqrt(n));
    if (k * k === n) return String(k);
    let a = 1;
    for (let i = 2; i * i <= n; i++) if (n % (i * i) === 0) a = i;
    return `${a === 1 ? '' : a}` + R`\sqrt{${n / (a * a)}}`;
  }
  function triangleGraphic(P, extra = [], dashed = [], angles = []) {
    const used = new Set(['A', 'B', 'C', ...extra.flat(), ...dashed.flat(), ...angles.flat()]);
    const clean = Object.fromEntries(Object.entries(P).filter(([k]) => used.has(k)));
    return geom(clean, { paths: [['A', 'B', 'C', 'A'], ...extra], dashed, angles, width: 370 });
  }
  function circleGraphic(P, paths, angles = [], dashed = []) {
    return geom(P, {
      paths,
      angles,
      dashed,
      circles: [{ center: P.O || [0, 0], radius: dist(P.O || [0, 0], P.A || Object.values(P)[0]) }],
    });
  }
  function formulaGeo(model, values, description, answer, graphic, steps) {
    return task(model, values, `<p>${description}</p>` + graphic, answer, steps);
  }
  function regularAngle(r, n) {
    const names = range(n).map((i) => String.fromCharCode(65 + i)),
      P = Object.fromEntries(names.map((name, i) => [name, polar(5, (360 * i) / n)]));
    const [a, b, c] = shuffle(r, range(n)).slice(0, 3);
    const arc = (c - a + n) % n,
      distB = (b - a + n) % n,
      k = distB > 0 && distB < arc ? n - arc : arc,
      answer = (180 * k) / n;
    const path = names.concat(names[0]),
      question = names[a] + names[b] + names[c];
    return formulaGeo(
      'regularAngle',
      [n, a, b, c],
      `Многоугольник ${names.join('')} — правильный ${n === 8 ? 'восьмиугольник' : n === 9 ? 'девятиугольник' : 'десятиугольник'}. Найдите угол ${M(question)} в градусах.`,
      answer,
      geom(P, { paths: [path, [names[a], names[b], names[c]]] }),
      [
        `Каждая дуга между соседними вершинами описанной окружности составляет ${fmt(360 / n)}°. Дуга, на которую опирается угол ${question}, не содержит его вершину и состоит из ${k} таких дуг.`,
        L(R`\dfrac{360^\circ}{${n}}\cdot ${k}:2=${T(answer)}^\circ`),
      ],
    );
  }
  for (const [n, ids] of [
    [
      10,
      ['9e03356866', 'e9c1a62005', 'c6e7fed772', '2c6e0c0e98', '70d38531f9', '85c2425f98', 'b25540780f', 'c6896ee047'],
    ],
    [9, ['189ec889cb', '83f5802f1d', '6a72e0eee2', '3f039d1021', 'a1a0b5ed8b', '172b82b7c5', '2805ee34a6']],
    [8, ['0ff99085b4', '2fdd0bef52', '3c773ee46e', '6e08b61fc6', '1dae1bb542', 'd7a0f0aaa9']],
  ])
    for (const id of ids) register(12, 'plane--' + id, (r) => regularAngle(r, n));
  function inscribedArc(r) {
    const total = choose(r, [3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45]),
      k = r(1, Math.floor(total / 2)),
      arc = (360 * k) / total,
      answer = arc / 2,
      P = { O: [0, 0], A: polar(5, 0), B: polar(5, arc), C: polar(5, arc / 2 + 180) };
    return formulaGeo(
      'inscribedArc',
      [k, total],
      `Найдите градусную величину вписанного угла, опирающегося на дугу, длина которой составляет ${M(R`\dfrac{${k}}{${total}}`)} длины окружности.`,
      answer,
      circleGraphic(P, [['A', 'C', 'B']]),
      [
        L(R`360^\circ\cdot \dfrac{${k}}{${total}}=${T(arc)}^\circ`),
        `Вписанный угол равен половине градусной меры дуги.`,
        L(`${T(arc)}:2=${T(answer)}`),
      ],
    );
  }
  function cyclicQuad(r, subtract) {
    const a = r(12, 65),
      b = r(12, 65),
      AD = 2 * a,
      CD = 2 * b;
    const AB = r(30, Math.min(100, 359 - AD - CD - 20)),
      BC = 360 - AD - CD - AB,
      P = { O: [0, 0], A: polar(5, 0), B: polar(5, AB), C: polar(5, AB + BC), D: polar(5, AB + BC + CD) };
    return formulaGeo(
      'cyclicQuad',
      [a, b, subtract],
      subtract
        ? `Четырёхугольник ABCD вписан в окружность. Угол ${M('ABC')} равен ${a + b}°, угол ${M('CAD')} равен ${b}°. Найдите угол ABD.`
        : `Четырёхугольник ABCD вписан в окружность. Угол ABD равен ${a}°, угол CAD равен ${b}°. Найдите угол ABC.`,
      subtract ? a : a + b,
      circleGraphic(P, [
        ['A', 'B', 'C', 'D', 'A'],
        ['B', 'D'],
        ['A', 'C'],
      ]),
      [
        `Углы CAD и CBD опираются на одну дугу CD, поэтому равны. Угол CBD равен ${b}°.`,
        subtract ? L(`${a + b}-${b}=${a}`) : L(`${a}+${b}=${a + b}`),
      ],
    );
  }
  function clockAngle(r) {
    const hour = r(0, 23),
      minute = 5 * r(0, 11),
      ha = 30 * (hour % 12) + 0.5 * minute,
      ma = 6 * minute,
      a = Math.abs(ha - ma),
      answer = Math.min(a, 360 - a),
      P = { _O: [0, 0], _h: polar(3, 90 - ha), _m: polar(4.3, 90 - ma) },
      paths = [
        ['_O', '_h'],
        ['_O', '_m'],
      ],
      labels = [];
    for (let i = 1; i <= 12; i++) labels.push([polar(5.6, 90 - i * 30), String(i)]);
    return formulaGeo(
      'clockAngle',
      [hour, minute],
      `Какой наименьший угол (в градусах) образуют часовая и минутная стрелки часов в ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}?`,
      answer,
      geom(P, { paths, circles: [{ center: [0, 0], radius: 6.5 }], labels }),
      [
        `Отметка 12 принята за начало отсчёта по часовой стрелке. Минутная стрелка поворачивается на 6° в минуту. Часовая — на 30° за час и на 0,5° в минуту.`,
        L(R`6\cdot ${minute}=${ma}`),
        L(R`30\cdot ${hour % 12}+0{,}5\cdot ${minute}=${T(ha)}`),
        `Разность направлений ${fmt(a)}°, меньший угол ${fmt(answer)}°.`,
      ],
    );
  }
  function adjacentBisect(r, findHalf) {
    const half = r(10, 80),
      theta = 2 * half,
      other = 180 - theta,
      P = { M: [0, 0], A: [-5, 0], B: [5, 0], C: polar(5, theta), D: polar(4, half) };
    return formulaGeo(
      'adjacentBisect',
      [half, findHalf],
      `На прямой AB отмечена точка M. Луч MD — биссектриса угла CMB. ${findHalf ? `Угол CMA равен ${other}°. Найдите угол DMB.` : `Угол DMC равен ${half}°. Найдите угол CMA.`} Ответ в градусах.`,
      findHalf ? half : other,
      geom(P, {
        paths: [
          ['A', 'M', 'B'],
          ['M', 'D'],
          ['M', 'C'],
        ],
      }),
      findHalf
        ? [L(`180-${other}=${theta}`), L(`${theta}:2=${half}`)]
        : [L(`${half}\\cdot 2=${theta}`), L(`180-${theta}=${other}`)],
    );
  }
  function diameterTask(r, kind) {
    let a, b, c, P;
    const ratio = r(1, 9) / 10,
      diameter = r(5, 15) * 10;
    if (kind === 'diameter') {
      const Rr = r(4, 70);
      P = { O: [0, 0], B: [Rr, 0], A: [-Rr, 0], C: polar(Rr, 120) };
      return formulaGeo(
        'circleDiameter',
        [Rr],
        `AB — диаметр окружности с центром O, C — точка на окружности. Угол COB равен 120°, AC = ${Rr}. Найдите диаметр.`,
        2 * Rr,
        circleGraphic(P, [
          ['A', 'B'],
          ['A', 'C', 'B'],
          ['O', 'C'],
        ]),
        [
          `Угол AOC равен 60°, треугольник AOC равносторонний. Поэтому радиус равен ${Rr}.`,
          L(`${Rr}\\cdot 2=${2 * Rr}`),
        ],
      );
    }
    if (kind === 'cos' || kind === 'sin') {
      c = diameter;
      a = c * ratio;
      b = Math.sqrt(c * c - a * a);
    } else [a, b, c] = triple(r);
    // Вписываем прямоугольный треугольник с прямым углом C в окружность.
    const A = [0, 0],
      B = [c, 0],
      C = [(a * a) / c, (a * b) / c];
    P = { A, B, C, O: [c / 2, 0] };
    const graphic = circleGraphic(P, [['A', 'C', 'B', 'A']], [['A', 'C', 'B']]);
    if (kind === 'radius')
      return formulaGeo(
        'diameterRadius',
        [a, b],
        `На окружности отмечена точка C, AB — её диаметр. AC = ${a}, BC = ${b}. Найдите радиус.`,
        c / 2,
        graphic,
        [`По теореме Фалеса угол ACB прямой.`, L(R`AB=\sqrt{${a}^2+${b}^2}=${c}`), L(`R=${c}:2=${T(c / 2)}`)],
      );
    if (kind === 'chord')
      return formulaGeo(
        'diameterChord',
        [c / 2, a],
        `AB — диаметр окружности радиуса ${fmt(c / 2)}, C — точка на окружности. AC = ${a}. Найдите хорду BC.`,
        b,
        graphic,
        [`Угол ACB прямой, AB = ${c}.`, L(R`BC=\sqrt{${c}^2-${a}^2}=${b}`)],
      );
    return formulaGeo(
      'diameterTrig',
      [c / 2, a, kind],
      `AB — диаметр окружности радиуса ${fmt(c / 2)}, C — точка на окружности. AC = ${fmt(a)}. Найдите ${M(kind === 'cos' ? R`\cos\angle BAC` : R`\sin\angle ABC`)}.`,
      ratio,
      graphic,
      [
        `Угол ACB прямой, AB = ${c}.`,
        L(R`${kind === 'cos' ? '\\cos A' : '\\sin B'}=\dfrac{AC}{AB}=\dfrac{${T(a)}}{${c}}=${T(ratio)}`),
      ],
    );
  }
  function arcLength(r) {
    const theta = choose(r, [15, 20, 24, 30, 36, 40, 45, 60, 72, 90, 120, 144]),
      small = r(2, 20) * theta,
      total = (small * 360) / theta,
      P = { O: [0, 0], A: polar(5, 0), B: polar(5, theta) };
    return formulaGeo(
      'arcLength',
      [theta, small],
      `На окружности с центром O отмечены точки A и B. Центральный угол AOB равен ${theta}°, длина меньшей дуги AB равна ${small}. Найдите длину большей дуги.`,
      total - small,
      circleGraphic(P, [['A', 'O', 'B']]),
      [
        L(`${360}-${theta}=${360 - theta}`),
        `Длины дуг пропорциональны их градусным мерам.`,
        L(R`${small}\cdot \dfrac{${360 - theta}}{${theta}}=${total - small}`),
      ],
    );
  }
  function crossChords(r) {
    const a = 2 * r(10, 34),
      b = 2 * r(10, 34),
      c = r(20, 80),
      P = { O: [0, 0], A: polar(5, 0), K: polar(5, a), B: polar(5, a + c), M: polar(5, a + c + b) };
    return formulaGeo(
      'crossChords',
      [a, b],
      `Хорды AB и KM пересекаются. Градусная мера дуги AK равна ${a}°, а дуги BM — ${b}°. Найдите меньший угол между хордами в градусах.`,
      (a + b) / 2,
      circleGraphic(P, [
        ['A', 'B'],
        ['K', 'M'],
      ]),
      [
        `Угол между пересекающимися внутри окружности хордами равен полусумме соответствующих дуг.`,
        L(R`\dfrac{${a}+${b}}2=${(a + b) / 2}`),
      ],
    );
  }
  function oppositeDiameter(r) {
    const a = r(10, 75),
      P = {
        O: [0, 0],
        A: polar(5, 180),
        B: polar(5, 0),
        D: polar(5, 180 - 2 * a),
        C: polar(5, choose(r, [230, 260, 300, 330])),
      };
    return formulaGeo(
      'oppositeDiameter',
      [a],
      `На окружности по разные стороны от диаметра AB отмечены точки D и C. Угол DBA равен ${a}°. Найдите угол DCB в градусах.`,
      90 - a,
      circleGraphic(P, [
        ['A', 'B'],
        ['D', 'B'],
        ['D', 'C'],
        ['C', 'B'],
      ]),
      [
        `Угол ADB равен 90° как вписанный, опирающийся на диаметр AB.`,
        L(`180-90-${a}=${90 - a}`),
        `Углы DAB и DCB опираются на одну дугу DB, поэтому равны.`,
      ],
    );
  }
  function twoDiameters(r) {
    const theta = 2 * r(25, 84),
      P = { O: [0, 0], A: polar(5, 0), C: polar(5, 180), D: polar(5, theta), B: polar(5, theta + 180) };
    return formulaGeo(
      'twoDiameters',
      [theta],
      `AC и BD — диаметры окружности с центром O. Угол AOD равен ${theta}°. Найдите угол ACB в градусах.`,
      (180 - theta) / 2,
      circleGraphic(P, [
        ['A', 'O', 'C'],
        ['B', 'O', 'D'],
        ['A', 'C', 'B'],
      ]),
      [
        L(`180-${theta}=${180 - theta}`),
        `Угол ACB опирается на дугу AB, соответствующую центральному углу AOB.`,
        L(`${180 - theta}:2=${(180 - theta) / 2}`),
      ],
    );
  }
  function tangentCircle(r) {
    const theta = r(35, 145),
      Rr = 3,
      O = [Rr / Math.sin(rad(theta / 2)), 0],
      C = [0, 0],
      A = [
        (Rr / Math.tan(rad(theta / 2))) * Math.cos(rad(theta / 2)),
        (Rr / Math.tan(rad(theta / 2))) * Math.sin(rad(theta / 2)),
      ],
      B = [A[0], -A[1]],
      P = { A, B, C, O };
    return formulaGeo(
      'tangentCircle',
      [theta],
      `В угол с вершиной C, равный ${theta}°, вписана окружность с центром O, касающаяся сторон в точках A и B. Найдите угол AOB в градусах.`,
      180 - theta,
      circleGraphic(
        P,
        [['C', 'A', 'O', 'B', 'C']],
        [
          ['C', 'A', 'O'],
          ['C', 'B', 'O'],
        ],
      ),
      [
        `Радиусы, проведённые в точки касания, перпендикулярны касательным. Углы при A и B равны 90°.`,
        L(`360-90-90-${theta}=${180 - theta}`),
      ],
    );
  }
  function parallelogramP(a, b, theta) {
    const A = [0, 0],
      B = [a, 0],
      D = polar(b, theta),
      C = add(B, D);
    return { A, B, C, D, O: mid(A, C) };
  }
  const parallelogramGraphic = (P, extra = [], dashed = [], angles = []) =>
    geom(P, { paths: [['A', 'B', 'C', 'D', 'A'], ...extra], dashed, angles });
  function paraHeight(r) {
    const a = r(3, 8) * 5,
      b = a + r(1, 6) * 5,
      s = choose(r, [0.4, 0.6, 0.8]);
    const theta = (Math.asin(s) * 180) / Math.PI,
      hSmall = b * s,
      hBig = a * s,
      P = parallelogramP(a, b, theta),
      H = [P.D[0], 0];
    P.H = H;
    return formulaGeo(
      'paraHeight',
      [a, b, hSmall],
      `Стороны параллелограмма равны ${a} и ${b}. Высота, опущенная на меньшую сторону, равна ${fmt(hSmall)}. Найдите высоту, опущенную на большую сторону.`,
      hBig,
      parallelogramGraphic(P, [], [['D', 'H']]),
      [
        `Площадь по меньшей стороне равна`,
        L(R`${a}\cdot ${T(hSmall)}=${T(a * hSmall)}`),
        `Площадь по большей стороне та же.`,
        L(`${T(a * hSmall)}:${b}=${T(hBig)}`),
      ],
    );
  }
  function paraDiagonalAngle(r) {
    const theta = 2 * r(22, 65),
      s = r(3, 9),
      P = { A: [0, 0], B: [s, 0], C: polar(2 * s, theta) };
    P.D = sub(P.C, P.B);
    P.O = mid(P.A, P.C);
    return formulaGeo(
      'paraDiagonalAngle',
      [theta],
      `В параллелограмме ABCD диагональ AC вдвое больше AB и угол ACD равен ${theta}°. Найдите меньший угол между диагоналями. Ответ в градусах.`,
      (180 - theta) / 2,
      parallelogramGraphic(P, [
        ['A', 'C'],
        ['B', 'D'],
      ]),
      [
        `Диагонали делятся пополам, AO = AB. Так как AB параллельна CD, угол BAO равен ${theta}°. Треугольник ABO равнобедренный.`,
        L(`(180-${theta}):2=${(180 - theta) / 2}`),
      ],
    );
  }
  function paraBisector(r) {
    const a = r(3, 12),
      b = a + r(2, 11),
      theta = r(45, 115),
      P = parallelogramP(a, b, theta);
    P.K = add(P.B, polar(a, theta));
    return formulaGeo(
      'paraBisector',
      [a, b],
      `В параллелограмме ABCD биссектриса угла A пересекает BC в точке K. AB = ${a}, периметр равен ${2 * (a + b)}. Найдите KC.`,
      b - a,
      parallelogramGraphic(P, [['A', 'K']]),
      [
        `Биссектриса и параллельность AD и BC дают равенство углов BAK и AKB, поэтому BK = AB = ${a}.`,
        L(`${2 * (a + b)}:2-${a}=${b}`),
        L(`${b}-${a}=${b - a}`),
      ],
    );
  }
  function paraMid(r) {
    const d = r(3, 42) * 3,
      P = { A: [0, 0], B: [d, 0], D: [d * 0.4, d * 0.8], C: [d * 1.4, d * 0.8] };
    const norm = dist(P.B, P.D),
      factor = d / norm;
    for (const k of Object.keys(P)) P[k] = mul(P[k], factor);
    P.M = mid(P.B, P.C);
    P.K = add(P.B, mul(sub(P.D, P.B), 1 / 3));
    return formulaGeo(
      'paraMid',
      [d],
      `В параллелограмме ABCD точка M — середина BC. Отрезки AM и BD пересекаются в точке K. Найдите BK, если BD = ${d}.`,
      d / 3,
      parallelogramGraphic(P, [
        ['B', 'D'],
        ['A', 'M'],
      ]),
      [
        `Треугольники AKD и MKB подобны: AD параллельна BM. Их соответствующие стороны относятся как AD:BM = 2:1, следовательно DK:BK = 2:1.`,
        L(`${d}:3=${d / 3}`),
      ],
    );
  }
  function rectangleGeo(r, kind) {
    let a, b, c;
    [a, b, c] = decimalTriple(r);
    const P = { A: [0, 0], B: [0, a], C: [b, a], D: [b, 0] };
    const graphic = parallelogramGraphic(P, [['A', 'C']]);
    const S = a * b;
    if (kind === 'areaEqDiags')
      return formulaGeo(
        'rectFromDiag',
        [a, c, 'area'],
        `У параллелограмма ABCD диагонали AC и BD равны ${c}, сторона AB = ${a}. Найдите площадь параллелограмма.`,
        S,
        parallelogramGraphic(P, [
          ['A', 'C'],
          ['B', 'D'],
        ]),
        [
          `Параллелограмм с равными диагоналями — прямоугольник.`,
          L(R`BC=\sqrt{${c}^2-${a}^2}=${b}`),
          L(R`S=${a}\cdot ${b}=${S}`),
        ],
      );
    if (kind === 'sideEqDiags')
      return formulaGeo(
        'rectFromDiag',
        [a, c, 'side'],
        `Диагонали параллелограмма равны ${c}, одна сторона равна ${a}. Найдите соседнюю сторону.`,
        b,
        graphic,
        [`Параллелограмм с равными диагоналями — прямоугольник.`, L(R`\sqrt{${c}^2-${a}^2}=${b}`)],
      );
    if (kind === 'diag')
      return formulaGeo(
        'rectDiag',
        [a, S],
        `Площадь прямоугольника равна ${S}, одна сторона равна ${a}. Найдите длину диагонали.`,
        c,
        graphic,
        [L(`${S}:${a}=${b}`), L(R`\sqrt{${a}^2+${b}^2}=${c}`)],
      );
    if (kind === 'area')
      return formulaGeo(
        'rectFromDiag',
        [a, c, 'area'],
        `Сторона прямоугольника равна ${a}, диагональ равна ${c}. Найдите площадь прямоугольника.`,
        S,
        graphic,
        [L(R`\sqrt{${c}^2-${a}^2}=${b}`), L(R`S=${a}\cdot ${b}=${S}`)],
      );
    if (kind === 'point') {
      const Q = { A: [0, 0], B: [0, a], C: [a + b, a], D: [a + b, 0], E: [a, a] };
      return formulaGeo(
        'rectPoint',
        [a, a + b],
        `На стороне BC прямоугольника ABCD отмечена точка E так, что ABE — равнобедренный треугольник. AB = ${a}, AD = ${a + b}. Найдите ED.`,
        c,
        parallelogramGraphic(Q, [
          ['A', 'E'],
          ['E', 'D'],
        ]),
        [`AB = BE = ${a}.`, L(`${a + b}-${a}=${b}`), L(R`ED=\sqrt{${a}^2+${b}^2}=${c}`)],
      );
    }
    if (kind === 'areaTanA' || kind === 'areaTanB') {
      const denom = b,
        rat = a / b;
      return formulaGeo(
        'rectTanArea',
        [kind === 'areaTanA' ? a : b, a, b, kind],
        `В прямоугольнике ABCD ${kind === 'areaTanA' ? `AB = ${a}` : `BC = ${b}`}, ${M(R`\operatorname{tg}\angle CAD=\dfrac{${a}}{${b}}`)}. Найдите площадь.`,
        S,
        graphic,
        [
          `В прямоугольном треугольнике ACD тангенс угла CAD равен AB:AD.`,
          kind === 'areaTanA' ? L(R`AD=${a}:\dfrac{${a}}{${b}}=${b}`) : L(R`AB=${b}\cdot \dfrac{${a}}{${b}}=${a}`),
          L(R`S=${a}\cdot ${b}=${S}`),
        ],
      );
    }
    if (kind === 'sinArea')
      return formulaGeo(
        'rectSin',
        [S, b],
        `Площадь прямоугольника ABCD равна ${S}, BC = ${b}. Найдите синус угла CAB.`,
        b / c,
        graphic,
        [
          L(`AB=${S}:${b}=${a}`),
          L(R`AC=\sqrt{${a}^2+${b}^2}=${c}`),
          L(R`\sin\angle CAB=\dfrac{${b}}{${c}}=${T(b / c)}`),
        ],
      );
    // Для тангенса подбираем основание с десятичной дробью в отношении катетов.
    const w = choose(r, [2, 4, 5, 8, 10, 20]) * r(1, 5),
      h = (w * r(2, 18)) / 10,
      Q = { A: [0, 0], B: [0, h], C: [w, h], D: [w, 0] };
    return formulaGeo(
      'rectTan',
      [w, h],
      `Площадь прямоугольника ABCD равна ${fmt(w * h)}, сторона BC = ${w}. Найдите тангенс угла CAD.`,
      h / w,
      parallelogramGraphic(Q, [['A', 'C']]),
      [L(`AB=${T(w * h)}:${w}=${T(h)}`), L(R`\operatorname{tg}\angle CAD=\dfrac{${T(h)}}{${w}}=${T(h / w)}`)],
    );
  }
  function parallelAngles(r) {
    const a = r(25, 70),
      b = r(25, 70),
      h = 4,
      A = [0, 0],
      C = [h / Math.tan(rad(a)), h],
      B = [C[0] + h / Math.tan(rad(b)), 0],
      P = { A, B, C, _m: [-1, 0], _m2: [B[0] + 1, 0], _n: [-1, h], D: [B[0] + 1, h] };
    const angle = 180 - a - b;
    return formulaGeo(
      'parallelAngles',
      [a, b],
      `Прямые AB и CD параллельны. Точка C лежит над отрезком AB. Угол CAB равен ${a}°, угол BCD равен ${b}°. Найдите угол ACB в градусах.`,
      angle,
      geom(P, {
        paths: [
          ['_m', '_m2'],
          ['_n', 'D'],
          ['A', 'C', 'B'],
        ],
      }),
      [`Угол ABC равен ${b}° как накрест лежащий с BCD.`, L(`180-${a}-${b}=${angle}`)],
    );
  }
  // Группы с разными формулировками одного чертежа сохраняют свои ID.
  function aliases(n, ids, build) {
    for (const id of ids.split(' ')) register(n, id.includes('--') ? id : 'plane--' + id, build);
  }
  aliases(12, '22caa23a35 38571c0a4b', inscribedArc);
  aliases(12, '09470bb062', (r) => cyclicQuad(r, false));
  aliases(12, '20aeb9dca9', (r) => cyclicQuad(r, true));
  aliases(12, '8752ef4370', clockAngle);
  aliases(12, 'c4afd973b4 75f391191b', (r) => adjacentBisect(r, false));
  aliases(12, '571963acbf 4a33d179b0', (r) => adjacentBisect(r, true));
  aliases(12, '92ffb11b1b 360b8f14ca c5b9104247', (r) => diameterTask(r, 'diameter'));
  aliases(12, '343999220b ec64f30761', arcLength);
  aliases(12, 'e1d2e859d0 beb0557c34', (r) => diameterTask(r, 'cos'));
  aliases(12, 'b204b2bbdb', (r) => diameterTask(r, 'radius'));
  aliases(12, '0ae8250a31 a97d44c0bc', (r) => diameterTask(r, 'sin'));
  aliases(12, '54c49cab0a', crossChords);
  aliases(12, '27da2394c1 2076c182a4', oppositeDiameter);
  aliases(12, '232b5fea1b e079fe89a8 efec03d4a2', twoDiameters);
  aliases(12, '4e25fc0ee1 2d9d7f3317 5ff531ac60', (r) => diameterTask(r, 'chord'));
  aliases(12, '405f74a5ec', tangentCircle);
  aliases(12, 'a2a3188645 7b1af4e555 842d8eb478 dabd276367', paraHeight);
  aliases(12, 'dcedf35e6c d831191b3f', paraDiagonalAngle);
  aliases(12, 'b15f48166c 036df750df', paraBisector);
  aliases(12, 'd0c151689c', (r) => rectangleGeo(r, 'areaEqDiags'));
  aliases(12, '9049577561 0c35cf5dfc', (r) => rectangleGeo(r, 'sideEqDiags'));
  aliases(12, 'fae5312da3 221d52a419', parallelAngles);
  aliases(12, '33e324480d', (r) => rectangleGeo(r, 'diag'));
  aliases(12, '51beab18c8', (r) => rectangleGeo(r, 'point'));
  aliases(12, '99819a561d', (r) => rectangleGeo(r, 'area'));
  aliases(12, '2345fd834e', (r) => rectangleGeo(r, 'areaTanA'));
  aliases(12, 'd97f83512b', (r) => rectangleGeo(r, 'areaTanB'));
  aliases(12, '6e46c32cb9', (r) => rectangleGeo(r, 'sinArea'));
  aliases(12, '82f2cfb332 f1a1829124 c01296c8b6', (r) => rectangleGeo(r, 'tan'));
  aliases(12, 'similarity--34a2411909 similarity--0dfd343c01', paraMid);

  function rhombusPoints(x, y) {
    return { A: [-x, 0], B: [0, y], C: [x, 0], D: [0, -y], O: [0, 0] };
  }
  function rhombus(r, kind) {
    let x, y, s;
    [x, y, s] = decimalTriple(r);
    if (kind === 'tanArea' || kind === 'tanSide') {
      x = choose(r, [4, 5, 8, 10, 20]) * r(1, 3);
      y = (x * r(2, 18)) / 10;
      s = Math.sqrt(x * x + y * y);
    }
    const P = rhombusPoints(x, y),
      graphic = parallelogramGraphic(
        P,
        [
          ['A', 'C'],
          ['B', 'D'],
        ],
        [],
        [['A', 'O', 'B']],
      );
    if (kind === 'diagAngle' || kind === 'perimeterAngle' || kind === 'paraDiagAngle') {
      const side = r(3, 60),
        angle = choose(r, [120, 240]),
        Q = parallelogramP(side, side, 60);
      return formulaGeo(
        'rhombus60',
        [side, kind],
        kind === 'paraDiagAngle'
          ? `В параллелограмме ABCD диагонали перпендикулярны, сумма углов A и C равна 120°, AB = ${side}. Найдите BD.`
          : kind === 'diagAngle'
            ? `Сумма двух углов ромба равна ${angle}°, периметр равен ${4 * side}. Найдите меньшую диагональ.`
            : `Сумма двух углов ромба равна ${angle}°, меньшая диагональ равна ${side}. Найдите периметр.`,
        kind === 'perimeterAngle' ? 4 * side : side,
        parallelogramGraphic(Q, [
          ['A', 'C'],
          ['B', 'D'],
        ]),
        [
          `Острый угол ромба равен 60°. Треугольник ABD равносторонний, поэтому меньшая диагональ BD равна стороне ромба.`,
          kind === 'perimeterAngle'
            ? L(`4\\cdot ${side}=${4 * side}`)
            : kind === 'paraDiagAngle'
              ? `BD = AB = ${side}.`
              : L(`${4 * side}:4=${side}`),
        ],
      );
    }
    if (kind === 'areaHeight' || kind === 'areaSquare') {
      const side = r(4, 50) * 2,
        h = side / 2,
        Q = parallelogramP(side, side, 30);
      return formulaGeo(
        'rhombus30',
        [side, kind],
        kind === 'areaHeight'
          ? `Высота ромба равна ${h}, острый угол равен 30°. Найдите площадь ромба.`
          : `Ромб и квадрат имеют одинаковые стороны. Острый угол ромба равен 30°, площадь квадрата ${side * side}. Найдите площадь ромба.`,
        side * h,
        parallelogramGraphic(Q),
        kind === 'areaHeight'
          ? [L(R`a=\dfrac{${h}}{\sin30^\circ}=${2 * h}`), L(R`S=${side}\cdot ${h}=${side * h}`)]
          : [L(R`S=a^2\sin30^\circ=${side * side}\cdot \dfrac12=${side * h}`)],
      );
    }
    if (kind === 'paraDiag')
      return formulaGeo(
        'rhombusDiag',
        [s, 2 * x],
        `Диагонали параллелограмма ABCD являются биссектрисами его углов. AB = ${s}, AC = ${2 * x}. Найдите BD.`,
        2 * y,
        graphic,
        [
          `Параллелограмм является ромбом. Диагонали делятся пополам и перпендикулярны.`,
          L(`AO=${2 * x}:2=${x}`),
          L(R`BO=\sqrt{${s}^2-${x}^2}=${y}`),
          L(`BD=2\\cdot ${y}=${2 * y}`),
        ],
      );
    if (kind === 'perimeterDiags')
      return formulaGeo(
        'rhombusPerim',
        [2 * x, 2 * y],
        `В параллелограмме диагонали являются биссектрисами его углов и равны ${2 * x} и ${2 * y}. Найдите периметр.`,
        4 * s,
        graphic,
        [
          `Это ромб, диагонали перпендикулярны и делятся пополам.`,
          L(R`a=\sqrt{${x}^2+${y}^2}=${s}`),
          L(`4\\cdot ${s}=${4 * s}`),
        ],
      );
    if (kind === 'areaDiag')
      return formulaGeo(
        'rhombusArea',
        [s, 2 * x],
        `Сторона ромба равна ${s}, одна из диагоналей равна ${2 * x}. Найдите площадь ромба.`,
        2 * x * y,
        graphic,
        [
          L(`AO=${2 * x}:2=${x}`),
          L(R`BO=\sqrt{${s}^2-${x}^2}=${y}`),
          L(R`S=\dfrac{${2 * x}\cdot ${2 * y}}2=${2 * x * y}`),
        ],
      );
    if (kind === 'sinB' || kind === 'sinA' || kind === 'sinDiags') {
      const isB = kind === 'sinB',
        answer = isB ? x / s : y / s;
      return formulaGeo(
        'rhombusTrig',
        [x, y, s, kind],
        kind === 'sinDiags'
          ? `В ромбе ABCD диагонали AC = ${2 * x}, BD = ${2 * y}. Найдите синус угла BAC.`
          : `В ромбе ABCD сторона AB = ${s}, диагональ ${isB ? 'BD' : 'AC'} = ${isB ? 2 * y : 2 * x}. Найдите синус угла ${isB ? 'ABD' : 'BAC'}.`,
        answer,
        graphic,
        [
          `Диагонали ромба взаимно перпендикулярны и делятся пополам. AO = ${x}, BO = ${y}.`,
          kind === 'sinDiags'
            ? L(R`AB=\sqrt{${x}^2+${y}^2}=${s}`)
            : L(R`${isB ? 'AO' : 'BO'}=\sqrt{${s}^2-${isB ? y : x}^2}=${isB ? x : y}`),
          L(R`\sin\angle ${isB ? 'ABD' : 'BAC'}=\dfrac{${isB ? x : y}}{${s}}=${T(answer)}`),
        ],
      );
    }
    if (kind === 'sideArea')
      return formulaGeo(
        'rhombusSideArea',
        [2 * x, 2 * x * y],
        `Одна из диагоналей ромба равна ${2 * x}, площадь равна ${2 * x * y}. Найдите сторону.`,
        s,
        graphic,
        [L(R`d_2=\dfrac{2\cdot ${2 * x * y}}{${2 * x}}=${2 * y}`), L(R`a=\sqrt{${x}^2+${y}^2}=${s}`)],
      );
    const sideSquared = x * x + y * y,
      sideText = Number.isInteger(s)
        ? fmt(s)
        : Number.isInteger(sideSquared)
          ? rootTex(sideSquared)
          : R`\sqrt{${T(sideSquared)}}`;
    return formulaGeo(
      'rhombusTan',
      [x, y, kind],
      kind === 'tanArea'
        ? `В ромбе ABCD диагональ AC = ${2 * x}, площадь ромба равна ${fmt(2 * x * y)}. Найдите тангенс угла BAC.`
        : `В ромбе ABCD диагональ AC = ${2 * x}, сторона ${M(`AB=${sideText}`)}. Найдите тангенс угла BAC.`,
      y / x,
      graphic,
      kind === 'tanArea'
        ? [
            L(R`BD=\dfrac{2\cdot ${T(2 * x * y)}}{${2 * x}}=${T(2 * y)}`),
            L(R`\operatorname{tg}\angle BAC=\dfrac{BO}{AO}=\dfrac{${T(y)}}{${x}}=${T(y / x)}`),
          ]
        : [
            L(R`BO=\sqrt{${T(sideSquared)}-${x}^2}=${T(y)}`),
            L(R`\operatorname{tg}\angle BAC=\dfrac{${T(y)}}{${x}}=${T(y / x)}`),
          ],
    );
  }
  function rightTriangle(r, kind) {
    let [a, b, c] = decimalTriple(r);
    if (kind === 'height') {
      const factor = choose(r, [1, 2, 3]);
      a *= factor;
      b *= factor;
      c *= factor;
    }
    if (kind === 'tan' || kind === 'tanArea' || kind === 'tanB' || kind === 'areaTan' || kind === 'hypTan') {
      b = choose(r, [2, 4, 5, 8, 10, 20]) * r(1, 5);
      a = (b * r(2, 18)) / 10;
      if (kind === 'hypTan') {
        [a, b, c] = decimalTriple(r);
      } else {
        c = Math.sqrt(a * a + b * b);
      }
    }
    const P = { A: [a, 0], B: [0, b], C: [0, 0] },
      S = (a * b) / 2;
    P.H = [(a * b * b) / (c * c), (b * a * a) / (c * c)];
    const graphic = triangleGraphic(P, [], [], [['A', 'C', 'B']]);
    const hGraphic = triangleGraphic(
      P,
      [['C', 'H']],
      [],
      [
        ['A', 'C', 'B'],
        ['A', 'H', 'C'],
      ],
    );
    if (kind === 'height')
      return formulaGeo(
        'rightHeight',
        [a, b],
        `Катеты прямоугольного треугольника равны ${a} и ${b}. Найдите высоту, опущенную на гипотенузу.`,
        (a * b) / c,
        hGraphic,
        [
          L(R`AB=\sqrt{${a}^2+${b}^2}=${c}`),
          `Приравняем два выражения для удвоенной площади.`,
          L(R`${a}\cdot ${b}=${c}\cdot CH`),
          L(R`CH=\dfrac{${a * b}}{${c}}=${T((a * b) / c)}`),
        ],
      );
    if (kind === 'midHyp') {
      P.M = mid(P.A, P.C);
      P.N = mid(P.A, P.B);
      return formulaGeo(
        'rightMidHyp',
        [a, b / 2],
        `Катет AC прямоугольного треугольника ABC равен ${a}. Отрезок между серединой AC и серединой гипотенузы AB равен ${fmt(b / 2)}. Найдите гипотенузу AB.`,
        c,
        triangleGraphic(P, [['M', 'N']], [], [['A', 'C', 'B']]),
        [
          `Средняя линия MN параллельна BC и равна его половине.`,
          L(`BC=2\\cdot ${T(b / 2)}=${b}`),
          L(R`AB=\sqrt{${a}^2+${b}^2}=${c}`),
        ],
      );
    }
    if (kind === 'hypArea')
      return formulaGeo(
        'rightHypArea',
        [a, S],
        `Площадь прямоугольного треугольника равна ${fmt(S)}, один из катетов ${a}. Найдите гипотенузу.`,
        c,
        graphic,
        [L(R`b=\dfrac{2\cdot ${T(S)}}{${a}}=${b}`), L(R`c=\sqrt{${a}^2+${b}^2}=${c}`)],
      );
    if (kind === 'area')
      return formulaGeo(
        'rightArea',
        [a, c],
        `Гипотенуза прямоугольного треугольника равна ${c}, катет равен ${a}. Найдите площадь треугольника.`,
        S,
        graphic,
        [L(R`b=\sqrt{${c}^2-${a}^2}=${b}`), L(R`S=\dfrac{${a}\cdot ${b}}2=${T(S)}`)],
      );
    if (kind === 'areaCos' || kind === 'areaSin') {
      const isSin = kind === 'areaSin';
      return formulaGeo(
        'rightAreaTrig',
        [c, b / c, kind],
        `В треугольнике ABC угол C — прямой. ${M(`${isSin ? '\\sin A' : '\\cos B'}=\\dfrac{${b}}{${c}}`)}, AB = ${c}. Найдите площадь.`,
        S,
        graphic,
        [
          L(R`BC=${c}\cdot \dfrac{${b}}{${c}}=${b}`),
          L(R`AC=\sqrt{${c}^2-${b}^2}=${a}`),
          L(R`S=\dfrac{${a}\cdot ${b}}2=${T(S)}`),
        ],
      );
    }
    if (kind === 'midMin' || kind === 'midMax') {
      P.M = mid(P.A, P.B);
      P.N = mid(P.B, P.C);
      P.K = mid(P.A, P.C);
      const small = Math.min(a, b),
        big = Math.max(a, b);
      return formulaGeo(
        'rightMid',
        [a, b, c, kind],
        kind === 'midMin'
          ? `Наибольший катет прямоугольного треугольника равен ${big}, гипотенуза равна ${c}. Найдите наименьшую среднюю линию.`
          : `Катеты прямоугольного треугольника равны ${a} и ${b}. Найдите наибольшую среднюю линию.`,
        kind === 'midMin' ? small / 2 : c / 2,
        triangleGraphic(P, [['M', 'N', 'K', 'M']], [], [['A', 'C', 'B']]),
        [
          kind === 'midMin' ? L(R`\sqrt{${c}^2-${big}^2}=${small}`) : L(R`\sqrt{${a}^2+${b}^2}=${c}`),
          `Средняя линия равна половине соответствующей стороны.`,
          L(`${kind === 'midMin' ? small : c}:2=${T((kind === 'midMin' ? small : c) / 2)}`),
        ],
      );
    }
    if (kind === 'trigHeight' || kind === 'projection') {
      const answer = kind === 'trigHeight' ? (a * b) / c : (b * b) / c;
      return formulaGeo(
        'rightProjection',
        [a, b, c, kind],
        `В треугольнике ABC угол C прямой, BC = ${b}, ${M(`${kind === 'trigHeight' ? '\\cos A' : '\\sin A'}=\\dfrac{${kind === 'trigHeight' ? a : b}}{${c}}`)}. CH — высота. Найдите ${kind === 'trigHeight' ? 'CH' : 'BH'}.`,
        answer,
        hGraphic,
        [
          `В прямоугольном треугольнике BCH ${kind === 'trigHeight' ? 'sin B = cos A' : 'cos B = sin A'}.`,
          L(
            R`${kind === 'trigHeight' ? 'CH' : 'BH'}=BC\cdot \dfrac{${kind === 'trigHeight' ? a : b}}{${c}}=${T(answer)}`,
          ),
        ],
      );
    }
    if (kind === 'cosB' || kind === 'sinA')
      return formulaGeo(
        'rightTrig',
        [a, c, kind],
        `В треугольнике ABC угол C равен 90°, AB = ${c}, AC = ${a}. Найдите ${M(kind === 'cosB' ? R`\cos B` : R`\sin A`)}.`,
        b / c,
        graphic,
        [L(R`BC=\sqrt{${c}^2-${a}^2}=${b}`), L(R`\dfrac{BC}{AB}=\dfrac{${b}}{${c}}=${T(b / c)}`)],
      );
    if (kind === 'legCos' || kind === 'legSin') {
      const isSin = kind === 'legSin',
        known = isSin ? b : a;
      return formulaGeo(
        'rightLegTrig',
        [c, known / c, kind],
        `В треугольнике ABC угол C прямой, AB = ${c}, ${M(`${isSin ? '\\sin A' : '\\cos A'}=\\dfrac{${known}}{${c}}`)}. Найдите ${isSin ? 'AC' : 'BC'}.`,
        isSin ? a : b,
        graphic,
        [
          L(R`${isSin ? 'BC' : 'AC'}=${c}\cdot \dfrac{${known}}{${c}}=${known}`),
          L(R`\sqrt{${c}^2-${known}^2}=${isSin ? a : b}`),
        ],
      );
    }
    if (kind === 'areaTan')
      return formulaGeo(
        'rightAreaTan',
        [b, a / b],
        `В треугольнике ABC угол C прямой, BC = ${b}, ${M(R`\operatorname{tg}B=${T(a / b)}`)}. Найдите площадь треугольника.`,
        S,
        graphic,
        [L(R`AC=${b}\cdot ${T(a / b)}=${T(a)}`), L(R`S=\dfrac{${b}\cdot ${T(a)}}2=${T(S)}`)],
      );
    if (kind === 'hypTan')
      return formulaGeo(
        'rightHypTan',
        [b, b / a],
        `В треугольнике ABC угол C равен 90°, BC = ${b}, ${M(R`\operatorname{tg}A=\dfrac{${b}}{${a}}`)}. Найдите AB.`,
        c,
        graphic,
        [L(R`AC=${b}:\dfrac{${b}}{${a}}=${a}`), L(R`AB=\sqrt{${a}^2+${b}^2}=${c}`)],
      );
    if (kind === 'tanArea' || kind === 'tanB')
      return formulaGeo(
        'rightTanArea',
        [b, S],
        `В треугольнике ABC угол C равен 90°, BC = ${b}, площадь равна ${fmt(S)}. Найдите тангенс угла B.`,
        a / b,
        graphic,
        [L(R`AC=\dfrac{2\cdot ${T(S)}}{${b}}=${T(a)}`), L(R`\operatorname{tg}B=\dfrac{AC}{BC}=${T(a / b)}`)],
      );
    if (kind === 'tan') {
      // Показываем гипотенузу в точной записи, если она иррациональна.
      const Q = { A: [b, 0], B: [0, a], C: [0, 0] },
        c2 = a * a + b * b,
        cText = Number.isInteger(c2) ? rootTex(c2) : R`\sqrt{${T(c2)}}`;
      return formulaGeo(
        'rightTan',
        [a, b],
        `В треугольнике ABC угол C равен 90°, ${M(`AB=${cText}`)}, BC = ${fmt(a)}. Найдите тангенс угла A.`,
        a / b,
        triangleGraphic(Q, [], [], [['A', 'C', 'B']]),
        [L(R`AC=\sqrt{${T(c2)}-${T(a)}^2}=${T(b)}`), L(R`\operatorname{tg}A=\dfrac{${T(a)}}{${b}}=${T(a / b)}`)],
      );
    }
    throw Error(kind);
  }
  function angleRightTriangle(r, kind) {
    const small = r(4, 42),
      hyp = 2 * small,
      other = small * Math.sqrt(3),
      atB = kind === 'legB' || kind === 'hypAdjacent',
      P = atB ? { A: [other, 0], B: [0, small], C: [0, 0] } : { A: [other, 0], B: [0, small], C: [0, 0] };
    const askHyp = kind.startsWith('hyp'),
      angle = atB ? 60 : 30,
      known = askHyp ? small : hyp,
      outer = 180 - angle,
      side = kind === 'hypAdjacent' ? 'AC' : kind === 'legB' ? 'BC' : 'BC';
    if (kind === 'hypAdjacent') {
      // При B=60° прилежащим коротким катетом является BC;
      // исходная форма с внешним углом A=120° использует AC.
      P.A = [small, 0];
      P.B = [0, other];
      return formulaGeo(
        'angleRight',
        [small, 'hyp'],
        `В прямоугольном треугольнике ABC внешний угол при вершине A равен 120°. Катет AC = ${small}. Найдите гипотенузу AB.`,
        hyp,
        triangleGraphic(P, [], [], [['A', 'C', 'B']]),
        [`Угол A равен 60°. Катет AC лежит напротив угла 30° при B.`, L(`AB=2\\cdot ${small}=${hyp}`)],
      );
    }
    if (kind === 'legB') {
      return formulaGeo(
        'angleRight',
        [hyp, 'leg'],
        `В прямоугольном треугольнике ABC угол C — прямой, AB = ${hyp}. Внешний угол при вершине B равен 120°. Найдите BC.`,
        small,
        triangleGraphic(P, [], [], [['A', 'C', 'B']]),
        [`Внутренний угол B равен 60°, угол A — 30°. Катет BC лежит напротив угла A.`, L(`${hyp}:2=${small}`)],
      );
    }
    return formulaGeo(
      'angleRight',
      [known, askHyp ? 'hyp' : 'leg'],
      askHyp
        ? `В прямоугольном треугольнике ABC внешний угол при вершине A равен ${outer}°, BC = ${small}. Найдите гипотенузу AB.`
        : `В прямоугольном треугольнике ABC внешний угол при вершине A равен 150°, AB = ${hyp}. Найдите BC.`,
      askHyp ? hyp : small,
      triangleGraphic(P, [], [], [['A', 'C', 'B']]),
      [
        `Внутренний угол A равен 30°, катет BC составляет половину гипотенузы.`,
        askHyp ? L(`${small}\\cdot 2=${hyp}`) : L(`${hyp}:2=${small}`),
      ],
    );
  }
  function isoTriangle(r, kind) {
    let [x, h, s] = decimalTriple(r);
    if (['areaHeightTan', 'areaBaseTan', 'sideTan'].includes(kind)) {
      x = choose(r, [2, 4, 5, 8, 10, 20]) * r(1, 5);
      h = (x * r(2, 18)) / 10;
      s = Math.sqrt(x * x + h * h);
      if (kind === 'sideTan') {
        [x, h, s] = triple(r);
      }
    }
    const P = { A: [-x, 0], B: [0, h], C: [x, 0], M: [0, 0], K: [0, 0] },
      S = x * h;
    P.N = mid(P.B, P.C);
    P.P = mid(P.B, P.C);
    const graphic = triangleGraphic(P, [['B', 'M']], [], [['B', 'M', 'A']]);
    if (kind === 'midSegment') {
      P.K = [0, 0];
      P.M = mid(P.A, P.B);
      return formulaGeo(
        'isoMid',
        [s, h],
        `В равнобедренном треугольнике ABC медиана BK = ${h}, боковая сторона BC = ${s}. MN соединяет середины боковых сторон. Найдите MN.`,
        x,
        triangleGraphic(
          P,
          [
            ['B', 'K'],
            ['M', 'N'],
          ],
          [],
          [['B', 'K', 'A']],
        ),
        [L(R`AK=\sqrt{${s}^2-${h}^2}=${x}`), `MN = AC:2 = AK.`, L(`MN=${x}`)],
      );
    }
    if (kind === 'segmentKP')
      return formulaGeo(
        'isoKP',
        [2 * x, h],
        `В равнобедренном треугольнике ABC основание AC = ${2 * x}, высота BK = ${h}, P — середина BC. Найдите KP.`,
        s / 2,
        triangleGraphic(
          P,
          [
            ['B', 'K'],
            ['K', 'P'],
          ],
          [],
          [['B', 'K', 'C']],
        ),
        [
          `KP — медиана прямоугольного треугольника BKC, проведённая к гипотенузе BC.`,
          L(R`BC=\sqrt{${x}^2+${h}^2}=${s}`),
          L(`${s}:2=${T(s / 2)}`),
        ],
      );
    if (kind === 'cos' || kind === 'sin')
      return formulaGeo(
        'isoTrig',
        [x, h, s, kind],
        kind === 'cos'
          ? `В равнобедренном треугольнике ABC AB = BC = ${s}, медиана BM = ${h}. Найдите косинус угла BAC.`
          : `В треугольнике ABC AB = BC = ${s}, AC = ${2 * x}. Найдите синус угла BAC.`,
        kind === 'cos' ? x / s : h / s,
        graphic,
        [
          `Медиана к основанию является высотой.`,
          kind === 'cos' ? L(R`AM=\sqrt{${s}^2-${h}^2}=${x}`) : L(R`BM=\sqrt{${s}^2-${x}^2}=${h}`),
          L(
            R`${kind === 'cos' ? '\\cos A' : '\\sin A'}=\dfrac{${kind === 'cos' ? x : h}}{${s}}=${T((kind === 'cos' ? x : h) / s)}`,
          ),
        ],
      );
    if (kind === 'areaSideSin')
      return formulaGeo(
        'isoAreaSin',
        [s, h / s],
        `В равнобедренном треугольнике ABC AB = BC = ${s}, ${M(R`\sin A=\dfrac{${h}}{${s}}`)}. Найдите площадь треугольника.`,
        S,
        graphic,
        [L(R`BM=${s}\cdot \dfrac{${h}}{${s}}=${h}`), L(R`AM=\sqrt{${s}^2-${h}^2}=${x}`), L(R`S=${x}\cdot ${h}=${S}`)],
      );
    if (kind === 'areaHeightTan' || kind === 'areaBaseTan')
      return formulaGeo(
        'isoAreaTan',
        [x, h, kind],
        `В равнобедренном треугольнике ABC ${kind === 'areaHeightTan' ? `высота BM = ${fmt(h)}` : `основание AC = ${2 * x}`}. ${M(R`\operatorname{tg} A=${T(h / x)}`)}. Найдите площадь.`,
        S,
        graphic,
        [
          kind === 'areaHeightTan' ? L(R`AM=${T(h)}:${T(h / x)}=${x}`) : L(R`BM=${x}\cdot ${T(h / x)}=${T(h)}`),
          L(R`S=${x}\cdot ${T(h)}=${T(S)}`),
        ],
      );
    if (kind === 'sideMid') {
      P.M = mid(P.A, P.B);
      return formulaGeo(
        'isoSideMid',
        [x, h],
        `В равнобедренном треугольнике ABC с основанием AC медиана BK = ${h}, отрезок MN между серединами боковых сторон равен ${x}. Найдите AB.`,
        s,
        triangleGraphic(
          P,
          [
            ['B', 'K'],
            ['M', 'N'],
          ],
          [],
          [['B', 'K', 'A']],
        ),
        [`MN равна половине основания, AK = MN = ${x}.`, L(R`AB=\sqrt{${x}^2+${h}^2}=${s}`)],
      );
    }
    if (kind === 'sideArea' || kind === 'sideMedianArea')
      return formulaGeo(
        'isoSideArea',
        [x, h, kind],
        kind === 'sideArea'
          ? `В равнобедренном треугольнике ABC основание AC = ${2 * x}, площадь равна ${S}. Найдите AB.`
          : `В треугольнике ABC AB = BC, медиана BM = ${h}, площадь равна ${S}. Найдите AB.`,
        s,
        graphic,
        [kind === 'sideArea' ? L(`BM=${S}:${x}=${h}`) : L(`AM=${S}:${h}=${x}`), L(R`AB=\sqrt{${x}^2+${h}^2}=${s}`)],
      );
    if (kind === 'sideTan')
      return formulaGeo(
        'isoSideTan',
        [x, h],
        `В равнобедренном треугольнике ABC основание AC = ${2 * x}, ${M(R`\operatorname{tg}\angle BAC=\dfrac{${h}}{${x}}`)}. Найдите AB.`,
        s,
        graphic,
        [L(R`AM=${2 * x}:2=${x}`), L(R`BM=${x}\cdot \dfrac{${h}}{${x}}=${h}`), L(R`AB=\sqrt{${x}^2+${h}^2}=${s}`)],
      );
    if (kind === 'sideMedianTan')
      return formulaGeo(
        'isoSideTanMedian',
        [x, h],
        `В равнобедренном треугольнике ABC медиана BM, проведённая к основанию, равна ${h}, ${M(R`\operatorname{tg} A=\dfrac{${h}}{${x}}`)}. Найдите AB.`,
        s,
        graphic,
        [L(R`AM=${h}:\dfrac{${h}}{${x}}=${x}`), L(R`AB=\sqrt{${x}^2+${h}^2}=${s}`)],
      );
    if (kind === 'sideMedian')
      return formulaGeo(
        'isoSideMedian',
        [2 * x, h],
        `В треугольнике ABC медиана BM перпендикулярна AC. BM = ${h}, AC = ${2 * x}. Найдите длину AB.`,
        s,
        graphic,
        [L(`${2 * x}:2=${x}`), L(R`AB=\sqrt{${x}^2+${h}^2}=${s}`)],
      );
    if (kind === 'median')
      return formulaGeo(
        'isoMedian',
        [s, 2 * x],
        `В треугольнике ABC AB = BC = ${s}, AC = ${2 * x}. Найдите длину медианы BM.`,
        h,
        graphic,
        [`Медиана BM является высотой.`, L(`${2 * x}:2=${x}`), L(R`BM=\sqrt{${s}^2-${x}^2}=${h}`)],
      );
    return formulaGeo(
      'isoArea',
      [s, 2 * x],
      `В треугольнике ABC AB = BC = ${s}, AC = ${2 * x}. Найдите площадь.`,
      S,
      graphic,
      [L(`${2 * x}:2=${x}`), L(R`BM=\sqrt{${s}^2-${x}^2}=${h}`), L(R`S=\dfrac{${2 * x}\cdot ${h}}2=${S}`)],
    );
  }
  function iso120(r, kind) {
    const h = r(3, 22),
      s = 2 * h,
      x = h * Math.sqrt(3),
      P = { A: [-x, 0], B: [0, h], C: [x, 0], K: [0, 0] };
    let text, answer, steps;
    if (kind === 'side' || kind === 'sideExt') {
      text =
        kind === 'side'
          ? `В равнобедренном треугольнике ABC угол ABC равен 120°. Высота BK = ${h}. Найдите AB.`
          : `В равнобедренном треугольнике ABC внешний угол при основании равен 150°, медиана BK к основанию равна ${h}. Найдите боковую сторону AB.`;
      answer = s;
      steps = [
        `Угол при основании равен 30°. Высота BK в прямоугольном треугольнике ABK лежит напротив этого угла, значит равна половине гипотенузы AB.`,
        L(`${h}\\cdot 2=${s}`),
      ];
    } else {
      text =
        kind === 'bisector'
          ? `В треугольнике ABC AB = BC = ${s}, угол ABC равен 120°, BK — биссектриса. Найдите BK.`
          : kind === 'medianExt'
            ? `В треугольнике ABC AB = BC = ${s}, внешний угол при C равен 150°. Найдите медиану BK.`
            : `В треугольнике ABC внешние углы при A и C равны 150°, AB = ${s}. Найдите биссектрису BK.`;
      answer = h;
      steps = [
        `Углы при основании равны 30°. В равнобедренном треугольнике медиана, биссектриса и высота к основанию совпадают.`,
        L(`${s}:2=${h}`),
      ];
    }
    return formulaGeo(
      'iso120',
      [h, kind],
      text,
      answer,
      triangleGraphic(P, [['B', 'K']], [], [['A', 'K', 'B']]),
      steps,
    );
  }
  aliases(12, 'c61e9535d0', (r) => rhombus(r, 'paraDiagAngle'));
  aliases(12, '8b972f6648', (r) => rhombus(r, 'paraDiag'));
  aliases(12, '3fcfbf8e1e 98c6c8914f', (r) => rhombus(r, 'perimeterDiags'));
  aliases(12, 'd81589aa75 cbcad70cad', (r) => rightTriangle(r, 'height'));
  aliases(12, 'f899723b50 ee6707cc31', (r) => rightTriangle(r, 'midHyp'));
  aliases(12, '4da203445f', (r) => rightTriangle(r, 'hypArea'));
  aliases(12, '0a2ca39f96', (r) => angleRightTriangle(r, 'hyp'));
  aliases(12, 'c3d3d4b26b', (r) => angleRightTriangle(r, 'hypAdjacent'));
  aliases(12, '9706b62d6b 127422e230', (r) => angleRightTriangle(r, 'leg'));
  aliases(12, '1630bac2a1 9494b12a46', (r) => rightTriangle(r, 'area'));
  aliases(12, '68fafa88cf 13d786cb6f 75eaf1dbf1', (r) => rightTriangle(r, 'areaCos'));
  aliases(12, 'f562d6c62d', (r) => rightTriangle(r, 'midMin'));
  aliases(12, '65bfaed069', (r) => rightTriangle(r, 'midMax'));
  aliases(12, '00973b9bb9 e0cf52ea2e', (r) => isoTriangle(r, 'midSegment'));
  aliases(12, '93fcf90e64', (r) => isoTriangle(r, 'segmentKP'));
  aliases(12, '0f89b40dfc 27edbd6a7b d406d1007c', (r) => isoTriangle(r, 'cos'));
  aliases(12, '9d422f08c8', (r) => isoTriangle(r, 'areaSideSin'));
  aliases(12, 'a17c39e9c0', (r) => isoTriangle(r, 'areaHeightTan'));
  aliases(12, '9747115d98 65b32a01ce', (r) => isoTriangle(r, 'areaBaseTan'));
  aliases(12, '000a441115 ebc0e1154e', (r) => isoTriangle(r, 'sideMid'));
  aliases(12, '42df8351cc 35e06e91f2 b766342dad 39eb281cca', (r) => iso120(r, 'side'));
  aliases(12, '51170d3103', (r) => isoTriangle(r, 'sideArea'));
  aliases(12, 'b8d8bcc49f', (r) => isoTriangle(r, 'sideMedianTan'));
  aliases(12, '7765292c9c', (r) => iso120(r, 'sideExt'));
  aliases(12, 'fb530b0d3d 88e39e6297 c10e57e019', (r) => rhombus(r, 'diagAngle'));
  aliases(12, 'bf92f8fd57', (r) => rhombus(r, 'perimeterAngle'));
  aliases(12, '8a4963461b f4fb200cc8', (r) => rhombus(r, 'areaHeight'));
  aliases(12, 'b1b63e3f7c f9a11ec6e3', (r) => rhombus(r, 'areaDiag'));
  aliases(12, '9f15180147', (r) => rhombus(r, 'areaSquare'));
  aliases(12, '37a0534dfe 0f1986dceb', (r) => rhombus(r, 'sinB'));
  aliases(12, '79a2a1418f f0bca387b2', (r) => rhombus(r, 'sinA'));
  aliases(12, '70635ff182 d874ac1798', (r) => rhombus(r, 'sinDiags'));
  aliases(12, '6550dc3db7 6c46897e7d', (r) => rhombus(r, 'sideArea'));
  aliases(12, '926a2d6408', (r) => rhombus(r, 'tanArea'));
  aliases(12, '47f25db806 8851384354 e4448ccce3', (r) => rhombus(r, 'tanSide'));

  function trapezoidPoints(a, b, offset, h) {
    return { A: [0, 0], B: [offset, h], C: [offset + b, h], D: [a, 0], H: [offset, 0] };
  }
  function trapezoidGraphic(P, extra = [], dashed = [], angles = []) {
    const used = new Set(['A', 'B', 'C', 'D', ...extra.flat(), ...dashed.flat(), ...angles.flat()]);
    const clean = Object.fromEntries(Object.entries(P).filter(([k]) => used.has(k)));
    return geom(clean, { paths: [['A', 'B', 'C', 'D', 'A'], ...extra], dashed, angles });
  }
  function trapIso(r, kind) {
    let x, h, leg, halfSum, diag;
    if (kind === 'diag') {
      const [u, v, w, s, d] = choose(r, [
          [5, 12, 13, 9, 15],
          [7, 24, 25, 18, 30],
          [15, 20, 25, 48, 52],
          [11, 60, 61, 25, 65],
        ]),
        k = r(1, 5);
      x = u * k;
      h = v * k;
      leg = w * k;
      halfSum = s * k;
      diag = d * k;
    } else {
      [x, h, leg] = triple(r);
      if (kind === 'tan') {
        x = choose(r, [2, 4, 5, 8, 10]) * r(1, 3);
        h = (x * r(2, 18)) / 10;
        leg = Math.sqrt(x * x + h * h);
      }
      halfSum = x + r(2, 12);
      diag = Math.sqrt(halfSum * halfSum + h * h);
    }
    const a = halfSum + x,
      b = halfSum - x,
      P = trapezoidPoints(a, b, x, h),
      graphic = trapezoidGraphic(P, kind === 'diag' ? [['A', 'C']] : [], [['B', 'H']], [['B', 'H', 'A']]);
    if (kind === 'tan')
      return formulaGeo(
        'trapTan',
        [a, b, h],
        `В равнобедренной трапеции основания равны ${a} и ${b}, высота равна ${fmt(h)}. Найдите тангенс острого угла.`,
        h / x,
        graphic,
        [L(`AH=(${a}-${b}):2=${x}`), L(R`\operatorname{tg} A=\dfrac{${T(h)}}{${x}}=${T(h / x)}`)],
      );
    if (kind === 'diag')
      return formulaGeo(
        'trapDiag',
        [a, b, leg],
        `В равнобедренной трапеции основания равны ${a} и ${b}, боковая сторона равна ${leg}. Найдите длину диагонали.`,
        diag,
        graphic,
        [
          L(`AH=(${a}-${b}):2=${x}`),
          L(R`BH=\sqrt{${leg}^2-${x}^2}=${h}`),
          `Горизонтальная проекция диагонали AC: ${M(`${x}+${b}=${halfSum}`)}.`,
          L(R`AC=\sqrt{${halfSum}^2+${h}^2}=${diag}`),
        ],
      );
    return formulaGeo(
      'trapHeight',
      [a, b, leg],
      `В равнобедренной трапеции основания равны ${a} и ${b}, боковая сторона равна ${leg}. Найдите высоту.`,
      h,
      graphic,
      [L(`AH=(${a}-${b}):2=${x}`), L(R`BH=\sqrt{${leg}^2-${x}^2}=${h}`)],
    );
  }
  function trapOther(r, kind) {
    if (kind === 'areaAngle') {
      const side = 2 * r(3, 12),
        h = side / 2,
        a = r(14, 32),
        b = r(5, 12),
        offset = side * Math.cos(rad(30)),
        P = trapezoidPoints(a, b, offset, h);
      return formulaGeo(
        'trapAreaAngle',
        [a, b, side],
        `Основания трапеции равны ${a} и ${b}. Боковая сторона длиной ${side} образует с верхним основанием угол 150°. Найдите площадь.`,
        ((a + b) * h) / 2,
        trapezoidGraphic(P, [], [['B', 'H']], [['B', 'H', 'A']]),
        [L(R`h=${side}\sin30^\circ=${h}`), L(R`S=\dfrac{${a}+${b}}2\cdot ${h}=${T(((a + b) * h) / 2)}`)],
      );
    }
    if (kind === 'triangleArea') {
      const a = r(10, 25),
        b = r(3, 9),
        h = 2 * r(3, 12),
        S = ((a + b) * h) / 2,
        P = trapezoidPoints(a, b, 2, h);
      return formulaGeo(
        'trapTriangleArea',
        [a, b, S],
        `В трапеции ABCD основания AD = ${a}, BC = ${b}, площадь равна ${S}. Найдите площадь треугольника ABC.`,
        (b * h) / 2,
        trapezoidGraphic(P, [['A', 'C']], [['B', 'H']]),
        [L(R`h=\dfrac{2\cdot ${S}}{${a}+${b}}=${h}`), L(R`S_{ABC}=\dfrac{${b}\cdot ${h}}2=${(b * h) / 2}`)],
      );
    }
    if (kind === 'mid') {
      const [x, h, c] = triple(r),
        a = c + x,
        b = c,
        P = trapezoidPoints(a, b, 0, h);
      P.M = mid(P.A, P.B);
      P.N = mid(P.C, P.D);
      return formulaGeo(
        'trapMid',
        [h, c],
        `В прямоугольной трапеции ABCD основания ВС и AD, угол BAD прямой, AB = ${h}, BC = CD = ${c}. Найдите среднюю линию.`,
        (a + b) / 2,
        trapezoidGraphic(P, [['M', 'N']], [], [['B', 'A', 'D']]),
        [L(R`AD-BC=\sqrt{${c}^2-${h}^2}=${x}`), L(`${c}+${x}=${a}`), L(R`\dfrac{${a}+${b}}2=${T((a + b) / 2)}`)],
      );
    }
    if (kind === 'side') {
      const b = r(4, 12),
        d = r(2, 9),
        a = b + d,
        P = trapezoidPoints(a, b, 0, d);
      return formulaGeo(
        'trapSide',
        [a, b],
        `Основания прямоугольной трапеции равны ${a} и ${b}. Один из её углов равен 135°. Найдите меньшую боковую сторону.`,
        d,
        trapezoidGraphic(P, [], [], [['B', 'A', 'D']]),
        [
          `Острый угол равен 45°. Треугольник, образованный наклонной стороной и высотой, равнобедренный и прямоугольный. Высота равна разности оснований.`,
          L(`${a}-${b}=${d}`),
        ],
      );
    }
    // Углы боковых сторон и диагонали равнобедренной трапеции.
    const u = r(18, 54),
      v = r(10, Math.min(35, 89 - u)),
      theta = u + v,
      h = 5,
      x = h / Math.tan(rad(theta)),
      halfSum = h / Math.tan(rad(u)),
      a = halfSum + x,
      b = halfSum - x,
      P = trapezoidPoints(a, b, x, h);
    return formulaGeo(
      'trapAngle',
      [u, v],
      `В равнобедренной трапеции ABCD AB = CD, угол BDA равен ${u}°, угол BDC равен ${v}°. Найдите угол ABD в градусах.`,
      180 - 2 * u - v,
      trapezoidGraphic(P, [['B', 'D']]),
      [
        L(R`\angle ADC=${u}+${v}=${theta}`),
        `Углы при основании равнобедренной трапеции равны, значит угол BAD равен ${theta}°.`,
        L(`180-${theta}-${u}=${180 - 2 * u - v}`),
      ],
    );
  }
  function medianProjection(r) {
    const side = r(3, 15) * 4,
      m = side / 2,
      x = (3 * side) / 4,
      h = r(3, 12),
      P = { A: [0, 0], C: [side, 0], M: [m, 0], H: [x, 0], B: [x, h] };
    return formulaGeo(
      'medianProjection',
      [side],
      `В треугольнике ABC сторона AC = ${side}, BM — медиана, BH — высота, BC = BM. Найдите AH.`,
      x,
      triangleGraphic(
        P,
        [
          ['B', 'M'],
          ['B', 'H'],
        ],
        [],
        [['B', 'H', 'C']],
      ),
      [
        `Треугольник BMC равнобедренный, поэтому высота BH является и медианой.`,
        L(`AM=MC=${side}:2=${m}`),
        L(`MH=${m}:2=${m / 2}`),
        L(`AH=${m}+${m / 2}=${x}`),
      ],
    );
  }
  function cosineExterior(r) {
    const a = r(1, 5),
      b = r(2, 8),
      N = a * a + b * b - a * b,
      k = r(1, 5),
      u = a * k * Math.sqrt(N),
      v = b * k * Math.sqrt(N),
      answer = k * N,
      P = { C: [0, 0], B: [u, 0], A: polar(v, 60) };
    return formulaGeo(
      'cosineExterior',
      [a, b, k],
      `В треугольнике ABC ${M(R`BC=${a * k === 1 ? '' : a * k}\sqrt{${N}},\ AC=${b * k === 1 ? '' : b * k}\sqrt{${N}}`)}, внешний угол при вершине C равен 120°. Найдите AB.`,
      answer,
      triangleGraphic(P),
      [
        `Внутренний угол C равен 60°. Применим теорему косинусов.`,
        L(
          R`AB^2=${a * a * k * k * N}+${b * b * k * k * N}-2\cdot ${a * b * k * k * N}\cdot \dfrac12=${answer * answer}`,
        ),
        L(`AB=${answer}`),
      ],
    );
  }
  function sineExterior(r) {
    const a = r(2, 8),
      d = 10,
      k = r(3, 12),
      BC = a * k,
      AB = (d * k) / 2,
      s = a / d; // Координаты сторон восстановим по двум углам.
    const angleA = (Math.asin(s) * 180) / Math.PI,
      angleB = 180 - angleA - 30,
      AC = (BC * Math.sin(rad(angleB))) / s;
    const P = { C: [0, 0], A: [AC, 0], B: polar(BC, 30) };
    return formulaGeo(
      'sineExterior',
      [BC, s],
      `В треугольнике ABC BC = ${BC}, ${M(R`\sin A=\dfrac{${a}}{${d}}`)}, внешний угол при вершине C равен 150°. Найдите AB.`,
      AB,
      triangleGraphic(P),
      [
        `Угол C равен 30°, его синус равен 0,5.`,
        L(R`\dfrac{AB}{\sin C}=\dfrac{BC}{\sin A}`),
        L(R`AB=\dfrac{${BC}\cdot 0{,}5}{${T(s)}}=${T(AB)}`),
      ],
    );
  }
  function areaRatio(r, median) {
    const k = r(2, 7),
      l = r(2, 6),
      A = [0, 0],
      B = [2 * k * l, 2 * k * l],
      C = [4 * k * l, 0],
      P = { A, B, C };
    let answer, desc, steps, ratioValues;
    if (median) {
      const frac = 1 / k;
      P.M = mid(A, C);
      P.K = add(A, mul(sub(B, A), frac));
      const small = area([A, P.M, P.K]);
      answer = area([A, B, C]);
      desc = `В треугольнике ABC проведена медиана BM, точка K лежит на AB, причём ${M(R`AK=\dfrac1{${k}}AB`)}. Площадь треугольника AMK равна ${small}. Найдите площадь ABC.`;
      steps = [
        `Треугольники AMK и AMB имеют общую основу AM, а высоты относятся как AK:AB = 1:${k}.`,
        L(`${small}\\cdot ${k}=${small * k}`),
        `Медиана BM делит площадь треугольника пополам.`,
        L(`${small * k}\\cdot2=${answer}`),
      ];
    } else {
      const m = r(2, 6),
        n = r(2, 7);
      P.M = add(B, mul(sub(A, B), 1 / m));
      P.K = add(B, mul(sub(C, B), 1 / n));
      answer = m * n;
      ratioValues = [m, n];
      desc = `На сторонах AB и BC треугольника ABC отмечены точки M и K так, что BM:BA = 1:${m}, BK:BC = 1:${n}. Во сколько раз площадь ABC больше площади MBK?`;
      steps = [
        `Угол B общий. Площади относятся как произведения сторон, образующих этот угол.`,
        L(R`\dfrac{S_{ABC}}{S_{MBK}}=${m}\cdot ${n}=${answer}`),
      ];
    }
    return formulaGeo(
      median ? 'medianArea' : 'triangleAreaRatio',
      median ? [k, area([A, P.M, P.K])] : ratioValues,
      desc,
      answer,
      triangleGraphic(
        P,
        median
          ? [
              ['B', 'M'],
              ['M', 'K'],
            ]
          : [['M', 'K']],
      ),
      steps,
    );
  }
  function isoscelesAngle(r) {
    const beta = r(25, 75),
      A = [-4, 0],
      B = [4, 0],
      C = [0, 4 * Math.tan(rad(beta))],
      P = { A, B, C };
    return formulaGeo(
      'isoscelesAngle',
      [beta],
      `В треугольнике ABC стороны AC и BC равны. Внешний угол при вершине B равен ${180 - beta}°. Найдите угол C в градусах.`,
      180 - 2 * beta,
      triangleGraphic(P),
      [L(`180-${180 - beta}=${beta}`), `Углы A и B при основании равны.`, L(`180-${beta}-${beta}=${180 - 2 * beta}`)],
    );
  }
  function bisectorAngle(r) {
    const half = r(10, 35),
      b = r(45, 180 - 2 * half - 15),
      a = 2 * half,
      c = 180 - a - b,
      alc = 180 - half - c,
      AB = 5,
      AC = (AB * Math.sin(rad(b))) / Math.sin(rad(c)),
      P = { A: [0, 0], B: [AB, 0], C: polar(AC, a) };
    P.L = add(P.B, mul(sub(P.C, P.B), AB / (AB + AC)));
    return formulaGeo(
      'bisectorAngle',
      [b, alc],
      `В треугольнике ABC проведена биссектриса AL. Угол ALC равен ${alc}°, угол ABC равен ${b}°. Найдите угол ACB в градусах.`,
      c,
      triangleGraphic(P, [['A', 'L']]),
      [
        `Угол ALB смежный с ALC.`,
        L(`180-${alc}=${180 - alc}`),
        `В треугольнике ABL находим угол BAL.`,
        L(`180-${b}-${180 - alc}=${half}`),
        L(`180-${half}-${alc}=${c}`),
      ],
    );
  }
  function kite(r) {
    const b = 2 * r(25, 70),
      d = 2 * r(25, 70),
      x = 4,
      P = { A: [-x, 0], B: [0, x / Math.tan(rad(b / 2))], C: [x, 0], D: [0, -x / Math.tan(rad(d / 2))] };
    return formulaGeo(
      'kiteAngle',
      [b, d],
      `В выпуклом четырёхугольнике ABCD AB = BC, AD = CD, угол B равен ${b}°, угол D равен ${d}°. Найдите угол A в градусах.`,
      (360 - b - d) / 2,
      parallelogramGraphic(P, [['A', 'C']]),
      [
        `Треугольники ABD и CBD равны по трём сторонам, следовательно углы A и C равны.`,
        L(`(360-${b}-${d}):2=${(360 - b - d) / 2}`),
      ],
    );
  }
  aliases(12, '12c8db1f48', (r) => trapIso(r, 'height'));
  aliases(12, '505ec22a8e', (r) => trapIso(r, 'diag'));
  aliases(12, '2998692491', (r) => trapIso(r, 'tan'));
  aliases(12, '64da356476', (r) => trapOther(r, 'areaAngle'));
  aliases(12, '48696a85b5 96c3ad15d1 878904235c', (r) => trapOther(r, 'triangleArea'));
  aliases(12, '011a8d90a6 a745dcccb1 d67bd4842d', (r) => trapOther(r, 'mid'));
  aliases(12, '43718294d5', (r) => trapOther(r, 'side'));
  aliases(12, 'a42412651b 07fb9e8d2c 1059bd56b5', (r) => trapOther(r, 'angle'));
  aliases(12, '5a903702aa', (r) => iso120(r, 'bisectorExt'));
  aliases(12, '22b9d86f04', (r) => rightTriangle(r, 'trigHeight'));
  aliases(12, '1cd008d5ba', medianProjection);
  aliases(12, '0cdb7cab72', (r) => rightTriangle(r, 'projection'));
  aliases(12, '0f112f635e', (r) => isoTriangle(r, 'sideMedian'));
  aliases(12, '032891103b bd196e6534', (r) => angleRightTriangle(r, 'legB'));
  aliases(12, 'bb1146b4a6 fcac37ec44 ca9a97cbc3 7b5a3403fc', cosineExterior);
  aliases(12, '62165d157b', (r) => rightTriangle(r, 'tan'));
  aliases(12, '3c729f66da f00236067b', (r) => iso120(r, 'bisector'));
  aliases(12, '6f7b356147 f6ec901b46', sineExterior);
  aliases(12, '079319c56f 624e806c10 b1ce379556', (r) => rightTriangle(r, 'cosB'));
  aliases(12, 'cdb8caebff be5cd34a09', (r) => isoTriangle(r, 'median'));
  aliases(12, '608b764d47 473b4f60a1', (r) => iso120(r, 'medianExt'));
  aliases(12, '90c7e03809', (r) => areaRatio(r, false));
  aliases(12, '4c7bdea6dc', (r) => isoTriangle(r, 'area'));
  aliases(12, '47315d225c 50c724e233', (r) => areaRatio(r, true));
  aliases(12, '1c51847725 d22e00b2d2', (r) => rightTriangle(r, 'areaTan'));
  aliases(12, 'a15aec8c6c bb0de959e2', (r) => rightTriangle(r, 'areaSin'));
  aliases(12, 'c2d4d24c87 1a7defa38a 4008cdf07f', (r) => isoTriangle(r, 'sin'));
  aliases(12, '631a727c10 1d968e19c0 a4daf3066c', (r) => rightTriangle(r, 'sinA'));
  aliases(12, 'e27b2b1f02', (r) => isoTriangle(r, 'sideMedianArea'));
  aliases(12, '67e1b335d3 cc711e85e4', (r) => isoTriangle(r, 'sideMedian'));
  aliases(12, '46804484b4 5481c1eabb', (r) => rightTriangle(r, 'hypTan'));
  aliases(12, '48e7b8a36a', (r) => iso120(r, 'side'));
  aliases(12, '44e1560db4 a105099d22', (r) => rightTriangle(r, 'legCos'));
  aliases(12, 'b3dc4be668 640b3dc9c4', (r) => rightTriangle(r, 'legSin'));
  aliases(12, 'c864bc967c b24438ab55', (r) => isoTriangle(r, 'sideTan'));
  aliases(12, '8b8c90b24d', (r) => rightTriangle(r, 'tan'));
  aliases(12, 'd986d98d87 2a7898f2f6', (r) => rightTriangle(r, 'tanArea'));
  aliases(12, '48be8af575 51130ad46b', isoscelesAngle);
  aliases(12, '7eb2aa42d2 e0d2147e06', bisectorAngle);
  aliases(12, '0a3d8fbd10 1659ae648f 0ad9f21d71', kite);

  function twoSpheres(a, b) {
    const x = a + b + Math.max(a, b) * 0.4;
    return geom(
      { _a: [0, 0], _b: [x, 0] },
      {
        paths: [
          [
            [0, 0],
            [a, 0],
          ],
          [
            [x, 0],
            [x + b, 0],
          ],
        ],
        circles: [
          { center: [0, 0], radius: a },
          { center: [x, 0], radius: b },
        ],
        labels: [
          [[a / 2, 0], fmt(a), 0, -9],
          [[x + b / 2, 0], fmt(b), 0, -9],
        ],
      },
    );
  }
  function twoAxial(a, h, b, k, kind) {
    const x = a + b + Math.max(a, b) * 0.5,
      P = { _a: [-a, 0], _b: [a, 0], _c: [x - b, 0], _d: [x + b, 0], _h: [0, h], _k: [x, k] };
    if (kind === 'cone')
      return geom(P, {
        paths: [
          ['_a', '_h', '_b', '_a'],
          ['_c', '_k', '_d', '_c'],
        ],
        dashed: [
          ['_h', [0, 0]],
          ['_k', [x, 0]],
        ],
      });
    P._a1 = [-a, h];
    P._b1 = [a, h];
    P._c1 = [x - b, k];
    P._d1 = [x + b, k];
    return geom(P, {
      paths: [
        ['_a', '_b', '_b1', '_a1', '_a'],
        ['_c', '_d', '_d1', '_c1', '_c'],
      ],
      dashed: [
        [[0, 0], '_h'],
        [[x, 0], '_k'],
      ],
    });
  }
  function solidRatio(r, kind, measure) {
    const smallR = r(2, 7),
      smallH = kind === 'cone' && measure === 'surface' ? smallR + r(2, 5) : r(3, 10),
      k = choose(r, [1.5, 2, 2.5, 3, 4]),
      m = choose(r, [1, 1.5, 2, 3]),
      largeR = smallR * k,
      largeH = smallH * (kind === 'cone' && measure === 'surface' ? Math.max(k, m) : m),
      firstLarge = !!r(0, 1),
      p = firstLarge ? [largeR, largeH, smallR, smallH] : [smallR, smallH, largeR, largeH],
      power = measure === 'surface' ? 1 : 2,
      answer = ((largeR / smallR) ** power * largeH) / smallH;
    const [a, b, c, d] = p;
    const diagram = twoAxial(
      a,
      kind === 'cone' && measure === 'surface' ? Math.sqrt(b * b - a * a) : b,
      c,
      kind === 'cone' && measure === 'surface' ? Math.sqrt(d * d - c * c) : d,
      kind,
    );
    const what = measure === 'surface' ? 'площадь боковой поверхности' : 'объём',
      quantity = kind === 'cone' && measure === 'surface' ? 'образующая' : 'высота';
    return formulaGeo(
      'solidRatio',
      [p, kind, measure],
      `Даны два ${kind === 'cone' ? 'конуса' : 'цилиндра'}. Радиусы оснований и ${quantity === 'высота' ? 'высоты' : 'образующие'} первого и второго равны соответственно ${fmt(a)}, ${fmt(b)} и ${fmt(c)}, ${fmt(d)}. Во сколько раз ${what} ${firstLarge ? 'первого' : 'второго'} больше ${what} ${firstLarge ? 'второго' : 'первого'}?`,
      answer,
      diagram,
      [
        `Используем формулу ${M(measure === 'surface' ? (kind === 'cone' ? R`S=\pi rl` : R`S=2\pi rh`) : kind === 'cone' ? R`V=\dfrac13\pi r^2h` : R`V=\pi r^2h`)}. При делении постоянный множитель сокращается.`,
        L(
          R`\dfrac{${T(largeR)}${power === 2 ? '^2' : ''}\cdot ${T(largeH)}}{${T(smallR)}${power === 2 ? '^2' : ''}\cdot ${T(smallH)}}=${T(answer)}`,
        ),
      ],
    );
  }
  function sphereRatio(r, power) {
    const a = r(2, 10),
      ratio = choose(r, [1.5, 2, 2.5, 3, 4, 5]),
      b = a * ratio;
    return formulaGeo(
      'sphereRatio',
      [a, b, power],
      `Даны два шара с радиусами ${fmt(a)} и ${fmt(b)}. Во сколько раз ${power === 2 ? 'площадь поверхности' : 'объём'} большего шара больше соответствующей величины меньшего шара?`,
      ratio ** power,
      twoSpheres(a, b),
      [
        `При подобии шаров ${power === 2 ? 'площади поверхностей относятся как квадраты' : 'объёмы относятся как кубы'} радиусов.`,
        L(R`\left(\dfrac{${T(b)}}{${a}}\right)^{${power}}=${T(ratio ** power)}`),
      ],
    );
  }
  function coneVolume(r, height) {
    const radius = r(2, 10),
      h = 3 * r(1, 8),
      V = (radius * radius * h) / 3;
    return formulaGeo(
      'coneVolume',
      [radius, h, V, height],
      height
        ? `Объём конуса равен ${M(`${V}\\pi`)}, радиус основания ${radius}. Найдите высоту конуса.`
        : `Объём конуса равен ${M(`${V}\\pi`)}, высота ${h}. Найдите радиус основания.`,
      height ? h : radius,
      coneSection(radius, h),
      [
        `Формула объёма конуса: ${M(R`V=\dfrac13\pi r^2h`)}.`,
        height
          ? L(R`h=\dfrac{3\cdot ${V}\pi}{\pi\cdot ${radius}^2}=${h}`)
          : L(R`r^2=\dfrac{3\cdot ${V}\pi}{\pi\cdot ${h}}=${radius * radius}`),
        ...(height ? [] : [L(R`r=\sqrt{${radius * radius}}=${radius}`)]),
      ],
    );
  }
  function coneCut(r, kind) {
    const p = kind === 'half' ? 1 : r(1, 3),
      q = kind === 'half' ? 2 : p + r(1, 4),
      factor = r(2, 42),
      full = q ** 3 * factor,
      small = p ** 3 * factor;
    return formulaGeo(
      'coneCut',
      [p, q, kind === 'whole' ? small : full, kind],
      `Через ${kind === 'half' ? 'середину высоты конуса' : `точку, делящую высоту конуса в отношении ${p}:${q - p}, считая от вершины,`} проведена плоскость, параллельная основанию. ${kind === 'whole' ? `Объём отсечённого малого конуса ${small}. Найдите объём исходного конуса.` : `Объём исходного конуса ${full}. Найдите объём отсечённого малого конуса.`}`,
      kind === 'whole' ? full : small,
      coneSection(q * 0.8, q, p),
      [
        `Отсечённый конус подобен исходному, коэффициент подобия ${M(R`\dfrac{${p}}{${q}}`)}. Объёмы относятся как куб этого коэффициента.`,
        kind === 'whole'
          ? L(R`V=${small}\cdot \dfrac{${q ** 3}}{${p ** 3}}=${full}`)
          : L(R`V_{\text{мал}}=${full}\cdot \dfrac{${p ** 3}}{${q ** 3}}=${small}`),
      ],
    );
  }
  function lateralPyramid(r, n) {
    const [a, h, e] = choose(
        r,
        n === 6
          ? [
              [5, 12, 13],
              [7, 24, 25],
              [8, 15, 17],
              [9, 40, 41],
            ]
          : [
              [3, 4, 5],
              [5, 12, 13],
              [7, 24, 25],
              [8, 15, 17],
            ],
      ),
      k = r(1, 6),
      side = 2 * a * k,
      edge = e * k,
      faceHeight = h * k,
      baseRadius = side / (2 * Math.sin(Math.PI / n)),
      height = Math.sqrt(edge * edge - baseRadius * baseRadius),
      P = { S: [0, 0, height] },
      paths = [];
    for (let i = 0; i < n; i++) {
      P[String.fromCharCode(65 + i)] = [
        baseRadius * Math.cos((2 * Math.PI * i) / n),
        baseRadius * Math.sin((2 * Math.PI * i) / n),
        0,
      ];
      paths.push(['S', String.fromCharCode(65 + i)]);
    }
    paths.push([...range(n).map((i) => String.fromCharCode(65 + i)), 'A']);
    return formulaGeo(
      'pyramidLateral',
      [n, side, edge],
      `Сторона основания правильной ${n === 3 ? 'треугольной' : 'шестиугольной'} пирамиды равна ${side}, боковое ребро равно ${edge}. Найдите площадь боковой поверхности.`,
      (n * side * faceHeight) / 2,
      solidGeom(P, { paths }),
      [
        `Каждая боковая грань — равнобедренный треугольник. Половина основания грани равна ${side}:2 = ${a * k}.`,
        L(R`l=\sqrt{${edge}^2-${a * k}^2}=${faceHeight}`),
        L(R`S_1=\dfrac{${side}\cdot ${faceHeight}}2=${(side * faceHeight) / 2}`),
        L(`${n}\\cdot ${(side * faceHeight) / 2}=${(n * side * faceHeight) / 2}`),
      ],
    );
  }
  function cylinderSection(r) {
    const [d, x, Rr] = triple(r),
      h = r(3, 15),
      P = { _o: [0, 0, 0], _h: [d, 0, 0], A: [d, -x, 0], B: [d, x, 0], C: [d, x, h], D: [d, -x, h] };
    for (let i = 0; i < 48; i++) {
      const a = (i * 2 * Math.PI) / 48;
      P['_b' + i] = [Rr * Math.cos(a), Rr * Math.sin(a), 0];
      P['_t' + i] = [Rr * Math.cos(a), Rr * Math.sin(a), h];
    }
    return formulaGeo(
      'cylinderSection',
      [d, Rr, h],
      `Радиус основания цилиндра равен ${Rr}, его образующая равна ${h}. Плоскость сечения параллельна оси цилиндра и удалена от неё на ${d}. Найдите площадь сечения.`,
      2 * x * h,
      solidGeom(P, {
        paths: [
          [...range(48).map((i) => '_b' + i), '_b0'],
          [...range(48).map((i) => '_t' + i), '_t0'],
          ['_b0', '_t0'],
          ['_b24', '_t24'],
          ['A', 'B', 'C', 'D', 'A'],
        ],
        dashed: [['_o', '_h']],
        shade: [['A', 'B', 'C', 'D']],
      }),
      [
        `Сечение — прямоугольник высотой ${h}. Половина хорды основания находится по теореме Пифагора.`,
        L(R`\sqrt{${Rr}^2-${d}^2}=${x}`),
        L(`${x}\\cdot2=${2 * x}`),
        L(`${2 * x}\\cdot${h}=${2 * x * h}`),
      ],
    );
  }
  function boxVolume(r, kind) {
    const a = r(3, 12),
      b = r(3, 12),
      h = r(3, 12),
      V = a * b * h,
      diag = rootTex(a * a + h * h);
    if (kind === 'surface')
      return formulaGeo(
        'boxSurfaceV',
        [a, b, V],
        `Два ребра прямоугольного параллелепипеда равны ${a} и ${b}, его объём равен ${V}. Найдите площадь поверхности.`,
        2 * (a * b + a * h + b * h),
        box(a, b, h),
        [
          L(R`c=\dfrac{${V}}{${a}\cdot ${b}}=${h}`),
          L(R`S=2(${a}\cdot ${b}+${a}\cdot ${h}+${b}\cdot ${h})=${2 * (a * b + a * h + b * h)}`),
        ],
      );
    const P = {
      A: [0, 0, 0],
      B: [a, 0, 0],
      C: [a, b, 0],
      D: [0, b, 0],
      'A₁': [0, 0, h],
      'B₁': [a, 0, h],
      'C₁': [a, b, h],
      'D₁': [0, b, h],
    };
    return formulaGeo(
      'boxVolumeDiag',
      [a, b, a * a + h * h],
      `В прямоугольном параллелепипеде AB = ${a}, AD = ${b}, диагональ ${M(`AB_1=${diag}`)} боковой грани. Найдите объём.`,
      V,
      solidGeom(P, {
        paths: [
          ['A', 'B', 'C', 'C₁', 'B₁', 'A₁', 'A'],
          ['A₁', 'D₁', 'C₁'],
          ['B', 'B₁'],
          ['A', 'B₁'],
        ],
        dashed: [
          ['A', 'D', 'C'],
          ['D', 'D₁'],
        ],
      }),
      [L(R`BB_1=\sqrt{${a * a + h * h}-${a}^2}=${h}`), L(R`V=${a}\cdot ${b}\cdot ${h}=${V}`)],
    );
  }
  function pyramidVolume(r, kind) {
    const a = 2 * r(2, 9),
      b = r(3, 12),
      h = r(3, 15) * 3;
    let P,
      answer,
      desc,
      steps,
      paths,
      dashed = [];
    if (kind === 'rectHeight') {
      const vol = (a * b * h) / 3;
      P = {
        A: [0, 0, 0],
        B: [a, 0, 0],
        C: [a, b, 0],
        D: [0, b, 0],
        S: [a / 2, b / 2, h],
        O: [a / 2, b / 2, 0],
      };
      paths = [
        ['A', 'B', 'C', 'S', 'A'],
        ['B', 'S'],
        ['D', 'S'],
      ];
      dashed = [
        ['A', 'D', 'C'],
        ['S', 'O'],
      ];
      answer = h;
      desc = `Основание четырёхугольной пирамиды — прямоугольник со сторонами ${a} и ${b}. Объём пирамиды равен ${vol}. Найдите высоту.`;
      steps = [L(R`S_{\text{осн}}=${a}\cdot ${b}=${a * b}`), L(R`h=\dfrac{3\cdot ${vol}}{${a * b}}=${h}`)];
    } else if (kind === 'squareEdge') {
      const radiusSq = (a * a) / 2,
        edgeSq = radiusSq + h * h,
        edge = rootTex(edgeSq);
      P = {
        A: [0, 0, 0],
        B: [a, 0, 0],
        C: [a, a, 0],
        D: [0, a, 0],
        S: [a / 2, a / 2, h],
        O: [a / 2, a / 2, 0],
      };
      paths = [
        ['A', 'B', 'C', 'S', 'A'],
        ['B', 'S'],
        ['D', 'S'],
      ];
      dashed = [
        ['A', 'D', 'C'],
        ['S', 'O'],
        ['A', 'O'],
      ];
      answer = (a * a * h) / 3;
      desc = `Сторона основания правильной четырёхугольной пирамиды равна ${a}, боковое ребро равно ${M(edge)}. Найдите объём.`;
      steps = [
        `Квадрат расстояния от центра основания до вершины равен половине квадрата стороны.`,
        L(R`AO^2=\dfrac{${a}^2}2=${radiusSq}`),
        L(R`SO=\sqrt{${edgeSq}-${radiusSq}}=${h}`),
        L(R`V=\dfrac13\cdot ${a}^2\cdot ${h}=${answer}`),
      ];
    } else if (kind === 'triangleEdge' || kind === 'triangleHeight') {
      const k = a / 2,
        H = b * Math.sqrt(3);
      P = {
        A: [0, 0, 0],
        B: [a, 0, 0],
        C: [a / 2, (a * Math.sqrt(3)) / 2, 0],
        S: kind === 'triangleEdge' ? [0, 0, H] : [a / 2, (a * Math.sqrt(3)) / 6, H],
        O: [a / 2, (a * Math.sqrt(3)) / 6, 0],
      };
      paths = [
        ['A', 'B', 'C', 'A', 'S', 'B'],
        ['C', 'S'],
      ];
      if (kind === 'triangleHeight') dashed = [['S', 'O']];
      answer = k * k * b;
      desc =
        kind === 'triangleEdge'
          ? `Основание пирамиды SABC — равносторонний треугольник со стороной ${a}. Боковое ребро SA перпендикулярно основанию и равно ${M(R`${b}\sqrt3`)}. Найдите объём.`
          : `Сторона основания правильной треугольной пирамиды равна ${a}, её высота равна ${M(R`${b}\sqrt3`)}. Найдите объём.`;
      steps = [
        L(R`S_{\text{осн}}=\dfrac{${a}^2\sqrt3}{4}=${k * k}\sqrt3`),
        L(R`V=\dfrac13\cdot ${k * k}\sqrt3\cdot ${b}\sqrt3=${answer}`),
      ];
    } else if (kind === 'triPerp') {
      P = { A: [0, 0, 0], B: [a, 0, 0], C: [0, b, 0], D: [0, 0, h] };
      paths = [
        ['A', 'B', 'C', 'A', 'D', 'B'],
        ['C', 'D'],
      ];
      answer = (a * b * h) / 6;
      desc = `В треугольной пирамиде ABCD рёбра AB, AC и AD взаимно перпендикулярны и равны соответственно ${a}, ${b} и ${h}. Найдите объём пирамиды.`;
      steps = [
        L(R`S_{ABC}=\dfrac{${a}\cdot ${b}}2=${(a * b) / 2}`),
        L(R`V=\dfrac13\cdot ${(a * b) / 2}\cdot ${h}=${T(answer)}`),
      ];
    } else {
      const edge = 2 * r(2, 42) * 3,
        k = edge / 2;
      P = {
        A: [0, 0, 0],
        B: [edge, 0, 0],
        C: [edge, edge, 0],
        D: [0, edge, 0],
        'A₁': [0, 0, edge],
        'B₁': [edge, 0, edge],
        'C₁': [edge, edge, edge],
        'D₁': [0, edge, edge],
        K: [k, 0, 0],
        P: [edge, k, 0],
      };
      paths = [
        ['A', 'B', 'C', 'C₁', 'B₁', 'A₁', 'A'],
        ['A₁', 'D₁', 'C₁'],
        ['B', 'B₁'],
        ['K', 'P', 'B₁', 'K'],
      ];
      dashed = [
        ['A', 'D', 'C'],
        ['D', 'D₁'],
      ];
      answer = (k * k * edge) / 6;
      desc = `Ребро куба ABCDA₁B₁C₁D₁ равно ${edge}. Точки K и P — середины AB и BC. Найдите объём пирамиды B₁BKP.`;
      steps = [
        L(`BK=BP=${edge}:2=${k}`),
        L(R`S_{BKP}=\dfrac{${k}\cdot ${k}}2=${(k * k) / 2}`),
        L(R`V=\dfrac13\cdot ${(k * k) / 2}\cdot ${edge}=${answer}`),
      ];
      return formulaGeo(
        'cubePyramid',
        [edge],
        desc,
        answer,
        solidGeom(P, { paths, dashed, shade: [['K', 'B', 'P']] }),
        steps,
      );
    }
    return formulaGeo('pyramidVolume', [kind, a, b, h], desc, answer, solidGeom(P, { paths, dashed }), steps);
  }
  function prismVolume(r, kind) {
    const a = 2 * r(2, 8),
      b = r(3, 12),
      h = r(3, 13);
    let P, desc, answer, steps, base;
    if (kind === 'equilateral') {
      const H = h * Math.sqrt(3),
        half = a / 2;
      base = [
        [0, 0],
        [a, 0],
        [half, half * Math.sqrt(3)],
      ];
      P = {};
      base.forEach(([x, y], i) => {
        P[['A', 'B', 'C'][i]] = [x, y, 0];
        P[['A₁', 'B₁', 'C₁'][i]] = [x, y, H];
      });
      answer = 3 * half * half * h;
      desc = `Сторона основания правильной треугольной призмы равна ${a}, её высота равна ${M(R`${h}\sqrt3`)}. Найдите объём призмы.`;
      steps = [
        L(R`S_{\text{осн}}=\dfrac{${a}^2\sqrt3}{4}=${half * half}\sqrt3`),
        L(R`V=${half * half}\sqrt3\cdot ${h}\sqrt3=${answer}`),
      ];
    } else {
      base = [
        [0, 0],
        [a, 0],
        [0, b],
      ];
      P = {};
      base.forEach(([x, y], i) => {
        P[['A', 'B', 'C'][i]] = [x, y, 0];
        P[['A₁', 'B₁', 'C₁'][i]] = [x, y, h];
      });
      answer = (a * b * h) / 2;
      desc =
        kind === 'hyp'
          ? `В основании прямой призмы лежит прямоугольный треугольник. Один катет равен ${a}, гипотенуза равна ${M(rootTex(a * a + b * b))}. Высота призмы ${h}. Найдите объём.`
          : `В основании прямой призмы лежит прямоугольный треугольник с катетами ${a} и ${b}. Высота призмы ${h}. Найдите объём.`;
      steps = [
        ...(kind === 'hyp' ? [L(R`b=\sqrt{${a * a + b * b}-${a}^2}=${b}`)] : []),
        L(R`S_{\text{осн}}=\dfrac{${a}\cdot ${b}}2=${(a * b) / 2}`),
        L(R`V=${(a * b) / 2}\cdot ${h}=${answer}`),
      ];
    }
    return formulaGeo(
      'prismVolume',
      [kind, a, b, h],
      desc,
      answer,
      solidGeom(P, {
        paths: [
          ['A', 'B', 'C', 'A'],
          ['A₁', 'B₁', 'C₁', 'A₁'],
          ['A', 'A₁'],
          ['B', 'B₁'],
          ['C', 'C₁'],
        ],
      }),
      steps,
    );
  }
  function sphereMass(r) {
    const a = r(2, 8),
      b = a + r(1, 5),
      k = r(1, 6),
      mass = a ** 3 * k;
    return formulaGeo(
      'sphereMass',
      [a, b, mass],
      `Однородный шар диаметром ${a} см весит ${mass} г. Сколько граммов весит шар диаметром ${b} см из того же материала?`,
      b ** 3 * k,
      twoSpheres(a / 2, b / 2),
      [
        `Масса однородного шара при неизменной плотности пропорциональна объёму, который зависит от куба диаметра.`,
        L(R`${mass}\cdot \left(\dfrac{${b}}{${a}}\right)^3=${b ** 3 * k}`),
      ],
    );
  }
  aliases(
    13,
    'surface--0fe5a561e6 surface--28ab0ae2ca surface--2986755d99 surface--bbab93d7a8 surface--657d9a1cd1',
    (r) => solidRatio(r, 'cone', 'surface'),
  );
  aliases(13, 'surface--4086eaecb8', (r) => lateralPyramid(r, 3));
  aliases(13, 'surface--bef4334a36', (r) => lateralPyramid(r, 6));
  aliases(13, 'surface--18d3f9fd85', (r) => boxVolume(r, 'surface'));
  aliases(13, 'surface--66890255ad surface--1e5c05adc8', (r) => solidRatio(r, 'cylinder', 'surface'));
  aliases(13, 'surface--616cdd6349 surface--fb944253d5 surface--6b0d3ca519', cylinderSection);
  aliases(13, 'surface--5b537035bb surface--981cc4b700', (r) => sphereRatio(r, 2));
  aliases(13, 'volume--add4552df5 volume--0be344646f volume--eeb60128f5', (r) => coneVolume(r, true));
  aliases(13, 'volume--06e1d00c86 volume--dde3ce6ac5', (r) => coneCut(r, 'part'));
  aliases(13, 'volume--d41cc6c4c8', (r) => coneCut(r, 'half'));
  aliases(13, 'volume--30390c66bf volume--80b30b369d', (r) => coneCut(r, 'whole'));
  aliases(13, 'volume--6a512bf006 volume--3294510d6c volume--635de576e9 volume--6fdc6a8dcc', (r) =>
    solidRatio(r, 'cone', 'volume'),
  );
  aliases(13, 'volume--6125639d5f volume--ccc30415f2', (r) => coneVolume(r, false));
  aliases(13, 'volume--2b354d227c volume--02129cce34', (r) => pyramidVolume(r, 'rectHeight'));
  aliases(13, 'volume--183446f4af volume--447773b824', (r) => pyramidVolume(r, 'squareEdge'));
  aliases(13, 'volume--dec63ccd03 volume--ec59c9d49c', (r) => pyramidVolume(r, 'triangleEdge'));
  aliases(13, 'volume--fedd2ff7cf', (r) => pyramidVolume(r, 'triangleHeight'));
  aliases(13, 'volume--4775011591 volume--f5a75c6d62', (r) => pyramidVolume(r, 'triPerp'));
  aliases(13, 'volume--474f27a14d volume--d208e50035', (r) => pyramidVolume(r, 'cube'));
  aliases(13, 'volume--1a8d1cc029 volume--8aba9dee75', (r) => prismVolume(r, 'equilateral'));
  aliases(13, 'volume--fa4b2a3984 volume--e53a67c650', (r) => prismVolume(r, 'hyp'));
  aliases(13, 'volume--e6f4a6c982', (r) => prismVolume(r, 'catheti'));
  aliases(
    13,
    'volume--26ec2f1254 volume--624039428d volume--cb9bf51ffe volume--2c6bf34c2b volume--8eaedf050d volume--e7a2d00035 volume--0c409bb175 volume--843782bff5 volume--cd2d1e1ebe volume--cfcac67444 volume--e0a906bf01',
    (r) => boxVolume(r, 'volume'),
  );
  aliases(13, 'volume--e401391b1c volume--554a7abec6 volume--7671df2139 volume--dd6053f000', (r) =>
    solidRatio(r, 'cylinder', 'volume'),
  );
  aliases(13, 'volume--0535420281 volume--7a585e633f volume--c7ac189c83 volume--3f1cbc3cee', sphereMass);
  aliases(13, 'volume--ab0d04004d volume--d672e1f905', (r) => sphereRatio(r, 3));
  aliases(13, 'elements--193939fce6', (r) => polyCut(r, 0, 'edges', 'small'));
})();
