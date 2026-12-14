/* Сцена ученика. Если Safari не разворачивает страницу, показываем саму
   доску в системном плеере. Поток живёт только на телефоне. */
window.MathhStageScreen = function (options) {
  'use strict';
  const { code, frame, cursor, hint } = options;
  const btn = document.getElementById('fsBtn');
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let native = !!request && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
  let player = null;
  btn.hidden = !!standalone || !(native || ios || navigator.maxTouchPoints);

  const dialog = document.getElementById('screenChoice');
  const play = document.getElementById('screenPlay');
  const guide = document.getElementById('screenGuide');
  const back = document.getElementById('screenBack');
  const install = document.getElementById('screenInstall');
  const copy = document.getElementById('copyLessonCode');
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  let refreshTimer;
  // Сцена не должна менять профиль ученика или подменять оформление кадра учителя.
  function readTheme() {
    try {
      const appearance = window.MathhAppearance;
      const device = appearance?.stored(appearance.lastOwner, 'device');
      const mode = device?.mode || localStorage.getItem('theme');
      root.dataset.theme = mode === 'dark' || (mode !== 'light' && systemDark.matches) ? 'dark' : 'light';
      if (device?.accent) window.MathhAccent?.preview(device.accent);
    } catch (_) {}
  }
  function refreshPlay() {
    const available = !!(HTMLVideoElement.prototype.webkitEnterFullscreen && HTMLCanvasElement.prototype.captureStream && board());
    if (play.disabled === !available && play.dataset.ready) return;
    play.disabled = !available;
    play.dataset.ready = '1';
    document.getElementById('playInfo').textContent = available
      ? 'Только просмотр доски. Для ответа плеер закроется.'
      : 'Доступно, когда учитель показывает доску без полей ответа и справки.';
  }
  function showGuide(on) {
    document.getElementById('screenOptions').hidden = on;
    document.getElementById('screenHeading').textContent = on ? 'Mathh на iPhone' : 'На весь экран';
    guide.hidden = back.hidden = !on;
    copy.textContent = 'Скопировать код ' + code;
    clearInterval(refreshTimer);
    if (!on) {
      refreshPlay();
      // Пока ученик выбирает, учитель может перейти с тренажёра на доску.
      refreshTimer = setInterval(refreshPlay, 500);
    }
    dialog.scrollTop = 0;
    if (dialog.open) (on ? back : install).focus({preventScroll:true});
  }
  function choose() {
    readTheme();
    if (!dialog.showModal) { help(); return; }
    showGuide(false);
    dialog.showModal();
  }
  if (ios && !native) btn.setAttribute('aria-haspopup', 'dialog');
  function updateOpenTheme() {
    if (dialog.open || document.getElementById('nameAsk')?.hidden === false) readTheme();
  }
  systemDark.addEventListener?.('change', updateOpenTheme);
  window.addEventListener('storage', updateOpenTheme);
  dialog.addEventListener('close', () => clearInterval(refreshTimer));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  document.getElementById('screenClose').onclick = () => dialog.close();
  install.onclick = () => showGuide(true);
  back.onclick = () => showGuide(false);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = 'Код ' + code + ' скопирован';
    } catch (_) { copy.textContent = 'Введите код вручную — ' + code; }
  };

  function sync() {
    const on = !!fullscreen() || !!player?.open;
    const label = on ? 'Выйти из полного экрана' : 'На весь экран';
    btn.setAttribute('aria-pressed', String(on));
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.querySelector('path').setAttribute('d', on
      ? 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5'
      : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
    window.MathhWakeLock?.poke();
  }
  function stopVideo() {
    const p = player;
    if (!p) return;
    player = null;
    clearTimeout(p.timer);
    clearInterval(p.paint);
    try { if (p.open) p.video.webkitExitFullscreen(); } catch (_) {}
    p.video.pause();
    p.video.srcObject = null;
    p.stream.getTracks().forEach(track => track.stop());
    p.video.remove();
    p.canvas.width = p.canvas.height = 0;
    sync();
  }
  function stop() {
    if (dialog.open) dialog.close();
    stopVideo();
    if (fullscreen()) {
      try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch(() => {}); }
      catch (_) {}
    }
  }
  function help() {
    stopVideo();
    hint(ios ? 'В Safari нажмите значок меню слева от адреса → «Ещё» → «Скрыть панель инструментов».'
      : 'Браузер не разрешил полный экран. Откройте ссылку на урок в браузере телефона.');
  }

  // Поля ответа и справочные материалы находятся над холстом. Если они
  // появились, сразу возвращаем интерактивную сцену, иначе часть урока потеряется.
  function board() {
    const f = frame();
    if (!f || f.classList.contains('waiting') || f._own) return null;
    const d = f.contentDocument;
    if (!d?.documentElement.classList.contains('bd-viewer-on') ||
        d.querySelector('#bdViewerWait:not(.hidden), #bdRefPanel.open, .bd-story-panel:not([hidden])')) return null;
    const cv = d.getElementById('boardCv');
    if (!cv?.width || !cv.height) return null;
    for (const task of d.querySelectorAll('#bdTaskLayer :is(.bd-task-in, .bd-task-opt, .bd-task-sol.open)')) {
      const r = task.getBoundingClientRect();
      if (r.right > 0 && r.bottom > 0 && r.left < f.clientWidth && r.top < f.clientHeight) return null;
    }
    return cv;
  }

  // Отдельный холст нужен для указателя учителя и первого кадра, даже
  // когда учитель ничего не рисует. Ограничиваем расход памяти на iPhone.
  function paint(p) {
    const src = board();
    if (!src || src !== p.source) { stopVideo(); return; }
    const { canvas, ctx } = p;
    const k = Math.min(1, 1920 / Math.max(src.width, src.height), Math.sqrt(2073600 / (src.width * src.height)));
    const w = Math.round(src.width * k), h = Math.round(src.height * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.drawImage(src, 0, 0, w, h);
    const pos = cursor();
    if (pos) {
      const r = src.getBoundingClientRect();
      ctx.beginPath();
      ctx.arc((pos.x - r.left) * w / r.width, (pos.y - r.top) * h / r.height, Math.max(5, w / 200), 0, 2 * Math.PI);
      ctx.fillStyle = '#e5484d';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function prepare() {
    if (player || native || fullscreen() || btn.disabled) return;
    const source = board();
    const video = document.createElement('video');
    if (!source || !video.webkitEnterFullscreen || !HTMLCanvasElement.prototype.captureStream) return;
    video.id = 'stageVideo';
    video.muted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    const canvas = document.createElement('canvas');
    const p = { source, canvas, ctx: canvas.getContext('2d'), video, open: false };
    try {
      paint(p);
      p.stream = canvas.captureStream(15);
      player = p;
      document.body.appendChild(video);
      video.addEventListener('webkitbeginfullscreen', () => {
        if (p !== player) return;
        clearTimeout(p.timer);
        p.open = true;
        sync();
      });
      video.addEventListener('webkitendfullscreen', () => {
        if (p !== player) return;
        p.open = false;
        stopVideo();
      });
      video.addEventListener('error', () => { if (p === player) help(); });
      p.stream.getVideoTracks()[0].addEventListener('mute', () => { if (p === player) help(); });
      video.srcObject = p.stream;
      p.paint = setInterval(() => paint(p), 1000 / 15);
      p.timer = setTimeout(stopVideo, 5000);
    } catch (_) { stopVideo(); }
  }

  function playBoard() {
    prepare();
    const p = player;
    if (!p) { help(); return; }
    const v = p.video;
    clearTimeout(p.timer);
    p.timer = setTimeout(help, 4000);
    function enter() {
      if (player !== p || p.open) return;
      try { v.webkitEnterFullscreen(); }
      catch (_) {
        // Иногда данные готовы только после окончания первого жеста.
        if (p.retried) { help(); return; }
        p.retried = true;
        clearTimeout(p.timer);
        p.timer = setTimeout(stopVideo, 8000);
        hint('Доска готова. Ещё раз нажмите «На весь экран».');
      }
    }
    try {
      v.play().catch(() => { if (p === player) help(); });
      if (v.readyState >= 1) enter();
      else v.addEventListener('loadedmetadata', enter, { once: true });
    } catch (_) { help(); }
  }

  // Начинаем готовить первый кадр при касании, чтобы открыть плеер
  // в обработчике самого нажатия, пока Safari разрешает полный экран.
  play.addEventListener('pointerdown', prepare);
  play.onclick = () => {
    dialog.close();
    playBoard();
  };
  btn.onclick = () => {
    if (fullscreen() || player?.open) { stop(); return; }
    if (player?.retried) { playBoard(); return; }
    if (!native) { if (ios) choose(); else help(); return; }
    const denied = () => {
      if (btn.disabled) return;
      if (ios) { native = false; choose(); }
      else help();
    };
    try { request.call(root, { navigationUI: 'hide' })?.catch(denied); }
    catch (_) { denied(); }
  };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  window.addEventListener('pagehide', stopVideo);
  return { readTheme, stopVideo, stop() { btn.disabled = true; stop(); } };
};
