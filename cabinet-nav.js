/* Общая навигация рабочих разделов Mathh. */
(() => {
  const query = new URLSearchParams(location.search);
  // У встроенного задания своя внешняя панель. На сцене ученика показывается только урок.
  if ((window !== window.top && !window.MathhDemo?.active) || query.get('embed') === '1' || query.get('card') === '1' || window.__boardViewer) {
    for (const link of document.querySelectorAll('[data-workspace-home]')) link.hidden = true;
    return;
  }

  function showHomeIcon(link) {
    // Обработчики совместного урока привязаны к самой ссылке.
    link.classList.add('workspace-home');
    link.title = 'На главную';
    link.setAttribute('aria-label', link.title);
    link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="workspace-home.svg#door"/></svg>';
  }

  for (const link of document.querySelectorAll('a.home-btn, [data-board-home], [data-workspace-home], a[data-cabinet-after][href="index.html"]')) {
    showHomeIcon(link);
  }

  function cabinetLink(position = '') {
    const link = document.createElement('a');
    link.className = 'cabinet-link' + (position ? ' cabinet-link--' + position : '');
    link.href = 'cabinet.html#/schedule';
    // Доска, несохранённое поле и подключение к уроку остаются в рабочей вкладке.
    if (!window.MathhDemo?.active) link.target = '_blank';
    link.rel = 'noopener';
    link.title = window.MathhDemo?.active ? 'Открыть кабинет' : 'Открыть кабинет в новой вкладке';
    link.setAttribute('aria-label', 'Кабинет');
    link.innerHTML = '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="3.6" aria-hidden="true"><circle cx="28" cy="18" r="9.5"/><path d="M9 50c1.2-10 8.6-16 19-16s17.8 6 19 16" stroke-linecap="round"/></svg>';
    return link;
  }

  const anchors = document.querySelectorAll('[data-cabinet-after]');
  for (const anchor of anchors) anchor.after(cabinetLink(anchor.dataset.cabinetAfter));
  if (!anchors.length) {
    const home = document.querySelector('a.home-btn');
    if (home?.closest('.corner-nav')) {
      // «Все типы» остаётся отдельной кнопкой при перестройке угла на телефоне.
      const row = document.createElement('div');
      row.className = 'workspace-links';
      home.before(row);
      row.append(home, cabinetLink());
    } else if (home) {
      home.after(cabinetLink('corner'));
    }
  }
  const gate = document.querySelector('#authGate .ag-card');
  if (gate) {
    const home = document.createElement('a');
    home.href = 'index.html';
    showHomeIcon(home);
    gate.append(home, cabinetLink());
  }
})();
