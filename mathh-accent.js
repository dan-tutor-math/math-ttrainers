/* Общий цвет интерфейса хранится на этом устройстве. Страницы сохраняют свои
   исходные стили, чтобы возврат к выбору по предмету работал и в открытой вкладке. */
(function () {
  'use strict';
  if (window.MathhAccent) return;

  const key = 'mathh:accent:v1';
  const root = document.documentElement;
  const colors = Object.freeze({
    math: '#1e6fc2', inf: '#1592a5', phys: '#c8621f',
    rus: '#c2405f', soc: '#24896a', eng: '#7a52b8'
  });
  const buttonColors = {
    math: '#004c99', inf: '#0b6577', phys: '#a3480f',
    rus: '#9e2a47', soc: '#17694f', eng: '#5b3596'
  };

  function choice(id, color) {
    if (Object.hasOwn(colors, id)) return {id, color: colors[id]};
    if (id === 'custom' && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      return {id, color: color.toLowerCase()};
    }
    return null;
  }

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && choice(value.id, value.color);
    } catch { return null; }
  }

  function channels(color) {
    return [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  }

  function mix(color, base, portion) {
    const target = channels(base);
    return '#' + channels(color).map((value, i) =>
      Math.round(value + (target[i] - value) * portion).toString(16).padStart(2, '0')).join('');
  }

  function brightness(color) {
    return channels(color).reduce((sum, channel, i) => {
      const c = channel / 255;
      const linear = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      return sum + linear * [.2126, .7152, .0722][i];
    }, 0);
  }

  function legible(color, background, direction, target = 4.65) {
    const surface = brightness(background);
    for (let i = 0; i <= 100; i += 2) {
      const result = mix(color, direction, i / 100);
      const value = brightness(result);
      if ((Math.max(value, surface) + .05) / (Math.min(value, surface) + .05) >= target) return result;
    }
    return direction;
  }

  const style = document.createElement('style');
  style.id = 'mathh-accent-colors';
  document.head.append(style);
  const rim = document.createElement('link');
  rim.rel = 'stylesheet';
  rim.href = new URL('mathh-glass-rim.css', document.currentScript.src).href;
  rim.media = 'screen';
  document.head.append(rim);
  const scope = 'html[data-mathh-accent]';
  // У кабинета и панели ученика свои поверхности и правила контраста.
  const sharedText = !/\/(?:cabinet|stage)(?:\.html)?\/?$/.test(location.pathname);
  if (sharedText) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('mathh-dark-text.css', document.currentScript.src).href;
    sheet.media = 'screen';
    document.head.append(sheet);
  }
  const board = /\/boards(?:\.html)?\/?$/.test(location.pathname);
  function paletteValues(selected, dark) {
    const color = selected.color;
    const source = buttonColors[selected.id] || color;
    // У выбранного пользователем оттенка может быть любая яркость. Заливка
    // рассчитана под белую надпись, а цвет ссылки — под поверхность интерфейса.
    const bg = mix(color, dark ? '#0c0e13' : '#f5f6f7', dark ? .94 : .96);
    const onWhite = legible(dark ? mix(color, '#ffffff', .12) : source, '#ffffff', '#000000');
    // Чёрная кнопка с белыми буквами читается, но теряет границу на тёмном фоне.
    const fill = dark ? legible(onWhite, bg, '#ffffff', 3.25) : onWhite;
    const pressed = mix(fill, '#000000', .16);
    const active = dark ? legible(pressed, bg, '#ffffff', 3.05) : pressed;
    const card = mix(color, dark ? '#20232a' : '#ffffff', dark ? .88 : .985);
    const text = legible(dark ? color : source, dark ? card : '#e5e7e9', dark ? '#ffffff' : '#000000');
    // Белый оттенок на светлом фоне и чёрный на тёмном тоже должны
    // различаться в сетке, наведении и индикаторах.
    const tint = mix(color, text, .55);
    // На белом акценте свечение и две линии сетки могут накладываться под подписью.
    const softDark = dark && sharedText;
    const grid = mix(tint, bg, softDark ? .9 : dark ? .78 : .86);
    const rgb = channels(tint).join(',');
    const soft = opacity => 'rgba(' + rgb + ',' + opacity + ')';
    const vars = {
      '--ink': fill, '--ink-active': active, '--ink-2': legible(mix(fill, color, .4), '#ffffff', '#000000'),
      '--mathh-accent-text': text, '--ink-text': text, '--subject-color': color,
      '--accent': fill, '--lesson-action-bg': fill,
      '--bg': bg, '--bgp-line': grid, '--card': card,
      '--glass': softSurface(color, dark, .66), '--glass-strong': softSurface(color, dark, .88),
      '--blob-1': soft(softDark ? .12 : dark ? .20 : .15), '--blob-2': soft(softDark ? .07 : dark ? .12 : .08),
      '--hl': soft(dark ? .26 : .14), '--hl-06': soft(dark ? .10 : .06),
      '--hl-10': soft(dark ? .16 : .10), '--hl-14': soft(dark ? .26 : .14),
      '--hl-18': soft(dark ? .29 : .18), '--hl-28': soft(dark ? .45 : .28), '--hl-35': soft(dark ? .5 : .35),
      '--hover-1': soft(dark ? .10 : .06), '--hover-2': soft(dark ? .16 : .10),
      '--ej-ink': text, '--ej-soft': soft(dark ? .14 : .08), '--ej-dot': tint,
      '--cab-window': card, '--cab-bg': bg, '--mathh-accent-grid': grid,
      '--stage-bg': mix(color, '#1b1d22', .90),
      '--bar-bg': mix(color, '#181a1f', .88), '--bar-active': soft(.48)
    };
    // Доска и слайды читают --grid как цвет бумаги в редакторе и при экспорте.
    if (!board) vars['--grid'] = grid;
    return vars;
  }
  function variables(selected, dark) {
    return Object.entries(paletteValues(selected, dark)).map(([name,value]) => name + ':' + value + '!important').join(';');
  }

  function softSurface(color, dark, opacity) {
    const tint = mix(color, dark ? '#22252c' : '#ffffff', dark ? .88 : .98);
    return 'rgba(' + channels(tint).join(',') + ',' + opacity + ')';
  }

  // В старых стилях один --ink задаёт и заливку кнопки, и цвет ссылки.
  // При отсутствии текстового цвета остаётся исходная заливка страницы.
  const processed = new WeakSet();
  function adjustText(rules) {
    for (const rule of rules) {
      if (rule.cssRules?.length) adjustText(rule.cssRules);
      if (!rule.selectorText || !rule.style) continue;
      const color = rule.style.getPropertyValue('color').trim();
      if (!/^var\(\s*--ink\s*(?:,[^)]*)?\)$/.test(color)) continue;
      const personalText = 'var(--mathh-accent-text,' + color + ')';
      rule.style.setProperty('color', sharedText ? 'var(--mathh-control-text,' + personalText + ')' : personalText,
        rule.style.getPropertyPriority('color'));
    }
  }

  function needsTextRules() { return selected || (sharedText && root.dataset.theme === 'dark'); }

  function adjustSheet(sheet) {
    if (!needsTextRules() || !sheet || processed.has(sheet) || sheet.ownerNode === style) return;
    if (sheet.href && new URL(sheet.href).origin !== location.origin) return;
    try {
      adjustText(sheet.cssRules);
      processed.add(sheet);
    } catch { /* У внешних таблиц и ещё загружаемых стилей cssRules недоступны. */ }
  }

  function adjustSheets() {
    if (needsTextRules()) Array.from(document.styleSheets).forEach(adjustSheet);
  }

  // В редакторе досок, презентаций и в панели сессии стили появляются по мере открытия.
  const sheetObserver = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeName === 'STYLE') adjustSheet(node.sheet);
      }
    }
  });
  function watchStyles() {
    sheetObserver.disconnect();
    if (!needsTextRules()) return;
    sheetObserver.observe(document.head, {childList:true});
    if (document.body) sheetObserver.observe(document.body, {childList:true});
    adjustSheets();
  }

  // Явно заданные фон и контраст действуют и без выбранной палитры.
  // В исходном режиме оставляем все цвета страницы как были.
  function darkSettings(value) {
    return {
      slides: value?.slides === 'light' ? 'light' : 'theme',
      base: ['black', 'graphite'].includes(value?.base) ? value.base : 'tone',
      contrast: ['soft', 'high'].includes(value?.contrast) ? value.contrast : 'normal',
      ...(['low', 'medium', 'high'].includes(value?.homePatternContrast) &&
        {homePatternContrast:value.homePatternContrast})
    };
  }
  let dark = darkSettings();
  function setDark(value) {
    const next = darkSettings(value);
    if (dark.base === next.base && dark.contrast === next.contrast && dark.slides === next.slides &&
        dark.homePatternContrast === next.homePatternContrast) return;
    dark = next;
    if (dark.slides === 'light') root.dataset.darkSlides = 'light';
    else delete root.dataset.darkSlides;
    paint();
    window.dispatchEvent(new CustomEvent('mathh-accent-change'));
  }
  function darkValues(dark, selected) {
    if (dark.base === 'tone' && dark.contrast === 'normal') return {};
    const tone = selected?.color || colors.math;
    const bg = dark.base === 'black' ? '#000000' : dark.base === 'graphite' ? '#141519' : mix(tone, '#0c0e13', .94);
    const strength = {soft:.066, normal:.113, high:.18}[dark.contrast];
    const card = mix(bg, dark.base === 'tone' ? mix(tone, '#ffffff', .84) : '#ffffff', strength);
    const rgb = channels(card).join(',');
    const values = {
      '--bg':bg, '--cab-bg':bg, '--card':card, '--cab-window':card,
      '--glass':'rgba('+rgb+',.84)', '--glass-strong':'rgba('+rgb+',.96)',
      '--glass-border':'rgba(255,255,255,'+({soft:.08, normal:.14, high:.26}[dark.contrast])+')'
    };
    if (dark.base !== 'tone') {
      values['--blob-1'] = values['--blob-2'] = 'transparent';
    }
    // Акцентные ссылки должны оставаться читаемыми и на более светлой панели.
    const text = legible(tone, card, '#ffffff');
    values['--mathh-accent-text'] = values['--ink-text'] = text;
    return values;
  }

  let personal = read();
  let selected = personal;
  let boardAccent;
  function taskAccent() { return boardAccent === undefined ? selected : boardAccent; }
  let previewing = false;
  if (sharedText) {
    new MutationObserver(watchStyles).observe(root, {attributes:true, attributeFilter:['data-theme']});
  }
  function paint() {
    if (!selected) {
      delete root.dataset.mathhAccent;
      style.textContent = '';
    } else {
      root.dataset.mathhAccent = selected.id;
      style.textContent = scope + '{' + variables(selected, false) + '}' +
        scope + '[data-theme="dark"]{' + variables(selected, true) + '}' +
        // Кабинет задаёт --cab-subject прямо на body; после сброса снова
        // применяется его сохранённый локальный цвет. У меню экзамена тоже свои токены.
        scope + ' body{--cab-subject:' + selected.color + '!important;--bgp-line:var(--mathh-accent-grid)!important}' +
        scope + ' #examJumpMenu{--ej-ink:var(--mathh-accent-text)!important;--ej-soft:var(--hl-10)!important;' +
          '--ej-dot:var(--mathh-accent-text)!important;background:var(--card)}' +
        scope + ' #examJumpMenu .exam-jump-subjects{background:var(--hover-1)}' +
        scope + ' .exam-vb-pop{background:var(--card)}';
    }
    const surfaces = Object.entries(darkValues(dark, selected));
    if (surfaces.length) style.textContent += 'html:root[data-theme="dark"]{' +
      surfaces.map(([k,v]) => k+':'+v+'!important').join(';') + '}';
    const patternStrength = {medium:11, high:18}[dark.homePatternContrast];
    if (patternStrength) {
      // Подмешиваем светлый оттенок палитры только к разметке страницы.
      style.textContent += 'html[data-home-photo-glass][data-theme="dark"] body{' +
        '--bgp-render-line:color-mix(in srgb,color-mix(in srgb,var(--ink) 38%,var(--pencil)) ' +
        patternStrength + '%,var(--bgp-line))}';
    }
    const card = board && taskAccent();
    if (card) style.textContent += '#bdTaskLayer{' + variables(card, false) +
      '}#bdTaskLayer[data-theme="dark"]{' + variables(card, true) + '}';
    watchStyles();
  }

  function apply(next) {
    if (selected?.id === next?.id && selected?.color === next?.color) return;
    selected = next;
    paint();
    window.dispatchEvent(new CustomEvent('mathh-accent-change'));
  }

  function applyPersonal(next) {
    personal = next;
    if (!previewing) apply(next);
  }

  window.MathhAccent = {
    colors, taskAccent,
    windowColors(accent, isDark, settings) {
      const palette = choice(accent.id, accent.color) || choice('math');
      return {...paletteValues(palette, isDark), ...(isDark ? darkValues(darkSettings(settings), palette) : {})};
    },
    setBoardAccent(value) {
      if (!board || (boardAccent === undefined) === (value === undefined) &&
          boardAccent?.id === value?.id && boardAccent?.color === value?.color) return;
      boardAccent = value;
      paint();
    },
    get: () => selected ? {...selected} : null,
    preview(value) {
      // null — учитель выбрал цвет по предмету. Без значения возвращаем
      // личное оформление ученика, в том числе изменённое в другой вкладке.
      const next = value && choice(value.id, value.color);
      previewing = value === null || !!next;
      apply(previewing ? next : personal);
    },
    set(id, color) {
      const next = choice(id, color);
      if (id !== null && !next) return;
      try {
        if (next) localStorage.setItem(key, JSON.stringify(next));
        else localStorage.removeItem(key);
      } catch { /* Выбор работает в текущей вкладке и при выключенном хранилище. */ }
      applyPersonal(next);
    }
  };
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) applyPersonal(read());
  });
  window.addEventListener('pageshow', event => { if (event.persisted) applyPersonal(read()); });
  document.addEventListener('load', event => {
    if (event.target.tagName === 'LINK') adjustSheet(event.target.sheet);
  }, true);
  document.addEventListener('DOMContentLoaded', watchStyles, {once:true});
  // Этот файл уже в head всех рабочих страниц. До входа и загрузки панели
  // берём сохранённый вид того же окна, чтобы не показывать промежуточную тему.
  const prefix = 'mathh:theme-profile:v1:';
  const page = location.pathname.split('/').pop().replace(/\.html$/, '');
  const section = ({'':'home', index:'home', updates:'home', cabinet:root.hasAttribute('data-experimental-cabinet') ? 'home' : 'cabinet', works:'works', work:'works',
    'deck-guide':'decks', boards:'boardList'})[page] || 'trainers';
  let mobile = /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) || navigator.userAgentData?.mobile === true;
  try {
    // Запрос настольной версии на телефоне не должен менять место сохранения.
    if (mobile) localStorage.setItem(prefix + 'phone', '1');
    else mobile = localStorage.getItem(prefix + 'phone') === '1';
  } catch {}
  function storageFor(scope) { return scope === 'device' ? localStorage : sessionStorage; }
  function appearanceKey(owner, scope) { return prefix + scope + ':' + (owner || 'guest'); }
  function stored(owner, scope) {
    try { return JSON.parse(storageFor(scope).getItem(appearanceKey(owner, scope))); } catch { return null; }
  }
  function store(owner, scope, value) {
    const key = appearanceKey(owner, scope);
    const storage = storageFor(scope);
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  }
  let lastOwner = null;
  try {
    const confirmed = localStorage.getItem(prefix + 'lastOwner');
    lastOwner = confirmed === null ? JSON.parse(localStorage.getItem(prefix + 'mirror'))?.owner || null : JSON.parse(confirmed);
    // Окно, открытое ссылкой с opener, получает копию sessionStorage родителя.
    if (window === window.top && window.opener && history.length <= 1 &&
        performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith(prefix + 'tab:') || key.startsWith(prefix + 'view:')) sessionStorage.removeItem(key);
      }
    }
  } catch {}
  // Даже при исходном режиме «по предмету» у телефона одна палитра на весь интерфейс.
  const phoneDefault = {id:'math', color:colors.math};
  window.MathhAppearance = {mobile, phoneDefault, section, stored, store, appearanceKey, lastOwner, darkSettings, setDark,
    rememberOwner(id) {
      this.lastOwner = id;
      try { localStorage.setItem(prefix + 'lastOwner', JSON.stringify(id)); } catch {}
    }
  };
  if (window === window.top && page !== 'stage' && !(page === 'boards' && new URLSearchParams(location.search).has('s'))) {
    let cached;
    try { cached = JSON.parse(localStorage.getItem(prefix + 'data:' + (lastOwner || 'guest'))); } catch {}
    setDark(cached?.dark);
    let firstSection = section, boardFields = {}, studentFields = {};
    if (page === 'boards') {
      const id = new URLSearchParams(location.hash.slice(1)).get('board');
      if (id) {
        const previous = stored(lastOwner, 'view:board:' + id);
        firstSection = previous?.section || 'boards';
        const boardId = previous?.boardId || id;
        boardFields = cached?.boards?.[boardId] || cached?.boards?.[id];
        let links;
        try { links = JSON.parse(localStorage.getItem(prefix + 'links:' + lastOwner)); } catch {}
        studentFields = cached?.students?.[links?.[boardId]?.id];
      }
    }
    const base = cached?.home;
    const cachedView = stored(lastOwner, 'view:' + firstSection);
    const openingBoard = page === 'boards' && firstSection !== 'boardList';
    const tab = !openingBoard && stored(lastOwner, 'tab:standalone');
    let phoneSeed = base;
    if (mobile && !phoneSeed) {
      let mode = 'system';
      try { mode = localStorage.getItem('theme') || mode; } catch {}
      phoneSeed = {mode, accent:personal};
    }
    const initial = mobile ? {...phoneSeed, ...stored(lastOwner, 'device')}
      : tab || (base || cachedView ? {...base, ...cached?.sections?.[firstSection], ...cachedView, ...studentFields, ...boardFields} : null);
    if (mobile && initial && !initial.accent) initial.accent = phoneDefault;
    window.MathhAppearance.initial = initial;
    if (initial) {
      function firstPaint() {
        if (window.mathhLinkedAppearance || root.classList.contains('ts-follower') ||
            (window.MathhThemeProfile && !window.MathhThemeProfile.info().loading)) return;
        const mode = initial.mode === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : initial.mode;
        if (mode && root.dataset.theme !== mode) root.dataset.theme = mode;
        window.MathhAccent.preview(initial.accent);
      }
      firstPaint();
      const observer = new MutationObserver(firstPaint);
      observer.observe(root, {attributes:true, attributeFilter:['data-theme']});
      window.addEventListener('mathh:theme-profile', () => {
        if (!window.MathhThemeProfile.info().loading) observer.disconnect();
      });
    }
  }
  paint();
})();

