/* Собственные задания №14, 16, 17. Версия 1 — связь формы условия с ID
   подтипа выпуска 112. Формулы на старых растровых карточках строятся в TeX. */
(function () {
  'use strict';
  const { register } = window.EGE_BASE_GENERATORS;
  const R = String.raw;
  const math = (expression) => `$${expression}$`;
  const line = (expression) => `$$${expression}$$`;
  const sign = (random, chance = 3) => (random(1, chance) === 1 ? -1 : 1);
  const choice = (random, items) => items[random(0, items.length - 1)];
  const num = (n) => String(n).replace('.', ',');
  const texNum = (n) => num(n).replace(',', '{,}');
  const plus = (n) => (n < 0 ? ` - ${-n}` : n > 0 ? ` + ${n}` : '');
  const signed = (n) => (n < 0 ? `(${n})` : `${n}`);
  const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));
  function rational(n, d = 1) {
    if (!d) return null;
    const k = gcd(n, d) * Math.sign(d);
    return [n / k, d / k];
  }
  function finite(q) {
    let [n, d] = q;
    let precision = 0;
    while (d !== 1 && precision < 5) {
      const g = gcd(d, 10);
      if (g === 1) return null;
      d /= g;
      n *= 10 / g;
      precision++;
    }
    if (d !== 1) return null;
    const abs = String(Math.abs(n)).padStart(precision + 1, '0');
    const tail = precision ? abs.slice(-precision).replace(/0+$/, '') : '';
    const whole = precision ? abs.slice(0, -precision) : abs;
    return (n < 0 ? '-' : '') + whole + (tail ? ',' + tail : '');
  }
  function fraction(q) {
    const [n, d] = q;
    return d === 1 ? String(n) : (n < 0 ? '-' : '') + R`\dfrac{${Math.abs(n)}}{${d}}`;
  }
  const dec = (q) => finite(q).replace(',', '{,}');
  function evalOp(op, a, b) {
    const [an, ad] = a,
      [bn, bd] = b;
    if (op === '+') return rational(an * bd + bn * ad, ad * bd);
    if (op === '-') return rational(an * bd - bn * ad, ad * bd);
    if (op === '*') return rational(an * bn, ad * bd);
    if (op === '/' || op === 'frac') return rational(an * bd, ad * bn);
    throw Error('Неизвестная операция ' + op);
  }
  // Дерево хранит именно те операции и операнды, которые напечатаны.
  const value = (q, style) => ({ q, style });
  const binary = (op, a, b) => ({ op, a, b });
  function leafTex(node) {
    const [n, d] = node.q;
    if (node.style === 'd') return dec(node.q);
    if (node.style === 'm') {
      const k = Math.floor(Math.abs(n) / d),
        r = Math.abs(n) % d;
      if (k && r) return (n < 0 ? '-' : '') + `${k}` + R`\dfrac{${r}}{${d}}`;
    }
    return fraction(node.q);
  }
  const priority = (node) => (node.q || node.op === 'frac' ? 3 : node.op === '+' || node.op === '-' ? 1 : 2);
  function expressionTex(node) {
    if (node.q) return leafTex(node);
    const { op, a, b } = node;
    const ta = expressionTex(a),
      tb = expressionTex(b);
    if (op === 'frac') return R`\dfrac{${ta}}{${tb}}`;
    const left = priority(a) < priority(node) ? R`\left(${ta}\right)` : ta;
    const right =
      priority(b) < priority(node) ||
      (priority(b) === priority(node) && (op === '-' || op === '/')) ||
      tb.startsWith('-')
        ? R`\left(${tb}\right)`
        : tb;
    return `${left} ${op === '*' ? R`\cdot` : op === '/' ? ':' : op} ${right}`;
  }
  function evaluate(node) {
    if (node.q) return node.q;
    const a = evaluate(node.a),
      b = evaluate(node.b);
    return a && b ? evalOp(node.op, a, b) : null;
  }
  function fractionSteps(node, steps, decimals) {
    if (node.q) {
      if (!decimals && (node.style === 'm' || node.style === 'd')) {
        steps.push(line(`${leafTex(node)} = ${fraction(node.q)}`));
      }
      return node.q;
    }
    const a = fractionSteps(node.a, steps, decimals),
      b = fractionSteps(node.b, steps, decimals);
    const res = evalOp(node.op, a, b);
    const op = node.op === 'frac' ? '/' : node.op;
    const F = decimals && finite(a) !== null && finite(b) !== null && finite(res) !== null ? dec : fraction;
    const an = F(a),
      bn = F(b);
    const lhs = `${an} ${op === '*' ? R`\cdot` : op === '/' ? ':' : op} ${bn.startsWith('-') ? `(${bn})` : bn}`;
    if (F === dec) {
      steps.push(line(`${lhs} = ${dec(res)}`));
    } else if (op === '+' || op === '-') {
      const common = (a[1] * b[1]) / gcd(a[1], b[1]);
      const p = (a[0] * common) / a[1],
        q = (b[0] * common) / b[1];
      steps.push(line(R`${lhs} = \dfrac{${p} ${op} ${signed(q)}}{${common}} = ${fraction(res)}`));
    } else if (op === '*') {
      steps.push(
        line(R`${lhs} = \dfrac{${signed(a[0])}\cdot ${signed(b[0])}}{${a[1]}\cdot ${b[1]}} = ${fraction(res)}`),
      );
    } else {
      const reverse = rational(b[1], b[0]);
      steps.push(
        line(
          R`${lhs} = ${an}\cdot ${reverse[0] < 0 ? `(${fraction(reverse)})` : fraction(reverse)} = ${fraction(res)}`,
        ),
      );
    }
    return res;
  }
  function operand(random, style) {
    if (style === 'm') {
      const d = choice(random, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20]);
      return value(rational(sign(random) * (d * random(1, 5) + random(1, d - 1)), d), style);
    }
    const d = choice(random, style === 'd' ? [10, 100] : [3, 4, 5, 7, 8, 9, 10, 12, 15, 16, 20, 25]);
    let n;
    do {
      n = random(1, Math.min(7 * d, 100));
    } while (n % d === 0);
    return value(rational(sign(random, 5) * n, d), style);
  }
  function buildArithmetic(shape, styles, random) {
    const a = operand(random, styles[0]),
      b = operand(random, styles[1]),
      c = operand(random, styles[2]);
    const op = random(0, 1) ? '+' : '-';
    const second = random(0, 1) ? '+' : '-';
    switch (shape) {
      case 'divAdd':
        return binary(op, binary('/', a, b), c);
      case 'addDiv':
        return binary(op, a, binary('/', b, c));
      case 'denominator':
        return binary('frac', a, binary(op, b, c));
      case 'numerator':
        return binary('frac', binary(op, a, b), c);
      case 'groupMul':
        return binary('*', binary(op, a, b), c);
      case 'mulGroup':
        return binary('*', a, binary(op, b, c));
      case 'groupDiv':
        return binary('/', binary(op, a, b), c);
      case 'divGroup':
        return binary('/', a, binary(op, b, c));
      case 'mulDiv':
        return random(0, 1) ? binary('/', binary('*', a, b), c) : binary('*', binary('/', a, b), c);
      case 'addSub':
        return binary(second, binary(op, a, b), c);
      case 'mulAdd':
        return random(0, 1) ? binary(op, binary('*', a, b), c) : binary(op, a, binary('*', b, c));
      default:
        throw Error(shape);
    }
  }
  function makeArithmetic(shapes, styles, random) {
    let ast, answer, q;
    // Оставляем условия с конечными десятичными ответами и посильными
    // промежуточными дробями, как требует краткий ответ базового ЕГЭ.
    for (let i = 0; i < 2048; i++) {
      ast = buildArithmetic(choice(random, shapes), styles, random);
      q = evaluate(ast);
      answer = q && finite(q);
      if (
        answer !== null &&
        answer !== false &&
        answer !== undefined &&
        Math.abs(q[0] / q[1]) <= 1000 &&
        answer.length <= 8
      )
        break;
      answer = null;
    }
    if (answer === null) throw Error('Не удалось построить конечную дробь');
    const steps = ['Выполним действия в скобках, затем умножение и деление, после них сложение и вычитание.'];
    fractionSteps(ast, steps, styles === 'ddd');
    if (q[1] !== 1 && styles !== 'ddd') steps.push(line(`${fraction(q)} = ${dec(q)}`));
    return {
      args: { model: 'arithmetic', ast },
      answer,
      text: `Найдите значение выражения ${math(expressionTex(ast))}.`,
      steps,
    };
  }
  function expressionTask(model, parameters, answer, expression, steps) {
    return {
      args: { model, ...parameters },
      answer: num(answer),
      text: `Найдите значение выражения ${math(expression)}.`,
      steps,
    };
  }
  const arithmeticGroups = {
    'expressions--0e66b49d04': [['mulGroup', 'groupMul', 'divAdd', 'numerator'], 'fff'],
    'fractions--f8699d909b': [['divAdd', 'addDiv'], 'ddd'],
    'fractions--748c46c94b': [['denominator'], 'ddd'],
    'fractions--55060130ca': [['numerator'], 'ddd'],
    'fractions--987a6567c9': [['groupMul'], 'ddd'],
    'fractions--a5d27c47c8': [['mulDiv'], 'ddd'],
    'fractions--0cbf807b76': [['mulAdd'], 'ddd'],
    'fractions--1fb29e6e51': [['groupDiv'], 'fff'],
    'fractions--7ceaebba4d': [['divAdd', 'addDiv'], 'fff'],
    'fractions--d04f2c0dcf': [['divGroup'], 'fff'],
    'fractions--24cdd654ba': [['denominator'], 'fff'],
    'fractions--97b24e52ba': [['addSub'], 'fff'],
    'fractions--7fe2b83d80': [['groupMul'], 'fff'],
    'fractions--63edb4780f': [['mulDiv'], 'fff'],
    'fractions--e8347e5b2f': [['mulAdd'], 'fff'],
    'fractions--4216fd9af0': [['mulGroup'], 'fff'],
    'fractions--e9de7a5242': [['groupDiv', 'divAdd'], 'ffd'],
    'fractions--136ab609ec': [['divAdd', 'addDiv'], 'ffd'],
    'fractions--9d1f8dd25d': [['divAdd', 'divGroup'], 'fdf'],
    'fractions--a82db8b01d': [['denominator'], 'dff'],
    'fractions--56f6d8d81f': [['addSub'], 'fdf'],
    'fractions--b3f8e0426a': [['groupMul'], 'ffd'],
    'fractions--929540710f': [['mulAdd'], 'fdf'],
    'fractions--36cfba405b': [['mulAdd', 'mulGroup'], 'fdf'],
    'fractions--6958062da0': [['groupDiv'], 'mdf'],
    'fractions--8ae6b8ccfc': [['divAdd', 'addDiv'], 'fdm'],
    'fractions--afaf36196d': [['divGroup'], 'mmf'],
    'fractions--75da19a4db': [['addSub'], 'mdm'],
    'fractions--04ee99c5d3': [['groupMul', 'mulAdd'], 'mdm'],
    'fractions--74f14a4844': [['mulAdd'], 'mdf'],
    'fractions--3f412caafa': [['mulAdd', 'mulGroup'], 'mdf'],
  };
  for (const [group, [shapes, styles]] of Object.entries(arithmeticGroups)) {
    register(14, group, (random) => makeArithmetic(shapes, styles, random));
  }
  register(14, 'expressions--2af47fd1b1', (random) => {
    const a = random(2, 14),
      b = random(2, 14),
      m = random(2, 6),
      k = random(2, 7);
    const first = (-1) ** m,
      second = (-1) ** k;
    const answer = a * first + b * second;
    return expressionTask('signedPowers', { a, b, m, k }, answer, R`${a}\cdot (-1)^{${m}} + ${b}\cdot (-1)^{${k}}`, [
      'Возведём числа в степени, учитывая чётность показателя.',
      line(R`(-1)^{${m}}=${first}`),
      line(R`(-1)^{${k}}=${second}`),
      line(R`${a}\cdot ${signed(first)} + ${b}\cdot ${signed(second)} = ${a * first} ${plus(b * second)} = ${answer}`),
    ]);
  });

  const pow = (b, e) => `${b}^{${e}}`;
  const root = (n) => R`\sqrt{${n}}`;
  const lg = (b, x) => R`\log_{${b}}${x}`;
  const rationalNumber = (n, d) => finite(rational(n, d));
  function powerResult(b, e) {
    return e < 0 ? rationalNumber(1, b ** -e) : String(b ** e);
  }
  function powersTask(model, parameters, answer, expression, steps) {
    return expressionTask(model, parameters, answer, expression, steps);
  }
  register(16, 'powers--e0e5f1fdaa', (random) => {
    const b = random(2, 8),
      m = random(-5, 5) || 2,
      k = random(2, 3),
      e = random(0, 3),
      q = m * k - e;
    return powersTask(
      'powerOfPower',
      { b, m, k, q },
      powerResult(b, e),
      R`\dfrac{\left(${pow(b, m)}\right)^{${k}}}{${pow(b, q)}}`,
      [
        'При возведении степени в степень показатели перемножаются.',
        line(R`\left(${pow(b, m)}\right)^{${k}} = ${pow(b, `${signed(m)}\cdot ${k}`)} = ${pow(b, m * k)}`),
        'При делении степеней с одинаковым основанием показатели вычитаются.',
        line(
          R`\dfrac{${pow(b, m * k)}}{${pow(b, q)}} = ${pow(b, `${m * k} - ${signed(q)}`)} = ${pow(b, e)} = ${powerResult(b, e)}`,
        ),
      ],
    );
  });
  function rootProductQuotient(random) {
    const a = random(2, 8),
      b = random(2, 8);
    return powersTask(
      'rootProductQuotient',
      { a, b },
      a * b,
      R`\dfrac{${root(a ** 3)}\cdot ${root(b ** 3)}}{${root(a * b)}}`,
      [
        'Все подкоренные числа положительные, объединим корни.',
        line(R`\sqrt{\dfrac{${a ** 3}\cdot ${b ** 3}}{${a * b}}} = ${root((a * b) ** 2)} = ${a * b}`),
      ],
    );
  }
  function powerLog(random) {
    const b = random(2, 9),
      x = random(2, 20),
      k = random(1, 3),
      answer = b ** k * x;
    return powersTask('powerLog', { b, x, k }, answer, pow(b, `${k}+${lg(b, x)}`), [
      'Разложим степень в произведение, затем применим определение логарифма.',
      line(R`${pow(b, `${k}+${lg(b, x)}`)} = ${pow(b, k)}\cdot ${pow(b, lg(b, x))}`),
      line(R`${pow(b, lg(b, x))}=${x}`),
      line(R`${b ** k}\cdot ${x}=${answer}`),
    ]);
  }
  function logLinearCombination(random) {
    const a = random(2, 9),
      b = random(2, 9),
      p = random(2, 7),
      q = random(2, 7);
    return powersTask(
      'logLinearCombination',
      { a, b, p, q },
      p - q,
      R`${p}${lg(a, a)} + ${q}${lg(b, R`\dfrac{1}{${b}}`)}`,
      [
        line(R`${lg(a, a)}=1`),
        line(R`${lg(b, R`\dfrac{1}{${b}}`)}=-1`),
        line(R`${p}\cdot 1 + ${q}\cdot (-1) = ${p}-${q}=${p - q}`),
      ],
    );
  }
  function radicalSquare(random) {
    const a = random(2, 6),
      b = random(2, 12),
      k = random(1, 16),
      d = choice(random, [2, 4, 5, 8, 10]);
    // Числитель подбираем кратным квадрату коэффициента и подкоренному числу.
    const denominator = a * a * b,
      numerator = denominator * k;
    return powersTask(
      'radicalSquare',
      { a, b, numerator, d },
      rationalNumber(k, d),
      R`\dfrac{${numerator}}{${d}\left(${a}${root(b)}\right)^2}`,
      [
        line(R`\left(${a}${root(b)}\right)^2=${a}^{2}\cdot ${b}=${denominator}`),
        line(R`\dfrac{${numerator}}{${d}\cdot ${denominator}}=\dfrac{${k}}{${d}}=${texNum(k / d)}`),
      ],
    );
  }
  register(16, 'powers--0e66b49d04', (random) =>
    choice(random, [rootProductQuotient, radicalSquare, powerLog, logLinearCombination])(random),
  );
  register(16, 'powers--3c064396fa', (random) => {
    const b = random(2, 5),
      m = random(2, 4),
      k = random(1, 3),
      a = random(2, 9),
      c = random(2, 9);
    const answer = a * b ** m + c * b ** k;
    return powersTask('weightedPowers', { a, b, c, m, k }, answer, R`${a}\cdot ${pow(b, m)} + ${c}\cdot ${pow(b, k)}`, [
      line(`${pow(b, m)}=${b ** m}`),
      line(`${pow(b, k)}=${b ** k}`),
      line(R`${a}\cdot ${b ** m} + ${c}\cdot ${b ** k}=${a * b ** m}+${c * b ** k}=${answer}`),
    ]);
  });
  register(16, 'powers--b1c428cd7c', (random) => {
    const b = random(2, 9),
      k = random(1, 9),
      m = random(1, 5),
      n = random(-3, 0),
      a = b * k;
    const answer = rationalNumber(k * 10 ** (m - n), 10);
    return powersTask(
      'scientificDivide',
      { a, b, m, n },
      answer,
      R`\dfrac{${texNum(a / 10)}\cdot 10^{${m}}}{${b}\cdot 10^{${n}}}`,
      [
        line(R`\dfrac{${texNum(a / 10)}}{${b}}=${texNum(k / 10)}`),
        line(R`\dfrac{10^{${m}}}{10^{${n}}}=10^{${m}-${signed(n)}}=10^{${m - n}}`),
        line(R`${texNum(k / 10)}\cdot 10^{${m - n}}=${answer.replace(',', '{,}')}`),
      ],
    );
  });
  register(16, 'powers--2b04a60e2c', (random) => {
    const a = random(11, 99),
      b = random(11, 99),
      m = random(1, 4),
      n = random(-3, 2);
    const e = m + n,
      answer = e >= 0 ? rationalNumber(a * b * 10 ** e, 100) : rationalNumber(a * b, 100 * 10 ** -e);
    return powersTask(
      'scientificMultiply',
      { a, b, m, n },
      answer,
      R`(${texNum(a / 10)}\cdot 10^{${m}})\cdot (${texNum(b / 10)}\cdot 10^{${n}})`,
      [
        line(R`${texNum(a / 10)}\cdot ${texNum(b / 10)}=${dec(rational(a * b, 100))}`),
        line(R`10^{${m}}\cdot 10^{${n}}=10^{${m}+${signed(n)}}=10^{${e}}`),
        line(R`${dec(rational(a * b, 100))}\cdot 10^{${e}}=${answer.replace(',', '{,}')}`),
      ],
    );
  });
  register(16, 'powers--1180037d58', (random) => {
    const b = random(2, 9),
      m = random(-6, 6),
      k = random(-6, 6),
      e = random(0, 3),
      n = m + k - e;
    return powersTask(
      'sameBaseQuotient',
      { b, m, k, n },
      powerResult(b, e),
      R`\dfrac{${pow(b, m)}\cdot ${pow(b, k)}}{${pow(b, n)}}`,
      [
        'При умножении степеней с одинаковым основанием показатели складываются.',
        line(R`${pow(b, m)}\cdot ${pow(b, k)} = ${pow(b, `${m}+${signed(k)}`)} = ${pow(b, m + k)}`),
        line(
          R`\dfrac{${pow(b, m + k)}}{${pow(b, n)}} = ${pow(b, `${m + k}-${signed(n)}`)} = ${pow(b, e)}=${powerResult(b, e)}`,
        ),
      ],
    );
  });
  register(16, 'powers--76d26d1d02', (random) => {
    const b = random(2, 5),
      m = random(2, 4),
      k = random(2, 4),
      e = random(1, 4),
      n = m * k - e;
    return powersTask(
      'differentBaseQuotient',
      { b, m, k, n },
      powerResult(b, e),
      R`\dfrac{${pow(b ** m, k)}}{${pow(b, n)}}`,
      [
        line(`${b ** m}=${pow(b, m)}`),
        line(R`${pow(b ** m, k)}=\left(${pow(b, m)}\right)^{${k}}=${pow(b, m * k)}`),
        line(R`\dfrac{${pow(b, m * k)}}{${pow(b, n)}}=${pow(b, `${m * k}-${n}`)}=${pow(b, e)}=${powerResult(b, e)}`),
      ],
    );
  });
  register(16, 'powers--65c501b17c', (random) => {
    const a = random(2, 7),
      b = random(2, 7),
      m = random(3, 10),
      k = random(1, 2),
      n = random(1, 2);
    return powersTask(
      'compositeBaseQuotient',
      { a, b, m, k, n },
      a ** k * b ** n,
      R`\dfrac{${pow(a * b, m)}}{${pow(a, m - k)}\cdot ${pow(b, m - n)}}`,
      [
        line(R`${pow(a * b, m)}=(${a}\cdot ${b})^{${m}} = ${pow(a, m)}\cdot ${pow(b, m)}`),
        line(
          R`\dfrac{${pow(a, m)}}{${pow(a, m - k)}}\cdot \dfrac{${pow(b, m)}}{${pow(b, m - n)}}=${pow(a, k)}\cdot ${pow(b, n)}`,
        ),
        line(R`${a ** k}\cdot ${b ** n}=${a ** k * b ** n}`),
      ],
    );
  });
  register(16, 'roots--421bed994c', radicalSquare);
  register(16, 'roots--32eef58dcd', (random) => {
    const a = random(2, 6),
      b = random(2, 13),
      c = random(2, 21),
      answer = a * a * b - c;
    const left = `${a}${root(b)}`,
      right = root(c);
    return powersTask('differenceSquares', { a, b, c }, answer, R`(${left}-${right})(${left}+${right})`, [
      'Применим формулу разности квадратов.',
      line(R`(${left}-${right})(${left}+${right})=(${left})^2-(${right})^2`),
      line(R`${a * a}\cdot ${b}-${c}=${a * a * b}-${c}=${answer}`),
    ]);
  });
  register(16, 'roots--5c6aaa595c', (random) => {
    const a = random(2, 8),
      b = random(2, 8),
      k = random(2, 12);
    return powersTask('rootProduct', { a, b, k }, a * b * k, R`${root(a * a * k)}\cdot ${root(b * b * k)}`, [
      'Произведение квадратных корней из неотрицательных чисел равно корню из произведения.',
      line(
        R`${root(a * a * k)}\cdot ${root(b * b * k)}=\sqrt{${a * a * k}\cdot ${b * b * k}}=${root((a * b * k) ** 2)}=${a * b * k}`,
      ),
    ]);
  });
  register(16, 'roots--89887c7650', (random) => {
    const a = random(2, 8),
      b = random(2, 15),
      s = sign(random),
      answer = (a + s) * b;
    return powersTask(
      'rootSum',
      { a, b, s },
      answer,
      R`(${root(a * a * b)}${s > 0 ? '+' : '-'}${root(b)})\cdot ${root(b)}`,
      [
        line(R`${root(a * a * b)}=${a}${root(b)}`),
        line(R`(${a}${root(b)}${s > 0 ? '+' : '-'}${root(b)})\cdot ${root(b)}=${a + s}${root(b)}\cdot ${root(b)}`),
        line(R`${a + s}\cdot ${b}=${answer}`),
      ],
    );
  });
  register(16, 'roots--7f99b09cc4', (random) => {
    const a = random(2, 8),
      b = random(2, 15),
      k = random(2, 9);
    return powersTask('rootDivide', { a, b, k }, a * k, R`\dfrac{${k}${root(a * a * b)}}{${root(b)}}`, [
      line(R`${root(a * a * b)}=${a}${root(b)}`),
      line(R`\dfrac{${k}\cdot ${a}${root(b)}}{${root(b)}}=${k}\cdot ${a}=${k * a}`),
    ]);
  });
  register(16, 'logs--48bbf84651', (random) => {
    const b = random(2, 8),
      k = random(1, 6);
    return powersTask('rootLog', { b, k }, 2 * k, lg(root(b), pow(b, k)), [
      'Представим аргумент как степень основания логарифма.',
      line(R`${pow(b, k)}=(${root(b)})^{${2 * k}}`),
      line(`${lg(root(b), pow(b, k))}=${2 * k}`),
    ]);
  });
  register(16, 'logs--6f132def33', (random) => {
    const a = random(2, 5),
      k = random(1, 2),
      inner = a ** k,
      b = random(2, inner === 25 ? 4 : 5);
    return powersTask('nestedLog', { a, b, k }, k, lg(a, `(${lg(b, b ** inner)})`), [
      line(`${lg(b, b ** inner)}=${inner}`),
      line(`${lg(a, inner)}=${lg(a, pow(a, k))}=${k}`),
    ]);
  });
  register(16, 'logs--236ba03f89', (random) => {
    const b = random(2, 7),
      c = random(2, 12),
      k = random(1, 4);
    return powersTask('logDifference', { b, c, k }, k, `${lg(b, c * b ** k)}-${lg(b, c)}`, [
      'Разность логарифмов с одинаковыми основаниями равна логарифму частного.',
      line(R`${lg(b, c * b ** k)}-${lg(b, c)}=${lg(b, R`\dfrac{${c * b ** k}}{${c}}`)}=${lg(b, b ** k)}=${k}`),
    ]);
  });
  register(16, 'logs--0f372f3073', powerLog);
  register(16, 'logs--6e82e0fc45', (random) => {
    const b = random(2, 7),
      k = random(2, 4),
      c = random(2, 14),
      target = b ** k;
    // Один аргумент может быть дробью, но оба положительны.
    const q = rational(target, c);
    return powersTask('logSum', { b, k, c }, k, `${lg(b, c)}+${lg(b, fraction(q))}`, [
      'Сумма логарифмов с одинаковыми основаниями равна логарифму произведения.',
      line(R`${lg(b, c)}+${lg(b, fraction(q))}=${lg(b, `(${c}\\cdot ${fraction(q)})`)}=${lg(b, target)}=${k}`),
    ]);
  });
  const trigName = { cos: R`\cos`, sin: R`\sin`, tan: R`\operatorname{tg}` };
  function trigAngle(kind, random) {
    const base =
      kind === 'tan'
        ? choice(random, [30, 45, 60, 120, 135, 150])
        : choice(random, [30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330]);
    const cycles = random(1, 5),
      angle = base + 360 * cycles;
    const trig = trigName[kind];
    // Коэффициент выбран так, чтобы табличное иррациональное значение
    // после умножения стало целым числом.
    const table = {
      cos: [
        [30, 3, 1, 2],
        [45, 2, 1, 2],
        [60, 1, 1, 2],
        [90, 1, 0, 1],
        [120, 1, -1, 2],
        [135, 2, -1, 2],
        [150, 3, -1, 2],
        [180, 1, -1, 1],
        [210, 3, -1, 2],
        [225, 2, -1, 2],
        [240, 1, -1, 2],
        [270, 1, 0, 1],
        [300, 1, 1, 2],
        [315, 2, 1, 2],
        [330, 3, 1, 2],
      ],
      sin: [
        [30, 1, 1, 2],
        [45, 2, 1, 2],
        [60, 3, 1, 2],
        [90, 1, 1, 1],
        [120, 3, 1, 2],
        [135, 2, 1, 2],
        [150, 1, 1, 2],
        [180, 1, 0, 1],
        [210, 1, -1, 2],
        [225, 2, -1, 2],
        [240, 3, -1, 2],
        [270, 1, -1, 1],
        [300, 3, -1, 2],
        [315, 2, -1, 2],
        [330, 1, -1, 2],
      ],
      tan: [
        [30, 3, 1, 3],
        [45, 1, 1, 1],
        [60, 3, 1, 1],
        [120, 3, -1, 1],
        [135, 1, -1, 1],
        [150, 3, -1, 3],
      ],
    };
    const [, radical, numerator, denominator] = table[kind].find((t) => t[0] === base);
    const k = random(2, 18) * denominator * sign(random, 4);
    const answer = (k * radical * numerator) / denominator;
    const coefficient = `${k}${radical === 1 ? '' : root(radical)}`;
    const tVal =
      numerator === 0
        ? '0'
        : `${numerator < 0 ? '-' : ''}${denominator === 1 ? (radical === 1 ? '1' : root(radical)) : R`\dfrac{${radical === 1 ? '1' : root(radical)}}{${denominator}}`}`;
    return powersTask('trigAngle', { kind, angle, k, radical }, answer, R`${coefficient}${trig} ${angle}^\circ`, [
      line(R`${trig} ${angle}^\circ=${trig}(${angle}^\circ-${cycles}\cdot 360^\circ)=${trig} ${base}^\circ=${tVal}`),
      line(R`${coefficient}\cdot (${tVal})=${answer}`),
    ]);
  }
  function trigIdentity(kind, random) {
    const quadrant = random(1, 4),
      signs = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ][quadrant - 1];
    const bounds = [(quadrant - 1) * 90, quadrant * 90];
    const d = choice(random, [5, 8, 10, 20]),
      a = random(1, d - 1),
      b = d * d - a * a;
    if (kind === 'tan') {
      const p = random(1, 9),
        q = choice(random, [2, 4, 5, 8, 10]),
        c = p * p + q * q;
      const answer = rationalNumber(signs[0] * signs[1] * p, q);
      return {
        args: { model: 'trigTangent', p, q, quadrant },
        answer,
        text: R`Найдите $\operatorname{tg}\alpha$, если $\cos\alpha=${signs[0] < 0 ? '-' : ''}\dfrac{${q}}{${root(c)}}$ и $${bounds[0]}^\circ<\alpha<${bounds[1]}^\circ$.`,
        steps: [
          line(R`\cos^2\alpha=\dfrac{${q * q}}{${c}}`),
          line(R`\sin^2\alpha=1-\dfrac{${q * q}}{${c}}=\dfrac{${p * p}}{${c}}`),
          `В этой четверти синус ${signs[1] > 0 ? 'положителен' : 'отрицателен'}.`,
          line(R`\sin\alpha=${signs[1] < 0 ? '-' : ''}\dfrac{${p}}{${root(c)}}`),
          line(
            R`\operatorname{tg}\alpha=\dfrac{\sin\alpha}{\cos\alpha}=${fraction(rational(signs[0] * signs[1] * p, q))}=${answer.replace(',', '{,}')}`,
          ),
        ],
      };
    }
    const other = kind === 'sin' ? 'cos' : 'sin',
      knownSign = kind === 'sin' ? signs[0] : signs[1],
      wantedSign = kind === 'sin' ? signs[1] : signs[0];
    const answer = rationalNumber(wantedSign * a, d);
    return {
      args: { model: 'trigIdentity', kind, a, d, quadrant },
      answer,
      text: R`Найдите $${trigName[kind]}\alpha$, если $${trigName[other]}\alpha=${knownSign < 0 ? '-' : ''}\dfrac{${root(b)}}{${d}}$ и $${bounds[0]}^\circ<\alpha<${bounds[1]}^\circ$.`,
      steps: [
        line(R`${trigName[other]}^2\alpha=\dfrac{${b}}{${d * d}}`),
        line(R`${trigName[kind]}^2\alpha=1-\dfrac{${b}}{${d * d}}=\dfrac{${a * a}}{${d * d}}`),
        `В этой четверти искомая функция ${wantedSign > 0 ? 'положительна' : 'отрицательна'}.`,
        line(R`${trigName[kind]}\alpha=${wantedSign < 0 ? '-' : ''}\dfrac{${a}}{${d}}=${answer.replace(',', '{,}')}`),
      ],
    };
  }
  for (const [group, kind] of [
    ['trig--c52439c0c7', 'cos'],
    ['trig--66a5fc75bd', 'sin'],
    ['trig--a44f415400', 'tan'],
  ]) {
    register(16, group, (random) => (random(0, 1) ? trigAngle(kind, random) : trigIdentity(kind, random)));
  }
  register(16, 'trig--1acbc23f9e', (random) => {
    const angle = random(1, 89);
    return powersTask(
      'tangentCotangent',
      { angle },
      1,
      R`\operatorname{tg}${angle}^\circ\cdot \operatorname{ctg}${angle}^\circ`,
      [
        'В первой четверти синус и косинус отличны от нуля.',
        line(
          R`\operatorname{tg}${angle}^\circ\cdot \operatorname{ctg}${angle}^\circ=\dfrac{\sin ${angle}^\circ}{\cos ${angle}^\circ}\cdot \dfrac{\cos ${angle}^\circ}{\sin ${angle}^\circ}=1`,
        ),
      ],
    );
  });

  function linear(a, b) {
    if (!a) return String(b);
    const variable = a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`;
    return variable + plus(b);
  }
  function equationTask(model, parameters, answer, equation, steps, tail = '') {
    return {
      args: { model, ...parameters },
      answer: num(answer),
      text: `${tail ? 'Решите уравнение' : 'Найдите корень уравнения'} ${math(equation)}.${tail}`,
      steps,
    };
  }
  function solveLinear(a, b, steps) {
    steps.push(
      line(`${linear(a, -b)}=0`),
      line(`${linear(a, 0)}=${b}`),
      line(R`x=\dfrac{${b}}{${a}}=${dec(rational(b, a))}`),
    );
  }
  function linearBoth(random) {
    const x = random(-14, 14),
      a = random(2, 9),
      c = a + sign(random) * random(1, 9),
      b = random(-15, 15),
      d = (a - c) * x + b;
    const steps = ['Перенесём слагаемые с переменной в левую часть, числа — в правую.'];
    solveLinear(a - c, d - b, steps);
    return equationTask('linearBoth', { a, b, c, d }, x, `${linear(a, b)}=${linear(c, d)}`, steps);
  }
  function linearBrackets(random) {
    const x = random(-10, 10),
      m = random(2, 5) * sign(random),
      a = random(1, 5),
      b = random(-9, 9),
      c = m * a + sign(random) * random(1, 9),
      d = m * (a * x + b) - c * x;
    const steps = ['Раскроем скобки и приведём подобные слагаемые.', line(`${linear(m * a, m * b)}=${linear(c, d)}`)];
    solveLinear(m * a - c, d - m * b, steps);
    return equationTask(
      'linearBrackets',
      { m, a, b, c, d },
      x,
      R`${m}\left(${linear(a, b)}\right)=${linear(c, d)}`,
      steps,
    );
  }
  register(17, 'linear--73385589c6', linearBoth);
  register(17, 'linear--f836f3db01', linearBrackets);
  function quadratic(random, kind) {
    const a = sign(random) * random(1, 12);
    let b = kind === 'noLinear' ? -a : kind === 'noConstant' ? 0 : a + sign(random) * random(1, 9);
    if (kind === 'full') {
      while (b === 0 || b === -a) b = a + sign(random) * random(1, 9);
    }
    const A = -(a + b),
      B = a * b,
      larger = random(0, 1) === 1;
    const answer = larger ? Math.max(a, b) : Math.min(a, b);
    const polynomial = `x^2${A === 0 ? '' : A === 1 ? ' + x' : A === -1 ? ' - x' : ` ${A > 0 ? '+' : '-'} ${Math.abs(A)}x`}${plus(B)}`;
    const tail = ` Если уравнение имеет больше одного корня, в ответе укажите ${larger ? 'больший' : 'меньший'} из них.`;
    const steps = [];
    if (kind === 'noLinear') steps.push(line(`x^2=${-B}`), line(R`x_1=${a},\quad x_2=${b}`));
    else if (kind === 'noConstant')
      steps.push('Вынесем общий множитель за скобки.', line(`x(x${plus(A)})=0`), line(R`x_1=0,\quad x_2=${a}`));
    else
      steps.push(
        'Разложим квадратный трёхчлен на множители, используя теорему Виета.',
        line(R`x_1+x_2=${a + b},\quad x_1x_2=${B}`),
        line(`(x${plus(-a)})(x${plus(-b)})=0`),
        line(R`x_1=${a},\quad x_2=${b}`),
      );
    steps.push(`Из двух корней выбираем ${larger ? 'больший' : 'меньший'} согласно условию: ${math(answer)}.`);
    return equationTask('quadratic', { A, B, larger }, answer, `${polynomial}=0`, steps, tail);
  }
  register(17, 'quadratic--811721c5ce', (random) => quadratic(random, 'noLinear'));
  register(17, 'quadratic--8a56ea8aa7', (random) => quadratic(random, 'noConstant'));
  register(17, 'quadratic--82bb3440d6', (random) => quadratic(random, 'full'));
  function logarithmic(random, multiple) {
    const base = random(2, 7),
      x = random(-9, 12),
      a = sign(random) * random(1, 7),
      k = random(1, 3),
      divisor = multiple ? random(2, 6) : 1;
    const target = base ** k * divisor,
      b = target - a * x;
    const argument = `(${linear(a, b)})`;
    const lhs = multiple ? `${lg(base, argument)}-${lg(base, divisor)}` : lg(base, argument);
    const rhs = multiple ? lg(base, base ** k) : String(k);
    const steps = [`Область допустимых значений: ${math(`${linear(a, b)}>0`)}.`];
    if (multiple)
      steps.push(
        line(R`${lg(base, R`\dfrac{${linear(a, b)}}{${divisor}}`)}=${rhs}`),
        line(R`\dfrac{${linear(a, b)}}{${divisor}}=${base ** k}`),
      );
    else
      steps.push(
        'По определению логарифма его аргумент равен основанию в степени, указанной в правой части.',
        line(`${linear(a, b)}=${pow(base, k)}`),
      );
    solveLinear(a, target - b, steps);
    steps.push(`Проверка ОДЗ: ${math(R`${a}\cdot ${signed(x)}${plus(b)}=${target}>0`)}.`);
    return equationTask('logEquation', { base, a, b, k, divisor }, x, `${lhs}=${rhs}`, steps);
  }
  register(17, 'logarithmic--7c1a56e587', (random) => logarithmic(random, true));
  register(17, 'logarithmic--52719108e7', (random) => logarithmic(random, false));
  function displayExponent(base, e) {
    return pow(base, e);
  }
  function exponentialSingle(random) {
    const base = random(2, 6),
      x = random(-5, 5),
      a = random(1, 3),
      b = random(-4, 4),
      e = a * x + b;
    // Ограничиваем явное значение степени, сохраняя краткий ответ.
    const quotient = random(0, 1),
      B = quotient ? R`\left(\dfrac{1}{${base}}\right)` : String(base);
    const exp = quotient ? -e : e;
    const right = exp < 0 ? R`\dfrac{1}{${base ** -exp}}` : String(base ** exp);
    const steps = [
      `Представим правую часть как степень того же основания.`,
      line(`${right}=${displayExponent(B, e)}`),
      'Показательная функция с положительным основанием, отличным от единицы, принимает каждое значение не более одного раза.',
      line(`${linear(a, b)}=${e}`),
    ];
    solveLinear(a, e - b, steps);
    return equationTask(
      'expSingle',
      { base, a, b, e, quotient },
      x,
      `${displayExponent(B, linear(a, b))}=${right}`,
      steps,
    );
  }
  function exponentialProduct(random) {
    const base = random(2, 6),
      x = random(-5, 5),
      a = random(1, 5),
      c = random(1, 5),
      b = random(-4, 5),
      d = random(-4, 5);
    const multiply = random(0, 1) === 1 || a === c,
      op = multiply ? 1 : -1;
    const A = a + op * c,
      B = b + op * d,
      e = A * x + B;
    const lhs = multiply
      ? R`${pow(base, linear(a, b))}\cdot ${pow(base, linear(c, d))}`
      : R`\dfrac{${pow(base, linear(a, b))}}{${pow(base, linear(c, d))}}`;
    const steps = [
      multiply ? 'При умножении степеней складываем показатели.' : 'При делении степеней вычитаем показатели.',
      line(`${lhs}=${pow(base, linear(A, B))}`),
      line(`${linear(A, B)}=${e}`),
    ];
    solveLinear(A, e - B, steps);
    return equationTask('expProduct', { base, a, b, c, d, e, multiply }, x, `${lhs}=${pow(base, e)}`, steps);
  }
  function exponentialBoth(random, sameBase = false) {
    const base = random(2, 6),
      x = random(-6, 6),
      k = sameBase ? 1 : random(2, 3),
      c = random(1, 4),
      d = random(-6, 6);
    let a;
    do {
      a = k * c + sign(random) * random(1, 4);
    } while (!a);
    const b = k * (c * x + d) - a * x;
    const steps = [
      `Уравняем показатели степеней, предварительно приведя основания к одному числу.`,
      line(`${base ** k}=${pow(base, k)}`),
      line(R`${pow(base ** k, linear(c, d))}=${pow(base, `${k}(${linear(c, d)})`)}=${pow(base, linear(k * c, k * d))}`),
      line(`${linear(a, b)}=${linear(k * c, k * d)}`),
    ];
    solveLinear(a - k * c, k * d - b, steps);
    return equationTask(
      'expBoth',
      { base, a, b, c, d, k },
      x,
      `${pow(base, linear(a, b))}=${pow(base ** k, linear(c, d))}`,
      steps,
    );
  }
  register(17, 'exponential--e0070e2512', exponentialSingle);
  register(17, 'exponential--f8968aa425', exponentialProduct);
  register(17, 'exponential--8bbd29849e', (random) => exponentialBoth(random));
  function irrational(random, inverse) {
    const x = random(-12, 12),
      a = sign(random) * random(1, 4),
      k = random(2, 11),
      b = k * k - a * x;
    const radical = root(linear(a, b));
    const equation = inverse ? R`\dfrac{1}{${radical}}=\dfrac{1}{${k}}` : `${radical}=${k}`;
    const steps = [`ОДЗ: ${math(`${linear(a, b)}${inverse ? '>' : '\\ge'}0`)}.`];
    if (inverse) steps.push('Обе части положительны, поэтому перейдём к обратным величинам.', line(`${radical}=${k}`));
    steps.push('Возведём обе неотрицательные части в квадрат.', line(`${linear(a, b)}=${k * k}`));
    solveLinear(a, k * k - b, steps);
    steps.push(`Проверим подстановкой: ${math(`${radical.replace('x', `(${x})`)}=${k}`)}.`);
    return equationTask('irrational', { a, b, k, inverse }, x, equation, steps);
  }
  register(17, 'irrational--38bac756b3', (random) => irrational(random, true));
  register(17, 'irrational--ad1367a3bb', (random) => irrational(random, false));
  function exponentialFactored(random) {
    const base = random(2, 7),
      x = random(0, 4),
      c = random(2, 9),
      total = (1 + c) * base ** x;
    return equationTask(
      'expFactored',
      { base, c, total },
      x,
      R`${pow(base, 'x')}+${c}\cdot ${pow(base, 'x')}=${total}`,
      [
        'Вынесем общую степень за скобки.',
        line(R`(1+${c})\cdot ${pow(base, 'x')}=${total}`),
        line(R`${pow(base, 'x')}=${total}:${c + 1}=${base ** x}=${pow(base, x)}`),
        line(`x=${x}`),
      ],
    );
  }
  register(17, 'equation_picture--2ede745148', (random) =>
    random(0, 1) ? linearBrackets(random) : exponentialFactored(random),
  );
  register(17, 'equation_picture--73385589c6', (random) => exponentialBoth(random, true));
  register(17, 'equation_picture--45661690bc', (random) => logarithmic(random, !!random(0, 1)));
  register(17, 'equation_picture--8a07872108', (random) => irrational(random, false));
})();
