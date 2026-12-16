/* Общий раскрытый список. Значение, подпись, фокус и события остаются у поля формы. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.hasAttribute('data-mathh-selects')) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('mathh-select.css', document.currentScript.src).href;
  document.head.append(css);
  root.setAttribute('data-mathh-selects', '');

  const listId = 'mathh-select-options';
  const editableSelector = 'input[data-mathh-list]';
  let current = null;
  let list = null;
  let entries = [];
  let activeIndex = -1;
  let filter = '';
  let prefix = '';
  let lastTyped = 0;
  let observer = null;
  let resize = null;
  let frame = 0;
  let touchField = null;

  function editable(field) {
    return field instanceof HTMLInputElement;
  }
  function optionsOf(field) {
    return editable(field) ? document.getElementById(field.dataset.mathhList) : field;
  }
  function eligible(target) {
    // Предпросмотр переносит поля из iframe доски. Их конструкторы принадлежат другому окну.
    if (target?.nodeType !== Node.ELEMENT_NODE || target.matches(':disabled')) return false;
    if (target.matches('select')) return !target.multiple && target.size <= 1;
    return target.matches(editableSelector) && !target.readOnly && optionsOf(target) instanceof HTMLDataListElement;
  }
  function close() {
    if (!current) return;
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    current.setAttribute('aria-expanded', 'false');
    current.removeAttribute('aria-controls');
    current.removeAttribute('aria-activedescendant');
    current.removeAttribute('data-mathh-open');
    list.remove();
    current = list = null;
    entries = [];
    activeIndex = -1;
    prefix = filter = '';
  }
  function position() {
    frame = 0;
    if (!current) return;
    const rect = current.getBoundingClientRect();
    const view = window.visualViewport;
    const top = view?.offsetTop || 0;
    const left = view?.offsetLeft || 0;
    const right = left + (view?.width || root.clientWidth);
    const bottom = top + (view?.height || root.clientHeight);
    if (!current.isConnected || !eligible(current) || !rect.width || !rect.height ||
        rect.bottom <= top || rect.top >= bottom || rect.right <= left || rect.left >= right) {
      close();
      return;
    }
    const below = bottom - rect.bottom - 12;
    const above = rect.top - top - 12;
    const width = Math.min(Math.max(rect.width, 138), right - left - 12);
    // Короткое поле с длинными названиями (например, в 3D) раскрывается шире себя.
    list.style.minWidth = Math.max(0, width) + 'px';
    list.style.maxWidth = Math.max(width, Math.min(410, right - left - 12)) + 'px';
    const desired = Math.min(288, list.scrollHeight + 2);
    const upwards = below < desired && above > below;
    list.style.maxHeight = Math.max(36, Math.min(288, upwards ? above : below)) + 'px';
    const size = list.getBoundingClientRect();
    const alignLeft = rect.left + size.width <= right - 6 ? rect.left : rect.right - size.width;
    list.style.left = Math.max(left + 6, Math.min(alignLeft, right - size.width - 6)) + 'px';
    list.style.top = Math.max(top + 6, upwards ? rect.top - size.height - 4 : rect.bottom + 4) + 'px';
  }
  function schedulePosition() {
    if (current && !frame) frame = requestAnimationFrame(position);
  }
  function mark(index, reveal = false) {
    entries[activeIndex]?.row.removeAttribute('data-active');
    activeIndex = index;
    const row = entries[index]?.row;
    if (!row) {
      current.removeAttribute('aria-activedescendant');
      return;
    }
    row.setAttribute('data-active', '');
    current.setAttribute('aria-activedescendant', row.id);
    if (reveal) {
      const area = list.getBoundingClientRect();
      const bounds = row.getBoundingClientRect();
      if (bounds.top < area.top + 5) list.scrollTop += bounds.top - area.top - 5;
      if (bounds.bottom > area.bottom - 5) list.scrollTop += bounds.bottom - area.bottom + 5;
    }
  }
  function selected(option) {
    return editable(current) ? current.value === option.value : option.selected;
  }
  function render() {
    const source = optionsOf(current);
    if (!source || !eligible(current)) { close(); return; }
    const oldActive = entries[activeIndex]?.option;
    const fragment = document.createDocumentFragment();
    const seen = new Set();
    let group = null;
    let host = fragment;
    entries = [];
    activeIndex = -1;
    for (const option of source.options) {
      const parent = option.parentElement;
      const disabled = option.disabled || parent.disabled === true;
      if (option.hidden || parent.hidden) continue;
      if (editable(current)) {
        if (disabled || !option.value || seen.has(option.value) ||
            !option.value.toLocaleLowerCase().includes(filter.toLocaleLowerCase())) continue;
        seen.add(option.value);
      }
      if (group !== parent) {
        group = parent;
        host = fragment;
        if (group instanceof HTMLOptGroupElement) {
          host = document.createElement('div');
          host.setAttribute('role', 'group');
          host.setAttribute('aria-label', group.label);
          const title = document.createElement('div');
          title.className = 'ms-group-title';
          title.setAttribute('aria-hidden', 'true');
          title.textContent = group.label;
          host.append(title);
          fragment.append(host);
        }
      }
      const row = document.createElement('div');
      row.className = 'ms-option';
      row.id = listId + '-' + entries.length;
      row.dataset.index = String(entries.length);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(selected(option)));
      if (disabled) row.setAttribute('aria-disabled', 'true');
      if (current.id === 'fieldBackground') {
        const sample = document.createElement('span');
        sample.className = 'ms-pattern';
        sample.dataset.pattern = option.value;
        sample.setAttribute('aria-hidden', 'true');
        row.append(sample);
      }
      const label = document.createElement('span');
      label.textContent = option.label || option.value;
      if (option.style.fontFamily) label.style.fontFamily = option.style.fontFamily;
      if (option.dataset.description) {
        const content = document.createElement('span');
        const description = document.createElement('span');
        label.id = row.id + '-label';
        description.id = row.id + '-description';
        description.className = 'ms-description';
        description.textContent = option.dataset.description;
        row.setAttribute('aria-labelledby', label.id);
        row.setAttribute('aria-describedby', description.id);
        content.append(label, description);
        row.append(content);
      } else row.append(label);
      host.append(row);
      entries.push({ option, row, disabled });
    }
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'ms-empty';
      empty.textContent = editable(current) ? 'Можно ввести свой класс' : 'Нет вариантов';
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
    mark(entries.findIndex(entry => entry.option === oldActive && !entry.disabled));
    position();
  }
  function commit(index) {
    const entry = entries[index];
    if (!entry || entry.disabled) return;
    const field = current;
    const changed = !selected(entry.option);
    if (editable(field)) field.value = entry.option.value;
    else field.selectedIndex = entry.option.index;
    close();
    if (changed) {
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function open(field, typed = false) {
    close();
    current = field;
    filter = typed ? field.value : '';
    list = document.createElement('div');
    list.id = listId;
    list.className = 'mathh-options';
    list.setAttribute('role', 'listbox');
    const name = field.getAttribute('aria-label') || field.title || field.labels?.[0]?.firstChild?.textContent?.trim();
    list.setAttribute('aria-label', name ? 'Варианты поля «' + name + '»' : 'Варианты');
    // Родитель сохраняет местный цвет и принадлежность к диалогу, верхний слой — прокрутку за границами панели.
    const container = (field.closest('label') || field).parentElement;
    const host = typeof list.showPopover === 'function' ? container : field.closest('dialog[open],#mai-chat') || document.body;
    if (typeof list.showPopover === 'function') list.setAttribute('popover', 'manual');
    host.append(list);
    list.showPopover?.();
    field.setAttribute('aria-expanded', 'true');
    field.setAttribute('aria-controls', listId);
    field.setAttribute('data-mathh-open', '');

    // Тап может превратиться в прокрутку: выбор подтверждаем только по click.
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchstart', 'touchend']) {
      list.addEventListener(type, event => {
        if (type === 'mousedown') event.preventDefault();
        event.stopPropagation();
      });
    }
    list.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const row = event.target.closest('.ms-option');
      if (row) commit(Number(row.dataset.index));
    });
    observer = new MutationObserver(() => {
      if (!current.isConnected || !current.getClientRects().length || !eligible(current)) close();
      else render();
    });
    observer.observe(optionsOf(field), { childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['disabled', 'selected', 'label', 'value', 'hidden', 'style'] });
    resize = new ResizeObserver(schedulePosition);
    resize.observe(field);
    render();
    if (!current) return;
    const index = entries.findIndex(entry => selected(entry.option) && !entry.disabled);
    if (!typed && index >= 0) mark(index, true);
  }

  window.addEventListener('pointerdown', event => {
    touchField = null;
    if (list?.contains(event.target)) return;
    if (event.target !== current) close();
    if (event.button !== 0 || !eligible(event.target) || editable(event.target)) return;
    // Без системного нажатия браузер оставляет раскрытие и нажатие по подписи нашему обработчику.
    event.preventDefault();
    event.target.focus({ preventScroll: true });
    if (event.pointerType === 'touch') touchField = event.target;
  }, true);
  window.addEventListener('pointercancel', () => { touchField = null; }, true);
  window.addEventListener('touchend', event => {
    const field = touchField;
    touchField = null;
    if (!field || field !== event.target || event.touches.length || !eligible(field)) return;
    // WebKit после отменённого pointerdown пропускает click. Один тап переключает меню ровно раз.
    event.preventDefault();
    if (current === field) close();
    else open(field);
  }, { capture: true, passive: false });
  window.addEventListener('mousedown', event => {
    if (event.button === 0 && eligible(event.target) && !editable(event.target)) event.preventDefault();
  }, true);
  window.addEventListener('click', event => {
    const field = event.target;
    if (!eligible(field)) return;
    if (!editable(field)) event.preventDefault();
    if (current === field && !editable(field)) close();
    else open(field);
  }, true);
  window.addEventListener('input', event => {
    const field = event.target;
    if (!eligible(field) || !editable(field) || !event.isTrusted) return;
    if (current !== field) open(field, true);
    else { filter = field.value; activeIndex = -1; render(); }
  }, true);
  window.addEventListener('change', event => {
    if (current && event.target === current && !editable(current)) render();
  }, true);
  window.addEventListener('focusout', event => {
    if (current && event.target === current) close();
  }, true);
  window.addEventListener('blur', close);
  window.addEventListener('resize', schedulePosition);
  window.visualViewport?.addEventListener('resize', schedulePosition);
  window.visualViewport?.addEventListener('scroll', schedulePosition);
  window.addEventListener('scroll', event => {
    if (current && !list.contains(event.target instanceof Node ? event.target : null)) schedulePosition();
  }, true);

  window.addEventListener('keydown', event => {
    const field = event.target;
    if (!eligible(field) || event.isComposing || event.keyCode === 229) return;
    const shown = current === field;
    const key = event.key;
    if (key === 'Tab') { if (shown) close(); return; }
    if (key === 'Escape' && !shown) return;
    if (event.ctrlKey || event.metaKey || (event.altKey && !['ArrowUp', 'ArrowDown'].includes(key))) return;
    const text = editable(field);
    if (text && (key === 'Enter' && (!shown || activeIndex < 0))) { if (shown) close(); return; }
    const arrow = key === 'ArrowDown' || key === 'ArrowUp';
    const step = key === 'PageDown' || key === 'PageUp';
    const end = key === 'Home' || key === 'End';
    const typeAhead = !text && key.length === 1 && key !== ' ';
    const toggle = key === 'Enter' || (!text && (key === ' ' || key === 'F4'));
    if (!arrow && !(shown && step) && !(end && !text) && !typeAhead && !toggle && key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (shown && (key === 'Escape' || event.altKey && key === 'ArrowUp')) { close(); return; }
    if (!shown) open(field);
    if (!current) return;
    if (toggle) {
      if (shown && activeIndex >= 0) commit(activeIndex);
      else if (shown) close();
      return;
    }
    const enabled = entries.map((entry, i) => entry.disabled ? -1 : i).filter(i => i >= 0);
    if (!enabled.length) return;
    if (typeAhead) {
      const now = performance.now();
      prefix = (now - lastTyped < 750 ? prefix : '') + key.toLocaleLowerCase();
      lastTyped = now;
      const found = enabled.find(i => entries[i].option.label.toLocaleLowerCase().startsWith(prefix));
      if (found !== undefined) mark(found, true);
      return;
    }
    if (!shown && arrow && !text) return;
    let next = enabled.indexOf(activeIndex);
    if (end) next = key === 'Home' ? 0 : enabled.length - 1;
    else {
      const down = key === 'ArrowDown' || key === 'PageDown';
      if (next < 0) next = down ? -1 : enabled.length;
      next += (down ? 1 : -1) * (step ? 5 : 1);
    }
    mark(enabled[Math.max(0, Math.min(enabled.length - 1, next))], true);
  }, true);
})();
