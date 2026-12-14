/* Панель ответа привязана к выбранному полю. На доске доступны цифры,
   в тренажёрах дополнительные клавиши определяются самим полем. */
(function () {
  if (window.BoardAnswerPad) return;

  const attached = new WeakMap();
  const originalModes = new WeakMap();
  const listening = new WeakSet();
  const touch = () => navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches;
  const brackets = ['(', ')', '[', ']'];
  const setSymbols = ['∞', '+∞', '-∞', '∪', '∩'];
  const mathSymbols = ['√', '/', '±', '+', ';', 'π', ...brackets, ...setSymbols];

  let resolveField = null, pad = null, grid = null, target = null, options = null;
  let nativeField = null, nativeSelection = null, deviceLabel = null, nextFieldId = 0;
  let submitKey = null;
  let slotBar, shownEditor = null, shownValue = null, shownSelection = '';
  let raf = 0, signature = '';
  let expanded = false, extraCount = 0;

  let compactSizing = '';
  let revealUntil = 0;
  function viewportChanged() {
    // При повороте заново раскладываются также условие и рабочая колонка.
    // Короткое окно покрывает их переход и сохраняет обычную прокрутку страницы.
    if (target && touch()) revealUntil = performance.now() + 450;
  }
  // Если ученик листает сам, больше не возвращаем его к полю.
  function stopReveal() { revealUntil = 0; }
  window.addEventListener('touchmove', stopReveal, {passive:true});
  window.addEventListener('wheel', stopReveal, {passive:true});
  window.addEventListener('resize', viewportChanged);
  window.visualViewport?.addEventListener('resize', viewportChanged);

  const CSS = `
    #bdAnsPad{position:fixed;z-index:2147483640;display:none;box-sizing:border-box;padding:8px;
      border-radius:16px;max-width:calc(100vw - 12px);overflow:auto;overscroll-behavior:contain;
      --pad-surface:var(--bg,#f9f9fb);--pad-ink:color-mix(in srgb,var(--mathh-accent-text,var(--ink,#28518a)) 76%,var(--pencil,#222));
      background:var(--pad-surface);border:1px solid color-mix(in srgb,var(--pad-surface) 78%,var(--pad-ink));
      box-shadow:0 10px 32px rgba(0,0,0,.18);
      font-family:var(--font-ui,system-ui);user-select:none;-webkit-user-select:none;touch-action:manipulation;}
    #bdAnsPad.open{display:block;}
    #bdAnsPad .bap-grid{display:grid;grid-template-columns:repeat(var(--pad-cols,3),minmax(0,48px));gap:4px;}
    #bdAnsPad .bap-key-row{display:grid;grid-column:1/-1;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:inherit;}
    #bdAnsPad [data-k]{box-sizing:border-box;height:40px;min-width:0;width:100%;border:0;border-radius:9px;padding:0 3px;margin:0;
      cursor:pointer;-webkit-tap-highlight-color:transparent;background:color-mix(in srgb,var(--pad-surface) 93%,var(--pad-ink));color:var(--pad-ink);
      font:inherit;font-size:18px;line-height:1.1;}
    #bdAnsPad [data-k]:active{background:color-mix(in srgb,var(--pad-surface) 84%,var(--pad-ink));}
    #bdAnsPad .bap-extra{font-weight:600;}
    #bdAnsPad .bap-actions{display:contents;}
    #bdAnsPad .bap-long{font-size:14px;}
    #bdAnsPad .bap-set{font-family:"STIX Two Math","Cambria Math",serif;font-size:23px;}
    #bdAnsPad .aux{color:var(--muted-3,var(--pad-ink));font-size:16px;}
    #bdAnsPad .bap-device{display:grid;place-items:center;text-align:center;font-size:13px;font-weight:500;}
    #bdAnsPad .bap-mode{font-size:14px;font-weight:600;}
    #bdAnsPad .bap-slots{display:flex;align-items:center;gap:2px;box-sizing:border-box;contain:inline-size;
      white-space:pre;overflow-x:auto;overscroll-behavior-x:contain;color:var(--pad-ink);padding:3px 1px 5px;
      font:600 16px/1.2 var(--font-ui,system-ui);}
    #bdAnsPad .bap-slots[hidden]{display:none;}
    #bdAnsPad .bap-slot{flex:none;min-width:28px;height:32px;margin:0;padding:0 4px;cursor:pointer;font:inherit;
      border:1px solid color-mix(in srgb,var(--pad-ink) 45%,var(--pad-surface));border-radius:6px;
      color:var(--pad-ink);background:var(--pad-surface);}
    #bdAnsPad .bap-slot[aria-pressed="true"]{border:2px solid currentColor;background:color-mix(in srgb,var(--pad-ink) 12%,var(--pad-surface));}
    @media (pointer:coarse){#bdAnsPad .bap-slot{min-width:32px;height:40px;}}
    #bdAnsPad .go{color:white;background:color-mix(in srgb,var(--ink,#28518a) 65%,black);font-size:15px;font-weight:600;}
    #bdAnsPad .go:active{background:color-mix(in srgb,var(--ink,#28518a) 52%,black);}
    @media (pointer:coarse){#bdAnsPad [data-k]{height:44px;}}
    #bdAnsPad[data-fit]{padding:5px;border-radius:12px;overflow:visible;}
    #bdAnsPad[data-fit] .bap-grid{grid-template-columns:repeat(var(--fit-cols),minmax(0,1fr));gap:3px;}
    #bdAnsPad[data-fit="wide"][data-expanded] .bap-grid{grid-template-columns:repeat(2,minmax(0,1fr));}
    #bdAnsPad[data-fit="wide"] .bap-key-row{grid-column:auto;}
    #bdAnsPad[data-fit] [data-k]{height:var(--fit-key-height,36px);padding:0 2px;}
    #bdAnsPad[data-fit] .bap-extra{grid-area:auto!important;order:1;}
    #bdAnsPad[data-fit] .bap-long{grid-column:span 2!important;font-size:12px;}
    #bdAnsPad[data-fit] .bap-actions{display:grid;grid-column:1/-1;order:2;gap:3px;container-type:inline-size;
      grid-template-columns:minmax(0,2fr) minmax(0,3fr);}
    #bdAnsPad[data-fit][data-stack-actions] .bap-actions{grid-template-columns:1fr;}
    #bdAnsPad[data-fit] .bap-actions [data-k]{grid-area:auto!important;display:grid;place-items:center;
      min-height:28px;padding-block:2px;white-space:normal;overflow-wrap:anywhere;line-height:1.05;}
    #bdAnsPad[data-fit] .bap-actions .go{font-size:clamp(10px,7cqw,14px);}
    #bdAnsPad[data-fit] .bap-actions .bap-mode{grid-column:1/-1!important;}
    #bdAnsPad[data-fit] .bap-actions .bap-device{font-size:clamp(10px,7cqw,12px);}
    #bdAnsPad[data-fit="wide"] [data-k]:not(.bap-extra):not(.go):not(.bap-device){grid-area:auto!important;}
    @media (prefers-reduced-motion:no-preference){
      #bdAnsPad.open{animation:bap-open 135ms ease-out;transform-origin:center top;}
      #bdAnsPad[data-side="above"]{transform-origin:center bottom;--bap-from:3px;}
      #bdAnsPad[data-side="left"]{transform-origin:right center;}
      #bdAnsPad[data-side="right"]{transform-origin:left center;}
      @keyframes bap-open{from{opacity:0;transform:scale(.96) translateY(var(--bap-from,-3px))}to{opacity:1;transform:none}}
    }`;

  function ensure() {
    if (pad) return;
    const style = document.createElement('style');
    style.id = 'bdAnsPadStyle';
    style.textContent = CSS;
    document.head.appendChild(style);

    pad = document.createElement('div');
    pad.id = 'bdAnsPad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Клавиатура ответа');
    slotBar = document.createElement('div');
    slotBar.className = 'bap-slots';
    slotBar.hidden = true;
    slotBar.setAttribute('role', 'group');
    slotBar.setAttribute('aria-label', 'Числа в заготовке ответа');
    pad.appendChild(slotBar);
    grid = document.createElement('div');
    grid.className = 'bap-grid';
    pad.appendChild(grid);
    // Кнопка не забирает курсор у поля и не запускает жест доски под ним.
    const keepFocus = event => {
      event.preventDefault();
      event.stopPropagation();
    };
    pad.addEventListener('pointerdown', event => {
      // WebKit не посылает click после отменённого touch-pointerdown. Оставляем
      // касание браузеру, чтобы он отличил нажатие от прокрутки самой панели.
      if (event.pointerType === 'touch' || event.target === deviceLabel) event.stopPropagation();
      else keepFocus(event);
    });
    pad.addEventListener('mousedown', event => {
      if (event.target === deviceLabel) {
        beginNative();
        event.stopPropagation();
      } else keepFocus(event);
    });
    pad.addEventListener('keydown', event => {
      if (event.target !== deviceLabel || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      if (!event.repeat) deviceLabel.click();
    });
    pad.addEventListener('wheel', event => event.stopPropagation(), { passive: true });
    pad.addEventListener('click', event => {
      if (event.target === deviceLabel) {
        // Пусть браузер сам активирует связанное поле. Скрытие метки раньше
        // стандартного действия click превращает жест iOS в программный focus().
        beginNative();
        const field = nativeField;
        if (!field) return;
        if (field.ownerDocument.activeElement === field) field.blur();
        // Метка связана с полем только в своём документе. В работе поле
        // внутри кадра получает фокус прямо в обработчике касания.
        if (field.ownerDocument !== document) field.focus({preventScroll:true});
        requestAnimationFrame(() => { if (nativeField === field && target === field) finishNative(); });
      } else {
        const button = event.target.closest('button');
        if (button?.hasAttribute('data-slot')) {
          target.focus({preventScroll:true});
          options.slots.selectSlot(Number(button.dataset.slot));
        } else if (button) press(button.dataset.k);
      }
    });
    document.body.appendChild(pad);
  }

  function addKey(key, label, cls, span, name, parent = grid) {
    const button = document.createElement(key === 'kbd' ? 'label' : 'button');
    if (key === 'kbd') {
      deviceLabel = button;
      button.tabIndex = 0;
      button.setAttribute('role', 'button');
    } else button.type = 'button';
    button.dataset.k = key;
    button.textContent = label;
    if (cls) button.className = cls;
    if (span > 1) button.style.gridColumn = 'span ' + span;
    if (name) { button.title = name; button.setAttribute('aria-label', name); }
    parent.appendChild(button);
    return button;
  }

  function layout() {
    let keys = options.extras || [];
    if (options.extendedMath) {
      // Основные знаки всегда на своих местах, а у параметра остаётся его буква.
      const standard = ['-', ',', ...mathSymbols];
      keys = expanded ? standard.concat(keys.filter(x => !standard.includes(x.k || x))) : ['-', ','];
    }
    const extras = keys.map(x => {
      const k = typeof x === 'string' ? x : x.k;
      const label = typeof x === 'object' && x.label || (k === '-' || k === '-∞' ? k.replace('-', '−') : k);
      return {k, label};
    });
    const checkLabel = options.checkLabel || 'Проверить';
    const system = touch();
    const sig = JSON.stringify([extras, checkLabel, system, !!options.extendedMath, expanded, !!options.slots]);
    if (signature === sig) return;
    signature = sig;
    extraCount = extras.length;
    grid.replaceChildren();
    pad.toggleAttribute('data-expanded', expanded);
    deviceLabel = null;
    // Короткие знаки справа оставляют привычные три столбца цифр на месте.
    const sideKeys = extras.filter(key => key.label.length <= 2).slice(0, expanded ? 8 : 4);
    const cols = 3 + Math.ceil(sideKeys.length / 4);
    grid.style.setProperty('--pad-cols', cols);
    function keyRow() {
      const line = document.createElement('div');
      line.className = 'bap-key-row';
      grid.appendChild(line);
      return line;
    }
    function extraKey(key, span, parent = grid) {
      let cls = 'bap-extra';
      if (key.label.length > 2) cls += ' bap-long';
      if (key.k === '∪' || key.k === '∩') cls += ' bap-set';
      return addKey(key.k, key.label, cls, span, null, parent);
    }
    ['789', '456', '123', ''].forEach((row, i) => {
      const parent = expanded ? keyRow() : grid;
      const digitKey = digit => addKey(digit, digit, null, 1, null, parent);
      const keys = row ? Array.from(row, digitKey) : [
        addKey('close', '×', 'aux', 1, 'Закрыть клавиатуру', parent),
        digitKey('0'),
        addKey('back', '⌫', 'aux', 1, 'Стереть', parent)
      ];
      if (sideKeys[i]) keys.push(extraKey(sideKeys[i], 1, parent));
      if (sideKeys[i + 4]) keys.push(extraKey(sideKeys[i + 4], 1, parent));
      if (expanded) return;
      keys.forEach((button, col) => {
        button.style.gridRow = String(i + 1);
        button.style.gridColumn = String(col + 1);
      });
    });
    let row = 5, col = 1;
    const remaining = extras.filter(k => !sideKeys.includes(k));
    if (expanded) {
      // Каждая группа занимает всю строку, поэтому пары скобок не разрываются при повороте.
      for (const count of [brackets.length, setSymbols.length]) {
        const line = keyRow();
        remaining.splice(0, count).forEach(key => extraKey(key, 1, line));
        row++;
      }
      while (remaining.length) {
        const line = keyRow();
        remaining.splice(0, cols).forEach(key => extraKey(key, 1, line));
        row++;
      }
    }
    for (const key of remaining) {
      const span = key.label.length > 3 ? cols : 1;
      if (col + span - 1 > cols) { row++; col = 1; }
      const button = extraKey(key, span);
      button.style.gridRow = String(row);
      button.style.gridColumn = col + ' / span ' + span;
      col += span;
    }
    let actionsRow = col === 1 ? row : row + 1;
    const actions = document.createElement('div');
    actions.className = 'bap-actions';
    grid.appendChild(actions);
    if (options.extendedMath) {
      const mode = expanded ? 'Обычный' : 'Расширенный';
      addKey('mode', mode, 'bap-mode', cols, mode + ' калькулятор', actions).style.gridRow = String(actionsRow++);
    }
    submitKey = addKey('check', checkLabel, 'go', cols, null, actions);
    submitKey.style.gridRow = String(actionsRow);
    if (system) {
      addKey('kbd', 'Клавиатура устройства', 'aux bap-device', cols, null, actions).style.gridRow = String(actionsRow + 1);
    }
  }

  function selection(input) {
    return [input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length];
  }

  // Одно настоящее поле остаётся источником и для проверки, и для черновика
  // собеседника. Позиции окошек восстанавливаются из текущей строки после любой правки.
  function slotEditor(input, mask) {
    const gap = '□';
    const parts = mask.split(gap);
    const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp('^' + parts.map(escape).join('(□|[+−-]?\\d*(?:[.,]\\d*)?)') + '$');

    function ranges() {
      const match = input.value.match(pattern);
      if (!match) return [];
      let end = 0;
      return match.slice(1).map((text, i) => {
        const start = end + parts[i].length;
        end = start + text.length;
        return {start, end};
      });
    }
    const select = r => input.setSelectionRange(r.start, r.end);
    function nextGap() {
      const from = input.selectionEnd;
      let at = input.value.indexOf(gap, from);
      if (at < 0) at = input.value.indexOf(gap);
      if (at < 0) return false;
      input.setSelectionRange(at, at + 1);
      return true;
    }
    function open() {
      if (!input.value) {
        input.value = mask;
        const at = mask.indexOf(gap);
        input.setSelectionRange(at, at + 1);
        return;
      }
      const [a, b] = selection(input);
      if (a !== b) return;
      const slot = ranges().find(r => r.start <= a && a <= r.end);
      if (slot) select(slot);
      else if (input.value[a] === gap) input.setSelectionRange(a, a + 1);
      else if (a && input.value[a - 1] === gap) input.setSelectionRange(a - 1, a);
    }
    function erase(backward) {
      const [a, b] = selection(input);
      const slots = ranges();
      const i = slots.findIndex(r => r.start <= a && b <= r.end);
      if (i < 0) return false;
      const r = slots[i];
      if (input.value.slice(r.start, r.end) === gap || (a === b && a === (backward ? r.start : r.end))) {
        select(slots[i + (backward ? -1 : 1)] || r);
        return true;
      }
      const start = a === b && backward ? a - 1 : a;
      const end = a === b && !backward ? b + 1 : b;
      if (start !== r.start || end !== r.end) return false;
      input.setRangeText(gap, start, end, 'select');
      input.dispatchEvent(new Event('input', {bubbles:true}));
      return true;
    }
    input.addEventListener('beforeinput', event => {
      if (/^deleteContent(Backward|Forward)$/.test(event.inputType) && event.cancelable &&
          erase(event.inputType === 'deleteContentBackward')) event.preventDefault();
    });
    // Вырезание выделенного числа оставляет пустую позицию. Вернём окошко
    // до того, как обработчик доски прочитает и передаст черновик.
    input.addEventListener('input', () => {
      if (!input.value) return;
      const empty = ranges().filter(r => r.start === r.end);
      if (!empty.length) return;
      const first = empty[0].start;
      for (const r of empty.reverse()) input.setRangeText(gap, r.start, r.end, 'preserve');
      input.setSelectionRange(first, first + 1);
    }, true);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
      const slots = ranges();
      const [a, b] = selection(input);
      const i = slots.findIndex(r => r.start <= a && b <= r.end);
      const next = slots[i + (event.shiftKey ? -1 : 1)];
      if (i >= 0 && next) { event.preventDefault(); select(next); }
    });
    // Вставку готового списка или пары из буфера принимаем как обычный ответ целиком.
    input.addEventListener('paste', event => {
      const text = event.clipboardData?.getData('text');
      if (!input.value.includes(gap) || !text || !/[;∪±=]/.test(text)) return;
      event.preventDefault();
      input.setRangeText(text, 0, input.value.length, 'end');
      input.dispatchEvent(new Event('input', {bubbles:true}));
    });
    function selectSlot(index) {
      const slot = ranges()[index];
      if (slot) select(slot);
    }
    return {open, nextGap, erase, parts, ranges, selectSlot};
  }

  function syncSlotBar() {
    const editor = options.slots || null;
    if (!editor && !shownEditor) return;
    const currentSelection = target.selectionStart + ':' + target.selectionEnd;
    if (editor === shownEditor && target.value === shownValue && currentSelection === shownSelection) return;
    if (editor !== shownEditor) {
      slotBar.replaceChildren();
      editor?.parts.forEach((literal, i) => {
        slotBar.append(literal);
        if (i === editor.parts.length - 1) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'bap-slot';
        button.dataset.slot = i;
        slotBar.appendChild(button);
      });
    }
    shownEditor = editor;
    shownSelection = currentSelection;
    shownValue = target.value;
    const ranges = editor ? editor.ranges() : [];
    slotBar.hidden = !ranges.length;
    ranges.forEach(({start, end}, i) => {
      const button = slotBar.children[i];
      const value = target.value.slice(start, end);
      const content = value === '□' ? '' : value;
      if (button.textContent !== content) button.textContent = content;
      button.setAttribute('aria-label', 'Число ' + (i + 1) + ', ' + (content || 'пусто'));
      const active = target.selectionStart >= start && target.selectionEnd <= end;
      button.setAttribute('aria-pressed', String(active));
      if (active) {
        const b = button.getBoundingClientRect(), bar = slotBar.getBoundingClientRect();
        if (b.left < bar.left) slotBar.scrollLeft += b.left - bar.left;
        else if (b.right > bar.right) slotBar.scrollLeft += b.right - bar.right;
      }
    });
  }

  function beginNative() {
    if (!target || target.disabled || target.readOnly || target === nativeField) return;
    nativeField = target;
    nativeSelection = selection(target);
    // В начале жеста готовим настоящее поле. До завершения активации его
    // blur/focus (включая перевод фокуса на метку) не должен вернуть «none».
    target.inputMode = 'text';
  }

  function finishNative() {
    const field = nativeField;
    if (nativeSelection && field.selectionStart !== null) field.setSelectionRange(...nativeSelection);
    nativeSelection = null;
    hide();
    deviceLabel.removeAttribute('for');
  }

  function endNative() {
    const field = nativeField;
    nativeField = null;
    nativeSelection = null;
    if (field) prepare(field, fieldOptions(field));
  }

  function press(key) {
    const input = target;
    if (!input || input.disabled || input.readOnly) { hide(); return; }
    if (key === 'close') { hide(); return; }
    if (key === 'mode' && options.extendedMath) {
      expanded = !expanded;
      input.focus({preventScroll:true});
      show(input, options);
      pad.scrollTop = 0;
      return;
    }
    if (key === 'check') {
      if (!options.slots?.nextGap() && options.onCheck) options.onCheck(input);
      return;
    }
    if (key === 'back' && options.slots?.erase(true)) return;
    if (options.onPress && options.onPress(input, key) !== false) return;
    let [start, end] = selection(input);
    let insert = key;
    if (key === 'back') {
      if (start === end && !start) return;
      if (start === end) start--;
      insert = '';
    }
    const value = input.value.slice(0, start) + insert + input.value.slice(end);
    if (input.maxLength >= 0 && value.length > input.maxLength) return;
    input.value = value;
    if (input.selectionStart !== null) input.setSelectionRange(start + insert.length, start + insert.length);
    input.dispatchEvent(new input.ownerDocument.defaultView.Event('input', {bubbles:true}));
  }

  // В альбомной ориентации цифры сохраняют привычные три столбца. Если поле
  // занимает всю ширину, свободное место только сверху или снизу — тогда
  // те же клавиши располагаются короткими рядами поперёк экрана.
  function fitLandscape(r, leftEdge, topEdge, rightEdge, bottomEdge) {
    const left = r.left - leftEdge - 14, right = rightEdge - r.right - 14;
    const above = r.top - topEdge - 14, below = bottomEdge - r.bottom - 14;
    const sideways = Math.max(left, right) >= 150;
    const side = sideways ? (right >= left ? 'right' : 'left') : (below >= above ? 'below' : 'above');
    const availableWidth = sideways ? Math.max(left, right) : rightEdge - leftEdge - 12;
    const availableHeight = sideways ? bottomEdge - topEdge - 12 : Math.max(above, below);
    // Внешний отступ с рамкой занимает 12 пикселей, между клавишами — 3.
    // Каждый дополнительный столбец вмещает четыре знака рядом с цифрами.
    // Над широким полем оставляем столько рядов, сколько помещается без прокрутки.
    const keypadRows = Math.max(1, Math.floor((availableHeight - 9) / 39) - 1);
    const maxCols = sideways ? Math.min(7, 3 + Math.ceil(extraCount / 4))
      : Math.min(16, Math.max(4, Math.ceil((12 + extraCount) / keypadRows)));
    const cols = Math.max(3, Math.min(maxCols, Math.floor((availableWidth - 9) / 35)));
    const widthCols = expanded ? (sideways ? 5 : 10) : cols;
    const width = Math.floor(Math.min(availableWidth, widthCols * 47 + 9));
    const fit = sideways ? 'side' : 'wide';
    const slotHeight = slotBar.offsetHeight;
    const sizing = [fit, cols, width, Math.floor(availableHeight), slotHeight, signature].join('|');
    if (compactSizing !== sizing) {
      compactSizing = sizing;
      pad.dataset.fit = fit;
      const stackActions = sideways && width < 188;
      pad.toggleAttribute('data-stack-actions', stackActions);
      pad.style.width = width + 'px';
      pad.style.maxHeight = '';
      pad.style.setProperty('--fit-cols', cols);
      const actionRows = getComputedStyle(grid.querySelector('.bap-actions')).gridTemplateRows.split(' ').length;
      const rows = getComputedStyle(grid).gridTemplateRows.split(' ').length + actionRows - 1;
      const heightForButtons = availableHeight - slotHeight - 12 - (rows - 1) * 3;
      const naturalHeight = heightForButtons / rows;
      // Подпись системной клавиатуры нередко занимает две строки.
      const keyHeight = Math.floor(naturalHeight >= 28 ? naturalHeight
        : (heightForButtons - actionRows * 28) / Math.max(1, rows - actionRows));
      pad.style.setProperty('--fit-key-height', Math.min(42, Math.max(18, keyHeight)) + 'px');
    }
    if (pad.dataset.side !== side) pad.dataset.side = side;
    const w = pad.offsetWidth, h = pad.offsetHeight;
    let x = r.left + (r.width - w) / 2, y = r.top + (r.height - h) / 2;
    if (sideways) x = side === 'right' ? r.right + 8 : r.left - w - 8;
    else y = side === 'below' ? r.bottom + 8 : r.top - h - 8;
    pad.style.left = Math.round(Math.max(leftEdge + 6, Math.min(x, rightEdge - w - 6))) + 'px';
    pad.style.top = Math.round(Math.max(topEdge + 6, Math.min(y, bottomEdge - h - 6))) + 'px';
  }

  function fieldRect(input) {
    const r = input.getBoundingClientRect();
    if (input.ownerDocument === document) return r;
    // В работе внешний кадр масштабируется вместе с карточкой.
    const frame = input.ownerDocument.defaultView.frameElement;
    const box = frame.getBoundingClientRect();
    const sx = box.width / frame.clientWidth, sy = box.height / frame.clientHeight;
    return new DOMRect(box.left + r.left * sx, box.top + r.top * sy, r.width * sx, r.height * sy);
  }

  function place() {
    syncSlotBar();
    if (options.slots && submitKey) {
      const label = target.value.includes('□') ? 'Дальше →' : (options.checkLabel || 'Проверить');
      if (submitKey.textContent !== label) submitKey.textContent = label;
    }
    let r = fieldRect(target);
    const vv = window.visualViewport;
    const leftEdge = vv ? vv.offsetLeft : 0, topEdge = vv ? vv.offsetTop : 0;
    const rightEdge = leftEdge + (vv ? vv.width : innerWidth);
    const bottomEdge = topEdge + (vv ? vv.height : innerHeight);
    // При открытии иногда виден только край поля. Центр для повторного
    // касания должен остаться на экране и после раскладки условия.
    if (r.width && r.height && performance.now() < revealUntil &&
        (r.top < topEdge || r.bottom > bottomEdge || r.right < leftEdge || r.left > rightEdge)) {
      target.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
      r = fieldRect(target);
      revealUntil = 0;
    }
    const offscreen = !r.width || !r.height || r.bottom < topEdge || r.top > bottomEdge ||
      r.right < leftEdge || r.left > rightEdge || getComputedStyle(target).visibility === 'hidden';
    pad.style.visibility = offscreen ? 'hidden' : '';
    if (offscreen) return;
    const height = bottomEdge - topEdge;
    if (rightEdge - leftEdge > height && touch() && (height <= 500 || matchMedia('(pointer:coarse)').matches)) {
      fitLandscape(r, leftEdge, topEdge, rightEdge, bottomEdge);
      return;
    }
    if (compactSizing) {
      compactSizing = '';
      delete pad.dataset.fit;
      pad.style.width = '';
    }
    const below = bottomEdge - r.bottom - 14, above = r.top - topEdge - 14;
    const useAbove = below < grid.offsetHeight + slotBar.offsetHeight + 18 && above > below;
    const space = Math.max(50, useAbove ? above : below);
    const side = useAbove ? 'above' : 'below';
    if (pad.dataset.side !== side) pad.dataset.side = side;
    pad.style.maxHeight = Math.floor(space) + 'px';
    const y = useAbove ? r.top - 8 - pad.offsetHeight : r.bottom + 8;
    const x = r.left + (r.width - pad.offsetWidth) / 2;
    pad.style.top = Math.round(Math.max(topEdge + 6, Math.min(y, bottomEdge - pad.offsetHeight - 6))) + 'px';
    pad.style.left = Math.round(Math.max(leftEdge + 6, Math.min(x, rightEdge - pad.offsetWidth - 6))) + 'px';
  }

  // Камера доски может сдвинуть поле без scroll/resize.
  function follow() {
    if (!target || !target.isConnected || target.readOnly || target.disabled ||
        (!hasFocus(target) && !pad.contains(document.activeElement) && !nativeSelection)) {
      hide();
      return;
    }
    place();
    raf = requestAnimationFrame(follow);
  }

  function hasFocus(input) {
    const doc = input.ownerDocument;
    return doc.activeElement === input &&
      (doc === document || document.activeElement === doc.defaultView?.frameElement);
  }

  function show(input, config) {
    ensure();
    const changed = target !== input;
    if (changed) expanded = false;
    target = input;
    options = config;
    layout();
    if (deviceLabel && input.ownerDocument === document) {
      // У полей на доске и в «Ответ сразу» может быть только data-fid.
      if (!input.id) {
        let id;
        do { id = 'mathh-answer-input-' + ++nextFieldId; } while (document.getElementById(id));
        input.id = id;
      }
      deviceLabel.htmlFor = input.id;
    } else deviceLabel?.removeAttribute('for');
    pad.classList.add('open');
    if (changed) {
      pad.scrollTop = 0;
      viewportChanged();
    }
    place();
    if (!raf) raf = requestAnimationFrame(follow);
  }
  function hide() {
    if (pad) pad.classList.remove('open');
    if (shownEditor) {
      slotBar.replaceChildren();
      slotBar.hidden = true;
      shownEditor = null;
      shownValue = null;
    }
    if (raf) cancelAnimationFrame(raf);
    target = null; options = null; raf = 0;
  }

  function fieldOptions(input) {
    if (input.tagName !== 'INPUT') return null;
    return attached.get(input) || (resolveField && resolveField(input));
  }

  function prepare(input, config) {
    if (!touch() || input === nativeField) return;
    if (config) {
      if (!originalModes.has(input)) originalModes.set(input, input.getAttribute('inputmode'));
      input.inputMode = 'none';
    } else if (originalModes.has(input)) {
      const original = originalModes.get(input);
      if (original === null) input.removeAttribute('inputmode');
      else input.inputMode = original;
      originalModes.delete(input);
    }
  }

  function attach(input, config) {
    if (!input) return;
    if (config?.template) config = {...config, slots:slotEditor(input, config.template)};
    attached.set(input, config || {});
    input.dataset.bap = '1';
    prepare(input, attached.get(input));
    listen(input.ownerDocument);
  }

  function install(resolver) {
    if (resolveField) return;
    resolveField = resolver;
    if (!touch()) return;
    function prepareTree(root) {
      if (root.nodeType !== 1) return;
      if (root.tagName === 'INPUT') prepare(root, fieldOptions(root));
      else root.querySelectorAll('input').forEach(input => prepare(input, fieldOptions(input)));
    }
    prepareTree(document.documentElement);
    // Новое поле получает inputmode до первого касания, включая поля в карточках «+».
    new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(prepareTree)))
      .observe(document.documentElement, {subtree:true, childList:true});
  }

  function listen(doc) {
    if (listening.has(doc)) return;
    listening.add(doc);
    doc.addEventListener('pointerdown', event => {
      const input = event.target;
      if (pad && pad.contains(input)) return;
      if (nativeField && input !== nativeField) endNative();
      if (target && input !== target) hide();
      if (input.tagName === 'INPUT') prepare(input, fieldOptions(input));
    }, true);
    doc.addEventListener('focus', event => {
      // Autofocus при смене задания подготавливает поле, но панель открывает только ученик.
      if (event.target.tagName === 'INPUT') prepare(event.target, fieldOptions(event.target));
    }, true);
    doc.addEventListener('click', event => {
      const input = event.target;
      // WebKit иногда доставляет click от метки до фокуса её control. Курсор
      // восстанавливаем после стандартного действия, не на capture-фазе click.
      if (input === nativeField) return;
      if (input.tagName !== 'INPUT' || input.readOnly || input.disabled) return;
      const config = fieldOptions(input);
      if (!config) return;
      prepare(input, config);
      if (!hasFocus(input)) input.focus({preventScroll:true});
      config.slots?.open();
      show(input, config);
    }, true);
    doc.addEventListener('blur', event => {
      const input = event.target;
      if (input === nativeField) {
        if (nativeSelection) return;
        endNative();
      }
      if (input === target && !(pad && pad.contains(event.relatedTarget))) hide();
    }, true);
    doc.addEventListener('keydown', event => { if (target && event.key === 'Escape') hide(); });
  }

  listen(document);
  window.addEventListener('pagehide', hide);
  window.BoardAnswerPad = {attach, install, hide, isOpen: () => !!target};
})();
