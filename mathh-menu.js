/* Меню «⋯» — общая кнопка настроек в правом верхнем углу.
 *
 * Зачем: справа сверху копились отдельные квадратные кнопки (сброс,
 * совместный доступ, тема), и каждая новая настройка добавляла ещё одну.
 * Теперь там одна кнопка «⋯»: по нажатию из неё вниз «вытекает» стеклянная
 * капсула со списком кнопок и подписями слева. Новые настройки добавляются
 * в этот список, а не новым квадратиком на экране.
 *
 * Использование:
 *   var menu = MathhMenu.mount();
 *   menu.add({ id, icon, label, onClick, keepOpen })   — новая кнопка
 *   menu.adopt(элемент, { label, keepOpen })           — перенести готовую кнопку
 *   menu.adoptShare()  — дождаться кнопки совместного доступа от
 *                        session-share.js, забрать её в меню и показывать
 *                        её состояние точкой на «⋯», пока меню закрыто
 * Готовые кнопки переносятся вместе со своими id и обработчиками — код
 * страницы, который их ищет, продолжает работать.
 */
(function () {
  'use strict';
  if (window.MathhMenu) return;
  var I = function (n) { return window.MathhIcons ? window.MathhIcons.html(n) : ''; };
  var inst = null;

  // Журнал загружается отдельно от страницы: его можно прочитать до перезагрузки.
  async function openUpdates() {
    var old = document.getElementById('mathhUpdates');
    if (old) { if (!old.open) old.showModal(); return; }
    var dialog = document.createElement('dialog');
    dialog.id = 'mathhUpdates';
    dialog.setAttribute('aria-labelledby', 'mathhUpdatesTitle');
    dialog.innerHTML = '<header><h2 id="mathhUpdatesTitle">Что нового</h2><div class="mu-actions">' +
      '<a class="mu-archive" href="updates.html" target="_blank" rel="noopener" ' +
      'aria-label="Все изменения (новая вкладка)" title="Все изменения (новая вкладка)">' +
      '<span>Все изменения</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M13 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M12 12l8-8m-5 0h5v5"/></svg></a>' +
      '<button type="button" class="mu-close" aria-label="Закрыть" autofocus>×</button></div></header>' +
      '<div class="mu-content" aria-live="polite">Загружаем обновления…</div>';
    if (!document.getElementById('mathhUpdatesStyle')) {
      var style = document.createElement('style');
      style.id = 'mathhUpdatesStyle';
      style.textContent = '#mathhUpdates{box-sizing:border-box;width:min(540px,calc(100vw - 32px));max-height:min(680px,calc(100dvh - 32px));margin:auto;padding:0;border:1px solid var(--glass-border,rgba(0,0,0,.14));border-radius:20px;background-color:var(--paper,#fff);background-image:linear-gradient(var(--card,var(--paper,#fff)),var(--card,var(--paper,#fff)));color:var(--pencil,#202534);font:15px/1.5 var(--font-ui,system-ui,sans-serif);box-shadow:0 16px 50px rgba(0,0,0,.22)}' +
        '#mathhUpdates[open]{display:flex;flex-direction:column;overflow:hidden}#mathhUpdates::backdrop{background:rgba(10,18,35,.35)}' +
        '#mathhUpdates header{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 24px 12px}' +
        '#mathhUpdates h2{margin:0;font-size:21px;line-height:1.2}#mathhUpdates .mu-close{border:0;background:transparent;color:inherit;font:inherit;font-size:26px;line-height:1;width:40px;height:40px;cursor:pointer;border-radius:10px}' +
        '#mathhUpdates .mu-actions{display:flex;align-items:center;gap:4px}#mathhUpdates .mu-archive{display:flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 6px;box-sizing:border-box;border-radius:10px;font-size:13px;font-weight:650;white-space:nowrap;color:var(--mathh-accent-text,var(--pencil,#202534));text-decoration:none}' +
        '#mathhUpdates .mu-archive:hover{background:var(--hover-1,rgba(127,127,127,.1))}#mathhUpdates .mu-archive:hover span{text-decoration:underline}@media(max-width:440px){#mathhUpdates .mu-archive span{display:none}}' +
        '#mathhUpdates :is(a,button,summary):focus-visible{outline:2px solid var(--mathh-accent-text,var(--ink,#004c99));outline-offset:2px}#mathhUpdates .mu-content{overflow:auto;padding:0 24px 24px}' +
        '#mathhUpdates .mu-day{border-top:1px solid var(--glass-border,rgba(0,0,0,.14))}#mathhUpdates :is(h3,summary){margin:0;padding:12px 0;font-size:15px;font-weight:700;color:var(--mathh-accent-text,var(--pencil,#202534))}' +
        '#mathhUpdates summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;box-sizing:border-box;cursor:pointer;list-style:none}#mathhUpdates summary::-webkit-details-marker{display:none}' +
        '#mathhUpdates .mu-chevron{width:7px;height:7px;margin:0 6px;flex:none;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}#mathhUpdates details[open] .mu-chevron{transform:rotate(225deg)}' +
        '#mathhUpdates ul{padding:0 0 14px 20px;margin:0}#mathhUpdates li+li{position:relative;margin-top:8px;padding-top:8px}#mathhUpdates li+li::before{content:"";position:absolute;inset:0 0 auto -20px;border-top:1px solid currentColor;opacity:.16}' +
        '@media(prefers-reduced-motion:no-preference){#mathhUpdates .mu-chevron{transition:transform .18s ease}#mathhUpdates details[open]>ul{animation:mathhUpdatesReveal .18s ease-out}@keyframes mathhUpdatesReveal{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}}' +
        '#mathhUpdates .mu-retry{margin-top:12px;padding:8px 12px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer}';
      document.head.appendChild(style);
    }
    document.body.appendChild(dialog);
    dialog.querySelector('.mu-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () { dialog.remove(); });
    dialog.showModal();
    var body = dialog.querySelector('.mu-content');
    loadUpdates(body, true);
  }

  async function loadUpdates(body, compact) {
    body.innerHTML = '<div class="mh-skel mh-lines" role="status" aria-busy="true"><span class="mh-label">Загружаем обновления…</span></div>';
    try {
      var response = await fetch('updates.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('updates');
      var data = await response.json();
      if (!Array.isArray(data.releases) || !data.releases.length) throw new Error('updates');
      // Записи идут от новых к старым. Объединяем выпуски одной даты,
      // чтобы три открытых списка соответствовали трём разным датам.
      var days = new Map();
      data.releases.forEach(function (release) {
        if (!release || typeof release.title !== 'string' || !Array.isArray(release.changes)) return;
        var date = release.title.trim();
        if (!date) return;
        release.changes.forEach(function (change) {
          if (typeof change !== 'string' || !change.trim()) return;
          if (!days.has(date)) days.set(date, []);
          days.get(date).push(change);
        });
      });
      if (!days.size) throw new Error('updates');
      var content = document.createDocumentFragment();
      days.forEach(function (changes, date) {
        var archived = compact && content.childElementCount >= 3;
        var day = document.createElement(archived ? 'details' : 'section');
        day.className = 'mu-day';
        var title = document.createElement(archived ? 'summary' : compact ? 'h3' : 'h2');
        title.textContent = date;
        if (archived) {
          var chevron = document.createElement('span');
          chevron.className = 'mu-chevron';
          chevron.setAttribute('aria-hidden', 'true');
          title.appendChild(chevron);
        }
        var list = document.createElement('ul');
        changes.forEach(function (change) {
          var item = document.createElement('li');
          item.textContent = change;
          list.appendChild(item);
        });
        day.append(title, list);
        content.appendChild(day);
      });
      body.replaceChildren(content);
    } catch (e) {
      body.textContent = 'Не удалось загрузить список обновлений. Проверьте подключение и попробуйте ещё раз.';
      var retry = document.createElement('button'); retry.type = 'button'; retry.className = 'mu-retry'; retry.textContent = 'Попробовать снова'; retry.addEventListener('click', function () { loadUpdates(body, compact); }); body.appendChild(retry);
    }
  }

  window.MathhUpdates = { open: openUpdates, load: loadUpdates };

  function mount() {
    if (inst) return inst;
    var wrap = document.createElement('div');
    wrap.className = 'lg-menu';
    wrap.innerHTML =
      // тень — отдельным слоем: на самом стекле она сбила бы преломление
      '<div class="lg-menu-shadow" aria-hidden="true"></div>' +
      '<div class="lg-menu-glass lg lg-r" aria-hidden="true"></div>' +
      '<button type="button" class="lg-btn lg-menu-toggle" id="lgMenuToggle" aria-expanded="false" aria-controls="lgMenuItems" ' +
      'title="Ещё" aria-label="Ещё: настройки и совместный доступ">' + I('more') + '<span class="lg-dot"></span></button>' +
      '<div class="lg-menu-items lg-mag" id="lgMenuItems"></div>';
    document.body.appendChild(wrap);
    var toggle = wrap.querySelector('.lg-menu-toggle');
    var list = wrap.querySelector('.lg-menu-items');
    var glass = wrap.querySelector('.lg-menu-glass');
    var dot = wrap.querySelector('.lg-dot');
    var items = [];
    if (window.MathhGlass) window.MathhGlass.refract(glass);

    // размер стекла считаем по факту, а не формулой: кнопка совместного
    // доступа может появиться позже, а в «максимуме» кнопки под курсором
    // растут — и стекло должно расти вместе с ними
    function measure() {
      var open = wrap.classList.contains('is-open');
      // Начало списка учитывает кнопку и её поля. В закрытом виде стекло круглое.
      var h = list.offsetTop + (open ? list.offsetHeight : 0);
      var w = open ? wrap.offsetWidth : h;
      wrap.style.setProperty('--lg-h', h + 'px');
      wrap.style.setProperty('--lg-w', w + 'px');
      // панель совместного доступа стоит слева от капсулы и держит до неё
      // один и тот же зазор, даже пока капсула растёт за увеличенной кнопкой
      document.documentElement.style.setProperty('--lg-menu-w', w + 'px');
    }
    var springT = 0;
    function setOpen(open) {
      // длинная пружина — только на открытие и закрытие (см. .lg-spring в css)
      wrap.classList.add('lg-spring');
      clearTimeout(springT);
      springT = setTimeout(function () { wrap.classList.remove('lg-spring'); }, 700);
      wrap.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      measure();
    }
    if (window.ResizeObserver) new ResizeObserver(measure).observe(list);
    toggle.addEventListener('click', function () { setOpen(!wrap.classList.contains('is-open')); });
    // клик мимо меню закрывает его; панель совместного доступа считается
    // частью меню — иначе меню схлопывалось бы при каждом нажатии в ней
    document.addEventListener('click', function (e) {
      if (!wrap.classList.contains('is-open')) return;
      var path = e.composedPath ? e.composedPath() : [];
      if (path.indexOf(wrap) >= 0) return;
      var pop = document.querySelector('.ts-share-pop');
      if (pop && path.indexOf(pop) >= 0) return;
      setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && wrap.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });

    function place(btn, opts) {
      var row = document.createElement('div');
      row.className = 'lg-item';
      row.style.setProperty('--i', items.length);
      var lab = document.createElement('span');
      lab.className = 'lg-label lg';
      lab.textContent = opts.label || btn.getAttribute('aria-label') || btn.title || '';
      row.appendChild(lab);
      row.appendChild(btn);
      // подпись уже есть — системная всплывающая подсказка от title
      // дублировала бы её с задержкой
      if (btn.title) { btn.setAttribute('data-title', btn.title); btn.removeAttribute('title'); }
      if (opts.before && opts.before.parentNode === list) list.insertBefore(row, opts.before);
      else list.appendChild(row);
      btn.addEventListener('click', function () { if (!opts.keepOpen) setOpen(false); });
      var api = {
        el: btn, row: row,
        setLabel: function (t) { lab.textContent = t; },
        setIcon: function (n) {
          var old = btn.querySelector('svg.mi');
          var fresh = window.MathhIcons.el(n);
          if (old) old.replaceWith(fresh); else btn.insertBefore(fresh, btn.firstChild);
        },
        setActive: function (on) { btn.classList.toggle('is-on', !!on); }
      };
      items.push(api);
      Array.prototype.forEach.call(list.children, function (r, i) { r.style.setProperty('--i', i); });
      measure();
      return api;
    }

    function add(o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lg-btn';
      if (o.id) b.id = o.id;
      b.setAttribute('aria-label', o.label || '');
      b.innerHTML = I(o.icon);
      if (o.onClick) b.addEventListener('click', o.onClick);
      return place(b, o);
    }
    function adopt(el, o) {
      o = o || {};
      // кнопка жила в углу экрана со своим position:fixed — снимаем её
      // собственный класс-раскладку, оставляем id и обработчики
      if (o.dropClass) el.classList.remove(o.dropClass);
      el.classList.add('lg-btn');
      return place(el, o);
    }

    // совместный доступ: кнопку создаёт session-share.js, и не сразу —
    // поэтому ждём её появления и следим за её состоянием
    function adoptShare(o) {
      o = o || {};
      var done = false;
      function grab() {
        var b = document.querySelector('.ts-share-btn');
        if (!b || done) return !!b;
        done = true;
        var api = adopt(b, { label: 'Совместный доступ', keepOpen: true, before: o.before });
        var old = b.querySelector('svg:not(.mi)');
        if (old) old.replaceWith(window.MathhIcons.el('share'));
        var pop = document.querySelector('.ts-share-pop');
        var mirror = function () {
          dot.className = 'lg-dot' +
            (b.classList.contains('ts-teacher-silent') ? ' is-bad' :
             b.classList.contains('ts-has-peers') ? ' is-ok' : '');
          wrap.classList.toggle('has-pop', !!(pop && pop.classList.contains('open')));
        };
        new MutationObserver(mirror).observe(b, { attributes: true, attributeFilter: ['class'] });
        if (pop) new MutationObserver(mirror).observe(pop, { attributes: true, attributeFilter: ['class'] });
        if (pop) pop.classList.add('lg-share-flyout');
        mirror();
        if (o.onAdopt) o.onAdopt(api);
        return true;
      }
      if (grab()) return;
      var mo = new MutationObserver(function () { if (grab()) mo.disconnect(); });
      mo.observe(document.body, { childList: true });
    }

    window.addEventListener('resize', measure);
    measure();
    inst = { el: wrap, add: add, adopt: adopt, adoptShare: adoptShare, open: function () { setOpen(true); }, close: function () { setOpen(false); }, measure: measure };
    if (!/[?&]s=[^&#]/.test(location.search)) add({ id: 'mnUpdatesBtn', icon: 'history', label: 'Что нового', onClick: openUpdates });
    return inst;
  }

  window.MathhMenu = { mount: mount };
})();
