/* Собственные задания №19 и 21: целочисленная арифметика, конечный перебор,
   доказательство единственности и принятие всех допустимых ответов. */
(function () {
  'use strict';
  const { register } = window.EGE_BASE_GENERATORS;
  const R = String.raw,
    M = (s) => `$${s}$`,
    L = (s) => `$$${s}$$`;
  const fmt = (n) => String(Math.round(n * 1e8) / 1e8).replace('.', ',');
  const T = (n) => fmt(n).replace(',', '{,}');
  const choose = (r, a) => a[r(0, a.length - 1)],
    range = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start),
    sum = (a) => a.reduce((x, y) => x + y, 0),
    product = (a) => a.reduce((x, y) => x * y, 1);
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
  const digits = (n) => String(n).split('').map(Number),
    num = (a) => Number(a.join('')),
    reverse = (n) => num(digits(n).reverse()),
    digitSum = (n) => sum(digits(n)),
    digitProduct = (n) => product(digits(n)),
    distinct = (a) => new Set(a).size === a.length;
  const unique = (a) => [...new Set(a)].sort((x, y) => x - y);
  function multiples(lo, hi, d = 1) {
    const first = Math.ceil(lo / d) * d;
    return range(Math.max(0, Math.floor((hi - first) / d) + 1)).map((i) => first + i * d);
  }
  function permutations(xs) {
    if (!xs.length) return [[]];
    return xs.flatMap((x, i) =>
      xs.indexOf(x) !== i ? [] : permutations(xs.filter((_, j) => i !== j)).map((p) => [x, ...p]),
    );
  }
  function digitsPermuted(xs) {
    return unique(
      permutations(xs)
        .filter((p) => p[0] !== 0)
        .map(num),
    );
  }
  function anyAnswer(model, values, text, candidates, explain, mode = 'any') {
    const all = unique(candidates);
    if (!all.length) throw Error('Нет допустимого числа');
    const answer = mode === 'max' ? all.at(-1) : all[0];
    const steps = [...explain(answer)];
    if (mode !== 'any')
      steps.push(`Из всех подходящих чисел выбираем ${mode === 'max' ? 'наибольшее' : 'наименьшее'}: ${answer}.`);
    return task(
      model,
      values,
      text,
      answer,
      steps,
      mode === 'any' && all.length > 1 ? { alts: all.slice(1).map(String) } : {},
    );
  }
  const answerTail = ' В ответе запишите какое-нибудь одно такое число.';
  function chooseViable(r, make) {
    for (let i = 0; i < 2000; i++) {
      const p = make(r);
      if (p) return p;
    }
    throw Error('Не удалось подобрать допустимое условие');
  }
  function deleteDigits(r) {
    const divisor = choose(r, [10, 20, 25, 30, 40, 50, 60, 75]),
      witness = r(Math.ceil(10000 / divisor), Math.floor(99999 / divisor)) * divisor,
      source = digits(witness);
    for (let i = 0; i < 3; i++) {
      const at = r(0, source.length);
      source.splice(at, 0, r(at === 0 ? 1 : 0, 9));
    }
    const sourceNumber = num(source),
      all = [];
    function select(i, picked) {
      if (picked.length === 5) {
        if (picked[0] !== 0 && num(picked) % divisor === 0) all.push(num(picked));
        return;
      }
      if (source.length - i < 5 - picked.length) return;
      if (i < source.length) {
        select(i + 1, picked.concat(source[i]));
        select(i + 1, picked);
      }
    }
    select(0, []);
    return anyAnswer(
      'deleteDigits',
      [sourceNumber, divisor],
      `Вычеркните в числе ${sourceNumber} ровно три цифры, сохранив порядок оставшихся, чтобы пятизначное число делилось на ${divisor}. В ответе запишите один из результатов.`,
      all,
      (n) => [
        `В исходном числе оставим последовательно цифры ${digits(n).join(', ')}. Получим ${n}.`,
        L(`${n}:${divisor}=${n / divisor}`),
        'Частное целое, требование делимости выполнено.',
      ],
    );
  }
  function reverseDigits(r) {
    const first = r(6, 9),
      last = 5,
      a = r(0, 9),
      b = r(0, 9),
      w = num([first, a, b, last]),
      difference = w - reverse(w),
      all = multiples(1000, 9999, 5).filter((n) => n % 10 !== 0 && n - reverse(n) === difference);
    return anyAnswer(
      'reverseDigits',
      [5, difference],
      `Четырёхзначное число кратно 5. Его цифры записали в обратном порядке и получили другое четырёхзначное число. Разность исходного и нового числа равна ${difference}. Укажите одно подходящее исходное число.`,
      all,
      (n) => [
        `Число должно оканчиваться цифрой 5: ноль в конце дал бы трёхзначное число после перестановки.`,
        `Возьмём ${n}: обратный порядок цифр даёт ${reverse(n)}.`,
        L(`${n}-${reverse(n)}=${difference}`),
      ],
    );
  }
  function twoNumbers(r) {
    const factor = r(2, 4),
      w = r(1000, Math.floor(9999 / factor)),
      A = shuffle(r, digits(w)),
      B = shuffle(r, digits(w * factor)),
      all = digitsPermuted(A).filter(
        (n) =>
          String(n * factor)
            .split('')
            .sort()
            .join('') === B.map(String).sort().join(''),
      );
    return anyAnswer(
      'twoNumbers',
      [A, B, factor],
      `Четырёхзначное число A составлено из цифр ${A.join(', ')}, а число B — из цифр ${B.join(', ')} (каждую указанную цифру используют соответствующее число раз). Известно, что B = ${factor}A. Найдите одно подходящее число A.`,
      all,
      (n) => [
        `Переставим цифры A, сохраняя их набор.`,
        L(`${n}\\cdot ${factor}=${n * factor}`),
        `Цифры произведения — ${digits(n * factor).join(', ')}, они совпадают с данным набором для B.`,
      ],
    );
  }
  function cardsSum(r) {
    return chooseViable(r, () => {
      const cards = range(6).map(() => r(1, 9)),
        d = choose(r, [10, 20, 25, 30]),
        witness = new Map();
      for (const p of permutations(cards)) {
        const parts = [p[0], num(p.slice(1, 3)), num(p.slice(3))],
          v = sum(parts);
        if (v % d === 0) witness.set(v, parts);
      }
      if (!witness.size) return null;
      return anyAnswer(
        'cardsSum',
        [cards, d],
        `На шести карточках написаны цифры ${cards.join(', ')}. В каждую пустую клетку выражения ${M(R`\square+\square\square+\square\square\square`)} положили по одной карточке. Полученная сумма делится на ${d}. Запишите любую такую сумму.`,
        [...witness.keys()],
        (n) => {
          const parts = witness.get(n);
          return [
            `Допустимое расположение карточек даёт слагаемые ${parts.join(', ')}.`,
            L(`${parts.join('+')}=${n}`),
            L(`${n}:${d}=${n / d}`),
          ];
        },
      );
    });
  }
  function monotoneDigits(r, increasing) {
    return chooseViable(r, () => {
      const pool = shuffle(r, range(10)),
        ds = pool.slice(0, 4).sort((a, b) => (increasing ? a - b : b - a));
      if (ds[0] === 0) return null;
      const witness = num(ds),
        divisors = range(48, 3).filter((d) => witness % d === 0);
      if (!divisors.length) return null;
      const d = choose(r, divisors),
        lo = Math.max(999, witness - r(100, 900)),
        hi = Math.min(10000, witness + r(100, 900)),
        ok = (n) =>
          digits(n)
            .slice(1)
            .every((x, i) => (increasing ? x > digits(n)[i] : x < digits(n)[i])),
        all = multiples(lo + 1, hi - 1, d).filter(ok);
      return anyAnswer(
        'monotoneDigits',
        [lo, hi, d, increasing],
        `Найдите четырёхзначное число, большее ${lo}, но меньшее ${hi}, кратное ${d}, в котором каждая следующая цифра ${increasing ? 'больше' : 'меньше'} предыдущей.` +
          answerTail,
        all,
        (n) => [
          `В числе ${n} выполняются сравнения ${digits(n).join(increasing ? ' < ' : ' > ')}.`,
          L(`${n}:${d}=${n / d}`),
        ],
      );
    });
  }
  function absentDigit(r) {
    return chooseViable(r, () => {
      const excluded = r(0, 9),
        d = r(4, 35),
        all = multiples(100, 999, d).filter((n) => !digits(n).includes(excluded));
      if (!all.length) return null;
      return anyAnswer(
        'absentDigit',
        [excluded, d],
        `Найдите наибольшее трёхзначное число, в записи которого нет цифры ${excluded}, а само число делится на ${d}.`,
        all,
        (n) => [
          `Наибольший трёхзначный кратный ${d} — ${Math.floor(999 / d) * d}. Проверяем кратные в порядке убывания, пропуская содержащие цифру ${excluded}.`,
          `Первый подходящий результат ${n}.`,
        ],
        'max',
      );
    });
  }
  function digitSquares(r) {
    return chooseViable(r, () => {
      const d = choose(r, [10, 14, 18, 22, 26, 30, 35, 42]),
        mod = choose(r, [2, 3, 4, 5]),
        all = multiples(100, 999, d).filter((n) => {
          const ds = digits(n),
            s = sum(ds.map((x) => x * x));
          return distinct(ds) && s % mod === 0 && s % (mod * 2) !== 0;
        });
      if (!all.length) return null;
      return anyAnswer(
        'digitSquares',
        [d, mod],
        `Найдите трёхзначное число, кратное ${d}, с различными цифрами. Сумма квадратов его цифр делится на ${mod}, но не делится на ${mod * 2}.` +
          answerTail,
        all,
        (n) => {
          const ds = digits(n),
            s = sum(ds.map((x) => x * x));
          return [
            L(`${n}:${d}=${n / d}`),
            L(`${ds.map((x) => `${x}^2`).join('+')}=${s}`),
            `Число ${s} кратно ${mod}, но не кратно ${2 * mod}.`,
          ];
        },
      );
    });
  }
  function twoDigits(r, length) {
    return chooseViable(r, () => {
      const a = r(1, 8),
        b = r(a + 1, 9),
        numbers = range(2 ** length).map((mask) => num(range(length).map((i) => (mask & (1 << i) ? a : b)))),
        w = choose(r, numbers),
        mods = range(87, 4).filter((d) => w % d === 0);
      if (!mods.length) return null;
      const mod = choose(r, mods),
        all = numbers.filter((n) => n % mod === 0);
      if (all.length > 60) return null;
      return anyAnswer(
        'twoDigits',
        [a, b, length, mod],
        `Найдите ${length === 6 ? 'шестизначное' : 'семизначное'} натуральное число, которое записано только цифрами ${a} и ${b} и делится на ${mod}.` +
          answerTail,
        all,
        (n) => [`Используем только цифры ${a} и ${b}. Подходящая комбинация ${n}.`, L(`${n}:${mod}=${n / mod}`)],
      );
    });
  }
  function adjacentDifference(r, length) {
    return chooseViable(r, () => {
      const delta = r(1, 5),
        ds = [r(1, 9)];
      while (ds.length < length) {
        const choices = [ds.at(-1) - delta, ds.at(-1) + delta].filter((x) => x >= 0 && x < 10);
        ds.push(choose(r, choices));
      }
      const w = num(ds),
        mods = range(77, 4).filter((d) => w % d === 0);
      if (!mods.length) return null;
      const mod = choose(r, mods),
        lo = 10 ** (length - 1),
        hi = 10 ** length - 1,
        all = multiples(lo, hi, mod).filter((n) =>
          digits(n)
            .slice(1)
            .every((x, i) => Math.abs(x - digits(n)[i]) === delta),
        );
      if (all.length > 60) return null;
      return anyAnswer(
        'adjacentDifference',
        [length, delta, mod],
        `Найдите ${length === 4 ? 'четырёхзначное' : 'пятизначное'} натуральное число, кратное ${mod}, у которого любые две соседние цифры отличаются на ${delta}.` +
          answerTail,
        all,
        (n) => [
          `Цифры ${digits(n).join(', ')} попарно по соседству отличаются ровно на ${delta}.`,
          L(`${n}:${mod}=${n / mod}`),
        ],
      );
    });
  }
  function digitProductTask(r, length, interval, max) {
    return chooseViable(r, () => {
      const lo = 10 ** (length - 1),
        hi = 10 ** length - 1,
        d = choose(r, [12, 15, 18, 20, 25, 30, 36, 45, 75, 90]),
        w = r(Math.ceil(lo / d), Math.floor(hi / d)) * d,
        p = digitProduct(w);
      if (!p) return null;
      const min = interval ? Math.max(0, p - r(1, 10)) : p,
        upper = interval ? p + r(1, 10) : p,
        all = multiples(lo, hi, d).filter((n) =>
          interval ? digitProduct(n) > min && digitProduct(n) < upper : digitProduct(n) === p,
        );
      if (all.length > 80 && !max) return null;
      return anyAnswer(
        'digitProduct',
        [length, d, min, upper, interval, max],
        `Найдите ${max ? 'наибольшее ' : ''}${length === 4 ? 'четырёхзначное' : 'пятизначное'} натуральное число, кратное ${d}, произведение цифр которого ${interval ? `больше ${min}, но меньше ${upper}` : `равно ${p}`}.` +
          (max ? '' : answerTail),
        all,
        (n) => [
          max
            ? `Перебираем кратные ${d} в порядке убывания, проверяя произведение цифр.`
            : `Рассматриваем кратные ${d} с заданным числом цифр.`,
          L(`${n}:${d}=${n / d}`),
          L(`${digits(n).join('\\cdot ')}=${digitProduct(n)}`),
        ],
        max ? 'max' : 'any',
      );
    });
  }
  const repeatedDigitNumbers = range(9, 1).map((k) => 111 * k);
  const repeatedDigitDivisors = range(998, 2).filter((d) => repeatedDigitNumbers.some((n) => n % d === 0));
  function sameDigit(r, max) {
    const d = choose(r, repeatedDigitDivisors),
      all = repeatedDigitNumbers.filter((n) => n % d === 0);
    return anyAnswer(
      'sameDigit',
      [d, max],
      `Найдите ${max ? 'наибольшее' : 'наименьшее'} трёхзначное число, записанное одинаковыми цифрами и делящееся на ${d}.`,
      all,
      (n) => [
        `Все трёхзначные числа из одинаковых цифр имеют вид 111k, где k — одна из цифр от 1 до 9.`,
        `Делятся на ${d}: ${all.join(', ')}.`,
        L(`${n}:${d}=${n / d}`),
      ],
      max ? 'max' : 'min',
    );
  }
  function parityDistinct(r, odd) {
    return chooseViable(r, () => {
      const pool = odd ? [1, 3, 5, 7, 9] : [0, 2, 4, 6, 8],
        ds = shuffle(r, pool).slice(0, 4);
      if (ds[0] === 0) return null;
      const w = num(ds),
        mods = range(122, 4).filter((d) => w % d === 0);
      if (!mods.length) return null;
      const mod = choose(r, mods),
        all = multiples(1000, 9999, mod).filter(
          (n) => distinct(digits(n)) && digits(n).every((x) => x % 2 === (odd ? 1 : 0)),
        );
      if (all.length > 80) return null;
      return anyAnswer(
        'parityDistinct',
        [odd, mod],
        `Найдите четырёхзначное натуральное число, кратное ${mod}, все цифры которого различны и ${odd ? 'нечётны' : 'чётны'}.` +
          answerTail,
        all,
        (n) => [`Цифры ${digits(n).join(', ')} различны и ${odd ? 'нечётны' : 'чётны'}.`, L(`${n}:${mod}=${n / mod}`)],
      );
    });
  }
  function powerQuotient(r, exp) {
    return chooseViable(r, () => {
      const d = r(2, 40),
        all = [];
      for (let i = 2; i ** exp <= 9999 * d; i++) if (i ** exp >= 1000 * d && i ** exp % d === 0) all.push(i ** exp / d);
      if (!all.length) return null;
      return anyAnswer(
        'powerQuotient',
        [d, exp],
        `Найдите четырёхзначное натуральное число, которое в ${d} раз меньше ${exp === 4 ? 'четвёртой степени' : 'куба'} некоторого натурального числа.` +
          answerTail,
        all,
        (n) => {
          const k = Math.round((n * d) ** (1 / exp));
          return [
            `Ищем натуральное k, такое что ${M(`1000\\le k^${exp}:${d}\\le9999`)} и частное целое.`,
            L(`${k}^{${exp}}=${k ** exp}`),
            L(`${k ** exp}:${d}=${n}`),
          ];
        },
      );
    });
  }
  function equalRemainder(r) {
    return chooseViable(r, () => {
      const a = r(1, 9),
        b = r(0, a),
        c = a - b,
        w = num([a, b, c]),
        mod1 = r(3, 10),
        rest = w % mod1;
      if (!rest) return null;
      const choices = range(24, mod1 + 1).filter((d) => w % d === rest);
      if (!choices.length) return null;
      const mod2 = choose(r, choices),
        all = multiples(100, 999).filter((n) => {
          const ds = digits(n);
          return ds[0] === ds[1] + ds[2] && n % mod1 === n % mod2 && n % mod1 !== 0;
        });
      return anyAnswer(
        'equalRemainder',
        [mod1, mod2],
        `Найдите трёхзначное число, которое при делении на ${mod1} и ${mod2} даёт одинаковые ненулевые остатки, а его первая цифра равна сумме двух остальных.` +
          answerTail,
        all,
        (n) => {
          const ds = digits(n),
            rest = n % mod1;
          return [
            L(`${ds[1]}+${ds[2]}=${ds[0]}`),
            L(`${n}=${mod1}\\cdot ${Math.floor(n / mod1)}+${rest}`),
            L(`${n}=${mod2}\\cdot ${Math.floor(n / mod2)}+${rest}`),
          ];
        },
      );
    });
  }
  function sumDivisibility(r) {
    return chooseViable(r, () => {
      const d = choose(r, [9, 15, 18, 25, 30, 45]),
        w = r(Math.ceil(1000 / d), Math.floor(9999 / d)) * d,
        s = digitSum(w),
        lo = Math.max(999, w - r(100, 600)),
        hi = Math.min(10000, w + r(100, 600)),
        all = multiples(lo + 1, hi - 1, d).filter((n) => digitSum(n) === s);
      return anyAnswer(
        'sumDivisibility',
        [lo, hi, d, s],
        `Найдите натуральное число больше ${lo} и меньше ${hi}, которое делится на ${d}, а сумма его цифр равна ${s}.` +
          answerTail,
        all,
        (n) => [L(`${digits(n).join('+')}=${s}`), L(`${n}:${d}=${n / d}`)],
      );
    });
  }
  const equalProductNumbers = () =>
    multiples(10000, 99999).filter((n) => {
      const ds = digits(n);
      return !ds.includes(0) && sum(ds) === product(ds);
    });
  let equalProductCache;
  function sumProduct(r) {
    if (!equalProductCache) equalProductCache = equalProductNumbers();
    return chooseViable(r, () => {
      const w = choose(r, equalProductCache),
        mods = range(117, 2).filter((d) => w % d === 0);
      if (!mods.length) return null;
      const mod = choose(r, mods),
        all = equalProductCache.filter((n) => n % mod === 0);
      if (all.length > 80) return null;
      return anyAnswer(
        'sumProduct',
        [mod],
        `Найдите пятизначное натуральное число, кратное ${mod}, сумма цифр которого равна их произведению.` +
          answerTail,
        all,
        (n) => [
          L(`${digits(n).join('+')}=${digitSum(n)}`),
          L(`${digits(n).join('\\cdot ')}=${digitProduct(n)}`),
          L(`${n}:${mod}=${n / mod}`),
        ],
      );
    });
  }
  function sumAfter(r, length) {
    return chooseViable(r, () => {
      const low = 10 ** (length - 1),
        high = 10 ** length - 1,
        w = r(low, high - 10),
        delta = r(2, 9),
        mods = range(8, 2).filter((d) => digitSum(w) % d === 0 && digitSum(w + delta) % d === 0);
      if (!mods.length) return null;
      const mod = choose(r, mods),
        lo = Math.max(low - 1, w - r(10, 80)),
        hi = Math.min(high + 1, w + r(10, 80)),
        all = multiples(lo + 1, hi - 1).filter((n) => digitSum(n) % mod === 0 && digitSum(n + delta) % mod === 0);
      return anyAnswer(
        'sumAfter',
        [lo, hi, delta, mod],
        `Найдите число A больше ${lo}, но меньше ${hi}, такое, что сумма его цифр и сумма цифр числа A + ${delta} обе делятся на ${mod}.` +
          answerTail,
        all,
        (n) => [
          L(`${digits(n).join('+')}=${digitSum(n)}`),
          L(`${n}+${delta}=${n + delta}`),
          L(`${digits(n + delta).join('+')}=${digitSum(n + delta)}`),
          `Обе суммы делятся на ${mod}.`,
        ],
      );
    });
  }
  const digitSelfCache = {};
  function dividesItsDigits(r, length) {
    const low = 10 ** (length - 1),
      high = 10 ** length - 1;
    digitSelfCache[length] ||= multiples(low, high).filter((n) => {
      const ds = digits(n);
      return distinct(ds) && !ds.includes(0) && ds.every((x) => n % x === 0);
    });
    const w = choose(r, digitSelfCache[length]),
      lo = Math.max(low - 1, w - r(10, 200)),
      hi = Math.min(high + 1, w + r(10, 200)),
      all = digitSelfCache[length].filter((n) => lo < n && n < hi);
    return anyAnswer(
      'dividesItsDigits',
      [lo, hi],
      `Найдите натуральное число больше ${lo}, но меньше ${hi}, которое делится на каждую свою цифру, причём все цифры различны и ни одна не равна нулю.` +
        answerTail,
      all,
      (n) => [
        `Цифры ${digits(n).join(', ')} различны и ненулевые. Проверим делимость на каждую.`,
        ...digits(n).map((x) => L(`${n}:${x}=${n / x}`)),
      ],
    );
  }
  function givenRemainders(r) {
    return chooseViable(r, () => {
      const w = num([choose(r, [2, 4, 6, 8]), choose(r, [0, 2, 4, 6, 8]), choose(r, [0, 2, 4, 6, 8])]),
        m = r(3, 8),
        k = r(9, 18),
        rem1 = w % m,
        rem2 = w % k;
      if (!rem1 || !rem2) return null;
      const all = multiples(100, 999).filter(
        (n) => n % m === rem1 && n % k === rem2 && digits(n).every((x) => x % 2 === 0),
      );
      return anyAnswer(
        'givenRemainders',
        [m, k, rem1, rem2],
        `Найдите трёхзначное число, которое при делении на ${m} даёт остаток ${rem1}, при делении на ${k} — остаток ${rem2}, причём все его цифры чётные.` +
          answerTail,
        all,
        (n) => [
          `Цифры ${digits(n).join(', ')} чётные.`,
          L(`${n}=${m}\\cdot ${Math.floor(n / m)}+${rem1}`),
          L(`${n}=${k}\\cdot ${Math.floor(n / k)}+${rem2}`),
        ],
      );
    });
  }
  bind(19, {
    'digits--5554c66c68': deleteDigits,
    'digits--5ec55bc545': reverseDigits,
    'digits--eb874ac8e1': twoNumbers,
    'digits--549fbd001e': cardsSum,
    'properties--496df5d9cf': (r) => monotoneDigits(r, true),
    'properties--5c13720849': absentDigit,
    'properties--a5548f5e0c': digitSquares,
    'properties--84ce62e919': (r) => twoDigits(r, 7),
    'properties--945139fec7': (r) => twoDigits(r, 6),
    'properties--93967eaf17': (r) => adjacentDifference(r, 5),
    'properties--4360bcf1dc': (r) => adjacentDifference(r, 4),
    'properties--7217880f33': (r) => digitProductTask(r, 5, false, false),
    'properties--4d659338e1': (r) => digitProductTask(r, 4, false, false),
    'properties--ed2ccd10f3': (r) => sameDigit(r, true),
    'properties--7699a9686c': (r) => {
      const d = r(2, 99),
        all = multiples(100, 999, d);
      return anyAnswer(
        'maxMultiple',
        [d],
        `Найдите наибольшее трёхзначное натуральное число, которое делится на ${d}.`,
        all,
        (n) => [
          L(`${d}\\cdot ${Math.floor(999 / d)}=${n}\\le999`),
          L(`${d}\\cdot ${Math.floor(999 / d) + 1}=${n + d}>999`),
        ],
        'max',
      );
    },
    'properties--fce34e14dd': (r) => sameDigit(r, false),
    'properties--4a76f85da6': (r) => parityDistinct(r, true),
    'properties--45a5446eb3': (r) => parityDistinct(r, false),
    'properties--001dee3f84': (r) => powerQuotient(r, 4),
    'properties--662ecb62bb': (r) => powerQuotient(r, 4),
    'properties--a7833bb4c7': (r) => powerQuotient(r, 4),
    'properties--09fbc8af98': (r) => parityDistinct(r, true),
    'properties--6a35aa1257': (r) => parityDistinct(r, false),
    'properties--ce5b272141': (r) => parityDistinct(r, true),
    'properties--525830304d': (r) => digitProductTask(r, 5, true, true),
    'properties--b90fb6b351': (r) => digitProductTask(r, 4, true, false),
    'properties--5549be798f': equalRemainder,
    'properties--285ce6edc2': (r) => monotoneDigits(r, false),
    'properties--5810b6403e': sumDivisibility,
    'properties--b4d4ef64ad': sumProduct,
    'properties--4573b6ccc7': (r) => sumAfter(r, 3),
    'properties--5c01a37c3b': (r) => sumAfter(r, 4),
    'properties--16ad3993e9': (r) => dividesItsDigits(r, 3),
    'properties--e5cef7b447': (r) => dividesItsDigits(r, 3),
    'properties--927a388d29': (r) => dividesItsDigits(r, 4),
    'properties--faf3211cd0': givenRemainders,
    'properties--35a8ec4e19': (r) => powerQuotient(r, 3),
  });

  function quiz(r) {
    return chooseViable(r, () => {
      const good = r(3, 9),
        bad = r(4, 15),
        q = r(15, 35),
        right = r(4, q - 3),
        wrong = r(1, q - right),
        score = good * right - bad * wrong;
      if (score <= 0) return null;
      const possibilities = [];
      for (let x = 0; x <= q; x++)
        for (let y = 1; x + y <= q; y++) if (good * x - bad * y === score) possibilities.push([x, y]);
      if (new Set(possibilities.map((a) => a[0])).size !== 1) return null;
      return task(
        'quiz',
        [good, bad, q, score],
        `В викторине ${q} вопросов. За правильный ответ начисляют ${good} очков, за неправильный списывают ${bad}, за пропуск дают 0. Участник набрал ${score} очков и допустил хотя бы одну ошибку. Сколько правильных ответов он дал?`,
        right,
        [
          `Пусть x — число верных ответов, y — число ошибок.`,
          L(`${good}x-${bad}y=${score}`),
          `Целые числа x и y удовлетворяют условиям ${M('x\\ge0, y\\ge1, x+y\\le' + q)}. Из равенства ${M(R`x=\dfrac{${score}+${bad}y}{${good}}`)}.`,
          `Подставляем возможные y от 1 до ${q} и проверяем целочисленность и ограничение на общее число вопросов. Подходит ${possibilities.map(([x, y]) => `x = ${x}, y = ${y}`).join('; ')}.`,
          `Участник дал ${right} верных ответов.`,
        ],
      );
    });
  }
  function roadCircle(r) {
    const Ld = r(6, 18) * 10,
      c = r(Math.floor(Ld * 0.35), Math.floor(Ld * 0.8)),
      d = r(Ld + 1, Ld + c - 1),
      total = 2 * Ld,
      distCD = d - c,
      distDA = total - d;
    return task(
      'roadCircle',
      [Ld, c, distCD, distDA],
      `На кольцевой дороге расположены четыре заправки А, Б, В, Г. Кратчайшие расстояния вдоль кольца: А–Б = ${Ld} км, А–В = ${c} км, В–Г = ${distCD} км, Г–А = ${distDA} км. Найдите кратчайшее расстояние между Б и В в километрах.`,
      Ld - c,
      [
        `Для трёх точек А, В, Г каждая из указанных дуг меньше половины кольца, а сумма двух меньших расстояний больше третьего. Значит, три кратчайшие дуги в сумме составляют длину кольца.`,
        L(`${c}+${distCD}+${distDA}=${total}`),
        `Б находится ровно напротив А, поскольку расстояние А–Б равно половине длины кольца.`,
        L(`${Ld}-${c}=${Ld - c}`),
      ],
    );
  }
  function gradeProducts(ds) {
    const pairs = [];
    for (let mask = 1; mask < 1 << (ds.length - 1); mask++) {
      let blocks = [],
        current = ds[0];
      for (let i = 1; i < ds.length; i++) {
        if (mask & (1 << (i - 1))) {
          blocks.push(current);
          current = ds[i];
        } else current = current * 10 + ds[i];
      }
      blocks.push(current);
      pairs.push([product(blocks), blocks]);
    }
    return pairs;
  }
  let gradeIndex;
  function grades(r) {
    if (!gradeIndex) {
      gradeIndex = new Map();
      for (let i = 0; i < 4 ** 5; i++) {
        const ds = range(5).map((j) => 2 + ((i >> (2 * j)) & 3));
        for (const [p, blocks] of gradeProducts(ds)) {
          if (!gradeIndex.has(p)) gradeIndex.set(p, []);
          gradeIndex.get(p).push({ ds, blocks, mean: Math.floor(sum(ds) / 5 + 0.5) });
        }
      }
    }
    const candidates = [...gradeIndex.keys()].filter(
      (p) => new Set(gradeIndex.get(p).map((x) => x.mean)).size === 1 && p > 1000 && p < 100000,
    );
    const target = choose(r, candidates),
      list = gradeIndex.get(target),
      example = list[0],
      forms = [
        ...new Set(
          list.map((x) =>
            x.blocks
              .slice()
              .sort((a, b) => a - b)
              .join(' · '),
          ),
        ),
      ];
    return task(
      'grades',
      [target],
      `Ученик выписал подряд пять своих отметок (каждая — от 2 до 5) и поставил между некоторыми соседними цифрами знаки умножения. Произведение получившихся чисел равно ${target}. Какую отметку за четверть он получит, если она равна округлённому до целого среднему арифметическому пяти отметок?`,
      example.mean,
      [
        `Разложим ${target} на множители, цифры которых могут быть только 2, 3, 4 и 5, а общее число цифр равно пяти.`,
        `Возможные наборы множителей (с точностью до перестановки): ${forms.join('; ')}.`,
        `Например, ${example.blocks.join(' · ')} = ${target}, то есть отметки ${example.ds.join(', ')}.`,
        L(R`\dfrac{${example.ds.join('+')}}5=${T(sum(example.ds) / 5)}`),
        `Для каждого допустимого набора округлённое среднее одинаково и равно ${example.mean}.`,
      ],
    );
  }
  function friends(r) {
    const a = r(2, 7),
      b = r(2, 7),
      groups = r(2, 6),
      boys = b * groups,
      girls = a * groups;
    return task(
      'friends',
      [boys + girls, a, b],
      `В классе ${boys + girls} учеников. Каждый мальчик дружит ровно с ${a} девочками, а каждая девочка — ровно с ${b} мальчиками. Дружба взаимна. Сколько мальчиков в классе?`,
      boys,
      [
        `Пусть x — число мальчиков. Тогда девочек ${boys + girls}-x. Число пар друзей можно посчитать с обеих сторон.`,
        L(`${a}x=${b}(${boys + girls}-x)`),
        L(`${a + b}x=${b * (boys + girls)}`),
        L(`x=${boys}`),
      ],
    );
  }
  function mystery(r) {
    return chooseViable(r, () => {
      const lo = r(4, 12),
        hi = lo + r(3, 5),
        a = r(lo + 1, hi - 1),
        b = r(lo + 1, hi - 1),
        c = r(lo + 1, hi - 1),
        w = r(12, 80),
        result = w * a + b - c;
      const possible = [];
      for (let k = lo + 1; k < hi; k++) {
        for (let q = lo + 1; q < hi; q++)
          for (let j = lo + 1; j < hi; j++) {
            const v = (result - q + j) / k;
            if (Number.isInteger(v) && v > 0) possible.push(v);
          }
      }
      if (unique(possible).length !== 1) return null;
      return task(
        'mystery',
        [lo, hi, result],
        `Натуральные числа A, B и C больше ${lo} и меньше ${hi}. Загаданное натуральное число умножили на A, прибавили B, вычли C. Получилось ${result}. Какое число загадано?`,
        w,
        [
          `Разность B−C лежит от ${lo + 2 - hi} до ${hi - lo - 2}. Следовательно, произведение A·x лежит между ${result - (hi - lo - 2)} и ${result + (hi - lo - 2)}.`,
          `Проверяем делимость каждого целого числа в этом промежутке на возможные A (${range(hi - lo - 1, lo + 1).join(', ')}). Единственное допустимое положительное значение x — ${w}.`,
        ],
      );
    });
  }
  function mashabear(r) {
    const k = r(2, 5),
      m = r(5, 15),
      cookies = m * (k * k + 1);
    return task(
      'mashaBear',
      [cookies, k],
      `Маша и Медведь одновременно начали и одновременно закончили есть печенье и варенье. Сначала Маша ела варенье, а Медведь — печенье, затем одновременно поменялись. Медведь ест каждый из продуктов в ${k} раз быстрее Маши. Варенья они съели поровну, а печенья всего ${cookies} штук. Сколько печений съел Медведь?`,
      m * k * k,
      [
        `Поскольку варенья они съели поровну, Маша ела варенье в ${k} раз дольше Медведя. Значит, Медведь ел печенье в ${k} раз дольше Маши, а его скорость ещё в ${k} раз больше.`,
        `Отношение количества печений Медведя и Маши ${k * k}:1.`,
        L(`${cookies}:(${k * k}+1)=${m}`),
        L(`${m}\\cdot ${k * k}=${m * k * k}`),
      ],
    );
  }
  function pages(r) {
    return chooseViable(r, () => {
      const w = r(100, 999);
      if (w % 2 !== 0) return null;
      const ds = digits(w),
        valid = digitsPermuted(ds).filter((x) => x > w && x % 2 === 1);
      if (valid.length !== 1) return null;
      const after = valid[0],
        answer = (after - w - 1) / 2;
      return task(
        'lostPages',
        [w],
        `Из книги выпало несколько последовательных листов. Номер последней страницы перед ними — ${w}, а номер первой страницы после них записан этими же цифрами в другом порядке. Сколько листов выпало?`,
        answer,
        [
          `На одной стороне листа нечётная страница, на другой — следующая чётная. После выпавших листов первая страница должна иметь нечётный номер, больший ${w}. Среди перестановок цифр подходит только ${after}.`,
          L(`${after}-${w}-1=${after - w - 1}`),
          L(`${after - w - 1}:2=${answer}`),
        ],
      );
    });
  }
  function exchangeCoins(r) {
    const g1 = r(2, 5),
      g2 = r(2, 5),
      s1 = r(3, 7),
      s2 = Math.floor((s1 * g2) / g1) + r(2, 6),
      k = r(2, 6),
      x = g2 * k,
      y = g1 * k,
      total = x + y,
      change = s2 * y - s1 * x;
    return task(
      'exchangeCoins',
      [g1, g2, s1, s2, total],
      `В обменном пункте за ${g1} золотых монет дают ${s1} серебряных и одну медную, а за ${s2} серебряных — ${g2} золотых и одну медную. У клиента были только серебряные монеты. После всех обменов золотых не оказалось, появилось ${total} медных монет. На сколько уменьшилось число серебряных монет?`,
      change,
      [
        `Пусть x — число обменов золотых на серебряные, y — число обменов серебряных на золотые.`,
        L(`x+y=${total}`),
        L(`${g1}x=${g2}y`),
        L(`x=${x},\\quad y=${y}`),
        L(`${s2}\\cdot ${y}-${s1}\\cdot ${x}=${change}`),
      ],
    );
  }
  function tennis(r) {
    const a = r(5, 42),
      b = 2 * a + 1;
    return task(
      'tennis',
      [a, b],
      `Трое друзей играют в настольный теннис. После каждой партии проигравший уступает место третьему игроку. Первый сыграл ${a} партий, второй — ${b}. Сколько партий сыграл третий?`,
      a + 1,
      [
        `Первый игрок не мог пропустить две партии подряд. Поэтому при ${a} сыгранных партиях могло быть не более ${2 * a + 1} партий всего.`,
        `Второй сыграл ${b}, значит, всего было ровно ${b} партий.`,
        L(`2\\cdot ${b}-${a}-${b}=${a + 1}`),
      ],
    );
  }
  function chips(r) {
    const small = r(5, 15),
      n = r(4, 14),
      end = r(20, 60),
      start = end + (small - 1) * n;
    return task(
      'chips',
      [small, start, end],
      `За один обмен Петя отдаёт ${small} маленьких фишек и получает одну большую. До обменов у него было ${start} фишек, после осталось ${end}. Сколько обменов он совершил?`,
      n,
      [L(`${small}-1=${small - 1}`), L(`${start}-${end}=${start - end}`), L(`${start - end}:${small - 1}=${n}`)],
    );
  }
  function rectangleSplit(r, areaMode) {
    const a = r(2, 10),
      b = r(2, 10),
      c = r(2, 8),
      d = r(2, 8),
      vals = areaMode ? [a * c, b * c, b * d, a * d] : [2 * (a + c), 2 * (b + c), 2 * (b + d), 2 * (a + d)];
    const missing = r(0, 3),
      known = vals.map((v, i) => (i === missing ? '?' : String(v)));
    const w = 440,
      h = 260,
      margin = 30,
      scale = Math.min((w - 2 * margin) / (a + b), (h - 2 * margin) / (c + d)),
      x0 = (w - (a + b) * scale) / 2,
      y0 = (h - (c + d) * scale) / 2,
      x = x0 + a * scale,
      y = y0 + c * scale;
    const positions = [
      [x0 + (a * scale) / 2, y0 + (c * scale) / 2],
      [x + (b * scale) / 2, y0 + (c * scale) / 2],
      [x + (b * scale) / 2, y + (d * scale) / 2],
      [x0 + (a * scale) / 2, y + (d * scale) / 2],
    ];
    const diagram = `<div class="ege-fig"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Прямоугольник разделён на четыре части" viewBox="0 0 ${w} ${h}" data-rect-split="${a},${b},${c},${d}"><g stroke="currentColor" stroke-width="2" fill="none"><rect x="${x0}" y="${y0}" width="${(a + b) * scale}" height="${(c + d) * scale}"/><path d="M${x},${y0} V${y0 + (c + d) * scale} M${x0},${y} H${x0 + (a + b) * scale}"/></g><g fill="currentColor" font-family="Arial" font-size="17" text-anchor="middle">${positions.map(([x, y], i) => `<text x="${x}" y="${y + 5}">${known[i]}</text>`).join('')}</g></svg></div>`;
    const opp = (missing + 2) % 4,
      adj1 = (missing + 1) % 4,
      adj2 = (missing + 3) % 4;
    return task(
      'rectangleSplit',
      [a, b, c, d, missing, areaMode],
      `Прямоугольник разделили двумя прямыми разрезами на четыре прямоугольника. На рисунке указаны ${areaMode ? 'площади' : 'периметры'} трёх частей. Найдите ${areaMode ? 'площадь' : 'периметр'} четвёртой.` +
        diagram,
      vals[missing],
      areaMode
        ? [
            `Площади имеют вид ac, bc, bd, ad. Произведения противоположных частей равны.`,
            L(R`x=${vals[adj1]}\cdot ${vals[adj2]}:${vals[opp]}=${vals[missing]}`),
          ]
        : [
            `Периметры противоположных частей в сумме дают одно и то же число: 2(a+b+c+d).`,
            L(`${vals[adj1]}+${vals[adj2]}-${vals[opp]}=${vals[missing]}`),
          ],
    );
  }
  function ribbon(r) {
    const a = r(2, 20),
      b = r(2, 20);
    return task(
      'ribbon',
      [a, b],
      `На ленте по разные стороны середины отмечены две поперечные полоски. Если разрезать её по красной полоске, одна часть будет длиннее другой на ${a} см, если по синей — на ${b} см. Найдите расстояние между полосками в сантиметрах.`,
      (a + b) / 2,
      [
        `Если полоска смещена от середины на x, то одна часть длиннее другой на 2x.`,
        L(`${a}:2=${T(a / 2)}`),
        L(`${b}:2=${T(b / 2)}`),
        L(`${T(a / 2)}+${T(b / 2)}=${T((a + b) / 2)}`),
      ],
    );
  }
  function vases(r) {
    const a = r(4, 15),
      b = r(4, 15),
      c = r(4, 15),
      total = a + b + c,
      left = a + b,
      right = b + c;
    return task(
      'vases',
      [total, left, right],
      `В трёх вазах — зелёной, фиолетовой и красной — всего ${total} роз. Слева от красной вазы ${left} роз, справа от зелёной ${right}. Сколько роз в фиолетовой вазе?`,
      b,
      [
        `Так как ${left}+${right}>${total}, две подсчитанные группы пересекаются. Значит, зелёная ваза слева, красная справа, фиолетовая между ними. Розы из средней вазы учли дважды.`,
        L(`${left}+${right}-${total}=${b}`),
      ],
    );
  }
  function mushrooms(r) {
    const Rr = r(6, 18),
      G = r(8, 21),
      total = Rr + G;
    return task(
      'mushrooms',
      [total, G + 1, Rr + 1],
      `В корзине ${total} грибов: рыжики и грузди. Среди любых ${G + 1} грибов есть хотя бы один рыжик, а среди любых ${Rr + 1} грибов есть хотя бы один груздь. Сколько груздей в корзине?`,
      G,
      [
        `Груздей не больше ${G}, иначе можно было бы выбрать ${G + 1} грибов без рыжиков. Рыжиков не больше ${Rr}, по второй части условия.`,
        L(`${G}+${Rr}=${total}`),
        `Всего грибов ровно столько, сколько составляет сумма верхних границ. Значит, груздей ${G}.`,
      ],
    );
  }
  function weeds(r) {
    const k = r(4, 30),
      a = 2 * k,
      b = 3 * k,
      total = (6 * k) / 5;
    return task(
      'weeds',
      [total, b],
      `Две ученицы вместе пропалывают грядку за ${fmt(total)} минуты, а одна Уля — за ${b} минут. За сколько минут пропалывает эту грядку одна Юля?`,
      a,
      [L(R`\dfrac1{${T(total)}}-\dfrac1{${b}}=\dfrac1{${a}}`), L(R`1:\dfrac1{${a}}=${a}`)],
    );
  }
  function bottle(r) {
    const p = r(15, 50),
      b = r(5, 15),
      q = choose(r, [1.5, 2.5, 3.5]);
    return task(
      'kvass',
      [b + p, b + 2 * p, q],
      `Бутылка кваса объёмом один литр стоит ${b + p} руб., объёмом два литра — ${b + 2 * p} руб. Цена складывается из стоимости самой бутылки и кваса, причём цена пустой бутылки одинакова для всех объёмов. Сколько рублей стоит полная бутылка объёмом ${fmt(q)} л?`,
      b + q * p,
      [
        L(`${b + 2 * p}-${b + p}=${p}`),
        `Один литр кваса стоит ${p} руб.`,
        L(`${b + p}-${p}=${b}`),
        L(`${b}+${T(q)}\\cdot ${p}=${T(b + q * p)}`),
      ],
    );
  }
  function rowsTable(r) {
    const n = r(5, 16),
      low = n + r(3, 8),
      rows = range(n).map(() => {
        const a = r(1, low - 4),
          b = r(1, low - a - 2);
        return [a, b, low + r(0, 1) - a - b];
      }),
      cols = range(3).map((i) => sum(rows.map((row) => row[i]))),
      total = sum(cols),
      max = low + 1;
    return task(
      'rowsTable',
      [cols, low, max],
      `В таблице три столбца. В каждую клетку вписали натуральное число. Суммы по столбцам равны ${cols.join(', ')}. Сумма чисел в каждой строке больше ${low - 1}, но меньше ${max + 1}. Сколько строк в таблице?`,
      n,
      [
        L(`${cols.join('+')}=${total}`),
        `В каждой строке сумма ${low} или ${max}. Если строк x, то ${M(`${low}x\\le${total}\\le${max}x`)}.`,
        L(R`\dfrac{${total}}{${max}}\le x\le\dfrac{${total}}{${low}}`),
        `Единственное целое число в этом промежутке — ${n}.`,
      ],
    );
  }
  function snail(r) {
    const up = r(3, 9),
      down = r(1, up - 1),
      n = r(4, 13),
      h = up + (n - 1) * (up - down) - r(0, up - down - 1);
    return task(
      'snail',
      [up, down, h],
      `Улитка за день поднимается по дереву на ${up} м, за ночь спускается на ${down} м. Высота дерева ${h} м. За сколько дней она достигнет вершины, начиная от основания?`,
      n,
      [
        `За полный день и ночь улитка поднимается на ${up - down} м. В последний день она уже не сползает.`,
        L(`${n - 2}\\cdot ${up - down}+${up}=${(n - 2) * (up - down) + up}<${h}`),
        L(`${n - 1}\\cdot ${up - down}+${up}=${(n - 1) * (up - down) + up}\\ge${h}`),
        `Вершина достигается на ${n}-й день.`,
      ],
    );
  }
  function tenants(r) {
    const l = r(5, 10),
      overlap = r(3, 7),
      rr = r(5, 10),
      n = l + overlap + rr,
      o = r(overlap, 3 * overlap),
      left = l + o,
      right = 3 * rr + o;
    return task(
      'tenants',
      [n, l + overlap, l + 1, left, right],
      `В доме ${n} квартир, пронумерованных от 1 до ${n}. В каждой проживает от одного до трёх человек. В квартирах от 1 до ${l + overlap} проживают ${left} человек, в квартирах от ${l + 1} до ${n} — ${right}. Сколько всего жильцов в доме?`,
      l + o + 3 * rr,
      [
        `Два диапазона пересекаются по ${overlap} квартирам. Обозначим число жильцов в них через x.`,
        `В первых ${l} квартирах не менее ${l} человек, значит x ≤ ${left}−${l} = ${o}.`,
        `В последних ${rr} квартирах не больше ${3 * rr} человек, значит x ≥ ${right}−${3 * rr} = ${o}.`,
        `Таким образом, x = ${o}.`,
        L(`${left}+${right}-${o}=${l + o + 3 * rr}`),
      ],
    );
  }
  function houseFactors(r) {
    const [a, b, c] = shuffle(r, [2, 3, 5, 7, 11, 13, 17, 19])
        .slice(0, 3)
        .sort((a, b) => a - b),
      total = a * b * c;
    return task(
      'houseFactors',
      [total],
      `Число этажей в доме больше числа квартир на каждом этаже одного подъезда, а это число больше числа подъездов. Подъездов больше одного. Всего в доме ${total} квартир. Сколько подъездов в доме?`,
      a,
      [
        L(`${total}=${a}\\cdot ${b}\\cdot ${c}`),
        `Это три различных простых множителя. Так как все три искомых количества — целые числа больше единицы, они равны этим множителям.`,
        `Подъездов меньше всего, значит ${a}.`,
      ],
    );
  }
  function bilateral(r) {
    const a = r(5, 11) * 2,
      b = r(4, 9) * 2,
      d1 = 2 * r(1, 2),
      d2 = 2 * r(2, Math.min(4, b / 2 - 1));
    return task(
      'bilateral',
      [a, b, d1, d2],
      `В группе из ${a + b} стран ${a} стран заключили ровно по ${d1} двусторонних договоров, остальные — по ${d2}. Сколько всего договоров заключено?`,
      (a * d1 + b * d2) / 2,
      [
        L(`${a}\\cdot ${d1}+${b}\\cdot ${d2}=${a * d1 + b * d2}`),
        `Каждый договор посчитан дважды.`,
        L(`${a * d1 + b * d2}:2=${(a * d1 + b * d2) / 2}`),
      ],
    );
  }
  function middleAngle(r) {
    const k = r(2, 42),
      values = range(359, 1).filter((a) => a < 360 - (k + 1) * a && 360 - (k + 1) * a < k * a),
      n = values.length;
    return task(
      'middleAngle',
      [k],
      `Три луча из одной точки разделяют полный угол на три различные величины, выраженные целыми числами градусов. Наибольшая из них в ${k} раз больше наименьшей. Сколько различных значений может принимать средняя величина?`,
      n,
      [
        `Пусть наименьший угол x. Наибольший — ${k}x, средний — 360−${k + 1}x.`,
        L(`x<360-${k + 1}x<${k}x`),
        L(R`\dfrac{360}{${2 * k + 1}}<x<\dfrac{360}{${k + 2}}`),
        `Подходят целые x от ${values[0]} до ${values.at(-1)} включительно; при разных x средние углы различны.`,
        L(`${values.at(-1)}-${values[0]}+1=${n}`),
      ],
    );
  }
  function cellPairs(r) {
    const n = r(4, 8),
      m = r(4, 8),
      cells = range(n * m).map(() => r(0, 1));
    let bb = 0,
      mixed = 0,
      ww = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const here = i * m + j;
        for (const next of [i + 1 < n ? here + m : -1, j + 1 < m ? here + 1 : -1])
          if (next !== -1) {
            if (cells[here] !== cells[next]) mixed++;
            else if (cells[here]) bb++;
            else ww++;
          }
      }
    const total = n * (m - 1) + m * (n - 1);
    return task(
      'cellPairs',
      [n, m, bb, mixed, cells],
      `Клетки прямоугольной таблицы ${n} × ${m} раскрасили в чёрный и белый цвета. Получилось ${mixed} пар соседних клеток разного цвета и ${bb} пар соседних чёрных клеток. Соседними считаются клетки с общей стороной. Сколько пар соседних белых клеток?`,
      ww,
      [
        L(`${n}\\cdot(${m}-1)=${n * (m - 1)}`),
        `Это количество горизонтальных пар.`,
        L(`${m}\\cdot(${n}-1)=${m * (n - 1)}`),
        `Это количество вертикальных пар.`,
        L(`${total}-${mixed}-${bb}=${ww}`),
      ],
    );
  }
  function floorEntrance(r, kind) {
    const f = r(4, 12),
      a = r(2, 6);
    if (kind === 'entrance') {
      const e = r(2, 12),
        n = (e - 1) * f * a + r(1, f * a);
      return task(
        'entrance',
        [f, a, n],
        `В доме ${f} этажей и несколько одинаковых подъездов. На каждом этаже каждого подъезда ${a} квартир. В каком подъезде находится квартира № ${n}?`,
        e,
        [
          L(`${f}\\cdot ${a}=${f * a}`),
          `В каждом подъезде ${f * a} квартир. Квартира № ${n} относится к диапазону от ${(e - 1) * f * a + 1} до ${e * f * a}.`,
          `Это подъезд ${e}.`,
        ],
      );
    }
    if (kind === 'floor') {
      const k = r(2, f),
        n = (k - 1) * a + r(1, a);
      return task(
        'floor',
        [a, n],
        `В доме один подъезд, на каждом этаже ${a} квартир, нумерация начинается с единицы. На каком этаже квартира № ${n}?`,
        k,
        [
          `По ${a} квартир на этаже.`,
          L(`${n}:${a}`),
          `Число ${n} находится в диапазоне от ${(k - 1) * a + 1} до ${k * a}, это этаж ${k}.`,
        ],
      );
    }
    const e = r(a + 4, a + 15),
      k = r(1, f),
      n = (e - 1) * f * a + (k - 1) * a + r(1, a);
    const possible = range(Math.ceil(n / ((e - 1) * f)) + 1, 1).filter((x) => (e - 1) * f * x < n && n <= e * f * x);
    if (possible.length !== 1) throw Error('Неединственное число квартир');
    return task(
      'floorUnknown',
      [f, e, n],
      `Дом ${f}-этажный, во всех подъездах одинаковое число квартир на этаже. Известно, что квартира № ${n} находится в подъезде ${e}. На каком этаже она находится?`,
      k,
      [
        `Пусть на одном этаже x квартир. Тогда ${M(`${e - 1}\\cdot ${f}x<${n}\\le${e}\\cdot ${f}x`)}.`,
        `Из этого промежутка единственное целое x = ${a}.`,
        L(`${n}-${(e - 1) * f * a}=${n - (e - 1) * f * a}`),
        `Это номер квартиры внутри подъезда. Делим на ${a} с округлением вверх, получаем этаж ${k}.`,
      ],
    );
  }
  function wires(r) {
    const n = r(4, 10) * 2,
      d = 2 * r(1, Math.min(4, n / 2 - 1));
    return task(
      'wires',
      [n, d],
      `${n} столбов соединены проводами так, что от каждого отходит ровно ${d} проводов к другим столбам. Сколько всего проводов?`,
      (n * d) / 2,
      [
        L(`${n}\\cdot ${d}=${n * d}`),
        `Каждый провод соединяет два столба и учтён дважды.`,
        L(`${n * d}:2=${(n * d) / 2}`),
      ],
    );
  }
  function jumps(r) {
    const n = r(4, 30);
    return task(
      'jumps',
      [n],
      `Кузнечик начинает в начале координат и за каждый прыжок перемещается на единицу вдоль координатной прямой в любую сторону. Сколько различных точек достижимы ровно за ${n} прыжков?`,
      n + 1,
      [
        `Если k прыжков сделано вправо, то ${n}−k сделано влево. Координата равна 2k−${n}.`,
        `При k от 0 до ${n} получаются разные координаты от −${n} до ${n} с шагом 2.`,
        L(`${n}+1=${n + 1}`),
      ],
    );
  }
  function stick(r) {
    const a = r(4, 16),
      b = r(3, 15),
      c = r(3, 15);
    return task(
      'stick',
      [a, b, c],
      `На палке отмечены непересекающиеся красные, жёлтые и зелёные линии распила. Если распилить только по красным, получится ${a} кусков, только по жёлтым — ${b}, только по зелёным — ${c}. Сколько кусков получится, если распилить по всем линиям?`,
      a + b + c - 2,
      [
        `Число распилов на один меньше числа кусков.`,
        L(`(${a}-1)+(${b}-1)+(${c}-1)=${a + b + c - 3}`),
        L(`${a + b + c - 3}+1=${a + b + c - 2}`),
      ],
    );
  }
  function globe(r) {
    const p = r(4, 25),
      m = r(4, 25);
    return task(
      'globe',
      [p, m],
      `На глобусе провели ${p} различных параллелей и ${m} различных меридианов. Параллель — окружность, меридиан — полуокружность между полюсами. На сколько частей линии разделили поверхность глобуса?`,
      (p + 1) * m,
      [
        `Параллели делят сферу на ${p + 1} поясов, включая области у полюсов. Каждый из них меридианы делят на ${m} частей.`,
        L(`(${p}+1)\\cdot ${m}=${(p + 1) * m}`),
      ],
    );
  }
  bind(21, {
    'logic--aa651431a0': quiz,
    'logic--4d11fc610c': roadCircle,
    'logic--ae72f4104d': grades,
    'logic--474a012095': friends,
    'logic--2d6f5deb0b': mystery,
    'logic--097f0c93d3': mashabear,
    'logic--692a442f33': pages,
    'logic--45ca2bc28a': exchangeCoins,
    'logic--91d9938902': tennis,
    'logic--d7a1bab531': chips,
    'logic--412658a59b': (r) => rectangleSplit(r, false),
    'logic--aa00fb1db8': (r) => rectangleSplit(r, true),
    'logic--879a201758': ribbon,
    'logic--0de6102e6e': vases,
    'logic--b21454cb32': mushrooms,
    'logic--afc9c4ab65': weeds,
    'logic--8c8e849824': bottle,
    'logic--c4b8a42a40': rowsTable,
    'logic--f74bc3561a': snail,
    'logic--791064f225': tenants,
    'logic--d0af4a5164': houseFactors,
    'count--94605618db': bilateral,
    'count--f3107dba4e': middleAngle,
    'count--fd7cd9abfc': cellPairs,
    'count--df4fb345d9': (r) => floorEntrance(r, 'entrance'),
    'count--bc5d495dd6': wires,
    'count--43c6146d98': jumps,
    'count--cce0cdb1bd': stick,
    'count--a9cdab2134': globe,
    'count--b0a19f946b': (r) => floorEntrance(r, 'floor'),
    'count--8a6cf7ef22': (r) => floorEntrance(r, 'unknown'),
  });
})();
