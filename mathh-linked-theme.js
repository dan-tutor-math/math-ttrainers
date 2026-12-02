/* Связанное окно получает тему своей доски. Выбор на главной остаётся
   доступен в соседних вкладках и возвращается после отключения. */
(function () {
  'use strict';
  const bindings = new WeakMap();

  function paperMode(root) {
    const paper = root.dataset.boardPaper;
    if (paper === 'light' || paper === 'dark') return paper;
    if (/^#[0-9a-f]{6}$/i.test(paper || '')) {
      const [r, g, b] = paper.slice(1).match(/../g).map(pair => {
        const c = parseInt(pair, 16) / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b > .18 ? 'light' : 'dark';
    }
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function apply(doc, theme) {
    const win = doc?.defaultView;
    if (!win || !theme || !['light', 'dark', 'system'].includes(theme.mode)) return;
    let binding = bindings.get(doc);
    if (!binding) {
      const media = win.matchMedia('(prefers-color-scheme: dark)');
      const paintMode = () => {
        const mode = win.mathhLinkedAppearance?.mode;
        if (mode) doc.documentElement.dataset.theme = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
      };
      media.addEventListener('change', paintMode);
      binding = { media, paintMode };
      bindings.set(doc, binding);
    }
    const prev = win.mathhLinkedAppearance;
    win.mathhLinkedAppearance = {mode:theme.mode, accent:theme.accent || null};
    doc.documentElement.setAttribute('data-mathh-linked-theme', '');
    binding.paintMode();
    win.MathhAccent?.preview(win.mathhLinkedAppearance.accent);
    if (!prev || prev.mode !== theme.mode || prev.accent?.id !== theme.accent?.id || prev.accent?.color !== theme.accent?.color)
      win.dispatchEvent(new win.CustomEvent('mathh:linked-theme'));
  }

  function clear(doc) {
    const binding = bindings.get(doc);
    if (!binding) return;
    const win = doc.defaultView;
    binding.media.removeEventListener('change', binding.paintMode);
    bindings.delete(doc);
    delete win.mathhLinkedAppearance;
    doc.documentElement.removeAttribute('data-mathh-linked-theme');
    let mode;
    try { mode = win.localStorage.getItem('theme'); } catch {}
    doc.documentElement.dataset.theme = ['light', 'dark'].includes(mode) ? mode : (binding.media.matches ? 'dark' : 'light');
    win.MathhAccent?.preview();
    win.dispatchEvent(new win.CustomEvent('mathh:linked-theme'));
  }

  function tab(doc, label, theme) {
    let icon = doc.head.querySelector('link[data-board-theme-icon]');
    if (!label || !theme) { icon?.remove(); return; }
    const color = /^#[0-9a-f]{6}$/i.test(theme.accent?.color) ? theme.accent.color : '#1e6fc2';
    if (icon?.dataset.boardThemeIcon === color) return;
    if (!icon) {
      icon = doc.createElement('link');
      icon.rel = 'icon';
      icon.type = 'image/svg+xml';
      icon.sizes = 'any';
      doc.head.append(icon);
    }
    // У маленького значка нужна различимая галочка даже на почти белом пользовательском цвете.
    const channels = [1,3,5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)
      .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    const ink = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2] > .18 ? '#13151b' : '#fff';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="' + color +
      '"/><path d="m5 19 5 5 6-16h10" stroke="' + ink + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    icon.dataset.boardThemeIcon = color;
    icon.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  window.MathhLinkedTheme = {apply, clear, tab, paperMode};
})();
