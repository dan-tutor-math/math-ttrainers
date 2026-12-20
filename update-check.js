/* Проверка версии выпуска. При публикации увеличить RELEASE_VERSION здесь
   и version в updates.json, добавив описание изменений. Учеников в просмотре
   доски не отвлекаем; страницу во время урока сами не перезагружаем. */
(function () {
  'use strict';
  if (window.__boardViewer) return;

  const RELEASE_VERSION = 103;
  const EVERY_MS = 10 * 60 * 1000;
  let busy = false;

  async function check() {
    if (busy || document.getElementById('bdUpdate')) return;
    busy = true;
    try {
      const r = await fetch('updates.json', { cache: 'no-store' });
      if (!r.ok) return;
      const data = await r.json();
      if (Number.isSafeInteger(data.version) && data.version > RELEASE_VERSION) show();
    } catch (e) {
      // сеть пропала или сервер не ответил — не повод беспокоить человека
    } finally {
      busy = false;
    }
  }

  function show() {
    if (document.getElementById('bdUpdate')) return;
    // замок хранилища уже сказал «перезагрузите» громче — вторая плашка лишняя
    if (document.getElementById('bdOutdated')) return;
    if (!document.getElementById('bdUpdateCss')) {
      const css = document.createElement('style');
      css.id = 'bdUpdateCss';
      // Положение задано относительно окна, чтобы содержимое доски не сдвигало плашку.
      css.textContent = '#bdUpdate{position:fixed;right:max(12px,env(safe-area-inset-right));top:56px;z-index:490;display:inline-flex;align-items:center;gap:10px;'
        + 'box-sizing:border-box;min-height:34px;padding:4px 6px 4px 12px;border-radius:10px;white-space:nowrap;'
        + 'border:1px solid var(--glass-border,rgba(0,0,0,.1));background:var(--glass-strong,rgba(255,255,255,.95));'
        + 'color:var(--ink,#1b2230);font:600 13.5px/1.3 var(--font-ui,system-ui),sans-serif;'
        + 'box-shadow:var(--shadow,0 4px 16px rgba(0,0,0,.12));'
        + 'backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%)}'
        + '#bdUpdate button{flex:none;font:inherit;font-weight:700;border:1px solid currentColor;border-radius:8px;'
        + 'padding:4px 12px;cursor:pointer;background:transparent;color:inherit}'
        + '#bdUpdate .bd-update-news{border:0;padding:4px 0;text-decoration:underline;text-underline-offset:3px}'
        + '#bdUpdate .tb-short{display:none}'
        + '@media print{#bdUpdate{display:none}}'
        + '@media(max-width:500px){#bdUpdate .tb-long{display:none}#bdUpdate .tb-short{display:inline}}';
      document.head.appendChild(css);
    }
    const bar = document.createElement('div');
    bar.id = 'bdUpdate';
    bar.setAttribute('role', 'status');
    const long = document.createElement('span');
    long.className = 'tb-long';
    long.textContent = 'Есть обновление платформы';
    const short = document.createElement('span');
    short.className = 'tb-short';
    short.textContent = 'Обновление';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Обновить';
    btn.addEventListener('click', () => location.reload());
    const news = document.createElement('button');
    news.type = 'button';
    news.className = 'bd-update-news';
    news.setAttribute('aria-label', 'Есть обновление платформы — посмотреть, что нового');
    news.appendChild(long); news.appendChild(short);
    news.addEventListener('click', () => { if (window.MathhUpdates) window.MathhUpdates.open(); });
    bar.appendChild(news); bar.appendChild(btn);
    document.body.appendChild(bar);
    const slot = document.getElementById('bdUpdateSlot');
    if (slot) fitBoardNotice(bar, slot);
  }

  function fitBoardNotice(bar, slot) {
    // На телефоне открываем те же две команды по нажатию. Первая кнопка
    // не должна перезагружать занятие случайным касанием.
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'bdUpdateToggle';
    toggle.className = 'bd-gear';
    toggle.title = 'Есть обновление платформы';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/></svg>';
    toggle.popoverTargetElement = bar;
    toggle.hidden = true;
    slot.appendChild(toggle);
    bar.addEventListener('click', () => {
      if (bar.matches(':popover-open')) bar.hidePopover();
    });
    // Ширина зависит и от участников доски. При возврате в список
    // скрытая шапка получает нулевой размер, плашка снова стоит в углу.
    new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      const compact = width > 0 && width < 220;
      toggle.hidden = !compact;
      if (compact) bar.popover = 'auto';
      else bar.removeAttribute('popover');
      if (width >= 220) bar.dataset.board = width >= 330 ? 'full' : 'short';
      else delete bar.dataset.board;
    }).observe(slot);
  }

  check();
  setInterval(check, EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  window.__updateCheck = { check, version: RELEASE_VERSION };
})();
