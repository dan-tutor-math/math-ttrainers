/* Одна панель оформления для рабочих областей. Управление листом остаётся у доски. */
(function () {
  'use strict';

  const root = document.documentElement;
  const scriptUrl = document.currentScript.src;
  const styles = new URL('field-settings.css', scriptUrl).href;
  const iconChoices = document.currentScript.hasAttribute('data-icon-choices');
  const accentChoices = document.currentScript.hasAttribute('data-accent-choices');
  const trainerTools = document.currentScript.hasAttribute('data-trainer-tools');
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
  const sectionHints = {
    home: 'Только на главной',
    cabinet: 'В этом окне кабинета, включая расписание, учеников и оплаты',
    boardList: 'Только в меню выбора досок',
    boards: 'Только в открытых досках'
  };
  const effects = [
    { id: 'lite', title: 'Обычные' },
    { id: 'full', title: 'Максимум' }
  ];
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

  // Окно ИИ использует те же переключатели, сохраняя выбор в своём профиле.
  window.MathhFieldChoices = {themes, effects, makeIconGroup};
  if (document.currentScript.hasAttribute('data-choices-only')) return;

  function mountThemeProfile(themeRow, syncChoices) {
    const profile = window.MathhThemeProfile;
    const group = document.createElement('div');
    group.className = 'field-theme-scope field-setting-global';
    themeRow.before(group);
    const titles = {home:'Главная', cabinet:'Кабинет', boardList:'Меню досок', boards:'Раздел «Доски»',
      decks:'Презентации', trainers:'Тренажёры', works:'Работы'};
    const target = makeSelect('Оформление для', 'fieldThemeScope', [
      {id:'section', title:'Этот раздел'}, {id:'board', title:'Только для этой доски'},
      {id:'student', title:'Для ученика'}, {id:'tab', title:'Только в этой вкладке'},
      {id:'home', title:'По умолчанию для новых окон'}
    ], () => {
      chosen = true;
      error.textContent = '';
      if (select.value === 'section' && profile.info().hasTab) profile.reset('tab');
      syncChoices();
    });
    const select = target.row.querySelector('select');
    const source = document.createElement('div');
    source.id = 'fieldThemeScopeSource';
    const reset = document.createElement('button');
    reset.id = 'fieldThemeScopeReset';
    reset.className = 'field-accent-reset';
    reset.type = 'button';
    group.append(target.row, source, reset);
    const error = document.createElement('div');
    error.className = 'field-profile-error field-setting-global';
    error.setAttribute('role', 'status');
    group.after(error);
    let chosen = false, context, revision = 0;
    function scope() { return profile.info().mobile ? 'device' : select.value; }
    function refresh() {
      const info = profile.info();
      const next = JSON.stringify([info.ownerId, info.section, info.boardId]);
      if (next !== context) {
        chosen = false;
        context = next;
        error.textContent = '';
        revision++;
      }
      group.hidden = !info.canWrite || !!window.mathhLinkedAppearance;
      themeRow.parentElement.toggleAttribute('data-readonly-theme', !info.canWrite);
      target.row.hidden = info.mobile;
      for (const option of select.options) {
        option.hidden = option.value === 'board' && !info.board || option.value === 'student' && !info.studentId ||
          option.value === 'tab' && info.board;
        option.disabled = option.hidden;
        if (option.value === 'section') option.textContent = titles[info.section];
        if (option.value === 'student' && info.studentName) option.textContent = 'Для ученика · ' + info.studentName;
      }
      if (!chosen || select.selectedOptions[0]?.disabled)
        select.value = info.board ? 'board' : info.hasTab ? 'tab' : 'section';
      if (info.mobile) source.textContent = 'Оформление на этом телефоне';
      else if (scope() === 'home') source.textContent = 'Для новых окон и вкладок.';
      else if (scope() === 'tab') source.textContent = 'Сохраняется до закрытия вкладки.';
      else if (info.board) source.textContent = info.hasBoard ? 'У этой доски своя тема.'
        : info.hasStudent ? 'На доске тема ученика.' : 'На доске тема раздела.';
      else source.textContent = sectionHints[info.section] || '';
      const dest = scope();
      reset.hidden = !(dest === 'tab' && info.hasTab || dest === 'board' && info.hasBoard || dest === 'student' && info.hasStudent);
      reset.textContent = dest === 'tab' ? 'Вернуться к виду раздела' : dest === 'student' ? 'Вернуть ученику тему раздела'
        : info.hasStudent ? 'Использовать тему ученика' : 'Использовать тему раздела';
    }
    window.addEventListener('mathh:theme-save-error', ({detail}) => {
      if (detail.owner === profile.info().ownerId) error.textContent = 'Не удалось сохранить тему. ' + detail.message;
    });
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
    return {
      refresh, scope, save, get:() => profile.get(scope()),
      write:patch => save(() => profile.write(scope(), patch)),
      open() { chosen = false; }
    };
  }

  function mountAccent(themeRow, editProfile) {
    const accent = window.MathhAccent;
    function customKey() {
      const info = window.MathhThemeProfile?.info();
      if (!info) return 'mathh:accent:lastCustom';
      const scope = editProfile.scope();
      const id = scope === 'student' ? info.studentId : scope === 'board' ? info.boardId : scope === 'device' ? '' : info.section;
      return 'mathh:accent:lastCustom:' + JSON.stringify([info.ownerId, scope, id]);
    }
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'field-accent-picker';
    picker.tabIndex = -1;
    picker.setAttribute('aria-label', 'Выбрать свой оттенок');
    function setAccent(id, color) {
      if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
      if (editProfile) {
        editProfile.write({ accent:id ? { id, color:color || accent.colors[id] } : null });
      } else {
        accent.set(id, color);
      }
    }
    const custom = { id: 'custom', title: 'Свой цвет' };
    const choices = makeIconGroup('Цвет оформления', 'fieldAccent',
      [...MathhCatalog.subjects, custom],
      id => id === 'custom' ? setAccent(id, picker.value) : setAccent(id),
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
      if (picker.showPicker) picker.showPicker();
      else picker.click();
    });
    function applyCustom() {
      if (window.mathhLinkedAppearance || window.MathhThemeProfile?.info().canWrite === false) return;
      if (editProfile?.scope() === 'tab') {
        try { sessionStorage.setItem(customKey(), picker.value); } catch {}
      } else write(customKey(), picker.value);
      setAccent('custom', picker.value);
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
      const phone = window.MathhThemeProfile?.info().mobile;
      reset.textContent = landscapes ? 'Вернуть Полярную тему' : phone ? 'Вернуть синий цвет' : 'Вернуть цвет по предмету';
      let last = current?.id === 'custom' ? current.color : null;
      if (!last) {
        try {
          const storage = editProfile?.scope() === 'tab' ? sessionStorage : localStorage;
          last = storage.getItem(customKey());
        } catch {}
      }
      if (/^#[0-9a-f]{6}$/i.test(last)) {
        picker.value = last;
        row.style.setProperty('--last-accent', last);
      } else {
        picker.value = current?.color || accent.colors[root.dataset.subject] || accent.colors.math;
        row.style.removeProperty('--last-accent');
      }
      choices.setValue(current?.id || (landscapes ? 'math' : null), 'По предмету');
      reset.disabled = !current || phone && current.id === 'math';
    }
    window.addEventListener('mathh-accent-change', sync);
    window.addEventListener('mathh-home-landscape-change', sync);
    sync();
    return sync;
  }

  function mountDarkSettings(themeRow, editProfile) {
    const profile = window.MathhThemeProfile;
    if (!profile?.writeDark || !window.MathhAppearance?.setDark) return;
    const panel = document.createElement('details');
    panel.className = 'field-dark-settings field-setting-global';
    const title = document.createElement('summary');
    title.textContent = 'Настройки тёмной темы';
    const help = document.createElement('div');
    help.className = 'field-dark-hint';
    help.textContent = 'Для всех разделов в тёмной теме';
    panel.append(title, help);
    const controls = [];
    function add(label, key, options) {
      const group = makeIconGroup(label, 'fieldDark' + key[0].toUpperCase() + key.slice(1),
        options.map(([id, title]) => ({id, title})),
        value => editProfile.save(() => profile.writeDark(key, value)),
        option => {
          const label = document.createElement('span');
          label.textContent = option.title;
          return label;
        });
      controls.push([key, group]);
      panel.append(group.row);
    }
    add('Слайды презентаций', 'slides', [['theme','Как интерфейс'], ['light','Светлые']]);
    add('Фон', 'base', [['tone','В тон'], ['graphite','Графит'], ['black','Чёрный']]);
    add('Контраст панелей', 'contrast', [['soft','Мягкий'], ['normal','Обычный'], ['high','Высокий']]);
    themeRow.after(panel);
    let wasDeck;
    return () => {
      const settings = profile.dark();
      for (const [key, group] of controls) group.setValue(settings[key]);
      const deck = profile.info().section === 'decks';
      if (deck !== wasDeck) panel.open = deck;
      wasDeck = deck;
    };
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
      const linked = window.mathhLinkedAppearance?.board;
      const mode = (linked ? linked.taskMode : read(taskModeKey)) || window.MathhLinkedTheme.paperMode(root);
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
      const profile = window.MathhThemeProfile;
      // При своём интерфейсе телефона лист «По теме» сохраняет вид самой доски.
      if (value === 'auto' && profile?.info().mobile && profile.info().board) {
        const mode = profile.get('board').mode;
        root.dataset.boardPaper = mode === 'system' ? (systemTheme.matches ? 'dark' : 'light') : mode;
      } else if (value === 'auto') delete root.dataset.boardPaper;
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
      const linked = window.mathhLinkedAppearance?.board;
      if (linked) { show(linked.paper || 'auto'); return; }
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
    if (window.MathhAppearance?.mobile) {
      window.addEventListener('mathh:theme-profile', sync);
      systemTheme.addEventListener('change', sync);
    }
    window.addEventListener('mathh:board-session-appearance', sync);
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

    if (window.MathhThemeProfile) editProfile = mountThemeProfile(theme.row, syncChoices);
    const syncDark = editProfile && mountDarkSettings(theme.row, editProfile);
    const profile = window.MathhThemeProfile;
    let patternContrast;
    if (background && editProfile && root.hasAttribute('data-home-photo-glass') &&
        window.MathhAppearance?.darkSettings?.({homePatternContrast:'low'})?.homePatternContrast === 'low') {
      patternContrast = makeIconGroup('Контраст узора', 'fieldHomePatternContrast', [
        {id:'low', title:'Низкий'}, {id:'medium', title:'Средний'}, {id:'high', title:'Выраженный'}
      ], value => editProfile.save(() => profile.writeDark('homePatternContrast', value)),
      option => document.createTextNode(option.title));
      patternContrast.row.classList.add('field-settings-pattern-contrast');
      background.row.append(patternContrast.row);
    }
    const syncAccent = (accentChoices || editProfile) && window.MathhCatalog && mountAccent(theme.row, editProfile);
    function syncChoices() {
      editProfile?.refresh();
      syncTheme();
      syncBackground();
      patternContrast?.setValue(profile.dark()?.homePatternContrast || 'low');
      if (syncAccent) syncAccent();
      syncDark?.();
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

  function makeTrainerMotion(panel, frames, duration) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let motion;
    return function move(open, animate, finish) {
      if (!animate || reduced.matches || !panel.animate) {
        motion?.cancel();
        motion = null;
        finish();
        return;
      }
      if (!motion) {
        motion = panel.animate(frames(), { duration, fill: 'both', easing: 'cubic-bezier(.23,1,.32,1)' });
        motion.currentTime = open ? 0 : duration;
      }
      const current = motion;
      current.onfinish = () => {
        if (motion !== current) return;
        finish();
        current.cancel();
        motion = null;
      };
      motion.playbackRate = open ? 1 : -1;
      motion.play();
    };
  }

  // Страницы обновляют счётчик истории и возвращают значок после галочки.
  // Следим только за текстом этих кнопок, не за всем деревом задания.
  function trainerIcons() {
    const history = '<path d="M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6M12 7v5l3 2"/>';
    const inbox = '<path d="M12 3v10m-4-4 4 4 4-4M7 6H5l-3 9v5h20v-5l-3-9h-2M2 15h6l2 2h4l2-2h6"/>';
    const shuffle = '<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3"/>';
    function decorate(el) {
      const node = el.firstChild;
      if (node?.nodeType !== Node.TEXT_NODE) return;
      const match = node.data.match(/^\s*(📥|🕓|🎲)\s*/u);
      if (!match) return;
      const path = match[1] === '📥' ? inbox : match[1] === '🎲' ? shuffle : history;
      if (path === inbox && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.title || 'В подборку');
      node.data = node.data.slice(match[0].length);
      el.insertAdjacentHTML('afterbegin', '<svg class="trainer-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>');
    }
    for (const el of document.querySelectorAll('#basketAddBtn,#calcHistoryBtn,#exampleHistoryToggle,.mode-card.random .mtitle')) {
      decorate(el);
      new MutationObserver(() => decorate(el)).observe(el, {childList:true});
    }
  }

  function mountTrainerTools(settings, closeSettings) {
    const storageKey = 'mathh:trainer-tools-open';
    const toolbar = document.createElement('div');
    toolbar.className = 'trainer-tools';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'trainer-tools-toggle';
    toggle.dataset.tsNomirror = '';
    toggle.setAttribute('aria-label', 'Инструменты тренажёра');
    toggle.setAttribute('aria-controls', 'trainerToolsItems');
    toggle.title = 'Инструменты тренажёра';
    toggle.innerHTML = '<span aria-hidden="true">⋯</span>';
    const list = document.createElement('div');
    list.id = 'trainerToolsItems';
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Инструменты тренажёра');
    toolbar.append(toggle, list);

    const commands = [
      ['#lnBtn', 'Конспект'],
      ['.ts-share-btn', 'Совместный доступ'],
      ['#boardVisibilityToggle', 'Режим доски', 'board'],
      ['#focusToggle', 'Увеличить рабочую область', 'focus'],
      ['#themeToggle', 'Настройки']
    ].map(([selector, label, flag]) => {
      const row = document.createElement('div');
      row.className = 'trainer-tools-item';
      row.hidden = true;
      const caption = document.createElement('span');
      caption.className = 'trainer-tools-label';
      caption.textContent = label;
      caption.setAttribute('aria-hidden', 'true');
      row.append(caption);
      list.append(row);
      return { selector, label, flag, row, button: null };
    });

    function collectButtons() {
      for (const command of commands) {
        if (command.button) continue;
        const button = document.querySelector(command.selector);
        if (!button) continue;
        command.button = button;
        button.setAttribute('aria-label', command.label);
        command.row.prepend(button);
        command.row.hidden = false;
      }
    }

    function syncPressed() {
      for (const { button, flag } of commands) {
        if (button && flag) button.setAttribute('aria-pressed', String(root.dataset[flag] === 'on'));
      }
    }

    const rollMenu = makeTrainerMotion(list, () => {
      // Когда на телефоне список у нижнего края, он всё равно появляется
      // из кнопки вверху, оставляя стрелки над раскрытым списком.
      const offset = toggle.getBoundingClientRect().bottom - list.getBoundingClientRect().top;
      return [
        { transform: 'translateY(' + offset + 'px)', clipPath: 'inset(0 0 100% calc(100% - var(--trainer-tool-size)) round 16px)', opacity: 0 },
        { transform: 'translateY(0)', clipPath: 'inset(0 0 0 0 round 16px)', opacity: 1 }
      ];
    }, 260);

    function setExpanded(open, animate = false) {
      toggle.setAttribute('aria-expanded', String(open));
      list.inert = !open;
      list.hidden = false;
      rollMenu(open, animate, () => { list.hidden = !open; });
    }

    function restoreExpanded() {
      let open = false;
      try { open = sessionStorage.getItem(storageKey) === '1'; } catch (error) {}
      setExpanded(open);
    }

    function changeExpanded(open) {
      setExpanded(open, true);
      // Навигация может открыть другой HTML-файл в этой же вкладке.
      try { sessionStorage.setItem(storageKey, open ? '1' : '0'); } catch (error) {}
    }

    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const notes = () => document.getElementById('lnPop');
    function closeTools() {
      closeSettings();
      notes()?.classList.remove('open');
      changeExpanded(false);
    }

    toggle.addEventListener('click', () => {
      if (isOpen()) closeTools();
      else changeExpanded(true);
    });
    document.addEventListener('click', event => {
      if (!isOpen() || toolbar.contains(event.target) || settings.contains(event.target)) return;
      if (event.target.closest?.('.ts-share-pop, #lnPop, dialog')) return;
      // Кнопки и ссылки могут переключить задание или открыть другую страницу.
      if (event.target.closest?.('button, a[href], input, select, textarea, label, summary, .mode-card, [role="button"], [role="link"], [contenteditable="true"]')) return;
      closeTools();
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
      const notesPanel = notes();
      if (notesPanel?.classList.contains('open')) {
        event.preventDefault();
        notesPanel.classList.remove('open');
        document.getElementById('lnBtn')?.focus();
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      changeExpanded(false);
      toggle.focus({ preventScroll: true });
    });
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      restoreExpanded();
      if (!isOpen()) closeSettings();
    });

    document.body.append(toolbar);
    root.dataset.trainerTools = '';
    trainerIcons();
    collectButtons();
    syncPressed();
    restoreExpanded();
    // Конспект и совместный доступ могут добавить свои кнопки после настроек.
    const observer = new MutationObserver(() => {
      collectButtons();
      if (commands.every(command => command.button)) observer.disconnect();
    });
    if (commands.some(command => !command.button)) observer.observe(document.body, { childList: true });
    new MutationObserver(syncPressed).observe(root, { attributes: true, attributeFilter: ['data-board', 'data-focus'] });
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
    const menu = !trainerTools && window.MathhMenu?.mount();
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

    if (!menu && !Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link => link.href === styles)) {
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
      trigger.classList.add(trainerTools ? 'field-settings-menu-trigger' : 'field-settings-trigger');
      if (trainerTools) panel.classList.add('field-settings-trainer-tools');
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
    const movePanel = (menu || trainerTools) && (
      window.MathhFlyout?.(panel, trigger) || (trainerTools && makeTrainerMotion(panel, () => [
        { transform: 'translateY(-16px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 }
      ], 180))
    );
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
      if (!panel.contains(event.target) && !trigger.contains(event.target)) setOpen(false);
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
    if (trainerTools) mountTrainerTools(panel, () => setOpen(false));
  }

  function start() {
    // Тренажёр показывает кнопку после того, как на ней уже работает открытие настроек.
    mount().finally(() => window.dispatchEvent(new Event('mathh:field-settings-mounted')));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
