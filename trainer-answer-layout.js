// Формат относится к полю: у двух ответов одного задания могут быть разные клавиши.
// Сам ответ в разметку не попадает, и знак числа не подсказывается раскладкой.
(function () {
  'use strict';
  const page = location.pathname.split('/').pop().replace(/(?:_embed)?\.html$/, '');
  // У математических экзаменов адрес начинается с oge/ege, у других предметов
  // первым стоит код предмета (например, rus_oge). Вложенные столбики имеют тот же формат.
  const isMathPage = source => /^(?:oge(?:[0-9]|_)|ege_(?:base|prof)$)/.test(source) || [
    'addition', 'subtraction', 'multiplication', 'division', 'fraction_multiply', 'fraction_divide',
    'gcd', 'lcm', 'linear', 'quadratic', 'powers', 'percent', 'logarithms', 'trig_equations', 'neg_pos', 'sostav',
  ].includes(source);
  const mathTrainer = isMathPage(page);
  const space = { k: ' ', label: 'Пробел' };
  const expression = ['/', '√', 'π', '+', '(', ')'];
  const interval = [';', '(', ')', '[', ']', '∞', '∪', '/', '+', '√'];

  function layout(decimal, minus, extras = []) {
    return { decimal, minus, extras };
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
  // У простых тренажёров модель проверки одна (число), а клавиши разные.
  const savedFormats = {
    addition: 'digits', subtraction: 'digits', multiplication: 'digits', division: 'digits',
    gcd: 'digits', lcm: 'digits', linear: 'integer', quadratic: 'roots',
    fraction_multiply: 'fraction', fraction_divide: 'fraction',
    logarithms: 'ratio', trig_equations: 'ratio',
    oge1_5: 'unsigned', oge6: 'plain', oge7: 'plain', oge8: 'plain', oge10: 'unsigned',
    oge11: 'plain', oge12: 'plain', oge14: 'plain', oge15_18: 'unsigned',
  };

  function examFormat(field, source = page) {
    if (field.type === 'word' || field.type === 'term') return 'text';
    if (field.seq) return 'digits';
    // Английский и обществознание хранят отдельный номер варианта как plain.
    if (field.type === 'plain' && /^(soc_|eng_)/.test(source)) return 'digits';
    if (field.type === 'set') {
      const value = String(field.value);
      const parameter = value.replace(/log|lg|ln/g, '').match(/[a-zа-я]/i);
      if (parameter) return 'parameter-' + parameter[0];
      if (/log|lg|ln/.test(value)) return 'setLog';
    }
    return Object.hasOwn(formats, field.type) ? field.type : 'plain';
  }

  function forFormat(format, math = mathTrainer) {
    let keys = Object.hasOwn(formats, format) ? formats[format] : null;
    if (format && /^parameter-[a-zа-я]$/i.test(format)) {
      keys = layout(true, true, formats.setParam.extras.map(key => key === 'a' ? format.slice(-1) : key));
    }
    if (!math || !keys || keys === 'text') return keys;
    // В списке кратных запятая уже есть и сразу вставляет пробел.
    return { ...keys, minus: true, decimal: keys.decimal || !keys.extras.some(key => key.label === ',') };
  }

  // У сохранённого блока есть тип поля и источник, даже когда тренажёр не открыт.
  function forSavedField(field, source, savedFormat, liveKeys) {
    const math = isMathPage(source) || (!source && ['num', 'nums', 'set', 'pairs'].includes(field.type));
    if (field.seq || field.type === 'yesno' || (field.type === 'plain' && /^(soc_|eng_)/.test(source))) {
      return forFormat('digits', math);
    }
    return liveKeys || forFormat(savedFormat || savedFormats[source] || examFormat(field, source), math);
  }

  function padOptions(keys, onCheck, extendedMath) {
    if (!keys || keys === 'text') return null;
    const extras = [];
    if (keys.minus) extras.push('-');
    if (keys.decimal) extras.push(',');
    extras.push(...keys.extras);
    return {
      extras, extendedMath, onCheck, checkLabel: 'Ввод',
      onPress(input, key) {
        if (key !== 'нет корней') return false;
        input.setRangeText(key, 0, input.value.length, 'end');
        input.dispatchEvent(new input.ownerDocument.defaultView.Event('input', { bubbles: true }));
        return true;
      }
    };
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
    if (input.matches('.qa-input')) return forFormat(quickFormat(input));

    const keys = forFormat(input.dataset.answerFormat);
    if (keys) return keys;
    if (input.matches('.answer-input')) {
      if (page === 'logarithms' || page === 'trig_equations') return forFormat('ratio');
      if (page === 'oge15_18' || page === 'oge1_5') return forFormat('unsigned');
      return forFormat('plain');
    }
    if (input.matches('.mixed-box, #stepInput, #inputRow #ans, #customTop, #customBottom, #customDividend, #customDivisor')) return forFormat('digits');
    if (input.matches('#finalInput') && page === 'oge10') return forFormat('unsigned');
    if (input.matches('.num, .inl, .inline-input, .frac-cell')) return forFormat(stepFormat(input));
    if (page === 'sostav' && input.classList.contains('ans')) return forFormat('digits');
    return null;
  }

  window.TrainerAnswerLayout = { forField, examFormat, forSavedField, padOptions };
})();
