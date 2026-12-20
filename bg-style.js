/* Фон страницы следует общему оформлению, разделу, ученику или доске.
   До загрузки профиля и во встроенных заданиях доступен прежний ключ bgPreset.
   «По предмету» даёт крупную клетку математике и физике. Раздел без предмета может
   задать свой исходный фон через data-bg-default. Разметку холста хранит доска. */
(function () {
  'use strict';
  if (window.MathhBg) return;

  var KEY = 'bgPreset';
  var root = document.documentElement;

  // id → подпись и описание слоя узора ([image, size] или null — без узора)
  var L = 'var(--bgp-line)';
  var PRESETS = [
    { id: 'auto',  title: root.dataset.bgDefault === 'none' ? 'Чистый по умолчанию' : 'По предмету' },
    { id: 'none',  title: 'Чистый' },
    { id: 'grid',  title: 'Клетка',        img: 'linear-gradient(' + L + ' 1px,transparent 1px),linear-gradient(90deg,' + L + ' 1px,transparent 1px)', size: '24px 24px,24px 24px' },
    { id: 'big',   title: 'Крупная клетка', img: 'linear-gradient(' + L + ' 1px,transparent 1px),linear-gradient(90deg,' + L + ' 1px,transparent 1px)', size: '48px 48px,48px 48px' },
    { id: 'dots',  title: 'Точки',         img: 'radial-gradient(circle,' + L + ' 1.4px,transparent 1.6px)', size: '22px 22px' },
    { id: 'lines', title: 'Линейка',       img: 'linear-gradient(' + L + ' 1px,transparent 1px)', size: '28px 28px' }
  ];
  // предметы, у которых в режиме «по предмету» клетка (остальные — чистый фон)
  var GRID_SUBJECTS = { math: 1, phys: 1 };

  function byId(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; }

  function get() {
    var scoped = (window.MathhThemeProfile?.get() || window.MathhAppearance?.initial)?.background;
    if (byId(scoped)) return scoped;
    var v = 'auto';
    try { v = localStorage.getItem(KEY) || 'auto'; } catch (e) {}
    return byId(v) ? v : 'auto';
  }

  function subject() {
    // сначала имя файла: у тренажёров data-subject может быть общим
    var f = (location.pathname.split('/').pop() || '').toLowerCase();
    if (/^rus/.test(f)) return 'rus';
    if (/^soc/.test(f)) return 'soc';
    if (/^eng/.test(f)) return 'eng';
    if (/^phys?/.test(f)) return 'phys';
    if (/^inf/.test(f)) return 'inf';
    var a = root.getAttribute('data-subject');
    return a || 'math';
  }

  // какой узор реально рисуется сейчас
  function patternId(v) {
    if (v === 'auto') return root.dataset.bgDefault || (GRID_SUBJECTS[subject()] ? 'big' : 'none');
    return v;
  }

  function effective() { return patternId(get()); }

  var style = document.createElement('style');
  style.id = 'mathh-bg';
  var BLOBS = 'radial-gradient(circle at 6% -8%,var(--blob-1,transparent) 0%,transparent 40%),radial-gradient(circle at 102% 8%,var(--blob-2,transparent) 0%,transparent 38%)';
  function render() {
    var p = byId(effective());
    var img = BLOBS, size = 'var(--bgp-blob-size,auto),var(--bgp-blob-size,auto)';
    var rep = 'var(--bgp-blob-repeat,repeat),var(--bgp-blob-repeat,repeat)';
    if (p && p.img) {
      // Превью в настройках по-прежнему рисуется своим цветом штриха.
      img += ',' + p.img.replaceAll(L, 'var(--bgp-render-line,' + L + ')');
      size += ',' + p.size;
      rep += ',repeat,repeat';
    }
    root.setAttribute('data-bg', p ? p.id : 'none');
    style.textContent =
      ':root{--bgp-line:#DCE4F0}' +
      'html[data-theme="dark"]{--bgp-line:#232A44}' +
      'html body{background-image:' + img + '!important;' +
      'background-size:' + size + '!important;' +
      'background-repeat:' + rep + '!important;' +
      'background-position:0 0!important;' +
      'background-color:var(--bg)!important}';
  }
  (document.head || root).appendChild(style);
  var subs = [];
  var lastChoice, lastPattern;
  function changed() {
    var choice = get(), pattern = effective();
    if (choice === lastChoice && pattern === lastPattern) return;
    lastChoice = choice;
    lastPattern = pattern;
    render();
    subs.forEach(function (fn) { try { fn(choice, pattern); } catch (e) {} });
  }
  changed();
  function set(id) {
    if (!byId(id)) return;
    var profile = window.MathhThemeProfile;
    if (profile?.info().canWrite && !window.mathhLinkedAppearance)
      return profile.write(profile.info().board ? 'board' : profile.info().hasTab ? 'tab' : 'section', {background:id});
    if (profile && (window.mathhLinkedAppearance || root.classList.contains('ts-follower'))) return;
    try { if (id === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, id); } catch (e) {}
    changed();
  }

  // выбор, сделанный в другой вкладке, и переключение предмета на главной
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) changed(); });
  window.addEventListener('mathh:theme-profile', changed);
  new MutationObserver(function () { if (get() === 'auto') changed(); })
    .observe(root, { attributes: true, attributeFilter: ['data-subject'] });

  window.MathhBg = {
    subject: subject, pattern: function (id) { return byId(patternId(id)); }, presets: PRESETS, get: get, set: set, effective: effective,
    onChange: function (fn) { subs.push(fn); }
  };

  // Один вход для всех страниц тренажёров, где уже есть кнопка темы.
  // Общая точка входа для страниц тренажёров, в том числе для заданий в кадре.
  var selectScript = document.createElement('script');
  selectScript.src = new URL('mathh-select.js?v=94', document.currentScript.src).href;
  document.head.appendChild(selectScript);
  var settingsUrl = new URL('field-settings.js', document.currentScript.src).href;
  // Тот же барьер готовности, что у кнопки темы. Не ставим заглушки в
  // невидимые кадры для снимков и в уже открытый тренажёр при смене темы.
  window.MathhBg.opening = function (kind) {
    // В банке не ждём догрузки изображений, как только сам документ готов.
    const frame = window.frameElement;
    if (frame?.hasAttribute('data-mh-frame')) {
      document.addEventListener('DOMContentLoaded', function () {
        if (frame.contentDocument === document) delete frame.dataset.mhFrame;
      }, {once:true});
      return;
    }
    if (!standalone && (embedded || window.name === 'tsStageFrame' || window === window.top ||
        frame?.matches('.live-frame,.bd-gen-frame'))) return;
    if (!standalone) {
      root.dataset.mhOpening = '';
      document.addEventListener('DOMContentLoaded', function () {
        document.getElementById('mhTrainerStart')?.remove();
        delete root.dataset.mhOpening;
        delete root.dataset.mhTask;
      }, {once:true});
    }
    const start = document.createElement('div');
    start.id = 'mhTrainerStart';
    start.setAttribute('role','status');
    start.setAttribute('aria-busy','true');
    const line = '<span class="mh-bar"></span>';
    const row = '<div class="mh-row">' + line + line + '</div>';
    start.innerHTML = '<span class="mh-label">Загружаем задание…</span>' +
      '<div class="mh-skel" aria-hidden="true"><div class="mh-heading"></div><div class="mh-field"></div>' +
      (kind === 'sheet' ? '' : '<div class="mh-' + kind + '">' + row.repeat(kind === 'rows' ? 7 : 6) + '</div>') +
      '<div class="mh-sheet"></div></div>';
    if (kind === 'sheet') root.dataset.mhTask = '';
    document.body.prepend(start);
  };
  var params = new URLSearchParams(location.search);
  var embedded = ['card', 'bdgen', 'embed'].some(function (key) { return params.get(key) === '1'; });
  var standalone = window === window.top && window.name !== 'tsStageFrame' && !embedded &&
    window.MathhAppearance?.section === 'trainers' && !/\/boards-panel(?:\.html)?\/?$/.test(location.pathname);
  if (standalone) {
    // Разметка задания, навигация и прежняя кнопка темы появляются в HTML раньше настроек.
    root.dataset.mhOpening = '';
    if (params.get('t') || params.get('text') || params.get('id')) root.dataset.mhTask = '';
    var pending = document.createElement('style');
    pending.textContent = 'html{background-color:var(--bg)}body>:not(#mhTrainerStart){visibility:hidden!important;opacity:0!important}';
    document.head.append(pending);
    var sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('field-settings.css', settingsUrl).href;
    var styled = new Promise(function (done) { sheet.onload = sheet.onerror = done; });
    document.head.append(sheet);
    var settings = document.createElement('script');
    settings.src = settingsUrl;
    settings.setAttribute('data-trainer-tools', '');
    var mounted = new Promise(function (done) {
      window.addEventListener('mathh:field-settings-mounted', done, {once:true});
      settings.onerror = done;
    });
    document.head.append(settings);
    document.addEventListener('DOMContentLoaded', function () {
      // Даже при зависшем сервере ученик сможет открыть задание в локальном оформлении.
      function reveal(){
        document.getElementById('mhTrainerStart')?.remove();
        delete root.dataset.mhOpening;
        delete root.dataset.mhTask;
      }
      var fallback = setTimeout(function () {
        reveal();
        pending.textContent = '#themeToggle.theme-toggle:not(.field-settings-trigger,.field-settings-menu-trigger){visibility:hidden}';
      }, 1500);
      Promise.all([styled, mounted.then(function () { return window.MathhThemeProfile?.firstAppearance; })])
        .then(function () { clearTimeout(fallback); reveal(); pending.remove(); });
    }, {once:true});
    return;
  }
  document.addEventListener('DOMContentLoaded', function () {
    // В этих кадрах оформление и обе версии снимка задаёт открытая работа.
    if (window.frameElement?.matches('.live-frame, #trFrame')) return;
    if (window.name === 'tsStageFrame' || !document.querySelector('#themeToggle.theme-toggle')) return;
    if (embedded) return;
    var settings = document.createElement('script');
    settings.src = settingsUrl;
    document.head.appendChild(settings);
  }, { once: true });
})();
