/* Сеанс принадлежит верхней вкладке. Разделы открываются внутри неё на своих
   обычных адресах, а рабочие данные живут в памяти до выхода. */
(() => {
  'use strict';

  const url = new URL(location.href);
  const appearanceParam = 'demoAppearance';

  if (url.searchParams.get('demo') !== '1' || url.searchParams.has('s')) {
    function prepareDemoLink(event) {
      const link = event.target.closest?.('a[data-demo-entry][href]');
      if (!link) return;
      const destination = new URL(link.href);
      if (destination.origin !== url.origin || destination.searchParams.get('demo') !== '1') return;
      const root = document.documentElement;
      const landscape = root.hasAttribute('data-home-landscape');
      const subject = root.dataset.subject;
      const palette = window.MathhAccent;
      const accent = palette?.get() || (!landscape && Object.hasOwn(palette?.colors || {}, subject)
        ? { id: subject, color: palette.colors[subject] } : null);
      destination.searchParams.set(appearanceParam, JSON.stringify({
        mode: root.dataset.theme, accent, background: root.dataset.bg, landscape,
      }));
      link.href = destination.href;
    }
    for (const event of ['click', 'auxclick', 'contextmenu']) document.addEventListener(event, prepareDemoLink, true);
    return;
  }
  const isHost = window === window.top && url.pathname.endsWith('/cabinet.html');
  if (!isHost) {
    // Публичные страницы могут быть открыты во внешнем iframe.
    try { if (window === window.top || !parent.MathhDemo?.host) return; }
    catch (error) { return; }
  }

  const rules = document.createElement('meta');
  rules.httpEquiv = 'Content-Security-Policy';
  rules.content = "connect-src 'self' data: blob:";
  document.head.append(rules);

  function memoryStorage(map) {
    return new Proxy({
      get length() { return map.size; },
      key: i => [...map.keys()][i] ?? null,
      getItem: key => map.get(String(key)) ?? null,
      setItem: (key, value) => map.set(String(key), String(value)),
      removeItem: key => map.delete(String(key)),
      clear: () => map.clear(),
    }, {
      get: (target, key) => Reflect.has(target, key) ? target[key] : map.get(key),
      set: (_target, key, value) => { map.set(String(key), String(value)); return true; },
      deleteProperty: (_target, key) => { map.delete(key); return true; },
      ownKeys: () => [...map.keys()],
      getOwnPropertyDescriptor: (_target, key) => map.has(key)
        ? { configurable: true, enumerable: true, writable: true, value: map.get(key) }
        : undefined,
    });
  }

  function isolate(state) {
    // Здесь отключены постоянные хранилища только для документов демо.
    Object.defineProperties(window, {
      localStorage: { value: memoryStorage(state.local) },
      sessionStorage: { value: memoryStorage(state.session) },
      indexedDB: { value: null },
      SUPABASE_CONFIG: { value: Object.freeze({}) },
    });
  }

  if (!isHost) {
    const host = parent.MathhDemo;
    const state = host.state;
    isolate(state);
    window.MathhDemo = { active: true, state, navigate: host.navigate, end: host.end };
    document.documentElement.dataset.mathhDemo = '';
    if (url.pathname.endsWith('/cabinet.html')) document.documentElement.dataset.bgDefault = 'big';
    document.addEventListener('click', event => {
      host.closeScenarios();
      const link = event.target.closest?.('a[href]');
      if (!link || link.id === 'bdBack' || link.hasAttribute('download')) return;
      const next = new URL(link.href);
      if (next.origin !== location.origin || !next.pathname.endsWith('.html')) return;
      if (next.pathname === url.pathname && next.hash && link.target !== '_blank' &&
          next.search === location.search) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!host.navigate(next.href)) alert('Этот переход ещё не подключён к демо.');
    }, true);
    return;
  }

  function entryAppearance() {
    const raw = url.searchParams.get(appearanceParam);
    if (raw === null) return history.state?.mathhDemoAppearance || null;
    let value;
    try { value = JSON.parse(raw); } catch { /* Ссылка может открыть обычное демо без снимка. */ }
    let snapshot = null;
    if (['light', 'dark'].includes(value?.mode)) {
      const accent = value.accent;
      const validAccent = ['math', 'inf', 'phys', 'rus', 'soc', 'eng', 'custom'].includes(accent?.id) &&
        /^#[0-9a-f]{6}$/i.test(accent.color);
      snapshot = {
        mode: value.mode,
        accent: validAccent ? { id: accent.id, color: accent.color } : null,
        background: ['none', 'grid', 'big', 'dots', 'lines'].includes(value.background) ? value.background : 'auto',
        landscape: value.landscape === true,
      };
    }
    url.searchParams.delete(appearanceParam);
    history.replaceState({ ...history.state, mathhDemoAppearance: snapshot }, '', url);
    return snapshot;
  }

  // Копируем только оформление. Настройки вкладки старого аккаунта остаются у исходной страницы.
  const entry = entryAppearance();
  const themePrefix = 'mathh:theme-profile:v1:';
  const appearance = new Map();
  try {
    for (const key of ['theme', 'bgPreset', 'mathh:accent:v1', 'mathh-fx',
      'mathh:experimental-cabinet:transparency', 'mathh:experimental-cabinet:dark-glass',
      'mathh:experimental-landscape', 'mathh:experimental-landscape:transparency', 'mathh:experimental-landscape:blur']) {
      const value = localStorage.getItem(key);
      if (value !== null) appearance.set(key, value);
    }
    if (!entry) {
      const owner = JSON.parse(localStorage.getItem(themePrefix + 'lastOwner'));
      const profile = JSON.parse(localStorage.getItem(themePrefix + 'data:' + (owner || 'guest')));
      const getView = ({ mode, accent, background }) => ({ mode, accent, background });
      if (profile?.home) {
        const snapshot = { home: getView(profile.home) };
        if (profile.sections?.cabinet) snapshot.sections = { cabinet: getView(profile.sections.cabinet) };
        appearance.set(themePrefix + 'data:guest', JSON.stringify(snapshot));
      }
    }
  } catch (error) { /* При закрытом хранилище используются настройки вкладки. */ }
  if (entry) {
    const { landscape, ...home } = entry;
    appearance.set(themePrefix + 'data:guest', JSON.stringify({ home }));
    appearance.set('theme', home.mode);
    appearance.set('bgPreset', home.background);
    if (home.accent) appearance.set('mathh:accent:v1', JSON.stringify(home.accent));
    else appearance.delete('mathh:accent:v1');
    if (landscape) appearance.set('mathh:experimental-landscape', 'on');
    else appearance.delete('mathh:experimental-landscape');
  }

  const content = window.MathhDemoContent;
  const date = new Date();
  const boards = content.createBoards(date);
  const scenarios = new Map();
  const state = {
    local: appearance,
    session: new Map(),
    db: { folders: [], boards, sortMode: 'my' },
    examples: new Map(boards.map(board => [board.id, structuredClone(board)])),
    cabinetView: url.searchParams.get('view') === 'new' ? 'new' : null,
    settings: {},
  };
  function selectScenario(id, year) {
    if (ended) return false;
    const key = id + ':' + year;
    const scenario = scenarios.get(key) || content.createScenario(id, year, date);
    if (!scenario) return false;
    scenarios.set(key, scenario);
    Object.assign(state, scenario);
    return true;
  }
  isolate(state);

  let frame, closeScenarios;
  let ended = false;
  selectScenario(content.regions[0].id, content.years[0]);
  function end() {
    if (ended || !confirm('Выйти из демо? Все пробные записи и свои доски будут удалены.')) return;
    discard();
    location.replace('index.html');
  }

  function discard() {
    ended = true;
    frame?.remove();
    state.local.clear();
    state.session.clear();
    state.examples.clear();
    state.db.boards.length = state.db.folders.length = 0;
    state.students.length = state.lessons.length = state.works.length = 0;
    state.groups.length = state.templates.length = 0;
    scenarios.clear();
    state.settings = {};
  }

  function navigate(address) {
    if (ended || !frame) return false;
    const next = new URL(address, url);
    if (next.origin !== url.origin) return false;
    const file = next.pathname.split('/').pop();
    if (file === 'index.html') {
      next.pathname = url.pathname;
      next.hash = '#/schedule';
    } else if (!['cabinet.html', 'boards.html', 'works.html', 'work.html'].includes(file)) {
      return false;
    }
    if (next.pathname.endsWith('/cabinet.html')){
      const view = next.searchParams.get('view');
      if (view === 'new' || view === 'classic') state.cabinetView = view === 'new' ? 'new' : null;
      if (state.cabinetView) next.searchParams.set('view', state.cabinetView);
      else next.searchParams.delete('view');
    }
    next.searchParams.set('demo', '1');
    closeScenarios();
    frame.src = next.href;
    return true;
  }

  function mountScenarios(toggle, panel, notice) {
    const field = id => panel.querySelector('#' + id);
    const region = field('demoRegion'), year = field('demoTaxYear');
    const info = field('demoScenarioInfo'), infoToggle = field('demoScenarioInfoToggle');
    const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
    for (const item of content.regions) region.add(new Option(item.label, item.id));
    for (const item of content.years) year.add(new Option(item, item));
    function paint() {
      const example = state.income;
      region.value = example.id;
      year.value = String(example.year);
      field('demoAnnualIncome').textContent = money.format(example.base);
      field('demoMonthlyIncome').textContent = money.format(example.monthly);
      field('demoPatentYear').textContent = example.year;
      field('demoPatent').textContent = money.format(example.patent);
      field('demoTaxSource').href = example.source;
      field('demoWeek').textContent = 'Занятий в неделю: ' + example.lessons + ' · рабочих дней: ' + example.days
        + ' · оплачиваемых мест: ' + example.places + '. Выручка за неделю по шаблону — около '
        + money.format(example.weekly) + ' при ' + example.teachingWeeks
        + ' учебных неделях в году. За ученика: ' + money.format(example.individualRate)
        + ' индивидуально или в полупараллелке, ' + money.format(example.groupRate) + ' в паре или группе.';
    }
    function position() {
      const trigger = toggle.getBoundingClientRect();
      const center = trigger.left + trigger.width / 2;
      const width = panel.offsetWidth;
      const left = Math.max(12, Math.min(center - width / 2, innerWidth - width - 12));
      panel.style.setProperty('--demo-panel-left', left + 'px');
      panel.style.setProperty('--demo-panel-top', notice.getBoundingClientRect().bottom + 6 + 'px');
      panel.style.setProperty('--demo-panel-origin', (center - left) + 'px');
    }
    function setInfo(open) {
      info.hidden = !open;
      infoToggle.setAttribute('aria-expanded', String(open));
    }
    function setOpen(open) {
      if (open) position();
      else if (panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      panel.inert = !open;
      panel.toggleAttribute('data-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (open) panel.focus({ preventScroll: true });
      else setInfo(false);
    }
    function change() {
      if (!selectScenario(region.value, Number(year.value))) return;
      paint();
      const file = new URL(frame.src).pathname.split('/').pop();
      if (file === 'cabinet.html') {
        frame.contentWindow.dispatchEvent(new Event('mathh:demo-scenario'));
      } else if (file === 'works.html' || file === 'work.html') {
        navigate('works.html');
      }
    }
    toggle.addEventListener('click', () => setOpen(panel.inert));
    infoToggle.addEventListener('click', () => setInfo(info.hidden));
    region.addEventListener('change', change);
    year.addEventListener('change', change);
    document.addEventListener('click', event => {
      if (panel.inert || toggle.contains(event.target)) return;
      if (!panel.contains(event.target)) setOpen(false);
      else if (!info.contains(event.target) && !infoToggle.contains(event.target)) setInfo(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || panel.inert) return;
      event.preventDefault();
      if (!info.hidden) {
        setInfo(false);
        infoToggle.focus();
      } else {
        setOpen(false);
      }
    });
    panel.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link && !link.target && navigate(link.href)) event.preventDefault();
    });
    new ResizeObserver(() => { if (!panel.inert) position(); }).observe(notice);
    panel.inert = true;
    panel.hidden = false;
    paint();
    return () => { if (!panel.inert) setOpen(false); };
  }

  window.MathhDemo = { host: true, state, navigate, end, closeScenarios: () => closeScenarios?.() };
  document.documentElement.dataset.mathhDemoHost = '';
  addEventListener('pagehide', discard);
  addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const panel = document.getElementById('demoScenarios');
    const notice = document.createElement('header');
    notice.className = 'demo-session-notice';
    notice.innerHTML = `
      <span>Демо. Свои доски и правки удалятся при закрытии вкладки.</span>
      <div class="demo-notice-actions">
        <a class="btn quiet" href="works.html">Работы</a>
        <button class="btn quiet" type="button" id="demoScenariosToggle" aria-expanded="false" aria-controls="demoScenarios">
          Сценарии
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button class="btn quiet" type="button" data-demo-exit>Выйти из демо</button>
      </div>`;
    const works = notice.querySelector('a');
    works.addEventListener('click', event => {
      if (navigate(works.href)) event.preventDefault();
    });
    const toggle = notice.querySelector('#demoScenariosToggle');
    toggle.after(panel);
    notice.querySelector('[data-demo-exit]').addEventListener('click', end);
    frame = document.createElement('iframe');
    frame.id = 'mathhDemoFrame';
    frame.title = 'Mathh — пробный кабинет';
    frame.addEventListener('load', () => {
      const child = frame.contentWindow;
      if (!child?.MathhDemo?.active) return;
      const root = child.document.documentElement;
      const account = child.document.querySelector('.ex-head .ex-account');
      const inWorks = /\/works?\.html$/.test(child.location.pathname);
      if (inWorks) works.setAttribute('aria-current', 'page');
      else works.removeAttribute('aria-current');
      const syncNotice = () => {
        const style = child.getComputedStyle(child.document.body);
        for (const name of ['--pencil', '--ink', '--ink-text', '--glass', '--glass-strong', '--glass-border', '--font-ui',
          '--paper', '--bg', '--muted-2', '--hover-1', '--mathh-control-text']) {
          notice.style.setProperty(name, style.getPropertyValue(name));
        }
        notice.style.colorScheme = root.dataset.theme === 'dark' ? 'dark' : 'light';
        const glass = account && child.getComputedStyle(account);
        notice.style.setProperty('--demo-panel-surface', glass?.backgroundColor || '');
        notice.style.setProperty('--demo-panel-blur', glass?.backdropFilter || glass?.webkitBackdropFilter || '');
        notice.style.setProperty('--demo-panel-line', glass?.borderTopColor || '');
        notice.style.setProperty('--demo-panel-ink', glass?.color || '');
        notice.style.setProperty('--demo-panel-sub', account ? child.getComputedStyle(account.querySelector('button')).color : '');
      };
      syncNotice();
      const observer = new MutationObserver(syncNotice);
      observer.observe(root, { attributes: true });
      const landscape = child.document.getElementById('homeSceneBackdrop');
      if (landscape) observer.observe(landscape, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
      child.addEventListener('mathh:theme-profile', syncNotice);
      child.addEventListener('pagehide', () => observer.disconnect(), { once: true });
    });
    document.body.replaceChildren(notice, frame);
    closeScenarios = mountScenarios(toggle, panel, notice);
    navigate(url.hash ? url.href : url.href + '#/schedule');
  }, { once: true });
})();
