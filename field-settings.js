/* Одна панель оформления для рабочих областей. Управление листом остаётся у доски. */
(function () {
  'use strict';

  const root = document.documentElement;
  const styles = new URL('field-settings.css', document.currentScript.src).href;
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const themes = [
    { id: 'system', title: 'Как в системе' },
    { id: 'light', title: 'Светлая' },
    { id: 'dark', title: 'Тёмная' }
  ];
  const papers = [
    { id: 'auto', title: 'По теме' },
    { id: 'neutral', title: 'Нейтральный' },
    { id: 'warm', title: 'Тёплый' },
    { id: 'cool', title: 'Холодный' }
  ];
  const effects = [
    { id: 'lite', title: 'Обычные' },
    { id: 'full', title: 'Максимум' }
  ];
  const paperKey = 'boards:paper';

  function read(key) {
    try { return localStorage.getItem(key); } catch (error) { return null; }
  }

  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (error) {}
  }

  function makeSelect(label, id, options) {
    const row = document.createElement('div');
    row.className = 'field-settings-row';
    const caption = document.createElement('label');
    caption.htmlFor = id;
    caption.textContent = label;
    const select = document.createElement('select');
    select.id = id;
    for (const { id: value, title } of options) select.add(new Option(title, value));
    row.append(caption, select);
    return { row, select };
  }

  function mount() {
    if (window.__boardViewer) return;
    const board = document.getElementById('screenBoard');
    const menu = window.MathhMenu?.mount();
    const trigger = menu ? document.createElement('button') : document.querySelector('#themeToggle.theme-toggle');
    if (!trigger) return;

    if (!menu) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = styles;
      document.head.append(link);
    }

    const panel = board ? document.getElementById('bdSettingsPop') : document.createElement('section');
    if (!board) panel.id = 'trainerFieldSettings';
    panel.classList.add('field-settings-panel');
    panel.dataset.tsNomirror = '';
    panel.hidden = true;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', 'fieldSettingsTitle');
    if (menu) {
      trigger.type = 'button';
      trigger.id = 'menuFieldSettings';
      trigger.classList.add('field-settings-menu-trigger');
      panel.classList.add('field-settings-from-menu');
      document.body.append(panel);
      const item = menu.adopt(trigger, { label: 'Настройки', before: menu.el.querySelector('.lg-item') });
      menu.adoptShare({ before: item.row });
    } else {
      trigger.classList.add('field-settings-trigger');
      trigger.title = 'Настройки';
      trigger.after(panel);
    }
    trigger.dataset.tsNomirror = '';
    trigger.setAttribute('aria-label', 'Настройки');
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');

    const heading = document.createElement('h2');
    heading.id = 'fieldSettingsTitle';
    heading.textContent = 'Настройки';
    const theme = makeSelect('Тема', 'fieldTheme', themes);
    heading.classList.add('field-setting-global');
    theme.row.classList.add('field-setting-global', 'field-settings-theme');
    panel.prepend(heading, theme.row);

    let effectsSelect;
    if (menu && window.MathhGlass) {
      const setting = makeSelect('Эффекты', 'fieldEffects', effects);
      setting.row.classList.add('field-setting-global');
      theme.row.after(setting.row);
      effectsSelect = setting.select;
      effectsSelect.value = MathhGlass.mode();
      effectsSelect.addEventListener('change', () => MathhGlass.set(effectsSelect.value));
      MathhGlass.onChange(mode => { effectsSelect.value = mode; });
    }

    function restricted() {
      return root.classList.contains('ts-follower');
    }

    function applyTheme(choice) {
      if (restricted()) return;
      const value = choice === 'system' ? (systemTheme.matches ? 'dark' : 'light') : choice;
      if (root.dataset.theme !== value) root.dataset.theme = value;
    }

    function savedTheme() {
      const value = read('theme');
      return value === 'light' || value === 'dark' ? value : 'system';
    }

    let themeChoice = savedTheme();
    theme.select.value = themeChoice;
    theme.select.addEventListener('change', () => {
      themeChoice = theme.select.value;
      write('theme', themeChoice === 'system' ? null : themeChoice);
      applyTheme(themeChoice);
    });
    systemTheme.addEventListener('change', () => {
      if (themeChoice === 'system') applyTheme(themeChoice);
    });
    function syncTheme() {
      themeChoice = theme.select.value = savedTheme();
      applyTheme(themeChoice);
    }

    let syncPaper;
    if (board) {
      const paper = makeSelect('Цвет холста', 'fieldPaper', papers);
      paper.row.classList.add('field-settings-paper');
      theme.row.after(paper.row);
      syncPaper = () => {
        const saved = read(paperKey);
        setPaper(papers.some(preset => preset.id === saved) ? saved : 'auto');
      };
      function setPaper(value) {
        paper.select.value = value;
        if (value === 'auto') delete root.dataset.boardPaper;
        else if (root.dataset.boardPaper !== value) root.dataset.boardPaper = value;
      }
      paper.select.addEventListener('change', () => {
        const value = paper.select.value;
        write(paperKey, value === 'auto' ? null : value);
        setPaper(value);
      });
      syncPaper();
    } else if (window.MathhBg) {
      const background = makeSelect('Фон страницы', 'fieldBackground', MathhBg.presets);
      theme.row.after(background.row);
      background.select.value = MathhBg.get();
      background.select.addEventListener('change', () => MathhBg.set(background.select.value));
      MathhBg.onChange(value => { background.select.value = value; });
    }

    function setOpen(open, returnFocus = false) {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        theme.select.value = themeChoice = savedTheme();
        const firstControl = restricted() ? effectsSelect : theme.select;
        firstControl?.focus({ preventScroll: true });
      } else if (returnFocus) {
        const source = menu ? menu.el.querySelector('.lg-menu-toggle') : trigger;
        source.focus({ preventScroll: true });
      }
    }

    trigger.addEventListener('click', event => {
      // У тренажёров эта же кнопка раньше переключала тему сразу.
      if (!menu) event.stopImmediatePropagation();
      if (menu || !restricted()) setOpen(panel.hidden, !panel.hidden);
    }, true);
    document.addEventListener('pointerdown', event => {
      if (!panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false, true);
      }
    }, true);
    let workspace = root.classList.contains('bd-workspace');
    new MutationObserver(() => {
      const next = root.classList.contains('bd-workspace');
      if ((!menu && restricted()) || (board && (workspace !== next || root.classList.contains('deck-show')))) setOpen(false);
      workspace = next;
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('storage', event => {
      if (event.key === 'theme' || event.key === null) syncTheme();
      if (syncPaper && (event.key === paperKey || event.key === null)) syncPaper();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        syncTheme();
        if (syncPaper) syncPaper();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
