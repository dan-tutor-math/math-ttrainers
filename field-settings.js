/* Одна панель оформления для рабочих областей. Управление листом остаётся у доски. */
(function () {
  'use strict';

  const root = document.documentElement;
  const scriptUrl = document.currentScript.src;
  const styles = new URL('field-settings.css', scriptUrl).href;
  const iconChoices = document.currentScript.hasAttribute('data-icon-choices');
  const accentChoices = document.currentScript.hasAttribute('data-accent-choices');
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const themes = [
    { id: 'system', title: 'Как в системе' },
    { id: 'light', title: 'Светлая' },
    { id: 'dark', title: 'Тёмная' }
  ];
  const papers = [
    { id: 'light', title: 'Светлый' },
    { id: 'dark', title: 'Тёмный' },
    { id: 'auto', title: 'По теме' },
    { id: 'custom', title: 'Свой цвет' }
  ];
  const effects = [
    { id: 'lite', title: 'Обычные' },
    { id: 'full', title: 'Максимум' }
  ];
  const changeId = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const paperKey = 'boards:paper';
  const taskModeKey = 'boards:paper:tasks';
  const customPaperKey = 'boards:paper:custom';

  function read(key) {
    try { return localStorage.getItem(key); } catch (error) { return null; }
  }

  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (error) {}
  }

  function makeSelect(label, id, options, onChange) {
    const row = document.createElement('div');
    row.className = 'field-settings-row';
    const caption = document.createElement('label');
    caption.htmlFor = id;
    caption.textContent = label;
    const select = document.createElement('select');
    select.id = id;
    for (const { id: value, title } of options) select.add(new Option(title, value));
    select.addEventListener('change', () => onChange(select.value));
    row.append(caption, select);
    return {
      row,
      setValue(value) { select.value = value; },
      focus() { select.focus({ preventScroll: true }); }
    };
  }

  function optionIcon(option) {
    const symbols = { light: 'theme_light', dark: 'theme_dark', auto: 'book', full: 'effects' };
    if (symbols[option.id]) return MathhIcons.el(symbols[option.id]);
    const icon = document.createElement('span');
    if (option.id === 'system' || option.id === 'lite') {
      const drawing = option.id === 'system'
        ? '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3m-4 0h8"/>'
        : '<path d="M12 3.5c1.3 5.2 3.3 7.2 8.5 8.5-5.2 1.3-7.2 3.3-8.5 8.5-1.3-5.2-3.3-7.2-8.5-8.5 5.2-1.3 7.2-3.3 8.5-8.5Z"/>';
      icon.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + drawing + '</svg>';
    } else {
      icon.className = 'field-pattern';
      icon.dataset.pattern = option.id;
      if (option.img) icon.style.backgroundImage = option.img;
    }
    return icon;
  }

  function makeIconGroup(label, id, options, onChange, renderIcon = optionIcon) {
    const row = document.createElement('div');
    row.className = 'field-icon-row';
    const header = document.createElement('div');
    header.className = 'field-icon-heading';
    const caption = document.createElement('span');
    caption.id = id + 'Label';
    caption.textContent = label;
    const valueLabel = document.createElement('span');
    valueLabel.className = 'field-choice-name';
    valueLabel.setAttribute('aria-hidden', 'true');
    header.append(caption, valueLabel);

    const group = document.createElement('div');
    group.id = id;
    group.className = 'field-icon-group';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-labelledby', caption.id);
    for (const option of options) {
      const tile = document.createElement('label');
      tile.className = 'field-icon-option';
      tile.title = option.title;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = id;
      input.value = option.id;
      input.setAttribute('aria-label', option.title);
      const face = document.createElement('span');
      face.className = 'field-icon-face';
      face.setAttribute('aria-hidden', 'true');
      face.append(renderIcon(option));
      tile.append(input, face);
      group.append(tile);
    }
    group.addEventListener('change', event => {
      valueLabel.textContent = event.target.getAttribute('aria-label');
      onChange(event.target.value);
    });
    row.append(header, group);
    return {
      row,
      setValue(value, emptyLabel) {
        const input = Array.from(group.querySelectorAll('input')).find(choice => choice.value === value);
        if (input) {
          input.checked = true;
          valueLabel.textContent = input.getAttribute('aria-label');
        } else if (emptyLabel) {
          const previous = group.querySelector('input:checked');
          if (previous) previous.checked = false;
          valueLabel.textContent = emptyLabel;
        }
      },
      focus() { group.querySelector('input:checked')?.focus({ preventScroll: true }); }
    };
  }

  function mountThemeProfile(themeRow, boardPage, syncChoices) {
    const profile = window.MathhThemeProfile;
    const group = document.createElement('div');
    group.className = 'field-theme-scope';
    themeRow.before(group);
    const target = makeSelect('Изменять тему', 'fieldThemeScope', [
      { id: 'section', title: 'Раздел «Доски»' },
      { id: 'board', title: 'Только для этой доски' },
      { id: 'student', title: 'Для ученика' }
    ], () => {
      chosenScope = true;
      error.textContent = '';
      syncChoices();
    });
    const select = target.row.querySelector('select');
    const source = document.createElement('div');
    source.id = 'fieldThemeScopeSource';
    const reset = document.createElement('button');
    reset.id = 'fieldThemeScopeReset';
    reset.className = 'field-accent-reset';
    reset.type = 'button';
    const useStudent = document.createElement('button');
    useStudent.className = 'field-accent-reset';
    useStudent.type = 'button';
    useStudent.textContent = 'Использовать тему ученика на этой доске';
    group.append(target.row, source, reset, useStudent);
    const error = document.createElement('div');
    error.className = 'field-profile-error field-setting-global';
    error.setAttribute('role', 'status');
    group.after(error);

    const sharing = document.createElement('label');
    sharing.className = 'field-sharing field-setting-global';
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.setAttribute('role', 'switch');
    const track = document.createElement('span');
    track.className = 'field-switch-track';
    track.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('span');
    const label = document.createElement('span');
    label.id = 'fieldSharingLabel';
    label.textContent = 'Применять везде';
    const hint = document.createElement('small');
    hint.id = 'fieldSharingHint';
    toggle.setAttribute('aria-labelledby', label.id);
    toggle.setAttribute('aria-describedby', hint.id);
    copy.append(label, hint);
    sharing.append(copy, toggle, track);
    themeRow.before(sharing);

    const toast = document.createElement('div');
    toast.className = 'field-theme-toast field-setting-global';
    toast.hidden = true;
    const message = document.createElement('span');
    message.setAttribute('role', 'status');
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.textContent = 'Отменить';
    toast.append(message, undo);
    const surface = themeRow.closest('.field-settings-panel, #tabSettings');
    surface.append(toast);
    let recent = null, timer;
    function clearNotice() {
      if (document.activeElement === undo && sharing.getClientRects().length) toggle.focus({preventScroll:true});
      recent = null;
      clearTimeout(timer);
      toast.hidden = true;
      message.textContent = '';
    }
    function recentId() {
      if (recent && Date.now() < recent.until && profile.info().homeChangeId === recent.id) return recent.id;
      return null;
    }
    toggle.addEventListener('change', () => {
      const undoId = recentId();
      clearNotice();
      save(() => profile.setShared(toggle.checked, undoId));
    });
    undo.addEventListener('click', () => {
      const id = recentId();
      clearNotice();
      if (id) save(() => profile.undo(id));
    });
    window.addEventListener('mathh:theme-save-error', ({detail}) => {
      if (detail.owner === profile.info().ownerId) error.textContent = 'Не удалось сохранить тему. ' + detail.message;
    });
    let boardId, studentId, ownerId, sectionId;
    let chosenScope = false;
    let revision = 0;
    function scope() {
      const info = profile.info();
      if (info.board && select.value !== 'section') {
        return select.value === 'student' && info.studentId ? 'student' : 'board';
      }
      return info.shared ? 'home' : 'section';
    }
    function refresh() {
      const info = profile.info();
      if (boardId !== info.boardId || ownerId !== info.ownerId || sectionId !== info.section) {
        chosenScope = false;
        clearNotice();
        error.textContent = '';
        revision++;
      }
      if (!chosenScope || (select.value === 'student' && !info.studentId)) {
        select.value = info.hasBoard ? 'board' : info.hasStudent ? 'student' : 'section';
      }
      boardId = info.boardId;
      ownerId = info.ownerId;
      sectionId = info.section;
      if (studentId !== info.studentId) revision++;
      studentId = info.studentId;
      themeRow.parentElement.toggleAttribute('data-readonly-theme', info.canWrite === false);
      group.hidden = !boardPage || !info.board || !!window.mathhLinkedAppearance;
      const individual = !group.hidden && select.value !== 'section';
      sharing.hidden = individual || !info.canWrite || !!window.mathhLinkedAppearance;
      toggle.checked = info.shared;
      hint.textContent = info.shared ? 'Тема, цвет и фон страницы'
        : info.section === 'boardList' ? 'Только в меню выбора досок' : 'Тема, цвет и фон этого раздела';
      if (recent && (!recentId() || sharing.hidden)) clearNotice();
      if (group.hidden) return;
      target.row.hidden = !info.canWrite;
      select.options[0].textContent = info.section === 'decks' ? 'Раздел «Презентации»' : 'Раздел «Доски»';
      select.options[2].hidden = !studentId;
      select.options[2].disabled = !studentId;
      select.options[2].textContent = info.studentName ? 'Для ученика · ' + info.studentName : 'Для ученика';
      const editingStudent = scope() === 'student';
      source.textContent = info.scope === 'board' ? 'У этой доски своя тема.'
        : info.scope === 'student' ? 'На доске тема ученика.' : info.scope === 'section' ? 'На доске тема раздела.' : 'На доске общая тема.';
      reset.hidden = !info.canWrite || select.value === 'section' || !(editingStudent ? info.hasStudent : info.hasBoard);
      reset.textContent = editingStudent ? 'Вернуть ученику тему раздела'
        : info.hasStudent ? 'Использовать тему ученика' : 'Использовать тему раздела';
      useStudent.hidden = !info.canWrite || !editingStudent || !info.hasBoard;
    }

    async function save(change) {
      // Ошибка от прежней доски не должна всплывать поверх настроек нового занятия.
      const current = ++revision;
      error.textContent = '';
      try { await change(); }
      catch (reason) {
        if (current === revision) {
          error.textContent = 'Не удалось сохранить тему. ' + (reason?.message || 'Попробуйте ещё раз.');
          syncChoices();
        }
      }
    }
    reset.addEventListener('click', () => save(() => profile.reset(scope())));
    useStudent.addEventListener('click', () => save(() => profile.reset('board')));
    return {
      refresh, scope, get:() => profile.get(scope()),
      write(patch, id = changeId()) {
        const target = scope();
        if (target !== 'home') return save(() => profile.write(target, patch));
        recent = {id, until:Date.now() + 5000};
        clearTimeout(timer);
        timer = setTimeout(clearNotice, 5000);
        const saved = save(() => profile.write('home', patch, id));
        if (recentId()) {
          toast.hidden = false;
          message.textContent = 'Применено везде';
        }
        return saved;
      },
      open() { chosenScope = false; }
    };
  }

  function mountAccent(themeRow, editProfile) {
    const accent = window.MathhAccent;
    const customKey = 'mathh:accent:lastCustom';
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'field-accent-picker';
    picker.tabIndex = -1;
    picker.setAttribute('aria-label', 'Выбрать свой оттенок');
    let pickerChange;
    function setAccent(id, color, change) {
      if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
      if (editProfile) {
        editProfile.write({ accent:id ? { id, color:color || accent.colors[id] } : null }, change);
      } else {
        accent.set(id, color);
      }
    }
    const custom = { id: 'custom', title: 'Свой цвет' };
    const choices = makeIconGroup('Цвет оформления', 'fieldAccent',
      [...MathhCatalog.subjects, custom],
      id => id === 'custom' ? setAccent(id, picker.value, pickerChange) : setAccent(id),
      option => {
        const sample = document.createElement('span');
        sample.className = 'field-accent-sample';
        if (option.id !== 'custom') {
          sample.style.backgroundColor = accent.colors[option.id];
          return sample;
        }
        const label = document.createElement('span');
        label.textContent = option.title;
        const content = document.createDocumentFragment();
        content.append(sample, label);
        return content;
      });
    const row = choices.row;
    row.classList.add('field-settings-accent', 'field-setting-global');
    const customRadio = row.querySelector('input[value="custom"]');
    customRadio.parentElement.classList.add('field-accent-custom');
    customRadio.addEventListener('click', () => {
      // Открытие палитры и окончательный выбор оттенка отменяются одним нажатием.
      pickerChange = changeId();
      if (picker.showPicker) picker.showPicker();
      else picker.click();
    });
    function applyCustom() {
      if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
      if (!editProfile || editProfile.scope() === 'home') write(customKey, picker.value);
      setAccent('custom', picker.value, pickerChange);
      pickerChange = undefined;
    }
    // Пипетка генерирует много input при одном движении. В аккаунт сохраняем
    // выбранный оттенок один раз, когда пользователь закончил выбор.
    picker.addEventListener('input', () => {
      if (editProfile) row.style.setProperty('--last-accent', picker.value);
      else applyCustom();
    });
    picker.addEventListener('change', applyCustom);
    const reset = document.createElement('button');
    reset.className = 'field-accent-reset';
    reset.type = 'button';
    reset.textContent = 'Вернуть цвет по предмету';
    reset.addEventListener('click', () => setAccent(null));
    row.append(picker, reset);
    themeRow.after(row);

    function sync() {
      const appearance = window.mathhLinkedAppearance || editProfile?.get();
      const current = appearance ? appearance.accent : accent.get();
      const landscapes = root.hasAttribute('data-home-landscape') && window.MathhLandscapePalette;
      for (const option of MathhCatalog.subjects) {
        const radio = row.querySelector('input[value="' + option.id + '"]');
        const name = landscapes?.[option.id]?.name || option.title;
        radio.setAttribute('aria-label', name);
        radio.parentElement.title = name;
      }
      row.querySelector('#fieldAccentLabel').textContent = landscapes ? 'Палитра и пейзаж' : 'Цвет оформления';
      reset.textContent = landscapes ? 'Вернуть Полярную тему' : 'Вернуть цвет по предмету';
      const last = current?.id === 'custom' ? current.color
        : (!editProfile || editProfile.scope() === 'home') && read(customKey);
      if (/^#[0-9a-f]{6}$/i.test(last)) {
        picker.value = last;
        row.style.setProperty('--last-accent', last);
      } else {
        picker.value = current?.color || accent.colors[root.dataset.subject] || accent.colors.math;
        row.style.removeProperty('--last-accent');
      }
      choices.setValue(current?.id || (landscapes ? 'math' : null), 'По предмету');
      reset.disabled = !current;
    }
    window.addEventListener('mathh-accent-change', sync);
    window.addEventListener('mathh-home-landscape-change', sync);
    sync();
    return sync;
  }

  function mountPaper(afterRow) {
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.tabIndex = -1;
    picker.className = 'field-paper-picker';
    picker.setAttribute('aria-label', 'Выбрать цвет холста');
    let lastColor = null;
    const paper = makeIconGroup('Цвет холста', 'fieldPaper', papers, selectMode, option => {
      const sample = document.createElement('span');
      sample.className = 'field-paper-sample';
      sample.dataset.sample = option.id;
      const caption = document.createElement('small');
      caption.textContent = option.title;
      const content = document.createDocumentFragment();
      content.append(sample, caption);
      return content;
    });
    paper.row.classList.add('field-settings-paper');
    paper.row.append(picker);
    const taskMode = makeIconGroup('Цвет добавляемых заданий', 'fieldTaskMode', papers.slice(0, 2), mode => {
      write(taskModeKey, mode);
      syncTaskMode();
    }, option => document.createTextNode(option.title));
    taskMode.row.classList.add('field-settings-task-mode');
    afterRow.after(paper.row, taskMode.row);
    paper.row.querySelector('input[value="custom"]').addEventListener('click', () => {
      // Палитра открывается тем же нажатием, в том числе при повторном выборе.
      selectMode('custom');
      if (picker.showPicker) picker.showPicker();
      else picker.click();
    });
    picker.addEventListener('input', () => choose(picker.value));
    picker.addEventListener('change', () => choose(picker.value));

    const isColor = value => /^#[0-9a-f]{6}$/i.test(value);
    function syncTaskMode() {
      const mode = read(taskModeKey) || window.MathhLinkedTheme.paperMode(root);
      if (root.dataset.taskTheme !== mode) root.dataset.taskTheme = mode;
      taskMode.setValue(mode);
    }
    new MutationObserver(syncTaskMode).observe(root, {attributes:true, attributeFilter:['data-theme', 'data-board-paper']});
    function show(value) {
      if (isColor(value)) {
        lastColor = value;
        picker.value = value;
        root.style.setProperty('--custom-sheet', value);
        if (root.dataset.boardPaper !== value) root.dataset.boardPaper = value;
        root.style.setProperty('--custom-sheet-pencil', window.MathhLinkedTheme.paperMode(root) === 'light' ? 'var(--pencil-light)' : 'var(--pencil-dark)');
        paper.row.style.setProperty('--last-paper', value);
        paper.setValue('custom');
      } else {
        paper.setValue(value);
      }
      if (value === 'auto') delete root.dataset.boardPaper;
      else if (root.dataset.boardPaper !== value) root.dataset.boardPaper = value;
      syncTaskMode();
    }

    function selectMode(mode) {
      if (mode !== 'custom') return choose(mode);
      const style = getComputedStyle(root);
      const sheet = style.getPropertyValue('--board-sheet') || style.getPropertyValue('--paper');
      choose(lastColor || sheet.trim());
    }

    function choose(value) {
      // Новый лист начинает с собственного режима. При перетаскивании палитры
      // сохраняем ручной выбор, сделанный для своего цвета.
      const previous = read(paperKey) || 'auto';
      if (value !== previous && !(isColor(previous) && isColor(value))) write(taskModeKey, null);
      if (isColor(value)) write(customPaperKey, value);
      write(paperKey, value === 'auto' ? null : value);
      show(value);
    }

    function sync() {
      const saved = read(paperKey);
      const remembered = read(customPaperKey);
      lastColor = isColor(remembered) ? remembered : null;
      if (lastColor) {
        picker.value = lastColor;
        paper.row.style.setProperty('--last-paper', lastColor);
      } else {
        paper.row.style.removeProperty('--last-paper');
      }
      // Старый оттенок остаётся доступен как свой цвет при первом открытии.
      const legacy = { neutral: ['#ffffff', '#22242b'], warm: ['#fff3e0', '#2b231e'], cool: ['#eaf2fa', '#162439'] };
      if (Object.hasOwn(legacy, saved)) {
        // Цвет бумаги хранится на устройство. При первом открытии старое значение
        // должно превратиться в один оттенок и на тёмной, и на светлой доске.
        const mode = window.MathhThemeProfile?.get('home').mode || read('theme') || 'system';
        const dark = mode === 'dark' || (mode === 'system' && systemTheme.matches);
        choose(legacy[saved][dark ? 1 : 0]);
      } else {
        show(isColor(saved) || saved === 'light' || saved === 'dark' ? saved : 'auto');
      }
    }
    sync();
    return sync;
  }

  function restricted() {
    return root.classList.contains('ts-follower');
  }

  function mountControls(panel, board, showEffects) {
    const makeControl = iconChoices ? makeIconGroup : makeSelect;
    let editProfile;
    let themeChoice = savedTheme();
    const theme = makeControl('Тема', 'fieldTheme', themes, choice => {
      if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
      themeChoice = choice;
      if (editProfile) editProfile.write({ mode:choice });
      else {
        write('theme', choice === 'system' ? null : choice);
        applyTheme(choice);
      }
    });
    theme.setValue(themeChoice);
    theme.row.classList.add('field-setting-global', 'field-settings-theme');
    panel.prepend(theme.row);

    let effectsControl;
    if (showEffects && window.MathhGlass) {
      effectsControl = makeControl('Эффекты', 'fieldEffects', effects, mode => MathhGlass.set(mode));
      effectsControl.row.classList.add('field-setting-global');
      theme.row.after(effectsControl.row);
      effectsControl.setValue(MathhGlass.mode());
      MathhGlass.onChange(effectsControl.setValue);
    }

    function applyTheme(choice) {
      if (restricted()) return;
      const value = choice === 'system' ? (systemTheme.matches ? 'dark' : 'light') : choice;
      if (root.dataset.theme !== value) root.dataset.theme = value;
    }

    function savedTheme() {
      const appearance = window.mathhLinkedAppearance || editProfile?.get();
      if (appearance) return appearance.mode;
      const value = read('theme');
      return value === 'light' || value === 'dark' ? value : 'system';
    }

    systemTheme.addEventListener('change', () => {
      if (!editProfile && !window.mathhLinkedAppearance && themeChoice === 'system') applyTheme(themeChoice);
    });
    function syncTheme() {
      themeChoice = savedTheme();
      theme.setValue(themeChoice);
      // Эффективную тему доски вычисляет профиль. В настройках можно тем временем
      // редактировать тему ученика, даже если у этой доски своё оформление.
      if (!editProfile && !window.mathhLinkedAppearance) applyTheme(themeChoice);
    }

    let syncPaper;
    let gridPattern;
    if (board) {
      const afterRow = effectsControl?.row || theme.row;
      gridPattern = makeIconGroup('Разметка холста', 'fieldGridPattern',
        MathhBg.presets.filter(option => BOARD_GRID_PATTERNS.includes(option.id)), setBoardGridPattern);
      gridPattern.row.classList.add('field-settings-grid-pattern');
      afterRow.after(gridPattern.row);
      syncPaper = mountPaper(afterRow);
    }
    let background;
    function syncBackground() {
      if (background) background.setValue(editProfile?.get().background || MathhBg.get());
    }
    if (window.MathhBg) {
      background = makeControl('Фон страницы', 'fieldBackground', MathhBg.presets, value => {
        if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
        if (editProfile) editProfile.write({background:value});
        else MathhBg.set(value);
      });
      background.row.classList.add('field-setting-global', 'field-settings-background');
      theme.row.after(background.row);
      MathhBg.onChange(syncBackground);
    }

    if (window.MathhThemeProfile) editProfile = mountThemeProfile(theme.row, board, syncChoices);
    const syncAccent = (accentChoices || editProfile) && window.MathhCatalog && mountAccent(theme.row, editProfile);
    function syncChoices() {
      editProfile?.refresh();
      syncTheme();
      syncBackground();
      if (syncAccent) syncAccent();
    }
    syncChoices();
    window.addEventListener('mathh:theme-profile', syncChoices);
    window.addEventListener('mathh:linked-theme', syncChoices);
    window.addEventListener('storage', event => {
      if (event.key === 'theme' || event.key === null) syncTheme();
      if (syncPaper && (event.key === paperKey || event.key === customPaperKey || event.key === taskModeKey || event.key === null)) syncPaper();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        syncTheme();
        if (syncPaper) syncPaper();
      }
    });
    return function focusChoices() {
      editProfile?.open();
      syncChoices();
      if (gridPattern) gridPattern.setValue(boardGridPattern(window.getCurrentBoard()));
      const firstControl = restricted() || window.mathhLinkedAppearance ? effectsControl : theme;
      firstControl?.focus();
    };
  }

  // Обычные тренажёры подгружают панель после своих скриптов. Подключаем
  // только отсутствующие модули, чтобы использовать уже открытый вход.
  function loadScript(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(name + '.js', scriptUrl);
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  async function mount() {
    if (window.__boardViewer) return;
    const inline = document.querySelector('[data-field-settings-inline]');
    if (inline) {
      if (iconChoices) inline.classList.add('field-settings-icons');
      mountControls(inline, null, true);
      return;
    }
    const board = document.getElementById('screenBoard');
    const menu = window.MathhMenu?.mount();
    const trigger = menu ? document.createElement('button') : document.querySelector('#themeToggle.theme-toggle, [data-field-settings-trigger]');
    if (!trigger) return;
    if (!window.MathhBg) await loadScript('bg-style');
    if (!window.MathhThemeProfile) {
      if (!window.SUPABASE_CONFIG) await loadScript('supabase-config');
      const dependencies = [];
      if (!window.supabase) dependencies.push(loadScript('supabase-js.umd'));
      if (!window.CabinetCloud) dependencies.push(loadScript('cabinet-cloud'));
      if (!window.MathhCatalog) dependencies.push(loadScript('subjects-catalog'));
      if (iconChoices && !window.MathhIcons) dependencies.push(loadScript('mathh-icons'));
      await Promise.all(dependencies);
      await loadScript('mathh-theme-profile');
    }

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
      menu.el.append(panel);
      const item = menu.adopt(trigger, { label: 'Настройки', keepOpen: true, before: menu.el.querySelector('.lg-item') });
      menu.adoptShare({ before: item.row });
    } else {
      trigger.classList.add('field-settings-trigger');
      if (trigger.hasAttribute('data-field-settings-trigger')) trigger.replaceChildren();
      trigger.title = 'Настройки';
      document.body.append(panel);
    }
    trigger.dataset.tsNomirror = '';
    trigger.setAttribute('aria-label', 'Настройки');
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');

    const scrollArea = board ? document.getElementById('bdSettingsScroll') : panel;
    if (iconChoices) panel.classList.add('field-settings-icons');
    const focusChoices = mountControls(scrollArea, board, !!menu);
    const heading = document.createElement('h2');
    heading.id = 'fieldSettingsTitle';
    heading.className = 'field-setting-global';
    heading.textContent = 'Настройки';
    scrollArea.prepend(heading);
    const movePanel = menu && window.MathhFlyout?.(panel, trigger);
    function showPanel(open, animate) {
      if (!movePanel) { panel.hidden = !open; return; }
      panel.hidden = false;
      panel.inert = !open;
      movePanel(open, animate, () => { panel.hidden = trigger.getAttribute('aria-expanded') === 'false'; });
    }

    function setOpen(open, returnFocus = false, animate = true) {
      if ((trigger.getAttribute('aria-expanded') === 'true') === open) return;
      trigger.setAttribute('aria-expanded', String(open));
      if (!open && returnFocus) trigger.focus({ preventScroll: true });
      showPanel(open, animate);
      if (open) {
        focusChoices();
        scrollArea.scrollTop = 0;
      }
    }

    trigger.addEventListener('click', event => {
      // У тренажёров эта же кнопка раньше переключала тему сразу.
      if (!menu) event.stopImmediatePropagation();
      const open = trigger.getAttribute('aria-expanded') !== 'true';
      if (menu || !restricted()) setOpen(open, !open, event.detail !== 0);
    }, true);
    function closeOutside(event) {
      if (!panel.contains(event.target) && !trigger.contains(event.target) && !event.target.closest('.field-theme-toast')) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    // Клавиатурный выбор соседней команды также закрывает дочернюю панель.
    if (menu) {
      menu.el.addEventListener('click', closeOutside, true);
      new MutationObserver(() => {
        if (!menu.el.classList.contains('is-open')) setOpen(false);
      }).observe(menu.el, { attributes: true, attributeFilter: ['class'] });
    }
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false, true, false);
      }
    }, true);
    let workspace = root.classList.contains('bd-workspace');
    new MutationObserver(() => {
      const next = root.classList.contains('bd-workspace');
      if ((!menu && restricted()) || (board && (workspace !== next || root.classList.contains('deck-show')))) setOpen(false);
      workspace = next;
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
