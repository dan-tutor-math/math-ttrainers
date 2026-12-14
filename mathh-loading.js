/* Только разметка ожидания. Готовность определяет раздел, который читает данные. */
(() => {
  'use strict';
  const line = '<span class="mh-bar"></span>';
  const field = '<div class="mh-field"></div>';
  const heading = '<div class="mh-heading"></div>';
  const stack = html => '<div class="mh-stack">' + html + '</div>';
  const panel = html => '<div class="mh-panel mh-stack">' + html + '</div>';
  const rows = n => ('<div class="mh-row">' + line.repeat(2) + '</div>').repeat(n);
  const glass = html => '<section class="ex-glass ex-tile mh-stack">' + html + '</section>';
  const kinds = {
    table: () => panel(field + rows(6)),
    schedule: () => '<div class="mh-week mh-skel-layout">' + stack(line.repeat(7)).repeat(7) + '</div>',
    works: () => '<div class="mh-grid mh-skel-layout">' + panel(line + heading + line.repeat(2) + field + field).repeat(3) + '</div>',
    form: () => panel(heading + (line + field).repeat(3)),
    stats: () => panel(heading + '<div class="mh-chart"></div>' + rows(3)),
    today: () => '<div class="ex-dashboard"><div class="ex-dash-col">' +
      glass(line + heading + line.repeat(2) + field) + glass(rows(2)) +
      '</div><div class="ex-dash-col">' + glass(rows(3)) + glass(heading + line.repeat(2)) + '</div></div>',
    students: () => '<div class="ex-dashboard">' + glass(field + rows(6)) + glass(heading + rows(4)) + '</div>',
    boards: () => '<div class="cb-top">' + field + '</div><div class="cb-layout"><section class="ex-glass cb-main">' +
      '<div class="cb-tools">' + field + '</div><div class="cb-folders">' + field +
      '</div><div class="cb-scroll"><div class="cb-grid">' +
      ('<div class="cb-card"><div class="mh-art"></div><div class="mh-stack">' + line.repeat(3) + '</div></div>').repeat(6) +
      '</div></div></section><aside class="ex-glass cb-side">' + heading + rows(3) + '</aside></div>',
    list: () => '<div class="bl-sidebar">' + rows(3) + '</div><div class="bl-main mh-stack">' +
      heading + field + field + '<div class="bl-grid">' +
      ('<div class="mh-board-card"><div></div>' + stack(line.repeat(2)) + '</div>').repeat(12) + '</div></div>',
    board: () => '<div class="mh-canvas-top">' + line + heading + line + '</div>' +
      '<div class="mh-canvas-side"></div><div class="mh-canvas-label">Открываем доску…</div>' +
      '<div class="mh-tools mh-skel"></div>',
    deck: () => '<div class="mh-canvas-top">' + line + heading + line + '</div>' +
      '<div class="mh-slide-list">' + '<div></div>'.repeat(3) + '</div><div class="mh-slide">' +
      '<div class="mh-skel mh-sheet"></div></div><div class="mh-tools"></div>'
  };
  function markup(kind) {
    const key = Object.hasOwn(kinds,kind) ? kind : 'table';
    const canvas = key === 'board' || key === 'deck';
    return '<div class="mh-skel mh-' + key + (canvas ? ' mh-canvas' : '') +
      '" role="status" aria-busy="true"><span class="mh-label">Загружаем…</span><div aria-hidden="true" class="mh-content">' +
      kinds[key]() + '</div></div>';
  }
  function show(host,kind){
    if (!host) return;
    host.innerHTML = markup(kind);
  }

  // У каждой попытки открытия свой маркер. Завершение предыдущего чтения
  // не должно убрать ожидание другой доски или скрыть ошибку авторизации.
  let pending;
  function opening(deck, pattern, cancel) {
    pending?.();
    const host = document.getElementById('mhBoardStart');
    if (!host) return;
    const finish = () => {
      clearTimeout(timer);
      if (pending !== finish) return;
      pending = null;
      host.replaceChildren();
      delete host.dataset.active;
      delete host.dataset.mhGrid;
    };
    const draw = () => {
      show(host, deck ? 'deck' : 'board');
      host.dataset.mhGrid = pattern;
      host.dataset.active = '';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'bl-btn';
      back.textContent = 'Отменить';
      back.onclick = () => { finish(); cancel(); };
      host.append(back);
    };
    pending = finish;
    const direct = !!document.querySelector('#mhBoardInitial .mh-board');
    const timer = direct ? null : setTimeout(draw, 120);
    if (direct) draw();
    return finish;
  }
  window.MathhLoading = {markup, show, opening, dismissOpening: () => pending?.()};
})();
