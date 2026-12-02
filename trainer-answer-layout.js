// Формат относится к полю: у двух ответов одного задания могут быть разные клавиши.
// Сам ответ в разметку не попадает, и знак числа не подсказывается раскладкой.
(function () {
  'use strict';
  const page = location.pathname.split('/').pop().replace(/(?:_embed)?\.html$/, '');
  // У математических экзаменов адрес начинается с oge/ege, у других предметов
  // первым стоит код предмета (например, rus_oge). Вложенные столбики имеют тот же формат.
  const mathTrainer = /^(?:oge(?:[0-9]|_)|ege_(?:base|prof)$)/.test(page) || [
    'addition', 'subtraction', 'multiplication', 'division', 'fraction_multiply', 'fraction_divide',
    'gcd', 'lcm', 'linear', 'quadratic', 'powers', 'percent', 'logarithms', 'trig_equations', 'neg_pos', 'sostav',
  ].includes(page);
  const space = { k: ' ', label: 'Пробел' };
  const expression = ['/', '√', 'π', '+', '(', ')'];
  const interval = [';', '(', ')', '[', ']', '∞', '∪', '/', '+', '√'];

  function layout(decimal, minus, extras = []) {
    // В списке кратных запятая уже есть среди extras и сразу вставляет пробел.
    const commaKey = decimal || (mathTrainer && !extras.some(key => key.label === ','));
    return { decimal: commaKey, minus: minus || mathTrainer, extras };
  }
  const formats = {
    text: 'text',
    digits: layout(false, false),
    digitList: layout(false, false, [{ k: ', ', label: ',' }]),
    integer: layout(false, true),
    unsigned: layout(true, false),
    plain: layout(true, true),
    sign: layout(false, true, ['+']),
    coefficient: layout(false, true, ['x']),
    fraction: layout(false, false, ['/', space]),
    positiveNumber: layout(true, false, ['/', space]),
    ratio: layout(true, true, ['/']),
    roots: layout(true, true, [';', { k: 'нет корней', label: 'нет корней' }]),
    num: layout(true, true, expression),
    nums: layout(true, true, [';', ...expression]),
    pairs: layout(true, true, [';', ...expression]),
    set: layout(true, true, interval),
    setLog: layout(true, true, [...interval, { k: 'log_', label: 'log' }]),
    setParam: layout(true, true, [';', 'a', '<', '>', '≤', '≥', '=', '/', '√', '(', ')']),
  };

  function examFormat(field) {
    if (field.type === 'word' || field.type === 'term') return 'text';
    if (field.seq) return 'digits';
    // Английский и обществознание хранят отдельный номер варианта как plain.
    if (field.type === 'plain' && /^(soc_|eng_)/.test(page)) return 'digits';
    if (field.type === 'set') {
      const value = String(field.value);
      const parameter = value.replace(/log|lg|ln/g, '').match(/[a-zа-я]/i);
      if (parameter) return 'parameter-' + parameter[0];
      if (/log|lg|ln/.test(value)) return 'setLog';
    }
    return Object.hasOwn(formats, field.type) ? field.type : 'plain';
  }

  function quickFormat(input) {
    switch (input.dataset.answerFormat) {
      case 'frac': return 'fraction';
      case 'nums': return 'roots';
    }
    if (page === 'linear') return 'integer';
    if (page === 'division' && input.dataset.fid === 'main') return 'unsigned';
    return 'digits';
  }

  function stepFormat(input) {
    switch (page) {
      case 'gcd':
      case 'lcm':
        // На первом уровне числа вводят по одному, дальше поле принимает список.
        return input.classList.contains('solo') && input.placeholder.includes(',') ? 'digitList' : 'digits';
      case 'linear':
        return input.id === 'inK' || (input.id === 'brAns' && input.placeholder.includes('x'))
          ? 'coefficient' : 'integer';
      case 'quadratic':
        if (input.id === 'ansK' || input.id === 'ansP') return 'coefficient';
        if (input.id === 'ansQ') return 'digits'; // Знак выбирается кнопками рядом.
        return 'plain';
      default:
        return 'digits';
    }
  }

  function forField(input) {
    if (!input || input.disabled || input.readOnly) return null;
    if (input.matches('textarea.proof-draft, textarea.essay')) return 'text';
    if (!input.matches('input[type="text"], input:not([type])')) return null;
    if (input.matches('.qa-input')) return formats[quickFormat(input)];

    const format = input.dataset.answerFormat;
    if (format && /^parameter-[a-zа-я]$/i.test(format)) {
      const keys = formats.setParam.extras.map(key => key === 'a' ? format.slice(-1) : key);
      return layout(true, true, keys);
    }
    if (format && Object.hasOwn(formats, format)) return formats[format];
    if (input.matches('.answer-input')) {
      if (page === 'logarithms' || page === 'trig_equations') return formats.ratio;
      if (page === 'oge15_18' || page === 'oge1_5') return formats.unsigned;
      return formats.plain;
    }
    if (input.matches('.mixed-box, #stepInput, #inputRow #ans, #customTop, #customBottom, #customDividend, #customDivisor')) return formats.digits;
    if (input.matches('#finalInput') && page === 'oge10') return formats.unsigned;
    if (input.matches('.num, .inl, .inline-input, .frac-cell')) return formats[stepFormat(input)];
    if (page === 'sostav' && input.classList.contains('ans')) return formats.digits;
    return null;
  }

  window.TrainerAnswerLayout = { forField, examFormat };
})();