// Общая точка входа для верхнего окна. Приглашение на доске принимает
// сама страница до загрузки остальных скриптов. В кадрах меню нет.
if (self === top && isSecureContext && !/\/(?:boards|work|stage|lesson|font-check|soc_oge_long)\.html$/.test(location.pathname)) {
  // Секрет приглашения не передаётся серверу страниц и убирается до запуска чата.
  const localInvite = /\/(?:index\.html)?$/.test(location.pathname) && !location.search &&
    /^#qwen35=([a-zA-Z0-9_-]{43})$/.exec(location.hash);
  if (localInvite) history.replaceState(history.state, '', location.pathname);
  // Убираем временный пропуск ещё до старта кабинета и загрузки остальных скриптов.
  const macInvite = location.origin === 'https://dan-tutor-math.github.io' &&
    location.pathname === '/math-ttrainers/index.html' && /^#nemo-mac=([a-f0-9]{64}|off)$/.exec(location.hash);
  if (macInvite) history.replaceState(history.state, '', location.pathname + location.search);
  window.addEventListener('load', () => {
    if (window.MathhDemo?.active || window.__boardViewer || window.name === 'tsStageFrame' ||
        /[?&](?:s|card|embed|bdgen|guest|viewer|demo)=/.test(location.search)) return;
    // Главная публикует меню моделей вместе с модулем подключения.
    const module = './astra/connect.js?v=semantic1';
    import(module).then(m => {
      if (macInvite) m.acceptMacInvite(macInvite[1]);
      return localInvite ? m.offer(localInvite[1], true) : m.offer();
    }).catch(() => {});
  }, {once:true});
}
