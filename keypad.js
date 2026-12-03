/* На всех тренажёрах ввод и проверка адресованы тому полю, которое открыл ученик. */
(function () {
  function check(input) {
    // Обычный Enter уже знает, проверять ли ответ или перейти к следующей клетке.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
  }

  function press(input, key) {
    if (key !== 'нет корней') return false;
    input.setRangeText('нет корней', 0, input.value.length, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  BoardAnswerPad.install(input => {
    // В работе за встроенное поле и его клавиатуру отвечает сама работа.
    if (input.classList.contains('wl-c')) return null;
    const layout = TrainerAnswerLayout.forField(input);
    if (!layout || layout === 'text') return null;
    const extras = [];
    if (layout.minus) extras.push('-');
    if (layout.decimal) extras.push(',');
    extras.push(...layout.extras);
    const extendedMath = location.pathname.endsWith('/oge_part2.html') && input.matches('.answer-input');
    return { extras, extendedMath, checkLabel: 'Ввод', onCheck: check, onPress: press };
  });
})();
