/* Схемы №15–17 и генераторы №18. В №18 условие и ответ вычисляются по тем же
   размерам, которыми строится рисунок, чтобы их можно было проверить по сетке. */
(function(){
  'use strict';

  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = list => list[ri(0, list.length - 1)];
  const coord = n => Math.round(n * 100) / 100;
  const points = ps => ps.map(([x, y]) => `${coord(x)},${coord(y)}`).join(' ');
  const polygon = (...ps) => `<polygon points="${points(ps)}"/>`;
  const segment = (...ps) => `<polyline points="${points(ps)}" fill="none"/>`;
  const circle = (x, y, r) => `<circle cx="${coord(x)}" cy="${coord(y)}" r="${coord(r)}"/>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="currentColor" stroke="none"/>`;
  const label = (text, x, y) => `<text x="${x}" y="${y}" fill="currentColor" stroke="none" text-anchor="middle">${text}</text>`;

  function svg(width, height, body, grid = ''){
    const alt = grid ? 'Чертёж на клетчатой бумаге' : 'Чертёж к заданию';
    return `<svg class="geom-figure" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${alt}">${grid}<g stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" fill="none">${body}</g></svg>`;
  }

  function trapezoidSketch(top, bottom, height){
    const A = [23, 117], B = [69, 71], C = [151, 71], D = [197, 117], H = [69, 117];
    return polygon(A, B, C, D) + segment(B, H) + segment([69, 110], [76, 110], [76, 117]) +
      '<path d="M38 117 A15 15 0 0 0 33.61 106.39"/>' + label('45°', 47, 107) +
      label(top, 110, 64) + label(bottom, 110, 135) + label(height, 82, 100);
  }

  const sketches = {
    t_med_C(){
      const A = [28, 116], B = [156, 52], C = [188, 116], M = [108, 116];
      return polygon(A, B, C) + segment(B, M) + label('A', 22, 133) + label('B', 157, 44) +
        label('C', 195, 133) + label('M', 108, 133);
    },
    t_bis_C(){
      // Схема с углами 50°, 105° и 25°; K лежит на BC, AK = CK.
      const shallow = Math.tan(25 * Math.PI / 180), steep = Math.tan(50 * Math.PI / 180);
      const bx = (200 * shallow + 22 * steep) / (shallow + steep);
      const A = [22, 117], B = [bx, 117 - (bx - 22) * steep], C = [200, 117], K = [111, 117 - 89 * shallow];
      return polygon(A, B, C) + segment(A, K) + label('A', 17, 134) + label('B', 73, 46) +
        label('C', 207, 134) + label('K', 115, 66);
    },
    c_tri_dist(){
      const x = 110, y = 73, r = 53, half = r * Math.sqrt(3) / 2;
      const A = [x, y - r], B = [x - half, y + r / 2], C = [x + half, y + r / 2];
      return circle(x, y, r) + polygon(A, B, C) + segment([x, y], [x, y + r / 2]) +
        segment([x, y + r / 2 - 6], [x + 6, y + r / 2 - 6], [x + 6, y + r / 2]) + dot(x, y) + label('O', x + 11, y - 4);
    },
    q_rh_r_tg(){
      const x = 110, y = 73, a = 82, b = 53;
      const A = [x - a, y], B = [x, y - b], C = [x + a, y], D = [x, y + b];
      const t = b * b / (a * a + b * b);
      const H = [x + t * a, y - b + t * b];
      return polygon(A, B, C, D) + circle(x, y, a * b / Math.hypot(a, b)) + segment(A, C) + segment(B, D) +
        segment([x, y], H) + label('A', 18, 78) + label('B', x, 13) + label('C', 202, 78) +
        label('D', x, 141) + label('O', x - 9, y + 14) + label('H', H[0] + 4, H[1] - 7);
    },
    q_par_fig([h, side, p, q]){
      const A = [23, 34], B = [154, 34], C = [195, 111], D = [64, 111], H = [154, 111];
      return polygon(A, B, C, D) + segment(B, H) + segment([154, 104], [161, 104], [161, 111]) +
        label(h, 141, 78) + label(side, 186, 70) + label(q, 109, 128) + label(p, 175, 128);
    },
    q_trap_fig_big([, h, b]){ return trapezoidSketch(b, '', h); },
    q_trap_fig_small([h, B]){ return trapezoidSketch('', B, h); },
    q_trap_area_ang([b, B]){ return trapezoidSketch(b, B, ''); },
    q_par_diag_ang([diag, first, second]){
      const acute = Number(first) + Number(second) < 90;
      const shift = acute === (diag === 'AC') ? 39 : -39;
      const start = shift > 0 ? 23 : 62;
      const A = [start, 113], B = [start + shift, 37], C = [start + shift + 135, 37], D = [start + 135, 113];
      return polygon(A, B, C, D) + (diag === 'AC' ? segment(A, C) : segment(B, D)) +
        label('A', A[0] - 5, 130) + label('B', B[0] - 5, 28) + label('C', C[0] + 5, 28) + label('D', D[0] + 5, 130);
    },
  };

  function schematic(id, args){
    const draw = sketches[id];
    return draw ? svg(224, 146, draw(args)) : '';
  }

  const CELL = 22;
  const xy = (x, y) => [CELL * x, CELL * y];
  const onGrid = (fn, ...vertices) => fn(...vertices.map(v => xy(...v)));
  function gridTask(cols, rows, body, text, correctValue, lines){
    const width = CELL * cols, height = CELL * rows;
    const grid = [];
    for (let i = 0; i <= cols; i++) grid.push(`M${i * CELL} 0V${height}`);
    for (let j = 0; j <= rows; j++) grid.push(`M0 ${j * CELL}H${width}`);
    const paper = `<path d="${grid.join('')}" fill="none" stroke="currentColor" stroke-width=".65" opacity=".4"/>`;
    return { prompt:`На клетчатой бумаге с размером клетки 1×1 ${text}${svg(width, height, body, paper)}`, correctValue, lines };
  }

  function triangle(){
    const base = 2 * ri(2, 5), h = ri(2, 7), tip = ri(2, base);
    return { base, h, A:[1, h + 1], B:[tip, 1], C:[base + 1, h + 1] };
  }
  function trapezoid(){
    const top = ri(2, 6), ledge = ri(1, 3), h = ri(2, 7), bottom = top + 2 * ledge;
    const body = onGrid(polygon, [1 + ledge, 1], [1 + ledge + top, 1], [1 + bottom, h + 1], [1, h + 1]);
    return { top, bottom, h, body };
  }
  function rhombus(){
    const a = ri(2, 6), b = ri(1, a - 1);
    const body = onGrid(polygon, [1, b + 1], [a + 1, 1], [2 * a + 1, b + 1], [a + 1, 2 * b + 1]);
    return { d:2 * a, e:2 * b, body };
  }

  const gridGenerators = {
    triangle_ratio(){
      const ratio = ri(2, 5), short = ri(1, 2), long = short * ratio, h = ri(3, 6);
      const B = [1, h + 1], M = [short + 1, h + 1], C = [short + long + 1, h + 1], A = [ri(2, C[0] - 1), 1];
      const body = onGrid(polygon, A, B, C) + dot(...xy(...M)) +
        label('A', A[0] * CELL, CELL - 7) + label('B', CELL, B[1] * CELL + 16) +
        label('M', M[0] * CELL, M[1] * CELL + 16) + label('C', C[0] * CELL, C[1] * CELL + 16);
      return gridTask(C[0] + 1, h + 2, body, 'изображён треугольник ABC. Во сколько раз отрезок CM длиннее отрезка BM?', ratio,
        [`На стороне BC считаем клетки от B до M и от M до C: BM = ${short}, CM = ${long}.`, `CM : BM = ${long} : ${short} = ${ratio}.`]);
    },
    parallelogram_area(){
      const base = ri(3, 8), h = ri(2, 7), shift = ri(1, 3);
      const body = onGrid(polygon, [shift + 1, 1], [shift + base + 1, 1], [base + 1, h + 1], [1, h + 1]);
      return gridTask(shift + base + 2, h + 2, body, 'изображён параллелограмм. Найдите его площадь.', base * h,
        [`Горизонтальное основание занимает ${base} клеток. Между основаниями по вертикали ${h} клеток — это высота.`, `S = ${base} · ${h} = ${base * h}.`]);
    },
    trapezoid_area(){
      const { top, bottom, h, body } = trapezoid(), sum = top + bottom, area = sum * h / 2;
      return gridTask(bottom + 2, h + 2, body, 'изображена трапеция. Найдите её площадь.', area,
        [`По горизонтали основания занимают ${top} и ${bottom} клеток. Между ними по вертикали ${h} клеток.`,
         `Сумма оснований: ${top} + ${bottom} = ${sum}.`, `Полусумма: ${sum} : 2 = ${sum / 2}.`, `S = ${sum / 2} · ${h} = ${area}.`]);
    },
    triangle_midline(){
      const { base, h, A, B, C } = triangle();
      const body = onGrid(polygon, A, B, C) + label('A', CELL - 6, A[1] * CELL + 16) +
        label('B', B[0] * CELL, CELL - 6) + label('C', C[0] * CELL + 6, C[1] * CELL + 16);
      return gridTask(base + 2, h + 2, body, 'изображён треугольник ABC. Найдите длину его средней линии, параллельной стороне AC.', base / 2,
        [`Горизонтальная сторона AC занимает ${base} клеток.`, `Средняя линия равна половине AC: ${base} : 2 = ${base / 2}.`]);
    },
    figure_length(){
      const scale = ri(2, 3), d = ri(1, 3), up = ri(1, 2), down = ri(1, 3), length = up + down;
      const P = [1, 1 + up * scale], Q = [1 + d * scale, 1], R = [Q[0], 1 + length * scale];
      const A = [1 + d, P[1] - up], B = [A[0], P[1] + down];
      const body = onGrid(polygon, P, Q, R) + onGrid(segment, A, B) + label('P', CELL - 11, P[1] * CELL + 4) +
        label('Q', Q[0] * CELL + 11, CELL) + label('R', R[0] * CELL + 11, R[1] * CELL + 4) +
        label('A', A[0] * CELL - 7, A[1] * CELL - 6) + label('B', B[0] * CELL - 7, B[1] * CELL + 15);
      return gridTask(Q[0] + 1, R[1] + 1, body, 'изображена фигура. Найдите длину отрезка AB.', length,
        [`QR занимает ${length * scale} клеток. От P до AB по горизонтали ${d} клеток, а до QR — ${d * scale}.`,
         'Треугольники PAB и PQR подобны, потому что AB ∥ QR.', `Коэффициент увеличения: ${d * scale} : ${d} = ${scale}.`, `AB = ${length * scale} : ${scale} = ${length}.`]);
    },
    rhombus_area(){
      const { d, e, body } = rhombus(), area = d * e / 2;
      return gridTask(d + 2, e + 2, body, 'изображён ромб. Найдите его площадь.', area,
        [`Между левой и правой вершинами ${d} клеток, между верхней и нижней — ${e}. Это диагонали ромба.`,
         `Произведение диагоналей: ${d} · ${e} = ${d * e}.`, `Площадь равна половине произведения: ${d * e} : 2 = ${area}.`]);
    },
    triangle_area(){
      const { base, h, A, B, C } = triangle(), area = base * h / 2;
      return gridTask(base + 2, h + 2, onGrid(polygon, A, B, C), 'изображён треугольник. Найдите его площадь.', area,
        [`Горизонтальное основание занимает ${base} клеток. От верхней вершины до основания по вертикали ${h} клеток.`,
         `Произведение основания на высоту: ${base} · ${h} = ${base * h}.`, `Площадь равна половине произведения: ${base * h} : 2 = ${area}.`]);
    },
    triangle_long_leg(){
      const w = ri(4, 10), h = ri(2, w - 1);
      const body = onGrid(polygon, [1, 1], [1, h + 1], [w + 1, h + 1]);
      return gridTask(w + 2, h + 2, body, 'изображён прямоугольный треугольник. Найдите длину его большего катета.', w,
        [`По сетке горизонтальный катет занимает ${w} клеток, вертикальный — ${h}.`, `Сравниваем длины: ${w} > ${h}, больший катет равен ${w}.`]);
    },
    circle_ratio(){
      const small = ri(1, 2), factor = ri(2, small === 1 ? 5 : 3), big = small * factor;
      const y = big + 1, x = big + 1, X = 2 * big + small + 2;
      const body = circle(...xy(x, y), big * CELL) + circle(...xy(X, y), small * CELL) + dot(...xy(x, y)) + dot(...xy(X, y));
      return gridTask(X + small + 1, 2 * big + 2, body, 'изображены два круга. Во сколько раз площадь большего круга больше площади меньшего?', factor ** 2,
        [`По горизонтали от центров до окружностей ${big} и ${small} клеток — это радиусы.`,
         `Радиус большего круга больше в ${big} : ${small} = ${factor} раза.`, `Площадь пропорциональна квадрату радиуса: ${factor}² = ${factor ** 2}.`]);
    },
    trapezoid_midline(){
      const { top, bottom, h, body } = trapezoid(), sum = top + bottom;
      return gridTask(bottom + 2, h + 2, body, 'изображена трапеция. Найдите длину её средней линии.', sum / 2,
        [`Горизонтальные основания занимают ${top} и ${bottom} клеток.`,
         `Сумма оснований: ${top} + ${bottom} = ${sum}.`, `Средняя линия равна полусумме: ${sum} : 2 = ${sum / 2}.`]);
    },
    rhombus_diagonal(){
      const { d, e, body } = rhombus();
      return gridTask(d + 2, e + 2, body, 'изображён ромб. Найдите длину его большей диагонали.', d,
        [`Между левой и правой вершинами ${d} клеток, между верхней и нижней — ${e}.`, `Сравниваем диагонали: ${d} > ${e}, большая диагональ равна ${d}.`]);
    },
    point_distance(){
      const [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17]]);
      const [w, h] = Math.random() < .5 ? [a, b] : [b, a];
      const body = dot(...xy(1, h + 1)) + dot(...xy(w + 1, 1));
      return gridTask(w + 2, h + 2, body, 'изображены две точки. Найдите расстояние между ними.', c,
        [`От одной точки до другой по горизонтали ${w} клеток, по вертикали ${h}. Это катеты.`,
         `${w}² = ${w ** 2}.`, `${h}² = ${h ** 2}.`, `Квадрат расстояния: ${w ** 2} + ${h ** 2} = ${c ** 2}.`,
         window.GEOM_KINDS.html(`По теореме Пифагора расстояние равно √${c ** 2} = ${c}.`)]);
    },
  };

  function gridPaper(prompt){
    const box = document.createElement('template');
    box.innerHTML = prompt;
    const figure = box.content.querySelector('svg');
    if (!figure) return prompt;
    // Снимок на доске рисует SVG отдельно от страницы. Центрируем контейнер,
    // а цвета и шрифт задаём внутри самого SVG, включая старые сохранённые задания.
    const paper = document.createElement('span');
    paper.className = 'oge18-paper';
    figure.replaceWith(paper);
    paper.append(figure);
    figure.setAttribute('data-basket-figure', '');
    figure.setAttribute('role', 'img');
    if (!figure.hasAttribute('aria-label')) figure.setAttribute('aria-label', 'Треугольник на клетчатой бумаге');
    figure.setAttribute('style', 'color:#000;--grid:#000;--muted-2:#000;--pencil:#000;--ink:#000;font:600 14px Arial,sans-serif;background:white');
    // Тонкая сетка оставляет контур фигуры различимым при показе экрана.
    figure.querySelectorAll('line, path[stroke="var(--muted-2)"]').forEach(line => line.setAttribute('stroke-width', '.55'));
    figure.querySelector('polygon[fill="var(--hl-14)"]')?.setAttribute('fill', 'none');
    return box.innerHTML;
  }

  window.GeometryFigures = { schematic, gridGenerators, gridPaper };
})();
