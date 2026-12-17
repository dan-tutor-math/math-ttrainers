// Проверка живого поля доски работает с сохранённым условием даже без ИИ.
// В карточке не нужен учительский ключ. Вместо подстановки пробных чисел
// сравниваем сокращённую дробь и точные степени всех букв.
(() => {
  'use strict';
  function reduce(n, d, powers = {}) {
    if (!d || n.toString().length > 96 || d.toString().length > 96) throw Error();
    if (d < 0n) { n = -n; d = -d; }
    let a = n < 0n ? -n : n, b = d;
    while (b) [a, b] = [b, a % b];
    return {n:n/a, d:d/a, powers};
  }

  function multiply(a, b, divide) {
    // Деление на переменную изменило бы область определения.
    if (divide && Object.keys(b.powers).length) throw Error();
    const powers = {...a.powers};
    for (const [letter, exponent] of Object.entries(b.powers)) {
      powers[letter] = (powers[letter] || 0) + exponent;
      if (powers[letter] > 100) throw Error();
    }
    return divide ? reduce(a.n*b.d, a.d*b.n, powers) : reduce(a.n*b.n, a.d*b.d, powers);
  }

  function canonical(value) {
    if (typeof value !== 'string' || value.length > 256 || !value.trim()) return null;
    const source = value.trim()
      .replace(/^(?:\$\$([\s\S]+)\$\$|\$([^$]+)\$|\\\(([\s\S]+)\\\)|\\\[([\s\S]+)\\\])$/, (_,a,b,c,d)=>a||b||c||d)
      .replace(/\\(?:left|right)(?=\s*[()])/g, '')
      .replace(/[−–—]/g, '-').replace(/[·⋅×]/g, '*').replace(/[,]/g, '.')
      .replace(/х/g, 'x').replace(/у/g, 'y').replace(/а/g, 'a').replace(/с/g, 'c')
      .replace(/\\(?:cdot|times)\b/g, '*')
      .replace(/\\d?frac\{([+-]?\d+)\}\{(\d+)\}/g, '($1/$2)')
      .replace(/\^\{(\d+)\}/g, '^$1')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, digits => '^'+[...digits].map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join(''));
    let pos = 0;
    function peek() {
      while (/\s/.test(source[pos] || '')) pos++;
      return source[pos] || '';
    }
    function atom(depth) {
      if (depth > 8) throw Error();
      const sign = peek();
      if (sign === '-' || sign === '+') pos++;
      const ch = peek();
      let term;
      if (ch === '(') {
        pos++;
        term = product(depth+1);
        if (peek() !== ')') throw Error();
        pos++;
      } else if (/[a-z]/.test(ch)) {
        pos++;
        term = reduce(1n, 1n, {[ch]:1});
      } else {
        const match = /^(\d+)(?:\.(\d+))?/.exec(source.slice(pos));
        if (!match || match[0].length > 24) throw Error();
        pos += match[0].length;
        const decimal = match[2] || '';
        term = reduce(BigInt(match[1]+decimal), 10n ** BigInt(decimal.length));
      }
      if (peek() === '^') {
        pos++;
        peek();
        const match = /^\d{1,3}/.exec(source.slice(pos));
        const power = Number(match?.[0]);
        if (!match || power > 100 || (!term.n && !power)) throw Error();
        pos += match[0].length;
        // Не даём вложенным скобкам раздувать числа до сокращения.
        const powers = {};
        for (const [letter, exponent] of Object.entries(term.powers)) {
          if (power*exponent > 100) throw Error();
          if (power) powers[letter] = power*exponent;
        }
        term = reduce(term.n ** BigInt(power), term.d ** BigInt(power), powers);
      }
      if (sign === '-') term.n = -term.n;
      return term;
    }
    function product(depth) {
      let result = atom(depth);
      while (true) {
        const op = peek();
        if (op === '*' || op === '/') pos++;
        else if (!/[a-z(]/.test(op)) return result;
        result = multiply(result, atom(depth), op === '/');
      }
    }
    try {
      const {n, d, powers} = product(0);
      if (peek()) return null;
      if (!n) return '0';
      const letters = Object.keys(powers).sort().map(v => v+(powers[v] === 1 ? '' : '^'+powers[v])).join('');
      const coefficient = d !== 1n ? n+'/'+d :
        letters && n === 1n ? '' : letters && n === -1n ? '-' : String(n);
      return coefficient + letters;
    } catch { return null; }
  }

  function check(condition, value) {
    const expected = canonical(condition), actual = canonical(value);
    return expected === null || actual === null ? null : expected === actual;
  }
  window.MathhMonomial = {canonical, check};
})();
